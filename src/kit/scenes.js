// Story pictures for the four age groups, drawn in code. No dependencies.
// scene(storyId, cardId) returns an SVG string. See README.md.

const PAL = {
  // Colourful: a picture book on a sunny day.
  '8-12': { sky: '#BFE8FF', sky2: '#8FD3FF', wall: '#FFE7A8', wall2: '#FFD36B', floor: '#F7A65A', wood: '#C9743B', wood2: '#A9582A', ink: '#10303B', paper: '#FFFFFF', c1: '#FF6B4A', c2: '#2F8DEB', c3: '#FFC629', c4: '#3FAE5B', c5: '#F582B4', dim: '#5F8FA8', leaf: '#3FAE5B', leaf2: '#2B8A49', glow: '#FFF6CF', skin: ['#C98A5B', '#A9683E', '#E0A878', '#8A5230'], hair: '#2B1A17', grey: '#B9BCC4' },
  // Neon on dark: a phone screen at night.
  '13-17': { sky: '#1B1840', sky2: '#2A2360', wall: '#241F52', wall2: '#312A6E', floor: '#17142F', wood: '#4A3FA0', wood2: '#372F80', ink: '#0F0D24', paper: '#FFF3FA', c1: '#FF5FA2', c2: '#3DD6F5', c3: '#D2F55A', c4: '#8B6CFF', c5: '#FFB347', dim: '#6F66B8', leaf: '#2FBF9B', leaf2: '#1D8F78', glow: '#8B6CFF', skin: ['#C68A62', '#A4673F', '#DBA57C', '#875133'], hair: '#0F0D24', grey: '#B7B3D8' },
  // Neutral: stone, ink and one strong accent.
  '18-40': { sky: '#E4E2DC', sky2: '#D3D0C8', wall: '#EDEBE6', wall2: '#DDD9D0', floor: '#C9C4B8', wood: '#A79F90', wood2: '#857D70', ink: '#1D1B26', paper: '#FFFFFF', c1: '#FF7048', c2: '#3457F5', c3: '#F2C14E', c4: '#6E7F73', c5: '#C9B8A6', dim: '#8E8A82', leaf: '#6E7F73', leaf2: '#4F5E55', glow: '#FFF4DC', skin: ['#BF8660', '#99623F', '#D7A47F', '#7D4C31'], hair: '#1D1B26', grey: '#A9A7A3' },
  // Muted: faded cloth, clay and sage.
  '41-75': { sky: '#DCE5DC', sky2: '#C3D3C8', wall: '#F1E6D2', wall2: '#E4D3B6', floor: '#C79A78', wood: '#9C6B4C', wood2: '#7C523A', ink: '#2B2A22', paper: '#FFFBF2', c1: '#C06B4E', c2: '#5E8C7A', c3: '#D9A94A', c4: '#7D93A0', c5: '#D9A08A', dim: '#9A8F7C', leaf: '#6F9A78', leaf2: '#4D7559', glow: '#FBEFCF', skin: ['#BC845E', '#9A6644', '#D3A27D', '#80513A'], hair: '#35302C', grey: '#C9C6BF' },
};

