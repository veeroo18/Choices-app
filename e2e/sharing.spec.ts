import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const ALL = { format: 1, google: 'G-ABC1234567', meta: '1234567890123456', counts: true, errors: true };

/** Answers for our server, Google and Meta, and notes everything that the app sends them. */
async function listen(context: BrowserContext, settings: object) {
  const heard = { counts: [] as Record<string, string>[], others: [] as string[] };
  await context.route('**/release/settings.json', (route) => route.fulfill({ json: settings }));
  await context.route('**/release/count', (route) => {
    const request = route.request();
    expect(request.headers().cookie).toBeUndefined();
    heard.counts.push(request.postDataJSON());
    return route.fulfill({ json: {} });
  });
  await context.route(/googletagmanager|google-analytics|facebook/, (route) => {
    heard.others.push(new URL(route.request().url()).host);
    return route.fulfill({ body: '', contentType: 'text/javascript' });
  });
  return heard;
}

async function open(page: Page, age: string) {
  const settled = page.waitForResponse('**/release/settings.json');
  await page.goto('/');
  await settled;
  await button(page, age).click();
  const parent = button(page, 'I’m a parent or guardian');
  const pick = page.getByRole('heading', { name: 'Pick 2 subjects' });
  await parent.or(pick).waitFor();
  if (await parent.isVisible()) await parent.click();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
}

async function playFirst(page: Page) {
  await page.locator('.story button').first().click();
  await button(page, 'Begin').click();
  for (let n = 1; n <= 5; n++) {
    await expect(page.getByRole('img', { name: `Swipe ${n} of 5` })).toBeVisible();
    if (n === 5) await button(page, 'Choose again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See how you got here').click();
}

const asks = (page: Page) => page.getByRole('heading', { name: 'What the app shares' });

for (const age of ['8 to 12', '13 to 17'])
  test(`${age}: nothing is asked, loaded or sent`, async ({ page, context }) => {
    const heard = await listen(context, ALL);
    await open(page, age);
    await expect(asks(page)).toHaveCount(0);
    await playFirst(page);
    await page.goto('/#settings');
    await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
    await expect(asks(page)).toHaveCount(0);
    expect(heard).toEqual({ counts: [], others: [] });
  });

for (const age of ['18 to 40', '41 to 75'])
  test(`${age}: a no is kept, and totals name nobody`, async ({ page, context }) => {
    const heard = await listen(context, ALL);
    await open(page, age);
    await expect(asks(page)).toBeFocused();
    await expect(button(page, 'Continue')).toBeDisabled();
    await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
    expect(heard).toEqual({ counts: [], others: [] });
    for (const no of await button(page, 'No').all()) await no.click();
    await button(page, 'Continue').click();
    await playFirst(page);
    await expect.poll(() => heard.counts.map((c) => c.step)).toEqual(['visit', 'start', '1', '2', '3', '4', 'end']);
    for (const c of heard.counts) expect(Object.keys(c).sort()).toEqual(['age', c.step === 'visit' ? 'language' : 'story', 'step'].sort());
    await page.goto('/');
    await page.reload();
    await expect(page.getByRole('img', { name: '1 of 3 done this week' })).toBeVisible();
    expect(heard.others).toEqual([]);
    expect(heard.counts).toHaveLength(7);
    expect(await context.cookies()).toEqual([]);
  });

test('a yes loads only that company, and a later no removes it and its cookies', async ({ page, context }) => {
  const heard = await listen(context, ALL);
  await open(page, '18 to 40');
  await page.getByRole('group', { name: 'May we use Google Analytics?' }).getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('group', { name: 'May we use Meta Pixel?' }).getByRole('button', { name: 'No' }).click();
  await button(page, 'Continue').click();
  await expect.poll(() => heard.others).toEqual(['www.googletagmanager.com']);
  await page.evaluate(() => (document.cookie = 'choices_ga=GA1.1.5; path=/'));

  await page.getByRole('link', { name: 'Settings' }).click();
  const google = page.getByRole('switch', { name: /Google Analytics/ });
  await expect(google).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('switch', { name: /Meta Pixel/ })).toHaveAttribute('aria-checked', 'false');
  await Promise.all([page.waitForEvent('load'), google.click()]);
  await expect(google).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => 'gtag' in window)).toBe(false);
  expect(await context.cookies()).toEqual([]);
  expect(heard.others).toHaveLength(1);
});

test('changing to an age under 18 takes Google out of the page', async ({ page, context }) => {
  const heard = await listen(context, { ...ALL, meta: null });
  await open(page, '18 to 40');
  await button(page, 'Yes').click();
  await button(page, 'Continue').click();
  await expect.poll(() => heard.others.length).toBe(1);
  await page.getByRole('link', { name: 'Settings' }).click();
  await Promise.all([page.waitForEvent('load'), button(page, 'Change').click()]);
  await button(page, '8 to 12').click();
  await expect(button(page, 'I’m a parent or guardian')).toBeVisible();
  expect(await page.evaluate(() => 'gtag' in window)).toBe(false);
  expect(heard.others).toHaveLength(1);
});

test('totals stop when they are turned off, and a player from before is asked only at the next start', async ({ page, context }) => {
  const off = { format: 1, google: null, meta: null, counts: false, errors: false };
  const heard = await listen(context, off);
  await open(page, '18 to 40');
  await expect(asks(page)).toHaveCount(0);
  await context.unroute('**/release/settings.json');
  await context.route('**/release/settings.json', (route) => route.fulfill({ json: { ...ALL, google: null, meta: null } }));
  const settled = page.waitForResponse('**/release/settings.json');
  await page.reload();
  await settled;
  await expect(page.locator('.story button').first()).toBeVisible();
  await expect(asks(page)).toHaveCount(0);
  await page.reload();
  await expect(asks(page)).toBeVisible();
  await page.getByRole('switch', { name: /Anonymous totals/ }).click();
  await button(page, 'Continue').click();
  await playFirst(page);
  expect(heard.counts).toEqual([]);
});
