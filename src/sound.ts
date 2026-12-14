// All sounds are made in code with the Web Audio API, so there are no audio files.
// The audio context starts on the first tap, which browsers require.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;
let rumble: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.05);
  if (m) stopSpeech();
}

export function isMuted() {
  return muted;
}

/** Call from a tap or click handler. */
export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.15) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(master);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, freq: number, q: number, vol: number) {
  if (!ctx || !master || !noiseBuf) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + dur * 0.15);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(master);
  src.start(start, Math.random());
  src.stop(start + dur + 0.05);
}

export function countBeep(final: boolean) {
  if (!ctx) return;
  tone(final ? 880 : 440, ctx.currentTime, final ? 0.5 : 0.18, 'square', 0.12);
}

export function gateClack() {
  if (!ctx) return;
  noise(ctx.currentTime, 0.12, 1800, 2, 0.5);
  tone(140, ctx.currentTime, 0.1, 'triangle', 0.3);
}

export function startRumble() {
  if (!ctx || !master || !noiseBuf || rumble) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 200;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  rumble = { src, gain, filter };
}

/** speed01 from 0 (stopped) to 1 (top speed). */
export function setRumble(speed01: number) {
  if (!ctx || !rumble) return;
  const t = ctx.currentTime;
  rumble.gain.gain.setTargetAtTime(0.35 * Math.min(1, speed01), t, 0.05);
  rumble.filter.frequency.setTargetAtTime(150 + 700 * speed01, t, 0.05);
}

export function stopRumble() {
  if (!ctx || !rumble) return;
  const r = rumble;
  rumble = null;
  r.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  r.src.stop(ctx.currentTime + 0.5);
}

export function cheer(big: boolean) {
  if (!ctx) return;
  const t = ctx.currentTime;
  noise(t, big ? 2.6 : 1.6, 1200, 0.6, big ? 0.35 : 0.2);
  noise(t + 0.1, big ? 2.4 : 1.4, 2500, 0.8, big ? 0.2 : 0.1);
  // Claps.
  for (let i = 0; i < (big ? 18 : 8); i++) noise(t + Math.random() * 1.8, 0.05, 2200 + Math.random() * 800, 3, 0.25);
}

export function fanfare() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.1;
  [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.13, i === 3 ? 0.6 : 0.16, 'triangle', 0.18));
}

export function click() {
  if (!ctx) return;
  tone(660, ctx.currentTime, 0.05, 'sine', 0.08);
}

// ---- Speech (announcer and spoken hints). Optional: silently skipped where unsupported. ----
export function say(text: string, opts: { rate?: number; pitch?: number } = {}) {
  if (muted) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = opts.rate ?? 1.05;
    u.pitch = opts.pitch ?? 1.1;
    synth.speak(u);
  } catch {
    // ignore
  }
}

export function stopSpeech() {
  try {
    window.speechSynthesis?.cancel();
  } catch {
    // ignore
  }
}
