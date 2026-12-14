// Local dev server for dist/, with the same URL rules Cloudflare uses in production
// (assets.html_handling "auto-trailing-slash" + not_found_handling "404-page"):
//   /           -> index.html
//   /posts/x    -> posts/x.html
//   /posts/x.html -> 307 redirect to /posts/x (if the file exists)
//   /posts/x/   -> 307 redirect to /posts/x (if posts/x.html exists)
//   anything else that isn't a file -> 404.html with status 404
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

export function createServer(dir) {
  const root = resolve(dir);
  // Resolve a URL path to a file inside root, or null. Never escapes root.
  const file = async (path) => {
    const full = resolve(root, `.${path}`);
    if (full !== root && !full.startsWith(root + sep)) return null;
    try {
      return (await stat(full)).isFile() ? full : null;
    } catch {
      return null;
    }
  };

  return http.createServer(async (req, res) => {
    const send = async (status, path) => {
      const body = await readFile(path); // read first, so a failure can still become a 400
      res.writeHead(status, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    };
    // Collapse leading slashes: "//host" in a Location header would leave the site.
    const redirect = (to, search) => {
      res.writeHead(307, { location: to.replace(/^\/+/, '/') + search });
      res.end();
    };
    try {
      const { pathname, search } = new URL(req.url, 'http://localhost');
      const path = decodeURIComponent(pathname);

      if (path.endsWith('.html') && await file(path)) {
        return redirect(pathname.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, ''), search);
      }
      if (path.length > 1 && path.endsWith('/') && await file(`${path.slice(0, -1)}.html`)) {
        return redirect(pathname.slice(0, -1), search);
      }
      const found = await file(path.endsWith('/') ? `${path}index.html` : path) ?? await file(`${path}.html`);
      if (found) return await send(200, found);
      const notFound = await file('/404.html');
      if (notFound) return await send(404, notFound);
      res.writeHead(404).end('Not found');
    } catch {
      res.writeHead(400).end('Bad request');
    }
  });
}

// Command-line entry point. Excluded from coverage: it only wires the tested code to
// the real folders and the console (`npm run dev` runs it), and testing it would touch the real dist/.
/* node:coverage disable */
if (import.meta.main) {
  const dist = join(import.meta.dirname, '..', 'dist');
  const port = Number(process.env.PORT) || 8080;
  createServer(dist)
    .on('error', (err) => {
      console.error(err.code === 'EADDRINUSE' ? `Port ${port} is in use; try PORT=8081 npm run dev` : err.message);
      process.exitCode = 1;
    })
    .listen(port, '127.0.0.1', () => console.log(`Serving ${dist} at http://localhost:${port}`));
}
/* node:coverage enable */
