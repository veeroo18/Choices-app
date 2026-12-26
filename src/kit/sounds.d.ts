import type { Age } from './scenes';
export type SoundName = 'tap' | 'swipe-left' | 'swipe-right' | 'pause' | 'ending' | 'level' | 'badge' | 'week';
/** quiet: half volume while a card is read aloud. */
export function play(name: SoundName, age: Age, options?: { quiet?: boolean }): void;
export function vibrate(name: SoundName): void;
