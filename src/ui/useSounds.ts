import { useCallback, useEffect } from 'react';
import type { AgeSet } from '../content/problems';
import type { Player } from '../game/progress';
import { play, vibrate, type SoundName } from '../kit/sounds';

/**
 * Plays a sound and a light vibration when the player has them on. Call it only after a tap or a
 * swipe. No sound may tell a choice was wrong, or call the player back.
 */
export function useSounds(age: AgeSet, { sound, vibration, readAloud }: Player) {
  return useCallback(
    (name: SoundName) => {
      if (vibration) vibrate(name);
      if (sound) play(name, age, { quiet: readAloud });
    },
    [age, sound, vibration, readAloud],
  );
}

const PRESSED = 'button, a[href], summary, select, input[type=checkbox], input[type=radio]';

/**
 * A light tap for every button and link of the app, so that no page has to ask for it. Before an
 * age is picked, the switch of the player from before counts.
 */
export function useTaps(age: AgeSet, player: Player | undefined) {
  const { sound = true, readAloud = false } = player ?? {};
  useEffect(() => {
    if (!sound) return;
    const onClick = ({ target }: MouseEvent) => {
      const pressed = target instanceof Element && target.closest(PRESSED);
      if (pressed && !pressed.matches('[aria-disabled=true]')) play('tap', age, { quiet: readAloud });
    };
    // Before the page answers, so that a switch still has its old setting and a closed page still plays.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [age, sound, readAloud]);
}
