import { expect, it } from 'vitest';
import { cleanName, NAME_LENGTH, petNames, suggestName } from './names';
import { AGE_SETS } from './problems';

for (const language of ['en', 'mr', 'hi'] as const)
  it.each(AGE_SETS)(`${language}, %s: has many names, which fit and could be nobody's birth year`, (age) => {
    const names = petNames(age, language);
    expect(names.length).toBeGreaterThanOrEqual(300);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) {
      expect(cleanName(name)).toBe(name);
      expect(name).not.toMatch(/\d/);
    }
  });

it('suggests another name each time', () => {
  let name = '';
  for (let i = 0; i < 500; i++) {
    const next = suggestName('8-12', 'en', name);
    expect(next).not.toBe(name);
    name = next;
  }
});

it('tidies a typed name', () => {
  expect(cleanName('  cute \n puppy94 ')).toBe('cute puppy94');
  expect(cleanName('   ')).toBe('');
  expect(cleanName('a'.repeat(99))).toHaveLength(NAME_LENGTH);
});
