/**
 * The sounds of the app, made on the device while it runs. There are no audio files, so they
 * work offline and nothing needs a licence.
 *
 * A swipe is the soft slide of a card and a button is a light tap. Endings, levels and a finished
 * week have a few notes. Both sides of a card and every ending sound the same: no sound ever says
 * that a choice was wrong.
 */
const step = (root, scale) => (n) => root * 2 ** ((scale[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
const BRIGHT = [0, 2, 4, 7, 9], COOL = [0, 3, 5, 7, 10];

const AGES = {
  // Toy xylophone: short, round, high
  '8-12': { note: step(523.25, BRIGHT), tune: [0, 2, 4, 2, 3], end: [4, 5, 7], level: 0.5, decay: 0.42, partials: [[1, 1], [3.9, 0.22, 0.25]], attack: 0.003, wave: 'sine', cut: 9000 },
  // Soft synth pluck with one echo
  '13-17': { note: step(220, COOL), tune: [5, 7, 6, 8, 7], end: [5, 8, 10], level: 0.34, decay: 0.34, partials: [[1, 1], [1.006, 0.7]], attack: 0.004, wave: 'sawtooth', cut: 1500, echo: 0.17 },
  // Muted piano: quiet and brief
  '18-40': { note: step(293.66, BRIGHT), tune: [0, 3, 2, 4, 3], end: [2, 4, 5], level: 0.42, decay: 0.6, partials: [[1, 1], [2, 0.36, 0.6], [3, 0.12, 0.4]], attack: 0.008, wave: 'sine', cut: 2600 },
  // Struck strings, like a santoor: warm, slower, kept in the range that stays easy to hear with age
  '41-75': { note: step(293.66, BRIGHT), tune: [2, 3, 4, 3, 5], end: [3, 4, 5], level: 0.5, decay: 1.05, partials: [[1, 1], [2.003, 0.42, 0.6], [3.01, 0.16, 0.4]], attack: 0.005, wave: 'sine', cut: 2400 },
};
export const SOUNDS = ['tap', 'press', 'appear', 'card', 'swipe', 'pause', 'hello', 'ending', 'skill', 'week'];

/**
 * How a card and a button feel for each age. `slide`: the pitch the paper starts and ends at, its
 * length and loudness. `tap`: the pitch of the surface, how long it rings and its loudness.
 */
const TOUCH = {
  // Thick picture-book card on a wooden table
  '8-12': { slide: [1100, 2500, 0.26, 1.05], tap: [820, 0.045, 0.6] },
  // Short and dry
  '13-17': { slide: [1400, 3100, 0.21, 0.95], tap: [640, 0.022, 0.42] },
  // Quiet paper
  '18-40': { slide: [1000, 2200, 0.25, 0.95], tap: [560, 0.026, 0.38] },
  // Slower and lower, where hearing stays good with age
  '41-75': { slide: [800, 1700, 0.32, 1.3], tap: [520, 0.04, 0.48] },
};

const noises = new WeakMap();
/** One second of paper: hiss with a fine grain, as a card is never quite smooth. */
function paper(ctx) {
  if (noises.has(ctx)) return noises.get(ctx);
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = buffer.getChannelData(0);
  const grain = Math.round(ctx.sampleRate / 320);
  let from = 1, to = 1;
  for (let i = 0; i < data.length; i++) {
    if (i % grain === 0) { from = to; to = 0.45 + Math.random() * 0.55; }
    data[i] = (Math.random() * 2 - 1) * (from + (to - from) * ((i % grain) / grain));
  }
  noises.set(ctx, buffer);
  return buffer;
}

/** The rub of paper. Every one is a little different, like the real thing. */
function rub(ctx, out, { at, from, to, length, peak, attack, q }) {
  const source = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
  source.buffer = paper(ctx);
  band.type = 'bandpass'; band.Q.value = q;
  band.frequency.setValueAtTime(from, at); band.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(band); band.connect(gain); gain.connect(out);
  source.start(at, Math.random() * 0.6); source.stop(at + length + 0.02);
}

function touch(ctx, out, age, name, at) {
  const vary = 0.94 + Math.random() * 0.12;
  if (name === 'swipe') {
    const [from, to, length, peak] = TOUCH[age].slide;
    rub(ctx, out, { at, from: from * vary, to: to * vary, length, peak, attack: length * 0.3, q: 0.8 });
    return length + 0.03;
  }
  if (name === 'card') {
    // The same card coming to rest: the slide backwards and softer.
    const [from, to, length, peak] = TOUCH[age].slide;
    rub(ctx, out, { at, from: to * 0.8 * vary, to: from * 0.8 * vary, length: length * 0.8, peak: peak * 0.4, attack: length * 0.2, q: 0.8 });
    return length + 0.03;
  }
  const [pitch, ring, peak] = TOUCH[age].tap;
  if (name === 'appear' || name === 'press') {
    // A drop of water. It rises for something new, and falls for a large button that is pressed.
    const up = name === 'appear', o = ctx.createOscillator(), g = ctx.createGain(), end = at + (up ? 0.13 : 0.11);
    const low = pitch * 0.8 * vary, high = low * (up ? 1.7 : 1.45);
    o.frequency.setValueAtTime(up ? low : high, at);
    o.frequency.exponentialRampToValueAtTime(up ? high : low, at + 0.07);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak * (up ? 0.4 : 0.8), at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g); g.connect(out); o.start(at); o.stop(end + 0.01);
    return 0.15;
  }
  // The fingertip, then the surface below it: two dull tones that stop almost at once.
  rub(ctx, out, { at, from: pitch * 3.5, to: pitch * 2, length: 0.012, peak: peak * 0.5, attack: 0.001, q: 0.7 });
  for (const [times, loud, long] of [[1, 1, 1], [2.42, 0.35, 0.55]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), end = at + 0.0015 + ring * long * 2;
    o.frequency.setValueAtTime(pitch * times * vary * 1.12, at);
    o.frequency.exponentialRampToValueAtTime(pitch * times * vary, at + 0.012);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak * loud, at + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o.connect(g); g.connect(out); o.start(at); o.stop(end + 0.01);
  }
  return ring * 2 + 0.02;
}

/** Notes as [step, start in seconds, loudness, length]. */
function score(a, name) {
  const gap = a.decay * 0.26;
  switch (name) {
    case 'ending': return a.end.map((s, i) => [s, i * gap * 1.5, 0.8, 1.5]);
    // A hello for a new player: up, and up again.
    case 'hello': return [0, 2, 4, 5].map((s, i) => [s, i * gap * 1.2, 0.7, i === 3 ? 2 : 1]);
    case 'skill': return [[a.end[0], 0, 0.6, 1], [a.end[2], gap, 0.7, 1.6]];
    case 'week': return [...a.tune, a.end[2]].map((s, i) => [s, i * gap * 1.4, 0.7, i === 5 ? 2 : 1.1]);
    default: return [];
  }
}

/** Put a sound into an audio graph. Returns its length in seconds. Exported so that tests can render it offline. */
export function schedule(ctx, out, age, name, { side = 0, at = ctx.currentTime } = {}) {
  const a = AGES[age], bus = ctx.createBiquadFilter(), touched = ['swipe', 'tap', 'press', 'appear', 'card'].includes(name);
  bus.type = 'lowpass'; bus.frequency.value = touched ? 9000 : a.cut;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { pan.pan.value = side * 0.35; bus.connect(pan); pan.connect(out); } else bus.connect(out);
  if (touched) return touch(ctx, bus, age, name, at);
  const tone = (freq, start, peak, decay, wave = a.wave) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + a.attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + a.attack + decay);
    o.connect(g); g.connect(bus); o.start(start); o.stop(start + a.attack + decay + 0.02);
    return o;
  };
  if (name === 'pause') {
    // Two notes drift together over three seconds and become one, like the two colours on screen
    [[0, -1], [4, 1]].forEach(([s], i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(a.note(s), at); o.frequency.setTargetAtTime(a.note(2), at + 0.5, 0.75);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(a.level * 0.2, at + 0.7);
      g.gain.setValueAtTime(a.level * 0.2, at + 2.1); g.gain.linearRampToValueAtTime(0.0001, at + 3.1);
      o.connect(g); g.connect(bus); o.start(at); o.stop(at + 3.2);
    });
    return 3.2;
  }
  let length = 0;
  for (const [s, t, loud, long] of score(a, name)) {
    const f = a.note(s), hit = (start, k) => a.partials.forEach(([m, g, d = 1]) => tone(f * m, start, a.level * loud * g * k, a.decay * long * d));
    hit(at + t, 1);
    if (a.echo) hit(at + t + a.echo, 0.28);
    length = Math.max(length, t + (a.echo || 0) + a.decay * long + 0.05);
  }
  return length;
}

