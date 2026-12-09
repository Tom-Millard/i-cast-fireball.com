import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { parseFilename, readPosts } from '../src/posts.js';

const fixtures = fileURLToPath(new URL('./fixtures/posts', import.meta.url));

test('parseFilename splits a dated filename into slug and date', () => {
  assert.deepEqual(parseFilename('2026-12-09-description.md'), {
    slug: '2026-12-09-description',
    date: '2026-12-09',
  });
});

test('parseFilename keeps hyphens in the name part of the slug', () => {
  assert.equal(parseFilename('2026-01-02-a-longer-name.md').slug, '2026-01-02-a-longer-name');
});

test('parseFilename rejects names that do not follow YYYY-MM-DD-name.md', () => {
  for (const bad of ['description.md', '2026-12-09.md', '2026-12-09-x.txt', '26-12-09-x.md']) {
    assert.throws(() => parseFilename(bad), /YYYY-MM-DD-name\.md/, bad);
  }
});

test('parseFilename rejects dates that do not exist', () => {
  assert.throws(() => parseFilename('2026-02-30-nope.md'), /not a real date/);
});

test('readPosts reads every .md file with its markdown', async () => {
  const posts = await readPosts(fixtures);
  assert.deepEqual(posts.map((p) => p.slug).sort(), ['2026-12-08-older-post', '2026-12-09-newer-post']);
  const older = posts.find((p) => p.slug === '2026-12-08-older-post');
  assert.equal(older.date, '2026-12-08');
  assert.match(older.markdown, /^Lorem ipsum/);
});

test('readPosts accepts an upper-case .MD extension', async () => {
  const { mkdtemp, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'journal-posts-'));
  await writeFile(join(dir, '2026-12-10-shouty.MD'), 'Lorem.');
  const [post] = await readPosts(dir);
  assert.equal(post.slug, '2026-12-10-shouty');
});
