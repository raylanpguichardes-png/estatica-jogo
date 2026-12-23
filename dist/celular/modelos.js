// Carrega os modelos 3D, aplica o visual de anime (sombra em faixas, contorno, luz de borda e brilho) e toca as animações.
'use strict';
const TINTA = 0x120b18;
const _dt = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 78, 78, 78, 255, 165, 165, 165, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 5, 1);
_dt.minFilter = _dt.magFilter = THREE.NearestFilter; _dt.needsUpdate = true;
const LUZ = { borda: { value: new THREE.Color(0x4fe0c8) }, batida: { value: 0 } }; // compartilhado por todos os materiais

// chaves: cores da textura que emitem luz (soro, lâmina, telas...)
function matAnime(map, chaves = [], forca = 1, cor) {
  const m = new THREE.MeshToonMaterial({ map, gradientMap: _dt }); if (cor) m.color.set(cor);
  const u = m.userData.u = { flash: { value: 0 }, corFlash: { value: new THREE.Color(0xfff1dc) }, forca: { value: forca }, bordaF: { value: 1 } };
  const ks = [0, 1].map(i => new THREE.Color(chaves[i] || '#000')), usa = chaves.length;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uFlash: u.flash, uCorFlash: u.corFlash, uForca: u.forca, uBorda: LUZ.borda, uBatida: LUZ.batida, uBordaF: u.bordaF, uC0: { value: ks[0] }, uC1: { value: ks[1] } });
    s.fragmentShader = 'uniform float uFlash,uForca,uBatida,uBordaF;uniform vec3 uCorFlash,uBorda,uC0,uC1;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `
      vec3 _c = diffuseColor.rgb; float _mx = max(_c.r, max(_c.g, _c.b)), _e = 0.;
      ${usa ? 'vec3 _n = _c / (length(_c) + .001); _e = smoothstep(.965, .99, dot(_n, normalize(uC0 + .001))) * smoothstep(.16, .4, _mx);' : ''}
      ${usa > 1 ? '_e = max(_e, smoothstep(.965, .99, dot(_n, normalize(uC1 + .001))) * smoothstep(.16, .4, _mx));' : ''}
      totalEmissiveRadiance += _c * _e * uForca * (1. + uBatida * 1.4);
      float _r = 1. - clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
      totalEmissiveRadiance += uBorda * smoothstep(.62, .7, _r) * (.35 + _mx) * .55 * uBordaF;
      totalEmissiveRadiance += uCorFlash * uFlash;`);
  };
  m.customProgramCacheKey = () => 'anime' + usa; return m;
}
function matContorno(esp) {
  const m = new THREE.MeshBasicMaterial({ color: TINTA, side: THREE.BackSide, fog: true });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${esp.toFixed(5)};`); };
  m.customProgramCacheKey = () => 'cont' + esp.toFixed(5); return m;
}
const _gl = new GLTFLoader(), _arq = new Map();
// texturas por <img>: a página hospedada pode recusar o fetch de endereços blob:
_gl.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'texturas' }; });
function glb(u) { if (!_arq.has(u)) { const p = _gl.loadAsync(u); p.catch(() => _arq.delete(u)); _arq.set(u, p); } return _arq.get(u); }

