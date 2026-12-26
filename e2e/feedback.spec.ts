import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const PET_NAME = 'Zebrafish';

/** Nothing is switched on, so whatever is sent comes from the feedback. */
async function listen(context: BrowserContext, server = { online: true }, settings: object = {}) {
  const sent: Record<string, unknown>[] = [];
  await context.route('**/release/settings.json', (route) => route.fulfill({ json: { format: 1, ...settings } }));
  await context.route(/\/release\/(feedback|count|path|fault|forget)$/, (route) => {
    if (!server.online) return route.abort();
    expect(route.request().headers().cookie).toBeUndefined();
    sent.push({ to: route.request().url().split('/').pop(), ...route.request().postDataJSON() });
    return route.fulfill({ json: {} });
  });
  return sent;
}

/** Plays the first story of the week up to its conclusion, and returns its title. */
async function playToTheEnd(page: Page, age: string, google = false) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: async (data: object) => void Object.assign(window, { shared: data }) });
  });
  await page.goto('/');
  await button(page, 'Continue in English').click();
  await button(page, age).click();
  const parent = button(page, 'I’m a parent or guardian');
  const own = page.getByRole('textbox', { name: 'Or type your own pet name' });
  await parent.or(own).waitFor();
  if (await parent.isVisible()) await parent.click();
  await own.fill(PET_NAME);
  await button(page, `Call me ${PET_NAME}`).click();
  await button(page, 'Skip').click();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
  if (google) {
    await button(page, 'Yes').click();
    await button(page, 'Continue').click();
  }
  await page.locator('.story button').first().click();
  await expect(button(page, 'Begin')).toBeVisible();
  const title = await page.getByRole('heading', { level: 1 }).textContent();
  await button(page, 'Begin').click();
  for (let n = 1; n <= 5; n++) {
    await expect(page.getByRole('img', { name: `Swipe ${n} of 5` })).toBeVisible();
    if (n === 5) await button(page, 'Choose again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'Give feedback on this story').click();
  await expect(page.getByRole('heading', { name: 'What did you think of this story?' })).toBeFocused();
  return title!;
}

for (const age of ['18 to 40', '41 to 75'])
  test(`${age}: feedback is sent only with Send, without the pet name, and is kept when it fails`, async ({ page, context }) => {
    const server = { online: true };
    const sent = await listen(context, server);
    await playToTheEnd(page, age);
    const send = button(page, 'Send');
    await expect(send).toBeDisabled();
    await button(page, 'Something is wrong').click();
    await button(page, 'Felt real').click();
    await button(page, 'Confusing').click();
    await button(page, 'Confusing').click();
    const note = page.getByRole('textbox', { name: 'Want to say more?' });
    await note.fill(' The ending is too short. ');
    expect(sent).toEqual([]);

    server.online = false;
    await send.click();
    await expect(page.getByRole('alert')).toContainText('This wasn’t sent.');
    await expect(note).toHaveValue(' The ending is too short. ');
    server.online = true;
    await send.click();
    await expect(page.getByText('Thank you!')).toBeFocused();
    expect(sent).toEqual([
      {
        to: 'feedback',
        age: age.replace(' to ', '-'),
        story: expect.stringMatching(/^[a-z0-9-]+$/),
        version: 1,
        language: 'en',
        kinds: ['real', 'wrong'],
        note: 'The ending is too short.',
      },
    ]);
    await button(page, 'See how you got here').click();
    await expect(page.getByRole('heading', { name: 'How you got here' })).toBeVisible();
  });

test('Google learns that feedback was sent, and nothing that it says', async ({ page, context }) => {
  const server = { online: false };
  await listen(context, server, { google: 'G-ABC1234567' });
  await context.route(/googletagmanager/, (route) => route.fulfill({ body: '', contentType: 'text/javascript' }));
  await playToTheEnd(page, '18 to 40', true);
  await button(page, 'Confusing').click();
  await page.getByRole('textbox', { name: 'Want to say more?' }).fill('More dragons');
  const calls = () => page.evaluate(() => (window as unknown as { dataLayer: IArguments[] }).dataLayer.map((c) => [...c]));
  await button(page, 'Send').click();
  await expect(page.getByRole('alert')).toContainText('This wasn’t sent.');
  expect((await calls()).at(-1)).toEqual(['event', 'story_end']);
  server.online = true;
  await button(page, 'Send').click();
  await expect(page.getByText('Thank you!')).toBeFocused();
  expect((await calls()).at(-1)).toEqual(['event', 'send_feedback']);
  expect(JSON.stringify(await calls())).not.toMatch(/dragons|confusing/i);
});

for (const age of ['8 to 12', '13 to 17'])
  test(`${age}: the app sends nothing, and the feedback is shared from the phone`, async ({ page, context }) => {
    const sent = await listen(context);
    const title = await playToTheEnd(page, age);
    await expect(page.getByText('The app doesn’t send this by itself.')).toBeVisible();
    await expect(button(page, 'Send')).toHaveCount(0);
    await button(page, 'Felt real').click();
    await page.getByRole('textbox', { name: 'Want to say more?' }).fill('More dragons');
    await button(page, 'Share').click();
    const { text } = await page.evaluate(() => (window as unknown as { shared: { text: string } }).shared);
    expect(text).toBe(`Feedback on “${title}”\nFelt real\nMore dragons`);
    expect(sent).toEqual([]);
  });
