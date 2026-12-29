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

/** A short rest between two things that are said, as in a talk. */
const REST_MS = 220;

/** Chrome on Android can swallow words that come straight after others were stopped. */
const AFTER_STOP_MS = 60;

/** What is being read now. Anything that finishes or fails later than this is ignored. */
let current: { words?: SpeechSynthesisUtterance; sentence?: string } | null = null;
const listeners = new Set<() => void>();

function setCurrent(reading: typeof current) {
  current = reading;
  listeners.forEach((listener) => listener());
}

let stoppedAt = -Infinity;

export function hush() {
  if (!canSpeak) return;
  setCurrent(null);
  if (speechSynthesis.speaking || speechSynthesis.pending) stoppedAt = performance.now();
  speechSynthesis.cancel();
}

/** True while something is read aloud, so that other sounds can stay below it. */
export const isReading = () => current !== null;

/**
 * The only way anything is read aloud, so recorded stories can be added here. Each part is said
 * on its own, with a short rest after it.
 */
export function say(text: string | string[], listener: Listener) {
  if (!canSpeak) return;
  hush();
  const reading: NonNullable<typeof current> = {};
  setCurrent(reading);
  const start = () =>
    whenListed(() => {
      if (current === reading) read([text].flat(), listener, reading);
    });
  // The page before may have been stopped by itself just now.
  if (performance.now() - stoppedAt < AFTER_STOP_MS) setTimeout(start, AFTER_STOP_MS);
  else start();
}

/** iPhones only let a page speak by itself once it has spoken in a tap. */
if (canSpeak && 'standalone' in navigator)
  document.addEventListener('click', () => current ?? speechSynthesis.speak(new SpeechSynthesisUtterance('')), { once: true, capture: true });

function read(parts: string[], { age, voice: chosen, language }: Listener, reading: NonNullable<typeof current>) {
  const all = speechSynthesis.getVoices();
  const voices = goodVoices(all, age, language);
  const byPart = parts.map(sentencesOf);
  const sentences = byPart.flat();
  const total = sentences.length;
  let count = 0;
  const lastOfPart = new Set(byPart.map((p) => (count += p.length) - 1));

  const speak = ([part, ...rest]: string[], voice: SpeechSynthesisVoice | undefined) => {
    if (part === undefined) return setCurrent(null);
    setSentence(reading, part);
    const words = new SpeechSynthesisUtterance(spokenText(part, language));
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
      speak([part, ...rest], local);
    });
    words.onstart = () => clearTimeout(timer);
    words.onend = finish(() => {
      if (!lastOfPart.has(total - rest.length - 1)) return speak(rest, voice);
      setTimeout(() => current === reading && speak(rest, voice), rest.length ? REST_MS : 0);
    });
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
  // One sentence at a time. The page can mark it, and online voices in Chrome stop after 15 seconds.
  speak(sentences, voice);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function setSentence(reading: NonNullable<typeof current>, sentence: string) {
  reading.sentence = sentence;
  listeners.forEach((listener) => listener());
}

/** The sentence that is being read now. */
export const useSpokenSentence = () => useSyncExternalStore(subscribe, () => current?.sentence);

export const useSpeaking = () => useSyncExternalStore(subscribe, () => current !== null);

/** Speaks the text of a page when it opens, and stops when the player moves on. */
export function useReadAloud(text: string | string[], age: AgeSet, { readAloud, voice }: { readAloud: boolean; voice: string }) {
  const { language } = useText();
  const parts = [text].flat().join('\n');
  useEffect(() => {
    if (readAloud) say(parts.split('\n'), { age, voice, language });
    return hush;
  }, [parts, readAloud, age, voice, language]);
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
