import { expect, test, type Page } from '@playwright/test';

const mode = (page: Page) => page.locator('html').getAttribute('data-mode');
const ground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const bar = (page: Page) => page.locator('meta[name="theme-color"]').getAttribute('content');

async function openSettings(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue in English' }).click();
  await page.locator('button.age[data-age="18-40"]').click();
  await page.locator('.name-ask').waitFor();
  await page.locator('.bottom .main').click();
  await page.locator('.guide .skip').click();
  await page.locator('.subjects').waitFor();
  for (let i = 0; i < 2; i++) await page.locator('.subject[aria-pressed="false"][aria-disabled="false"]').first().click();
  await page.locator('.bottom .main').click();
  await page.locator('.stories').waitFor();
  await page.locator('nav a[href="#settings"]').click();
}

test('the page follows the device until light or dark is chosen', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openSettings(page);
  const pick = (name: string) => page.getByRole('group', { name: 'Light or dark' }).getByRole('button', { name });
  await expect(pick('System')).toHaveAttribute('aria-pressed', 'true');
  expect(await mode(page)).toBe('dark');
  const dark = await ground(page);
  const darkBar = await bar(page);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => mode(page)).toBe('light');
  expect(await ground(page)).not.toBe(dark);
  await expect.poll(() => bar(page)).not.toBe(darkBar);

  await pick('Dark').click();
  await expect(pick('Dark')).toHaveAttribute('aria-pressed', 'true');
  expect(await ground(page)).toBe(dark);
  expect(await bar(page)).toBe(darkBar);

  await page.reload();
  await expect(pick('Dark')).toHaveAttribute('aria-pressed', 'true');
  expect(await mode(page)).toBe('dark');
  await page.goto('/privacy.html');
  expect(await mode(page)).toBe('dark');
});
