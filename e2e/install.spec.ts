import { devices, expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const offer = (page: Page) => page.locator('.install');

async function setUp(page: Page) {
  await page.goto('/');
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await button(page, /^Call me /).click();
  await button(page, 'Skip').click();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
  await page.locator('.stories').waitFor();
}

/** Stands in for the browser's own question, which only opens outside of tests. */
const browserOffers = (page: Page, outcome: 'accepted' | 'dismissed') =>
  page.evaluate((outcome) => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        if (outcome === 'accepted') setTimeout(() => window.dispatchEvent(new Event('appinstalled')));
      },
      userChoice: Promise.resolve({ outcome }),
    });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  }, outcome);

test('the browser finds an app that it can install, with its icons', async ({ page, request }) => {
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // Tests run in a private window, which never installs anything.
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([]);
  const { url, errors, data } = await cdp.send('Page.getAppManifest');
  expect(errors).toEqual([]);
  const { icons } = JSON.parse(data!) as { icons: { src: string; purpose?: string }[] };
  expect(icons.some((i) => i.purpose === 'maskable')).toBe(true);
  for (const icon of icons) expect((await request.get(new URL(icon.src, url).href)).headers()['content-type']).toBe('image/png');
});

test('installing from the week page', async ({ page }) => {
  await setUp(page);
  await expect(offer(page)).toHaveCount(0);
  expect(await browserOffers(page, 'accepted')).toBe(true);
  await button(page, 'Install').click();
  await expect(offer(page)).toContainText('The app is installed');
  await expect(button(page, 'Install')).toHaveCount(0);
});

test('a no is remembered, and the settings still have it', async ({ page }) => {
  await setUp(page);
  await browserOffers(page, 'accepted');
  await button(page, 'No, thanks').click();
  await expect(offer(page)).toHaveCount(0);
  await page.reload();
  await page.locator('.stories').waitFor();
  await browserOffers(page, 'dismissed');
  await expect(offer(page)).toHaveCount(0);
  await page.locator('nav a[href="#settings"]').click();
  await button(page, 'Install').click();
  // The browser asks only once, so what is left is the way through its menu.
  await page.getByText('Show me how').click();
  await expect(page.getByText('Tap “Install app”')).toBeVisible();
});

test.describe('on an iPhone', () => {
  test.use({ userAgent: devices['iPhone 15'].userAgent });
  test('the offer explains the steps, and that progress stays behind', async ({ page }) => {
    await setUp(page);
    await button(page, 'Show me how').click();
    await expect(offer(page)).toContainText('Add to Home Screen');
    await expect(offer(page)).toContainText('Save a backup');
    await button(page, 'No, thanks').click();
    await expect(offer(page)).toHaveCount(0);
  });
});