/* ---------- animações ---------- */
let CL = null, OSSOS, REL;
async function carregarClipes() {
  if (CL) return; const r = await fetch('modelos/clipes.json'), d = await r.json(), bin = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
  OSSOS = d.ossos; REL = new Set(d.rel); CL = {}; for (const k in d.clipes) { const c = d.clipes[k]; CL[k] = { n: c.n, ini: c.ini, dur: (c.n - 1) / 30, q: bin(c.q), y: bin(c.y) }; }
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _eu = new THREE.Euler();

/* ---------- lutador ---------- */
async function criarModelo(id) {
  const d = LUTADORES[id], suf = PC ? '' : '_m'; const [g] = await Promise.all([glb(`modelos/${id}${suf}.glb`), carregarClipes()]);
  const raiz = new THREE.Group(), cena3 = g.scene; raiz.add(cena3); const B = {}; let malha; cena3.traverse(o => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) malha = o; });
  const map = malha.material.map; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = PC ? 8 : 4;
  const mat = matAnime(map, d.brilho, d.forcaBrilho || 1.6); malha.material = mat; malha.castShadow = true; malha.receiveShadow = false; malha.frustumCulled = false;
  malha.geometry.computeBoundingBox(); const bb = malha.geometry.boundingBox, esc = d.alt / Math.max(bb.max.y - bb.min.y, bb.max.z - bb.min.z);
  const cont = new THREE.SkinnedMesh(malha.geometry, matContorno((PC ? .0095 : .012) * (d.alt / 1.8) / esc)); cont.bind(malha.skeleton, malha.bindMatrix); cont.frustumCulled = false; malha.parent.add(cont);
  const ossos = OSSOS.map(n => B[n]), rest = ossos.map(o => o.quaternion.clone()), hy = B.Hips.position.y;
  const M = { raiz, mat, B, extras: [], atual: rest.map(q => q.clone()), y: 1, luz: [mat] };
  if (d.arma) {
    const w = await glb(`modelos/${d.arma.arq}.glb`), a = w.scene.clone(true), s = d.arma.esc * 1e4; const ms = []; a.traverse(o => { if (o.isMesh) ms.push(o); }); ms.forEach(o => { { const m = o.material.map; m.colorSpace = THREE.SRGBColorSpace; o.material = matAnime(m, d.arma.brilho, 2.4); M.luz.push(o.material); o.castShadow = true; const c = new THREE.Mesh(o.geometry, matContorno(.012)); o.add(c); M.matArma = o.material; } });
    const p = new THREE.Group(); a.position.set(...d.arma.punho); p.add(a); p.scale.setScalar(s); { const x = new THREE.Vector3(...d.arma.dir).normalize().negate(), y = new THREE.Vector3(...d.arma.cima), z = x.clone().cross(y).normalize(); y.crossVectors(z, x); p.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); } p.position.set(...d.arma.pos); B[d.arma.osso].add(p); M.arma = p;
  }
  // toca um instante de um clipe, misturando com a pose anterior
  M.posar = (nome, t, taxa, dt, aj) => {
    const c = CL[nome], f = Math.max(0, Math.min(c.n - 1, (t - c.ini) * 30)), i = Math.floor(f), j = Math.min(c.n - 1, i + 1), u = f - i, k = 1 - Math.exp(-taxa * dt), N = OSSOS.length;
    for (let b = 0; b < N; b++) {
      const o = (i * N + b) * 4, p = (j * N + b) * 4; _qa.set(c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]).normalize(); _qb.set(c.q[p], c.q[p + 1], c.q[p + 2], c.q[p + 3]).normalize(); _qa.slerp(_qb, u);
      if (REL.has(OSSOS[b])) _qa.multiply(rest[b]);
      if (aj && aj[OSSOS[b]]) _qa.multiply(aj[OSSOS[b]]);
      M.atual[b].slerp(_qa, k); ossos[b].quaternion.copy(M.atual[b]);
    }
    const y = (c.y[i] + (c.y[j] - c.y[i]) * u) / 8000; M.y += ((aj && aj.y !== undefined ? aj.y : y) - M.y) * k; B.Hips.position.set(0, hy * M.y, 0);
  };
  // soma as molas (veja balancar) por cima da pose, em eixos do corpo: x inclina pra frente, y torce, z tomba de lado
  const torce = (nome, x, y, z) => { const o = B[nome]; if (!o) return; _qb.identity(); for (let p = o.parent; p && p !== raiz; p = p.parent) _qb.premultiply(p.quaternion); _qa.copy(_qb).invert().multiply(_qc.setFromEuler(_eu.set(x, y, z))).multiply(_qb); o.quaternion.premultiply(_qa); };
  M.dobrar = (m, braco, r, k) => { // r: reação à pancada, com força k
    for (const n of ['Spine02', 'Spine01', 'Spine']) torce(n, (m[2] + (r ? r[0] * k : 0)) / 3, (m[3] + (r ? r[1] * k : 0)) / 3, (m[4] + (r ? r[2] * k : 0)) / 3);
    torce('neck', -m[2] * .5, -m[3] * .5, -m[4] * .5); if (r) torce('Head', r[3] * k, r[4] * k, 0); // a cabeça segura o olhar
    torce('LeftArm', m[5] * braco, m[6] * braco, m[7] * braco); torce('RightArm', m[5] * braco, m[6] * braco, m[7] * braco);
  };
  return M;
}
// retrato para o menu, tirado do próprio modelo
