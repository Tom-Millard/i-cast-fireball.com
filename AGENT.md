# AGENT.md

Notes for AI coding agents working on this repo. Humans: see `README.md`.

## What this is

A tiny static site generator for a personal work journal, written in Node (ESM, no framework).
`posts/*.md` + `data.json` → `npm run build` → plain HTML in `dist/`.

## Commands

| Command | What it does |
|---|---|
| `npm test` | Run all tests (`node --test test/`). Must pass before you finish. |
| `npm run test:coverage` | Tests + coverage of `src/` (Node's built-in coverage). Fails below 100% lines/branches/functions. |
| `npm run lint` | ESLint (`eslint.config.js`). Must pass before you finish. |
| `npm run lint:html` | html-validate (`.htmlvalidate.json`: `recommended` + `a11y` presets) on all of `dist/` except `sandbox/` (`.htmlvalidateignore`). Needs a build first. Off: `no-inline-style` (Mermaid SVGs in posts use it) and `long-title` (SEO, not accessibility). |
| `npm run a11y` | build && lint:html && `scripts/a11y.js` (axe-core, WCAG 2.2 A/AA + best practice, every page in light and dark mode). Needs Chromium once: `npx playwright install chromium`. |
| `npm run audit` | `npm audit --audit-level=moderate`. |
| `npm run check` | lint && test:coverage && a11y (which builds): the local equivalent of CI. |
| `npm run test:watch` | Re-run tests on change. |
| `npm run build` | Build the real site into `dist/`. |
| `npm run clean` | Delete `dist/`. |
| `npm run dev` | Build, then serve `dist/` at http://localhost:8080 with Cloudflare's URL rules (`src/serve.js`). |
| `npm run deploy` | `npm run check` && `wrangler deploy` from this machine. Publishes publicly: only when asked. Normally CI deploys on merge to main. |

Requires Node ≥ 26. Always target the latest Node release: `.nvmrc` is the single source
(CI reads it); when a new Node major ships, bump `.nvmrc` and `engines` together and use its new APIs
(e.g. `import.meta.dirname`, `import.meta.main`). The only runtime dependency is `marked`; dev dependencies are
`wrangler`, `eslint`, `@eslint/js`, `globals`, and for accessibility `html-validate`, `playwright` and
`@axe-core/playwright`. Don't add packages without a clear need.

## Layout

```
posts/YYYY-MM-DD-slug.md   post bodies (Markdown only, no front matter)
data.json                  site settings + per-post metadata, keyed by slug
src/
  serve.js      `npm run dev` server (node:http, no deps). Mirrors wrangler.jsonc's URL rules; keep in step.
  build.js      entry point / CLI; orchestrates, writes dist/ atomically (temp dir + rename)
  posts.js      parseFilename(), readPosts()
  data.js       loadData(), checkSite(), mergePosts() — all validation lives here
  site.js       buildPages(posts, site) -> [{ path, html }] (pages + feed.xml); pure, no I/O
  templates.js  escapeHtml, formatDate, tagSlug, layout, postCard, stamp, tagList, rss (RSS 2.0 feed)
  assets/style.css   the stylesheet copied to dist/ — edit THIS one
wrangler.jsonc  Cloudflare config: html_handling "auto-trailing-slash" (clean URLs, .html -> 307)
                and not_found_handling "404-page". No Worker script; Cloudflare serves dist/ directly.
eslint.config.js  lint rules (flat config)
.htmlvalidate.json  html-validate rules for `npm run lint:html`; .htmlvalidateignore skips dist/sandbox/
scripts/a11y.js  axe-core check: serves dist/ with src/serve.js, runs axe in Playwright Chromium on every
                page (not sandbox/) in light and dark. Outside src/, so not under the coverage rule.
.github/workflows/ci.yml  CI: lint, tests (Node from .nvmrc), accessibility (`npm run a11y`), npm audit,
                dependency review, CodeQL.
                The "CI passed" job gates merges; add any new job to its `needs`.
                On main (push or manual run) a Deploy job runs after "CI passed": build,
                `wrangler deploy` (CLOUDFLARE_API_TOKEN repo secret), then a live smoke test.
                Merging to main = deploying to production.
.github/rulesets/main.json  branch protection for main (PR + "CI passed" + CodeQL). Applied in
                GitHub settings; editing this file alone changes nothing.
.github/dependabot.yml  weekly grouped npm + Actions updates. Actions are pinned to commit SHAs.
.github/workflows/dependabot-auto-merge.yml  enables auto-merge on Dependabot PRs; GitHub merges
                them once "CI passed" is green.
test/           one *.test.js per src module + build.test.js (whole-site, temp dirs)
test/fixtures/  small posts/ + data.json used by tests
.claude/agents/post-reviewer.md  proofreading subagent for posts (spelling, grammar slips, tags;
                keeps the author's voice). .claude/skills/review-post/ runs it as `/review-post`.
sandbox/        the owner's experiments, published as-is at /sandbox/ (dotfiles excluded). Ignore it:
                don't lint, test, review or edit anything in it. ESLint and CodeQL skip it.
spec/           the original hand-made HTML design. Reference only; never edited by the build.
dist/           generated output. Never edit by hand; it's git-ignored.
```

## data.json shape

```json
{
  "site": { "title": "…", "url": "https://…", "description": "…", "lang": "en-GB",
            "github": "optional; adds a GitHub icon link in the footer" },
  "posts": {
    "2026-12-09-description": {
      "title": "required", "summary": "required", "tags": ["required", "array"],
      "description": "optional, defaults to summary (meta description / og:description)",
      "image": "optional path or URL, becomes og:image"
    }
  }
}
```

The key is the post's filename without `.md`. The date comes from the filename only (no times).

## Rules the build enforces (keep them)

- Every `.md` needs a `data.json` entry and every entry needs a `.md`. Mismatch = build fails.
- Post headings start at `##`: the title is the page's h1, so a `#` (or `===`) heading fails the build.
  On home and tag pages the title is an h2, so `site.js` renders post headings one level lower there.
- `site.title` and an absolute `site.url` are required.
- Tags: repeats on a post (case/space-insensitive) are de-duplicated. A tag must have a non-empty
  `tagSlug`. Two *different* tags that slug to the same page fail the build.
- All validation runs before anything is written. `dist/` is replaced only after a complete
  build succeeds.

## How to work here

- **Proofreading posts:** the owner has dyslexia. Use the `post-reviewer` subagent (`/review-post`)
  for posts: fix spelling and clear slips only, never reword or restyle their writing.

- **Coverage is 100%** (lines, branches, functions) for `src/`, enforced in CI. Every new line and
  branch needs a test. The only exclusions are the `if (import.meta.main)` command-line blocks in
  `build.js` and `serve.js` (`/* node:coverage disable */`). Don't add exclusions to dodge a test;
  if something seems untestable, refactor it so the logic is testable.
- **TDD.** Write or extend a failing test first, see it fail, then implement. Use `node:test` +
  `node:assert/strict`; no test framework. Keep `site.js`/`templates.js` pure so they're unit-testable.
- **Keep it minimal.** The owner prefers the least code that does the job. Don't add features
  (pagination, image copying) unless asked.
- **Ask before implementing** anything non-trivial or ambiguous. Plan first, then confirm.
- **Escape everything** from `data.json` with `escapeHtml`. Markdown bodies are trusted (owner-written) and
  rendered by `marked` unescaped.
- Dates are `YYYY-MM-DD` strings and are formatted in UTC so the day never shifts.
- URLs are clean: links and canonical/og URLs never end in `.html` (`posts/x`, `tags`, home is the
  folder itself). Files are still written as `*.html`; the host (Cloudflare, `npm run dev`) maps
  `/x` to `x.html`, so `dist/` does NOT work opened from disk.
- Links between pages are relative (`root` = `"./"` or `"../"`).
  Exception: `404.html` uses root-absolute links (the pathname of `site.url`) because hosts serve it
  at any depth; it's `noindex` with no canonical.
  Canonical/og URLs are absolute, built from `site.url`.

## Design constraints (from spec/)

- System font stacks only (no web fonts). Minimal / zero JS (currently none).
- One column, max 750px. Traditional post format: **title, then date**, the full post, tag chips.
- `posts` lists every post's title and date (the archive); nav is Posts + Tags.
- No pagination: every post is on the home page, in full (tag pages show their posts in full too); each tag has its own page at `tags/<slug>` (file `tags/<slug>.html`).
- Accessibility first: skip link, visible focus, `aria-current` nav, labelled tag lists,
  `<time datetime>`, a visually-hidden `<h1>` on pages without a visible one, AA contrast,
  light + dark via `light-dark()` and `prefers-color-scheme`. `npm run a11y` (in CI) enforces
  what it can; fix the page, never turn off an accessibility rule to make it pass.

## Environment notes

- Dev machine is WSL2. Run `npm run dev`, then open http://localhost:8080 in Chrome on Windows
  (WSL2 forwards localhost).
- Git repo: https://github.com/Tom-Millard/i-cast-fireball.com. `main` is protected: work on a branch
  and open a PR; CI must pass to merge. Never commit `.env`.
- Deploys go to Cloudflare Workers (`work-journal`, https://i-cast-fireball.com, custom domain in wrangler.jsonc).
  Wrangler reads `CLOUDFLARE_API_TOKEN` from `.env` automatically. Never print or commit `.env`.
