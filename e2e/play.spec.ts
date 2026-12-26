import { expect, test, type Page } from '@playwright/test';

async function swipe(page: Page, distance: number) {
  const card = page.getByTestId('card');
  // The card comes in with a short movement. Wait until it can be caught in the middle.
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const box = (await card.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 10 });
  // Let go from a standstill, so that distance decides and not speed.
  await page.waitForTimeout(150);
  await page.mouse.up();
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const swipesMade = (page: Page) => page.getByRole('img', { name: /^Swipe / });

/** From the first page to the week, with the two subjects that have stories. */
async function setUp(page: Page, age: string) {
  await button(page, 'Continue in English').click();
  await newPlayer(page, age);
}

async function newPlayer(page: Page, age: string) {
  await button(page, age).click();
  const parent = button(page, 'I’m a parent or guardian');
  const callMe = button(page, /^Call me /);
  await parent.or(callMe).waitFor();
  if (await parent.isVisible()) await parent.click();
  await callMe.click();
  await button(page, 'Skip').click();
  await expect(button(page, 'See my stories')).toBeDisabled();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
}

async function openStory(page: Page, name: string) {
  await button(page, name).click();
  await button(page, 'Begin').click();
}

/** Plays any story with the buttons, from its first card to the week. */
async function playToTheEnd(page: Page) {
  for (let n = 1; n <= 5; n++) {
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${n} of 5`);
    if (n === 5) await button(page, 'Choose again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See how you got here').click();
  await button(page, 'Continue').click();
}

test.beforeEach(({ page }) => page.goto('/'));

test('a story plays by swiping, and shows what happened only at the end', async ({ page }) => {
  await setUp(page, '18 to 40');
  await openStory(page, 'A message from Neha');
  await swipe(page, -250); // Call Neha
  await expect(page.getByText('You called.')).toHaveCount(0);
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  await swipe(page, -250); // Ask what only Neha knows
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 3 of 5');
  await swipe(page, 250); // Keep the code
  await expect(page.getByText('What is your first thought?')).toBeVisible();
  await swipe(page, -250); // Tell Neha it will be fine

  await expect(page.getByRole('heading', { name: 'Before you answer' })).toBeFocused();
  await expect(button(page, 'Choose again')).toBeDisabled();
  await button(page, 'Choose again').click();
  await swipe(page, 250); // Help Neha warn everyone

  await expect(page.getByRole('heading', { name: 'The group call' })).toBeFocused();
  await button(page, 'See how you got here').click();
  await expect(page.getByText('You called.')).toBeVisible();
  await expect(page.getByText('First thought: Tell Neha it will be fine')).toBeVisible();
  await expect(page.getByText('The safer choice')).toHaveCount(3);
  await button(page, 'Continue').click();
  await expect(page.getByRole('link', { name: '1930' })).toHaveAttribute('href', 'tel:1930');
  await expect(page.getByText('1 of 3 done this week')).toBeVisible();

  await expect(page.getByText('+1 point')).toBeVisible();
  await expect(page.getByText('1 of 4 endings found')).toBeVisible();

  // Another ending means another path, from the very beginning.
  await button(page, 'Start again for another ending').click();
  await expect(page.getByRole('heading', { name: 'A message from Neha' })).toBeFocused();
  await button(page, 'Begin').click();
  await playToTheEnd(page);
  await expect(page.getByRole('heading', { name: 'You found a new ending' })).toBeFocused();
  await expect(page.getByText('2 of 4 endings found')).toBeVisible();
  await expect(page.getByText('+1 point')).toHaveCount(0);
  await button(page, 'Finish here').click();
  await expect(page.getByText('1 point', { exact: true })).toBeVisible();
});

test('a reading voice is chosen by ear in the settings, and then used in the stories', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: object[] = [];
    Object.assign(window, { spoken });
    // The list that Chrome gives on an Android phone. Real voice objects can't be made in a test.
    const voices = [['English United States', 'en_US'], ['English India', 'en_IN'], ['English United Kingdom', 'en_GB']];
    speechSynthesis.getVoices = () =>
      voices.map(([name, lang]) => ({ name, lang, voiceURI: name, localService: true, default: false }));
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {} });
    speechSynthesis.speak = ({ text, lang, rate }) => void spoken.push({ text, lang, rate: Math.round(rate * 100) });
  });
  const last = () => page.evaluate(() => (window as unknown as { spoken: object[] }).spoken.at(-1));
  await page.reload();
  await setUp(page, '41 to 75');
  await page.getByRole('link', { name: 'Settings' }).click();
  const voice = page.getByRole('combobox', { name: 'Reading voice' });
  await expect(voice.getByRole('option')).toHaveText([
    'Best on this device', 'English India', 'English United Kingdom', 'English United States',
  ]);
  await button(page, 'Listen').click();
  expect(await last()).toMatchObject({ lang: 'en-IN', rate: 85 });
  await button(page, 'Stop').click();
  await voice.selectOption('English United Kingdom');
  expect(await last()).toMatchObject({ lang: 'en-GB' });
  await page.getByText('Get a more natural voice on this phone').click();
  await expect(page.getByText('Install voice data')).toBeVisible();

  await page.reload();
  await expect(voice).toHaveValue('English United Kingdom');
  await page.getByRole('link', { name: 'Week' }).click();
  await page.locator('.story-start').click();
  await button(page, 'Read aloud').click();
  expect(await last()).toMatchObject({ lang: 'en-GB', text: expect.stringContaining('The ringing phone') });
});

test('a voice on the device takes over when an online voice does not answer', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    const voice = (name: string, localService: boolean) =>
      ({ name, lang: 'en-IN', voiceURI: name, localService, default: false });
    speechSynthesis.getVoices = () => [voice('Neerja', false), voice('Heera', true)];
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', {
      set(value) { this.chosen = value.name; },
      get() { return this.chosen; },
    });
    speechSynthesis.speak = (words) => void spoken.push(String(words.voice));
  });
  const spoken = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken);
  await page.reload();
  await setUp(page, '18 to 40');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('combobox', { name: 'Reading voice' }).selectOption('Neerja');
  expect(await spoken()).toEqual(['Neerja']);
  await expect.poll(spoken, { timeout: 8000 }).toEqual(['Neerja', 'Heera']);
  await expect(button(page, 'Stop')).toBeVisible();
});

test('the first read waits for the list of voices, and children never get an online one', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    const voices: object[] = [];
    Object.assign(window, { spoken, list: (name: string, lang: string, localService: boolean) => {
      voices.push({ name, lang, voiceURI: name, localService });
      speechSynthesis.dispatchEvent(new Event('voiceschanged'));
    } });
    speechSynthesis.getVoices = () => [...voices] as SpeechSynthesisVoice[];
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {} });
    speechSynthesis.speak = (words) => void spoken.push(words.lang);
  });
  const list = (name: string, local: boolean) =>
    page.evaluate(([n, l]) => (window as any).list(n, 'en-GB', l), [name, local] as const);
  const spoken = () => page.evaluate(() => (window as any).spoken);
  await page.reload();
  await setUp(page, '8 to 12');
  // The guide was read aloud already. A fresh start has nothing read yet.
  await page.reload();
  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Listen').waitFor();
  await page.evaluate(() => {
    // Within the same moment, so that the wait can't run out first.
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Listen')!.click();
    (window as any).before = [...(window as any).spoken];
    (window as any).list('Online', 'en-GB', false);
  });
  expect(await page.evaluate(() => (window as any).before)).toEqual([]);
  await expect(page.getByText('This device has no English reading voice')).toBeVisible();
  await expect(button(page, 'Listen')).toBeDisabled();
  expect(await spoken()).toEqual([]);
  await list('Own voice', true);
  await button(page, 'Listen').click();
  expect(await spoken()).toEqual(['en-GB']);
});

for (const age of ['8 to 12', '13 to 17', '18 to 40', '41 to 75'])
  test(`${age}: stories that were not played are added to the next week`, async ({ page }) => {
    await setUp(page, age);
    const total = await page.locator('.stories .story').count();
    for (let i = 1; i <= 2; i++) {
      await page.locator('.story-start').click();
      await button(page, 'Begin').click();
      await playToTheEnd(page);
      await expect(page.getByText(`${i} of ${total} done this week`)).toBeVisible();
      await page.locator('.bottom .main').click();
    }
    await button(page, 'Open next week now').click();
    await expect(page.getByRole('img', { name: /^0 of \d done this week/ })).toBeVisible();
    await page.getByText(`Saved stories (${total - 2})`).click();
    await expect(page.locator('details[open] .story')).toHaveCount(total - 2);
    await page.getByText('Finished before (2)').click();
    await expect(page.locator('details .story[data-state=done]')).toHaveCount(2);
  });

test('under 18s start with a parent, and nobody is offered an upgrade', async ({ page }) => {
  await button(page, 'Continue in English').click();
  for (const age of ['8 to 12', '13 to 17']) {
    await button(page, age).click();
    await expect(page.getByRole('heading', { name: 'A quick note for a parent or guardian' })).toBeVisible();
    await button(page, 'Go back').click();
  }
  await newPlayer(page, '13 to 17');
  for (const tab of ['Week', 'Subjects', 'Me', 'Settings']) {
    await page.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByRole('main')).not.toContainText(/\bpro\b|upgrade|₹/i);
  }
});

/** Plays an open story with one letter for each swipe, L or R, to the page after it. */
async function playSides(page: Page, sides: string) {
  for (const [i, side] of [...sides].entries()) {
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${i + 1} of ${sides.length}`);
    if (i === sides.length - 1) await button(page, 'Choose again').click();
    await page.locator('.choices button').nth(side === 'L' ? 0 : 1).press('Enter');
  }
  await button(page, 'See how you got here').click();
  await button(page, 'Continue').click();
}

