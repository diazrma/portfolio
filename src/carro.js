import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const std = o => new THREE.MeshStandardMaterial(o);
export const M = {
  aco: new THREE.MeshPhysicalMaterial({ color: 0xa3a5a7, metalness: 1, roughness: .33, side: THREE.DoubleSide }),
  escuro: std({ color: 0x17181a, metalness: .55, roughness: .42 }),
  grade: std({ color: 0x2a2b2d, metalness: .7, roughness: .4 }),
  plastico: std({ color: 0x0b0b0c, roughness: .62 }),
  roda: std({ color: 0xa4a6a8, metalness: 1, roughness: .24 }),
  pneu: std({ color: 0x090909, roughness: .86 }),
  espelho: std({ color: 0xffffff, metalness: 1, roughness: .02 }),
  placa: std({ color: 0xd8d8d2, roughness: .4 }),
  vidro: new THREE.MeshPhysicalMaterial({ color: 0x05080a, roughness: .03, metalness: 0, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }),
  lente: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .04, transparent: true, opacity: .06, depthWrite: false }),
  farol: std({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 5, side: THREE.DoubleSide }),
  pisca: std({ color: 0xff7a10, emissive: 0xff6a00, emissiveIntensity: .5, roughness: .25, side: THREE.DoubleSide }),
  lanterna: std({ color: 0xa00808, emissive: 0xff0a05, emissiveIntensity: 1.6, roughness: .25 }),
  re: std({ color: 0xe8e8e8, emissive: 0xffffff, emissiveIntensity: .15, roughness: .25 }),
  couro: std({ color: 0x3a3b3d, roughness: .58 }),
  carpete: std({ color: 0x101114, roughness: .95, side: THREE.DoubleSide }),
  metal: std({ color: 0x6d7073, metalness: 1, roughness: .42 }),
  cobre: std({ color: 0xb4622e, metalness: 1, roughness: .35 }),
  cabo: std({ color: 0x14161a, roughness: .5 }),
  caboV: std({ color: 0x8a1712, roughness: .5 }),
  caboA: std({ color: 0x1d3f8a, roughness: .5 }),
  branco: std({ color: 0xdedbd2, roughness: .32 }),
  fluxo: std({ color: 0x9fb6c4, metalness: .4, roughness: .3, emissive: 0x2f9dff, emissiveIntensity: 0 })
};
const POR_NOME = [
  [/^AntiWheel|^Mid_Lower|^Lower|^WheelPlate/, 'plastico'], [/^Back_Glass_Planes|^Grill_/, 'escuro'], [/^Trunk|^Front_Grille/, 'grade'],
  [/Llanta/, 'roda'], [/^Tire/, 'pneu'], [/^LightGlass/, 'lente'], [/Glass_2[012]/, 'vidro'], [/^(Right|Left)Light/, 'farol'], [/^OrangeLights/, 'pisca'],
  [/^DMCLogo|^Tubos/, 'metal']
];
const POR_MAT = { 'Material.001': 'escuro', 'Material.007': 'lanterna', 'Material.008': 'placa', 'Material.011': 'pisca', 'Material.012': 'lanterna', 'Material.013': 're', 'Material.003': 'escuro', 'Material.004': 'espelho', Glass: 'vidro' };

/* o arquivo vem comprimido em inteiros: volta para float antes de transformar */
function solta(geo) {
  const n = new THREE.BufferGeometry(); if (geo.index) n.setIndex(geo.index);
  for (const k of ['position', 'normal']) { const a = geo.attributes[k], v = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { v[i * 3] = a.getX(i); v[i * 3 + 1] = a.getY(i); v[i * 3 + 2] = a.getZ(i); } n.setAttribute(k, new THREE.BufferAttribute(v, 3)); }
  return n;
}
function lados(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, out = {};
  for (const s of [1, -1]) {
    const ids = [];
    for (let i = 0; i < p.count; i += 3) if (Math.sign(p.getX(i) + p.getX(i + 1) + p.getX(i + 2) || 1) === s) ids.push(i, i + 1, i + 2);
    const n = new THREE.BufferGeometry();
    for (const k of ['position', 'normal']) { const a = g.attributes[k], v = new Float32Array(ids.length * 3); ids.forEach((id, j) => { v[j * 3] = a.getX(id); v[j * 3 + 1] = a.getY(id); v[j * 3 + 2] = a.getZ(id); }); n.setAttribute(k, new THREE.BufferAttribute(v, 3)); }
    out[s] = n;
  }
  return out;
}
const malha = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; return o; };
const caixa = (w, h, d, r = .012) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
const cil = (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n);
const cabo = (pts, r, m) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), pts.length * 12, r, 8), m); o.castShadow = true; return o; };

