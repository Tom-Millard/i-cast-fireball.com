import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { loadData, mergePosts } from '../src/data.js';

const dataFile = join(import.meta.dirname, 'fixtures/data.json');

const post = (slug, date = slug.slice(0, 10)) => ({ slug, date, markdown: 'Lorem ipsum.' });
const meta = (extra = {}) => ({ title: 'T', summary: 'S', tags: ['a'], ...extra });

test('loadData reads site and posts', async () => {
  const data = await loadData(dataFile);
  assert.equal(data.site.title, 'Test journal');
  assert.ok(data.posts['2026-12-08-older-post']);
});

test('loadData names the file when the JSON is invalid', async () => {
  const bad = join(import.meta.dirname, 'fixtures/posts/2026-12-08-older-post.md');
  await assert.rejects(loadData(bad), /older-post\.md/);
});

test('mergePosts joins markdown posts with their data entry', () => {
  const [merged] = mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': meta() } });
  assert.equal(merged.slug, '2026-12-09-a');
  assert.equal(merged.date, '2026-12-09');
  assert.equal(merged.title, 'T');
  assert.equal(merged.markdown, 'Lorem ipsum.');
});

test('mergePosts defaults description to summary', () => {
  const [merged] = mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': meta() } });
  assert.equal(merged.description, 'S');
});

test('mergePosts sorts newest first, then by slug for the same day', () => {
  const posts = [post('2026-12-07-a'), post('2026-12-09-a'), post('2026-12-09-b')];
  const data = { posts: Object.fromEntries(posts.map((p) => [p.slug, meta()])) };
  assert.deepEqual(mergePosts(posts, data).map((p) => p.slug), ['2026-12-09-b', '2026-12-09-a', '2026-12-07-a']);
});

test('mergePosts fails when a post has no data entry', () => {
  assert.throws(() => mergePosts([post('2026-12-09-a')], { posts: {} }), /2026-12-09-a.*no entry in data\.json/);
});

test('mergePosts fails when data.json lists a post with no markdown file', () => {
  assert.throws(() => mergePosts([], { posts: { '2026-12-09-ghost': meta() } }), /2026-12-09-ghost.*no matching \.md/);
});

test('mergePosts fails when required fields are missing or the wrong type', () => {
  for (const [bad, field] of [[{ title: '' }, 'title'], [{ summary: undefined }, 'summary'], [{ tags: 'a' }, 'tags']]) {
    assert.throws(
      () => mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': meta(bad) } }),
      new RegExp(`2026-12-09-a.*${field}`),
    );
  }
});

test('loadData fails clearly when the JSON is not an object', async () => {
  const { mkdtemp, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(join(tmpdir(), 'journal-data-'));
  for (const body of ['null', '[]', '{"posts": []}']) {
    const file = join(dir, 'data.json');
    await writeFile(file, body);
    await assert.rejects(loadData(file), /must be a JSON object/, body);
  }
});

test('mergePosts fails when optional description or image are not strings', () => {
  for (const [bad, field] of [[{ description: 5 }, 'description'], [{ image: true }, 'image']]) {
    assert.throws(
      () => mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': meta(bad) } }),
      new RegExp(`2026-12-09-a.*${field}`),
    );
  }
});

test('mergePosts removes repeated tags on a post, keeping the first spelling', () => {
  const [merged] = mergePosts([post('2026-12-09-a')], {
    posts: { '2026-12-09-a': meta({ tags: ['Testing', 'b', 'testing', ' TESTING '] }) },
  });
  assert.deepEqual(merged.tags, ['Testing', 'b']);
});

test('mergePosts fails on a tag that cannot become a page name', () => {
  assert.throws(
    () => mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': meta({ tags: ['++'] }) } }),
    /2026-12-09-a.*"\+\+"/,
  );
});

test('mergePosts fails when two different tags would share a page', () => {
  const posts = [post('2026-12-09-a'), post('2026-12-09-b')];
  assert.throws(
    () => mergePosts(posts, { posts: { '2026-12-09-a': meta({ tags: ['C++'] }), '2026-12-09-b': meta({ tags: ['C#'] }) } }),
    /"C\+\+".*"C#"|"C#".*"C\+\+"/,
  );
});

test('mergePosts lets tags differing only in case or spacing share a page', () => {
  const posts = [post('2026-12-09-a'), post('2026-12-09-b')];
  assert.doesNotThrow(() =>
    mergePosts(posts, { posts: { '2026-12-09-a': meta({ tags: ['Front End'] }), '2026-12-09-b': meta({ tags: ['front  end'] }) } }));
});

test('checkSite requires a title and a full url', async () => {
  const { checkSite } = await import('../src/data.js');
  assert.doesNotThrow(() => checkSite({ title: 'J', url: 'https://example.com' }));
  assert.throws(() => checkSite({ url: 'https://example.com' }), /site\.title/);
  assert.throws(() => checkSite({ title: 'J', url: 'example.com' }), /site\.url/);
  assert.throws(() => checkSite(undefined), /site\.title/);
});

test('mergePosts fails when a post entry is not an object', () => {
  assert.throws(() => mergePosts([post('2026-12-09-a')], { posts: { '2026-12-09-a': 'oops' } }), /must be a JSON object/);
});

test('mergePosts treats a missing "posts" as no entries', () => {
  assert.deepEqual(mergePosts([], {}), []);
  assert.throws(() => mergePosts([post('2026-12-09-a')], {}), /2026-12-09-a/);
});

test('mergePosts rejects a post that uses a level-1 heading, since the title is the page h1', () => {
  for (const markdown of ['Intro\n\n# Section', 'Section\n=======']) {
    const p = { ...post('2026-12-09-a'), markdown };
    assert.throws(() => mergePosts([p], { posts: { '2026-12-09-a': meta() } }), /posts\/2026-12-09-a\.md.*level-1 heading.*"##"/);
  }
});

test('mergePosts allows "#" that is not a level-1 heading', () => {
  const p = { ...post('2026-12-09-a'), markdown: '## Section\n\n```sh\n# a comment\n```' };
  assert.equal(mergePosts([p], { posts: { '2026-12-09-a': meta() } }).length, 1);
});
