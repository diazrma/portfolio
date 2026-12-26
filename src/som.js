let ac, mestre, ligado = true, o1, o2, filtro, ganho, vento, gV, gE;
function ctx() {
  if (!ac) { ac = new AudioContext(); mestre = ac.createGain(); mestre.gain.value = ligado ? .55 : 0; const c = ac.createDynamicsCompressor(); mestre.connect(c).connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume(); return ac;
}
export function alterna() { ligado = !ligado; ctx(); mestre.gain.value = ligado ? .55 : 0; return ligado; }
export function bip(f) { const a = ctx(), o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.05, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .1); o.connect(g).connect(mestre); o.start(); o.stop(a.currentTime + .11); }
const ruido = s => { const n = ac.sampleRate * s, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; };
export function motor() {
  ctx(); if (o1) return; filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; ganho = ac.createGain(); ganho.gain.value = 0; const g2 = ac.createGain(); g2.gain.value = .6;
  o1 = ac.createOscillator(); o1.type = 'sawtooth'; o2 = ac.createOscillator(); o2.type = 'square'; o1.connect(filtro); o2.connect(g2).connect(filtro); filtro.connect(ganho).connect(mestre); o1.start(); o2.start();
  vento = ac.createBufferSource(); vento.buffer = ruido(2); vento.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = .4; gV = ac.createGain(); gV.gain.value = 0; const fe = ac.createBiquadFilter(); fe.type = 'highpass'; fe.frequency.value = 4500; gE = ac.createGain(); gE.gain.value = 0; vento.connect(f).connect(gV).connect(mestre); vento.connect(fe).connect(gE).connect(mestre); vento.start();
}
export function giro(mph, anda, el) {
  if (!o1) return; const n = ac.currentTime, m = [0, 24, 46, 68, 200], i = m.findIndex((v, k) => mph < m[k + 1]), r = (mph - m[i]) / (Math.min(m[i + 1], 95) - m[i]), h = 38 + r * 62 + i * 9;
  o1.frequency.setTargetAtTime(h, n, .04); o2.frequency.setTargetAtTime(h * .5, n, .04); filtro.frequency.setTargetAtTime(220 + r * 700 + mph * 5, n, .05); ganho.gain.setTargetAtTime(anda && mph > .5 ? .2 : 0, n, .08); gV.gain.setTargetAtTime(anda ? mph / 88 * .22 : 0, n, .1); gE.gain.setTargetAtTime(el * (Math.random() < .5 ? .16 : .02), n, .01);
}
export function estrondo(v, d) {
  if (!ac) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime; s.buffer = ruido(d); f.type = 'lowpass'; f.frequency.setValueAtTime(3500, n); f.frequency.exponentialRampToValueAtTime(60, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); s.connect(f).connect(g).connect(mestre); s.start();
  const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(110, n); o.frequency.exponentialRampToValueAtTime(28, n + .7); h.gain.setValueAtTime(v, n); h.gain.exponentialRampToValueAtTime(.001, n + .9); o.connect(h).connect(mestre); o.start(); o.stop(n + 1);
}
