import { useEffect } from 'react';

export const canSpeak = 'speechSynthesis' in window;

export function hush() {
  if (canSpeak) speechSynthesis.cancel();
}

export function say(text: string) {
  if (!canSpeak) return;
  hush();
  const words = new SpeechSynthesisUtterance(text);
  words.lang = 'en-IN';
  speechSynthesis.speak(words);
}

/** Speaks the text of a page when it opens, and stops when the player moves on. */
export function useReadAloud(text: string, on: boolean) {
  useEffect(() => {
    if (on) say(text);
    return hush;
  }, [text, on]);
}
