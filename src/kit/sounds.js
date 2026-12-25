/**
 * The sounds of the app, made on the device while it runs. There are no audio files, so they
 * work offline and nothing needs a licence.
 *
 * The five swipes of a story play the first five notes of a short tune and the ending finishes it.
 * The tune is the same whichever side is chosen and whichever ending is reached: no sound ever
 * says that a choice was wrong.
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
export const SOUNDS = ['tap', 'pick', 'unpick', 'swipe', 'pause', 'ending', 'skill', 'week'];

/** Notes as [step, start in seconds, loudness, length]. */
function score(a, name, n) {
  const gap = a.decay * 0.26;
  switch (name) {
    case 'tap': return [[0, 0, 0.35, 0.35]];
    case 'pick': return [[2, 0, 0.6, 0.6], [4, gap * 0.7, 0.6, 0.7]];
    case 'unpick': return [[2, 0, 0.45, 0.5]];
    case 'swipe': return [[a.tune[n % 5], 0, 0.85, 1]];
    case 'ending': return a.end.map((s, i) => [s, i * gap * 1.5, 0.8, 1.5]);
    case 'skill': return [[a.end[0], 0, 0.6, 1], [a.end[2], gap, 0.7, 1.6]];
    case 'week': return [...a.tune, a.end[2]].map((s, i) => [s, i * gap * 1.4, 0.7, i === 5 ? 2 : 1.1]);
    default: return [];
  }
}

/** Put a sound into an audio graph. Returns its length in seconds. Exported so that tests can render it offline. */
export function schedule(ctx, out, age, name, { n = 0, side = 0, at = ctx.currentTime } = {}) {
  const a = AGES[age], bus = ctx.createBiquadFilter();
  bus.type = 'lowpass'; bus.frequency.value = a.cut;
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (pan) { pan.pan.value = side * 0.35; bus.connect(pan); pan.connect(out); } else bus.connect(out);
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
  for (const [s, t, loud, long] of score(a, name, n)) {
    const f = a.note(s), hit = (start, k) => a.partials.forEach(([m, g, d = 1]) => tone(f * m, start, a.level * loud * g * k, a.decay * long * d));
    hit(at + t, 1);
    if (a.echo) hit(at + t + a.echo, 0.28);
    length = Math.max(length, t + (a.echo || 0) + a.decay * long + 0.05);
  }
  return length;
}

const BUZZ = { swipe: 12, pick: 8, ending: [14, 60, 14], week: [14, 60, 14, 60, 14] };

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
    play(name, { n = 0, side = 0, quiet = false } = {}) {
      if (vibration && BUZZ[name] && globalThis.navigator?.vibrate) navigator.vibrate(BUZZ[name]);
      if (!sound || !AGES[age] || !start()) return;
      out.gain.value = quiet ? 0.4 : 0.8;
      schedule(ctx, out, age, name, { n, side });
    },
  };
}

const ALIAS = { 'swipe-left': ['swipe', -1], 'swipe-right': ['swipe', 1], level: ['skill', 0], badge: ['skill', 0] };
let shared = null;
/**
 * One call for the app: play('swipe-left', '13-17', { n: 2 }). `n` is the number of the swipe
 * (0 to 4), so that five swipes play the tune. Vibration is separate: see `vibrate`.
 */
export function play(name, age, options = {}) {
  shared ??= createSounds({ vibration: false });
  shared.set({ age });
  const [real, side] = ALIAS[name] || [name, 0];
  shared.play(real, { side, ...options });
}
/** A light vibration on phones that have it (not iPhones). Call it only when the player's switch is on. */
export function vibrate(name) { const b = BUZZ[(ALIAS[name] || [name])[0]]; if (b) globalThis.navigator?.vibrate?.(b); }
