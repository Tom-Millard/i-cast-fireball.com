import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../src/serve.js';

let tmp, dir, server, base;
before(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'serve-'));
  dir = join(tmp, 'site');
  await mkdir(dir);
  await mkdir(join(dir, 'posts'));
  await writeFile(join(dir, 'index.html'), 'home');
  await writeFile(join(dir, 'tags.html'), 'tags');
  await writeFile(join(dir, 'posts', 'a.html'), 'post a');
  await writeFile(join(dir, 'style.css'), 'body{}');
  await writeFile(join(dir, 'feed.xml'), '<rss/>');
  await writeFile(join(dir, '404.html'), 'missing');
  await writeFile(join(tmp, 'secret.txt'), 'secret');
  server = createServer(dir);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server.close();
  await rm(tmp, { recursive: true, force: true });
});

const get = (path) => fetch(base + path, { redirect: 'manual' });

test('serves index.html at /', async () => {
  const res = await get('/');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(await res.text(), 'home');
});

test('serves feed.xml as XML', async () => {
  const res = await get('/feed.xml');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'application/xml; charset=utf-8');
  assert.equal(await res.text(), '<rss/>');
});

test('serves x.html at the clean URL /x', async () => {
  assert.equal(await (await get('/posts/a')).text(), 'post a');
  assert.equal(await (await get('/tags')).text(), 'tags');
});

test('redirects .html URLs to their clean form, like Cloudflare', async () => {
  for (const [from, to] of [['/posts/a.html', '/posts/a'], ['/tags.html', '/tags'], ['/index.html', '/']]) {
    const res = await get(from);
    assert.equal(res.status, 307, from);
    assert.equal(res.headers.get('location'), to);
  }
});

test('a trailing slash on a page redirects to the clean URL, like Cloudflare', async () => {
  for (const [from, to] of [['/posts/a/', '/posts/a'], ['/tags/', '/tags']]) {
    const res = await get(from);
    assert.equal(res.status, 307, from);
    assert.equal(res.headers.get('location'), to);
  }
});

test('redirects always stay on this site (no //host open redirect)', async () => {
  const { request } = await import('node:http');
  // fetch() normalises the path, so send the raw request line by hand.
  const location = await new Promise((done, fail) =>
    request(`${base}/.//tags.html`, { path: '/.//tags.html' }, (res) => { res.resume(); done(res.headers.location); })
      .on('error', fail).end());
  assert.equal(location, '/tags');
});

test('.html URLs for missing files are a 404, not a redirect', async () => {
  for (const path of ['/nope.html', '/fooindex.html']) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
  }
});

test('serves other files as-is with their content type', async () => {
  const res = await get('/style.css');
  assert.equal(res.headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal(await res.text(), 'body{}');
});

test('unknown paths get 404.html with a 404 status', async () => {
  for (const path of ['/nope', '/posts/', '/posts/missing']) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.equal(await res.text(), 'missing');
  }
});

test('never serves files outside the site folder', async () => {
  const res = await get('/..%2Fsecret.txt');
  assert.equal(res.status, 404);
  assert.notEqual(await res.text(), 'secret');
});

test('a malformed URL is a 400, not a crash', async () => {
  const res = await get('/%E0%A4%A');
  assert.equal(res.status, 400);
});

test('without a 404.html, unknown paths get a plain 404', async () => {
  const empty = await mkdtemp(join(tmpdir(), 'serve-empty-'));
  const bare = createServer(empty);
  await new Promise((r) => bare.listen(0, '127.0.0.1', r));
  try {
    const res = await fetch(`http://127.0.0.1:${bare.address().port}/nope`);
    assert.equal(res.status, 404);
    assert.equal(await res.text(), 'Not found');
  } finally {
    bare.close();
    await rm(empty, { recursive: true, force: true });
  }
});

test('a folder path without a trailing slash is a 404 (not a file)', async () => {
  const res = await get('/posts');
  assert.equal(res.status, 404);
});

test('files with an unknown extension are served as octet-stream', async () => {
  await writeFile(join(dir, 'notes.xyz'), 'data');
  const res = await get('/notes.xyz');
  assert.equal(res.headers.get('content-type'), 'application/octet-stream');
  assert.equal(await res.text(), 'data');
});
