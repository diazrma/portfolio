import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const RUIDO = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const CEU = `vec3 ceu(vec3 d){float h=max(d.y,0.);return mix(vec3(.034,.026,.026),vec3(.0025,.004,.009),1.-exp(-h*7.));}`;
export const PASSO = 18;

/* ---------- estrada noturna ---------- */
export async function criaNoite(renderer) {
  const g = new THREE.Group(), tl = new THREE.TextureLoader();
  const [diff, nor, rough] = await Promise.all(['diff', 'nor_gl', 'rough'].map(n => tl.loadAsync(`assets/tex/${n}.webp`)));
  for (const t of [diff, nor, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } diff.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: CEU + 'varying vec3 p;void main(){gl_FragColor=vec4(ceu(normalize(p)),1.);}' }));
  dome.renderOrder = -5; g.add(dome);

  const chao = new Reflector(new THREE.PlaneGeometry(500, 500), { textureWidth: 1024, textureHeight: 576, multisample: 2, clipBias: .001, shader: {
    name: 'asfalto', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, diff: { value: null }, nor: { value: null }, rough: { value: null }, off: { value: 0 }, azul: { value: 0 }, fogo: { value: 0 }, farol: { value: 1 }, sombra: { value: 1 }, estudio: { value: 1 } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 q;varying vec3 w;void main(){q=textureMatrix*vec4(position,1.);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: RUIDO + CEU + `
uniform sampler2D tDiffuse,diff,nor,rough;uniform float off,azul,fogo,farol,sombra,estudio;varying vec4 q;varying vec3 w;
float faixa(float x,float c,float l){return smoothstep(l,l-.02,abs(x-c));}
void main(){
 vec2 p=vec2(w.x,w.z+off);float d=distance(cameraPosition,w);vec3 V=normalize(cameraPosition-w);
 vec3 n=texture2D(nor,p/3.2).xyz*2.-1.;float ro=texture2D(rough,p/3.2).r;vec3 al=texture2D(diff,p/3.2).rgb*.75;
 float poca=smoothstep(.5,.66,fbm(p*vec2(.42,.2)));
 float gasto=smoothstep(.25,.6,fbm(p*6.));
 float tr=step(fract(p.y/9.),.42);
 float ln=max(faixa(w.x,1.95,.07)*tr,faixa(w.x,-1.95,.07))*gasto;al=mix(al,vec3(.62,.56,.42),ln*.85);
 al*=mix(.62,.3,poca);
 vec3 L=vec3(.012,.015,.022);
 float dz=mod(p.y+9.,18.)-9.;
 for(int i=-1;i<=1;i++)for(int s=-1;s<=1;s+=2){vec3 l=vec3(float(s)*6.2-w.x,6.4,float(i)*18.-dz);float r2=dot(l,l);L+=vec3(1.,.62,.3)*24.*(6.4/sqrt(r2))/r2*(.75+.25*n.y);}
 L+=vec3(.8,.9,1.)*.85*estudio*exp(-dot(w.xz,w.xz)*.045);
 for(int s=-1;s<=1;s+=2){vec2 k=vec2(w.x-float(s)*.7,w.z-2.1);if(k.y>0.){float a=abs(k.x)/(k.y*.42+.12);L+=vec3(1.,.9,.72)*farol*2.6*exp(-a*a*1.6)*smoothstep(.2,2.2,k.y)/(1.+k.y*k.y*.035);}}
 L+=vec3(.12,.45,1.)*azul*3.5/(1.+dot(w.xz-vec2(0.,1.2),w.xz-vec2(0.,1.2))*.35);
 L+=vec3(1.,.34,.06)*fogo*1.0*exp(-abs(abs(w.x)-.78)*1.1)*smoothstep(15.,8.,w.z);
 vec2 b=abs(w.xz)-vec2(.82,1.95);float sd=length(max(b,0.))+min(max(b.x,b.y),0.);
 float som=mix(1.,smoothstep(-.28,.55,sd),sombra*.94);
 vec3 col=al*L*som;
 vec2 uv=q.xy/q.w;float bl=mix(.02*ro+.009,.0016,poca)*clamp(5./d,.12,1.3);uv+=n.xy*mix(.016,.0025,poca)*clamp(6./d,.15,1.2);
 vec2 jt=vec2(h2(gl_FragCoord.xy*.37),h2(gl_FragCoord.yx*.53+3.1))-.5;vec3 rf=vec3(0.);float ws=0.;for(int i=-3;i<=3;i++)for(int j=-1;j<=1;j++){vec2 o=vec2((float(j)+jt.x)*.8,float(i)+jt.y);float k=exp(-dot(o,o)*.16);rf+=min(texture2D(tDiffuse,uv+o*bl).rgb,vec3(12.))*k;ws+=k;}
 rf/=ws;float F=.04+.96*pow(1.-max(V.y,0.),5.);
 col+=rf*mix(F*.75+.035,F*1.1+.12,poca)*mix(.8,1.,som);
 vec3 fd=normalize(w-cameraPosition);col=mix(ceu(vec3(fd.x,0.,fd.z)),col,exp(-d*d*.00012));
 gl_FragColor=vec4(col,1.);}` } });
  chao.rotation.x = -Math.PI / 2; g.add(chao);
  const U = chao.material.uniforms; U.diff.value = diff; U.nor.value = nor; U.rough.value = rough;

  const postes = new THREE.Group(), N = 14, mp = new THREE.MeshStandardMaterial({ color: 0x23262a, metalness: .8, roughness: .5 }), ml = new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 9, 4) });
  const inst = (geo, m, fn) => { const o = new THREE.InstancedMesh(geo, m, N * 2), x = new THREE.Object3D(); let k = 0; for (let i = 0; i < N; i++) for (const s of [1, -1]) { fn(x, s, (i - 5) * PASSO); x.updateMatrix(); o.setMatrixAt(k++, x.matrix); } o.frustumCulled = false; postes.add(o); };
  inst(new THREE.CylinderGeometry(.05, .09, 6.6, 12), mp, (o, s, z) => o.position.set(s * 7.6, 3.3, z));
  inst(new THREE.BoxGeometry(1.7, .06, .08), mp, (o, s, z) => o.position.set(s * 6.8, 6.55, z));
  inst(new THREE.BoxGeometry(.75, .09, .26), mp, (o, s, z) => o.position.set(s * 6.2, 6.52, z));
  inst(new THREE.BoxGeometry(.62, .03, .19), ml, (o, s, z) => o.position.set(s * 6.2, 6.46, z));
  g.add(postes);
  const n = 900, pp = new Float32Array(n * 3), cc = new Float32Array(n * 3), cor = new THREE.Color();
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 110 + Math.random() * 120; pp.set([Math.cos(a) * r, .6 + Math.pow(Math.random(), 3) * 17, Math.sin(a) * r], i * 3); cor.setHSL(Math.random() < .75 ? .08 + Math.random() * .05 : .57, .8, .6).multiplyScalar(.25 + Math.random() * 1.6); cc.set([cor.r, cor.g, cor.b], i * 3); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); cg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  g.add(new THREE.Points(cg, new THREE.PointsMaterial({ size: .75, vertexColors: true, depthWrite: false })));
  const luzes = [1, -1].map(s => { const l = new THREE.PointLight(0xffb066, 45, 22, 1.8); l.position.set(s * 6.2, 6.4, 0); g.add(l); return l; });

  /* iluminação de estúdio para os reflexos na lataria */
  const e = new THREE.Scene(), painel = (w, h, i, c, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .5, 0); e.add(m); };
  e.background = new THREE.Color(.012, .016, .026);
  painel(2.6, 12, 7, 0xeaf3ff, 0, 7, 0); painel(9, 1.1, 6, 0xdceaff, 8, 2.6, 1); painel(9, 1.1, 4.5, 0xffc58a, -8, 2.4, -1); painel(5, 2.2, 3.2, 0xffffff, 3, 3.4, 9); painel(6, 1.4, 3.5, 0xa9c9ff, -2, 3, -9);
  const piso = new THREE.Mesh(new THREE.CircleGeometry(30, 32), new THREE.MeshBasicMaterial({ color: 0x07080a })); piso.rotation.x = -Math.PI / 2; piso.position.y = -.4; e.add(piso);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(e, .015).texture;
  return { grupo: g, env, U, chao, move(off) { U.off.value = off % 1800; const r = off % PASSO; postes.position.z = -r; luzes.forEach(l => l.position.z = r > PASSO / 2 ? PASSO - r : -r); } };
}

