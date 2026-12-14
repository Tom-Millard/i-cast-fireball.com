import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../src/build.js';

const fixtures = join(import.meta.dirname, 'fixtures');

test('build writes the whole site from posts + data.json into outDir', async () => {
  const outDir = await mkdtemp(join(tmpdir(), 'journal-'));
  const result = await build({ postsDir: join(fixtures, 'posts'), dataFile: join(fixtures, 'data.json'), outDir });

  assert.equal(result.posts, 2);
  for (const f of ['index.html', '404.html', 'feed.xml', 'style.css', 'posts.html', 'tags.html', 'tags/planning.html', 'tags/front-end.html',
    'posts/2026-12-08-older-post.html', 'posts/2026-12-09-newer-post.html']) {
    await access(join(outDir, f));
  }
  const post = await readFile(join(outDir, 'posts/2026-12-09-newer-post.html'), 'utf8');
  assert.match(post, /<h1>Newer &lt;post&gt; &amp; things<\/h1>/);
  assert.match(post, /<meta name="description" content="Custom description for search and social\.">/);
  assert.match(post, /<meta property="og:image" content="https:\/\/example\.test\/images\/newer\.png">/);
  assert.match(post, /<pre><code class="language-js">/);
});

test('build empties outDir first so deleted posts do not linger', async () => {
  const outDir = await mkdtemp(join(tmpdir(), 'journal-'));
  await mkdir(join(outDir, 'posts'));
  await writeFile(join(outDir, 'posts', 'stale.html'), 'old');
  await build({ postsDir: join(fixtures, 'posts'), dataFile: join(fixtures, 'data.json'), outDir });
  await assert.rejects(access(join(outDir, 'posts', 'stale.html')));
});

test('build fails and writes nothing when posts and data.json disagree', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'journal-'));
  const dataFile = join(tmp, 'data.json');
  await writeFile(dataFile, JSON.stringify({ site: {}, posts: {} }));
  const outDir = join(tmp, 'dist');
  await assert.rejects(build({ postsDir: join(fixtures, 'posts'), dataFile, outDir }), /no entry in data\.json/);
  await assert.rejects(access(outDir));
});

test('build fails with a clear message when site.url is missing', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'journal-'));
  const data = JSON.parse(await readFile(join(fixtures, 'data.json'), 'utf8'));
  delete data.site.url;
  const dataFile = join(tmp, 'data.json');
  await writeFile(dataFile, JSON.stringify(data));
  await assert.rejects(
    build({ postsDir: join(fixtures, 'posts'), dataFile, outDir: join(tmp, 'dist') }),
    /data\.json "site\.url"/,
  );
});

test('build copies the sandbox folder as-is to sandbox/, leaving out dotfiles', async () => {
  const outDir = await mkdtemp(join(tmpdir(), 'journal-'));
  await build({
    postsDir: join(fixtures, 'posts'), dataFile: join(fixtures, 'data.json'), outDir,
    sandboxDir: join(fixtures, 'sandbox'),
  });
  assert.match(await readFile(join(outDir, 'sandbox/idea/index.html'), 'utf8'), /<p>An idea\.<\/p>/);
  await assert.rejects(access(join(outDir, 'sandbox/.hidden')));
});

test('build works without a sandbox folder', async () => {
  const outDir = await mkdtemp(join(tmpdir(), 'journal-'));
  await build({
    postsDir: join(fixtures, 'posts'), dataFile: join(fixtures, 'data.json'), outDir,
    sandboxDir: join(fixtures, 'no-such-sandbox'),
  });
  await assert.rejects(access(join(outDir, 'sandbox')));
});

test('build leaves the existing site untouched when writing the new one fails', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'journal-'));
  const outDir = join(tmp, 'dist');
  await mkdir(outDir);
  await writeFile(join(outDir, 'index.html'), 'live site');
  await assert.rejects(build({
    postsDir: join(fixtures, 'posts'), dataFile: join(fixtures, 'data.json'), outDir,
    assetsDir: join(tmp, 'no-such-assets'),
  }));
  assert.equal(await readFile(join(outDir, 'index.html'), 'utf8'), 'live site');
  const { readdir } = await import('node:fs/promises');
  assert.deepEqual(await readdir(tmp), ['dist'], 'no temporary folder left behind');
});
