import { expect, test } from './fixtures';

test.describe('image carousel', () => {
  test('moves with the arrow buttons and keys, exposing only the active image', async ({
    page,
  }) => {
    await page.goto('/music');
    const gallery = page.getByRole('group', { name: 'Studio screenshots' });
    const counter = page.locator('rotw-image-carousel .counter');
    await expect(counter).toHaveText('1 / 2');
    await expect(gallery.getByRole('img')).toHaveCount(1);

    await page.getByRole('button', { name: 'Next image' }).click();
    await expect(counter).toHaveText('2 / 2');
    await expect(gallery.getByRole('img')).toHaveAttribute('src', /studio-ableton-live/);

    await gallery.focus();
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText('1 / 2');
    await page.keyboard.press('ArrowLeft');
    await expect(counter).toHaveText('2 / 2');
  });

  test('on the About page, the photo frame opens the Coordinates page', async ({ page }) => {
    await page.goto('/about');
    const counter = page.locator('rotw-image-carousel .counter');
    await page.getByRole('button', { name: 'Next photo' }).click();
    await expect(counter).toHaveText('2 / 2');

    await page.locator('rotw-image-carousel [role="group"]').click();
    await expect(page).toHaveURL('/coordinates');
  });
});

test('AI-check tabs follow the WAI-ARIA tabs pattern', async ({ page }) => {
  await page.goto('/ai-check');
  const deezer = page.getByRole('tab', { name: 'Deezer' });
  await expect(deezer).toHaveAttribute('aria-selected', 'true');

  await deezer.focus();
  await page.keyboard.press('ArrowLeft');
  const last = page.getByRole('tab', { name: 'ExifTools' });
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-exiftools');

  await page.keyboard.press('Home');
  await expect(deezer).toBeFocused();
  await page.getByRole('tab', { name: 'WaveSpeed' }).click();
  await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-wavespeed');
});

test.describe('photos page', () => {
  test('selects the newest year and opens the photo in the lightbox', async ({ page }) => {
    await page.goto('/photos');
    const year = page.getByRole('tab', { name: '2026' });
    await expect(year).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'tab-2026');

    const open = page.getByRole('button', { name: /^Open photo: Black-and-white portrait/ });
    await open.click();
    const viewer = page.getByRole('dialog', { name: 'Photo viewer' });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByRole('img')).toHaveAttribute('src', /2026-portrait\.webp$/);
    await expect(viewer.locator('.lb__caption')).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(open).toBeFocused();
  });

  test('is translated under /ru', async ({ page }) => {
    await page.goto('/ru/photos');
    await expect(page.locator('h1')).toHaveText('Зеркало прошлого и настоящего');
    await expect(page.getByRole('tablist', { name: 'Годы' })).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Открыть фото: Чёрно-белый портрет/ }),
    ).toBeVisible();
  });
});
