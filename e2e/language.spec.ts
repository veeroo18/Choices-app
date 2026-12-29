import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const swipes = (page: Page) => page.locator('.swipes [data-side]');
const goTo = (page: Page, tab: string) => page.locator(`nav a[href="#${tab}"]`).click();

async function setUp(page: Page, age: string) {
  await page.locator(`button.age[data-age="${age}"]`).click();
  const parent = page.locator('.points');
  const name = page.locator('.name-ask');
  await parent.or(name).waitFor();
  if (await parent.isVisible()) await page.locator('.bottom .main').click();
  await name.waitFor();
  await page.locator('.bottom .main').click();
  await page.locator('.hello-page .main').click();
  await page.locator('.bar .icon-button').first().click();
  await page.locator('.stories').waitFor();
}

test('the language is changed in the middle of a story, and nothing is lost', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Continue in English').click();
  await setUp(page, '18-40');
  await button(page, 'A message from Neha').click();
  await button(page, 'Start').click();
  await page.locator('.choices button').first().click();
  await expect(swipes(page)).toHaveCount(1);
  await button(page, 'Leave the story').click();

  await goTo(page, 'settings');
  await button(page, 'मराठी').click();
  await expect(page.getByRole('heading', { name: 'सेटिंग', level: 1 })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'mr');
  await goTo(page, 'week');
  await button(page, /नेहाचा मेसेज.*पुढे चालू ठेवा/).click();
  await expect(swipes(page)).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('बोलता येत नाही');

  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('बोलता येत नाही');
  await button(page, 'गोष्टीतून बाहेर पडा').click();
  await goTo(page, 'settings');
  await button(page, 'हिन्दी').click();
  await goTo(page, 'week');
  await expect(button(page, /नेहा का मैसेज.*जारी रखें/)).toBeVisible();
});

test('a story without a translation says so, and plays in English with an English voice', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: object[] = [];
    Object.assign(window, { spoken });
    speechSynthesis.getVoices = () =>
      ['mr_IN', 'en_IN'].map((lang) => ({ name: lang, lang, voiceURI: lang, localService: true, default: false }));
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {} });
    speechSynthesis.speak = ({ text, lang }) => void spoken.push({ text, lang });
    // This voice never ends its first sentence. The first opening line names the story in it, and others greet first.
    Math.random = () => 0;
  });
  const last = () => page.evaluate(() => (window as unknown as { spoken: object[] }).spoken.at(-1));
  await page.goto('/');
  await button(page, 'मराठी').click();
  await setUp(page, '8-12');
  await page.locator('.story-start').click();
  // The first sentence, which this voice never ends. Two of the openings greet the player before they name the story.
  await expect.poll(last).toMatchObject({ lang: 'mr-IN', text: expect.stringMatching(/गुप्त लेव्हल|^तयार, .+\?$|^हाय .+!$/) });
  await button(page, 'गोष्टीतून बाहेर पडा').click();

  await button(page, 'पुढचा आठवडा आत्ता उघडा').click();
  const english = page.locator('.story').filter({ hasText: 'सध्या फक्त इंग्रजीत' });
  await expect(english).toHaveCount(3);
  await english.first().getByRole('button').click();
  await expect(page.getByText('ही गोष्ट सध्या फक्त इंग्रजीत आहे.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect.poll(last).toMatchObject({ lang: 'en-IN' });
  await button(page, 'Start').click();
  await expect(page.getByText('Push the card left or right. Or tap a button.')).toBeVisible();
  await button(page, 'Leave the story').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'mr');
});

test.describe('on a phone set to Hindi', () => {
  test.use({ locale: 'hi-IN' });
  test('the app starts in Hindi, with its letters, and works without a connection', async ({ page, context }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'भाषा चुनें' })).toBeVisible();
    await button(page, 'हिन्दी').click();
    await expect(page.getByRole('heading', { name: /^हाय!/ })).toBeVisible();
    await setUp(page, '41-75');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'इस हफ़्ते' })).toBeVisible();
    expect(await page.evaluate(() => document.fonts.load('700 1rem "Anek Devanagari Variable"', 'क').then((l) => l.length))).toBe(1);
    await page.getByRole('link', { name: 'निजता' }).click();
    await expect(page.getByRole('heading', { name: 'निजता' })).toBeVisible();
  });
});

for (const language of ['मराठी', 'हिन्दी'])
  for (const age of ['8-12', '13-17', '18-40', '41-75'])
    test(`${language}, ${age}: both answers fit on a small phone`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.goto('/');
      await button(page, language).click();
      await setUp(page, age);
      await page.locator('.story-start').click();
      await page.locator('.play .main').click();
      for (const answer of await page.locator('.choices button').all()) await expect(answer).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    });
