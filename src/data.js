import { readFile } from 'node:fs/promises';
import { marked } from 'marked';
import { tagSlug } from './templates.js';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';

export async function loadData(file) {
  const text = await readFile(file, 'utf8');
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(`${file} is not valid JSON: ${err.message}`, { cause: err });
  }
  if (!isObject(data)) throw new Error(`${file} must be a JSON object with "site" and "posts"`);
  if (data.posts !== undefined && !isObject(data.posts)) {
    throw new Error(`${file}: "posts" must be a JSON object keyed by post file name`);
  }
  return data;
}

export function checkSite(site) {
  if (!nonEmpty(site?.title)) throw new Error('data.json "site.title" must be a non-empty string');
  if (!/^https?:\/\//.test(site.url ?? '')) {
    throw new Error('data.json "site.url" must be the site’s full address, e.g. "https://example.com"');
  }
}

function check(slug, entry) {
  const fail = (msg) => { throw new Error(`data.json post "${slug}": ${msg}`); };
  if (!isObject(entry)) fail('must be a JSON object');
  for (const field of ['title', 'summary']) {
    if (!nonEmpty(entry[field])) fail(`"${field}" must be a non-empty string`);
  }
  for (const field of ['description', 'image']) {
    if (entry[field] !== undefined && typeof entry[field] !== 'string') fail(`"${field}" must be a string`);
  }
  if (!Array.isArray(entry.tags) || !entry.tags.every(nonEmpty)) {
    fail('"tags" must be an array of non-empty strings');
  }
  for (const tag of entry.tags) {
    if (!tagSlug(tag)) fail(`tag "${tag}" has no letters or numbers to make a page name from`);
  }
}

// Tags that differ only in case or spacing are the same tag.
const sameTag = (tag) => tag.trim().toLowerCase().replace(/\s+/g, ' ');

/** Drop repeats of the same tag on one post, keeping the first spelling. */
function uniqueTags(tags) {
  const seen = new Set();
  return tags.filter((t) => !seen.has(sameTag(t)) && seen.add(sameTag(t)));
}

/** Fail when two genuinely different tags would be written to the same tags/<slug>.html. */
function checkTagPages(posts) {
  const pages = new Map();
  for (const tag of posts.flatMap((p) => p.tags)) {
    const slug = tagSlug(tag);
    const first = pages.get(slug);
    if (first === undefined) pages.set(slug, tag);
    else if (sameTag(first) !== sameTag(tag)) {
      throw new Error(`Tags "${first}" and "${tag}" would share the page tags/${slug}.html; rename one of them`);
    }
  }
}

/** The post title is the page's h1, so a post's own headings must start at "##". */
function checkHeadings(post) {
  marked.walkTokens(marked.lexer(post.markdown), (t) => {
    if (t.type === 'heading' && t.depth === 1) {
      throw new Error(`posts/${post.slug}.md uses a level-1 heading ("${t.text}"); the title is the page's h1, so start at "##"`);
    }
  });
}

/**
 * Join markdown posts to their data.json entries. Every post needs an entry and
 * every entry needs a post, otherwise the build fails. Returns newest first.
 */
export function mergePosts(posts, data) {
  const entries = data.posts ?? {};
  const slugs = new Set(posts.map((p) => p.slug));

  for (const slug of Object.keys(entries)) {
    if (!slugs.has(slug)) throw new Error(`data.json post "${slug}" has no matching .md file in posts/`);
  }

  const merged = posts
    .map((post) => {
      const entry = entries[post.slug];
      if (!entry) throw new Error(`posts/${post.slug}.md has no entry in data.json`);
      check(post.slug, entry);
      checkHeadings(post);
      return { ...entry, tags: uniqueTags(entry.tags), description: entry.description || entry.summary, ...post };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));

  checkTagPages(merged);
  return merged;
}
