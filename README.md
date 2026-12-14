# Work journal

A small, fast, accessible blog for logging day-to-day work. You write posts in Markdown,
describe them in `data.json`, and a short Node script turns them into a plain HTML site in `dist/`.
The pages use system fonts, need no JavaScript, and work in light and dark mode.

## Getting started

You need [Node.js](https://nodejs.org/) 26 or newer (the version is in `.nvmrc`; with nvm, run `nvm use`).

```sh
npm install
npm run dev
```

Then open <http://localhost:8080>. `npm run dev` builds the site and serves it the way Cloudflare
does, with clean URLs like `/posts/2026-12-10-fixed-the-login-bug` (no `.html`). Opening the files
straight from disk won't work, because links don't include `.html`. After editing, stop the server
(Ctrl+C) and run `npm run dev` again.

## Writing a post

1. **Create the Markdown file** in `posts/`, named with the date and a short name:

   ```
   posts/2026-12-10-fixed-the-login-bug.md
   ```

   The date in the filename is the post's date. The file holds just the body of the post,
   written in normal Markdown. Don't add a title, because it comes from `data.json`.

2. **Describe it in `data.json`** under `posts`, using the filename without `.md` as the key:

   ```json
   "2026-12-10-fixed-the-login-bug": {
     "title": "Fixed the login bug",
     "summary": "One or two sentences for search results and link previews.",
     "tags": ["debugging", "auth"]
   }
   ```

3. **Build:** `npm run build`.

4. **Proofread (optional):** in Claude Code, run `/review-post` (or `/review-post <slug>`). It fixes
   spelling, typos and clear grammar slips in the post and its `data.json` entry, suggests tags,
   and lists every change so you can check them with `git diff`. It keeps your wording and tone;
   anything that would need rewording is suggested, not changed.

If a post is missing from `data.json` (or `data.json` lists a post that doesn't exist), the build
stops and tells you which one. Your existing `dist/` is left untouched.

## Sandbox

Anything you put in `sandbox/` is published as-is at `/sandbox/`: `sandbox/thing/index.html`
is served at `/sandbox/thing`. It isn't linted, tested or checked, so it's a place for experiments.
Everything in it is public once deployed, except files whose names start with a dot (like `.env`).

## data.json reference

```json
{
  "site": {
    "title": "Work journal",
    "url": "https://example.com",
    "description": "Used for the home page's search and link previews.",
    "lang": "en-GB",
    "github": "https://github.com/you"
  },
  "posts": { "...": "one entry per post, as above" }
}
```

| Post field | Required | Used for |
|---|---|---|
| `title` | yes | Page heading, browser tab, link previews |
| `summary` | yes | Search results and link previews when there's no `description` (pages show the whole post) |
| `tags` | yes | Tag links, and a page for each tag. Can be an empty list. |
| `description` | no | Search results and LinkedIn/social previews. Defaults to `summary`. |
| `image` | no | Picture for social previews (`og:image`). A full URL, or a path on your site. |

Set `site.url` to your real address. It's used for canonical links and social previews.
`site.github` is optional: when set, a GitHub icon linking to it sits in the middle of the footer.

**Tags:** `Front End` and `front end` count as the same tag and share the page `/tags/front-end`.
Tags that would clash on one page (like `C++` and `C#`) stop the build so you can rename one.

## Commands

| Command | Does |
|---|---|
| `npm run build` | Build the site into `dist/` |
| `npm test` | Run the tests |
| `npm run test:coverage` | Run the tests with a coverage report; fails below 100% |
| `npm run lint` | Check the code with ESLint |
| `npm run a11y` | Build, then check every page for accessibility problems (html-validate, then axe-core in light and dark mode). The first time, run `npx playwright install chromium` to download the browser it uses |
| `npm run audit` | Check dependencies for known vulnerabilities |
| `npm run check` | Lint, test with coverage, build and check accessibility: what CI runs. Do this before opening a PR |
| `npm run test:watch` | Re-run tests when files change |
| `npm run clean` | Delete `dist/` |
| `npm run dev` | Build, then serve the site at <http://localhost:8080> (set `PORT` to change it) |
| `npm run deploy` | Run `npm run check`, then publish to Cloudflare Workers |

## What gets built

```
dist/
  index.html            every post in full, newest first
  posts/<slug>.html     one page per post
  posts.html            every post's title and date, newest first
  tags.html             all tags A to Z, with counts
  tags/<tag>.html       one page per tag
  404.html              "Page not found", served by your host for broken links
  feed.xml              RSS feed of every post in full, linked from every page's <head>
  style.css
```

`dist/` is a plain static site, but links leave off `.html`, so the host must serve `posts/x.html`
at `/posts/x`. Cloudflare and `npm run dev` do; most static hosts (Netlify, GitHub Pages) do too.
`404.html` is shown for missing pages; its links start from the root of `site.url`.
Don't edit files in `dist/`; they're replaced on every build.

## Deploying to Cloudflare

The site is hosted on Cloudflare Workers (config in `wrangler.jsonc`).

**Automatic:** every merge into `main` deploys. CI runs on `main`, and if **CI passed** is green
the **Deploy** job builds the site, publishes it, and checks the live pages respond. It uses the
`CLOUDFLARE_API_TOKEN` repository secret. To redeploy without a merge, open **Actions → CI → Run
workflow** on `main`. Deploys show under the repo's **Environments → production**.

**Manual (from your machine):**

1. Put a Cloudflare API token in `.env` (it's git-ignored):

   ```
   CLOUDFLARE_API_TOKEN=...
   ```

   Create it at <https://dash.cloudflare.com/profile/api-tokens> with the
   **Edit Cloudflare Workers** template.
2. Run `npm run deploy`. It lints, runs the tests, builds `dist/`, and uploads it. If the tests or the
   build fail, nothing is deployed.

The live site is at <https://i-cast-fireball.com>. Pages are served at clean URLs
(`/posts/x`); old `.html` addresses redirect to them, and unknown paths get `404.html`. `site.url` in
`data.json` must match this address.

## Changes and CI

`main` is protected: changes go in through a pull request, and the PR can only be merged once
the **CI passed** check is green. CI (`.github/workflows/ci.yml`) runs on every PR into `main`:

- **Lint**: ESLint.
- **Tests**: the tests with code coverage, and a real `npm run build`, on Node 26 (from `.nvmrc`).
  Coverage of `src/` must stay at 100% for lines, branches and functions, or CI fails.
  The coverage table is shown on each CI run's **Summary** page.
- **Accessibility**: builds the site, checks the HTML with html-validate (its accessibility rules
  included), then opens every page (not `sandbox/`) in headless Chromium in light and dark mode and
  runs axe-core against WCAG 2.2 AA. Any problem fails CI, with the page and rule in the log.
- **Security**: `npm audit`, npm registry signature checks, dependency review of the PR's changes,
  and CodeQL code scanning.

It also runs weekly to catch newly published vulnerabilities.

**Dependabot** opens up to two PRs every Monday: one with all npm updates, one with all GitHub
Actions updates. They merge themselves (squash) as soon as CI passes. If CI fails, the PR stays
open for you to fix or close.

## Project layout

```
posts/        your Markdown posts
data.json     site settings and post details
src/          the generator and dev server (src/assets/style.css is the stylesheet to edit)
scripts/      a11y.js, the axe-core accessibility check (`npm run a11y`)
test/         tests (Node's built-in test runner)
.github/      CI workflow, Dependabot config, and the branch protection ruleset for main
spec/         the original HTML design mock-up, kept for reference
```

## Not included (yet)

- Pagination, so every post goes on the home page
- Copying images into `dist/`. Put images wherever your host serves them and reference them by path or URL.
