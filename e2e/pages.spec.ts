import AxeBuilder from '@axe-core/playwright';

import { SITEMAP_PAGES, expect, test } from './fixtures';

/** Prerendered HTML as crawlers and link-preview bots get it: before any JavaScript runs. */
test.describe('prerendered HTML', () => {
  for (const page of SITEMAP_PAGES) {
    test(`${page.path} carries its own SEO tags`, async ({ request }) => {
      const response = await request.get(page.path);
      expect(response.status()).toBe(200);
      const html = await response.text();

      expect(html).toContain(`<html lang="${page.lang}"`);
      expect(html).toMatch(/<title>[^<]+ — Roar of the Waves<\/title>/);
      expect(html).toContain(`<link rel="canonical" href="${page.loc}">`);
      expect(html).toContain(`<meta property="og:url" content="${page.loc}">`);
      expect(html).toContain('<meta name="robots" content="index, follow">');
      for (const [lang, href] of Object.entries(page.alternates)) {
        expect(html).toContain(`<link rel="alternate" hreflang="${lang}" href="${href}">`);
      }
    });
  }

  test('only the home pages preload the hero image', async ({ request }) => {
    for (const page of SITEMAP_PAGES) {
      const html = await (await request.get(page.path)).text();
      const isHome = page.path === '/' || page.path === '/ru';
      expect(html.includes('hero-640.avif 640w'), page.path).toBe(isHome);
    }
  });
});

test.describe('hydrated pages', () => {
  for (const page of SITEMAP_PAGES) {
    test(`${page.path} hydrates without errors and has no serious a11y issues`, async ({
      page: tab,
    }) => {
      await tab.goto(page.path);
      await expect(tab.locator('h1')).toBeVisible();
      await expect(tab.locator('html')).toHaveAttribute('lang', page.lang);

      // Reveal-on-scroll content starts transparent; show it so axe checks the real colours.
      await tab.addStyleTag({
        content: '.reveal { opacity: 1 !important; transform: none !important; }',
      });
      const { violations } = await new AxeBuilder({ page: tab })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const serious = violations
        .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
        .map(
          (violation) =>
            `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
        );
      expect(serious).toEqual([]);
    });
  }
});
