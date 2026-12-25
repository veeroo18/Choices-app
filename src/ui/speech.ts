import { useEffect, useSyncExternalStore } from 'react';

export const canSpeak = 'speechSynthesis' in window;

let current: SpeechSynthesisUtterance | null = null;
const listeners = new Set<() => void>();

function setCurrent(words: SpeechSynthesisUtterance | null) {
  current = words;
  listeners.forEach((listener) => listener());
}

export function hush() {
  if (!canSpeak) return;
  setCurrent(null);
  speechSynthesis.cancel();
}

export function say(text: string) {
  if (!canSpeak) return;
  hush();
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'en-IN';
  // A phone can also refuse to speak before the first tap. That arrives as an error.
  words.onend = words.onerror = () => {
    if (current === words) setCurrent(null);
  };
  setCurrent(words);
  speechSynthesis.speak(words);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useSpeaking = () => useSyncExternalStore(subscribe, () => current !== null);

/** Speaks the text of a page when it opens, and stops when the player moves on. */
export function useReadAloud(text: string, on: boolean) {
  useEffect(() => {
    if (on) say(text);
    return hush;
  }, [text, on]);
}
