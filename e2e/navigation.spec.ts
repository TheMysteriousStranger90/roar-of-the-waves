import { expect, test } from './fixtures';

test('the language link opens the same page in the other language and is remembered', async ({
  page,
}) => {
  await page.goto('/music');
  const toRussian = page.locator('header a[hreflang="ru"]');
  await expect(toRussian).toHaveAttribute('href', '/ru/music');

  await toRussian.click();
  await expect(page).toHaveURL('/ru/music');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(page.locator('h1')).toHaveText('Музыка');

  // A visitor who chose Russian is sent from the bare root to /ru on the next visit.
  await page.goto('/');
  await expect(page).toHaveURL('/ru');

  await page.locator('header a[hreflang="en"]').click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('the theme is dark by default, switchable, and survives a reload', async ({ page }) => {
  await page.goto('/about');
  const html = page.locator('html');
  const themeColor = page.locator('meta[name="theme-color"]');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate(() => localStorage.getItem('rotw-theme'))).toBeNull();

  await page.getByRole('button', { name: 'Light theme' }).click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(themeColor).toHaveAttribute('content', '#f4f3f1');

  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(themeColor).toHaveAttribute('content', '#f4f3f1');
  await expect(page.getByRole('button', { name: 'Dark theme' })).toBeVisible();
});

test('main navigation reaches every section', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const [label, path] of [
    ['Music', '/music'],
    ['About', '/about'],
    ['Photos', '/photos'],
    ['Contact', '/contact'],
    ['Home', '/'],
  ] as const) {
    await nav.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(path);
    await expect(nav.getByRole('link', { name: label })).toHaveClass(/is-active/);
  }
});

test.describe('unknown URLs', () => {
  test('get the 404 page with status 404 and noindex', async ({ page, pageErrors }) => {
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    // Chrome logs the 404 of the document itself as a console error; that one is expected.
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/status of 404/.test(e)));

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    await expect(page.getByText('404', { exact: true })).toBeVisible();
  });

  test('under /ru are answered in Russian', async ({ page, pageErrors }) => {
    await page.goto('/ru/no-such-page');
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/status of 404/.test(e)));
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('header a[hreflang="en"]')).toHaveAttribute('href', '/no-such-page');
  });

  test('a trailing slash redirects to the clean URL', async ({ page }) => {
    await page.goto('/music/');
    await expect(page).toHaveURL('/music');
  });
});

test('coordinates tabs follow the WAI-ARIA tabs pattern', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard pattern');
  await page.goto('/coordinates');
  const cinema = page.getByRole('tab', { name: 'Cinema' });
  await expect(cinema).toHaveAttribute('aria-selected', 'true');

  await cinema.focus();
  await page.keyboard.press('ArrowRight');
  const music = page.getByRole('tab', { name: 'Music' });
  await expect(music).toBeFocused();
  await expect(music).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-music');

  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Literature' })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(cinema).toBeFocused();
});
