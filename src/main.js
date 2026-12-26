import './skills.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { carregaCarro } from './carro.js';
import { criaNoite, criaEfeitos, buscaCeu, montaEpoca, esquece, ALTURA } from './mundo.js';
import * as som from './som.js';

const $ = id => document.getElementById(id), corpoDoc = document.body;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const { lerp, clamp, damp, smoothstep } = THREE.MathUtils;

/* ---------- datas e épocas ---------- */
const MES = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'], p2 = n => String(n).padStart(2, '0');
const D = (d, m, y, h, min) => ({ d, m, y, h, min }), igual = (a, b) => ['d','m','y','h','min'].every(k => a[k] === b[k]);
const agora = () => { const n = new Date(); return D(n.getDate(), n.getMonth() + 1, n.getFullYear(), n.getHours(), n.getMinutes()); };
const texto = t => `${p2(t.d)} ${MES[t.m - 1]} ${String(t.y).padStart(4, '0')} ${p2(t.h)}:${p2(t.min)}`;
const GH = 'https://github.com/diazrma';
/* paradas da carreira: data de criação de cada repositório, no horário de Brasília */
const EP = {
  inicio: { chip: 'Início no GitHub', t: D(23, 10, 2013, 14, 55), nome: 'Onde tudo começa', txt: 'Crio minha conta no GitHub. Ainda era tudo mato.', link: GH, ceu: 'forest_slope', u: .62, sol: 2.2, exp: .95 },
  mcache: { chip: 'mcacheclean', t: D(9, 9, 2021, 23, 42), nome: 'mcacheclean', txt: 'Limpar o cache do Magento na mão cansa. Virou extensão de VS Code com atalho de teclado.', link: GH + '/mcacheclean', ceu: 'goegap', u: .25, sol: 3, exp: .72, sombra: .62 },
  review: { chip: 'm2codereview', t: D(13, 4, 2023, 22, 58), nome: 'm2codereview', txt: 'Análise de qualidade de código Magento 2 direto no editor.', link: GH + '/m2codereview', ceu: 'lot_02', u: .4, sol: .8, exp: 1, sombra: .35 },
  scanner: { chip: 'DevHelper', t: D(27, 6, 2025, 15, 23), nome: 'DevHelperCodeScanner', txt: 'Um comando varre o app/code e aponta as más práticas antes do code review.', link: GH + '/DevHelperCodeScanner', ceu: 'modern_evening_street', u: .58, sol: .7, exp: 1, sombra: .3 },
  cartao: { chip: 'Card Scanner', t: D(9, 10, 2026, 22, 34), nome: 'Magento 2 Card Scanner', txt: 'O cliente aponta a câmera e o checkout preenche os dados do cartão. Publicado no Packagist.', link: GH + '/magento2-card-scanner', ceu: 'pretville_street', u: .29, sol: 2, exp: .85 },
  panda: { chip: 'Panda QA', t: D(26, 10, 2026, 17, 26), nome: 'Panda QA Recorder', txt: 'Grava e repete testes de front, e explica por que falharam. Daqui o carro já sai voando.', link: GH + '/panda-qa-recorder', ceu: 'shanghai_bund', u: .5, sol: .3, exp: .9, sombra: .25, voa: true, bloom: .3 },
  hoje: { chip: 'Presente', t: null, nome: 'Hoje', txt: 'A próxima parada pode ser o seu projeto.', link: '#contato', ceu: 'modern_buildings_night', u: .5, sol: .3, exp: .8, sombra: .3, voa: true, bloom: .25 },
  raio: { chip: 'Noite do raio', t: D(12, 11, 1955, 22, 4), nome: 'Você achou o desvio', txt: 'Nada meu aconteceu aqui. Mas um raio vai cair na torre às 22:04.', ceu: 'rathaus', u: .27, sol: .2, exp: .8, sombra: .3, brilho: .17, chuva: true, vista: { h: .6, y: 1.75, r: 6.6, fov: 60 } }
};
const epoca = t => Object.keys(EP).find(k => EP[k].t && igual(EP[k].t, t)) || 'hoje';
let destino = EP.inicio.t, presente = agora(), partida = D(26, 10, 1985, 1, 20);

