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
