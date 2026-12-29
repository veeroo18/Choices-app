import { useEffect, useState } from 'react';
import type { AgeSet } from '../content/problems';
import type { Player } from '../game/progress';
import { say, useSpeaking } from './speech';
import { useText } from './text';
import { useSounds } from './useSounds';

/** Quiet time before the buddy says something, and before it does so once more. Then it stays silent. */
const QUIET_MS = [10_000, 25_000];

export const anyOf = <T,>(list: readonly T[], except?: T): T => {
  const others = list.filter((item) => item !== except);
  return others[Math.floor(Math.random() * others.length)] ?? list[0];
};

/** A friendly line for someone who takes their time over a card. It never hurries them. */
export function useNudge(age: AgeSet, player: Player): string | null {
  const { byAge, language } = useText();
  const { wait } = byAge[age].talk;
  const [lines, setLines] = useState<string[]>([]);
  const speaking = useSpeaking();
  const sounds = useSounds(age, player);
  const { readAloud, voice } = player;
  useEffect(() => {
    if (speaking || lines.length >= QUIET_MS.length) return;
    const timer = setTimeout(() => {
      // Nobody is there to hear it.
      if (document.hidden) return;
      const line = anyOf(wait, lines.at(-1));
      setLines([...lines, line]);
      sounds('appear');
      if (readAloud) say(line, { age, voice, language });
    }, QUIET_MS[lines.length]);
    return () => clearTimeout(timer);
  }, [speaking, lines, wait, age, voice, language, readAloud, sounds]);
  return lines.at(-1) ?? null;
}
