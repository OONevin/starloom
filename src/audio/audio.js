// Procedural sound with the Web Audio API. No audio files. Starts only after a user gesture.

// Major pentatonic steps (semitones) so any chain of chimes sounds pleasant.
const PENTA = [0, 2, 4, 7, 9];
export function chimeFrequency(chainIndex, base = 523.25) {
  const n = Math.max(0, chainIndex - 1);
  const octave = Math.floor(n / PENTA.length);
  const semis = PENTA[n % PENTA.length] + 12 * Math.min(octave, 2);
  return base * 2 ** (semis / 12);
}

export function createAudio() {
  let ctx = null;
  let master = null;
  let wet = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    // a short feedback delay gives the chimes a spacey tail
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    wet = ctx.createGain();
    wet.gain.value = 0.4;
    wet.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(master);
    return true;
  }

  function voice(freq, { type = 'sine', at = 0, dur = 0.6, vol = 0.25, attack = 0.005, toWet = true, glide = 0 } = {}) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (glide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    if (toWet && wet) g.connect(wet);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  function noise({ at = 0, dur = 0.3, vol = 0.2, from = 800, to = 3000, type = 'bandpass' } = {}) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + at;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = !!m;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.02);
    },
    // The Web Audio context is suspended while the app is in the background and resumed
    // when it is visible again. The mute flag itself lives in saved progress.
    suspend() {
      if (!ctx || ctx.state !== 'running' || typeof ctx.suspend !== 'function') return Promise.resolve(false);
      return Promise.resolve()
        .then(() => ctx.suspend())
        .then(() => true, () => false);
    },
    resume() {
      if (!ctx || ctx.state === 'closed' || typeof ctx.resume !== 'function') return Promise.resolve(false);
      if (ctx.state === 'running') return Promise.resolve(true);
      return Promise.resolve()
        .then(() => ctx.resume())
        .then(() => true, () => false);
    },
    chime(chain) {
      const f = chimeFrequency(chain);
      voice(f, { type: 'sine', dur: 1.1, vol: 0.22 });
      voice(f * 2, { type: 'triangle', dur: 0.5, vol: 0.06 });
    },
    launch(power) {
      noise({ dur: 0.35, vol: 0.12 + 0.12 * power, from: 400, to: 2400 + 2000 * power });
      voice(220 + 220 * power, { type: 'sine', dur: 0.3, vol: 0.08, glide: 2, toWet: false });
    },
    crash() {
      voice(110, { type: 'sine', dur: 0.45, vol: 0.35, glide: 0.4, toWet: false });
      noise({ dur: 0.3, vol: 0.18, from: 1200, to: 200, type: 'lowpass' });
    },
    fizzle() {
      voice(330, { type: 'triangle', dur: 0.35, vol: 0.07, glide: 0.6, toWet: false });
    },
    win() {
      [0, 4, 7, 12, 16].forEach((s, i) => voice(523.25 * 2 ** (s / 12), { type: 'triangle', at: i * 0.09, dur: 0.9, vol: 0.14 }));
    },
    lose() {
      [7, 4, 0].forEach((s, i) => voice(261.63 * 2 ** (s / 12), { type: 'sine', at: i * 0.16, dur: 0.6, vol: 0.12 }));
    },
    click() {
      voice(880, { type: 'sine', dur: 0.06, vol: 0.05, toWet: false });
    },
  };
}
