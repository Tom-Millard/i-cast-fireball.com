import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, formatDate, tagSlug, layout, postCard, rss } from '../src/templates.js';

const site = { title: 'Journal', url: 'https://example.test/', description: 'Site desc', lang: 'en-GB' };
const post = {
  slug: '2026-12-09-a', date: '2026-12-09', title: 'A & <b>', summary: 'Sum <i>', description: 'Desc',
  tags: ['testing', 'Front End'], markdown: '',
};

test('escapeHtml escapes the five HTML-significant characters', () => {
  assert.equal(escapeHtml(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
});

test('formatDate gives a long UK date without shifting the day across time zones', () => {
  assert.equal(formatDate('2026-12-09'), '9 December 2026');
  assert.equal(formatDate('2026-01-01'), '1 January 2026');
});

test('tagSlug makes tags safe for filenames and URLs', () => {
  assert.equal(tagSlug('Front End'), 'front-end');
  assert.equal(tagSlug('C++ / Rust!'), 'c-rust');
});

test('postCard renders title, then date, then the post body and tag links', () => {
  const html = postCard(post, './', '<p>Body</p>\n');
  assert.match(html, /<h2><a href="\.\/posts\/2026-12-09-a">A &amp; &lt;b&gt;<\/a><\/h2>/);
  assert.match(html, /<time class="stamp" datetime="2026-12-09">9 December 2026<\/time>/);
  assert.ok(html.indexOf('<h2>') < html.indexOf('<time'), 'title comes before the date');
  assert.match(html, /<div class="post">\n<p>Body<\/p>\n<\/div>/);
  assert.doesNotMatch(html, /Sum/);
  assert.match(html, /<a href="\.\/tags\/front-end">Front End<\/a>/);
});

test('postCard prefixes links with root for pages in sub-folders', () => {
  const html = postCard(post, '../', '');
  assert.match(html, /href="\.\.\/posts\/2026-12-09-a"/);
  assert.match(html, /href="\.\.\/tags\/testing"/);
});

test('layout writes title, description, canonical and social meta', () => {
  const html = layout({ site, title: 'Page', description: 'About <this>', path: 'posts/x.html', root: '../', body: '<p>hi</p>' });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="en-GB">/);
  assert.match(html, /<title>Page · Journal<\/title>/);
  assert.match(html, /<meta name="description" content="About &lt;this&gt;">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/posts\/x">/);
  assert.match(html, /<meta property="og:title" content="Page">/);
  assert.match(html, /<meta property="og:url" content="https:\/\/example\.test\/posts\/x">/);
  assert.match(html, /<meta property="og:site_name" content="Journal">/);
  assert.match(html, /<meta property="og:type" content="website">/);
  assert.match(html, /<meta name="twitter:card" content="summary">/);
  assert.match(html, /<link rel="stylesheet" href="\.\.\/style\.css">/);
  assert.match(html, /<main id="main">\s*<p>hi<\/p>/);
});

test('layout uses the site title alone on the home page', () => {
  const html = layout({ site, path: 'index.html', root: './', body: '' });
  assert.match(html, /<title>Journal<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/">/);
  assert.match(html, /<a class="site-name" href="\.\/">/);
  assert.match(html, /<meta name="description" content="Site desc">/);
});

test('layout adds article meta and a large image card when given', () => {
  const html = layout({
    site, title: 'P', path: 'posts/p.html', root: '../', body: '',
    article: { date: '2026-12-09', tags: ['a', 'b'] }, image: 'images/p.png',
  });
  assert.match(html, /<meta property="og:type" content="article">/);
  assert.match(html, /<meta property="article:published_time" content="2026-12-09">/);
  assert.match(html, /<meta property="article:tag" content="a">\s*<meta property="article:tag" content="b">/);
  assert.match(html, /<meta property="og:image" content="https:\/\/example\.test\/images\/p\.png">/);
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
});

test('layout marks the current nav item', () => {
  const html = layout({ site, path: 'tags.html', root: './', body: '', current: 'tags' });
  assert.match(html, /<a href="\.\/tags" aria-current="page">Tags<\/a>/);
  assert.doesNotMatch(html, /<a href="\.\/" aria-current/);
});

test('layout has Posts and Tags links in the nav (the site name links home) and no footer without site.github', () => {
  const html = layout({ site, path: 'index.html', root: './', body: '' });
  assert.match(html, /<li><a href="\.\/posts">Posts<\/a><\/li>\s*<li><a href="\.\/tags">Tags<\/a><\/li>/);
  assert.match(html, /<a class="site-name" href="\.\/">Journal<\/a>/);
  assert.doesNotMatch(html, /<li><a href="\.\/">/);
  assert.doesNotMatch(html, /<footer/);
});

test('layout puts a GitHub icon link in the footer when site.github is set', () => {
  const html = layout({ site: { ...site, github: 'https://github.com/someone' }, path: 'index.html', root: './', body: '' });
  assert.match(html, /<footer class="site-foot">\s*<a href="https:\/\/github\.com\/someone" aria-label="GitHub">\s*<svg [^>]*aria-hidden="true"/);
  assert.ok(html.indexOf('</main>') < html.indexOf('<footer'), 'footer comes after main');
});

test('layout falls back to lang "en" and an empty description when none is set', () => {
  const html = layout({ site: { title: 'J', url: 'https://example.test' }, path: 'index.html', root: './', body: '' });
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="description" content="">/);
});

test('layout sets a fire emoji favicon as an inline SVG, so it works at any page depth', () => {
  const html = layout({ site, title: 'Page', path: 'posts/x.html', root: '../', body: '' });
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,[^"]*%F0%9F%94%A5[^"]*">/);
});

test('layout links every page to the RSS feed so readers can find it', () => {
  const html = layout({ site, title: 'Page', path: 'posts/x.html', root: '../', body: '' });
  assert.match(html, /<link rel="alternate" type="application\/rss\+xml" title="Journal" href="\.\.\/feed\.xml">/);
});

test('rss writes an RSS 2.0 channel for the site with one item per post, body in full', () => {
  const xml = rss(site, [{ ...post, body: '<p>Hi & bye</p>\n' }]);
  assert.match(xml, /^<\?xml version="1\.0" encoding="utf-8"\?>\n<rss version="2\.0" xmlns:atom="http:\/\/www\.w3\.org\/2005\/Atom">/);
  assert.match(xml, /<channel>\s*<title>Journal<\/title>\s*<link>https:\/\/example\.test\/<\/link>\s*<description>Site desc<\/description>\s*<language>en-GB<\/language>/);
  assert.match(xml, /<atom:link href="https:\/\/example\.test\/feed\.xml" rel="self" type="application\/rss\+xml"\/>/);
  assert.match(xml, /<item>\s*<title>A &amp; &lt;b&gt;<\/title>/);
  assert.match(xml, /<link>https:\/\/example\.test\/posts\/2026-12-09-a<\/link>/);
  assert.match(xml, /<guid isPermaLink="true">https:\/\/example\.test\/posts\/2026-12-09-a<\/guid>/);
  assert.match(xml, /<pubDate>Wed, 09 Dec 2026 00:00:00 GMT<\/pubDate>/);
  assert.match(xml, /<category>testing<\/category>\s*<category>Front End<\/category>/);
  assert.match(xml, /<description>&lt;p&gt;Hi &amp; bye&lt;\/p&gt;\n<\/description>/);
  assert.match(xml, /<\/channel>\n<\/rss>\n$/);
});

test('rss falls back to lang "en" and an empty description when none is set', () => {
  const xml = rss({ title: 'J', url: 'https://example.test' }, []);
  assert.match(xml, /<description><\/description>/);
  assert.match(xml, /<language>en<\/language>/);
  assert.doesNotMatch(xml, /<item>/);
});
