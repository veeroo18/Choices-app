import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const PET_NAME = 'Zebrafish';
const ALL = { format: 1, google: 'G-ABC1234567', meta: '1234567890123456', counts: true, errors: true, path: true };

/** Answers for our server, Google and Meta, and notes everything that the app sends them. */
async function listen(context: BrowserContext, settings: object) {
  const heard = { counts: [] as Record<string, string>[], others: [] as string[] };
  context.on('request', (request) => {
    if (!request.url().endsWith('/release/path')) expect(request.url() + (request.postData() ?? '')).not.toContain(PET_NAME);
  });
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
  await button(page, 'Continue in English').click();
  await button(page, age).click();
  const parent = button(page, 'I’m a parent or guardian');
  const own = button(page, 'Type my own');
  await parent.or(own).waitFor();
  if (await parent.isVisible()) await parent.click();
  await own.click();
  await page.getByRole('textbox').fill(PET_NAME);
  await button(page, `Call me ${PET_NAME}`).click();
  await button(page, 'Skip').click();
  await button(page, /^(Let’s go!|Start my first story)$/).click();
  await button(page, 'Leave the story').click();
  await page.locator('.stories').or(asks(page)).first().waitFor();
}

async function playFirst(page: Page) {
  await page.locator('.story button').first().click();
  await button(page, 'Start').click();
  for (let n = 1; n <= 5; n++) {
    await expect(page.getByRole('img', { name: `Swipe ${n} of 5` })).toBeVisible();
    if (n === 5) await button(page, 'Pick again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See why').click();
}

/** Notes what is sent about one player. While `online` is false, the server can't be reached. */
async function listenToPaths(context: BrowserContext, server = { online: true }) {
  const paths: Record<string, string>[] = [];
  await context.route(/\/release\/(path|forget)$/, (route) => {
    if (!server.online) return route.abort();
    paths.push({ to: route.request().url().split('/').pop()!, ...route.request().postDataJSON() });
    return route.fulfill({ json: {} });
  });
  return paths;
}

const asks = (page: Page) => page.getByRole('heading', { name: 'What the app shares' });

for (const age of ['8 to 12', '13 to 17'])
  test(`${age}: nothing is asked, loaded or sent`, async ({ page, context }) => {
    const heard = await listen(context, ALL);
    const paths = await listenToPaths(context);
    await open(page, age);
    await expect(asks(page)).toHaveCount(0);
    await playFirst(page);
    await page.goto('/#settings');
    await expect(page.getByRole('heading', { name: 'Your progress' })).toBeVisible();
    await expect(asks(page)).toHaveCount(0);
    expect(heard).toEqual({ counts: [], others: [] });
    expect(paths).toEqual([]);
  });

for (const age of ['18 to 40', '41 to 75'])
  test(`${age}: a no is kept, and totals name nobody`, async ({ page, context }) => {
    const heard = await listen(context, ALL);
    const paths = await listenToPaths(context);
    await open(page, age);
    await expect(asks(page)).toBeFocused();
    await expect(button(page, 'Next')).toBeDisabled();
    await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
    expect(heard).toEqual({ counts: [], others: [] });
    for (const no of await button(page, 'No').all()) await no.click();
    await button(page, 'Next').click();
    await playFirst(page);
    await expect.poll(() => heard.counts.map((c) => c.step)).toEqual(['visit', 'start', '1', '2', '3', '4', 'end']);
    for (const c of heard.counts) expect(Object.keys(c).sort()).toEqual(['age', c.step === 'visit' ? 'language' : 'story', 'step'].sort());
    await page.goto('/');
    await page.reload();
    await expect(page.getByRole('img', { name: '1 of 3 done this week' })).toBeVisible();
    expect(heard.others).toEqual([]);
    expect(heard.counts).toHaveLength(7);
    expect(paths).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });

test('a yes loads only that company, and a later no removes it and its cookies', async ({ page, context }) => {
  const heard = await listen(context, ALL);
  await open(page, '18 to 40');
  await page.getByRole('group', { name: 'May we use Google Analytics?' }).getByRole('button', { name: 'Yes' }).click();
  await page.getByRole('group', { name: 'Can we see your pet name' }).getByRole('button', { name: 'No' }).click();
  await page.getByRole('group', { name: 'May we use Meta Pixel?' }).getByRole('button', { name: 'No' }).click();
  await button(page, 'Next').click();
  await expect.poll(() => heard.others).toEqual(['www.googletagmanager.com']);
  // Google's script ignores its cookie settings unless they come before `config`.
  const calls = await page.evaluate(() => (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((c) => [c[0], c[1]?.cookie_prefix]));
  expect(calls.map(([name]) => name)).toEqual(['consent', 'set', 'js', 'config', 'set', 'event']);
  expect(calls[1][1]).toBe('choices');
  await page.evaluate(() => (document.cookie = 'choices_ga=GA1.1.5; path=/'));

  await page.getByRole('link', { name: 'Settings' }).click();
  const google = page.getByRole('switch', { name: /Google Analytics/ });
  await expect(google).toHaveAttribute('aria-checked', 'true');
  await page.getByText('What each one shares').click();
  await expect(page.getByText('Never your pet name')).toBeVisible();
  await expect(page.getByRole('switch', { name: /Meta Pixel/ })).toHaveAttribute('aria-checked', 'false');
  await Promise.all([page.waitForEvent('load'), google.click()]);
  await expect(google).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => 'gtag' in window)).toBe(false);
  expect(await context.cookies()).toEqual([]);
  expect(heard.others).toHaveLength(1);
});