const BUZZ = { swipe: 12, ending: [14, 60, 14], week: [14, 60, 14, 60, 14] };

/**
 * One player for the whole app. `play` must first be called from a tap or a swipe, because
 * browsers keep sound off until then. `quiet` halves the volume while a card is read aloud.
 */
export function createSounds({ age, sound = true, vibration = true } = {}) {
  let ctx = null, out = null;
  const start = () => {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return false;
    if (!ctx) {
      ctx = new Ctx(); out = ctx.createGain();
      const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.ratio.value = 8;
      out.connect(limit); limit.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  };
  return {
    set(next) { if ('age' in next) age = next.age; if ('sound' in next) { sound = next.sound; if (!sound && out) out.gain.value = 0; } if ('vibration' in next) vibration = next.vibration; },
    play(name, { side = 0, quiet = false } = {}) {
      if (vibration && BUZZ[name] && globalThis.navigator?.vibrate) navigator.vibrate(BUZZ[name]);
      if (!sound || !AGES[age] || !start()) return;
      out.gain.value = quiet ? 0.6 : 1.2;
      schedule(ctx, out, age, name, { side });
    },
  };
}

const ALIAS = { 'swipe-left': ['swipe', -1], 'swipe-right': ['swipe', 1], level: ['skill', 0], badge: ['skill', 0] };
let shared = null;
/**
 * One call for the app: play('swipe-left', '13-17'). Vibration is separate: see `vibrate`.
 */
export function play(name, age, options = {}) {
  shared ??= createSounds({ vibration: false });
  shared.set({ age });
  const [real, side] = ALIAS[name] || [name, 0];
  shared.play(real, { side, ...options });
}
/** A light vibration on phones that have it (not iPhones). Call it only when the player's switch is on. */
export function vibrate(name) { const b = BUZZ[(ALIAS[name] || [name])[0]]; if (b) globalThis.navigator?.vibrate?.(b); }
