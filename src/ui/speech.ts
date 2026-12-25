import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Language } from '../content/languages';
import type { AgeSet } from '../content/problems';
import { useText } from './text';
import { goodVoices, languageOf, PACE, pickVoice, sentencesOf, speaks, spokenText } from './voices';

export const canSpeak = 'speechSynthesis' in window;

/** Who is being read to, and the voice they chose. An empty voice means the best one on the device. */
export interface Listener {
  age: AgeSet;
  voice: string;
  language: Language;
}

/** How long an online voice may take to start before one on the device takes over. */
const ONLINE_WAIT_MS = 4000;

/** How long to wait for the list of voices. Some browsers never give one. */
const LIST_WAIT_MS = 1000;
let waitedForList = false;

/** Runs at once when the voices are known, or else as soon as they are. */
function whenListed(next: () => void) {
  if (waitedForList || speechSynthesis.getVoices().length) return next();
  const go = () => {
    clearTimeout(timer);
    speechSynthesis.removeEventListener?.('voiceschanged', go);
    waitedForList = true;
    next();
  };
  const timer = setTimeout(go, LIST_WAIT_MS);
  speechSynthesis.addEventListener?.('voiceschanged', go);
}

/** What is being read now. Anything that finishes or fails later than this is ignored. */
let current: { words?: SpeechSynthesisUtterance } | null = null;
const listeners = new Set<() => void>();

function setCurrent(reading: typeof current) {
  current = reading;
  listeners.forEach((listener) => listener());
}

export function hush() {
  if (!canSpeak) return;
  setCurrent(null);
  speechSynthesis.cancel();
}

/** The only way anything is read aloud, so recorded stories can be added here. */
export function say(text: string, listener: Listener) {
  if (!canSpeak) return;
  hush();
  const reading: NonNullable<typeof current> = {};
  setCurrent(reading);
  whenListed(() => {
    if (current === reading) read(text, listener, reading);
  });
}

function read(text: string, { age, voice: chosen, language }: Listener, reading: NonNullable<typeof current>) {
  const all = speechSynthesis.getVoices();
  const voices = goodVoices(all, age, language);

  const speak = ([part, ...rest]: string[], voice: SpeechSynthesisVoice | undefined) => {
    if (part === undefined) return setCurrent(null);
    const words = new SpeechSynthesisUtterance(part);
    // Chrome on Android looks only at the language, and other browsers at the voice.
    words.lang = voice ? languageOf(voice) : `${language}-IN`;
    if (voice) words.voice = voice;
    words.rate = PACE[age];

    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Runs once for each part, and never after the player moved on. */
    const finish = (next: () => void) => () => {
      clearTimeout(timer);
      if (over || current !== reading) return;
      over = true;
      next();
    };
    // A phone can also refuse to speak before the first tap. That arrives as an error.
    const fail = finish(() => {
      const local = voice?.localService === false && pickVoice(voices, chosen, false);
      if (!local) return setCurrent(null);
      speechSynthesis.cancel();
      speak([[part, ...rest].join(' ')], local);
    });
    words.onstart = () => clearTimeout(timer);
    words.onend = finish(() => speak(rest, voice));
    words.onerror = fail;
    if (voice?.localService === false) timer = setTimeout(fail, ONLINE_WAIT_MS);
    // Some browsers drop the events of words that nothing holds on to.
    reading.words = words;
    speechSynthesis.speak(words);
  };

  const voice = pickVoice(voices, chosen, navigator.onLine);
  // Left to itself, the browser could use an online voice that nobody chose. Stay silent instead.
  // A browser that lists nothing at all hands the text to the phone's own speech engine.
  if (!voice && all.length) return setCurrent(null);
  const words = spokenText(text, language);
  // Online voices in Chrome stop after 15 seconds of speech, so they get one sentence at a time.
  speak(voice?.localService === false ? sentencesOf(words) : [words], voice);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useSpeaking = () => useSyncExternalStore(subscribe, () => current !== null);

/** Speaks the text of a page when it opens, and stops when the player moves on. */
export function useReadAloud(text: string, age: AgeSet, { readAloud, voice }: { readAloud: boolean; voice: string }) {
  const { language } = useText();
  useEffect(() => {
    if (readAloud) say(text, { age, voice, language });
    return hush;
  }, [text, readAloud, age, voice, language]);
}

// Browsers load the list in the background, and start when it is first asked for.
let found: SpeechSynthesisVoice[] = canSpeak ? speechSynthesis.getVoices() : [];

function subscribeToVoices(listener: () => void) {
  const update = () => {
    found = speechSynthesis.getVoices();
    listener();
  };
  update();
  speechSynthesis.addEventListener?.('voiceschanged', update);
  return () => speechSynthesis.removeEventListener?.('voiceschanged', update);
}

/** The voices to choose from, best first, and whether the device has none of its own, or only one of a similar language. */
export function useVoices(age: AgeSet, language: Language) {
  const all = useSyncExternalStore(subscribeToVoices, () => found);
  return useMemo(() => {
    const voices = goodVoices(all, age, language);
    const own = voices.filter((v) => v.localService);
    return {
      voices,
      noneOnDevice: all.length > 0 && own.length === 0,
      borrowed: own.length > 0 && !own.some((v) => speaks(v, language)),
    };
  }, [all, age, language]);
}