test('Google learns the page and the step, never the choice or the pet name, and an old yes is asked again', async ({ page, context }) => {
  const heard = await listen(context, { ...ALL, meta: null, path: false });
  await page.addInitScript(() => Object.assign(navigator, { share: async () => {} }));
  await open(page, '18 to 40');
  await button(page, 'Yes').click();
  await button(page, 'Next').click();
  await playFirst(page);
  await page.goto('/#settings');
  await button(page, 'Share my path').click();
  const calls = await page.evaluate(() => (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((c) => [...c]));
  const told = calls.slice(4).map(([kind, what]) => (kind === 'set' ? new URL(what.page_location).pathname : what));
  const story = told.find((t) => t.startsWith('/story/'));
  expect(told).toEqual([
    '/week', 'page_view', story, 'page_view', 'story_start', 'story_swipe_1', 'story_swipe_2', 'story_swipe_3', 'story_swipe_4', 'story_end',
    '/settings', 'page_view', 'share_path',
  ]);
  expect(JSON.stringify(calls)).not.toContain(PET_NAME);

  // The yes as it was saved when Google was told less.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        document.cookie = 'choices_ga=GA1.1.5; path=/';
        const opening = indexedDB.open('smart-choices');
        opening.onsuccess = () => {
          const name = opening.result.objectStoreNames[0];
          const store = opening.result.transaction(name, 'readwrite').objectStore(name);
          store.openCursor().onsuccess = (event) => {
            const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
            if (!cursor) return done();
            cursor.update(JSON.parse(JSON.stringify(cursor.value).replaceAll('googlePages', 'google')));
            cursor.continue();
          };
        };
      }),
  );
  heard.others.length = 0;
  await page.goto('/#week');
  await page.reload();
  await expect(asks(page)).toBeVisible();
  expect(heard.others).toEqual([]);
  await expect.poll(() => context.cookies()).toEqual([]);
  await button(page, 'No').click();
  await button(page, 'Next').click();
  await expect(asks(page)).toHaveCount(0);
  expect(heard.others).toEqual([]);
});

test("Google's cookies from before the fix are removed, and another site's are kept", async ({ page, context }) => {
  await listen(context, ALL);
  const url = 'http://localhost:4173';
  await context.addCookies([{ name: '_ga', value: 'GA1.1.7', url }]);
  await open(page, '18 to 40');
  await expect(asks(page)).toBeVisible();
  expect((await context.cookies()).map((c) => c.name)).toEqual(['_ga']);
  await context.addCookies([{ name: '_ga_SJQZPG4ME3', value: 'GS2.1.7', url }]);
  await page.reload();
  await expect.poll(async () => (await context.cookies()).length).toBe(0);
});

test('changing to an age under 18 takes Google out of the page', async ({ page, context }) => {
  const heard = await listen(context, { ...ALL, meta: null, path: false });
  await open(page, '18 to 40');
  await button(page, 'Yes').click();
  await button(page, 'Next').click();
  await expect.poll(() => heard.others.length).toBe(1);
  await page.getByRole('link', { name: 'Settings' }).click();
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Change', exact: true }).click()]);
  await button(page, '8 to 12').click();
  await expect(button(page, 'I’m a parent or guardian')).toBeVisible();
  expect(await page.evaluate(() => 'gtag' in window)).toBe(false);
  expect(heard.others).toHaveLength(1);
});

test('totals stop when they are turned off, and a player from before is asked when they change pages', async ({ page, context }) => {
  const off = { format: 1, google: null, meta: null, counts: false, errors: false };
  const heard = await listen(context, off);
  await open(page, '18 to 40');
  await expect(asks(page)).toHaveCount(0);
  await context.unroute('**/release/settings.json');
  await context.route('**/release/settings.json', (route) => route.fulfill({ json: { ...ALL, google: null, meta: null, path: false } }));
  const settled = page.waitForResponse('**/release/settings.json');
  await page.reload();
  await settled;
  await expect(page.locator('.story button').first()).toBeVisible();
  await expect(asks(page)).toHaveCount(0);
  await page.getByRole('link', { name: 'My progress', exact: true }).click();
  await expect(asks(page)).toBeVisible();
  await page.getByRole('switch', { name: /Anonymous totals/ }).click();
  await button(page, 'Next').click();
  await page.getByRole('link', { name: 'Stories' }).click();
  await playFirst(page);
  expect(heard.counts).toEqual([]);
});