/* ---------- épocas fotográficas ---------- */
const cache = new Map(), PEQUENO = Math.min(screen.width, screen.height) < 700 || navigator.connection?.saveData;
export function buscaCeu(nome) {
  if (!cache.has(nome)) { cache.set(nome, Promise.all([new HDRLoader().loadAsync(`assets/ceu/${nome}.hdr`), new THREE.TextureLoader().loadAsync(`assets/ceu/${nome}${PEQUENO ? '-m' : ''}.webp`)])); cache.get(nome).catch(() => cache.delete(nome)); }
  return cache.get(nome);
}
export const ALTURA = 1.45, VISTA = Math.atan2(-.78, -.6);
export function montaEpoca(renderer, [tex, foto], cfg) {
  tex.mapping = THREE.EquirectangularReflectionMapping; foto.colorSpace = THREE.SRGBColorSpace; foto.anisotropy = 8;
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(tex); pm.dispose();
  const g = new THREE.Group(), alt = ALTURA, sky = new GroundedSkybox(foto, alt, 90, 96); sky.position.y = alt - .012; sky.renderOrder = -5;
  const rot = (cfg.u - .5) * Math.PI * 2 - VISTA; sky.rotation.y = rot; g.add(sky);
  /* a foto já vem revelada: desfaz a curva de tom para ela sair na tela igual à original */
  const brilho = { value: cfg.brilho || 1 };
  sky.material.onBeforeCompile = s => { s.uniforms.brilho = brilho; s.uniforms.expo = { value: 1 / cfg.exp }; s.fragmentShader = 'uniform float brilho,expo;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
    vec3 y=min(gl_FragColor.rgb,vec3(.84));vec3 A=2.43*y-2.51,B=.59*y-.03,C=.14*y;gl_FragColor.rgb=(-B-sqrt(max(B*B-4.*A*C,0.)))/(2.*A)*expo*brilho;`); };
  /* acha o ponto mais claro do céu para as sombras baterem com a foto */
  const { data, width: w, height: h } = tex.image; let best = -1, bi = 0, bj = 0;
  for (let j = 0; j < h * .49; j += 2) for (let i = 0; i < w; i += 2) { const k = (j * w + i) * 4, v = THREE.DataUtils.fromHalfFloat(data[k]) + THREE.DataUtils.fromHalfFloat(data[k + 1]) + THREE.DataUtils.fromHalfFloat(data[k + 2]); if (v > best) { best = v; bi = i; bj = j; } }
  const th = (bi / w - .5) * Math.PI * 2 - rot, el = Math.max(.3, (.5 - bj / h) * Math.PI);
  const sol = new THREE.DirectionalLight(cfg.cor || 0xfff2dd, cfg.sol ?? 2); sol.position.set(Math.cos(th) * Math.cos(el), Math.sin(el), Math.sin(th) * Math.cos(el)).multiplyScalar(12);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 5; sol.shadow.bias = -.0004; sol.shadow.normalBias = .02; Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 26 });
  g.add(sol, sol.target);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: cfg.sombra ?? .5 })); s.rotation.x = -Math.PI / 2; s.position.y = .002; s.receiveShadow = true;
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 1 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float k;void main(){vec2 b=abs(p)-vec2(.8,1.95);float d=length(max(b,0.))+min(max(b.x,b.y),0.);gl_FragColor=vec4(0.,0.,0.,(1.-smoothstep(-.3,.6*(1.+k),d))*mix(.45,.88,1.-k));}' })); ao.rotation.x = -Math.PI / 2; ao.position.y = .004; ao.renderOrder = 1;
  g.add(s, ao);
  return { grupo: g, env: rt.texture, rot, sky, sol, brilho, segue(z, voo) { s.position.z = ao.position.z = sol.target.position.z = z; sol.position.z = Math.sin(th) * Math.cos(el) * 12 + z; ao.material.uniforms.k.value = voo; }, solta() { rt.dispose(); sky.geometry.dispose(); sky.material.dispose(); sol.dispose(); s.geometry.dispose(); ao.geometry.dispose(); tex.dispose(); foto.dispose(); } };
}
export const esquece = nome => cache.delete(nome);

/* ---------- efeitos ---------- */
export function criaEfeitos() {
  const g = new THREE.Group(), mFogo = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 }, a: { value: 0 }, b: { value: 0 } },
    vertexShader: 'varying vec3 p;varying float y;void main(){y=uv.y;vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: RUIDO + `varying vec3 p;varying float y;uniform float t,k,a,b;void main(){float s=p.z+p.x*1.7;float n=fbm(vec2(s*5.,y*3.-t*3.4));float m=fbm(vec2(s*.9+3.,t*1.1));float al=(.22+.75*m)*k;float f=smoothstep(al,al*.15,y+(n-.5)*.75*smoothstep(0.,.5,y+.12));f*=smoothstep(a,a+.8,p.z)*smoothstep(b,b-.5,p.z);f*=smoothstep(0.,.03,y);float c=f*(1.25-y*1.3);gl_FragColor=vec4(mix(vec3(.62,.07,.004),vec3(1.5,.62,.11),smoothstep(.3,1.,c))*f,f);}` });
  for (const x of [-.78, .78]) for (const [dx, r] of [[0, 0], [.09, .25]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(44, .75, 1, 1), mFogo); m.position.set(x + dx, .375, -6); m.rotation.y = Math.PI / 2; m.rotation.order = 'YXZ'; m.rotation.x = r; m.renderOrder = 5; g.add(m); }
  const chamas = [...g.children]; const luzFogo = new THREE.PointLight(0xff6a1e, 0, 12, 1.8); luzFogo.position.set(0, .6, -3.4); g.add(luzFogo);
  /* raios elétricos */
  const NA = 12, NS = 14, arcos = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 12, 24), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NA * NS); arcos.frustumCulled = false; g.add(arcos);
  const luzAzul = new THREE.PointLight(0x4aa8ff, 0, 11, 1.6); luzAzul.position.set(0, 1.1, 2.5); g.add(luzAzul);
  const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(); let prox = 0;
  function sorteia(k) {
    let i = 0; const r = () => Math.random() - .5;
    for (let a = 0; a < NA; a++) {
      const viva = Math.random() < k, lado = Math.random() * Math.PI, x0 = Math.cos(lado) * 1.15, y0 = .45 + Math.sin(lado) * .62; A.set(x0 * .7, y0, 2.45);
      for (let s = 0; s < NS; s++) {
        const u = (s + 1) / NS; B.set(x0 * (.7 + .42 * Math.sqrt(u)) + r() * .13, Math.max(.05, y0 + Math.sin(lado) * .18 * u + r() * .13), 2.45 - u * (2.6 + k) + r() * .1);
        const d = A.distanceTo(B); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize()); const e = viva ? (.0045 * (1 - u * .75)) * (.5 + k) : 0; o.scale.set(e, d, e); o.updateMatrix(); arcos.setMatrixAt(i++, o.matrix); A.copy(B);
      }
    }
    arcos.instanceMatrix.needsUpdate = true;
  }
  /* vapor */
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); for (let i = 0; i < 26; i++) { const px = 64 + (Math.random() - .5) * 50, py = 64 + (Math.random() - .5) * 50, r = 14 + Math.random() * 20, gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, '#ffffff30'); gr.addColorStop(1, '#ffffff00'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
  const tv = new THREE.CanvasTexture(cv), vap = [...Array(30)].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tv, transparent: true, depthWrite: false, opacity: 0, rotation: Math.random() * 6 })); s.userData.f = Math.random(); s.renderOrder = 6; g.add(s); return s; });
  /* chuva e raio */
  const nc = 2600, cp = new Float32Array(nc * 6); for (let i = 0; i < nc; i++) { const px = (Math.random() - .5) * 26, py = Math.random() * 12, pz = (Math.random() - .5) * 26; cp.set([px, py, pz, px + .02, py + .3, pz], i * 6); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); const chuva = new THREE.Group(), mc = new THREE.LineBasicMaterial({ color: 0xb8c8dc, transparent: true, opacity: .2, depthWrite: false }); const c1 = new THREE.LineSegments(cg, mc), c2 = new THREE.LineSegments(cg, mc); c2.position.y = 12; chuva.add(c1, c2); chuva.visible = false; g.add(chuva);
  c1.frustumCulled = c2.frustumCulled = false;
  const raio = new THREE.Group(); raio.visible = false; g.add(raio); const mr = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 11, 18) });
  return { grupo: g, mFogo, chuva, raio,
    caiRaio(dir) { raio.clear(); const b = new THREE.Vector3(dir.x * 60, 21, dir.z * 60), pts = [b.clone()]; for (let i = 1; i < 16; i++) pts.push(new THREE.Vector3(b.x + (Math.random() - .5) * 5, 21 + i * 3, b.z + (Math.random() - .5) * 5)); for (let i = 0; i < 15; i++) { const a = pts[i], c = pts[i + 1], m = new THREE.Mesh(new THREE.CylinderGeometry(.11, .09, a.distanceTo(c), 5), mr); m.position.copy(a).lerp(c, .5); m.quaternion.setFromUnitVectors(up, c.clone().sub(a).normalize()); raio.add(m); } },
    anda(dt, t, { eletric, fogo, ini, fim, vapor, z }) {
      chamas.forEach(m => m.visible = fogo > .01); mFogo.uniforms.t.value = t; mFogo.uniforms.k.value = fogo; mFogo.uniforms.a.value = ini; mFogo.uniforms.b.value = fim; luzFogo.intensity = fogo * (6 + Math.sin(t * 23) + Math.sin(t * 37)); luzFogo.position.z = Math.min(fim, z - 2.6);
      arcos.visible = eletric > .01; luzAzul.intensity = eletric * (22 + Math.random() * 10); if (arcos.visible && t > prox) { sorteia(eletric); prox = t + .045; }
      vap.forEach((s, i) => { const d = s.userData; d.f += dt * .22; if (d.f > 1) d.f -= 1; const u = d.f; s.visible = vapor > .01; s.position.set(((i * 37 % 20) / 10 - 1) * 1.05, .35 + u * 1.5 + (i % 3) * .22, z + ((i * 53 % 40) / 20 - 1) * 2); s.scale.setScalar(.7 + u * 1.5); s.material.opacity = vapor * .13 * Math.sin(u * Math.PI); });
      if (chuva.visible) { const y = -(t * 11) % 12; c1.position.y = y; c2.position.y = y + 12; }
    } };
}
