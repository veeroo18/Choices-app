import { createHash } from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import ages from '../src/content/problems/18-40.json' with { type: 'json' };

/** A review site with a release, which writes down the files that the app asks for. */
async function serve(context: BrowserContext, number: number, parts: Record<string, object>) {
  const asked: string[] = [];
  await context.unrouteAll();
  const files = Object.entries(parts).map(([name, part]) => {
    const body = JSON.stringify({ format: 1, ...part });
    return { name, body, file: `release-${number}-${name}-abc.json`, sha256: createHash('sha256').update(body).digest('hex') };
  });
  const list = Object.fromEntries(files.map(({ name, file, sha256 }) => [name, { file, sha256 }]));
  await context.route('**/release/latest.json', (route) =>
    route.fulfill({ json: { format: 1, number, at: '', file: 'whole.json', sha256: '', withdrawn: [], parts: list } }),
  );
  await context.route('**/release/release-*.json', (route) => {
    const file = files.find((f) => route.request().url().endsWith(f.file));
    asked.push(file?.name ?? route.request().url());
    return route.fulfill({ body: file?.body, contentType: 'application/json' });
  });
  return asked;
}

async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue in English' }).click();
  await page.getByRole('button', { name: '18 to 40' }).click();
  await page.getByRole('button', { name: /^Call me / }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: /Tap to pick/ }).first().click();
  await page.getByRole('button', { name: 'See my stories' }).click();
}
const named = (word: string) => ages.map((s) => ({ ...s, title: `${word} ${s.title}` }));

test('loads the stories of the age that is played, and a later release for the next start', async ({ page, context }) => {
  const others = { '8-12': { stories: [] }, '18-40-mr': { translations: {} } };
  const asked = await serve(context, 1, { '18-40': { stories: named('New') }, ...others });
  await start(page);
  const stories = (word: string) => page.getByRole('button', { name: new RegExp(`${word} `) });
  await expect(stories('New')).toHaveCount(3);
  expect(asked).toEqual(['18-40']);

  const askedLater = await serve(context, 2, { '18-40': { stories: named('Newer') }, ...others });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => askedLater).toEqual(['18-40']);
  await expect(stories('New')).toHaveCount(3);

  await context.setOffline(true);
  await page.reload();
  await expect(stories('Newer')).toHaveCount(3);
});

test('loads the letters for Marathi and Hindi only when someone picks one, and keeps them', async ({ page, context }) => {
  const fonts: string[] = [];
  context.on('request', (request) => void (request.url().includes('anek') && fonts.push(request.url())));
  await start(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.locator('nav a[href="#settings"]').click();
  await expect(page.getByRole('button', { name: 'मराठी' })).toBeVisible();
  expect(fonts).toEqual([]);

  await page.getByRole('button', { name: 'मराठी' }).click();
  const kept = () => page.evaluate(async () => (await (await caches.open('devanagari')).keys()).length);
  await expect.poll(kept).toBe(1);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'mr');
  const letters = () => page.evaluate(() => [...document.fonts].find((f) => f.family.includes('Anek'))?.status);
  await expect.poll(letters).toBe('loaded');
});
