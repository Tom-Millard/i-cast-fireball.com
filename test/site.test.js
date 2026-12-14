import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPages } from '../src/site.js';

const site = { title: 'Journal', url: 'https://example.test', description: 'D', lang: 'en-GB' };
const mk = (slug, tags, markdown = 'Lorem *ipsum*.') => ({
  slug, date: slug.slice(0, 10), title: `Title ${slug}`, summary: 'S', description: 'S', tags, markdown,
});
// already newest first, as mergePosts returns them
const posts = [mk('2026-12-09-b', ['testing', 'Front End']), mk('2026-12-08-a', ['testing'])];
const pages = Object.fromEntries(buildPages(posts, site).map((p) => [p.path, p.html]));

test('buildPages makes a home page, a 404 page, an RSS feed, a posts list, one page per post, a tag index and one page per tag', () => {
  assert.deepEqual(Object.keys(pages).sort(), [
    '404.html',
    'feed.xml',
    'index.html',
    'posts.html',
    'posts/2026-12-08-a.html',
    'posts/2026-12-09-b.html',
    'tags.html',
    'tags/front-end.html',
    'tags/testing.html',
  ]);
});

test('home page lists every post newest first, with no pagination', () => {
  const html = pages['index.html'];
  assert.ok(html.indexOf('2026-12-09-b') < html.indexOf('2026-12-08-a'));
  assert.doesNotMatch(html, /pager|Older entries/);
  assert.match(html, /<h1 class="visually-hidden">/);
});

test('home page shows each post in full, not its summary', () => {
  const html = pages['index.html'];
  assert.match(html, /<div class="post">\n<p>Lorem <em>ipsum<\/em>\.<\/p>/);
  assert.doesNotMatch(html, /<p>S<\/p>/);
  assert.match(html, /<a href="\.\/posts\/2026-12-09-b">/);
});

test('post page renders the markdown body under title, date and tags', () => {
  const html = pages['posts/2026-12-09-b.html'];
  assert.match(html, /<h1>Title 2026-12-09-b<\/h1>/);
  assert.match(html, /<time class="stamp" datetime="2026-12-09">/);
  assert.match(html, /<p>Lorem <em>ipsum<\/em>\.<\/p>/);
  assert.match(html, /href="\.\.\/tags\/front-end"/);
  assert.match(html, /<meta property="og:type" content="article">/);
});

test('tag index lists tags A to Z with counts and links to each tag page', () => {
  const html = pages['tags.html'];
  assert.ok(html.indexOf('Front End') < html.indexOf('testing'));
  assert.match(html, /href="\.\/tags\/testing"><span class="name">testing<\/span><span class="count">2<span class="visually-hidden"> entries<\/span>/);
  assert.match(html, /<span class="count">1<span class="visually-hidden"> entry<\/span>/);
});

test('tag page lists only that tag’s posts, each in full', () => {
  const html = pages['tags/front-end.html'];
  assert.match(html, /<h1 class="page-title">#Front End<\/h1>/);
  assert.match(html, /2026-12-09-b/);
  assert.doesNotMatch(html, /2026-12-08-a/);
  assert.match(html, /<div class="post">\n<p>Lorem <em>ipsum<\/em>\.<\/p>/);
  assert.doesNotMatch(html, /<p>S<\/p>/);
});

test('posts page lists every post’s title and date, newest first, linking to each post', () => {
  const html = pages['posts.html'];
  assert.match(html, /<h1 class="page-title">Posts<\/h1>/);
  assert.match(html, /<a href="\.\/posts" aria-current="page">Posts<\/a>/);
  assert.match(html, /<li><a href="\.\/posts\/2026-12-09-b">Title 2026-12-09-b<\/a> <time class="stamp" datetime="2026-12-09">9 December 2026<\/time><\/li>/);
  assert.ok(html.indexOf('2026-12-09-b') < html.indexOf('2026-12-08-a'));
  assert.doesNotMatch(html, /Lorem/);
  assert.match(html, /<link rel="canonical" href="https:\/\/example\.test\/posts">/);
});

test('404 page says the page was not found and links home with root-absolute URLs', () => {
  const html = pages['404.html'];
  assert.match(html, /<h1 class="page-title">Page not found<\/h1>/);
  assert.match(html, /<link rel="stylesheet" href="\/style\.css">/);
  assert.match(html, /<a class="site-name" href="\/">/);
  assert.match(html, /href="\/tags"/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.doesNotMatch(html, /aria-current/);
});

test('404 page links respect a site that lives under a sub-path', () => {
  const sub = { ...site, url: 'https://example.test/journal' };
  const html = buildPages(posts, sub).find((p) => p.path === '404.html').html;
  assert.match(html, /href="\/journal\/style\.css"/);
  assert.match(html, /href="\/journal\/"/);
});

test('headings in a post drop one level on home and tag pages, under the h2 post title', () => {
  const deep = [mk('2026-12-09-h', ['testing'], '## Section\n\n### Sub\n\n> ###### Deepest')];
  const out = Object.fromEntries(buildPages(deep, site).map((p) => [p.path, p.html]));
  for (const path of ['index.html', 'tags/testing.html']) {
    assert.match(out[path], /<h3>Section<\/h3>[\s\S]*<h4>Sub<\/h4>[\s\S]*<h6>Deepest<\/h6>/);
    assert.doesNotMatch(out[path], /<h2>Section/);
  }
  assert.match(out['posts/2026-12-09-h.html'], /<h2>Section<\/h2>[\s\S]*<h3>Sub<\/h3>[\s\S]*<h6>Deepest<\/h6>/);
});

test('feed lists every post newest first, each with its full body', () => {
  const xml = pages['feed.xml'];
  assert.ok(xml.indexOf('2026-12-09-b') < xml.indexOf('2026-12-08-a'));
  assert.match(xml, /&lt;p&gt;Lorem &lt;em&gt;ipsum&lt;\/em&gt;\.&lt;\/p&gt;/);
});
