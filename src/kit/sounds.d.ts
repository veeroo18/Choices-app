import type { Age } from './scenes';
export type SoundName = 'tap' | 'pick' | 'unpick' | 'swipe-left' | 'swipe-right' | 'pause' | 'ending' | 'level' | 'badge' | 'week';
/** n: number of the swipe, 0 to 4, so five swipes play a tune. quiet: half volume while a card is read aloud. */
export function play(name: SoundName, age: Age, options?: { n?: number; quiet?: boolean }): void;
export function vibrate(name: SoundName): void;
