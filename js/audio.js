/* TypeDrive City v0.8 — procedural Web Audio sound system (no audio files needed) */
import { LS } from './config.js';

let ctx = null, master = null, sfxBus = null, engineBus = null;
let engineOsc = null, engineOsc2 = null, engineGain = null, engineFilter = null;
let noiseBuf = null, ambGain = null, ambSrc = null;
let enabled = LS.get('tdcSound', '1') === '1';
let volume = Number(LS.get('tdcVolume', '0.7'));
let ready = false;

function makeNoise(){
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/* must be called from a click/keypress; browsers block sound before that */
export function unlock(){
  if (ready) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  engineBus = ctx.createGain(); engineBus.gain.value = 0; engineBus.connect(master);
  noiseBuf = makeNoise();

  engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
  engineOsc2 = ctx.createOscillator(); engineOsc2.type = 'square'; engineOsc2.frequency.value = 110;
  engineFilter = ctx.createBiquadFilter(); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 400;
  engineGain = ctx.createGain(); engineGain.gain.value = 0.18;
  const g2 = ctx.createGain(); g2.gain.value = 0.06;
  engineOsc.connect(engineFilter); engineOsc2.connect(g2); g2.connect(engineFilter);
  engineFilter.connect(engineGain); engineGain.connect(engineBus);
  engineOsc.start(); engineOsc2.start();

  /* soft city ambience: filtered noise */
  ambSrc = ctx.createBufferSource(); ambSrc.buffer = noiseBuf; ambSrc.loop = true;
  const af = ctx.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 260;
  ambGain = ctx.createGain(); ambGain.gain.value = 0;
  ambSrc.connect(af); af.connect(ambGain); ambGain.connect(master);
  ambSrc.start();

  ready = true;
  applyVolume();
}

function applyVolume(){
  if (!ready) return;
  master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.05);
}
export function setEnabled(on){ enabled = !!on; LS.set('tdcSound', enabled ? '1' : '0'); applyVolume(); }
export function setVolume(v){ volume = Math.max(0, Math.min(1, v)); LS.set('tdcVolume', volume); applyVolume(); }
export function isEnabled(){ return enabled; }
export function getVolume(){ return volume; }

/* driving loop, call every frame */
export function updateEngine(speed, maxSpeed, boosting, running){
  if (!ready) return;
  const t = ctx.currentTime;
  const r = Math.min(1, speed / Math.max(1, maxSpeed));
  const target = running ? 0.55 + r * 0.45 : 0;
  engineBus.gain.setTargetAtTime(target * 0.5, t, 0.12);
  const base = 48 + r * 120 + (boosting ? 25 : 0);
  engineOsc.frequency.setTargetAtTime(base, t, 0.08);
  engineOsc2.frequency.setTargetAtTime(base * 2.01, t, 0.08);
  engineFilter.frequency.setTargetAtTime(300 + r * 1400 + (boosting ? 600 : 0), t, 0.1);
  ambGain.gain.setTargetAtTime(running ? 0.05 : 0.0, t, 0.5);
}

/* tone helper */
function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, when = 0){
  if (!ready || !enabled) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(sfxBus);
  o.start(t); o.stop(t + dur + 0.02);
}
function burst(dur, vol = 0.4, filterHz = 1200, type = 'lowpass'){
  if (!ready || !enabled) return;
  const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterHz;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfxBus);
  s.start(t); s.stop(t + dur + 0.02);
}

/* game events */
export const sfx = {
  key(){ tone(1800, 0.04, 'square', 0.06); },
  word(){ tone(660, 0.08, 'triangle', 0.22); tone(990, 0.12, 'triangle', 0.2, null, 0.06); },
  wrong(){ tone(160, 0.18, 'sawtooth', 0.18, 90); },
  crash(){ burst(0.35, 0.6, 500); tone(70, 0.3, 'sine', 0.5, 35); },
  boost(){ burst(0.45, 0.25, 2500, 'bandpass'); tone(300, 0.4, 'sine', 0.18, 900); },
  brake(){ burst(0.25, 0.18, 900, 'highpass'); },
  mission(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.22, null, i * 0.08)); },
  levelUp(){ [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.14, null, i * 0.09)); },
  warn(){ tone(880, 0.09, 'square', 0.12); tone(880, 0.09, 'square', 0.12, null, 0.16); },
  violation(){ tone(220, 0.35, 'sawtooth', 0.25, 110); burst(0.2, 0.2, 700); },
  count(){ tone(440, 0.12, 'square', 0.2); },
  go(){ tone(880, 0.35, 'square', 0.25); },
  win(){ [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.24, null, i * 0.1)); },
  lose(){ [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.14, null, i * 0.16)); },
  click(){ tone(1200, 0.05, 'sine', 0.1); }
};