// ---------- tiny helpers ----------
const at = (x, y, body, s = 1, r = 0, cls = '') => `<g transform="translate(${x} ${y})${r ? ` rotate(${r})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${cls ? `<g class="${cls}">${body}</g>` : body}</g>`;
const rect = (x, y, w, h, f, r = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${more}/>`;
const circ = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"${more}/>`;
const path = (d, f, more = '') => `<path d="${d}" fill="${f}"${more}/>`;
const line = (d, c, w = 4, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

// ---------- people ----------
// skin, hair style, clothes, colour, extras. `old` turns the hair grey.
const CAST = {
  // 8 to 12
  Anaya: { sk: 0, hair: 'pigtails', wear: 'tee', c: 'c5' }, Tara: { sk: 0, hair: 'long', wear: 'kurta', c: 'c4', tall: 1 }, Dev: { sk: 1, hair: 'short', wear: 'tee', c: 'c1' },
  Ishaan: { sk: 2, hair: 'curly', wear: 'uniform', c: 'paper', glasses: 1 }, Kabir: { sk: 1, hair: 'spiky', wear: 'uniform', c: 'paper' }, Meher: { sk: 0, hair: 'bob', wear: 'uniform', c: 'paper' }, Mummy: { sk: 0, hair: 'bun', wear: 'sari', c: 'c1', tall: 1, bindi: 1 },
  Shopkeeper: { sk: 1, hair: 'short', wear: 'kurta', c: 'c3', tash: 1, tall: 1 },
  Father: { sk: 1, hair: 'short', wear: 'shirt', c: 'c2', tash: 1, tall: 1 }, Dadi: { sk: 0, hair: 'bun', wear: 'sari', c: 'c3', old: 1, glasses: 1, tall: 1 },
  // 13 to 17
  Ananya: { sk: 0, hair: 'pigtails', wear: 'kurta', c: 'c3', glasses: 1 }, Vivaan: { sk: 1, hair: 'spiky', wear: 'hoodie', c: 'c5' }, Zoya: { sk: 0, hair: 'long', wear: 'hoodie', c: 'c4', phones: 1 }, Rohan: { sk: 2, hair: 'curly', wear: 'hoodie', c: 'c2' }, Priya: { sk: 1, hair: 'bob', wear: 'tee', c: 'c1' }, Ma: { sk: 0, hair: 'bun', wear: 'kurta', c: 'c5', bindi: 1, tall: 1 }, Papa: { sk: 1, hair: 'short', wear: 'shirt', c: 'c4', tash: 1, tall: 1, glasses: 1 },
  // 18 to 40
  Neha: { sk: 0, hair: 'long', wear: 'shirt', c: 'c1' }, Aditi: { sk: 2, hair: 'bob', wear: 'tee', c: 'c3' }, Imran: { sk: 1, hair: 'short', wear: 'shirt', c: 'c2', beard: 1 }, Noor: { sk: 0, hair: 'bun', wear: 'tee', c: 'c4' }, Colleague: { sk: 1, hair: 'curly', wear: 'shirt', c: 'c5', glasses: 1 },
  Bride: { sk: 0, hair: 'bun', wear: 'sari', c: 'c1', bindi: 1 }, Baba: { sk: 1, hair: 'balding', wear: 'shirt', c: 'c4', old: 1, tash: 1 },
  // 41 to 75
  Caller: { sk: 1, hair: 'short', wear: 'shirt', c: 'c5', tash: 1 }, Harish: { sk: 2, hair: 'short', wear: 'kurta', c: 'c3', old: 1, tash: 1 }, Leela: { sk: 0, hair: 'bob', wear: 'sari', c: 'c1', old: 1, bindi: 1 }, Arjun: { sk: 1, hair: 'spiky', wear: 'tee', c: 'c3' }, Kavita: { sk: 0, hair: 'long', wear: 'kurta', c: 'c1' }, Nikhil: { sk: 1, hair: 'short', wear: 'shirt', c: 'c4', beard: 1 }, Suresh: { sk: 1, hair: 'balding', wear: 'shirt', c: 'c2', old: 1, tash: 1, glasses: 1 }, Farida: { sk: 2, hair: 'bob', wear: 'kurta', c: 'c5', old: 1 }, Amma: { sk: 0, hair: 'bun', wear: 'sari', c: 'c3', old: 1, bindi: 1, glasses: 1 }, Sanjay: { sk: 0, hair: 'short', wear: 'shirt', c: 'c4', glasses: 1, old: 1 }, Friend: { sk: 1, hair: 'bun', wear: 'sari', c: 'c2', old: 1 },
};
const MOUTH = { happy: 'M-10 14q10 11 20 0', laugh: '', sad: 'M-9 20q9 -9 18 0', worried: 'M-9 18q5 -5 9 0t9 0', calm: 'M-8 16q8 4 16 0', think: 'M-4 17h11', shock: '' };
const BROW = { sad: 'M-19 -12l10 -4M19 -12l-10 -4', worried: 'M-19 -12l10 -5M19 -12l-10 -5', think: 'M-19 -13h10M9 -17l10 2', shock: 'M-19 -17q5 -4 10 0M9 -17q5 -4 10 0', laugh: 'M-19 -15q5 -4 10 0M9 -15q5 -4 10 0' };

/** A half figure. x, y is the middle of the face. arm: '' | wave | phone | ear | hold | point */
function person(p, k, who, x, y, mood = 'calm', arm = '', o = {}) {
  const d = CAST[who], kid = k === '8-12', teen = k === '13-17', adult = k === '18-40';
  const R = kid ? 37 : teen ? 33 : adult ? 28 : 31, skin = p.skin[d.sk], hc = d.old ? p.grey : p.hair, col = p[d.c], dark = p.ink;
  const w = kid ? 42 : teen ? 48 : adult ? 50 : 52, ny = R - 4, sh = R + (adult ? 20 : 10);
  const body = `M${-w} ${sh + 130}V${sh + 26}Q${-w} ${sh} ${-w + 30} ${sh - 4}L-11 ${sh - 9}H11L${w - 30} ${sh - 4}Q${w} ${sh} ${w} ${sh + 26}V${sh + 130}z`;
  const H = {
    short: `M${-R - 1} 2Q${-R - 5} ${-R - 9} 0 ${-R - 8}Q${R + 5} ${-R - 9} ${R + 1} 2Q${R - 4} -14 ${R - 12} -17Q0 -10 ${-R + 8} -16Q${-R + 3} -10 ${-R - 1} 2z`,
    spiky: `M${-R - 1} 0L${-R - 5} -20L${-R + 3} -22L${-R + 5} ${-R - 6}L-8 ${-R - 3}L2 ${-R - 16}L10 ${-R - 3}L${R - 4} ${-R - 6}L${R - 2} -23L${R + 5} -20L${R + 1} 0Q${R - 6} -15 0 -17Q${-R + 6} -15 ${-R - 1} 0z`,
    curly: '', bob: `M${-R - 5} 20Q${-R - 13} ${-R - 11} 0 ${-R - 10}Q${R + 13} ${-R - 11} ${R + 5} 20Q${R + 1} 22 ${R - 3} 18Q${R + 1} -10 8 -20Q-10 -6 ${-R + 3} -4Q${-R + 1} 8 ${-R + 3} 18Q${-R - 1} 22 ${-R - 5} 20z`,
    long: `M${-R - 1} 4Q${-R - 9} ${-R - 10} 0 ${-R - 9}Q${R + 9} ${-R - 10} ${R + 1} 4Q${R - 3} -14 3 -22Q-8 -8 ${-R - 1} 4z`,
    balding: `M${-R - 2} 6Q${-R - 7} -14 ${-R + 5} -21Q${-R + 5} -8 ${-R - 2} 6zM${R + 2} 6Q${R + 7} -14 ${R - 5} -21Q${R - 5} -8 ${R + 2} 6z`,
  };
  H.pigtails = H.bun = H.long;
  const curls = many(9, (i) => circ(Math.cos(Math.PI + i * Math.PI / 8) * (R + 1), Math.sin(Math.PI + i * Math.PI / 8) * (R + 1) + 1, 11, hc)) + circ(-10, -R + 7, 12, hc) + circ(11, -R + 7, 12, hc);
  const back = d.hair === 'long' ? path(`M${-R - 4} -6Q${-R - 13} 40 ${-R - 8} ${sh + 38}Q0 ${sh + 54} ${R + 8} ${sh + 38}Q${R + 13} 40 ${R + 4} -6z`, hc)
    : d.hair === 'pigtails' ? `<g class="k-sway">${path(`M${-R + 2} -4Q${-R - 28} -2 ${-R - 19} 38Q${-R - 6} 32 ${-R + 4} 10z`, hc)}${path(`M${R - 2} -4Q${R + 28} -2 ${R + 19} 38Q${R + 6} 32 ${R - 4} 10z`, hc)}</g>`
      : d.hair === 'bun' ? circ(kid ? 0 : R - 8, -R - 9, 15, hc) : '';
  const front = d.hair === 'curly' ? curls : path(H[d.hair], hc);
  const wear = {
    tee: line(`M-13 ${sh - 7}q13 13 26 0`, dark, 3, ' opacity=".35"') + (teen ? path(`M-3 ${sh + 24}l-13 21h11l-5 17 20 -24h-11l7 -14z`, p.c3) : kid ? path(starD(0, sh + 48, 14), p.paper) : ''),
    hoodie: path(`M-27 ${sh - 5}Q0 ${sh + 26} 27 ${sh - 5}L19 ${sh - 13}H-19z`, dark, ' opacity=".28"') + line(`M-9 ${sh + 12}v24M9 ${sh + 12}v18`, p.paper, 3),
    shirt: path(`M-13 ${sh - 9}L-23 ${sh + 9}L-2 ${sh + 13}zM13 ${sh - 9}L23 ${sh + 9}L2 ${sh + 13}z`, p.paper) + line(`M0 ${sh + 14}V${sh + 130}`, dark, 2.5, ' opacity=".3"'),
    uniform: path(`M-13 ${sh - 9}L-25 ${sh + 8}L-1 ${sh + 13}zM13 ${sh - 9}L25 ${sh + 8}L1 ${sh + 13}z`, p.c2) + path(`M-6 ${sh + 10}h12l5 40l-11 12l-11 -12z`, p.c1),
    kurta: line(`M0 ${sh - 2}V${sh + 40}`, p.paper, 4) + line(`M-14 ${sh - 7}Q0 ${sh + 12} 14 ${sh - 7}`, p.paper, 4) + many(3, (i) => circ(0, sh + 12 + i * 13, 2.6, dark)),
    sari: path(`M-13 ${sh - 9}L-${w - 6} ${sh + 130}H${w}V${sh + 62}Q20 ${sh + 40} 4 ${sh - 8}z`, p.c2, ' opacity=".95"') + line(`M4 ${sh - 6}Q20 ${sh + 42} ${w} ${sh + 64}`, p.c3, 6),
  }[d.wear];
  const lid = `<g class="k-blink">${mood === 'laugh' ? line('M-18 -1q5 -6 10 0M8 -1q5 -6 10 0', dark, 3.4) : circ(-13, 0, kid ? 4.4 : 3.5, dark) + circ(13, 0, kid ? 4.4 : 3.5, dark)}</g>`;
  const mouth = mood === 'laugh' ? path('M-12 11H12Q10 25 0 25T-12 11z', dark) + path('M-6 21q6 -5 12 0q-6 5 -12 0z', p.c1) : mood === 'shock' ? `<ellipse cx="0" cy="17" rx="5" ry="7" fill="${dark}"/>` : line(MOUTH[mood], dark, 3.4);
  const face = lid + (BROW[mood] ? line(BROW[mood], dark, 3) : '') + mouth + (adult ? line('M0 2v6', dark, 2.4, ' opacity=".5"') : '')
    + (kid ? circ(-22, 11, 6, p.c1, ' opacity=".35"') + circ(22, 11, 6, p.c1, ' opacity=".35"') : '')
    + (d.glasses ? line('M-23 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M3 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0M-3 -1h6', dark, 2.6) : '') + (d.bindi ? circ(0, -13, 3, p.c1) : '')
    + (d.tash ? path('M0 7Q-9 5 -14 12Q-6 14 0 11Q6 14 14 12Q9 5 0 7z', hc) : '');
  const beard = d.beard ? path(`M${-R} 4Q${-R} ${R + 6} 0 ${R + 5}Q${R} ${R + 6} ${R} 4Q${R - 5} 9 12 8Q0 5 -12 8Q${-R + 5} 9 ${-R} 4z`, hc, ' opacity=".92"') : '';
  const head = `<ellipse cx="${-R}" cy="4" rx="6" ry="8" fill="${skin}"/><ellipse cx="${R}" cy="4" rx="6" ry="8" fill="${skin}"/><ellipse cx="0" cy="0" rx="${R}" ry="${R + (adult ? 5 : 2)}" fill="${skin}"/>`;
  const neck = rect(-10, ny - 4, 20, sh - ny + 8, skin, 8);
  const sleeve = (dd) => line(dd, col, 24), hand = (hx, hy) => circ(hx, hy, 11, skin), S = o.flip ? -1 : 1;
  const arms = {
    wave: `<g class="k-wave" style="transform-origin:${w - 10}px ${sh + 24}px">${sleeve(`M${w - 12} ${sh + 28}L${w + 20} ${sh + 4}`)}${line(`M${w + 22} ${sh + 2}L${w + 31} ${sh - 36}`, skin, 15)}${hand(w + 32, sh - 42)}</g>`,
    phone: sleeve(`M${w - 12} ${sh + 30}L${w - 4} ${sh + 74}L22 ${sh + 66}`) + rect(2, sh + 34, 26, 42, dark, 6) + rect(5, sh + 38, 20, 32, p.c2, 3) + hand(26, sh + 66),
    ear: sleeve(`M${w - 12} ${sh + 30}L${w + 16} ${sh + 34}L${R + 14} ${R - 2}`) + rect(R - 2, -14, 13, 36, dark, 5) + hand(R + 11, 12),
    hold: sleeve(`M${-w + 12} ${sh + 30}L${-w + 6} ${sh + 72}L-18 ${sh + 78}`) + sleeve(`M${w - 12} ${sh + 30}L${w - 6} ${sh + 72}L18 ${sh + 78}`) + (o.item ? at(0, sh + 58, o.item, o.is || 0.6) : '') + hand(-24, sh + 78) + hand(24, sh + 78),
    point: sleeve(`M${w - 12} ${sh + 28}L${w + 24} ${sh + 34}`) + line(`M${w + 28} ${sh + 34}L${w + 44} ${sh + 28}`, skin, 14),
    chin: sleeve(`M${w - 12} ${sh + 30}L${w + 2} ${sh + 74}L18 ${sh + 40}`) + line(`M18 ${sh + 36}L10 ${R + 4}`, skin, 14),
  }[arm] || '';
  const cans = d.phones ? line(`M${-R - 5} 0Q${-R - 5} ${-R - 15} 0 ${-R - 15}T${R + 5} 0`, p.c3, 6) + rect(-R - 12, -8, 14, 26, p.c3, 7) + rect(R - 2, -8, 14, 26, p.c3, 7) : '';
  const solid = back + path(body, col) + neck + head + front;
  // Teens get a sticker edge, like the ones on a phone case.
  const edge = teen ? `<g stroke="${p.paper}" stroke-width="9" stroke-linejoin="round">${solid}</g>` : '';
  const look = `${edge}<g class="k-breathe">${back}${path(body, col)}${wear}${neck}${head}${beard}${face}${front}${cans}${arms}</g>`;
  return `<g transform="translate(${x} ${y}) scale(${(o.s || 1) * (d.tall && kid ? 1.12 : 1) * S} ${(o.s || 1) * (d.tall && kid ? 1.12 : 1)})">${look}</g>`;
}
function starD(x, y, r) { return 'M' + many(10, (i) => { const q = i % 2 ? r * 0.48 : r, a = i * Math.PI / 5; return `${i ? 'L' : ''}${(x + q * Math.sin(a)).toFixed(1)} ${(y - q * Math.cos(a)).toFixed(1)}`; }) + 'z'; }

// ---------- things. Each is drawn around 0,0 at roughly 100 units ----------
const T = {
  cloud: (p, f) => path('M-46 14a20 20 0 0 1 6 -38a28 28 0 0 1 50 -8a24 24 0 0 1 34 46z', f || p.paper),
  sun: (p) => circ(0, 0, 34, p.c3) + `<g class="k-turn">${many(10, (i) => line(`M0 -44v-10`, p.c3, 7, ` transform="rotate(${i * 36})"`))}</g>`,
  moon: (p) => path('M10 -34A36 36 0 1 0 34 14A30 30 0 0 1 10 -34z', p.c3),
  bunting: (p) => line('M0 0Q170 46 340 0', p.ink, 2.5) + many(9, (i) => path(`M${14 + i * 38} ${8 + 17 * Math.sin((i + 0.5) / 9 * Math.PI)}l24 2l-11 24z`, [p.c1, p.c2, p.c3, p.c4, p.c5][i % 5])),
  lights: (p) => line('M0 0Q85 40 170 6T340 4', p.dim, 2.5) + many(10, (i) => circ(16 + i * 34, 14 + 10 * Math.sin(i * 1.26), 6, [p.c3, p.c1, p.c2][i % 3], ` class="k-twinkle" style="animation-delay:${-i * 0.37}s"`)),
  kite: (p, a, b) => path('M0 -62L46 0L0 62L-46 0z', a || p.c1) + path('M0 -62L46 0L0 0zM0 62L-46 0L0 0z', b || p.c3) + line('M0 -62V62M-46 0Q0 -24 46 0', p.ink, 3) + line('M0 62q-14 20 4 34t-4 34', p.ink, 3) + path('M-6 92l-14 -8v16zM-6 92l14 -8v16z', p.c2),
  dragon: (p) => path('M0 -66L50 0L0 66L-50 0z', p.c1) + path('M-26 -6Q-10 -34 6 -14Q26 -26 30 -2Q14 -4 12 10Q24 14 18 28Q0 34 -8 18Q-26 22 -26 -6z', p.c3) + circ(8, -8, 4, p.ink) + line('M0 66q-18 22 4 36t-6 40', p.c1, 5) + path('M-4 98l-15 -9v18zM-4 98l15 -9v18z', p.c3),
  jar: (p, n = 5) => rect(-34, -40, 68, 86, p.paper, 18, ' opacity=".55"') + many(n, (i) => circ([-16, 6, 20, -8, 12, -18, 2, 18][i], [32, 34, 30, 16, 16, 2, 0, 2][i], 11, p.c3, ` stroke="${p.wood}" stroke-width="2.5"`)) + line('M-34 -22v50a18 18 0 0 0 18 18h32a18 18 0 0 0 18 -18v-50', p.ink, 3.5) + rect(-30, -54, 60, 16, p.wood, 6),
  coin: (p) => circ(0, 0, 40, p.c3) + circ(0, 0, 31, 'none', ` stroke="${p.ink}" stroke-width="3" opacity=".35"`) + rupee(p.ink),
  coins: (p) => many(4, (i) => rect(-36, 24 - i * 14, 56, 14, i % 2 ? p.c3 : p.c5, 7)) + many(2, (i) => rect(12, 24 - i * 14, 44, 14, i % 2 ? p.c5 : p.c3, 7)),
  note: (p) => rect(-52, -28, 104, 56, p.c4, 8) + circ(0, 0, 17, p.paper) + `<g transform="scale(.6)">${rupee(p.ink)}</g>` + line('M-40 -16h12M28 16h12', p.paper, 4),
  laddoo: (p) => rect(-56, 6, 112, 40, p.c1, 8) + many(3, (i) => circ(-32 + i * 32, 0, 19, p.c3) + many(5, (j) => circ(-38 + i * 32 + (j * 7) % 15, -8 + (j * 5) % 13, 1.8, p.paper))) + rect(-56, 14, 112, 32, p.c1, 8) + line('M-40 30h80', p.c3, 4),
  top: (p) => path('M-40 -14Q0 -34 40 -14Q30 26 0 48Q-30 26 -40 -14z', p.c1) + path('M-36 2Q0 16 36 2L30 16Q0 28 -30 16z', p.c3) + line('M0 -26v-22', p.ink, 7) + `<g class="k-twinkle">${line('M-58 -20l-12 -6M58 -20l12 -6M-54 8l-14 2M54 8l14 2', p.c5, 5)}</g>`,
  tag: (p) => path('M-46 -28H20L50 0L20 28H-46z', p.c1) + circ(28, 0, 6, p.paper) + `<g transform="translate(-16 0) scale(.7)">${rupee(p.paper)}</g>`,
  bat: (p) => `<g transform="rotate(28)">${rect(-13, -20, 26, 78, p.c5, 8)}${rect(-5, -58, 10, 42, p.wood2, 5)}${line('M0 -8v56', p.wood, 2.5)}</g>` + circ(40, 32, 13, p.c1) + line('M31 26q9 6 18 12', p.paper, 2),
  tiffin: (p) => many(3, (i) => rect(-30, 20 - i * 24, 60, 22, i % 2 ? p.sky2 : p.dim, 6)) + line('M-36 40V-34Q0 -58 36 -34V40', p.ink, 4) + line('M-20 -52h40', p.ink, 6),
  scooter: (p) => path('M-62 18Q-60 -18 -28 -18H2L18 6H34L26 -46H44L58 24Q54 32 40 32H-46Q-60 32 -62 18z', p.c2) + rect(-42, -30, 44, 13, p.ink, 6) + line('M22 -50L48 -56', p.ink, 6) + circ(48, -36, 7, p.c3) + circ(-36, 36, 19, p.ink) + circ(-36, 36, 8, p.paper) + circ(48, 36, 19, p.ink) + circ(48, 36, 8, p.paper),
  sticks: (p) => `<g transform="rotate(20)">${rect(-5, -60, 10, 120, p.wood, 4)}</g><g transform="rotate(-50)">${rect(-5, -60, 10, 120, p.wood, 4)}</g>` + path('M-54 30L-10 4L-4 48z', p.c5) + path('M12 40l40 -30l8 40z', p.c1),
  gift: (p) => rect(-38, -14, 76, 56, p.c1, 6) + rect(-44, -26, 88, 20, p.c5, 6) + rect(-8, -26, 16, 68, p.c3) + line('M0 -28Q-34 -62 -26 -34Q-20 -26 0 -28Q34 -62 26 -34Q20 -26 0 -28', p.c3, 6),
  mystery: (p) => path('M-44 -20L0 -40L44 -20V28L0 50L-44 28z', p.c4) + path('M-44 -20L0 0L44 -20L0 -40z', p.c1) + line('M0 0V50', p.ink, 3, ' opacity=".4"') + `<g class="k-twinkle">${path(starD(0, -58, 12), p.c3)}</g>` + line('M-28 2q0 -10 9 -10t8 9q0 6 -8 9v6M-19 24v1', p.c3, 5),
  shoes: (p) => `<g transform="rotate(-10)">${path('M-56 26V-16Q-40 -4 -26 -18L10 8Q30 12 50 14Q60 18 58 32H-56z', p.paper)}${rect(-58, 26, 118, 13, p.c1, 6)}${path('M-20 -10L2 26H-26z', p.c2)}${line('M-14 -8l12 -8M-6 0l12 -8M2 7l12 -8', p.c3, 4)}</g>`,
  earphones: (p) => rect(-34, -10, 68, 50, p.paper, 20) + line('M-34 10h68', p.dim, 3) + `<g class="k-bob">${circ(-18, -26, 11, p.c2)}${rect(-22, -26, 8, 26, p.c2, 4)}${circ(18, -26, 11, p.c2)}${rect(14, -26, 8, 26, p.c2, 4)}</g>`,
  popcorn: (p) => many(6, (i) => circ(-26 + i * 10.5, -24 - (i % 2) * 9, 12, i % 2 ? p.paper : p.c3)) + path('M-36 -18H36L26 46H-26z', p.c1) + path('M-14 -18H-2L-4 46H-14zM12 -18H24L18 46H8z', p.paper),
  lock: (p) => line('M-20 -8V-24a20 20 0 0 1 40 0V-8', p.ink === '#0F0D24' ? p.paper : p.ink, 9) + rect(-34, -10, 68, 54, p.c3, 14) + circ(0, 12, 7, p.ink) + line('M0 14v12', p.ink, 6),
  key: (p) => circ(-26, 0, 22, p.c3) + circ(-26, 0, 9, p.wood2) + rect(-6, -7, 62, 14, p.c3, 5) + rect(34, 4, 9, 17, p.c3, 2) + rect(48, 4, 9, 13, p.c3, 2),
  alert: (p) => path('M0 -40L44 36H-44z', p.c3, ` stroke="${p.c3}" stroke-width="10" stroke-linejoin="round"`) + line('M0 -12v24', p.ink, 8) + circ(0, 27, 5, p.ink),
  shield: (p) => path('M0 -46L40 -30V2Q36 34 0 50Q-36 34 -40 2V-30z', p.c2) + line('M-17 2l13 13L20 -13', p.paper, 9),
  bubble: (p, f, dots) => path('M-52 -30H52a14 14 0 0 1 14 14v30a14 14 0 0 1 -14 14H-20l-20 18v-18h-12a14 14 0 0 1 -14 -14v-30a14 14 0 0 1 14 -14z', f || p.paper) + (dots ? many(3, (i) => circ(-22 + i * 22, 0, 6, p.ink, ` class="k-type" style="animation-delay:${i * 0.18}s"`)) : line('M-44 -8H44M-44 10H18', p.ink, 6, ' opacity=".55"')),
  pin: (p) => rect(-50, -40, 100, 84, p.paper, 8) + line('M-32 -12h64M-32 6h64M-32 24h38', p.dim, 6) + circ(0, -40, 11, p.c1),
  phone: (p, inside = '') => rect(-62, -112, 124, 224, p.ink === '#0F0D24' ? '#05040F' : p.ink, 22) + rect(-54, -102, 108, 204, p.sky === '#1B1840' ? p.wall2 : p.paper, 14) + rect(-16, -97, 32, 6, p.ink, 3) + inside,
  tablet: (p, inside = '') => rect(-118, -84, 236, 168, p.ink, 20) + rect(-106, -73, 212, 146, p.sky2, 10) + inside,
  laptop: (p, inside = '') => rect(-86, -66, 172, 112, p.ink, 10) + rect(-77, -57, 154, 94, p.sky2, 4) + inside + path('M-108 46H108L98 62H-98z', p.dim),
  card: (p) => rect(-56, -35, 112, 70, p.c4, 10) + rect(-56, -20, 112, 13, p.ink) + rect(-42, 6, 26, 14, p.c3, 3) + line('M10 18h30', p.paper, 5),
  letter: (p) => rect(-50, -32, 100, 64, p.paper, 5, ` stroke="${p.dim}" stroke-width="2.5"`) + line('M-48 -28L0 8L48 -28', p.dim, 3) + rect(26, 6, 16, 18, p.c1, 2),
  bill: (p) => path('M-38 -52H38V52l-12 -8l-13 8l-13 -8l-13 8l-13 -8l-12 8z', p.paper) + path('M4 -40l-16 24h12l-6 20l20 -26h-12z', p.c3) + line('M-24 16h48M-24 30h30', p.dim, 5),
  page: (p) => rect(-46, -58, 92, 116, p.paper, 5) + line('M-30 -38h60M-30 -20h60M-30 -2h42', p.dim, 5) + line('M-28 36c8 -22 14 -20 12 -4c6 -12 12 -14 12 -2c4 -6 10 -6 16 -2', p.c2, 4),
  pen: (p) => `<g transform="rotate(38)">${rect(-6, -46, 12, 76, p.c1, 4)}${path('M-6 30h12l-6 16z', p.ink)}</g>`,
  lamp: (p) => path('M-26 -8L-12 -46H16L30 -8z', p.c3) + path('M-26 -8H30L60 54H-56z', p.glow, ' opacity=".6" class="k-glow"') + line('M2 -8V48', p.ink, 6) + rect(-22, 46, 48, 9, p.ink, 4),
  chart: (p) => rect(-56, -42, 112, 84, p.paper, 8) + many(4, (i) => rect(-40 + i * 22, [4, -8, 10, -22][i], 14, [26, 38, 20, 52][i], [p.c2, p.c4, p.c5, p.c1][i], 3)),
  suitcase: (p) => line('M-14 -34v-16h28v16', p.ink, 6) + rect(-46, -34, 92, 76, p.c1, 12) + line('M-24 -34V42M24 -34V42', p.ink, 4, ' opacity=".35"') + circ(4, 8, 13, p.c3),
  cups: (p) => many(2, (i) => at(i * 46 - 24, 0, path('M-15 -20H15L11 24H-11z', i ? p.c5 : p.c3) + line('M-15 -6H15', p.paper, 3)) + at(i * 46 - 24, -30, line('M0 0q-7 -9 0 -17t0 -17', p.dim, 4, ' class="k-steam"'))),
  tumbler: (p) => rect(-26, 12, 52, 14, p.dim, 6) + path('M-18 -26H18L14 18H-14z', p.grey) + path('M-18 -26H18L17.300 -16H-17.300z', p.c1) + at(0, -36, line('M0 0q-7 -9 0 -17t0 -17', p.dim, 4, ' class="k-steam"')),
  pan: (p) => path('M-40 -14H40L34 26H-34z', p.dim) + line('M40 -6L76 -16', p.ink, 8) + `<g class="k-bob">${line('M-22 -20q10 -8 22 0t22 0', p.c3, 6)}</g>` + at(-10, -34, line('M0 0q-8 -10 0 -20t0 -20', p.dim, 5, ' class="k-steam"')) + at(14, -30, line('M0 0q-8 -10 0 -20t0 -20', p.dim, 5, ' class="k-steam" style="animation-delay:-1.4s"')),
  rotary: (p, ringing) => `<g class="${ringing ? 'k-ring' : ''}">${path('M-58 46Q-56 -6 -28 -14H28Q56 -6 58 46z', p.c1)}${path('M-66 -22Q-66 -46 0 -46T66 -22Q66 -8 50 -8Q38 -8 38 -24H-38Q-38 -8 -50 -8Q-66 -8 -66 -22z', p.ink)}${circ(0, 18, 24, p.paper)}${many(9, (i) => circ(16 * Math.sin(i * 0.62 + 0.5), 18 - 16 * Math.cos(i * 0.62 + 0.5), 3.6, p.ink))}${circ(0, 18, 6, p.c3)}</g>` + (ringing ? `<g class="k-twinkle">${line('M-84 -44q-12 18 0 36M84 -44q12 18 0 36M-100 -54q-18 28 0 56M100 -54q18 28 0 56', p.c1, 5)}</g>` : ''),
  radio: (p) => rect(-52, -30, 104, 62, p.wood, 10) + circ(-22, 2, 20, p.wood2) + many(3, (i) => line(`M-34 ${-6 + i * 8}h24`, p.c3, 2.5)) + rect(8, -18, 34, 14, p.glow, 3) + circ(16, 14, 6, p.c3) + circ(34, 14, 6, p.c3) + line('M34 -30L58 -66', p.ink, 3.5),
  house: (p) => path('M-54 -4L0 -48L54 -4z', p.c1) + rect(-42, -6, 84, 54, p.paper) + rect(-9, 14, 20, 34, p.wood) + rect(-32, 6, 16, 16, p.c4) + rect(18, 6, 16, 16, p.c4),
  frame: (p, inside = '') => rect(-34, -42, 68, 84, p.wood, 4) + rect(-26, -34, 52, 68, p.glow) + inside,
  suit: (p) => T.suitcase(p),
  calendar: (p, n) => rect(-36, -40, 72, 82, p.paper, 7) + rect(-36, -40, 72, 20, p.c1, 7) + many(12, (i) => rect(-27 + (i % 4) * 15, -12 + Math.floor(i / 4) * 16, 9, 9, i === n ? p.c2 : p.wall2, 2)),
  clock: (p) => circ(0, 0, 34, p.paper) + circ(0, 0, 34, 'none', ` stroke="${p.ink}" stroke-width="5"`) + line('M0 0V-20', p.ink, 5) + line('M0 0L14 8', p.ink, 5),
  heart: (p) => path('M0 34C-50 0 -34 -38 -8 -30Q-2 -27 0 -20Q2 -27 8 -30C34 -38 50 0 0 34z', p.c1),
  cat: (p) => path('M-46 -6L-40 -50L-14 -32H14L40 -50L46 -6Q46 40 0 40T-46 -6z', p.c4) + circ(-17, -4, 6, p.c3) + circ(17, -4, 6, p.c3) + line('M-8 14q4 6 8 0q4 6 8 0', p.ink, 3.5) + line('M54 -58l26 -22M64 -46l28 -14M46 -66l16 -24', p.c3, 6),
  mask: (p) => path('M-46 -26Q0 -44 46 -26Q50 30 0 48Q-50 30 -46 -26z', p.paper) + path('M-32 -8Q-20 -18 -8 -6Q-20 4 -32 -8zM32 -8Q20 -18 8 -6Q20 4 32 -8z', p.ink) + line('M-16 24q16 12 32 0', p.ink, 4),
  car: (p) => path('M-78 22V2Q-76 -8 -52 -10Q-38 -40 -8 -40H18Q42 -40 50 -10Q76 -8 78 6V22z', p.c3) + path('M-40 -10Q-30 -30 -8 -30V-10zM2 -30H16Q32 -30 38 -10H2z', p.sky) + circ(-44, 24, 15, p.ink) + circ(-44, 24, 6, p.paper) + circ(46, 24, 15, p.ink) + circ(46, 24, 6, p.paper),
  auto: (p) => path('M-58 26V-30Q-54 -46 -36 -46H28Q44 -46 52 -14L62 6V26z', p.c3) + path('M-58 -22V-30Q-54 -46 -36 -46H28Q42 -46 48 -28V-22z', p.leaf2) + rect(-34, -20, 40, 26, p.sky, 4) + path('M16 -20H42L52 4H16z', p.sky) + circ(-34, 28, 14, p.ink) + circ(44, 28, 14, p.ink) + circ(-34, 28, 5, p.paper) + circ(44, 28, 5, p.paper),
  bars: (p) => many(3, (i) => rect(-30 + i * 22, 20 - i * 18, 16, 20 + i * 18, p.c4, 4)),
};
function rupee(c) { return line('M-13 -19H15M-13 -8H15M-11 -19h7c17 0 17 23 0 23h-7l19 19', c, 5); }

// What a phone or tablet is showing.
const V = {
  chat: (p) => [0, 1, 0].map((r, i) => at(r ? 14 : -10, -62 + i * 44, T.bubble(p, r ? p.c2 : p.sky === '#1B1840' ? p.dim : p.wall2, i === 2), 0.56, 0, i === 2 ? 'k-pop' : '')).join('') + rect(-44, 72, 88, 20, p.wall, 10),
  login: (p) => at(0, -58, T.lock(p), 0.5) + rect(-40, -20, 80, 20, p.wall, 6) + rect(-40, 8, 80, 20, p.wall, 6) + many(5, (i) => circ(-28 + i * 13, 18, 3.5, p.dim)) + rect(-40, 44, 80, 24, p.c1, 12),
  alert: (p) => `<g class="k-pop">${at(0, -28, T.alert(p), 0.72)}</g>` + line('M-32 34h64M-22 52h44', p.dim, 7) + rect(-36, 70, 72, 18, p.c1, 9),
  otp: (p) => `<g class="k-pop">${rect(-48, -72, 96, 62, p.c3, 12)}${many(6, (i) => rect(-39 + i * 13.400, -50, 10, 20, p.paper, 3))}</g>` + many(4, (i) => line(`M-36 ${18 + i * 18}h${[70, 52, 62, 34][i]}`, p.wall2, 7)),
  pay: (p) => circ(0, -38, 30, p.c3) + at(0, -38, rupee(p.ink), 0.9) + line('M-30 14h60M-18 32h36', p.dim, 7) + rect(-38, 56, 76, 26, p.c2, 13),
  subs: (p) => many(3, (i) => rect(-44, -64 + i * 46, 88, 38, p.wall, 9) + circ(-28, -45 + i * 46, 10, [p.c1, p.c2, p.c3][i]) + line(`M-10 ${-45 + i * 46}h42`, p.dim, 6)),
  photo: (p) => rect(-46, -70, 92, 112, p.sky2, 8) + circ(-14, -14, 14, p.skin[0]) + circ(16, -10, 14, p.skin[1]) + path('M-40 42q4 -36 26 -36t26 36zM-6 42q4 -34 22 -34t24 34z', p.c1) + `<g class="k-twinkle">${at(26, 64, T.heart(p), 0.4)}</g>`,
  bank: (p) => at(0, -36, T.shield(p), 0.8) + line('M-32 28h64M-22 46h44', p.dim, 7),
  call: (p) => circ(0, -36, 28, p.dim) + path('M-22 -14q4 -16 22 -16t22 16q-22 18 -44 0z', p.paper) + circ(0, -46, 11, p.paper) + `<g class="k-ring">${circ(-26, 56, 17, p.c1)}${circ(26, 56, 17, p.leaf)}</g>`,
  box: (p) => `<g class="k-bob">${at(0, -20, T.mystery(p), 0.9)}</g>` + rect(-34, 58, 68, 22, p.c3, 11),
  flat: (p) => at(0, -26, T.house(p), 0.85) + line('M-34 38h68M-34 56h40', p.dim, 7),
};

// ---------- places: back wall, things in front ----------
const PLACES = {
  // 8 to 12
  game: (p) => [rect(0, 0, 340, 400, p.sky2) + at(270, 90, T.sun(p), 0.9) + at(80, 90, T.cloud(p), 1, 0, 'k-drift') + many(6, (i) => rect(i * 62 - 16, 230 - (i * 37) % 60, 62, 190, [p.c4, p.leaf2][i % 2]) + rect(i * 62 - 16, 230 - (i * 37) % 60, 62, 16, p.c3)) + rect(0, 336, 340, 64, p.c2), path('M0 330Q42 316 85 330T170 330T255 330T340 330V400H0z', p.c2) + `<g class="k-drift">${line('M30 356h40M130 372h60M250 354h46', p.sky2, 6)}</g>`],
  den: (p) => [rect(0, 0, 340, 400, p.wall) + many(6, (i) => circ(30 + i * 60, 40 + (i % 2) * 40, 7, p.wall2)) + rect(28, 80, 96, 104, p.wood, 8) + rect(36, 88, 80, 88, p.sky2) + at(76, 140, T.cloud(p), 0.5, 0, 'k-drift') + line('M76 88v88M36 132h80', p.wood, 5), path('M0 322H340V400H0z', p.floor)],
  bazaar: (p) => [rect(0, 0, 340, 400, p.sky) + at(66, 76, T.sun(p), 0.75) + rect(24, 128, 292, 230, p.c5) + rect(44, 176, 252, 116, p.wood2) + many(3, (r) => many(7, (i) => circ(64 + i * 35, 200 + r * 34, 13, [p.c3, p.c1, p.paper][(i + r) % 3])) + rect(44, 213 + r * 34, 252, 6, p.wood)) + many(8, (i) => path(`M${14 + i * 39} 118h39v34a19.500 19.500 0 0 1 -39 0z`, i % 2 ? p.paper : p.c1)) + rect(10, 106, 320, 16, p.wood, 6), path('M0 338H340V400H0z', p.floor)],
  terrace: (p) => [rect(0, 0, 340, 400, p.sky) + at(280, 76, T.sun(p), 0.85) + at(70, 74, T.cloud(p), 0.9, 0, 'k-drift') + at(230, 156, T.cloud(p), 0.6, 0, 'k-drift') + many(5, (i) => rect(i * 74 - 14, 262 - (i * 43) % 58, 66, 160, [p.c5, p.wall, p.c3, p.sky2, p.wall2][i]) + many(4, (j) => rect(i * 74 - 2 + (j % 2) * 24, 282 - (i * 43) % 58 + Math.floor(j / 2) * 26, 13, 15, p.c2, 2))) + rect(92, 192, 38, 34, p.ink, 6) + at(150, 110, T.kite(p, p.c5, p.c2), 0.34, 16, 'k-fly') + at(40, 154, T.kite(p, p.c4, p.c3), 0.28, -18, 'k-fly k-late'), rect(0, 330, 340, 70, p.c1) + many(9, (i) => rect(6 + i * 38, 342, 26, 46, p.wood2, 13, ' opacity=".35"')) + rect(0, 322, 340, 14, p.wall2, 4)],
  classroom: (p) => [rect(0, 0, 340, 400, p.wall) + rect(36, 66, 268, 136, p.wood, 8) + rect(46, 76, 248, 116, p.leaf2, 4) + line('M66 104h70M66 126h46M200 162q18 -44 40 0t40 -18', p.paper, 5, ' opacity=".8"') + at(3, 14, T.bunting(p), 0.98), rect(0, 326, 340, 74, p.wood) + rect(0, 318, 340, 14, p.c3, 4)],
  lunch: (p) => [rect(0, 0, 340, 400, p.sky) + rect(0, 210, 340, 190, p.wall) + rect(228, 76, 84, 240, p.c2, 6) + rect(240, 90, 60, 80, p.sky2, 4) + circ(242, 200, 6, p.c3) + rect(26, 76, 150, 92, p.paper, 8) + many(6, (i) => circ(50 + (i % 3) * 50, 102 + Math.floor(i / 3) * 40, 13, [p.c1, p.c3, p.c4, p.c5, p.c2, p.c1][i])), rect(0, 322, 340, 78, p.wood) + rect(0, 314, 340, 14, p.c3, 4)],
  ground: (p) => [rect(0, 0, 340, 400, p.sky) + at(74, 76, T.sun(p), 0.8) + at(220, 70, T.cloud(p), 0.8, 0, 'k-drift') + path('M0 268Q170 226 340 268V400H0z', p.c4) + rect(256, 158, 24, 130, p.wood2, 6) + `<g class="k-sway">${circ(268, 134, 52, p.leaf2)}${circ(230, 158, 34, p.leaf2)}${circ(306, 158, 36, p.leaf2)}${many(6, (i) => circ(236 + i * 14, 116 + (i * 23) % 50, 5, p.c4))}</g>` + many(3, (i) => rect(50 + i * 13, 214, 6, 62, p.wood, 2)), path('M0 336Q170 322 340 336V400H0z', p.leaf2)],
  // 13 to 17
  bedroom: (p) => [rect(0, 0, 340, 400, p.wall) + rect(196, 70, 118, 120, p.ink, 8) + rect(204, 78, 102, 104, p.sky2, 4) + at(272, 112, T.moon(p), 0.5) + many(5, (i) => circ(216 + (i * 29) % 80, 92 + (i * 37) % 70, 2, p.paper, ` class="k-twinkle" style="animation-delay:${-i * 0.5}s"`)) + `<g transform="rotate(-5 74 126)">${rect(34, 76, 80, 100, p.c1, 6)}${path(starD(74, 126, 28), p.c3)}</g>` + `<g transform="rotate(6 146 116)">${rect(124, 86, 48, 60, p.c2, 4)}${circ(148, 116, 14, p.ink)}</g>` + line('M0 44H340', p.c1, 5, ' class="k-glow"') + line('M0 44H340', p.c1, 16, ' opacity=".25"'), rect(0, 328, 340, 72, p.wood2) + rect(0, 322, 340, 12, p.c4, 4)],
  server: (p) => [rect(0, 0, 340, 400, p.sky) + many(7, (i) => line(`M${-20 + i * 64} 400L${120 + i * 17} 236`, p.c4, 2.5, ' opacity=".6"')) + many(5, (i) => line(`M0 ${240 + i * i * 9}H340`, p.c4, 2.5, ' opacity=".6"')) + circ(170, 150, 74, p.c1) + many(4, (i) => rect(90, 160 + i * 17, 160, 5 + i * 2, p.sky)) + path('M0 238L58 170L98 214L140 238zM340 238L290 160L244 238z', p.sky2) + many(12, (i) => circ((i * 71) % 340, (i * 47) % 140 + 14, 2, p.paper, ` class="k-twinkle" style="animation-delay:${-i * 0.3}s"`)), rect(0, 330, 340, 70, p.wood2) + rect(0, 324, 340, 9, p.c2, 4) + many(11, (i) => rect(14 + i * 29, 346, 22, 16, p.wood, 4))],
  shop: (p) => [rect(0, 0, 340, 400, p.sky) + rect(20, 96, 300, 246, p.wall2, 10) + rect(36, 132, 268, 176, p.sky2, 6) + line('M36 118H304', p.c2, 5, ' class="k-glow"') + line('M36 118H304', p.c2, 16, ' opacity=".25"') + rect(96, 256, 148, 52, p.c4, 6) + path('M130 132L96 256H244L210 132z', p.c3, ' opacity=".18"'), rect(0, 338, 340, 62, p.floor)],
  corridor: (p) => [rect(0, 0, 340, 400, p.wall) + many(6, (i) => rect(10 + i * 56, 96, 48, 226, i % 2 ? p.wood : p.wood2, 4) + line(`M${22 + i * 56} 118h24M${22 + i * 56} 128h24`, p.ink, 3, ' opacity=".5"') + circ(48 + i * 56, 210, 3.5, p.c3)) + path(starD(92, 170, 13), p.c3) + rect(0, 60, 340, 10, p.c4), rect(0, 322, 340, 78, p.floor) + line('M0 322H340', p.c2, 4)],
  party: (p) => [rect(0, 0, 340, 400, p.wall) + many(4, (i) => circ([50, 130, 230, 300][i], [150, 96, 116, 180][i], [20, 26, 22, 18][i], [p.c1, p.c4, p.c2, p.c5][i], ' class="k-bob" opacity=".9"') + line(`M${[50, 130, 230, 300][i]} ${[170, 122, 138, 198][i]}q8 40 -4 90`, p.dim, 2)) + at(0, 40, T.lights(p)), rect(0, 328, 340, 72, p.wood2) + rect(0, 322, 340, 12, p.c1, 4)],
  // 18 to 40
  office: (p) => [rect(0, 0, 340, 400, p.wall) + rect(24, 64, 132, 142, p.sky2) + many(5, (i) => rect(28 + i * 25, 130 - (i * 31) % 40, 21, 76 + (i * 31) % 40, i % 2 ? p.floor : p.wood, 0, ' opacity=".7"')) + line('M90 64v142M24 206h132', p.paper, 5) + rect(200, 96, 116, 8, p.wood2) + many(5, (i) => rect(210 + i * 17, 62 + (i % 3) * 4, 12, 34 - (i % 3) * 4, [p.ink, p.c5, p.c2, p.dim, p.c1][i], 1)) + line('M286 96v24', p.leaf2, 3) + `<g class="k-sway" style="transform-origin:286px 96px">${path('M286 118q-24 0 -24 24q24 0 24 -24q24 0 24 24q-24 0 -24 -24z', p.leaf)}</g>`, rect(0, 330, 340, 70, p.wood) + rect(0, 324, 340, 8, p.wood2)],
  home: (p) => [rect(0, 0, 340, 400, p.wall) + rect(208, 62, 104, 136, p.paper) + rect(216, 70, 88, 120, p.sky2) + circ(284, 100, 15, p.c3) + path('M216 190v-34q22 -18 44 0t44 0v34z', p.leaf, ' opacity=".55"') + line('M46 0V88', p.ink, 2.5) + path('M22 118Q24 86 46 86T70 118z', p.c1) + path('M22 118H70L112 324H-20z', p.glow, ' opacity=".55"') + rect(112, 88, 58, 74, p.ink, 2) + rect(118, 94, 46, 62, p.c5), rect(0, 330, 340, 70, p.wood) + rect(0, 324, 340, 8, p.wood2)],
  dinner: (p) => [rect(0, 0, 340, 400, p.wall2) + many(3, (i) => line(`M${64 + i * 106} 0V${66 + (i % 2) * 14}`, p.ink, 2.5) + path(`M${38 + i * 106} ${92 + (i % 2) * 14}q26 -52 52 0z`, p.ink) + circ(64 + i * 106, 94 + (i % 2) * 14, 8, p.c3) + path(`M${38 + i * 106} ${92 + (i % 2) * 14}h52l34 150h-120z`, p.glow, ' opacity=".4" class="k-glow"')), rect(0, 322, 340, 78, p.wood2) + rect(0, 316, 340, 10, p.wood) + many(3, (i) => `<ellipse cx="${62 + i * 108}" cy="336" rx="32" ry="8" fill="${p.paper}"/><ellipse cx="${62 + i * 108}" cy="334" rx="17" ry="4" fill="${[p.c3, p.c1, p.c4][i]}"/>`)],
  walk: (p) => [rect(0, 0, 340, 400, p.sky) + circ(262, 92, 26, p.paper) + many(6, (i) => rect(i * 62 - 10, 150 - (i * 47) % 70, 52, 200 + (i * 47) % 70, i % 2 ? p.floor : p.sky2) + many(6, (j) => rect(i * 62 + (j % 2) * 20, 168 - (i * 47) % 70 + Math.floor(j / 2) * 30, 11, 15, (i + j) % 3 ? p.wall : p.c3, 1))) + line('M50 330V150q0 -22 24 -22', p.ink, 6) + circ(80, 132, 11, p.c3, ' class="k-glow"'), rect(0, 326, 340, 74, p.wood2) + line('M10 366h46M96 366h46M182 366h46M268 366h46', p.paper, 5, ' opacity=".6"')],
  beach: (p) => [rect(0, 0, 340, 400, p.sky) + circ(170, 150, 50, p.c1) + rect(0, 190, 340, 120, p.c2) + `<g class="k-drift">${line('M20 216h60M130 232h80M250 214h60M60 254h50M210 262h70', p.paper, 5, ' opacity=".7"')}</g>` + path('M0 288Q80 268 170 286T340 280V400H0z', p.c5) + line('M286 330Q296 220 264 128', p.wood2, 13) + `<g class="k-sway" style="transform-origin:264px 128px">${many(5, (i) => path('M264 128Q296 92 336 112Q300 112 264 128z', i % 2 ? p.leaf : p.leaf2, ` transform="rotate(${i * 58 - 170} 264 128)"`))}</g>`, path('M0 336Q170 316 340 338V400H0z', p.floor)],
  // 41 to 75
  kitchen: (p) => [rect(0, 0, 340, 400, p.wall) + many(8, (r) => many(9, (i) => (i + r) % 2 ? '' : rect(i * 40 - 10, 210 + r * 15, 40, 15, p.wall2))) + rect(18, 84, 150, 9, p.wood) + many(4, (i) => rect(26 + i * 35, 50, 26, 34, [p.c3, p.c2, p.c1, p.c4][i], 6) + rect(28 + i * 35, 44, 22, 9, p.grey, 3)) + rect(204, 58, 110, 112, p.wood, 4) + rect(212, 66, 94, 96, p.sky) + path('M212 162v-26q24 -20 47 -4t47 -8v38z', p.leaf) + line('M259 66v96', p.wood, 5) + block(p, 190), rect(0, 322, 340, 78, p.c2) + rect(0, 312, 340, 14, p.paper, 3)],
  parlour: (p) => [rect(0, 0, 340, 400, p.wall) + block(p, 216) + at(62, 118, T.frame(p, circ(0, -8, 13, p.skin[0]) + path('M-20 34q2 -26 20 -26t20 26z', p.c2)), 0.9) + at(134, 104, T.frame(p, circ(-9, -4, 9, p.skin[1]) + circ(10, -4, 9, p.skin[2]) + path('M-24 34q2 -24 15 -24t14 24zM-4 34q2 -24 14 -24t14 24z', p.c1)), 0.72) + rect(214, 60, 96, 138, p.wood, 4) + rect(222, 68, 80, 122, p.sky) + `<g class="k-sway" style="transform-origin:262px 60px">${path('M212 60H250Q246 130 226 200H206z', p.c5)}${path('M312 60H274Q278 130 298 200H318z', p.c5)}</g>`, rect(0, 330, 340, 70, p.floor) + rect(0, 322, 340, 12, p.wood, 3)],
  balcony: (p) => [rect(0, 0, 340, 400, p.sky) + circ(86, 96, 28, p.c3, ' opacity=".85"') + many(5, (i) => rect(i * 76 - 20, 216 - (i * 41) % 54, 62, 200, i % 2 ? p.sky2 : p.wall2) + many(4, (j) => rect(i * 76 - 8 + (j % 2) * 22, 236 - (i * 41) % 54 + Math.floor(j / 2) * 24, 11, 13, p.dim, 1, ' opacity=".5"'))) + `<g class="k-sway">${path('M296 0q-30 40 -8 92M320 0q-14 60 6 118M270 0q-26 26 -20 56', 'none', ` stroke="${p.leaf}" stroke-width="5"`)}${many(9, (i) => circ(254 + (i * 29) % 80, 30 + (i * 23) % 88, 8, i % 3 ? p.leaf : p.c1))}</g>`, many(12, (i) => rect(8 + i * 29, 290, 7, 110, p.wood2)) + rect(0, 280, 340, 12, p.wood2, 4) + many(3, (i) => path(`M${26 + i * 112} 330h54l-8 50h-38z`, p.c1) + `<g class="k-sway" style="transform-origin:${53 + i * 112}px 330px">${path(`M${53 + i * 112} 330q-30 -18 -26 -46q20 10 26 40q4 -34 26 -44q6 30 -26 50z`, p.leaf2)}</g>`)],
};
/** A strip of block print, as on a bedsheet or a sari edge. */
function block(p, y) { return rect(0, y, 340, 26, p.c1, 0, ' opacity=".9"') + many(12, (i) => at(15 + i * 29, y + 13, path('M0 -9Q9 0 0 9Q-9 0 0 -9zM-9 0Q0 -5 9 0Q0 5 -9 0z', p.glow) + circ(14.500, 0, 2.6, p.c3))); }

// ---------- the pictures ----------
// place, then what stands in it: [person, x, y, mood, arm, options] or {thing, x, y, s, r, move, view, front}
const P = (...a) => a, O = (t, x, y, s = 1, r = 0, move = '', more = {}) => ({ t, x, y, s, r, move, ...more });
const PH = (view, x = 170, y = 196, s = 1.05, r = -5) => O('phone', x, y, s, r, '', { view });
const SCENES = {
  '8-12-cyber-security-secret-level': {
    cover: ['game', O('cat', 170, 180, 1.35, 0, 'k-bob')],
    1: ['game', O('cat', 104, 214, 1, 0, 'k-bob'), O('bubble', 224, 130, 1.15, 0, 'k-pop', { dots: 1 })],
    '2a': ['den', O('tablet', 186, 214, 1.1, -3, '', { view: 'login' }), O('key', 76, 268, 0.7, -16, 'k-bob')],
    '2b': ['game', O('cat', 94, 208, 0.9, 0, 'k-bob'), PH('photo', 234, 200, 0.92, 6)],
    3: ['game', O('cat', 112, 220, 1.05, 0, 'k-bob'), O('bubble', 232, 132, 1.05, 0, 'k-pop'), O('lock', 264, 250, 0.8, 10)],
    '4a': ['den', PH('chat', 196, 196, 1.05, 5), O('gift', 78, 270, 0.9, -6, 'k-bob')],
    '4b': ['den', P('Mummy', 118, 184, 'happy'), P('Anaya', 236, 214, 'happy', 'wave')],
    'ending-1': ['den', P('Mummy', 120, 186, 'happy'), O('shield', 240, 206, 1.15, 0, 'k-bob')],
    'ending-2': ['den', P('Anaya', 116, 206, 'worried', 'phone'), P('Mummy', 236, 180, 'calm')],
    'ending-3': ['game', P('Anaya', 128, 206, 'laugh', 'wave'), O('star', 256, 136, 1.7, 0, 'k-twinkle')],
    'ending-4': ['ground', O('kite', 150, 150, 0.7, 14, 'k-fly'), P('Anaya', 226, 246, 'happy', 'ear', { s: 0.9 })],
  },
  '8-12-finances-dragon-kite': {
    cover: ['terrace', O('dragon', 172, 176, 1.35, 12, 'k-fly')],
    1: ['bazaar', P('Shopkeeper', 112, 200, 'happy'), O('laddoo', 236, 288, 1.05, 0, '', { front: 1 })],
    '2a': ['classroom', P('Meher', 92, 224, 'happy'), P('Kabir', 252, 224, 'laugh'), O('top', 172, 270, 0.95, 0, 'k-spin', { front: 1 })],
    '2b': ['den', O('tablet', 184, 200, 1.12, -3, '', { view: 'ad' }), O('jar', 74, 282, 0.85, 0, '', { front: 1, n: 5 })],
    3: ['den', P('Tara', 224, 182, 'think', 'chin'), O('jar', 104, 266, 1.2, 0, '', { front: 1, n: 4 })],
    '4a': ['terrace', P('Dev', 122, 206, 'happy', 'point'), O('dragon', 252, 140, 0.8, 14, 'k-fly')],
    '4b': ['terrace', O('scooter', 98, 274, 0.95, 0, '', { front: 1 }), P('Tara', 238, 176, 'happy'), O('sticks', 248, 296, 0.85, 0, '', { front: 1 })],
    'ending-1': ['terrace', P('Dev', 118, 214, 'laugh', 'wave'), O('dragon', 242, 130, 1, 10, 'k-fly')],
    'ending-2': ['terrace', O('dragon', 170, 160, 1.3, 10, 'k-fly')],
    'ending-3': ['terrace', P('Dev', 104, 218, 'happy'), O('jar', 238, 262, 1.15, 0, '', { front: 1, n: 8 }), O('kite', 226, 126, 0.6, 14, 'k-fly')],
    'ending-4': ['terrace', P('Tara', 112, 196, 'laugh', 'wave'), O('kite', 246, 150, 0.95, 22, 'k-wobble')],
  },
  '8-12-relations-new-kid': {
    cover: ['classroom', P('Ishaan', 170, 190, 'calm', 'wave', { s: 1.2 })],
    1: ['classroom', P('Kabir', 96, 212, 'laugh', 'point'), P('Ishaan', 256, 226, 'sad')],
    '2a': ['lunch', P('Ishaan', 196, 212, 'sad'), O('tiffin', 90, 278, 0.95, 0, '', { front: 1 })],
    '2b': ['lunch', P('Ishaan', 110, 206, 'worried', 'hold', { item: 'tiffin' }), P('Meher', 252, 220, 'calm')],
    3: ['classroom', P('Kabir', 110, 206, 'happy', 'point'), O('bubble', 246, 128, 1, 0, 'k-pop', { dots: 1 }), P('Meher', 266, 246, 'shock', '', { s: 0.9 })],
    '4a': ['classroom', P('Ishaan', 170, 196, 'sad', '', { s: 1.2 })],
    '4b': ['ground', P('Ishaan', 108, 214, 'worried'), P('Kabir', 246, 208, 'happy'), O('bat', 176, 296, 1, 0, '', { front: 1 })],
    'ending-1': ['lunch', P('Ishaan', 116, 210, 'happy'), P('Meher', 250, 214, 'laugh', 'wave')],
    'ending-2': ['classroom', P('Ishaan', 90, 224, 'calm', '', { s: 0.92 }), P('Kabir', 256, 224, 'think', '', { s: 0.92 })],
    'ending-3': ['ground', P('Ishaan', 104, 212, 'laugh', 'wave'), P('Kabir', 236, 236, 'laugh', '', { s: 0.9 })],
    'ending-4': ['ground', P('Ishaan', 128, 206, 'laugh', 'ear'), O('bubble', 246, 116, 0.9, 0, 'k-pop'), O('bat', 262, 290, 0.9, 0, '', { front: 1 })],
  },
  '13-17-cyber-security-one-small-password': {
    cover: ['server', O('lock', 170, 178, 1.9, -8, 'k-bob')],
    1: ['bedroom', P('Vivaan', 112, 206, 'happy', 'phone'), O('bubble', 248, 128, 1, 0, 'k-pop', { dots: 1 }), O('key', 256, 256, 0.95, -18, 'k-bob')],
    '2a': ['bedroom', PH('alert', 170, 200, 1.14, -6)],
    '2b': ['server', P('Zoya', 98, 214, 'think'), O('mask', 246, 172, 1.05, 6, 'k-bob'), O('bubble', 246, 272, 0.8, 0, 'k-pop', { dots: 1 })],
    3: ['bedroom', PH('login', 182, 200, 1.12, 6), O('clock', 74, 254, 0.95, 0, 'k-ring')],
    '4a': ['bedroom', P('Rohan', 120, 206, 'worried', 'phone'), O('alert', 252, 160, 0.95, 6, 'k-pop'), O('bubble', 248, 262, 0.8)],
    '4b': ['server', P('Zoya', 112, 206, 'calm', 'point'), O('pin', 250, 176, 1.05, 5, 'k-bob')],
    'ending-1': ['bedroom', P('Papa', 112, 198, 'happy'), O('shield', 248, 204, 1.2, 0, 'k-bob')],
    'ending-2': ['corridor', P('Rohan', 100, 214, 'sad'), P('Vivaan', 246, 214, 'worried')],
    'ending-3': ['server', O('pin', 170, 170, 1.5, -4, 'k-bob'), O('heart', 254, 264, 0.8, 12, 'k-twinkle')],
    'ending-4': ['bedroom', P('Vivaan', 118, 206, 'worried', 'phone'), O('shield', 252, 196, 1, 0, 'k-bob')],
  },
  '13-17-finances-diwali-money': {
    cover: ['shop', O('shoes', 170, 206, 1.35, 0, 'k-bob')],
    1: ['shop', O('shoes', 170, 212, 1.25, 0, 'k-bob'), O('tag', 246, 146, 0.8, 12, 'k-sway')],
    '2a': ['corridor', P('Rohan', 116, 204, 'happy', 'wave'), O('popcorn', 252, 252, 1.15, -6)],
    '2b': ['bedroom', PH('box', 170, 200, 1.14, 5)],
    3: ['corridor', P('Rohan', 124, 204, 'laugh', 'point'), O('note', 250, 270, 0.85, -12, 'k-bob')],
    '4a': ['corridor', P('Rohan', 116, 204, 'calm', 'wave'), O('earphones', 252, 236, 1.05, 0)],
    '4b': ['bedroom', P('Ma', 116, 200, 'happy'), O('jar', 252, 250, 1.15, 0, '', { n: 6 })],
    'ending-1': ['corridor', P('Rohan', 120, 204, 'worried', 'hold', { item: 'note', is: 0.8 }), O('calendar', 262, 176, 1, 5)],
    'ending-2': ['party', P('Rohan', 108, 210, 'sad'), P('Priya', 246, 212, 'shock')],
    'ending-3': ['bedroom', O('jar', 126, 230, 1.5, 0, '', { n: 0 }), O('calendar', 262, 234, 1.05, 6)],
    'ending-4': ['bedroom', P('Ma', 116, 200, 'happy'), O('bars', 250, 236, 1.5)],
  },
  '13-17-relations-two-sides': {
    cover: ['party', P('Rohan', 100, 200, 'think', '', { s: 1.05 }), P('Priya', 244, 200, 'think', '', { s: 1.05 })],
    1: ['corridor', P('Priya', 128, 202, 'worried', 'point'), O('bubble', 254, 128, 0.95, 0, 'k-pop', { dots: 1 })],
    '2a': ['corridor', P('Rohan', 126, 204, 'shock', 'phone'), O('bubble', 252, 132, 0.95, 0, 'k-pop')],
    '2b': ['bedroom', PH('chat', 170, 200, 1.14, -5)],
    3: ['party', P('Rohan', 98, 212, 'happy', 'wave'), P('Priya', 248, 212, 'happy', 'wave', { flip: 1 })],
    '4a': ['bedroom', PH('photo', 132, 200, 1.02, -7), PH('call', 256, 218, 0.82, 8)],
    '4b': ['party', P('Priya', 136, 200, 'sad', 'chin'), O('heart', 256, 186, 0.9, 8, 'k-bob')],
    'ending-1': ['corridor', P('Rohan', 98, 214, 'think'), P('Priya', 246, 214, 'think')],
    'ending-2': ['corridor', O('tiffin', 66, 278, 0.8), O('tiffin', 172, 278, 0.8), O('tiffin', 278, 278, 0.8), O('bubble', 170, 168, 1, 0, 'k-pop')],
    'ending-3': ['corridor', P('Rohan', 90, 212, 'calm', 'wave'), P('Priya', 256, 212, 'calm')],
    'ending-4': ['party', P('Rohan', 100, 210, 'laugh'), P('Priya', 244, 210, 'laugh', 'wave')],
  },
  '18-40-cyber-security-message-from-neha': {
    cover: ['office', PH('chat', 170, 200, 1.14, -6)],
    1: ['office', PH('chat', 170, 200, 1.14, -6)],
    '2a': ['office', PH('chat', 116, 204, 1, -5), O('alert', 252, 210, 0.85, 0, 'k-bob')],
    '2b': ['office', PH('pay', 170, 200, 1.14, 5)],
    3: ['office', PH('otp', 170, 200, 1.14, -5)],
    '4a': ['office', P('Colleague', 118, 196, 'worried', 'phone'), O('lock', 252, 214, 1.05, 6)],
    '4b': ['office', P('Neha', 134, 192, 'shock', 'ear', { s: 1.1 }), O('bubble', 262, 124, 0.85, 0, 'k-pop')],
    'ending-1': ['office', P('Colleague', 116, 196, 'happy'), O('cups', 248, 296, 1.15, 0, '', { front: 1 })],
    'ending-2': ['home', PH('call', 120, 204, 1, -5), O('clock', 254, 246, 1.1)],
    'ending-3': ['home', P('Neha', 86, 204, 'happy'), P('Imran', 186, 196, 'happy'), P('Aditi', 278, 210, 'laugh', '', { s: 0.95 })],
    'ending-4': ['home', P('Neha', 122, 196, 'sad', 'ear'), O('note', 256, 258, 0.85, -8)],
  },
  '18-40-finances-just-in-case': {
    cover: ['beach', O('suitcase', 128, 276, 1.2, -6), O('coin', 232, 250, 1, 0, 'k-bob')],
    1: ['home', P('Imran', 88, 204, 'happy', 'phone'), P('Aditi', 190, 210, 'laugh'), O('suitcase', 284, 282, 0.95, 5, '', { front: 1 })],
    '2a': ['beach', O('tag', 100, 150, 0.8, -10, 'k-sway'), O('tag', 200, 206, 0.8, 8, 'k-sway'), O('tag', 116, 262, 0.8, -5, 'k-sway')],
    '2b': ['home', PH('subs', 170, 200, 1.14, 5)],
    3: ['home', O('laptop', 160, 266, 1.2, 0, 'k-ring', { view: 'warn' }), O('suitcase', 292, 296, 0.7, 6, '', { front: 1 })],
    '4a': ['home', O('laptop', 160, 266, 1.2, 0, '', { view: 'dead' }), O('jar', 282, 290, 0.72, 0, '', { front: 1, n: 1 })],
    '4b': ['home', O('laptop', 160, 266, 1.2, 0, '', { view: 'dead' }), O('jar', 282, 290, 0.72, 0, '', { front: 1, n: 7 })],
    'ending-1': ['home', O('laptop', 176, 268, 1.15, 0, '', { view: 'sea' }), O('jar', 54, 290, 0.7, 0, '', { front: 1, n: 1 })],
    'ending-2': ['home', P('Noor', 100, 200, 'laugh'), O('laptop', 214, 286, 0.8, 0, '', { view: 'load', front: 1 }), O('cups', 60, 304, 0.8, 0, '', { front: 1 })],
    'ending-3': ['home', O('laptop', 150, 268, 1.1, 0, '', { view: 'sea' }), O('jar', 286, 286, 0.8, 0, 'k-bob', { front: 1, n: 3 })],
    'ending-4': ['beach', P('Aditi', 96, 230, 'laugh', '', { s: 0.95 }), P('Imran', 200, 224, 'happy', '', { s: 0.95 })],
  },
  '18-40-relations-the-joke': {
    cover: ['dinner', P('Neha', 170, 192, 'laugh', '', { s: 1.2 })],
    1: ['dinner', P('Neha', 170, 192, 'laugh', 'point', { s: 1.08 }), P('Imran', 58, 214, 'laugh', '', { s: 0.86 }), P('Aditi', 296, 218, 'calm', '', { s: 0.86 })],
    '2a': ['walk', P('Aditi', 196, 194, 'worried', '', { s: 1.15 })],
    '2b': ['dinner', P('Imran', 170, 192, 'think', 'chin', { s: 1.15 })],
    3: ['home', PH('chat', 128, 202, 1.05, -5), O('calendar', 262, 240, 1.05, 5, '', { n: 5 })],
    '4a': ['dinner', P('Neha', 170, 192, 'laugh', '', { s: 1.08 }), P('Imran', 58, 214, 'shock', '', { s: 0.86 }), P('Aditi', 288, 214, 'worried', '', { s: 0.86 })],
    '4b': ['walk', P('Neha', 196, 192, 'think', 'chin', { s: 1.15 })],
    'ending-1': ['walk', P('Neha', 210, 196, 'sad', 'phone', { s: 1.1 })],
    'ending-2': ['dinner', P('Neha', 170, 190, 'worried', '', { s: 1.2 })],
    'ending-3': ['walk', P('Neha', 200, 192, 'happy', '', { s: 1.1 }), O('heart', 92, 190, 0.7, -8, 'k-bob')],
    'ending-4': ['home', P('Neha', 150, 194, 'calm', 'ear', { s: 1.15 })],
  },
  '41-75-cyber-security-ringing-phone': {
    cover: ['kitchen', O('rotary', 170, 236, 1.45, 0, '', { ringing: 1 })],
    1: ['kitchen', O('rotary', 134, 274, 1.15, 0, '', { ringing: 1, front: 1 }), O('pan', 272, 292, 0.8, 0, '', { front: 1 })],
    '2a': ['kitchen', O('mask', 240, 150, 0.95, 5, 'k-bob'), O('rotary', 130, 272, 1.15, 0, '', { front: 1 }), O('tumbler', 266, 290, 1, 0, '', { front: 1 })],
    '2b': ['kitchen', O('rotary', 108, 276, 1.05, 0, '', { front: 1 }), O('card', 240, 176, 1, 8, 'k-bob'), O('tumbler', 262, 292, 0.95, 0, '', { front: 1 })],
    3: ['kitchen', PH('otp', 232, 206, 0.98, 6), O('rotary', 92, 280, 0.95, 0, '', { front: 1 })],
    '3b': ['kitchen', PH('otp', 240, 200, 0.92, 6), O('rotary', 100, 278, 0.95, 0, '', { ringing: 1, front: 1 })],
    '4a': ['kitchen', O('rotary', 120, 276, 1.05, 0, '', { front: 1 }), O('clock', 86, 150, 0.95), O('tumbler', 258, 290, 1.05, 0, '', { front: 1 })],
    '4b': ['kitchen', O('shield', 100, 170, 1, 0, 'k-bob'), P('Suresh', 232, 196, 'happy', 'ear')],
    'ending-1': ['parlour', O('shield', 104, 224, 1.25, 0, 'k-bob'), O('rotary', 238, 284, 1, 0, '', { front: 1 })],
    'ending-2': ['parlour', P('Farida', 128, 196, 'sad'), O('tumbler', 262, 296, 1.15, 0, '', { front: 1 })],
    'ending-3': ['kitchen', O('rotary', 122, 276, 1.1, 0, '', { front: 1 }), O('pin', 250, 232, 0.95, 4, 'k-bob')],
    'ending-4': ['balcony', P('Suresh', 214, 178, 'think', 'chin'), O('tumbler', 90, 262, 1.15, 0, '', { front: 1 })],
  },
  '41-75-finances-kavitas-flat': {
    cover: ['parlour', O('house', 170, 210, 1.75, 0, 'k-bob')],
    1: ['parlour', P('Kavita', 122, 194, 'worried', 'phone'), O('house', 256, 226, 0.95, 0, 'k-bob')],
    '2a': ['parlour', P('Kavita', 136, 190, 'laugh', '', { s: 1.1 }), O('heart', 256, 176, 0.95, 8, 'k-bob')],
    '2b': ['parlour', O('chart', 128, 226, 1.25, -4), O('calendar', 254, 236, 1.05, 5, '', { n: 11 }), O('radio', 262, 306, 0.6, 0, '', { front: 1 })],
    3: ['parlour', O('coins', 104, 278, 1.25, 0, '', { front: 1 }), O('house', 236, 226, 1.2, 0, 'k-bob')],
    '4a': ['parlour', P('Kavita', 116, 194, 'think', 'chin'), O('page', 246, 222, 1, 6), O('pen', 288, 258, 0.8)],
    '4b': ['parlour', P('Nikhil', 170, 190, 'sad', '', { s: 1.15 })],
    'ending-1': ['parlour', P('Kavita', 98, 200, 'shock'), P('Nikhil', 244, 200, 'think')],
    'ending-2': ['parlour', P('Kavita', 118, 194, 'happy'), O('page', 248, 226, 1.1, 5, 'k-bob')],
    'ending-3': ['balcony', P('Kavita', 108, 176, 'happy'), P('Nikhil', 232, 172, 'calm')],
    'ending-4': ['balcony', P('Kavita', 100, 174, 'laugh', 'wave'), P('Nikhil', 236, 174, 'laugh')],
  },
  '41-75-relations-three-letters': {
    cover: ['parlour', P('Amma', 170, 192, 'happy', '', { s: 1.2 })],
    1: ['parlour', P('Amma', 120, 192, 'calm'), O('letter', 238, 298, 0.85, -8, '', { front: 1 }), O('letter', 262, 284, 0.85, 6, '', { front: 1 }), O('letter', 248, 266, 0.85, -2, 'k-bob', { front: 1 })],
    '2a': ['parlour', P('Amma', 112, 196, 'think'), O('bill', 244, 238, 1.15, 5, 'k-bob')],
    '2b': ['parlour', P('Amma', 108, 196, 'worried'), O('lamp', 246, 256, 1.15), O('bill', 296, 288, 0.6, 8, '', { front: 1 })],
    3: ['parlour', PH('call', 120, 204, 0.98, -5), P('Sanjay', 246, 202, 'worried', '', { s: 0.95 })],
    '4a': ['parlour', P('Friend', 104, 196, 'laugh', 'wave'), O('suitcase', 250, 274, 1.05, 4, '', { front: 1 })],
    '4b': ['parlour', P('Sanjay', 122, 194, 'think', 'chin'), O('bill', 246, 232, 0.95, 6), O('calendar', 286, 284, 0.75, 4, '', { n: 6, front: 1 })],
    'ending-1': ['balcony', P('Amma', 120, 174, 'laugh', 'wave'), O('tumbler', 258, 262, 1.15, 0, '', { front: 1 })],
    'ending-2': ['kitchen', P('Amma', 130, 192, 'calm', '', { s: 1.08 }), O('pan', 258, 292, 0.9, 0, '', { front: 1 })],
    'ending-3': ['parlour', O('lamp', 110, 246, 1.35), O('bill', 226, 246, 1.05, -5), O('letter', 270, 294, 0.75, 6, '', { front: 1 })],
    'ending-4': ['balcony', P('Amma', 100, 178, 'happy'), P('Sanjay', 232, 172, 'laugh', 'wave')],
  },
  // Stories from later weeks: a cover, and one more picture for the second half
  '8-12-cyber-security-free-coins': { cover: ['game', O('coins', 104, 250, 1.4, 0, 'k-bob'), O('dragon', 224, 150, 1.05, 10, 'k-fly')], later: ['den', O('tablet', 170, 200, 1.15, -3, '', { view: 'login' }), O('coin', 72, 290, 0.8, 0, 'k-bob', { front: 1 })] },
  '8-12-cyber-security-scary-message': { cover: ['den', PH('chat', 176, 196, 1.1, -5), O('alert', 276, 116, 0.8, 8, 'k-pop')], later: ['den', P('Mummy', 116, 184, 'calm', 'phone'), P('Anaya', 240, 218, 'worried')] },
  '8-12-cyber-security-dance-video': { cover: ['ground', P('Anaya', 100, 204, 'laugh', 'wave'), P('Meher', 236, 212, 'laugh', 'wave')], later: ['den', PH('photo', 176, 196, 1.12, 5), O('star', 278, 108, 1.4, 0, 'k-twinkle')] },
  '8-12-finances-mela-money': { cover: ['bazaar', P('Dev', 104, 214, 'laugh', 'wave'), P('Tara', 238, 184, 'happy')], later: ['bazaar', O('laddoo', 110, 286, 1.1, 0, '', { front: 1 }), O('jar', 246, 268, 1, 0, '', { front: 1, n: 3 })] },
  '8-12-finances-extra-change': { cover: ['bazaar', P('Shopkeeper', 170, 186, 'happy', 'wave')], later: ['bazaar', P('Shopkeeper', 106, 196, 'think'), O('coins', 246, 262, 1.4, 0, 'k-bob')] },
  '8-12-finances-dadis-gift': { cover: ['den', P('Dadi', 170, 184, 'happy'), O('gift', 262, 290, 1, 0, 'k-bob', { front: 1 })], later: ['den', P('Tara', 110, 184, 'think', 'chin'), O('gift', 246, 230, 1.25, 6, 'k-bob')] },
  '8-12-relations-team-captain': { cover: ['ground', P('Kabir', 96, 220, 'sad'), P('Meher', 246, 220, 'happy'), O('star', 170, 90, 1.7, 0, 'k-twinkle')], later: ['ground', P('Ishaan', 100, 214, 'worried'), P('Kabir', 240, 208, 'laugh', 'wave')] },
  '8-12-relations-mehers-secret': { cover: ['lunch', P('Meher', 122, 204, 'sad'), O('bubble', 246, 122, 1, 0, 'k-pop', { dots: 1 })], later: ['classroom', P('Meher', 104, 212, 'worried'), P('Mummy', 236, 184, 'calm')] },
  '8-12-relations-broken-model': { cover: ['classroom', O('volcano', 170, 250, 1.35, 0)], later: ['classroom', P('Meher', 92, 214, 'shock'), O('volcano', 238, 272, 0.95, -12, '', { front: 1 })] },
  '13-17-cyber-security-leaked-paper': { cover: ['bedroom', O('page', 184, 196, 1.45, 6, 'k-bob'), O('lock', 88, 262, 0.9, -10)], later: ['corridor', P('Vivaan', 112, 206, 'happy', 'phone'), O('page', 250, 204, 0.95, 8, 'k-bob')] },
  '13-17-cyber-security-easy-money': { cover: ['server', O('coin', 124, 160, 1.25, 0, 'k-bob'), O('mask', 232, 220, 1.3, 8, 'k-bob')], later: ['bedroom', PH('pay', 192, 198, 1.1, 5), O('alert', 76, 262, 0.75, 0, 'k-pop')] },
  '13-17-cyber-security-group-photo': { cover: ['server', PH('photo', 170, 196, 1.12, -6), O('cat', 270, 288, 0.7, 8, 'k-bob', { front: 1 })], later: ['server', P('Zoya', 112, 206, 'worried', 'phone'), O('bubble', 250, 130, 1, 0, 'k-pop', { dots: 1 })] },
  '13-17-finances-birthday-cafe': { cover: ['party', O('cake', 170, 250, 1.4)], later: ['party', P('Rohan', 112, 206, 'laugh', 'wave'), O('bill', 250, 210, 1, 8, 'k-bob')] },
  '13-17-finances-second-phone': { cover: ['shop', PH('crack', 126, 206, 0.95, -8), O('tag', 262, 180, 0.95, 10, 'k-sway')], later: ['bedroom', P('Papa', 112, 198, 'think', 'chin'), PH('bank', 250, 210, 0.8, 7)] },
  '13-17-finances-fest-stall': { cover: ['party', P('Priya', 98, 208, 'happy', 'wave'), P('Rohan', 240, 208, 'laugh')], later: ['party', O('popcorn', 104, 250, 1.25), O('coins', 236, 262, 1.35, 0, 'k-bob')] },
  '13-17-relations-cousins-marks': { cover: ['bedroom', P('Ananya', 236, 212, 'calm'), P('Ma', 104, 190, 'happy', 'ear')], later: ['bedroom', P('Ananya', 112, 208, 'sad'), O('page', 250, 200, 1, 6)] },
  '13-17-relations-not-invited': { cover: ['bedroom', PH('photo', 170, 198, 1.14, -5), O('heart', 272, 280, 0.6, 12, '', { c: 'c1' })], later: ['corridor', P('Rohan', 98, 212, 'worried'), P('Priya', 244, 212, 'sad')] },
  '13-17-relations-the-audition': { cover: ['corridor', P('Priya', 112, 206, 'worried'), O('mask', 248, 170, 1.15, 8, 'k-bob')], later: ['corridor', O('pin', 170, 176, 1.5, -4), O('star', 268, 120, 1.4, 0, 'k-twinkle')] },
  '18-40-cyber-security-five-star-job': { cover: ['home', PH('pay', 180, 200, 1.08, -5), O('star', 76, 250, 1.3, 0, 'k-twinkle'), O('star', 284, 262, 1, 0, 'k-twinkle')], later: ['home', O('laptop', 184, 236, 1.2, 0, '', { view: 'warn' })] },
  '18-40-cyber-security-sofa-buyer': { cover: ['home', O('sofa', 170, 270, 1.35), O('tag', 254, 176, 0.8, 10, 'k-sway')], later: ['home', PH('otp', 196, 200, 1.05, 5), O('sofa', 84, 300, 0.7, 0, '', { front: 1 })] },
  '18-40-cyber-security-trading-group': { cover: ['office', O('chart', 176, 200, 1.6, -4, 'k-bob')], later: ['office', PH('chat', 126, 204, 1, -6), O('chart', 254, 240, 0.85, 6)] },
  '18-40-finances-first-salary': { cover: ['office', O('coins', 104, 262, 1.4), P('Aditi', 226, 200, 'laugh', 'wave')], later: ['dinner', O('bill', 124, 214, 1.15, -6), O('coin', 240, 234, 1.05, 0, 'k-bob')] },
  '18-40-finances-cousins-wedding': { cover: ['dinner', P('Bride', 112, 200, 'laugh'), O('suitcase', 250, 270, 1.05, 0, '', { front: 1 })], later: ['home', O('calendar', 116, 200, 1.35, -5, '', { n: 4 }), O('gift', 244, 256, 1.15)] },
  '18-40-finances-imrans-loan': { cover: ['home', P('Imran', 118, 200, 'worried'), O('note', 246, 236, 0.95, -10, 'k-bob')], later: ['home', P('Imran', 112, 204, 'calm'), O('page', 250, 210, 0.95, 6)] },
  '18-40-relations-family-shop': { cover: ['walk', P('Baba', 112, 194, 'happy', 'wave'), O('lamp', 250, 250, 1.2, 0, 'k-glow')], later: ['walk', P('Baba', 116, 194, 'calm'), O('suitcase', 252, 268, 1.05)] },
  '18-40-relations-flatmates-dishes': { cover: ['home', O('pan', 160, 256, 1.8, 0, '', { front: 1 })], later: ['home', P('Noor', 98, 204, 'worried'), P('Imran', 240, 200, 'shock')] },
  '18-40-relations-old-friend': { cover: ['dinner', P('Neha', 122, 200, 'calm'), O('suitcase', 256, 262, 1, 6)], later: ['walk', P('Neha', 112, 202, 'happy', 'wave'), O('letter', 250, 220, 1.05, 8, 'k-bob')] },
  '41-75-cyber-security-video-call': { cover: ['parlour', O('tablet', 170, 214, 1.15, -2, '', { view: 'call' }), O('alert', 274, 116, 0.6, 6, 'k-pop')], later: ['parlour', P('Suresh', 116, 194, 'worried', 'ear'), O('shield', 250, 216, 1, 0, 'k-bob')] },
  '41-75-cyber-security-kyc-message': { cover: ['balcony', PH('alert', 170, 196, 1.12, -4)], later: ['balcony', P('Farida', 112, 196, 'think', 'phone'), O('card', 252, 220, 1.05, 8, 'k-bob')] },
  '41-75-cyber-security-helpline-search': { cover: ['kitchen', PH('call', 122, 204, 1, -5), O('pan', 248, 290, 1, 0, '', { front: 1 })], later: ['kitchen', O('page', 116, 190, 1.05, -5), O('rotary', 244, 278, 0.95, 0, '', { front: 1 })] },
  '41-75-finances-wedding-budget': { cover: ['parlour', P('Nikhil', 112, 194, 'laugh'), O('gift', 250, 262, 1.15, 0, '', { front: 1 })], later: ['parlour', O('page', 114, 206, 1.2, -5), O('coins', 240, 262, 1.35)] },
  '41-75-finances-friends-loan': { cover: ['parlour', P('Harish', 116, 194, 'worried'), O('tumbler', 252, 282, 1.2, 0, '', { front: 1 })], later: ['parlour', P('Harish', 112, 194, 'calm'), O('note', 246, 246, 0.95, -8, 'k-bob')] },
  '41-75-finances-last-working-day': { cover: ['parlour', O('cake', 128, 274, 1.15, 0, '', { front: 1 }), O('clock', 252, 206, 1.35, 0)], later: ['parlour', P('Sanjay', 112, 194, 'happy'), O('coins', 250, 262, 1.35)] },
  '41-75-relations-empty-room': { cover: ['parlour', O('suitcase', 118, 270, 1.2), O('frame', 250, 206, 1.15)], later: ['kitchen', P('Amma', 112, 192, 'calm', 'ear'), O('cups', 250, 292, 1.2, 0, '', { front: 1 })] },
  '41-75-relations-grandsons-phone': { cover: ['parlour', P('Arjun', 116, 214, 'happy', 'phone'), P('Amma', 240, 188, 'think')], later: ['balcony', P('Arjun', 112, 214, 'laugh', 'wave'), O('kite', 244, 130, 0.75, 14, 'k-fly')] },
  '41-75-relations-eleven-years': { cover: ['balcony', P('Leela', 98, 196, 'calm'), P('Friend', 240, 196, 'worried')], later: ['parlour', O('letter', 130, 176, 1.35, -7), O('cups', 246, 290, 1.25, 0, '', { front: 1 })] },
};
// Extra screens for tablets and laptops.
Object.assign(V, {
  crack: (p) => rect(-46, -70, 92, 140, p.sky2, 8) + line('M-46 -52L-14 -22L-26 4L8 24L0 52L22 70M-14 -22L20 -38L46 -70M8 24L46 12M-26 4L-46 18', p.paper, 4),
  ad: (p) => at(-50, 4, T.dragon(p), 0.62, 0, 'k-wobble') + at(48, -14, path(starD(0, 0, 42), p.c1)) + at(48, -14, rupee(p.paper), 0.9, 0, 'k-pop') + rect(12, 40, 72, 20, p.c4, 10),
  warn: (p) => at(0, -10, T.alert(p), 0.55), dead: (p) => rect(-77, -57, 154, 94, '#2C2A33', 4) + line('M-14 -18l28 22M14 -18l-28 22', p.dim, 5),
  sea: (p) => circ(20, -16, 18, p.c1) + rect(-77, -6, 154, 43, p.c2) + line('M-50 10h40M10 20h44', p.paper, 4), load: (p) => line('M0 -28a18 18 0 1 1 -17 12', p.c2, 6, ' class="k-turn"'),
});
Object.assign(T, {
  volcano: (p) => path('M-76 52L-22 -34H22L76 52z', p.wood) + path('M-22 -34H22L30 -20L16 4L4 -14L-10 16L-28 -22z', p.c1) + `<g class="k-pop">${circ(-14, -56, 11, p.c1)}${circ(10, -68, 14, p.c3)}${circ(28, -50, 8, p.c1)}</g>` + rect(-88, 50, 176, 12, p.c2, 6),
  sofa: (p) => rect(-84, -44, 168, 70, p.c2, 20) + rect(-66, -6, 132, 36, p.c4, 10) + rect(-98, -16, 34, 58, p.c2, 14) + rect(64, -16, 34, 58, p.c2, 14) + rect(-80, 40, 12, 14, p.ink, 3) + rect(68, 40, 12, 14, p.ink, 3),
  cake: (p) => rect(-56, -4, 112, 48, p.c5, 10) + path('M-56 10Q-42 28 -28 10T0 10T28 10T56 10V-4H-56z', p.paper) + many(3, (i) => rect(-32 + i * 28, -30, 7, 28, p.c1, 3) + circ(-28.5 + i * 28, -37, 6, p.c3, ' class="k-twinkle"')) + rect(-70, 42, 140, 9, p.dim, 4),
});
T.star = (p) => path(starD(0, 0, 26), p.c3);

// ---------- subjects ----------
export const SUBJECTS = ['cyber-security', 'relations', 'finances', 'mind-wellness', 'brain-development', 'physical-health', 'social-communication'];
const SUB = {
  '8-12': {
    'cyber-security': ['game', O('shield', 170, 190, 1.8, 0, 'k-bob')], relations: ['ground', P('Meher', 100, 206, 'laugh', 'wave'), P('Dev', 240, 206, 'happy')], finances: ['bazaar', O('jar', 170, 240, 1.8, 0, 'k-bob', { n: 8, front: 1 })],
    'mind-wellness': ['terrace', O('sun', 170, 170, 1.7)], 'brain-development': ['classroom', O('top', 170, 220, 1.7, 0, 'k-spin')], 'physical-health': ['ground', O('bat', 170, 214, 1.9)], 'social-communication': ['lunch', O('bubble', 124, 150, 1.3, 0, 'k-pop'), O('bubble', 220, 236, 1.3, 0, '', { dots: 1, c: 'c3' })],
  },
  '13-17': {
    'cyber-security': ['server', O('lock', 170, 180, 2, -8, 'k-bob')], relations: ['party', P('Rohan', 100, 206, 'laugh'), P('Priya', 242, 206, 'laugh', 'wave')], finances: ['shop', O('coin', 170, 210, 1.7, 0, 'k-bob')],
    'mind-wellness': ['bedroom', O('moon', 170, 190, 2, 0, 'k-bob')], 'brain-development': ['server', O('mystery', 170, 190, 1.8, 0, 'k-bob')], 'physical-health': ['corridor', O('shoes', 170, 214, 1.7, 0, 'k-bob')], 'social-communication': ['bedroom', O('bubble', 124, 150, 1.3, 0, 'k-pop'), O('bubble', 220, 240, 1.3, 0, '', { dots: 1, c: 'c2' })],
  },
  '18-40': {
    'cyber-security': ['office', PH('otp', 170, 200, 1.14, -5)], relations: ['dinner', P('Neha', 104, 200, 'laugh'), P('Imran', 236, 196, 'happy')], finances: ['home', O('coin', 170, 210, 1.7, 0, 'k-bob')],
    'mind-wellness': ['beach', O('cups', 170, 300, 1.6, 0, '', { front: 1 })], 'brain-development': ['office', O('chart', 170, 210, 1.7, -4)], 'physical-health': ['walk', O('shoes', 170, 250, 1.7)], 'social-communication': ['dinner', O('bubble', 124, 150, 1.3, 0, 'k-pop'), O('bubble', 220, 240, 1.3, 0, '', { dots: 1, c: 'c1' })],
  },
  '41-75': {
    'cyber-security': ['kitchen', O('rotary', 170, 240, 1.6, 0, '', { ringing: 1 })], relations: ['parlour', P('Amma', 102, 198, 'happy'), P('Sanjay', 238, 194, 'happy')], finances: ['parlour', O('coins', 170, 240, 2)],
    'mind-wellness': ['balcony', O('tumbler', 170, 240, 2, 0, '', { front: 1 })], 'brain-development': ['parlour', O('radio', 170, 236, 1.8)], 'physical-health': ['balcony', P('Farida', 170, 176, 'happy', 'wave', { s: 1.1 })], 'social-communication': ['parlour', O('letter', 130, 170, 1.4, -8, 'k-bob'), O('letter', 212, 246, 1.4, 7)],
  },
};

function draw(age, spec, label) {
  const p = PAL[age], [place, ...things] = spec, [back, front] = PLACES[place](p);
  let mid = '', near = '';
  for (const q of things) {
    if (Array.isArray(q)) { const [who, x, y, mood, arm, o = {}] = q; mid += person(p, age, who, x, y, mood, arm, o.item ? { ...o, item: T[o.item](p) } : o); continue; }
    if (!q.s) continue;
    const view = q.view ? V[q.view](p) : '', arg = q.t === 'jar' || q.t === 'calendar' ? q.n : q.t === 'rotary' ? q.ringing : q.t === 'bubble' ? (q.c ? p[q.c] : undefined) : view;
    const g = at(q.x, q.y, q.t === 'bubble' ? T.bubble(p, arg, q.dots) : ['kite', 'cloud'].includes(q.t) ? T[q.t](p) : T[q.t](p, arg || undefined), q.s, q.r, q.move);
    if (q.front) near += g; else mid += g;
  }
  return `<svg class="scene" data-age="${age}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 400" preserveAspectRatio="xMidYMid slice" ${label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"'}><g data-depth="0">${back}</g><g data-depth="1">${mid}</g><g data-depth="2">${front}${near}</g></svg>`;
}

/**
 * A picture as an SVG string. `at` is a card id ('1', '2a'), an ending id ('ending-1') or 'cover'.
 * A story without pictures of its own gets the picture of its subject.
 */
export function scene({ age, storyId = '', subject = '', at: spot = 'cover', label = '' }) {
  storyId = storyId.replace(/^\d+-\d+/, age);
  const s = SCENES[storyId], sub = SUBJECTS.includes(subject) ? subject : SUBJECTS.find((x) => storyId.includes(x)) || 'relations';
  return draw(age, (s && (s[spot] || (/^([3-9]|ending)/.test(spot) && s.later) || s.cover)) || SUB[age][sub], label);
}
/** True when this card or ending has a picture of its own. */
export function hasScene({ age, storyId, at: spot = 'cover' }) { return !!SCENES[storyId.replace(/^\d+-\d+/, age)]?.[spot]; }
/** The large picture for a subject, used when choosing subjects. */
export function subjectScene({ age, subject, label = '' }) { return draw(age, SUB[age][subject], label); }

const INK = { '8-12': ['#FFC629', '#52ABF5', 'multiply'], '13-17': ['#FF6FA8', '#3DD6F5', 'screen'], '18-40': ['#3457F5', '#FF7048', 'multiply'], '41-75': ['#8DB5A0', '#E3AE93', 'multiply'] };
const ICON = {
  relations: (a, b) => [circ(21, 28, 15, a), circ(36, 28, 15, b)],
  'mind-wellness': (a, b) => [circ(28, 22, 15, a), path('M6 30c8-8 14 8 22 0s14 8 22 0v18H6z', b)],
  'brain-development': (a, b) => [rect(8, 16, 26, 26, a, 7), rect(24, 12, 26, 26, b, 7, ' transform="rotate(45 37 25)"')],
  'physical-health': (a, b) => [path('M28 8l20 36H8z', a, ` stroke="${a}" stroke-width="4" stroke-linejoin="round"`), circ(28, 38, 13, b)],
  'social-communication': (a, b) => [path('M8 10h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H18l-10 8z', a), path('M48 20H28a6 6 0 0 0-6 6v12a6 6 0 0 0 6 6h12l8 7z', b)],
  'cyber-security': (a, b) => [path('M28 5l19 7v14c0 12-8 20-19 25C17 46 9 38 9 26V12z', a), circ(28, 27, 11, b)],
  finances: (a, b) => [circ(22, 24, 16, a), rect(18, 22, 34, 24, b, 4)],
};
/** A small mark for a subject: two shapes in the age's two choice colours. */
export function subjectIcon({ age, subject }) {
  const [a, b, blend] = INK[age], [x, y] = ICON[subject](a, b);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56" width="100%" height="100%" aria-hidden="true" style="display:block;isolation:isolate">${y}<g style="mix-blend-mode:${blend}">${x}</g></svg>`;
}
/** One person's face, for lists. */
export function portrait({ age, who, mood = 'happy' }) {
  const p = PAL[age];
  return `<svg class="scene" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${rect(0, 0, 100, 100, p.wall2)}${person(p, age, who, 50, 52, mood, '', { s: age === '8-12' ? 0.86 : 0.95 })}</svg>`;
}
export const palettes = PAL;
