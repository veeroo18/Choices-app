import { expect, it } from 'vitest';
import { goodVoices, languageOf, pickVoice, sentencesOf, spokenText, voiceLabel, type Voice } from './voices';

const voice = (name: string, lang: string, localService = true): Voice => ({ voiceURI: name, name, lang, localService });

// Chrome on Android lists one entry for each region, and not the voices themselves.
const ANDROID = [
  voice('Hindi India', 'hi_IN'),
  voice('English United States', 'en_US'),
  voice('English India', 'en_IN'),
  voice('English United Kingdom', 'en_GB'),
];
const neerja = voice('Microsoft Neerja Online (Natural)', 'en-IN', false);
const heera = voice('Microsoft Heera', 'en-IN');
const names = (voices: Voice[]) => voices.map((v) => v.name);

it('puts Indian English first, then British, and leaves other languages out', () => {
  expect(names(goodVoices(ANDROID, '8-12'))).toEqual(['English India', 'English United Kingdom', 'English United States']);
  expect(languageOf(ANDROID[2])).toBe('en-IN');
  expect(languageOf(voice('x', 'eng-IN-f000'))).toBe('en-IN-f000');
});

it('prefers natural voices, and offers joke voices only when there is nothing else', () => {
  const zarvox = voice('Zarvox', 'en-US');
  const list = [zarvox, voice('Rishi', 'en-IN'), voice('Veena (Enhanced)', 'en-IN')];
  expect(names(goodVoices(list, '18-40'))).toEqual(['Veena (Enhanced)', 'Rishi']);
  expect(goodVoices([zarvox], '18-40')).toEqual([zarvox]);
});

it('uses an online voice only when an adult chose it and there is internet', () => {
  const list = goodVoices([heera, neerja], '18-40');
  expect(pickVoice(list, '', true)).toBe(heera);
  expect(pickVoice(list, neerja.voiceURI, true)).toBe(neerja);
  expect(pickVoice(list, neerja.voiceURI, false)).toBe(heera);
  expect(goodVoices([heera, neerja], '13-17')).toEqual([heera]);
});

it('falls back when the chosen voice is gone, or there is none', () => {
  expect(pickVoice(goodVoices(ANDROID, '41-75'), 'removed', true)?.name).toBe('English India');
  expect(pickVoice([], '', true)).toBeUndefined();
});

it('names the region of a voice once', () => {
  expect(voiceLabel(voice('Rishi', 'en-IN'))).toBe('Rishi (India)');
  expect(voiceLabel(ANDROID[2])).toBe('English India');
});

it('says amounts the way people do', () => {
  expect(spokenText('Send ₹8,000. Or ₹15 lakh, or ₹50 too?')).toBe('Send 8,000 rupees. Or 15 lakh rupees, or 50 rupees too?');
});

it('splits text into sentences without losing any', () => {
  const text = 'She says, "Really?" You wait. Send it, or keep it';
  expect(sentencesOf(text)).toEqual(['She says, "Really?"', 'You wait.', 'Send it, or keep it']);
});
