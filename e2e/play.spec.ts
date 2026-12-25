import { expect, test, type Page } from '@playwright/test';

async function swipe(page: Page, distance: number) {
  const box = (await page.getByTestId('card').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 10 });
  // Let go from a standstill, so that distance decides and not speed.
  await page.waitForTimeout(150);
  await page.mouse.up();
}

test.beforeEach(({ page }) => page.goto('/'));

test('swiping both ways plays through a deck', async ({ page }) => {
  await page.getByRole('button', { name: '8 to 16' }).click();
  await swipe(page, 200);
  await expect(page.getByRole('heading', { name: 'Smart choice' })).toBeFocused();
  await page.getByRole('button', { name: 'Next card' }).click();
  await expect(page.getByText('Card 2 of 2')).toBeVisible();
  await swipe(page, -200);
  await page.getByRole('button', { name: 'See how you did' }).click();
  await expect(page.getByText('2 smart choices out of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.getByText('Card 1 of 2')).toBeVisible();
});

test('a small drag puts the card back', async ({ page }) => {
  await page.getByRole('button', { name: '17 to 40' }).click();
  await swipe(page, 40);
  await expect(page.getByTestId('card')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await expect(page.getByText('Card 1 of 2')).toBeVisible();
});

test('answers work by tap and by keyboard', async ({ page }) => {
  await page.getByRole('button', { name: '41 to 75' }).click();
  await page.getByRole('button', { name: 'Hang up and call the bank' }).click();
  await page.getByRole('button', { name: 'Next card' }).press('Enter');
  await page.getByRole('button', { name: 'Say yes now' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Worth a second thought' })).toBeVisible();
});

test('progress is kept and the app opens without a connection', async ({ page, context }) => {
  await page.getByRole('button', { name: '17 to 40' }).click();
  await page.getByRole('button', { name: 'Keep my phone' }).click();
  await page.getByRole('button', { name: 'Next card' }).click();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Card 2 of 2')).toBeVisible();
});