/* ---------- cena ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('cv'), powerPreference: 'high-performance', antialias: false });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true;
const cena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .05, 700);
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .7, 1.05);
const lente = new ShaderPass({ uniforms: { tDiffuse: { value: null }, b: { value: 0 }, f: { value: 0 }, t: { value: 0 }, e: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float b,f,t,e;varying vec2 v;void main(){vec2 d=v-.5;float r=dot(d,d);vec3 c=vec3(0.);
  if(b>.001){for(int i=0;i<10;i++){float k=float(i)/10.;c+=texture2D(tDiffuse,v-d*k*b*smoothstep(.01,.4,r)).rgb;}c/=10.;}else c=texture2D(tDiffuse,v).rgb;
  float ca=.0016+b*.012;c.r=mix(c.r,texture2D(tDiffuse,v+d*ca*r*4.).r,.6);c.b=mix(c.b,texture2D(tDiffuse,v-d*ca*r*4.).b,.6);
  c*=1.-r*.75;float g=fract(sin(dot(gl_FragCoord.xy+mod(t,7.)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=g*.018*(c+.05);
  c=mix(c,vec3(0.),e);c+=vec3(.82,.93,1.)*f*f*9.;gl_FragColor=vec4(c,1.);}` });
comp.addPass(new RenderPass(cena, cam)); comp.addPass(bloom); comp.addPass(lente); comp.addPass(new OutputPass());

const NIVEIS = [1.5, 1.2, 1, .8, .62, .48]; let nivel = 0, larg = 1, alt = 1;
function mede() {
  larg = innerWidth; alt = innerHeight; const pr = Math.min(devicePixelRatio || 1, NIVEIS[nivel]) * (nivel > 2 ? Math.min(1, 1.1) : 1);
  renderer.setPixelRatio(pr); renderer.setSize(larg, alt, false); comp.setPixelRatio(pr); comp.setSize(larg, alt); cam.aspect = larg / alt;
  if (noite) noite.chao.getRenderTarget().setSize(...(nivel < 2 ? [1024, 576] : nivel < 4 ? [768, 432] : [512, 288]));
}
let carro, noite, fx, ep = null, epNome = null;
const usaNoite = () => { off = 5; ep && (cena.remove(ep.grupo), ep.solta(), esquece(EP[epNome].ceu), ep = null, epNome = null); noite.grupo.visible = true; cena.environment = noite.env; cena.environmentIntensity = 1; cena.environmentRotation.set(0, 0, 0); renderer.toneMappingExposure = 1; bloom.strength = .42; bloom.threshold = 1.05; carro.est.voo = 0; fx.chuva.visible = false; fx.raio.visible = false; };
function usaEpoca(k, tex) {
  if (ep) usaNoite();
  const c = EP[k]; ep = montaEpoca(renderer, tex, c); epNome = k; cena.add(ep.grupo); noite.grupo.visible = false; cena.environment = ep.env; cena.environmentIntensity = c.brilho || 1; cena.environmentRotation.set(0, ep.rot, 0);
  renderer.toneMappingExposure = c.exp; bloom.strength = c.bloom || .12; bloom.threshold = 2.2; fx.chuva.visible = !!c.chuva; proxRaio = 2.5;
}

/* ---------- câmera ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CENAS = [
  { a: .66, r: 6.7, h: .85, o: V(0, .56, 0), fov: 32, lado: -.19 },
  { a: 1.571, r: 7.6, h: .72, o: V(0, .56, 0), fov: 32, lado: -.17 },
  { a: 1.02, r: 6.4, h: 1.25, o: V(0, .78, 0), fov: 34, lado: .21, porta: 1 },
  { a: .1, r: 1.02, h: .93, o: V(0, .765, -.66), fov: 36, lado: -.16, porta: 1 },
  { a: 2.62, r: 4.9, h: 1.75, o: V(0, .8, -.9), fov: 32, lado: .21 },
  { a: .656, r: 7.6, h: 1.1, o: V(0, .3, 0), fov: 34, lado: 0 },
  { a: 2.55, r: 7.4, h: .75, o: V(0, .56, 0), fov: 34, lado: -.18 }
], CHEGADA = { a: .656, r: 5.9, h: ALTURA, o: V(0, .42, 0), fov: 46, lado: 0 };
const chegada = () => { const c = EP[epNome], v = c.vista; return v ? { ...CHEGADA, h: v.h, r: v.r, fov: v.fov, o: V(0, v.y, 0) } : c.voa ? { ...CHEGADA, o: V(0, .85, 0) } : CHEGADA; };
const olho = V(0, 1, 7), mira = V(0, .5, 0); let giroY = 0, giroX = 0, vGiro = 0, ladoAtual = 0, corte = false, subida = 0;
const secoes = [...document.querySelectorAll('[data-cena]')], projetos = $('projetos'), ULT = secoes.length - 1;
const naViagem = () => Math.abs(secoes[5].getBoundingClientRect().top) < innerHeight * .4;
function rolagem() { const y = scrollY; for (let i = 0; i < ULT; i++) { const a = secoes[i].offsetTop, b = secoes[i + 1].offsetTop; if (y < b) return i + Math.max(0, y - a) / (b - a); } return ULT; }
function camera(dt, t) {
  if (fase === 'pista' && mph > 1 || fase === 'salto') {
    const s = fase === 'salto' ? SALTO : mph < 26 ? 0 : mph < 48 ? 1 : mph < 66 ? 2 : 3, k = mph / 88, P = [
      [V(2.6 - k, .42, 5.2), V(0, .55, 0), 38], [V(2.15, .4, 2.3 - k * 1.5), V(.7, .42, -.4), 42], [V(-.9, 1.05, -5.6 + k), V(0, .7, 4), 44], [V(1.7 - k * .5, .3, 5.7), V(0, .62, 0), 46], [V(1.9, .55, -6.8), V(-.15, .75, 3), 42]][s];
    olho.copy(P[0]); mira.copy(P[1]); cam.fov = P[2]; ladoAtual = 0;
    const tr = calmo ? 0 : k * k * .022; olho.x += Math.sin(t * 41) * tr; olho.y += Math.sin(t * 53) * tr; corte = true;
  } else {
    const q = rolagem(), i = Math.min(ULT - 1, Math.floor(q)), u = q >= ULT ? 1 : smoothstep(q - i, .25, .95), qual = n => n === 5 && ep ? chegada() : CENAS[n], A = qual(i), B = qual(i + 1), m = k => lerp(A[k] || 0, B[k] || 0, u);
    const livre = !toque; if (livre) { giroY += vGiro * dt; vGiro = damp(vGiro, 0, 3, dt); if (!naViagem()) { giroY = damp(giroY, 0, 1.2, dt); giroX = damp(giroX, 0, 1.2, dt); } }
    const ret = cam.aspect < 1.2 ? clamp(1.5 / cam.aspect, 1, 2.3) : 1, a = m('a') + giroY, dentro = m('r') < 3, r = m('r') * (dentro ? 1 : ret);
    const o = A.o.clone().lerp(B.o, u), h = clamp(m('h') - o.y + giroX, -.25, dentro ? .5 : 5);
    if (naViagem() && !calmo && livre) giroY += dt * .025;
    const alvo = V(Math.sin(a) * r, h, Math.cos(a) * r).add(o); alvo.y = Math.max(.14, alvo.y); if (carro.grupo.position.z < -.1) o.z += carro.grupo.position.z * .25;
    const s = corte ? 1 : 1 - Math.exp(-dt * 7); olho.lerp(alvo, s); mira.lerp(o, s); cam.fov = lerp(cam.fov, m('fov'), s); ladoAtual = lerp(ladoAtual, m('lado'), s); corte = false;
    carro.est.porta = damp(carro.est.porta, smoothstep(m('porta'), .15, .75), 5, dt);
    let atual = ''; for (const e of document.querySelectorAll('main>section')) if (e.offsetTop <= scrollY + alt * .5) atual = e.id;
    document.querySelectorAll('nav a').forEach((x, n) => x.classList.toggle('on', x.hash === '#' + atual));
  }
  subida = fase === 'livre' ? damp(subida, .13 * smoothstep(rolagem(), 4.3, 5) * (1 - smoothstep(rolagem(), 5.2, 5.9)), 5, dt) : fase === 'chegada' ? damp(subida, .13, 2, dt) : 0;
  cam.position.copy(olho); cam.lookAt(mira);
  if (ep) { const x = Math.sin(.656) * 5.9, z = Math.cos(.656) * 5.9; ep.sky.position.x = x + (olho.x - x) * .7; ep.sky.position.z = z + (olho.z - z) * .7; }
  if (larg / alt > 1.2) cam.setViewOffset(larg, alt, ladoAtual * larg, subida * alt, larg, alt); else cam.setViewOffset(larg, alt, 0, (naViagem() ? .1 : .16) * alt * (fase === 'livre' ? 1 : 0), larg, alt);
  cam.updateProjectionMatrix();
}
let toque = null;
addEventListener('pointerdown', e => { if (e.target.closest('a,button,.painel,.solido,footer') || fase !== 'livre' || e.button) return; toque = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!toque) return; const dx = e.clientX - toque.x, dy = e.clientY - toque.y; giroY -= dx * .006; vGiro = -dx * .12; if (e.pointerType === 'mouse') giroX = clamp(giroX + dy * .01, -1, 3.4); toque = { x: e.clientX, y: e.clientY }; });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => toque = null);

/* ---------- painel ---------- */
$('circuitos').innerHTML = [['destino', 'Destino'], ['presente', 'Tempo presente'], ['partida', 'Última partida']].map(([k, n]) => `<div class="lin"><span>${n}</span><div class="seg ${k}" id="t_${k}"></div></div>`).join('');
const msg = s => $('msg').textContent = s, PRONTO = 'Destino marcado. Segure o botão, ou a barra de espaço, até 88.';
function painel() {
  const l = [texto(destino), texto(presente), texto(partida)]; ['destino', 'presente', 'partida'].forEach((k, i) => $('t_' + k).textContent = l[i]); carro && carro.visor(l);
  [...$('chips').children].forEach((b, i) => b.setAttribute('aria-pressed', epoca(destino) === Object.keys(EP)[i]));
}
function marca(t) { destino = t; painel(); msg(PRONTO); som.bip(880); if (carro && !(ep && EP[epNome].ceu === EP[epoca(t)].ceu)) buscaCeu(EP[epoca(t)].ceu).catch(() => {}); }
Object.values(EP).forEach(({ chip, t }) => { const e = document.createElement('button'); e.type = 'button'; e.innerHTML = `<b>${t ? `${t.d} ${MES[t.m - 1].toLowerCase()} ${t.y}` : 'Hoje'}</b><span>${chip}</span>`; e.onclick = v => { if (fase === 'livre') marca(t || agora()); if (v.detail) e.blur(); }; $('chips').append(e); });
document.querySelector('[data-ir]').addEventListener('click', () => { if (fase === 'livre' && ep) usaNoite(); });
$('som').onclick = e => { const l = som.alterna(); $('som').textContent = l ? 'Som ligado' : 'Som desligado'; $('som').setAttribute('aria-pressed', l); if (e.detail) $('som').blur(); };

