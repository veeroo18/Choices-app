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

/** From the first page through the start of the first story to the week. */
async function setUp(page: Page, age: string) {
  await button(page, 'Continue in English').click();
  await newPlayer(page, age);
}

async function newPlayer(page: Page, age: string) {
  await button(page, age).click();
  const parent = button(page, 'I’m a parent or guardian');
  const callMe = button(page, 'Yes, sure!');
  await parent.or(callMe).waitFor();
  if (await parent.isVisible()) await parent.click();
  await callMe.click();
  await button(page, /^(Let’s go!|Start my first story)$/).click();
  await button(page, 'Leave the story').click();
  await page.locator('.stories').waitFor();
}

async function openStory(page: Page, name: string) {
  await button(page, name).click();
  await button(page, 'Start').click();
}

/** Plays any story with the buttons, from its first card to the week. */
async function playToTheEnd(page: Page) {
  for (let n = 1; n <= 5; n++) {
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${n} of 5`);
    if (n === 5) await button(page, 'Pick again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See why').click();
  await button(page, 'Next').click();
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
  await expect(page.getByText('What do you feel first? You can change it soon.')).toBeVisible();
  await swipe(page, -250); // Tell Neha it will be fine

  await expect(page.getByRole('heading', { name: 'Before you answer' })).toBeFocused();
  await expect(button(page, 'Pick again')).toBeDisabled();
  await button(page, 'Pick again').click();
  await swipe(page, 250); // Help Neha warn everyone

  await expect(page.getByRole('heading', { name: 'The group call' })).toBeFocused();
  await button(page, 'See why').click();
  await expect(page.getByText('You called.')).toBeVisible();
  await expect(page.getByText('First pick: Tell Neha it will be fine')).toBeVisible();
  await expect(page.getByText('The safer choice')).toHaveCount(3);
  await button(page, 'Next').click();
  await expect(page.getByRole('link', { name: '1930' })).toHaveAttribute('href', 'tel:1930');
  await expect(page.getByText('1 of 3 done this week')).toBeVisible();

  await expect(page.getByText('+1 point')).toBeVisible();
  await expect(page.getByText('1 of 4 endings found')).toBeVisible();

  // Another ending means another path, from the very beginning.
  await button(page, 'Start again for another ending').click();
  await expect(page.getByRole('heading', { name: 'A message from Neha' })).toBeFocused();
  await button(page, 'Start').click();
  await playToTheEnd(page);
  await expect(page.getByRole('heading', { name: 'You found a new ending!' })).toBeFocused();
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
  await page.getByText('Get a more natural voice').click();
  await expect(page.getByText('Install voice data')).toBeVisible();

  await page.reload();
  await expect(voice).toHaveValue('English United Kingdom');
  await page.getByRole('link', { name: 'Stories' }).click();
  await page.locator('.story-start').click();
  await button(page, 'Read aloud').click();
  // The first sentence, which this voice never ends. One of the openings asks "Ready, ...?" first.
  await expect.poll(last).toMatchObject({ lang: 'en-GB', text: expect.stringMatching(/the ringing phone|^Ready, .+\?$/i) });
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
  // Exact, because the stories page has the subject "Talking and listening".
  await page.getByRole('button', { name: 'Listen', exact: true }).waitFor();
  await page.evaluate(() => {
    // Within the same moment, so that the wait can't run out first.
    [...document.querySelectorAll('button')].find((b) => b.textContent === 'Listen')!.click();
    (window as any).before = [...(window as any).spoken];
    (window as any).list('Online', 'en-GB', false);
  });
  expect(await page.evaluate(() => (window as any).before)).toEqual([]);
  await expect(page.getByText('No English voice on this device')).toBeVisible();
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
      await button(page, 'Start').click();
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
    await expect(page.getByRole('heading', { name: 'For a parent or guardian' })).toBeVisible();
    await button(page, 'Go back').click();
  }
  await newPlayer(page, '13 to 17');
  for (const tab of ['Stories', 'My progress', 'Settings']) {
    await page.getByRole('link', { name: tab, exact: true }).click();
    await expect(page.getByRole('main')).not.toContainText(/\bpro\b|upgrade|₹/i);
  }
});

/** Plays an open story with one letter for each swipe, L or R, to the page after it. */
async function playSides(page: Page, sides: string) {
  for (const [i, side] of [...sides].entries()) {
    await expect(swipesMade(page)).toHaveAccessibleName(`Swipe ${i + 1} of ${sides.length}`);
    if (i === sides.length - 1) await button(page, 'Pick again').click();
    await page.locator('.choices button').nth(side === 'L' ? 0 : 1).press('Enter');
  }
  await button(page, 'See why').click();
  await button(page, 'Next').click();
}

test('doing the same thing in two stories earns a badge, with the player’s own choices and answer', async ({ page }) => {
  await setUp(page, '18 to 40');
  const me = page.getByRole('link', { name: 'My progress', exact: true });
  const main = page.getByRole('main');
  await me.click();
  await expect(main).toContainText('Do the same wise thing in two stories to earn a badge.');
  await expect(page.locator('.medals')).toHaveCount(0);
  await button(page, 'Play next').click();
  await button(page, 'Start').click();
  await playSides(page, 'LLRLR');
  await expect(main).not.toContainText('New badge');
  await page.locator('.bottom .main').click();
  await me.click();
  await expect(main).toContainText('“Help Neha warn everyone”');

  await page.getByRole('link', { name: 'Stories' }).click();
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
  await page.getByRole('link', { name: 'My progress', exact: true }).click();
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
  await expect(page.getByRole('heading', { name: 'My progress' })).toBeFocused();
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
  await expect(page.getByText('Your story is waiting for you.')).toBeVisible();
  await button(page, 'Carry on').click();
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
});

test('each age keeps its own progress, and everything can be deleted', async ({ page }) => {
  await setUp(page, '18 to 40');
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  await button(page, '41 to 75').click();
  await button(page, 'Yes, sure!').click();
  await button(page, /^(Let’s go!|Start my first story)$/).click();
  await button(page, 'Leave the story').click();
  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Delete everything').click();
  await button(page, 'Yes, delete it').click();
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await button(page, 'Yes, sure!').click();
  await expect(page.getByRole('heading', { name: /^Welcome, / })).toBeFocused();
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
  await doubleTap(page, 'Start');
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
  await doubleTap(page, 'Pick again');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('card')).toBeVisible();
});

test('a finished story stays closed, and a replay that was left can be found', async ({ page }) => {
  await setUp(page, '18 to 40');
  await page.locator('.story-start').click();
  await button(page, 'Start').click();
  await playToTheEnd(page);
  await button(page, 'Finish here').click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();

  await button(page, 'Open next week now').click();
  await page.getByText('Finished before (1)').click();
  await page.locator('details[open] .story button').click();
  await button(page, 'Start').click();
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
  await button(page, 'Next').click();
  await expect(page.getByText('That’s not it.')).toBeVisible();
  const [a, b] = (await page.getByText(/^What is/).textContent())!.match(/\d+/g)!.map(Number);
  await page.getByRole('textbox').fill(String(a * b));
  await button(page, 'Next').click();
  await button(page, 'Yes, sure!').click();
  await expect(page.getByRole('heading', { name: /^Welcome, / })).toBeFocused();
});

test('calmer motion keeps the shapes of the pause still', async ({ page }) => {
  await setUp(page, '41 to 75');
  await page.locator('.story-start').click();
  await button(page, 'Start').click();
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
  await button(page, 'Start').click();
  for (let n = 1; n <= 5; n++) {
    if (n === 5) await button(page, 'Pick again').click();
    await page.locator('.choices button').first().press('Enter');
  }
  await button(page, 'See why').click();
  const last = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.at(-1));
  // One sentence at a time, and this voice never ends the first.
  await expect.poll(last).toBe('Why it ended this way.');
  await button(page, 'Stop reading aloud').click();
  await expect(button(page, 'Read aloud')).toBeVisible();
  await button(page, 'Next').click();
  await expect.poll(last).toBe('You finished the story!');
});

for (const age of ['8 to 12', '13 to 17', '18 to 40', '41 to 75'])
  test(`${age}: both answers fit on a small phone`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await setUp(page, age);
    await page.locator('.story-start').click();
    await button(page, 'Start').click();
    for (const text of ['100%', '150%']) {
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), text);
      for (const answer of await page.locator('.choices button').all()) await expect(answer).toBeInViewport({ ratio: 1 });
    }
  });

test('a pet name is suggested, replaced by an own one, and changed in the settings', async ({ page }) => {
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await expect(page.getByRole('heading', { name: 'Hey, stranger! What should I call you?' })).toBeFocused();
  const ask = page.getByText(/^May I call you/);
  const first = await ask.textContent();
  await button(page, 'Another name').click();
  await expect(ask).not.toHaveText(first!);
  await button(page, 'Type my own').click();
  await expect(button(page, /^Call me/)).toBeDisabled();
  await page.getByRole('textbox').fill('cutepuppy94');
  await button(page, 'Call me cutepuppy94').click();
  await button(page, /^(Let’s go!|Start my first story)$/).click();
  await button(page, 'Leave the story').click();
  await expect(page.getByText('Hi, cutepuppy94')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Change your pet name').click();
  const field = page.getByRole('textbox', { name: 'Your pet name' });
  await field.fill(' ');
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await field.fill('CalmBanyan');
  await field.press('Enter');
  await page.reload();
  await page.getByRole('link', { name: 'Stories' }).click();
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
  await button(page, 'Yes, sure!').click();
  await expect(page.getByRole('img', { name: '1 of 3 done this week' })).toBeVisible();
});

test('a new player is greeted, goes straight into the first story with help, and can open the guide again', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Choose your language' })).toBeFocused();
  await button(page, 'Continue in English').click();
  await button(page, 'Language: English').click();
  await button(page, 'Continue in English').click();
  await button(page, '18 to 40').click();
  await button(page, 'Type my own').click();
  await page.getByRole('textbox').fill('CalmBanyan');
  await button(page, 'Call me CalmBanyan').click();

  const step = page.getByRole('img', { name: /^Step / });
  await expect(page.getByRole('heading', { name: 'Welcome, CalmBanyan!' })).toBeFocused();
  await button(page, 'Start my first story').click();

  const buddy = page.locator('.bubble');
  await expect(page.getByRole('heading', { name: 'A message from Neha' })).toBeFocused();
  await expect(buddy).toContainText('This is your first story.');
  await button(page, 'Start').click();
  await expect(buddy).toHaveText('Swipe the card left or right. Or tap a button.');
  await expect(page.locator('.hand')).toHaveCount(1);
  await playToTheEnd(page);
  await button(page, 'Finish here').click();
  await expect(page.getByText('Hi, CalmBanyan')).toBeVisible();

  // Without help from the second story on.
  await page.locator('.story-start').click();
  await expect(buddy).toHaveCount(0);
  await button(page, 'Start').click();
  await expect(buddy).toHaveText('What will you do?');
  await button(page, 'Leave the story').click();

  // From the week, and from the settings.
  await button(page, 'What is this app for?').click();
  await expect(step).toHaveAccessibleName('Step 1 of 5');
  await button(page, 'Skip').click();
  await expect(page.getByRole('heading', { name: 'This week' })).toBeFocused();
  await page.getByRole('link', { name: 'Settings' }).click();
  await button(page, 'Show').click();
  await button(page, 'Next').click();
  await expect(page.getByRole('heading', { name: 'A story is like real life' })).toBeFocused();
  await button(page, 'Next').click();
  await expect(page.getByRole('heading', { name: 'CalmBanyan, try a swipe' })).toBeFocused();
  await swipe(page, 40);
  await expect(step).toHaveAccessibleName('Step 3 of 5');
  await swipe(page, 250);
  await expect(page.getByRole('heading', { name: 'There’s no wrong side' })).toBeFocused();
  await button(page, 'Next').click();
  await button(page, 'Done').click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeFocused();
});

test('subjects are below the stories, and each one adds or takes off a story', async ({ page }) => {
  await setUp(page, '18 to 40');
  const stories = page.locator('.stories .story');
  await expect(stories).toHaveCount(3);
  const money = page.locator('.subject').filter({ hasText: 'Finances' });
  const people = page.locator('.subject').filter({ hasText: 'Relationships' });
  await money.click();
  await expect(stories).toHaveCount(2);
  // One other subject always stays on.
  await expect(people).toHaveAttribute('aria-disabled', 'true');
  await money.click();
  await expect(stories).toHaveCount(3);
});

test('a card is read as a talk, and someone who takes their time gets a friendly line', async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    // Says everything at once.
    speechSynthesis.getVoices = () => [{ name: 'Own', lang: 'en-IN', voiceURI: 'Own', localService: true, default: true }];
    Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { set() {} });
    speechSynthesis.speak = (words) => {
      spoken.push(words.text);
      setTimeout(() => words.onend?.(new Event('end') as SpeechSynthesisEvent), 5);
    };
  });
  const spoken = () => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.splice(0));
  await page.reload();
  await setUp(page, '8 to 12');
  await spoken();
  await page.locator('.story-start').click();
  await expect(page.getByRole('heading', { name: 'The secret level' })).toBeFocused();
  await page.waitForTimeout(1500);
  expect((await spoken()).join(' ')).toMatch(/story (is )?about the secret level\. You play a game.*Tap Start!$/);
  await page.clock.install();
  await button(page, 'Start').click();
  await page.getByTestId('card').waitFor();
  await page.waitForTimeout(100);
  await page.clock.runFor(4000);
  const card = (await spoken()).join(' ');
  expect(card).toMatch(/What is your school\?.*(two|choices).*Say it’s private\..*Or: Tell CometCat\..*\?$/);
  const bubble = page.locator('.bubble');
  await page.clock.runFor(11_000);
  const line = await bubble.textContent();
  expect(line).not.toContain('Push the card');
  expect((await spoken()).join(' ')).toContain(line);
  await page.clock.runFor(26_000);
  await expect(bubble).not.toHaveText(line!);
  // Twice is enough.
  await spoken();
  await page.clock.runFor(120_000);
  expect(await spoken()).toEqual([]);
});

test('8 to 12: small fingers may miss a button, slide on it or hold it', async ({ page }) => {
  await button(page, 'Continue in English').click();
  await button(page, '8 to 12').click();
  await button(page, 'I’m a parent or guardian').click();
  await button(page, 'Yes, sure!').click();
  // No page to read in between.
  await expect(page.getByRole('heading', { name: /^Yay! Hello, / })).toBeFocused();
  const fresh = () => expect(page.locator('[data-fresh]')).toHaveCount(0);
  const box = async (name: string) => {
    await fresh();
    await page.waitForTimeout(400);
    return (await button(page, name).boundingBox())!;
  };

  // On the face: nothing opens, and the button hops.
  await fresh();
  const face = (await page.locator('.hello-page .buddy').boundingBox())!;
  await page.touchscreen.tap(face.x + face.width / 2, face.y + face.height / 2);
  expect(await button(page, 'Let’s go!').evaluate((b) => b.getAnimations().length)).toBeGreaterThan(0);
  await expect(button(page, 'Let’s go!')).toBeVisible();

  // Just above the button.
  let { x, y, width, height } = await box('Let’s go!');
  await page.touchscreen.tap(x + width / 2, y - 15);
  await expect(page.getByRole('heading', { name: 'The secret level' })).toBeFocused();

  // A finger that slides sideways over the button, and one that rests on it.
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  ({ x, y, width, height } = await box('Start'));
  await touch('touchStart', [{ x: x + 60, y: y + height / 2 }]);
  for (let i = 1; i <= 5; i++) await touch('touchMove', [{ x: x + 60 + i * 12, y: y + height / 2 }]);
  await touch('touchEnd', []);
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 1 of 5');
  await expect(page.locator('.choices')).toBeVisible();

  const answer = page.locator('.choices button').first();
  await fresh();
  await page.waitForTimeout(400);
  ({ x, y, width, height } = (await answer.boundingBox())!);
  await touch('touchStart', [{ x: x + 50, y: y + height / 2 }]);
  await page.waitForTimeout(1200);
  await touch('touchEnd', []);
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
  await page.waitForTimeout(600);
  await expect(swipesMade(page)).toHaveAccessibleName('Swipe 2 of 5');
});
