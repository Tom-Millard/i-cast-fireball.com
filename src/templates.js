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

/** A post in a list (home and tag pages), shown in full: `body` is the post's rendered HTML. */
export const postCard = (post, root, body) => `      <article class="entry">
        <h2><a href="${root}posts/${post.slug}">${escapeHtml(post.title)}</a></h2>
        ${stamp(post.date)}
        <div class="post">
${body}</div>
        ${tagList(post.tags, root)}
      </article>`;

// GitHub icon: "github" from Flaticon Uicons (brands), https://www.flaticon.com/free-icon-font/github_6424084
const GITHUB_ICON = `<svg viewBox="0 0 300 300" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M150 4L150 4Q109 4 74.50 24Q40 44 20 78.50Q0 113 0 154L0 154Q0 186 13 215Q26 244 49.50 265Q73 286 103 296L103 296Q108 297 110.50 294.50Q113 292 113 289L113 289L113 261Q98 264 87 262L87 262Q78 260 72 255L72 255Q67 252 64 247L64 247L62 243Q58 232 51 226L51 226Q48 222 45 221L45 221L45 221Q39 217 39.50 215Q40 213 43 212L43 212L46 212Q56 213 64 220L64 220Q67 224 69 228L69 228L69 228Q78 243 93 244L93 244Q103 245 113 240L113 240Q115 227 123 220L123 220Q92 217 76 203L76 203Q54 185 54 146L54 146Q54 123 70 106L70 106Q67 100 67 92L67 92Q66 79 71 66L71 66L76 66Q81 66 89 69L89 69Q100 73 112 81L112 81Q130 76 150 76Q170 76 188 81L188 81Q205 69 219 66L219 66Q226 65 229 66L229 66L229 66Q234 79 233 92L233 92Q233 100 230 106L230 106Q246 122 246 146L246 146Q246 185 224 203L224 203Q208 216 177 220L177 220Q187 229 187 248L187 248L187 289Q187 292 189.50 294.50Q192 297 198 296L198 296Q227 286 250.50 265Q274 244 287 215Q300 186 300 154L300 154Q300 113 280 78.50Q260 44 225.50 24Q191 4 150 4ZM57 219L57 219Q56 220 54 219.50Q52 219 52.50 217.50Q53 216 55 217Q57 218 57 219L57 219ZM63 226L63 226Q62 227 60 225Q58 223 59.50 222Q61 221 62.50 223Q64 225 63 226L63 226ZM69 234L69 234Q67 236 65.50 233.50Q64 231 65.50 229.50Q67 228 68.50 230.50Q70 233 69 234L69 234ZM77 243L77 243Q75 245 73 242.50Q71 240 72.50 238.50Q74 237 76 239Q78 241 77 243L77 243ZM88 248L88 248Q87 250 84 249Q81 248 82 246Q83 244 86 245Q89 246 88 248L88 248ZM100 249L100 249Q100 251 97 251Q94 251 94 248.50Q94 246 97 246Q100 246 100 249L100 249ZM112 247L112 247Q112 249 109 249.50Q106 250 105.50 248Q105 246 108 245Q111 244 112 247L112 247Z"/></svg>`;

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
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%94%A5%3C/text%3E%3C/svg%3E">
  <link rel="alternate" type="application/rss+xml" title="${e(site.title)}" href="${root}feed.xml">
  <link rel="stylesheet" href="${root}style.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>

  <div class="wrap">
    <header class="site-head">
      <a class="site-name" href="${root}">${e(site.title)}</a>
      <nav aria-label="Main">
        <ul>
          ${nav('posts', 'Posts', 'posts')}
          ${nav('tags', 'Tags', 'tags')}
        </ul>
      </nav>
    </header>

    <main id="main">
${body}
    </main>
${site.github ? `
    <footer class="site-foot">
      <a href="${e(site.github)}" aria-label="GitHub">${GITHUB_ICON}</a>
    </footer>` : ''}
  </div>
</body>
</html>
`;
}

/**
 * The RSS 2.0 feed at /feed.xml. `posts` are newest first, each with `body`: its rendered HTML,
 * sent in full (escaped, as RSS expects). Dates are midnight UTC, like the rest of the site.
 */
export function rss(site, posts) {
  const e = escapeHtml;
  const home = absolute(site, '');
  const items = posts.map((p) => {
    const url = absolute(site, `posts/${p.slug}`);
    return `    <item>
      <title>${e(p.title)}</title>
      <link>${e(url)}</link>
      <guid isPermaLink="true">${e(url)}</guid>
      <pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate>
${p.tags.map((t) => `      <category>${e(t)}</category>\n`).join('')}      <description>${e(p.body)}</description>
    </item>\n`;
  });
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${e(site.title)}</title>
    <link>${e(home)}</link>
    <description>${e(site.description || '')}</description>
    <language>${e(site.lang || 'en')}</language>
    <atom:link href="${e(absolute(site, 'feed.xml'))}" rel="self" type="application/rss+xml"/>
${items.join('')}  </channel>
</rss>
`;
}
