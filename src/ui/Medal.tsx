import { useMemo } from 'react';
import type { Habit } from '../game/badges';
import { medal, twoPeople } from '../kit/badges';
import { Drawing } from './Picture';

/** The picture of a badge. Its rim shows the rank. */
export function Medal({ habit, rank }: { habit: Habit; rank?: number }) {
  return <Drawing className="medal-box" svg={useMemo(() => medal(habit, rank), [habit, rank])} />;
}

export function TwoPeople() {
  return <Drawing className="two-box" svg={useMemo(twoPeople, [])} />;
}
