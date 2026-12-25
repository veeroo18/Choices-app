import type { Side } from './types';

const COMMIT_FRACTION = 0.3;
const FLICK_PX_PER_MS = 0.8;

/**
 * Which side a released card goes to, or null when it should return to the middle.
 * A slow drag counts once it passes a share of the card's width. A flick counts from any
 * distance, but only in the direction the card already moved, so flicking back cancels.
 */
export function swipeDecision(offset: number, velocity: number, width: number): Side | null {
  if (offset === 0 || width <= 0) return null;
  const side: Side = offset < 0 ? 'left' : 'right';
  if (Math.abs(velocity) >= FLICK_PX_PER_MS) {
    return velocity < 0 === offset < 0 ? side : null;
  }
  return Math.abs(offset) >= width * COMMIT_FRACTION ? side : null;
}