test('doing the same thing in two stories earns a badge, with the player’s own choices and answer', async ({ page }) => {
  await setUp(page, '18 to 40');
  const me = page.getByRole('link', { name: 'Me', exact: true });
  const main = page.getByRole('main');
  await me.click();
  await expect(main).toContainText('Do the same wise thing in two stories to earn a badge.');
  await expect(page.locator('.medals')).toHaveCount(0);
  await button(page, 'Play next').click();
  await button(page, 'Begin').click();
  await playSides(page, 'LLRLR');
  await expect(main).not.toContainText('New badge');
  await page.locator('.bottom .main').click();
  await me.click();
  await expect(main).toContainText('“Help Neha warn everyone”');

  await page.getByRole('link', { name: 'Week' }).click();
  await button(page, 'Open next week now').click();
  await openStory(page, 'Five stars an hour');
  await playSides(page, 'LLRRR');
  await expect(main).toContainText('New badge');
  await expect(main).toContainText('Detective');
  await page.locator('.bottom .main').click();

  await me.click();
  await expect(page.locator('.medals button')).toHaveText(['Detective']);
  await expect(main).toContainText('Checked before trusting, in 2 stories');
  await expect(main).toContainText('Five stars an hour');
  await button(page, 'Sometimes').click();
  await button(page, 'I knew this').click();
  await page.reload();
  await expect(button(page, 'Sometimes')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'I knew this')).toHaveAttribute('aria-pressed', 'true');
});

