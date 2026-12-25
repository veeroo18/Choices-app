import { expect, it } from 'vitest';
import { swipeDecision } from './swipe';

it.each([
  ['a long slow drag left', -120, 0, 'left'],
  ['a long slow drag right', 120, 0, 'right'],
  ['a short slow drag', 60, 0.1, null],
  ['a short flick', 30, 1.2, 'right'],
  ['a long drag flicked back', 150, -1.2, null],
  ['no movement', 0, 0, null],
])('%s', (_name, offset, velocity, expected) => {
  expect(swipeDecision(offset, velocity, 360)).toBe(expected);
});
