// Runs after `ng build` (see the "build" script in package.json).
//
// 1. Page-specific preloads. `src/index.html` is the template of every prerendered page, so it only
//    preloads what every page needs. Here we add what only some pages need:
//    - the hero image (LCP of the home page) goes into `/` and `/ru` only;
//    - Russian pages swap the Latin text fonts for the Cyrillic ones they actually render
//      (the Latin display 300 stays: the brand name in the header is Latin on every page).
//
// 2. 404 page. Angular prerenders every real page, but does not emit a 404 page. Vercel serves
//    `404.html` (with HTTP status 404) for any URL that matches no file, so we derive it from the
//    client-side rendering shell `index.csr.html`: the router resolves the catch-all route to
//    <rotw-not-found>. `noindex` is written into the file up front, so it does not depend on JavaScript.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

const browserDir = join('dist', 'roar-of-the-waves', 'browser');

const HERO_PRELOAD =
  '<link rel="preload" as="image" type="image/avif" fetchpriority="high" ' +
  'imagesrcset="/assets/images/hero/hero-640.avif 640w, /assets/images/hero/hero-1024.avif 1024w, ' +
  '/assets/images/hero/hero-1440.avif 1440w, /assets/images/hero/hero-2000.avif 2000w" imagesizes="100vw">';

const fontPreload = (file) =>
  `<link rel="preload" as="font" type="font/woff2" crossorigin="" href="/fonts/${file}.woff2">`;

/** Latin text fonts preloaded by src/index.html → their Cyrillic counterparts on Russian pages. */
const CYRILLIC_SWAPS = {
  'cormorant-garamond-latin-400-normal': 'cormorant-garamond-cyrillic-400-normal',
  'inter-latin-400-normal': 'inter-cyrillic-400-normal',
};
const CYRILLIC_EXTRA = 'cormorant-garamond-cyrillic-300-normal';

const FIRST_PRELOAD = /<link rel="preload"/;
const FONT_PRELOAD = /<link rel="preload" as="font"[^>]*href="\/fonts\/([\w-]+)\.woff2"[^>]*>/g;

async function findPages(dir) {
  const pages = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) pages.push(...(await findPages(path)));
    else if (entry.name === 'index.html') pages.push(path);
  }
  return pages;
}

function insertBeforeFirstPreload(html, tags, page) {
  if (!FIRST_PRELOAD.test(html)) throw new Error(`postbuild: no <link rel="preload"> in ${page}`);
  return html.replace(FIRST_PRELOAD, `${tags}\n  <link rel="preload"`);
}

const pages = await findPages(browserDir);
let heroPages = 0;
let russianPages = 0;

for (const page of pages) {
  const route = '/' + relative(browserDir, page).split(sep).slice(0, -1).join('/');
  const isRussian = route === '/ru' || route.startsWith('/ru/');
  const isHome = route === '/' || route === '/ru';
  let html = await readFile(page, 'utf8');

  if (isRussian) {
    html = html.replace(FONT_PRELOAD, (tag, file) =>
      CYRILLIC_SWAPS[file] ? tag.replace(file, CYRILLIC_SWAPS[file]) : tag,
    );
    html = insertBeforeFirstPreload(html, fontPreload(CYRILLIC_EXTRA), page);
    russianPages++;
  }
  if (isHome) {
    html = insertBeforeFirstPreload(html, HERO_PRELOAD, page);
    heroPages++;
  }
  if (isRussian || isHome) await writeFile(page, html, 'utf8');
}

if (heroPages !== 2) throw new Error(`postbuild: expected 2 home pages, found ${heroPages}`);
console.log(
  `postbuild: hero preload on ${heroPages} pages, Cyrillic font preloads on ${russianPages} pages`,
);

const shell = await readFile(join(browserDir, 'index.csr.html'), 'utf8');

if (!shell.includes('<head>')) {
  throw new Error('postbuild: <head> not found in index.csr.html');
}

const notFound = shell.replace(
  '<head>',
  '<head>\n  <meta name="robots" content="noindex, follow" />',
);
await writeFile(join(browserDir, '404.html'), notFound, 'utf8');

console.log('postbuild: wrote 404.html');