test('the talk for two shows nothing of the player, and ends where it began', async ({ page }) => {
  await setUp(page, '8 to 12');
  await page.getByRole('link', { name: 'Me', exact: true }).click();
  await button(page, 'Play with a grown-up').click();
  await expect(page.getByRole('heading', { name: 'When did you see me do this?' })).toBeFocused();
  await expect(page.getByRole('navigation')).toHaveCount(0);
  await button(page, 'Asked and listened').click();
  await button(page, 'Swap').click();
  await button(page, 'Said it openly').click();
  await button(page, 'One more').click();
  await button(page, 'Done').click();
  await expect(page.getByRole('heading', { name: 'Notice one good moment this week.' })).toBeFocused();
  await page.getByRole('main').getByRole('button', { name: 'Close' }).last().click();
  await expect(page.getByRole('heading', { name: 'My page' })).toBeFocused();
});

test('a small drag puts the card back', async ({ page }) => {
  await setUp(page, '18 to 40');
  await openStory(page, 'Just in case');
  await swipe(page, 40);
  await expect(page.getByTestId('card')).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 1 of 5');
});

test('the next card comes even when a busy phone holds the animation up', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(Animation.prototype, 'finished', { get: () => new Promise(() => {}) });
  });
  await page.reload();
  await setUp(page, '18 to 40');
  await openStory(page, 'A message from Neha');
  await page.locator('.choices button').first().click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
});

test('the back button leaves a story, which waits where it stopped', async ({ page }) => {
  await setUp(page, '41 to 75');
  await openStory(page, 'The ringing phone');
  await page.locator('.choices button').first().click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  await page.goBack();
  await expect(page.getByText('You stopped part of the way through.')).toBeVisible();
  await button(page, 'Carry on').click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
});

