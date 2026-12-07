/* TypeDrive City v0.9 — procedural Web Audio, quieter and smoother engine */
import { LS } from './config.js';

let ctx = null, master = null, sfxBus = null, engineBus = null;
let oscSub = null, oscMain = null, oscSaw = null, engFilter = null, engShelf = null;
let noiseBuf = null, ambGain = null;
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

export function unlock(){
  if (ready) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  engineBus = ctx.createGain(); engineBus.gain.value = 0;
  noiseBuf = makeNoise();

  /* warm engine: sine sub + triangle fundamental + a quiet saw for texture */
  engShelf = ctx.createBiquadFilter(); engShelf.type = 'highshelf';
  engShelf.frequency.value = 1100; engShelf.gain.value = -16;
  engFilter = ctx.createBiquadFilter(); engFilter.type = 'lowpass';
  engFilter.frequency.value = 260; engFilter.Q.value = 0.6;

  oscSub = ctx.createOscillator(); oscSub.type = 'sine'; oscSub.frequency.value = 26;
  const gSub = ctx.createGain(); gSub.gain.value = 0.5;
  oscMain = ctx.createOscillator(); oscMain.type = 'triangle'; oscMain.frequency.value = 52;
  const gMain = ctx.createGain(); gMain.gain.value = 0.34;
  oscSaw = ctx.createOscillator(); oscSaw.type = 'sawtooth'; oscSaw.frequency.value = 52;
  const gSaw = ctx.createGain(); gSaw.gain.value = 0.07;

  oscSub.connect(gSub); oscMain.connect(gMain); oscSaw.connect(gSaw);
  gSub.connect(engFilter); gMain.connect(engFilter); gSaw.connect(engFilter);
  engFilter.connect(engShelf); engShelf.connect(engineBus); engineBus.connect(master);
  oscSub.start(); oscMain.start(); oscSaw.start();

  /* barely-there city bed */
  const ambSrc = ctx.createBufferSource(); ambSrc.buffer = noiseBuf; ambSrc.loop = true;
  const af = ctx.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 190;
  ambGain = ctx.createGain(); ambGain.gain.value = 0;
  ambSrc.connect(af); af.connect(ambGain); ambGain.connect(master);
  ambSrc.start();

  ready = true; applyVolume();
}

function applyVolume(){
  if (!ready) return;
  master.gain.setTargetAtTime(enabled ? volume : 0, ctx.currentTime, 0.05);
}
export function setEnabled(on){ enabled = !!on; LS.set('tdcSound', enabled ? '1' : '0'); applyVolume(); }
export function setVolume(v){ volume = Math.max(0, Math.min(1, v)); LS.set('tdcVolume', volume); applyVolume(); }
export function isEnabled(){ return enabled; }
export function getVolume(){ return volume; }

export function updateEngine(speed, maxSpeed, boosting, running){
  if (!ready) return;
  const t = ctx.currentTime;
  const r = Math.min(1, speed / Math.max(1, maxSpeed));
  /* quieter overall: peak engine bus gain is now 0.26 instead of 0.5 */
  engineBus.gain.setTargetAtTime(running ? 0.11 + r * 0.15 : 0, t, 0.18);
  const base = 34 + r * 74 + (boosting ? 14 : 0);
  oscSub.frequency.setTargetAtTime(base * 0.5, t, 0.14);
  oscMain.frequency.setTargetAtTime(base, t, 0.12);
  oscSaw.frequency.setTargetAtTime(base * 1.005, t, 0.12);
  engFilter.frequency.setTargetAtTime(210 + r * 620 + (boosting ? 220 : 0), t, 0.16);
  ambGain.gain.setTargetAtTime(running ? 0.022 : 0, t, 0.6);
}

function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, when = 0){
  if (!ready || !enabled || vol <= 0.0005) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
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

export const sfx = {
  key(){ tone(1500, 0.035, 'sine', 0.05); },
  word(){ tone(620, 0.07, 'triangle', 0.16); tone(930, 0.1, 'triangle', 0.13, null, 0.055); },
  wrong(){ tone(150, 0.16, 'triangle', 0.14, 95); },
  crash(){ burst(0.32, 0.45, 420); tone(64, 0.28, 'sine', 0.38, 34); },
  boost(){ burst(0.4, 0.16, 2200, 'bandpass'); tone(280, 0.36, 'sine', 0.13, 820); },
  brake(){ burst(0.22, 0.12, 820, 'highpass'); },
  mission(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'triangle', 0.17, null, i * 0.075)); },
  levelUp(){ [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.13, null, i * 0.085)); },
  warn(){ tone(820, 0.08, 'square', 0.1); tone(820, 0.08, 'square', 0.1, null, 0.15); },
  violation(){ tone(210, 0.3, 'triangle', 0.2, 108); burst(0.18, 0.15, 620); },
  count(){ tone(430, 0.11, 'triangle', 0.17); },
  go(){ tone(860, 0.32, 'triangle', 0.22); },
  win(){ [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.23, 'triangle', 0.19, null, i * 0.095)); },
  lose(){ [392, 349, 311, 262].forEach((f, i) => tone(f, 0.28, 'triangle', 0.12, null, i * 0.15)); },
  click(){ tone(1100, 0.045, 'sine', 0.08); }
};