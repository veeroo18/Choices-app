// The growth page: a picture that gains one thing for every finished story, icons for the four
// skills, and badges. No dependencies apart from the palettes in scenes.js.
import { palettes } from './scenes.js';

const at = (x, y, body, s = 1, r = 0) => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${body}</g>`;
const rect = (x, y, w, h, f, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${more}/>`;
const circ = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${more}/>`;
const path = (d, f, more = '') => `<path d="${d}" fill="${f}"${more}/>`;
const line = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/** Stories that fill one picture. */
export const PICTURE_SIZE = 12;

// ---------- 8 to 12: a tree that grows, then becomes a treehouse ----------
const tree = (p, size) => {
  const s = 0.2 + 0.8 * (size / 5);
  if (!size) return path('M150 226q20 -14 40 0z', p.wood2) + line('M170 220v-14', p.c4, 4) + path('M170 208q-14 -2 -14 -12q14 0 14 12zM170 206q14 -2 14 -12q-14 0 -14 12z', p.c4);
  return at(170, 226, path('M-13 0Q-8 -60 -12 -110H12Q8 -60 14 0z', p.wood) + line('M0 -78L-44 -112M2 -70L46 -106', p.wood, 9)
    + circ(-52, -124, 34, p.leaf2) + circ(54, -122, 34, p.leaf2) + circ(-24, -160, 38, p.c4) + circ(28, -160, 38, p.c4) + circ(0, -126, 40, p.c4) + circ(-14, -168, 8, p.leaf2) + circ(24, -140, 8, p.leaf2) + circ(-34, -130, 7, p.leaf2), s);
};
const TREEHOUSE = {
  back: (p) => rect(0, 0, 340, 250, p.sky) + circ(290, 44, 22, p.c3) + at(66, 48, circ(-16, 0, 13, p.paper) + circ(4, -7, 17, p.paper) + circ(22, 1, 12, p.paper)) + path('M0 206Q80 172 170 204T340 192V250H0z', p.leaf2) + path('M0 222Q170 200 340 222V250H0z', p.c4),
  steps: [
    ...[1, 2, 3, 4, 5].map((n) => (p) => tree(p, n)),
    (p) => line('M150 226L156 130M172 226L174 130', p.wood2, 5) + many(6, (i) => line(`M${151.500 + i * 0.8} ${214 - i * 15}h22`, p.c3, 5)),
    (p) => rect(112, 128, 116, 9, p.wood2, 3) + rect(126, 82, 88, 47, p.c1, 4) + path('M116 86L170 50L224 86z', p.c2) + rect(140, 96, 20, 33, p.wood2, 3) + rect(174, 96, 26, 20, p.sky, 3) + line('M187 96v20', p.paper, 3),
    (p) => line('M170 52V24', p.ink, 4) + path('M172 24L200 32L172 42z', p.c5),
    (p) => line('M226 116L228 190M258 118L256 190', p.ink, 2.5) + line('M226 116L262 116', p.wood, 7) + rect(220, 188, 44, 8, p.c3, 3),
    (p) => many(5, (i) => at([96, 116, 84, 244, 226][i], [108, 76, 132, 92, 66][i], circ(0, 0, 8, p.c1) + line('M0 -8q2 -5 6 -5', p.leaf2, 3))),
    (p) => many(7, (i) => at(24 + i * 14, 228 - (i % 3) * 5, circ(0, 0, 6, [p.c5, p.c3, p.paper][i % 3]) + circ(0, 0, 2.5, p.c1))) + many(5, (i) => at(264 + i * 15, 230 - (i % 2) * 6, circ(0, 0, 6, [p.c3, p.c5][i % 2]) + circ(0, 0, 2.5, p.c1))),
    (p) => at(292, 210, path('M-16 14Q-20 -12 0 -12Q20 -12 16 14z', p.c3) + path('M-13 -8L-14 -26L-3 -13zM13 -8L14 -26L3 -13z', p.c3) + circ(-5, -5, 2, p.ink) + circ(5, -5, 2, p.ink) + line('M-4 1q4 4 8 0', p.ink, 2)),
  ],
  // A bigger tree replaces the smaller one
  replaces: 5,
};

// ---------- 13 to 17: a night city that lights up, one building at a time ----------
const tower = (x, w, h, c, lit, roof = '') => (p) => rect(x, 214 - h, w, h, p[c], 3) + many(Math.floor((h - 12) / 15) * Math.floor((w - 6) / 12), (i) => { const n = Math.floor((w - 6) / 12); return rect(x + 6 + (i % n) * 12, 222 - h + Math.floor(i / n) * 15, 7, 8, (i * 7 + x) % 5 ? p[lit] : p.wall, 1); }) + (roof === 'mast' ? line(`M${x + w / 2} ${214 - h}v-20`, p.c1, 3) + circ(x + w / 2, 190 - h, 4, p.c1) : roof === 'peak' ? path(`M${x} ${214 - h}L${x + w / 2} ${192 - h}L${x + w} ${214 - h}z`, p[lit]) : '');
const CITY = {
  back: (p) => rect(0, 0, 340, 250, p.sky) + many(14, (i) => circ((i * 71) % 340, 10 + (i * 37) % 90, 1.6, p.paper)) + circ(170, 150, 66, p.c1, ' opacity=".9"') + many(4, (i) => rect(100, 150 + i * 15, 140, 4 + i * 2, p.sky)) + rect(0, 214, 340, 36, p.wood2) + line('M0 214H340', p.c2, 4) + many(9, (i) => rect(10 + i * 40, 230, 20, 4, p.c4, 2)),
  steps: [
    tower(148, 44, 70, 'c4', 'c3'), tower(92, 46, 104, 'wood', 'c2', 'mast'), tower(202, 40, 92, 'wood', 'c1'), tower(40, 42, 64, 'c4', 'paper', 'peak'), tower(252, 44, 128, 'c4', 'c3', 'mast'),
    (p) => line('M0 206H340', p.paper, 3) + at(70, 200, rect(-34, -13, 68, 15, p.c3, 5) + many(4, (i) => rect(-28 + i * 15, -9, 10, 6, p.sky, 1))),
    tower(4, 30, 96, 'wood', 'c1'), tower(302, 34, 74, 'wood', 'c2', 'peak'),
    (p) => at(170, 104, rect(-31, -17, 62, 34, p.ink, 7) + rect(-28, -14, 56, 28, p.c1, 5) + path('M4 -10L-9 2H-1L-4 10L9 -2H1z', p.c3)),
    (p) => at(222, 82, line('M0 0L-12 40M0 0L12 40', p.paper, 3) + circ(0, 0, 25, 'none', ` stroke="${p.c2}" stroke-width="4"`) + many(8, (i) => circ(25 * Math.cos(i * Math.PI / 4), 25 * Math.sin(i * Math.PI / 4), 5, [p.c1, p.c3, p.c5, p.c2][i % 4])) + circ(0, 0, 4, p.paper)),
    (p) => path('M54 26A20 20 0 1 0 74 48A16 16 0 0 1 54 26z', p.c3),
    (p) => many(3, (i) => at([112, 300, 24][i], [36, 34, 84][i], many(8, (j) => line(`M${7 * Math.cos(j * Math.PI / 4)} ${7 * Math.sin(j * Math.PI / 4)}L${17 * Math.cos(j * Math.PI / 4)} ${17 * Math.sin(j * Math.PI / 4)}`, [p.c2, p.c1, p.c5][i], 3)))),
  ],
};

// ---------- 18 to 40: a corner of a home, around a plant that keeps growing ----------
const leaf = (x, y, r, s, dark) => (p) => at(x, y, line('M0 0Q4 -22 0 -40', p.leaf2, 4) + at(0, -40, path('M0 4C-30 -8 -30 -44 0 -58C30 -44 30 -8 0 4z', dark ? p.leaf2 : p.leaf) + line('M0 2V-46', dark ? p.leaf : p.leaf2, 2.5)), s, r);
const CORNER = {
  back: (p) => rect(0, 0, 340, 250, p.wall) + rect(22, 26, 84, 106, p.paper) + rect(29, 33, 70, 92, p.sky2) + circ(80, 56, 11, p.c3) + path('M29 125V98q18 -16 35 0t35 0v27z', p.leaf, ' opacity=".5"') + rect(0, 214, 340, 36, p.floor) + rect(0, 210, 340, 5, p.wood) + path('M142 172H198L190 214H150z', p.c1) + rect(138, 164, 64, 12, p.c1, 3) + rect(148, 163, 44, 5, p.wood2, 2) + line('M170 164V150', p.leaf2, 4),
  steps: [
    leaf(170, 166, 0, 0.62), leaf(168, 166, -34, 0.78, 1), leaf(172, 166, 34, 0.8), leaf(170, 166, -12, 1.12), leaf(171, 166, 20, 1.2, 1), leaf(168, 166, -58, 0.95),
    (p) => rect(228, 62, 96, 7, p.wood2, 2) + many(6, (i) => rect(234 + i * 12, 62 - [30, 36, 26, 33, 38, 28][i], 10, [30, 36, 26, 33, 38, 28][i], [p.c2, p.c1, p.c3, p.c4, p.ink, p.c2][i], 1)),
    (p) => path('M236 168Q236 140 264 140H296Q322 140 322 168V196H236z', p.c2) + rect(228, 172, 18, 32, p.c2, 8) + rect(312, 172, 18, 32, p.c2, 8) + rect(246, 180, 66, 18, p.paper, 6, ' opacity=".28"') + line('M242 204v9M316 204v9', p.ink, 5),
    (p) => line('M124 214V108', p.ink, 4) + line('M110 214h28', p.ink, 5) + path('M104 110L114 80H134L144 110z', p.c3),
    (p) => rect(236, 86, 40, 46, p.ink, 2) + rect(240, 90, 32, 38, p.paper) + circ(256, 104, 8, p.c1) + path('M240 128v-9q16 -12 32 0v9z', p.c2) + rect(286, 92, 32, 34, p.wood2, 2) + rect(290, 96, 24, 26, p.c5),
    (p) => at(68, 206, path('M-26 8Q-30 -20 0 -20Q30 -20 26 8z', p.ink) + path('M-26 -8L-28 -30L-12 -18zM-2 -18L10 -30L8 -8z', p.ink) + line('M24 2q18 -2 14 -20', p.ink, 6) + circ(-16, -9, 2, p.c3) + circ(-5, -9, 2, p.c3)),
    (p) => line('M106 18Q160 44 222 18T340 22', p.dim, 2) + many(10, (i) => circ(116 + i * 24, 24 + Math.sin(i * 0.9) * 6 + 4, 5, i % 2 ? p.c3 : p.c1)),
  ],
};

// ---------- 41 to 75: a courtyard garden that fills with flowers and company ----------
const pot = (x, c, tall) => (p) => at(x, 216, path('M-19 -28H19L14 0H-14z', p.c1) + rect(-22, -33, 44, 8, p.c1, 3) + many(5, (i) => line(`M${-3 + i * 1.5} -33Q${-14 + i * 7} -${44 + tall / 2} ${-22 + i * 11} -${50 + tall + (i % 2) * 9}`, p.leaf2, 3) + circ(-22 + i * 11, -(52 + tall + (i % 2) * 9), 8, p[c]) + circ(-22 + i * 11, -(52 + tall + (i % 2) * 9), 3, p.wood2)));
const mango = (p, n) => at(262, 216, path('M-9 0Q-5 -50 -8 -84H8Q5 -50 11 0z', p.wood) + circ(-28, -96, 30, p.leaf2) + circ(30, -94, 30, p.leaf2) + circ(0, -122, 36, p.leaf) + circ(0, -90, 28, p.leaf), 0.42 + n * 0.29);
const GARDEN = {
  back: (p) => rect(0, 0, 340, 250, p.sky) + circ(56, 42, 18, p.c3, ' opacity=".8"') + rect(0, 92, 340, 126, p.wall) + rect(0, 86, 340, 10, p.c1) + many(17, (i) => at(10 + i * 20, 106, path('M0 -5L5 0L0 5L-5 0z', p.c5))) + path('M36 218V152Q36 124 64 124T92 152V218z', p.wall2) + rect(0, 214, 340, 36, p.floor) + many(9, (i) => line(`M${i * 42} 214L${i * 42 - 14} 250`, p.wood, 1.5)) + line('M0 232H340', p.wood, 1.5),
  steps: [
    pot(130, 'c3', 0), (p) => mango(p, 0), pot(182, 'c5', 10), (p) => mango(p, 1),
    (p) => line('M34 218V150Q34 122 64 122T94 150V218', p.leaf2, 6) + many(11, (i) => { const a = Math.PI + i * Math.PI / 10; return circ(64 + 32 * Math.cos(a), 152 + 32 * Math.sin(a), 5.5, i % 2 ? p.paper : p.c5); }),
    (p) => mango(p, 2),
    (p) => rect(100, 178, 112, 9, p.wood2, 3) + rect(100, 148, 112, 8, p.wood2, 3) + rect(100, 162, 112, 7, p.wood2, 3) + line('M108 148V218M204 148V218', p.wood2, 6),
    (p) => many(6, (i) => at([228, 246, 268, 292, 284, 252][i], [118, 92, 112, 116, 88, 128][i], path('M0 -6Q9 -2 5 8Q-2 14 -6 5Q-7 -3 0 -6z', p.c3))),
    (p) => at(158, 170, rect(-22, -14, 34, 22, p.c4, 4) + circ(-12, -3, 6, p.paper) + line('M0 -7h7M0 -1h7', p.paper, 2) + line('M8 -14L18 -28', p.ink, 2) + path('M22 -6h12l-2 14h-8z', p.glow)),
    (p) => at(24, 216, rect(-5, -26, 10, 26, p.grey, 2) + path('M-22 -36H22Q18 -24 0 -24T-22 -36z', p.grey) + path('M-6 -44q-2 -12 10 -12q8 0 8 7l7 2l-7 3q-2 8 -12 8q-12 0 -18 -6z', p.c2) + circ(5, -50, 1.8, p.ink)),
    (p) => line('M150 0V24', p.wood2, 3) + path('M136 24H164L158 52H142z', p.c3) + rect(134, 20, 32, 6, p.wood2, 2) + rect(140, 52, 20, 5, p.wood2, 2),
    (p) => many(3, (i) => at([110, 206, 178][i], [126, 144, 74][i], path('M0 0Q-14 -14 -13 0Q-12 10 0 2zM0 0Q14 -14 13 0Q12 10 0 2z', [p.c1, p.c4, p.c5][i]) + line('M0 -4V6', p.ink, 2))),
  ],
  // Which earlier step a bigger one takes the place of
  over: { 3: 1, 5: 3 },
  // Drawn before the rest, so that the flowers stand in front of the bench
  first: [6, 8],
};
const PICTURES = { '8-12': TREEHOUSE, '13-17': CITY, '18-40': CORNER, '41-75': GARDEN };

/**
 * The picture for a number of finished stories, as an SVG string (viewBox 340 x 250).
 * The next thing is drawn faintly. `fresh` is how many of the last things pop in.
 */
export function growthPicture({ age, stories, fresh = 0, label = '' }) {
  const p = palettes[age], q = PICTURES[age], n = Math.max(0, Math.min(PICTURE_SIZE, stories));
  const gone = (i, upTo) => (q.replaces ? i < q.replaces - 1 && i < upTo - 1 : Object.entries(q.over || {}).some(([big, small]) => +small === i && +big < upTo));
  let ghost = n < PICTURE_SIZE ? `<g class="g-next" opacity="${age === '13-17' ? 0.34 : 0.28}">${q.steps[n](p)}</g>` : '', body = '';
  const start = age === '8-12' && !n ? tree(p, 0) : '';
  const order = [...(q.first || []), ...Array.from({ length: PICTURE_SIZE }, (_, i) => i).filter((i) => !q.first?.includes(i))];
  for (const i of order) if (i < n && !gone(i, n)) body += `<g class="${i >= n - fresh ? 'g-new' : ''}">${q.steps[i](p)}</g>`;
  // A bigger tree is a shadow behind the present one; anything else goes in front
  const behind = age === '8-12' ? n < 5 : age === '41-75' ? n in q.over : false;
  return `<svg class="growth" data-age="${age}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 250" preserveAspectRatio="xMidYMid slice" ${label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"'}>${q.back(p)}${behind ? ghost : ''}${start}${body}${behind ? '' : ghost}</svg>`;
}

