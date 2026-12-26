import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import ages from '../src/content/problems/18-40.json' with { type: 'json' };

test('shows a new release at the next start, also offline', async ({ page, context }) => {
  const stories = ages.map((s) => ({ ...s, title: `New ${s.title}` }));
  const body = JSON.stringify({ format: 1, number: 1, at: '', stories, withdrawn: [], audio: {} });
  const sha256 = createHash('sha256').update(body).digest('hex');
  await context.route('**/release/latest.json', (route) =>
    route.fulfill({ json: { format: 1, number: 1, at: '', file: 'release-1-abc.json', sha256 } }),
  );
  await context.route('**/release/release-1-abc.json', (route) => route.fulfill({ body, contentType: 'application/json' }));

  const downloaded = page.waitForResponse('**/release/release-1-abc.json');
  await page.goto('/');
  await downloaded;
  await page.getByRole('button', { name: 'Continue in English' }).click();
  await page.getByRole('button', { name: '18 to 40' }).click();
  await page.getByRole('button', { name: /^Call me / }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Tap to pick/ }).first().click();
  await page.getByRole('button', { name: 'See my stories' }).click();
  const released = page.getByRole('button', { name: /New / });
  await expect(page.getByRole('button', { name: new RegExp(ages[0].title) })).toBeVisible();
  await expect(released).toHaveCount(0);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(released).toHaveCount(3);
});