test('an app that stayed open finds out about Google an hour later, and never asks during a story', async ({ page, context }) => {
  await page.clock.install();
  let settings: object = { ...ALL, google: null, meta: null, path: false, counts: false, errors: false };
  const heard = await listen(context, {});
  await context.route('**/release/settings.json', (route) => route.fulfill({ json: settings }));
  await open(page, '18 to 40');
  settings = { ...settings, google: ALL.google };
  const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange', { bubbles: true })));
  await page.clock.fastForward('30:00');
  await comeBack();
  await page.getByRole('link', { name: 'My progress', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My progress' })).toBeVisible();
  await page.getByRole('link', { name: 'Stories' }).click();

  await page.locator('.story button').first().click();
  await page.clock.fastForward('31:00');
  const settled = page.waitForResponse('**/release/settings.json');
  await comeBack();
  await settled;
  await button(page, 'Start').click();
  await expect(asks(page)).toHaveCount(0);
  await button(page, 'Leave the story').click();
  await expect(asks(page)).toBeVisible();
  await button(page, 'Yes').click();
  await button(page, 'Next').click();
  await expect.poll(() => heard.others).toEqual(['www.googletagmanager.com']);
});

test('a yes shares the pet name and each step, and a no deletes it, also after being offline', async ({ page, context }) => {
  const server = { online: true };
  await listen(context, { ...ALL, google: null, meta: null });
  const paths = await listenToPaths(context, server);
  await open(page, '18 to 40');
  await expect(page.getByText('We never see what you choose.')).toBeVisible();
  await button(page, 'Yes').click();
  await button(page, 'Next').click();
  await playFirst(page);
  await expect.poll(() => paths.map((p) => p.step)).toEqual(['visit', 'start', '1', '2', '3', '4', 'end']);
  const { id } = paths[0];
  expect(id).toMatch(/^[a-f0-9]{32}$/);
  for (const p of paths) {
    expect(p).toMatchObject({ to: 'path', id, name: PET_NAME, age: '18-40' });
    expect(Object.keys(p).sort()).toEqual(['age', 'id', 'name', p.step === 'visit' ? 'language' : 'story', 'step', 'to'].sort());
  }

  await page.goto('/#settings');
  await expect(page.getByText('You also share your pet name')).toBeVisible();
  server.online = false;
  paths.length = 0;
  await page.getByRole('switch', { name: /Your pet name and how you play/ }).click();
  await expect(page.getByText('Nobody else can see it.')).toBeVisible();
  server.online = true;
  await page.reload();
  await expect.poll(() => paths).toEqual([{ to: 'forget', id }]);

  // Another yes is a new start. "Delete everything" deletes it on the server too.
  await page.getByRole('switch', { name: /Your pet name and how you play/ }).click();
  await expect.poll(() => paths.length).toBe(2);
  expect(paths[1].id).not.toBe(id);
  await button(page, 'Delete everything').click();
  await button(page, 'Yes, delete it').click();
  await expect.poll(() => paths[2]).toEqual({ to: 'forget', id: paths[1].id });
});

for (const age of ['8 to 12', '18 to 40'])
  test(`${age}: the summary to send says how far each story went, and not what was chosen`, async ({ page, context }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { value: async (data: object) => void Object.assign(window, { sent: data }) });
    });
    await listen(context, { ...ALL, google: null, meta: null, counts: false, errors: false, path: false });
    await open(page, age);
    const names = await page.locator('.story-text strong').allTextContents();
    await playFirst(page);
    await page.goto('/#week');
    await page.locator('.story-start').click();
    await button(page, 'Start').click();
    await page.locator('.choices button').first().click();
    await expect(page.getByRole('img', { name: 'Swipe 2 of 5' })).toBeVisible();
    await button(page, 'Leave the story').click();
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByText('Send this together with a parent')).toHaveCount(age === '8 to 12' ? 1 : 0);
    await button(page, 'Share my path').click();
    const { text } = await page.evaluate(() => (window as unknown as { sent: { text: string } }).sent);
    expect(await page.locator('.path-summary').textContent()).toBe(text);
    const [who, first, second, ...more] = text.split('\n');
    expect([who, more]).toEqual([`${PET_NAME} (${age})`, []]);
    expect(names.map((n) => `${n}: finished`)).toContain(first);
    expect(names.map((n) => `${n}: stopped after swipe 1`)).toContain(second);
  });
