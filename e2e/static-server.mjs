// Serves the production build the way Vercel does, for the Playwright tests:
//   - `cleanUrls` + `trailingSlash: false`: `/about` → about/index.html, `/about/` → 308 to `/about`;
//   - a URL that matches no file gets `404.html` with status 404;
//   - the `headers` of vercel.json (CSP included), so a CSP violation fails the tests locally too.
//     `upgrade-insecure-requests` is dropped: it would rewrite http://localhost requests to https.
// `/api/*` is not served; the tests stub it with `page.route`.
//
// Usage: node e2e/static-server.mjs [port]
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

const root = join(process.cwd(), 'dist', 'roar-of-the-waves', 'browser');
const port = Number(process.argv[2] ?? 4300);
const vercel = JSON.parse(await readFile('vercel.json', 'utf8'));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
};

// vercel.json sources here are plain regex groups, e.g. "/(.*)" or "/fonts/(.*)".
const headerRules = (vercel.headers ?? []).map((rule) => ({
  pattern: new RegExp(`^${rule.source}$`),
  headers: rule.headers,
}));

function headersFor(pathname) {
  const result = {};
  for (const rule of headerRules) {
    if (!rule.pattern.test(pathname)) continue;
    for (const { key, value } of rule.headers) {
      result[key] =
        key.toLowerCase() === 'content-security-policy'
          ? value.replace(/;\s*upgrade-insecure-requests/, '')
          : value;
    }
  }
  return result;
}

async function isFile(path) {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

async function resolve(pathname) {
  const local = normalize(join(root, decodeURIComponent(pathname)));
  if (local !== root && !local.startsWith(root + sep)) return null;
  for (const candidate of [local, join(local, 'index.html'), `${local}.html`]) {
    if (await isFile(candidate)) return candidate;
  }
  return null;
}

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${port}`);
  const { pathname } = url;

  if (pathname.length > 1 && pathname.endsWith('/')) {
    response.writeHead(308, { Location: pathname.slice(0, -1) + url.search }).end();
    return;
  }

  const file = pathname.startsWith('/api/') ? null : await resolve(pathname);
  const status = file ? 200 : 404;
  const path = file ?? join(root, '404.html');

  response.writeHead(status, {
    'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream',
    ...headersFor(pathname),
  });
  createReadStream(path).pipe(response);
}).listen(port, () => {
  console.log(`static-server: http://localhost:${port} → ${root}`);
});