test('each age keeps its own progress, and everything can be deleted', async ({ page }) => {
  await setUp(page, '18 to 40');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await button(page, '41 to 75').click();
  await button(page, /^Call me /).click();
  await button(page, 'Skip').click();
  await expect(page.getByRole('heading', { name: 'Pick 2 subjects' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pick 2 subjects' })).toBeVisible();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Delete everything').click();
  await button(page, 'Yes, delete it').click();
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await button(page, /^Call me /).click();
  await button(page, 'Skip').click();
  await expect(page.getByRole('heading', { name: 'Pick 2 subjects' })).toBeVisible();
});

test('progress is kept and the app opens without a connection', async ({ page, context }) => {
  await setUp(page, '18 to 40');
  await openStory(page, 'Just in case');
  await page.locator('.choices button').first().click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  expect(await page.evaluate(() => document.fonts.load('700 1rem "Bricolage Grotesque Variable"').then((f) => f.length))).toBe(1);
  await button(page, 'Leave the story').click();
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the app' }).click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
});

test('the last tap is kept when the phone kills the app straight away', async ({ page, context, browser }) => {
  await setUp(page, '18 to 40');
  await openStory(page, 'Just in case');
  const next = page.locator('.choices button').first();
  await next.waitFor();

  // Tap, let the save start, then keep the page too busy to do anything more.
  const tapped = page.waitForEvent('console');
  next
    .evaluate(async (button: HTMLElement) => {
      button.click();
      for (let i = 0; i < 50; i++) await null;
      console.log('tapped');
      const end = Date.now() + 5000;
      while (Date.now() < end);
    })
    .catch(() => {});
  await tapped;

  const crashed = page.waitForEvent('crash');
  const cdp = await browser.newBrowserCDPSession();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  for (const { type, id } of processInfo) if (type === 'renderer') process.kill(id, 'SIGKILL');
  await crashed;

  const reopened = await context.newPage();
  await reopened.goto('/');
  await reopened.locator('.story-start').click();
  await expect(swipesMade(reopened)).toHaveAccessibleName('Swipe 2 of 5');
});

/** Two quick taps in the middle of a button. */
async function doubleTap(page: Page, name: string) {
  await button(page, name).click({ trial: true });
  const box = (await button(page, name).boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2, { clickCount: 1 });
  await page.waitForTimeout(150);
  await page.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2, { clickCount: 1 });
}

test('a double tap never answers a card', async ({ page }) => {
  await setUp(page, '41 to 75');
  await page.locator('.story-start').click();
  await doubleTap(page, 'Begin');
  await page.waitForTimeout(500);
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 1 of 5');
  for (let n = 2; n <= 5; n++) {
    const box = (await page.locator('.choices button').first().boundingBox())!;
    for (let tap = 0; tap < 2; tap++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(tap ? 700 : 300);
    }
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${n} of 5`);
  }
  await doubleTap(page, 'Choose again');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('card')).toBeVisible();
});

test('a finished story stays closed, and a replay that was left can be found', async ({ page }) => {
  await setUp(page, '18 to 40');
  await page.locator('.story-start').click();
  await button(page, 'Begin').click();
  await playToTheEnd(page);
  await button(page, 'Finish here').click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();

  await button(page, 'Open next week now').click();
  await page.getByText('Finished before (1)').click();
  await page.locator('details[open] .story button').click();
  await button(page, 'Begin').click();
  await page.locator('.choices button').first().click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  await button(page, 'Leave the story').click();
  await expect(button(page, /Carry on/)).toBeVisible();
});

test('a grown-up answers before a child moves to the adult stories', async ({ page }) => {
  await setUp(page, '8 to 12');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await button(page, '18 to 40').click();
  await expect(page.getByRole('heading', { name: 'This step is for a grown-up' })).toBeVisible();
  await page.getByRole('textbox').fill('1');
  await button(page, 'Continue').click();
  await expect(page.getByText('That’s not it.')).toBeVisible();
  const [a, b] = (await page.getByText(/^What is/).textContent())!.match(/\d+/g)!.map(Number);
  await page.getByRole('textbox').fill(String(a * b));
  await button(page, 'Continue').click();
  await button(page, /^Call me /).click();
  await button(page, 'Skip').click();
  await expect(page.getByRole('heading', { name: 'Pick 2 subjects' })).toBeVisible();
});

test('calmer motion keeps the shapes of the pause still', async ({ page }) => {
  await setUp(page, '41 to 75');
  await page.locator('.story-start').click();
  await button(page, 'Begin').click();
  for (let n = 1; n <= 4; n++) {
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${n} of 5`);
    await page.locator('.choices button').first().press('Enter');
  }
  await expect(page.locator('.pause .merging .ink-a')).toHaveCSS('animation-name', 'none');
});

test('results are read aloud, and a second tap stops the voice', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    speechSynthesis.speak = (words) => void spoken.push(words.text);
  });
  await page.reload();
  await setUp(page, '8 to 12');
  await page.locator('.story-start').click();
  await button(page, 'Begin').click();
  for (let n = 1; n <= 5; n++) {
    if (n === 5) await button(page, 'Choose again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See how you got here').click();
  const last = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.at(-1));
  expect(await last()).toContain(await page.locator('.path p').first().textContent());
  await button(page, 'Stop reading aloud').click();
  await expect(button(page, 'Read aloud')).toBeVisible();
  await button(page, 'Continue').click();
  await expect.poll(last).toContain('done this week');
});

