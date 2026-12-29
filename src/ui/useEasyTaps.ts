import { useEffect } from 'react';
import type { AgeSet } from '../content/problems';

/** The buttons that move the game on. Links and switches are left out, so that nothing opens by accident. */
const BIG = '.main, .choices button, .outline, .story button, .age';
const CONTROL = 'button, a, input, label, select, summary';

/** How far beside a button a tap still counts, and how much closer it must be than the next button. */
const NEAR_PX = 28;
const CLEARLY_PX = 10;

/** A finger that slid or rested too long makes no click by itself. This is how long to wait for one. */
const CLICK_WAIT_MS = 80;

const usable = (button: HTMLElement) => !button.matches(':disabled, [aria-disabled=true]') && button.getClientRects().length > 0;

function distance(button: Element, x: number, y: number) {
  const { left, right, top, bottom } = button.getBoundingClientRect();
  return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
}

/** The button a tap was meant for, or nothing when it could have been either of two. */
export function nearest<T extends Element>(buttons: T[], x: number, y: number): T | undefined {
  const [first, second] = buttons.map((button) => ({ button, away: distance(button, x, y) })).sort((a, b) => a.away - b.away);
  if (!first || first.away > NEAR_PX || (second && second.away - first.away < CLEARLY_PX)) return;
  return first.button;
}

const press = (button: HTMLElement) => button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

/** Makes the way on hop, for someone who taps on something that is no button. */
function hop(buttons: HTMLElement[]) {
  if (document.documentElement.dataset.calm === 'true' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const button of buttons)
    button.animate(
      { transform: ['none', 'translateY(-0.5rem) scale(1.03)', 'none', 'translateY(-0.25rem)', 'none'] },
      { duration: 520, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    );
}

/**
 * For small fingers: a tap just beside a button counts, a finger that slides or rests on a button
 * still presses it, and a tap on a picture shows where to tap instead.
 */
export function useEasyTaps(age: AgeSet | null) {
  useEffect(() => {
    if (age !== '8-12') return;
    let down: { button: HTMLElement; id: number } | null = null;
    let clicked = false;

    const onDown = ({ target, pointerId, pointerType }: PointerEvent) => {
      const button = pointerType === 'touch' && target instanceof Element ? target.closest<HTMLElement>(BIG) : null;
      down = button && usable(button) ? { button, id: pointerId } : null;
      clicked = false;
    };
    const onUp = ({ pointerId, clientX, clientY }: PointerEvent) => {
      if (!down || down.id !== pointerId) return;
      const { button } = down;
      down = null;
      if (distance(button, clientX, clientY) > NEAR_PX) return;
      setTimeout(() => {
        if (!clicked && button.isConnected && usable(button)) press(button);
      }, CLICK_WAIT_MS);
    };
    const onCancel = () => (down = null);
    const onClick = (event: MouseEvent) => {
      clicked = true;
      const { target, clientX, clientY, isTrusted } = event;
      if (!isTrusted || !(target instanceof Element) || target.closest(CONTROL)) return;
      // The screen has only just changed, so the tap was meant for the one before.
      if (target.closest('[data-fresh]')) return;
      const buttons = [...document.querySelectorAll<HTMLElement>(BIG)].filter(usable);
      const meant = nearest(buttons, clientX, clientY);
      if (meant) return void press(meant);
      hop(buttons.filter((button) => button.matches('.main, .choices button')));
    };
    // A long press must not open the menu of the browser.
    const onMenu = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(BIG)) event.preventDefault();
    };
    const root = document;
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onCancel);
    root.addEventListener('click', onClick);
    root.addEventListener('contextmenu', onMenu);
    return () => {
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onCancel);
      root.removeEventListener('click', onClick);
      root.removeEventListener('contextmenu', onMenu);
    };
  }, [age]);
}
