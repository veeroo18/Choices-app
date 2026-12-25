import { describe, expect, it } from 'vitest';
import { PROBLEMS } from '../content/problems';
import { follow, swipesToNewEnding, totalSwipes, type Side } from './story';

const sides: Side[] = ['left', 'right'];
const problem = PROBLEMS.find((p) => p.id === '17-40-cyber-security-message-from-neha')!;

it('asks twice on the card with the pause, and counts the second answer', () => {
  const upToLast: Side[] = ['left', 'left', 'right'];
  expect(follow(problem, upToLast)).toMatchObject({ card: { id: '4b' }, first: null, ending: null });
  expect(follow(problem, [...upToLast, 'left'])).toMatchObject({ card: { id: '4b' }, first: 'left' });
  const end = follow(problem, [...upToLast, 'left', 'right']);
  expect(end).toMatchObject({ card: null, ending: 'ending-3' });
  expect(end.steps).toHaveLength(4);
  expect(end.steps[3].first?.next).toBe('ending-4');
});

describe.each(PROBLEMS)('$id', (p) => {
  const reach = (swipes: Side[]): string[] => {
    const { ending } = follow(p, swipes);
    return ending ? [ending] : sides.flatMap((s) => reach([...swipes, s]));
  };

  it('takes five swipes, and going back finds every ending', () => {
    const all = Object.keys(p.endings);
    const found: string[] = [];
    let from: Side[] | null = [];
    for (let round = 0; from && round < all.length; round++) {
      let swipes: Side[] = from;
      while (!follow(p, swipes).ending) {
        expect(totalSwipes(p, swipes)).toBe(5);
        const here = swipes;
        swipes = [...here, sides.find((s) => reach([...here, s]).some((e) => !found.includes(e)))!];
      }
      expect(swipes).toHaveLength(5);
      found.push(follow(p, swipes).ending!);
      from = swipesToNewEnding(p, swipes, found);
    }
    expect(from).toBeNull();
    expect(found.sort()).toEqual(all.sort());
  });
});