export async function carregaCarro(progresso) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('assets/dmc12.glb', e => e.total && progresso(e.loaded / e.total));
  const raiz = gltf.scene; raiz.updateMatrixWorld(true);
  const pecas = [], tudo = new THREE.Box3(); let zf = 0, zt = 0;
  raiz.traverse(o => {
    if (!o.isMesh) return;
    const g = solta(o.geometry).applyMatrix4(o.matrixWorld); g.computeBoundingBox();
    const nome = o.parent.name.match(/^Object/) ? o.parent.parent.name : o.parent.name;
    if (!/Light\d/.test(nome)) tudo.union(g.boundingBox);
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    if (/^Body_Front/.test(nome)) zf = c.z; if (/^Trunk/.test(nome)) zt = c.z;
    pecas.push({ g, nome, mat: o.material.name });
  });
  const t = tudo.getSize(new THREE.Vector3()), c = tudo.getCenter(new THREE.Vector3()), e = 4.267 / t.z;
  const mx = new THREE.Matrix4().makeRotationY(zf > zt ? 0 : Math.PI).multiply(new THREE.Matrix4().makeScale(e, e, e)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -tudo.min.y, -c.z));

  const carro = new THREE.Group(), corpo = new THREE.Group(); carro.add(corpo);
  const portas = {}, rodas = {}, solidos = [];
  for (const { g, nome, mat } of pecas) {
    g.applyMatrix4(mx); g.computeBoundingBox();
    const m = M[(POR_NOME.find(([r]) => r.test(nome)) || [])[1] || POR_MAT[mat] || 'aco'];
    if (/^Doors|^Door_Glass|^Retrovisores/.test(nome)) {
      const l = lados(g);
      for (const s of [1, -1]) (portas[s] ||= []).push({ g: l[s], m, chapa: /^Doors/.test(nome) });
    } else if (/Llanta|^Tire|^WheelPlate/.test(nome)) {
      const l = lados(g), f = g.boundingBox.getCenter(new THREE.Vector3()).z > 0 ? 'f' : 't';
      for (const s of [1, -1]) (rodas[f + s] ||= []).push({ g: l[s], m, pneu: /^Tire/.test(nome) });
    } else {
      const o = malha(g, m); if (m.transparent) { o.castShadow = false; o.renderOrder = 3; } corpo.add(o);
      if (m === M.aco) solidos.push(o);
    }
  }
  const eixosPorta = [];
  for (const s of [1, -1]) {
    const ch = portas[s].find(p => p.chapa).g; const p = ch.attributes.position; let mi = 9, my = 0;
    for (let i = 0; i < p.count; i++) { mi = Math.min(mi, Math.abs(p.getX(i))); my = Math.max(my, p.getY(i)); }
    const piv = new THREE.Group(); piv.position.set(s * mi, my, 0); piv.userData.s = s;
    for (const q of portas[s]) { q.g.translate(-s * mi, -my, 0); const o = malha(q.g, q.m); if (q.m.transparent) { o.castShadow = false; o.renderOrder = 3; } piv.add(o); if (q.chapa) solidos.push(o); }
    corpo.add(piv); eixosPorta.push(piv);
  }
  const giros = [], cubos = [];
  for (const k in rodas) {
    const b = new THREE.Box3(); for (const q of rodas[k]) if (q.pneu) { q.g.computeBoundingBox(); b.union(q.g.boundingBox); }
    const ct = b.getCenter(new THREE.Vector3()), cubo = new THREE.Group(), giro = new THREE.Group(); cubo.position.copy(ct); cubo.add(giro);
    for (const q of rodas[k]) { q.g.translate(-ct.x, -ct.y, -ct.z); giro.add(malha(q.g, q.m)); }
    cubo.userData = { s: Math.sign(ct.x), y: ct.y, r: (b.max.y - b.min.y) / 2, disco: null };
    const d = malha(new THREE.RingGeometry(.1, .27, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 4, 7), side: THREE.DoubleSide, transparent: true, opacity: 0 }), -Math.sign(ct.x) * .02, 0, 0, 0, Math.PI / 2); d.castShadow = false; d.visible = false; cubo.add(d); cubo.userData.disco = d;
    carro.add(cubo); giros.push(giro); cubos.push(cubo);
  }

  /* interior */
  const I = new THREE.Group(); corpo.add(I);
  I.add(malha(caixa(1.62, .05, 2.0), M.carpete, 0, .24, .05), malha(caixa(1.55, .72, .05), M.carpete, 0, .58, -.76), malha(caixa(1.5, .04, .75), M.carpete, 0, .9, -1.1));
  I.add(malha(caixa(.26, .24, 1.5, .04), M.couro, 0, .37, .1), malha(caixa(1.52, .2, .34, .06), M.couro, 0, .74, .74), malha(caixa(1.5, .4, .06), M.carpete, 0, .5, .9));
  for (const s of [1, -1]) {
    const b = new THREE.Group(); b.position.set(s * .4, 0, 0); I.add(b);
    b.add(malha(caixa(.5, .15, .54, .06), M.couro, 0, .36, -.1, -.1));
    for (let i = 0; i < 6; i++) b.add(malha(caixa(.34, .108, .1, .035), M.couro, 0, .46 + i * .083, -.385 - i * .034, -.38));
    for (const k of [1, -1]) b.add(malha(caixa(.085, .52, .15, .04), M.couro, k * .205, .66, -.44, -.38), malha(caixa(.085, .11, .5, .04), M.couro, k * .22, .43, -.09, -.1));
    b.add(malha(caixa(.27, .16, .09, .04), M.couro, 0, .97, -.6, -.3));
    I.add(malha(caixa(.03, .1, 1.3), M.escuro, s * .82, .3, .05));
  }
  const vol = new THREE.Group(); vol.position.set(.4, .72, .46); vol.rotation.x = -.42 + Math.PI; I.add(vol);
  vol.add(malha(new THREE.TorusGeometry(.17, .016, 12, 48), M.couro), malha(caixa(.3, .035, .02), M.escuro), malha(caixa(.09, .09, .04), M.couro), malha(caixa(.03, .16, .02), M.escuro, 0, .08, 0));

  /* mostrador do painel */
  const tela = document.createElement('canvas'); tela.width = 512; tela.height = 300; const tt = new THREE.CanvasTexture(tela); tt.colorSpace = THREE.SRGBColorSpace;
  const visor = malha(new THREE.PlaneGeometry(.3, .176), new THREE.MeshBasicMaterial({ map: tt, color: new THREE.Color(2, 2, 2) }), 0, .872, .553, 0, Math.PI); visor.castShadow = false;
  I.add(malha(caixa(.33, .2, .1), M.metal, 0, .872, .606), visor);

  /* capacitor de fluxo */
  const F = new THREE.Group(); F.position.set(0, .765, -.69); I.add(F);
  F.add(malha(caixa(.27, .36, .06, .014), M.metal), malha(caixa(.215, .3, .02, .02), M.plastico, 0, 0, .025));
  const borda = new THREE.Shape(); borda.moveTo(-.122, -.165); borda.lineTo(.122, -.165); borda.lineTo(.122, .165); borda.lineTo(-.122, .165); borda.closePath(); const f = new THREE.Path(); f.absellipse(0, 0, .098, .138, 0, 7); borda.holes.push(f);
  F.add(malha(new THREE.ExtrudeGeometry(borda, { depth: .014, bevelSize: .003, bevelThickness: .003, curveSegments: 40 }), M.grade, 0, 0, .032));
  const pulso = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying float v;void main(){v=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float v;uniform float t,k;void main(){float p=pow(.5+.5*sin((v*2.2+t)*6.2832),6.);gl_FragColor=vec4(vec3(1.,.72,.36)*(.8+p*9.*k),1.);}' });
  for (const a of [-.95, .95, Math.PI]) {
    const r = new THREE.Group(); r.position.z = .042; r.rotation.z = a; F.add(r);
    const lz = malha(cil(.0095, .0095, .088, 16), pulso, 0, .055, 0); lz.castShadow = false;
    r.add(lz, malha(cil(.02, .024, .026, 20), M.caboV, 0, .112, 0), malha(cil(.012, .012, .05, 12), M.cobre, 0, .126, 0));
  }
  for (const x of [-.1, .1]) for (const y of [-.145, .145]) F.add(malha(cil(.007, .007, .012, 6), M.metal, x * 1.1, y * 1.06, .05, Math.PI / 2));
  F.add(cabo([[.12, .12, .02], [.24, .1, .05], [.3, -.1, .02], [.22, -.4, .03]], .009, M.caboV), cabo([[-.12, .12, .02], [-.25, .08, .04], [-.29, -.14, .02], [-.2, -.4, .03]], .009, M.caboA), cabo([[.02, -.17, .02], [.03, -.26, .06], [0, -.4, .05]], .011, M.cabo));
  const luzF = new THREE.PointLight(0xffc27a, .1, 1.8, 2); luzF.position.set(0, .74, -.36); I.add(luzF);
  const luzI = new THREE.PointLight(0xffe6c6, 0, 2.4, 2); luzI.position.set(0, .95, .3); I.add(luzI);

  /* reator traseiro */
  const T = new THREE.Group(); corpo.add(T);
  for (const s of [1, -1]) {
    const v = new THREE.Group(); v.position.set(s * .4, 1.03, -1.72); v.rotation.x = -.42; T.add(v);
    v.add(malha(caixa(.36, .3, .5, .02), M.metal));
    for (let i = 0; i < 8; i++) v.add(malha(caixa(.31, .012, .11, .004), M.escuro, 0, -.12 + i * .034, -.235, .5));
    v.add(malha(caixa(.4, .03, .54, .01), M.metal, 0, .16, 0), malha(caixa(.3, .02, .34, .008), M.grade, 0, .18, 0));
    for (let i = 0; i < 7; i++) v.add(malha(new THREE.TorusGeometry(.052, .011, 8, 24), M.cobre, s * .225, -.02, -.17 + i * .05));
    v.add(malha(cil(.045, .045, .42, 20), M.escuro, s * .225, -.02, -.02, Math.PI / 2));
    T.add(cabo([[s * .3, 1.12, -1.5], [s * .34, 1.2, -1.2], [s * .5, 1.12, -.95], [s * .62, .98, -1.0]], .017, M.cabo), cabo([[s * .2, 1.1, -1.55], [s * .22, 1.22, -1.25], [s * .36, 1.17, -.98], [s * .56, 1.0, -1.1]], .012, s > 0 ? M.caboV : M.caboA));
    T.add(cabo([[s * .6, .95, -1.95], [s * .78, 1.0, -1.7], [s * .8, .98, -1.3], [s * .74, .97, -1.0]], .02, M.metal));
  }
  const mf = new THREE.Group(); mf.position.set(0, 1.03, -1.5); T.add(mf);
  mf.add(malha(cil(.13, .15, .1), M.escuro, 0, 0, 0), malha(cil(.115, .115, .16), M.branco, 0, .12, 0), malha(cil(.12, .12, .018), M.metal, 0, .2, 0), malha(new THREE.SphereGeometry(.112, 32, 16, 0, 7, 0, 1.57), M.branco, 0, .205, 0), malha(cil(.03, .038, .05), M.escuro, 0, .32, 0), malha(caixa(.05, .05, .2, .015), M.escuro, .0, .12, -.11));
  T.add(malha(caixa(1.36, .05, .7, .015), M.escuro, 0, .9, -1.66, -.06));
  for (let i = 0; i < 5; i++) T.add(malha(cil(.017, .017, .1, 12), i % 2 ? M.cobre : M.metal, -.16 + i * .08, .98, -1.92));

  /* fitas de fluxo coladas na lataria */
  corpo.updateMatrixWorld(true); const ray = new THREE.Raycaster();
  const projeta = (o, d) => { ray.set(o, d); const h = ray.intersectObjects(solidos, false)[0]; return h ? h.point.addScaledVector(d, -.012) : null; };
  const linha = (cantos, fn) => { const pts = []; for (let i = 0; i < cantos.length - 1; i++) { const [a, b] = [cantos[i], cantos[i + 1]], n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .05)); for (let j = 0; j < n; j++) pts.push(fn(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n)); } return pts.filter(Boolean); };
  const fita = pts => { if (pts.length < 4) return; const c = new THREE.CatmullRomCurve3(pts); corpo.add(new THREE.Mesh(new THREE.TubeGeometry(c, pts.length * 3, .013, 8), M.fluxo)); };
  for (const s of [1, -1]) for (const dy of [0, .045]) fita(linha([[.7 + dy, -2.0], [.74 + dy, -.8], [.44 + dy, -.68], [.44 + dy, .68], [.72 + dy, .8], [.64 + dy, 1.95]], (y, z) => projeta(new THREE.Vector3(s * 3, y, z), new THREE.Vector3(-s, 0, 0))));
  for (const z of [1.72, 1.77]) fita(linha([[-.86, z], [.86, z]], (x, zz) => projeta(new THREE.Vector3(x, 3, zz), new THREE.Vector3(0, -1, 0))));

  /* faróis */
  for (const s of [1, -1]) { const l = new THREE.SpotLight(0xffedcc, 60, 30, .42, .7, 1.8); l.position.set(s * .7, .62, 2.1); l.target.position.set(s * .7, .1, 9); corpo.add(l, l.target); }

  const est = { porta: 0, voo: 0, gelo: 0 };
  const cAco = new THREE.Color(0xa3a5a7), cGelo = new THREE.Color(0xf2f8ff);
  return { grupo: carro, corpo, est,
    visor(l) { const x = tela.getContext('2d'); x.fillStyle = '#0a0a0b'; x.fillRect(0, 0, 512, 300); x.font = '46px Seg'; x.textBaseline = 'middle'; x.textAlign = 'center'; l.forEach((s, i) => { x.fillStyle = ['#ff4330', '#4dff6a', '#ffb52e'][i]; x.fillText(s, 256, 52 + i * 98); }); tt.needsUpdate = true; },
    anda(dt, t, vel, mph) {
      giros.forEach((g, i) => g.rotation.x += vel * dt / cubos[i].userData.r);
      eixosPorta.forEach(p => p.rotation.z = p.userData.s * est.porta * 1.32);
      luzI.intensity = est.porta * .22;
      const f = Math.max(0, (mph - 20) / 68); M.fluxo.emissiveIntensity = f * f * 14 + .25; pulso.uniforms.t.value -= dt * (.7 + f * 3.5);
      corpo.position.y = est.voo * (.42 + Math.sin(t * 1.7) * .025); corpo.rotation.z = est.voo * Math.sin(t * 1.1) * .008; corpo.rotation.x = est.voo * Math.sin(t * .9) * .006 - Math.min(1, mph / 88) * .006;
      cubos.forEach(c => { const u = c.userData; c.rotation.z = -u.s * est.voo * Math.PI / 2; c.position.y = u.y + corpo.position.y - est.voo * .06; u.disco.visible = est.voo > .05; u.disco.material.opacity = est.voo; });
      M.aco.color.lerpColors(cAco, cGelo, est.gelo * .3); M.aco.metalness = 1 - est.gelo * .35; M.aco.roughness = .33 + est.gelo * .4; M.vidro.opacity = .42 + est.gelo * .3;
    } };
}