for (const age of ['8 to 12', '13 to 17', '18 to 40', '41 to 75'])
  test(`${age}: both answers fit on a small phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await setUp(page, age);
    await page.locator('.story-start').click();
    await button(page, 'Begin').click();
    for (const text of ['100%', '150%']) {
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), text);
      for (const answer of await page.locator('.choices button').all()) await expect(answer).toBeInViewport({ ratio: 1 });
    }
  });

test('a pet name is suggested, replaced by an own one, and changed in the settings', async ({ page }) => {
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  const ask = page.getByRole('heading', { name: /^Hey there! Can I call you/ });
  await expect(ask).toBeFocused();
  const first = await ask.textContent();
  await button(page, 'Suggest another').click();
  await expect(ask).not.toHaveText(first!);
  await page.getByRole('textbox').fill('cutepuppy94');
  await button(page, 'Call me cutepuppy94').click();
  await button(page, 'Skip').click();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
  await expect(page.getByText('Hi, cutepuppy94')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Change your pet name').click();
  const field = page.getByRole('textbox', { name: 'Your pet name' });
  await field.fill(' ');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await field.fill('CalmBanyan');
  await field.press('Enter');
  await page.reload();
  await page.getByRole('link', { name: 'Week' }).click();
  await expect(page.getByText('Hi, CalmBanyan')).toBeVisible();
});

test('someone who played before there were names is asked once, and keeps everything', async ({ page }) => {
  await setUp(page, '18 to 40');
  await openStory(page, 'Just in case');
  await playToTheEnd(page);
  await button(page, 'Finish here').click();
  await expect(page.getByRole('img', { name: '1 of 3 done this week' })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        indexedDB.open('smart-choices').onsuccess = (event) => {
          const tx = (event.target as IDBOpenDBRequest).result.transaction('progress', 'readwrite');
          const store = tx.objectStore('progress');
          store.get('player').onsuccess = (got) => {
            const saved = (got.target as IDBRequest).result;
            delete saved.players['18-40'].name;
            // There was no guide and no language page yet either.
            delete saved.players['18-40'].guided;
            delete saved.languageChosen;
            store.put(saved, 'player');
          };
          tx.oncomplete = () => done();
        };
      }),
  );
  await page.reload();
  await button(page, /^Call me /).click();
  await expect(page.getByRole('img', { name: '1 of 3 done this week' })).toBeVisible();
});

test('a new player learns to swipe on a practice card, and can open the guide again', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Choose your language' })).toBeFocused();
  await button(page, 'Continue in English').click();
  await button(page, 'Language: English').click();
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await page.getByRole('textbox').fill('CalmBanyan');
  await button(page, 'Call me CalmBanyan').click();

  const step = page.getByRole('img', { name: /^Step / });
  await expect(page.getByRole('heading', { name: 'Practise here, choose better in real life' })).toBeFocused();
  await button(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: 'A story is a moment from real life' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'A message from Neha' })).toBeVisible();
  await button(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: 'CalmBanyan, try a swipe' })).toBeFocused();
  await swipe(page, 40);
  await expect(step).toHaveAccessibleName('Step 3 of 5');
  await swipe(page, 250);
  await expect(page.getByRole('heading', { name: 'There’s no wrong side' })).toBeFocused();
  await expect(page.getByText('Evenings')).toBeVisible();
  await button(page, 'Go back').click();
  await button(page, 'Mornings').click();
  await expect(page.getByText('Mornings')).toBeVisible();
  await button(page, 'Continue').click();
  await expect(page.getByRole('heading', { name: 'Every story has 4 endings' })).toBeFocused();
  await expect(step).toHaveAccessibleName('Step 5 of 5');
  await button(page, 'Pick my subjects').click();
  for (let i = 0; i < 2; i++) await button(page, /Tap to pick/).first().click();
  await button(page, 'See my stories').click();
  await page.reload();
  await expect(page.getByText('Hi, CalmBanyan')).toBeVisible();

  // From the week, and from the settings.
  await button(page, 'What is this app for?').click();
  await expect(step).toHaveAccessibleName('Step 1 of 5');
  await button(page, 'Skip').click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeFocused();
  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Show').click();
  for (let i = 0; i < 2; i++) await button(page, 'Continue').click();
  await button(page, 'Evenings').press('Enter');
  await button(page, 'Continue').click();
  await button(page, 'Done').click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeFocused();
});
