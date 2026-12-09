import { mkdir, writeFile, rm, copyFile, rename } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPosts } from './posts.js';
import { loadData, mergePosts, checkSite } from './data.js';
import { buildPages } from './site.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

/**
 * Read posts + data.json and generate the site. The new site is written to a
 * temporary folder beside outDir and only swapped in once it is complete, so a
 * failed build never leaves outDir missing or half-written.
 */
export async function build({
  postsDir = join(root, 'posts'),
  dataFile = join(root, 'data.json'),
  outDir = join(root, 'dist'),
  assetsDir = join(here, 'assets'),
} = {}) {
  const data = await loadData(dataFile);
  const posts = mergePosts(await readPosts(postsDir), data);
  checkSite(data.site);
  const pages = buildPages(posts, data.site);

  const tmpDir = `${outDir}.tmp-${process.pid}-${Date.now()}`;
  try {
    for (const { path, html } of pages) {
      const file = join(tmpDir, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, html);
    }
    await copyFile(join(assetsDir, 'style.css'), join(tmpDir, 'style.css'));
    await rm(outDir, { recursive: true, force: true });
    await rename(tmpDir, outDir);
  } catch (err) {
    await rm(tmpDir, { recursive: true, force: true });
    throw err;
  }

  return { posts: posts.length, pages: pages.length, outDir };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  build().then(
    ({ posts, pages, outDir }) => console.log(`Built ${pages} pages from ${posts} posts into ${outDir}`),
    (err) => {
      console.error(`Build failed: ${err.message}`);
      process.exitCode = 1;
    },
  );
}