const icon = (d, size = 28, width = 2) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" style="display:block">${d}</svg>`;
const SKILL = {
  notice: '<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  widen: '<path d="M12 21v-7M12 14C12 9 5 11 5 5M12 14c0-5 7-3 7-9M12 14V3M2.500 7.500L5 5l2.500 2.500M9.500 5.500L12 3l2.500 2.500M16.500 7.500L19 5l2.500 2.500"/>',
  weigh: '<path d="M12 3v18M7.500 21h9M4 7l8-2 8 2M4 7l-2.500 7h5zM20 7l-2.500 7h5z"/>',
  check: '<circle cx="10.500" cy="10.500" r="7"/><path d="M15.700 15.700L21 21M7.500 10.700l2.200 2.200 4-4.300"/>',
};
/** A plain line icon for a skill, in the current text colour. */
export const skillIcon = (skill, size = 28) => icon(SKILL[skill], size);

const BADGE = {
  firstStory: '<path d="M12 6.500C9.500 4.500 6 4.500 3 5.500v13c3-1 6.500-1 9 1 2.500-2 6-2 9-1v-13c-3-1-6.500-1-9 1zM12 6.500v13"/>',
  secondThought: '<path d="M20 12a8 8 0 1 1-2.600-5.900M20.500 3v4.500H16"/><path d="M12 8v4.500l3 1.800"/>',
  safer: '<path d="M12 3l8 3v5.500c0 5-3.400 8-8 9.500-4.600-1.500-8-4.500-8-9.500V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  fullWeek: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4M8.500 15l2.500 2.300 4.500-4.300"/>',
  everyEnding: '<path d="M12 21V4M12 5h7l2 2.500L19 10h-7M12 11.500H5L3 14l2 2.500h7"/>',
  allSkills: '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>',
};
/** A round badge with a picture. `earned: false` gives the faint version for the next badge. */
export function badgePicture({ badge, earned = true, size = 60 }) {
  const edge = many(12, (i) => { const a = i * Math.PI / 6; return `<circle cx="${(30 + 23 * Math.cos(a)).toFixed(1)}" cy="${(30 + 23 * Math.sin(a)).toFixed(1)}" r="7"/>`; });
  const inner = `<svg x="16" y="16" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${BADGE[badge]}</svg>`;
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 60 60" style="display:block">${earned ? `<g fill="var(--badge)">${edge}<circle cx="30" cy="30" r="24"/></g><circle cx="30" cy="30" r="21" fill="none" stroke="currentColor" stroke-width="1.500" opacity=".5"/>` : '<circle cx="30" cy="30" r="27" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 6"/>'}${inner}</svg>`;
}