/* ---------- viagem ---------- */
let fase = 'livre', tF = 0, mph = 0, pisando = false, off = 0, fogo = 0, escuro = 0, clarao = 0, pronto = null, proxRaio = 0, raioT = 0; const SALTO = 4;
function pisa(v) {
  if (v) {
    if (fase === 'pista') { pisando = true; return; }
    if (fase !== 'livre' || !carro) return;
    if (!naViagem()) return; if (epoca(destino) === 'hoje') destino = agora(); if (igual(destino, presente) || epoca(destino) === epoca(presente)) return msg('Você já está nessa parada. Escolha outra data.');
    som.motor(); fase = 'pista'; tF = 0; escuro = 1; usaNoite(); carro.est.porta = 0; carro.est.gelo = 0; fogo = 0; corpoDoc.classList.add('rodando'); pronto = null; const k = epoca(destino); buscaCeu(EP[k].ceu).then(x => pronto = x, () => pronto = 'erro');
    presente.pista = true;
  }
  pisando = v;
}
const ir = $('ir'); ir.addEventListener('pointerdown', e => { ir.setPointerCapture(e.pointerId); pisa(true); }); for (const n of ['pointerup', 'pointercancel']) ir.addEventListener(n, () => pisa(false)); ir.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => pisando && pisa(false));
addEventListener('keydown', e => { const b = e.target.closest('button,a,input'); if (e.code === 'Space' && (!b || b === ir) && naViagem() || e.key === 'Enter' && b === ir) { e.preventDefault(); if (!e.repeat) pisa(true); } });
addEventListener('keyup', e => { if ((e.code === 'Space' || e.key === 'Enter') && pisando) pisa(false); });
const placa = () => { const e = EP[epoca(presente)], l = $('epLink'); $('epNome').textContent = `${e.nome}, ${presente.y}`; $('epTxt').textContent = e.txt; l.hidden = !e.link; if (e.link) { l.href = e.link; const f = e.link[0] !== '#'; l.textContent = f ? 'Abrir no GitHub' : 'Falar comigo'; f ? l.target = '_blank' : l.removeAttribute('target'); } };
/* a página não rola no meio do salto */
addEventListener('wheel', e => { if (fase !== 'livre') e.preventDefault(); }, { passive: false });
function passo(dt, t) {
  tF += dt; escuro = Math.max(0, escuro - dt * 2.4); let vel = mph * .447, eletric = 0, ini = -30, fim = -2.2, vapor = 0;
  if (fase === 'pista') {
    mph = pisando ? Math.min(88, mph + dt * (11 + mph * .07)) : Math.max(0, mph - dt * 24); eletric = clamp((mph - 58) / 28, 0, 1); off += vel * dt;
    if (mph >= 88) { fase = 'salto'; bloom.strength = .2; tF = 0; pisando = false; clarao = 1; som.estrondo(1, 2.4); fogo = 1; carro.grupo.visible = false; }
    else if (!pisando && mph <= 0) { fase = 'livre'; corpoDoc.classList.remove('rodando'); msg('Faltou velocidade. Segure até chegar em 88.'); }
  } else if (fase === 'salto') {
    vel = 0; fim = 13; ini = -20; clarao = Math.max(0, 1 - tF / .8); fogo = clamp(1.25 - tF * .16, 0, 1);
    if (tF > 2.6 && pronto) {
      if (pronto === 'erro') { fase = 'livre'; mph = 0; carro.grupo.visible = true; corpoDoc.classList.remove('rodando'); msg('O cenário dessa época não carregou. Confira se o servidor está ligado.'); }
      else { delete presente.pista; partida = presente; presente = { ...destino }; const k = epoca(presente); usaEpoca(k, pronto); carro.est.voo = EP[k].voa ? 1 : 0; carro.grupo.visible = true; carro.est.gelo = 1; giroY = giroX = vGiro = 0; corte = true; fase = 'chegada'; tF = 0; clarao = 1; som.estrondo(.8, 1.6); painel(); placa(); ult = 0; }
    }
  } else if (fase === 'chegada') {
    const u = clamp(tF / 2.6, 0, 1), z = -34 * Math.pow(1 - u, 2.6); vel = (z - carro.grupo.position.z) / Math.max(dt, .001); if (tF < .1) vel = 30; carro.grupo.position.z = z; mph = 62 * Math.pow(1 - u, 1.6); clarao = Math.max(0, 1 - tF / .7); fogo = 1; fim = z - 1.9; ini = -29; vapor = 1;
    if (EP[epNome].voa) fogo = 0; if (u >= 1) { fase = 'livre'; mph = 0; carro.grupo.position.z = 0; corpoDoc.classList.remove('rodando'); msg('Chegamos. Arraste para olhar em volta e escolha o próximo destino.'); }
  } else { vel = 0; mph = 0; fogo = Math.max(0, fogo - dt * .16); vapor = carro.est.gelo; carro.est.gelo = Math.max(0, carro.est.gelo - dt * .11); }
  noite.move(off); const U = noite.U, vis = carro.grupo.visible ? 1 : 0; U.azul.value = eletric; U.fogo.value = fase === 'salto' ? fogo : 0; U.farol.value = vis; U.sombra.value = vis; U.estudio.value = damp(U.estudio.value, fase === 'livre' ? 1 : .12, 3, dt); if (!ep) cena.environmentIntensity = lerp(.45, 1, U.estudio.value);
  if (ep) { ep.segue(carro.grupo.position.z, carro.est.voo); if (EP[epNome].chuva) { raioT = Math.max(0, raioT - dt); if (t > proxRaio) { if (proxRaio > 5) { raioT = .45; const a = Math.atan2(-.78, -.6); fx.caiRaio({ x: Math.cos(a), z: Math.sin(a) }); som.estrondo(.5, 2.6); } proxRaio = t + 5 + Math.random() * 4; } fx.raio.visible = raioT > .12; const b = calmo ? 0 : raioT * 1.1; ep.brilho.value = .17 + b * 2; cena.environmentIntensity = .22 + b * 3; } }
  carro.anda(dt, t, vel, fase === 'salto' ? 88 : mph); fx.anda(dt, t, { eletric, fogo, ini, fim, vapor, z: carro.grupo.position.z });
  lente.uniforms.b.value = calmo ? 0 : fase === 'pista' ? Math.pow(mph / 88, 2) * .16 : clarao * .12; lente.uniforms.f.value = clarao * (calmo ? .25 : 1); lente.uniforms.t.value = t; lente.uniforms.e.value = escuro;
  som.giro(fase === 'salto' ? 0 : mph, fase === 'pista' || fase === 'chegada', eletric);
  const n = Math.floor(mph); if (n !== nM) { nM = n; $('mph').textContent = p2(n); $('barra').style.transform = `scaleX(${n / 88})`; }
}
let nM = -1, ult = 0, soma = 0, quadros = 0;
function laco(ms) {
  requestAnimationFrame(laco); const bruto = ult ? ms - ult : 16; ult = ms; const dt = Math.min(.05, bruto / 1000), t = ms / 1000;
  /* baixa a resolução sozinho se a placa não der conta */
  if (bruto < 250) { soma += bruto; if (++quadros === 45) { const m = soma / 45; if (m > 27 && nivel < NIVEIS.length - 1) { nivel++; while (NIVEIS[nivel] >= devicePixelRatio && nivel < NIVEIS.length - 1) nivel++; mede(); } soma = quadros = 0; window.fps = 1000 / m; } }
  passo(dt, t); camera(dt, t);
  const r = projetos.getBoundingClientRect(); if (r.top > 0 || r.bottom < alt) comp.render(dt); else soma = quadros = 0;
}

/* ---------- partida ---------- */
(async () => {
  painel(); msg(PRONTO);
  try {
    if (innerWidth < 700) nivel = 1;
    await document.fonts.load('20px Seg'); [noite, carro] = await Promise.all([criaNoite(renderer), carregaCarro(() => {})]); fx = criaEfeitos(); cena.add(noite.grupo, carro.grupo, fx.grupo);
    painel(); usaNoite(); mede(); addEventListener('resize', mede); passo(.016, 0); corte = true; camera(.016, 0); comp.render(); requestAnimationFrame(laco); corpoDoc.classList.add('pronto');
  } catch (e) { console.error(e); corpoDoc.classList.add('sem3d'); msg('O 3D não abriu neste navegador. Os projetos estão logo acima.'); }
})();
