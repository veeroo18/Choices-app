import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
/** The colours of each age as designed, and in its other mode. */
const looks = [...css.matchAll(/\[data-age="([\d-]+)"\](\[data-mode="\w+"\])? \{([^}]+)\}/g)].map(([, age, mode = '', body]) => ({
  name: age + mode,
  colours: Object.fromEntries([...body.matchAll(/--([\w-]+): (#\w{6});/g)].map(([, name, value]) => [name, value])),
}));

function light(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test('every age has a light and a dark mode', () => {
  expect(looks).toHaveLength(8);
  for (const age of ['8-12', '13-17', '18-40', '41-75']) {
    const [designed, other] = looks.filter((l) => l.name.startsWith(age));
    expect(Object.keys(other.colours)).toEqual(Object.keys(designed.colours));
  }
});

const TEXT_ON = [
  ...['ground', 'paper', 'panel', 'mix-soft'].flatMap((surface) => [['ink', surface], ['soft', surface]]),
  ['mix', 'ground'], ['mix', 'paper'], ['on-a', 'a'], ['on-b', 'b'], ['on-mix', 'mix'],
];
test.each(looks)('text can be read in $name', ({ colours }) => {
  for (const [text, surface] of TEXT_ON)
    expect(contrast(colours[text], colours[surface]), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5);
});
