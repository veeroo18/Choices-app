import type { AgeSet } from '../content/problems';

/** The parts of SpeechSynthesisVoice that decide which one is used. */
export type Voice = Pick<SpeechSynthesisVoice, 'voiceURI' | 'name' | 'lang' | 'localService'>;

/** How fast each age is read to. 1 is the normal pace of the voice. */
export const PACE: Record<AgeSet, number> = { '8-12': 0.9, '13-17': 1, '18-40': 1, '41-75': 0.85 };

/** Joke voices on Apple devices, and very old ones that are hard to follow. */
const POOR =
  /espeak|^(albert|bad news|bahh|bells|boing|bubbles|cellos|eddy|flo|fred|good news|grandma|grandpa|jester|junior|kathy|organ|ralph|reed|rocko|sandy|shelley|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const NATURAL = /natural|neural|premium|enhanced|siri/i;

/** Chrome on Android writes en_IN, and Firefox there writes eng-IN-f000. */
export const languageOf = ({ lang }: Voice) => lang.replaceAll('_', '-').replace(/^eng\b/i, 'en');
const regionOf = (voice: Voice) => languageOf(voice).split('-')[1]?.toUpperCase() ?? '';

/** Indian English first, then British, which is the closest to it. */
function rank(voice: Voice): number {
  const region = regionOf(voice);
  return (region === 'IN' ? 4 : region === 'GB' ? 2 : 0) + (NATURAL.test(voice.name) ? 1 : 0);
}

/**
 * The English voices worth offering, best first. Online voices send the text to the company
 * that makes them, and the text can show what a player chose. So they are for adults only.
 */
export function goodVoices<V extends Voice>(all: readonly V[], age: AgeSet): V[] {
  const adult = age === '18-40' || age === '41-75';
  const english = all.filter((v) => /^en\b/i.test(languageOf(v)) && (adult || v.localService));
  const good = english.filter((v) => !POOR.test(v.name));
  return (good.length ? good : english).sort((a, b) => rank(b) - rank(a) || a.name.localeCompare(b.name));
}

/** The chosen voice if it can speak now, or else the best one that works without internet. */
export function pickVoice<V extends Voice>(voices: readonly V[], chosen: string, online: boolean): V | undefined {
  return (
    voices.find((v) => v.voiceURI === chosen && (online || v.localService)) ?? voices.find((v) => v.localService)
  );
}

export function voiceLabel(voice: Voice): string {
  const code = regionOf(voice);
  const region = /^[A-Z]{2}$/.test(code) ? new Intl.DisplayNames('en', { type: 'region' }).of(code) : undefined;
  return region && !voice.name.includes(region) ? `${voice.name} (${region})` : voice.name;
}

/** Many voices skip the rupee sign, or say it before the number. */
export const spokenText = (text: string) => text.replace(/₹(\d[\d,.]*(?<=\d)(?: (?:lakh|crore))?)/g, '$1 rupees');

export const sentencesOf = (text: string): string[] => text.match(/\S.*?(?:[.!?]+["'”’]*(?=\s|$)|$)/gs) ?? [];
