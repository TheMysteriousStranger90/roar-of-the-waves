import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

async function fillForm(page: Page): Promise<void> {
  await page.getByLabel('Your name').fill('Ada');
  await page.getByLabel('Your email').fill('ada@example.com');
  await page.getByLabel('Subject').fill('Hello');
  await page.getByLabel('Message').fill('A message.');
}

/** Answers POST /api/contact (the Vercel Function is not part of the static build). */
async function stubApi(page: Page, status: number): Promise<{ body: unknown }[]> {
  const calls: { body: unknown }[] = [];
  await page.route('**/api/contact', async (route) => {
    calls.push({ body: route.request().postDataJSON() });
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(status === 200 ? { ok: true } : { ok: false, error: 'server' }),
    });
  });
  return calls;
}

test('the prerendered form stays disabled until the app has hydrated', async ({ request }) => {
  const html = await (await request.get('/contact')).text();
  expect(html).toMatch(/<fieldset[^>]*class="form__fields"[^>]*disabled/);
});

test.describe('after hydration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
    await expect(
      page.getByRole('group').filter({ has: page.getByLabel('Your name') }),
    ).toBeEnabled();
  });

  test('shows field errors and sends nothing while the form is invalid', async ({ page }) => {
    const calls = await stubApi(page, 200);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.getByText('This field is required.')).toHaveCount(4);
    await expect(page.getByLabel('Your name')).toHaveAttribute('aria-invalid', 'true');

    await page.getByLabel('Your email').fill('not-an-email');
    await expect(page.getByText('Please enter a valid email address.')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  test('sends a valid message and clears the form', async ({ page }) => {
    const calls = await stubApi(page, 200);
    await fillForm(page);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(
      page.getByRole('status').filter({ hasText: 'your message has been sent' }),
    ).toBeVisible();
    expect(calls).toEqual([
      {
        body: {
          name: 'Ada',
          email: 'ada@example.com',
          subject: 'Hello',
          message: 'A message.',
          website: '',
        },
      },
    ]);
    await expect(page.getByLabel('Your name')).toHaveValue('');
  });

  test('explains a rate limit', async ({ page, pageErrors }) => {
    await stubApi(page, 429);
    await fillForm(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert')).toContainText('Too many messages');
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/status of 429/.test(e)));
  });

  test('offers the mailbox when sending fails', async ({ page, pageErrors }) => {
    await stubApi(page, 500);
    await fillForm(page);
    await page.getByRole('button', { name: 'Send message' }).click();

    const alert = page.getByRole('alert');
    await expect(alert).toContainText('Something went wrong');
    await expect(alert.getByRole('link')).toHaveAttribute('href', /^mailto:/);
    pageErrors.splice(0, pageErrors.length, ...pageErrors.filter((e) => !/status of 500/.test(e)));
  });
});
