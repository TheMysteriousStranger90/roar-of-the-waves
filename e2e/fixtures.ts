import { readFileSync } from 'node:fs';

import { expect, test as base } from '@playwright/test';

export { expect };

declare global {
  interface Window {
    __cspViolations: string[];
  }
}

export const ORIGIN = 'https://roar-of-the-waves.vercel.app';

export interface SitemapPage {
  /** Path on this site, e.g. `/` or `/ru/music`. */
  readonly path: string;
  readonly loc: string;
  readonly lang: 'en' | 'ru';
  /** hreflang → absolute URL, as listed in the sitemap. */
  readonly alternates: Readonly<Record<string, string>>;
}

/** Every indexable page, read from public/sitemap.xml, so the tests and the sitemap stay in sync. */
export const SITEMAP_PAGES: readonly SitemapPage[] = [
  ...readFileSync('public/sitemap.xml', 'utf8').matchAll(/<url>([\s\S]*?)<\/url>/g),
].map(([, block = '']) => {
  const loc = /<loc>([^<]+)<\/loc>/.exec(block)?.[1] ?? '';
  const path = new URL(loc).pathname;
  const alternates = Object.fromEntries(
    [...block.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => [lang, href]),
  );
  return { path, loc, lang: path === '/ru' || path.startsWith('/ru/') ? 'ru' : 'en', alternates };
});

/**
 * Every test fails on a console error, an uncaught exception or a CSP violation.
 * Third-party requests (SoundCloud widgets) and Vercel's own scripts, which only exist on Vercel,
 * are answered locally so the tests do not depend on the network.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  /**
   * `page.goto` also waits for hydration to finish: Angular drops the `ngh` attributes of the
   * prerendered HTML as it hydrates, and until then clicks and keys do nothing.
   */
  page: async ({ page }, use) => {
    const goto = page.goto.bind(page);
    page.goto = async (url, options) => {
      const response = await goto(url, options);
      await page.waitForFunction(() => document.querySelector('[ngh]') === null);
      return response;
    };
    await use(page);
  },

  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];

      await page.route(/^https?:\/\/(?!localhost)/, (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '' }),
      );
      await page.route('**/_vercel/**', (route) =>
        route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }),
      );
      await page.addInitScript(() => {
        window.__cspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__cspViolations.push(`${event.violatedDirective}: ${event.blockedURI}`);
        });
      });

      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`);
      });
      page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));

      await use(errors);

      const violations = await page
        .evaluate(() => window.__cspViolations ?? [])
        .catch(() => [] as string[]);
      expect([...errors, ...violations.map((v) => `CSP: ${v}`)]).toEqual([]);
    },
    { auto: true },
  ],
});
