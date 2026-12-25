import type { Language } from '../content/languages';
import type { AgeSet } from '../content/problems';

/** The parts of SpeechSynthesisVoice that decide which one is used. */
export type Voice = Pick<SpeechSynthesisVoice, 'voiceURI' | 'name' | 'lang' | 'localService'>;

/** How fast each age is read to. 1 is the normal pace of the voice. */
export const PACE: Record<AgeSet, number> = { '8-12': 0.9, '13-17': 1, '18-40': 1, '41-75': 0.85 };

/** Joke voices on Apple devices, and very old ones that are hard to follow. */
const POOR =
  /espeak|^(albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|fred|good news|grandma|grandpa|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const NATURAL = /natural|neural|premium|enhanced|siri/i;

/** Chrome on Android writes en_IN, and Firefox there writes eng-IN-f000. Marathi is mar-IN, and Hindi hin-IN. */
export const languageOf = ({ lang }: Voice) => lang.replaceAll('_', '-').replace(/^(en|hi|ma)[gnr]\b/i, (code) => ({ eng: 'en', hin: 'hi', mar: 'mr' })[code.toLowerCase()] ?? code);
const regionOf = (voice: Voice) => languageOf(voice).split('-')[1]?.toUpperCase() ?? '';

/** Indian English first, then British, which is the closest to it. */
function rank(voice: Voice): number {
  const region = regionOf(voice);
  return (region === 'IN' ? 4 : region === 'GB' ? 2 : 0) + (NATURAL.test(voice.name) ? 1 : 0);
}

/**
 * The voices worth offering in a language, best first. Online voices send the text to the company
 * that makes them, and the text can show what a player chose. So they are for adults only.
 */
export function goodVoices<V extends Voice>(all: readonly V[], age: AgeSet, language: Language = 'en'): V[] {
  const adult = age === '18-40' || age === '41-75';
  const known = all.filter((v) => speaks(v, language) && (adult || v.localService));
  const good = known.filter((v) => !POOR.test(v.name));
  const best = (good.length ? good : known).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
  // Many devices have no Marathi voice. A Hindi one can read the same letters, and is better than silence.
  return language === 'mr' && !best.some((v) => v.localService) ? [...best, ...goodVoices(all, age, 'hi')] : best;
}

export const speaks = (voice: Voice, language: Language) =>
  languageOf(voice).toLowerCase().split('-')[0] === language;

/** The chosen voice if it can speak now, or else the best one that works without internet. */
export function pickVoice<V extends Voice>(voices: readonly V[], chosen: string, online: boolean): V | undefined {
  return (
    voices.find((v) => v.voiceURI === chosen && (online || v.localService)) ?? voices.find((v) => v.localService)
  );
}

export function voiceLabel(voice: Voice, language: Language = 'en'): string {
  const code = regionOf(voice);
  const region = /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames(language, { type: 'region' }).of(code) : undefined;
  return region && !voice.name.includes(region) ? `${voice.name} (${region})` : voice.name;
}

/** Many voices skip the rupee sign, or say it before the number. */
export const spokenText = (text: string, language: Language = 'en') =>
  text.replace(
    /₹(\d[\d,.]*(?<=\d)(?: (?:lakh|crore|लाख|कोटी|करोड़))?)/g,
    language === 'en' ? '$1 rupees' : '$1 रुपये',
  );

export const sentencesOf = (text: string): string[] => text.match(/\S.*?(?:[.!?।]+["'”’]*(?=\s|$)|$)/gs) ?? [];
