import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { AgeSet } from '../content/problems';
import { goodVoices, languageOf, PACE, pickVoice, sentencesOf, spokenText } from './voices';

export const canSpeak = 'speechSynthesis' in window;

/** Who is being read to, and the voice they chose. An empty voice means the best one on the device. */
export interface Listener {
  age: AgeSet;
  voice: string;
}

/** How long an online voice may take to start before one on the device takes over. */
const ONLINE_WAIT_MS = 4000;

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
export function say(text: string, { age, voice: chosen }: Listener) {
  if (!canSpeak) return;
  hush();
  const reading: NonNullable<typeof current> = {};
  setCurrent(reading);
  const voices = goodVoices(speechSynthesis.getVoices(), age);

  const speak = ([part, ...rest]: string[], voice: SpeechSynthesisVoice | undefined) => {
    if (part === undefined) return setCurrent(null);
    const words = new SpeechSynthesisUtterance(part);
    // Chrome on Android looks only at the language, and other browsers at the voice.
    words.lang = voice ? languageOf(voice) : 'en-IN';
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
  const words = spokenText(text);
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
  useEffect(() => {
    if (readAloud) say(text, { age, voice });
    return hush;
  }, [text, readAloud, age, voice]);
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

/** The voices to choose from, best first. */
export function useVoices(age: AgeSet) {
  const all = useSyncExternalStore(subscribeToVoices, () => found);
  return useMemo(() => goodVoices(all, age), [all, age]);
}
