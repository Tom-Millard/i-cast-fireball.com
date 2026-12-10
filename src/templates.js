// HTML templates, ported from spec/. Every value from data.json goes through escapeHtml.

export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "2026-12-09" -> "9 December 2026" (read as UTC so the day never shifts). */
export const formatDate = (iso) => DATE.format(new Date(`${iso}T00:00:00Z`));

/** "Front End" -> "front-end" */
export const tagSlug = (tag) => tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const absolute = (site, path) => new URL(path, site.url.replace(/\/?$/, '/')).href;

/** File path -> the clean URL it is served at: "posts/x.html" -> "posts/x", "index.html" -> "". */
const cleanPath = (path) => path.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');

export const stamp = (date) => `<time class="stamp" datetime="${escapeHtml(date)}">${formatDate(date)}</time>`;

export const tagList = (tags, root) =>
  `<ul class="tags" aria-label="Tags">${tags
    .map((t) => `<li><a href="${root}tags/${tagSlug(t)}">${escapeHtml(t)}</a></li>`)
    .join('')}</ul>`;

/** A post in a list. Shows the summary, or `body` (the post's rendered HTML) when given. */
export const postCard = (post, root, body) => `      <article class="entry">
        <h2><a href="${root}posts/${post.slug}">${escapeHtml(post.title)}</a></h2>
        ${stamp(post.date)}
        ${body ? `<div class="post">\n${body}</div>` : `<p>${escapeHtml(post.summary)}</p>`}
        ${tagList(post.tags, root)}
      </article>`;

/**
 * The page shell. `path` is the page's path inside the site (for canonical/og:url),
 * `root` is the prefix back to the site root ("./", "../", or root-absolute like "/" for the 404).
 * Links and URLs are clean (no .html); the host, or `npm run dev`, maps /x to x.html.
 */
export function layout({ site, title, description, path, root, body, current, article, image, noindex }) {
  const e = escapeHtml;
  const pageTitle = title ? `${title} · ${site.title}` : site.title;
  const desc = description || site.description || '';
  const url = absolute(site, cleanPath(path));
  const nav = (href, label, key) =>
    `<li><a href="${root}${href}"${current === key ? ' aria-current="page"' : ''}>${label}</a></li>`;

  const meta = [
    `<meta name="description" content="${e(desc)}">`,
    // A noindex page (the 404) has no canonical address of its own.
    noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${e(url)}">`,
    `<meta property="og:title" content="${e(title || site.title)}">`,
    `<meta property="og:description" content="${e(desc)}">`,
    `<meta property="og:url" content="${e(url)}">`,
    `<meta property="og:site_name" content="${e(site.title)}">`,
    `<meta property="og:type" content="${article ? 'article' : 'website'}">`,
    ...(article
      ? [`<meta property="article:published_time" content="${e(article.date)}">`,
        ...article.tags.map((t) => `<meta property="article:tag" content="${e(t)}">`)]
      : []),
    ...(image ? [`<meta property="og:image" content="${e(absolute(site, image))}">`] : []),
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
  ].join('\n  ');

  return `<!DOCTYPE html>
<html lang="${e(site.lang || 'en')}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${e(pageTitle)}</title>
  ${meta}
  <link rel="stylesheet" href="${root}style.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>

  <div class="wrap">
    <header class="site-head">
      <a class="site-name" href="${root}">${e(site.title)}</a>
      <nav aria-label="Main">
        <ul>
          ${nav('tags', 'Tags', 'tags')}
        </ul>
      </nav>
    </header>

    <main id="main">
${body}
    </main>
  </div>
</body>
</html>
`;
}
