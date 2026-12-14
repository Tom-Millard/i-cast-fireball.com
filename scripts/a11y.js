// Accessibility check of the built site: `npm run a11y` (builds first).
// Serves dist/ with the dev server's URL rules, opens every page (except sandbox/)
// in headless Chromium in light and dark mode, and runs axe-core (WCAG 2.2 A/AA
// + best practice). Exits 1 and lists each problem if any are found.
// Needs a browser once per machine: `npx playwright install chromium`.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { createServer } from '../src/serve.js';

const DIST = join(import.meta.dirname, '..', 'dist');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

// dist/posts/x.html -> /posts/x, dist/index.html -> /
const paths = readdirSync(DIST, { recursive: true })
  .map((f) => f.split('\\').join('/'))
  .filter((f) => f.endsWith('.html') && !f.startsWith('sandbox/'))
  .map((f) => `/${f.replace(/\.html$/, '').replace(/^index$/, '')}`)
  .sort();

const server = createServer(DIST).listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

let problems = 0;
try {
  for (const colorScheme of ['light', 'dark']) {
    const context = await browser.newContext({ colorScheme });
    const page = await context.newPage();
    for (const path of paths) {
      const response = await page.goto(base + path);
      // A bad URL mapping would serve 404.html, which axe would happily pass.
      if (response?.status() !== 200) throw new Error(`${path} returned ${response?.status()}`);
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      for (const v of violations) {
        problems++;
        console.error(`✗ ${path} (${colorScheme}) ${v.id} [${v.impact}]: ${v.help}\n  ${v.helpUrl}`);
        for (const node of v.nodes) console.error(`    ${node.target.join(' ')}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}

console.log(`Checked ${paths.length} pages in light and dark mode: ${problems} problem(s).`);
if (problems) process.exitCode = 1;
