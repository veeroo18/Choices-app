import { useRef, type PointerEvent } from 'react';
import { swipeDecision } from '../game/swipe';
import type { Side } from '../game/story';

const MAX_TILT_DEGREES = 8;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
const VELOCITY_WINDOW_MS = 80;
const LATEST_MS = 400;

/** True when the phone or the app's own setting asks for calmer motion. */
export const reducedMotion = () =>
  document.documentElement.dataset.calm === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Lets a card be dragged sideways and thrown to either side. The position is written straight
 * to the element, so React does not re-render while the finger moves. With `turns`, the card
 * turns over in place when it is chosen, because the same card comes back after the pause.
 * `onLeave` runs as soon as the card is let go, and `onChoose` once it is gone.
 */
export function useSwipe(
  onChoose: (side: Side) => void,
  { turns = false, onLeave }: { turns?: boolean; onLeave: (side: Side) => void },
) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; startX: number; samples: { x: number; t: number }[] }>(null);
  const leaving = useRef(false);

  const place = (offset: number) => {
    const card = ref.current!;
    const progress = Math.max(-1, Math.min(1, offset / card.offsetWidth));
    card.style.transform = `translateX(${offset}px) rotate(${reducedMotion() ? 0 : progress * MAX_TILT_DEGREES}deg)`;
    card.dataset.towards = offset === 0 ? '' : offset < 0 ? 'left' : 'right';
    // The layers of the picture shift a little against each other, for depth.
    const depth = reducedMotion() ? 0 : -14 * progress;
    card.querySelectorAll<SVGElement>('[data-depth]').forEach((layer) => {
      layer.style.transform = `translateX(${depth * Number(layer.dataset.depth)}px)`;
    });
  };

  const currentOffset = () => new DOMMatrix(getComputedStyle(ref.current!).transform).m41;

  const returnToMiddle = () => {
    const card = ref.current!;
    const from = card.style.transform;
    place(0);
    if (!reducedMotion()) {
      card.animate({ transform: [from, card.style.transform] }, { duration: 250, easing: EASE_OUT });
    }
  };

  const flyOut = async (side: Side) => {
    if (leaving.current) return;
    leaving.current = true;
    onLeave(side);
    const card = ref.current!;
    const offset = currentOffset();
    card.dataset.towards = side;
    const direction = side === 'left' ? -1 : 1;
    const from = getComputedStyle(card).transform;
    const start = from === 'none' ? 'translateX(0)' : from;
    const keyframes = reducedMotion()
      ? { opacity: [1, 0] }
      : turns
        ? {
            transform: [
              `perspective(75rem) translateX(${offset}px) rotateY(0deg)`,
              `perspective(75rem) translateX(${direction * 40}px) rotateY(${direction * 90}deg)`,
            ],
          }
        : { transform: [start, `translateX(${direction * 150}%) rotate(${direction * MAX_TILT_DEGREES}deg)`] };
    const animation = card.animate(keyframes, { duration: 220, easing: EASE_OUT, fill: 'forwards' });
    // A busy phone can hold the animation up, so the game moves on after a moment either way.
    // The browser cancels the animation if the card is removed early, so there is no answer then.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<void>((resolve) => (timer = setTimeout(resolve, LATEST_MS)));
    await Promise.race([animation.finished, late]).then(
      () => card.isConnected && onChoose(side),
      () => {},
    );
    clearTimeout(timer);
  };

  const release = (event: PointerEvent, cancelled: boolean) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;

    const recent = current.samples.filter((s) => event.timeStamp - s.t <= VELOCITY_WINDOW_MS);
    const first = recent[0];
    const elapsed = first ? event.timeStamp - first.t : 0;
    const velocity = elapsed > 0 ? (event.clientX - first.x) / elapsed : 0;
    const offset = event.clientX - current.startX;
    const side = cancelled ? null : swipeDecision(offset, velocity, ref.current!.offsetWidth);
    if (side) flyOut(side);
    else returnToMiddle();
  };

  const handlers = {
    onPointerDown: (event: PointerEvent) => {
      if (leaving.current || drag.current || event.button !== 0) return;
      const card = ref.current!;
      // Catch a card that is still on its way back, from where it is now.
      const offset = currentOffset();
      card.getAnimations().forEach((animation) => animation.cancel());
      place(offset);
      card.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, startX: event.clientX - offset, samples: [] };
    },
    onPointerMove: (event: PointerEvent) => {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      current.samples.push({ x: event.clientX, t: event.timeStamp });
      if (current.samples.length > 20) current.samples.shift();
      place(event.clientX - current.startX);
    },
    onPointerUp: (event: PointerEvent) => release(event, false),
    onPointerCancel: (event: PointerEvent) => release(event, true),
  };

  return { ref, handlers, flyOut };
}
