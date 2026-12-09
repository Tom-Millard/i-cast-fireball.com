import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const NAME = /^(\d{4})-(\d{2})-(\d{2})-([a-z0-9][a-z0-9-]*)\.md$/i;

/** "2026-12-09-description.md" -> { slug: "2026-12-09-description", date: "2026-12-09" } */
export function parseFilename(filename) {
  const m = NAME.exec(filename);
  if (!m) throw new Error(`Post "${filename}" must be named YYYY-MM-DD-name.md`);
  const [, y, mo, d] = m;
  const date = `${y}-${mo}-${d}`;
  const check = new Date(Date.UTC(+y, +mo - 1, +d));
  if (check.getUTCMonth() !== +mo - 1 || check.getUTCDate() !== +d) {
    throw new Error(`Post "${filename}": ${date} is not a real date`);
  }
  return { slug: filename.replace(/\.md$/i, ''), date };
}

/** Every .md file in dir, as { slug, date, markdown }. */
export async function readPosts(dir) {
  const files = (await readdir(dir)).filter((f) => /\.md$/i.test(f));
  return Promise.all(
    files.map(async (f) => ({ ...parseFilename(f), markdown: await readFile(join(dir, f), 'utf8') })),
  );
}
