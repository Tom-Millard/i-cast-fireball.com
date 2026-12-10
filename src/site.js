import { marked } from 'marked';
import { layout, postCard, stamp, tagList, tagSlug, escapeHtml } from './templates.js';

const plural = (n) => (n === 1 ? 'entry' : 'entries');
const card = (p, root) => postCard(p, root, marked.parse(p.markdown));

/** posts (newest first, from mergePosts) -> [{ path, html }] for every page of the site. */
export function buildPages(posts, site) {
  const pages = [];
  const page = (path, opts) => pages.push({ path, html: layout({ site, path, ...opts }) });

  page('index.html', {
    root: './',
    body: ['      <h1 class="visually-hidden">All entries</h1>', ...posts.map((p) => card(p, './'))].join('\n'),
  });

  for (const p of posts) {
    page(`posts/${p.slug}.html`, {
      root: '../',
      title: p.title,
      description: p.description,
      image: p.image,
      article: { date: p.date, tags: p.tags },
      body: `      <article class="post">
        <header class="post-head">
          <h1>${escapeHtml(p.title)}</h1>
          ${stamp(p.date)}
          ${tagList(p.tags, '../')}
        </header>
${marked.parse(p.markdown)}
      </article>`,
    });
  }

  page('posts.html', {
    root: './',
    title: 'Posts',
    current: 'posts',
    body: `      <h1 class="page-title">Posts</h1>
      <ul class="archive">
${posts
  .map((p) => `        <li><a href="./posts/${p.slug}">${escapeHtml(p.title)}</a> ${stamp(p.date)}</li>`)
  .join('\n')}
      </ul>`,
  });

  // Group by tag slug so "Front End" and "front end" share one page; first spelling wins.
  const tags = new Map();
  for (const p of posts) {
    for (const name of p.tags) {
      const slug = tagSlug(name);
      if (!tags.has(slug)) tags.set(slug, { name, posts: [] });
      tags.get(slug).posts.push(p);
    }
  }
  const sorted = [...tags].sort(([, a], [, b]) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

  page('tags.html', {
    root: './',
    title: 'Tags',
    current: 'tags',
    body: `      <h1 class="visually-hidden">Tags</h1>
      <ul class="tag-index">
${sorted
  .map(([slug, t]) => `        <li><a href="./tags/${slug}"><span class="name">${escapeHtml(t.name)}</span><span class="count">${t.posts.length}<span class="visually-hidden"> ${plural(t.posts.length)}</span></span></a></li>`)
  .join('\n')}
      </ul>`,
  });

  for (const [slug, t] of sorted) {
    page(`tags/${slug}.html`, {
      root: '../',
      title: `#${t.name}`,
      description: `${t.posts.length} ${plural(t.posts.length)} tagged ${t.name}.`,
      body: [`      <h1 class="page-title">#${escapeHtml(t.name)}</h1>`, ...t.posts.map((p) => card(p, '../'))].join('\n'),
    });
  }

  // Hosts serve 404.html at whatever broken URL was asked for, so relative links would
  // break: link from the site root instead ("/", or "/journal/" for a sub-path site).
  const siteRoot = new URL(site.url).pathname.replace(/\/?$/, '/');
  page('404.html', {
    root: siteRoot,
    title: 'Page not found',
    description: 'This page does not exist.',
    noindex: true,
    body: `      <h1 class="page-title">Page not found</h1>
      <p>There’s nothing at this address. It may have moved, or the link may be mistyped.</p>
      <p>Try <a href="${siteRoot}">the journal</a> for every entry, or <a href="${siteRoot}tags">browse by tag</a>.</p>`,
  });

  return pages;
}
