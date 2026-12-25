import { useCallback } from 'react';
import type { AgeSet } from '../content/problems';
import type { Player } from '../game/progress';
import { play, vibrate, type SoundName } from '../kit/sounds';

/**
 * Plays a sound and a light vibration when the player has them on. Call it only after a tap or a
 * swipe. No sound may tell a choice was wrong, or call the player back.
 */
export function useSounds(age: AgeSet, { sound, vibration, readAloud }: Player) {
  return useCallback(
    (name: SoundName, n?: number) => {
      if (vibration) vibrate(name);
      if (sound) play(name, age, { ...(n !== undefined && { n }), quiet: readAloud });
    },
    [age, sound, vibration, readAloud],
  );
}
