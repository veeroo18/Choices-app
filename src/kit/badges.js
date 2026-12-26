/** The badges as medals, and the two people of the talk. Colours are in badges.css and tokens.css. */
const P = 'var(--m-light)', I = 'var(--m-dark)';
const ln = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const EMBLEM = {
  detective: `${ln('M57 57L70 70', I, 8)}<circle cx="45" cy="45" r="17" fill="${P}" stroke="${I}" stroke-width="5"/>${ln('M36 43a10 10 0 0 1 8-7', I, 3)}`,
  accountant: `<rect x="29" y="29" width="42" height="42" rx="5" fill="${P}" stroke="${I}" stroke-width="4"/>${ln('M31 40H69M31 50H69M31 60H69', I, 2)}${[[37, 40], [44, 40], [62, 40], [38, 50], [56, 50], [63, 50], [37, 60], [44, 60], [51, 60]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.7" fill="var(--m-face)" stroke="${I}" stroke-width="2"/>`).join('')}`,
  listener: `<path d="M35 47c0-12 7-20 17-20s17 7 17 17c0 12-10 13-12 21c-1 6-5 9-10 9c-6 0-10-4-10-10" fill="${P}" stroke="${I}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>${ln('M43 46c0-6 4-10 9-10s8 4 8 8c0 6-7 6-8 12', I, 4)}`,
  speaker: `<path d="M34 30h32a7 7 0 0 1 7 7v17a7 7 0 0 1-7 7H51L39 72V61h-5a7 7 0 0 1-7-7V37a7 7 0 0 1 7-7z" fill="${P}"/>${ln('M38 41H62M38 50H54', I, 4.5)}`,
  teamBuilder: `<circle cx="40" cy="39" r="8.5" fill="${P}"/><circle cx="60" cy="39" r="8.5" fill="${I}"/><path d="M25 69c0-12 6-18 15-18s15 6 15 18z" fill="${P}"/><path d="M45 69c0-12 6-18 15-18s15 6 15 18z" fill="${I}"/><path d="M45 69c0-7 2-12 5-14.7c3 2.7 5 7.7 5 14.7z" fill="var(--m-face)"/>`,
};

const ring = (n, r, size, fill) => Array.from({ length: n }, (_, i) => {
  const a = (i * 2 * Math.PI) / n;
  return `<circle cx="${(50 + r * Math.cos(a)).toFixed(1)}" cy="${(50 + r * Math.sin(a)).toFixed(1)}" r="${size}" fill="${fill}"/>`;
}).join('');
/** One for each rank: a plain rim, a scalloped one, and a garland of marigolds. */
const RIMS = [
  '<circle cx="50" cy="50" r="41" fill="var(--m-rim)"/>',
  `${ring(16, 39, 7.5, 'var(--m-rim)')}<circle cx="50" cy="50" r="41" fill="var(--m-rim)"/>`,
  `${ring(18, 41, 8, 'var(--m-gold2)')}${ring(18, 41, 4.5, 'var(--m-gold)')}<circle cx="50" cy="50" r="37.5" fill="var(--m-rim)"/>`,
];

export const medal = (habit, rank = 1) =>
  `<svg class="medal" data-habit="${habit}" viewBox="0 0 100 100">${RIMS[rank - 1]}<circle cx="50" cy="50" r="34.5" fill="var(--m-face)"/>${EMBLEM[habit]}</svg>`;

export const twoPeople = () =>
  '<svg class="two" aria-hidden="true" viewBox="0 0 120 84"><path d="M6 84c0-24 14-36 32-36s32 12 32 36z" fill="var(--a)"/><circle cx="38" cy="26" r="17" fill="var(--a)"/><path d="M56 84c0-18 11-28 26-28s26 10 26 28z" fill="var(--b)"/><circle cx="82" cy="38" r="14" fill="var(--b)"/><path d="M56 84c0-9 3-16 7-20.500c4 5 7 12 7 20.500z" fill="var(--overlap)"/></svg>';
