import { useEffect, useState } from 'react';
import type { Language } from '../content/languages';
import type { AgeSet } from '../content/problems';
import { applyRelease } from '../content/subjects';
import { fetchRelease, type Release } from './releases';

/**
 * Looks for new stories for the age set and language that are played now. What this device had none
 * of is shown at once, but never while a story is open. The rest waits for the next start.
 */
export function useReleases(age: AgeSet | null, language: Language | undefined, storyOpen: boolean) {
  const [arrived, setArrived] = useState<Release[]>([]);

  useEffect(() => {
    if (age && language) void fetchRelease(age, language).then((release) => release && setArrived((before) => [...before, release]));
  }, [age, language]);

  // Setting the state draws the pages again, which read the stories as they go.
  useEffect(() => {
    if (storyOpen || !arrived.length) return;
    arrived.forEach(applyRelease);
    setArrived([]);
  }, [arrived, storyOpen]);
}
