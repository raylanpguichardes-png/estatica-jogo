// Combate, câmera, rival e telas. Usado pelos dois protótipos; <html data-modo> diz se é "celular" ou "pc".
'use strict';
const PC = document.documentElement.dataset.modo === 'pc';
const $ = s => document.querySelector(s);
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (a, b, taxa, dt) => a + (b - a) * (1 - Math.exp(-taxa * dt));
const difAng = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ================= cena ================= */
const palco = $('#palco');
const render = new THREE.WebGLRenderer({ canvas: $('#tela'), antialias: true, powerPreference: 'high-performance' });
let densidade = Math.min(window.devicePixelRatio || 1, PC ? 2 : 1.6);
render.shadowMap.enabled = true; render.shadowMap.type = PC ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
const cena = new THREE.Scene(); cena.fog = new THREE.Fog(0x8a3a4c, 34, 110);
const cam = new THREE.PerspectiveCamera(55, 1, .1, 300);
const hemi = new THREE.HemisphereLight(0xffd9c0, 0x5a3f78, 1.9); cena.add(hemi);
const sol = new THREE.DirectionalLight(0xffd0a0, 2.3); sol.position.set(-14, 24, 10); cena.add(sol);
sol.castShadow = true; sol.shadow.mapSize.setScalar(PC ? 2048 : 1024); { const c = sol.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 4; c.far = 80; sol.shadow.bias = -.0006; sol.shadow.normalBias = .035; } cena.add(sol.target);
const contraluz = new THREE.DirectionalLight(0x4fe0c8, .9); contraluz.position.set(14, 8, -16); cena.add(contraluz);
let arena;
// brilho (bloom): só no PC, onde a placa de vídeo aguenta
let comp = null, passeBrilho;
if (PC) { const alvo = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); comp = new EffectComposer(render, alvo); comp.addPass(new RenderPass(cena, cam)); passeBrilho = new UnrealBloomPass(new THREE.Vector2(4, 4), .26, .5, .93); comp.addPass(passeBrilho); comp.addPass(new OutputPass()); }
function desenha() { if (comp) comp.render(); else render.render(cena, cam); }

/* ================= efeitos ================= */
const FX = (() => {
  const vivos = [], fila = [];
  const gPlano = new THREE.PlaneGeometry(1, 1), gAnel = new THREE.RingGeometry(.82, 1, 40), gCaixa = new THREE.BoxGeometry(1, 1, 1), gEsf = new THREE.SphereGeometry(1, 14, 10);
  // um material só pros golpes: 0 rastro da lâmina, 1 estouro, 2 anel partido, 3 corte fino, 4 fumaça de desenho
  const gRastro = new THREE.RingGeometry(.42, 1.02, 56, 1, -1.3, 2.6), reserva = [];
  const fGolpe = `varying vec2 vP; uniform int uTipo; uniform float uK, uS, uDir, uL; uniform vec3 uCor, uCor2;
    float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }
    void main(){ float r = length(vP), a = atan(vP.y, vP.x), al = 0.; vec3 c = uCor, tinta = vec3(.012, .006, .02);
      if (uTipo == 0) { float u = clamp((a / 1.3 + 1.) * .5, 0., 1.); if (uDir < 0.) u = 1. - u; float cab = min(1.02, uK * 2.6), rabo = max(0., uK * 1.75 - .75); if (u > cab || u < rabo) discard;
        float q = (u - rabo) / max(.001, cab - rabo), w = uL * pow(q, .75) * smoothstep(1.02, .93, u) + .012, v = (r - (1. - w)) / w; if (v < 0. || v > 1.) discard;
        float risco = nz(vec2(r * 34. + uS, a * 1.6 - uK * 5.)) * .65 + nz(vec2(r * 90., a * 2.5 + uS)) * .35; if (risco > v * .75 + .5 * q + .22 - uK * .35) discard;
        c = v > .80 ? vec3(1.) : v > .42 ? uCor : mix(uCor2, tinta, step(v, .16)); al = 1.; }
      else if (uTipo == 1) { float N = 11., f = a / 6.28318 * N + uS * 7., id = mod(floor(f), N), tri = 1. - abs(fract(f) * 2. - 1.), g = 1. - pow(1. - uK, 3.), comp = .34 + .66 * h1(vec2(id, uS)), R = (.16 + comp * .84 * pow(tri, 1.35)) * mix(.45, 1., g), oco = uK * uK * 1.2 * comp + smoothstep(.12, .5, uK) * .3;
        if (r > R || r < oco) discard; float b = (R - r) / R; c = b < .10 ? tinta : b < .42 ? uCor : vec3(1.); al = 1.; }
      else if (uTipo == 2) { float g = 1. - pow(1. - uK, 2.6), R = .22 + .7 * g + (nz(vec2(a * 3.5, uS * 4.)) - .5) * .16, w = .075 * (1. - uK) * (.35 + nz(vec2(a * 2.5 + 7., uS))) + .006, d = abs(r - R) / w; if (d > 1.) discard; if (nz(vec2(a * 3., uS * 9.)) < .36 + uK * .6) discard; c = d < .35 ? vec3(1.) : uCor; al = 1. - uK * uK; }
      else if (uTipo == 3) { float e = 1. - abs(vP.x), w = .30 * pow(max(e, 0.), 1.3) * (1. - uK * uK) , d = abs(vP.y + .05 * sin(vP.x * 9. + uS)) / max(w, .0001); if (d > 1. || abs(vP.x) > min(1., uK * 9. + .2)) discard; c = d < .45 ? vec3(1.) : d < .82 ? uCor : tinta; al = 1.; }
      else { float m = nz(vP * 2.6 + uS * 13.) * .6 + nz(vP * 6. - uS * 5.) * .4, b = 1. - r - m * .42; if (b < 0. || m < uK * 1.15 - .22) discard; c = b < .055 ? uCor2 * .55 : vP.y + m * .5 > .22 ? uCor : uCor2; al = .92; }
      gl_FragColor = vec4(c, al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const novoGolpe = () => new THREE.Mesh(gPlano2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTipo: { value: 0 }, uK: { value: 0 }, uS: { value: 0 }, uDir: { value: 1 }, uL: { value: .4 }, uCor: { value: new THREE.Color() }, uCor2: { value: new THREE.Color() } }, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: fGolpe }));
  const gPlano2 = new THREE.PlaneGeometry(2.04, 2.04);
  { const m = novoGolpe(); m.scale.setScalar(1e-5); m.frustumCulled = false; cena.add(m); } // compila no menu, pra não engasgar no primeiro golpe
  // tira da reserva uma peça de efeito. o: { cor, cor2, atras, L, dir }
  const peca = (tipo, vida, o, passo) => { const m = reserva.pop() || novoGolpe(), u = m.material.uniforms; m.geometry = tipo ? gPlano2 : gRastro; m.rotation.set(0, 0, 0); m.rotation.order = 'XYZ'; m.scale.setScalar(1); m.renderOrder = o.atras ? 3 : 5; m.material.depthTest = !o.frente; m.userData.volta = 1;
    u.uTipo.value = tipo; u.uK.value = 0; u.uS.value = Math.random() * 10; u.uDir.value = o.dir || 1; u.uL.value = o.L || .4; u.uCor.value.set(o.cor); u.uCor2.value.set(o.cor2 || o.cor); if (!o.cor2) u.uCor2.value.multiplyScalar(.45);
    return poe(m, vida, (x, k, dt) => { u.uK.value = k; passo && passo(x, k, dt); }); };
  const solta = m => { cena.remove(m); if (m.userData.volta) reserva.push(m); else if (m.material) m.material.dispose(); };
  const vira = (m, rola) => { m.quaternion.copy(cam.quaternion); m.rotateZ(rola); }; // de frente pra câmera
  const mb = (cor, o = {}) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, side: THREE.DoubleSide, depthWrite: false, ...o });
  const poe = (obj, vida, passo) => { cena.add(obj); vivos.push({ obj, vida, t: 0, passo }); return obj; };
  const F = {
    lista: vivos,
    atualizar(dt) {
      for (let i = fila.length - 1; i >= 0; i--) if ((fila[i].t -= dt) <= 0) { const f = fila[i].f; fila.splice(i, 1); f(); }
      for (let i = vivos.length - 1; i >= 0; i--) { const e = vivos[i]; e.t += dt; if (e.t >= e.vida) { solta(e.obj); vivos.splice(i, 1); } else e.passo(e.obj, e.t / e.vida, dt); }
    },
    limpar() { fila.length = 0; for (const e of vivos) solta(e.obj); vivos.length = 0; },
    depois(t, f) { fila.push({ t, f }); },
    estouro(p, cor, tam, vida = .2) { const g = Math.random() * 6; const m = peca(1, vida, { cor, frente: 1 }, o => vira(o, g)); m.position.copy(p); m.scale.setScalar(tam); },
    onda(p, cor, tam, vida = .3) { const g = (Math.random() - .5) * 1.4, m = peca(2, vida, { cor, frente: 1 }, o => vira(o, g)); m.position.copy(p); m.scale.set(tam, tam * .62, 1); },
    corte(p, cor, tam, rola, vida = .2) { const m = peca(3, vida, { cor, frente: 1 }, o => vira(o, rola)); m.position.copy(p); m.scale.set(tam, tam * .34, 1); },
    fumaca(p, cor, cor2, n, tam, dir, sobe = .8) { for (let i = 0; i < n; i++) { const v = V3(Math.random() - .5, Math.random() * .5, Math.random() - .5).multiplyScalar(4), g = Math.random() * 6, t0 = tam * (.6 + Math.random() * .6); if (dir) v.addScaledVector(dir, 2 + Math.random() * 3); const m = peca(4, .4 + Math.random() * .3, { cor, cor2, atras: 1 }, (o, k, dt) => { vira(o, g); v.multiplyScalar(Math.exp(-4 * dt)); o.position.addScaledVector(v, dt); o.position.y += sobe * dt; o.scale.setScalar(t0 * (.45 + .75 * Math.sqrt(k))); }); m.position.copy(p); } },
    // faíscas que saem na direção da pancada, caem e quicam no chão
    faiscas(p, dir, cor, n, forca = 1) { const chao = arena ? arena.alturaDo(p.x, p.z, p.y) + .04 : .04; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(gCaixa, mb(i % 3 ? cor : '#fff6e0', { side: THREE.FrontSide })), v = V3(Math.random() - .5, Math.random() * .9 - .15, Math.random() - .5).multiplyScalar(9 * forca); if (dir) v.addScaledVector(dir, (5 + Math.random() * 11) * forca); const g = .025 + Math.random() * .035; m.position.copy(p);
      poe(m, .3 + Math.random() * .35, (o, k, dt) => { v.y -= 24 * dt; v.multiplyScalar(Math.exp(-1.6 * dt)); o.position.addScaledVector(v, dt); if (o.position.y < chao) { o.position.y = chao; v.y = Math.abs(v.y) * .45; } o.lookAt(o.position.x + v.x, o.position.y + v.y, o.position.z + v.z); const e = g * (1 - k); o.scale.set(e, e, .06 + v.length() * .045 * (1 - k)); }); } },
    impacto(p, cor, tam = 1) { F.estouro(p, cor, .75 * tam); F.onda(p, cor, .95 * tam, .28); F.faiscas(p, null, cor, Math.round(6 * tam), .7 + tam * .3); },
    // golpe comum: o desenho muda com o tipo de golpe, com a força e com quem bateu
    pancada(p, dir, { cor, forte: f, tipo, id, arco: a = 0, pes }) {
      const rola = a === 1.5 ? 1.45 : a === -1.4 ? -1.2 : a === .2 ? .1 : a > 1 ? -.45 : .45, lado = rola + (Math.random() - .5) * .3;
      if (tipo === 'defesa') { F.onda(p, cor, .9, .22); F.faiscas(p, V3(0, .4, 0).addScaledVector(dir, -.5), cor, 9, .8); return; }
      if (tipo === 'corte') { F.corte(p, cor, f ? 2.2 : 1.5, lado, f ? .24 : .18); if (f) F.depois(.04, () => F.corte(p, cor, 1.6, lado + 1.1, .2)); F.estouro(p, cor, f ? .95 : .55, .16); }
      else { F.estouro(p, cor, f ? 1.15 : .7, f ? .2 : .15); F.onda(p, cor, f ? 1.9 : 1.1, f ? .34 : .24); if (f) F.depois(.05, () => F.onda(p, '#fff1d6', 2.3, .28)); }
      F.faiscas(p, dir, cor, f ? 20 : 9, f ? 1.35 : .9);
      if (id === 'caco') F.faiscas(p, dir, '#ff7a10', f ? 8 : 3, .6);
      else if (id === 'navalha') { for (let i = 0; i < (f ? 3 : 1); i++) F.depois(.03 * (i + 1), () => F.corte(mais(p, V3(Math.random() - .5, 0, Math.random() - .5), .8, (Math.random() - .5) * .8), '#ff6fa8', 1.1, lado + (Math.random() - .5) * 1.2, .18)); }
      else if (id === 'marreta') F.fumaca(p, '#f4f0e6', '#b9b2c4', f ? 6 : 2, f ? .8 : .45, dir);
      else if (id === 'trilho') { for (let i = 1; i < (f ? 4 : 2); i++) F.depois(i * .035, () => F.onda(mais(p, dir, i * .7), cor, 1.1 - i * .15, .22)); }
      else if (id === 'calcario') { F.fumaca(p, '#d8ccb4', '#94867a', f ? 6 : 2, f ? .95 : .55, dir); F.destrocos({ x: p.x, y: p.y - 1.1, z: p.z }, [0x9a8c80, 0xcfc2a8, 0x6f655e], f ? 9 : 3); }
      else if (id === 'enguia') for (let i = 0; i < (f ? 6 : 3); i++) { const g = Math.random() * 6.28, r = f ? 2 : 1.1; F.fio(p, p.clone().add(V3(Math.cos(g) * r, (Math.random() - .4) * r, Math.sin(g) * r)), i % 2 ? '#fff' : cor, .06, .2, .3); }
      if (f && pes) { F.anel(pes, '#fff1d6', 3.2, .35); F.fumaca(pes, '#c9b2b0', '#7d6674', 5, .75, null, .3); }
    },
    anel(p, cor, raio, vida = .4, deitado = true) { const m = new THREE.Mesh(gAnel, mb(cor)); m.position.copy(p); if (deitado) m.rotation.x = -Math.PI / 2; poe(m, vida, (o, k) => { o.scale.setScalar(.3 + raio * (1 - (1 - k) ** 3)); o.material.opacity = 1 - k; if (!deitado) o.lookAt(cam.position); }); },
    poeira(p, n = 5) { F.fumaca(mais(p, V3(0, 0, 0), 0, .15), '#d8c0b8', '#8d7480', Math.ceil(n * .7), .42, null, .4); },
    arco(f, giro, cor, tam) { const corte = f.d.somGolpe === 'corte', g0 = giro > 1 ? -1 : 1, g = peca(0, corte ? .27 : .2, { cor, L: corte ? .46 : .2, dir: g0 }, (o, k) => o.scale.setScalar(tam * (.9 + .16 * k))), dir = f.frente();
      g.position.copy(f.pos).addScaledVector(dir, .35); g.position.y += 1.15; g.scale.setScalar(tam * .9);
      g.rotation.order = 'YXZ'; g.rotation.y = f.yaw - Math.PI / 2; g.rotation.x = Math.abs(Math.sin(giro)) > .7 ? (Math.random() - .5) * .5 : -Math.PI / 2 + (giro ? .45 : -.45); },
    explosao(p, cor, tam) { for (const [c, s, v] of [['#fff', .6, .18], [cor, 1, .42], ['#f7e08a', .75, .3]]) { const m = new THREE.Mesh(gEsf, mb(c, { side: THREE.FrontSide })); m.position.copy(p); poe(m, v, (o, k) => { o.scale.setScalar(tam * s * (.35 + .85 * Math.sqrt(k))); o.material.opacity = .62 * (1 - k); }); } F.impacto(p, cor, 2.4); F.anel(p, '#fff1d6', tam * 2.1, .45); },
    destrocos(p, cores, n) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(gCaixa, new THREE.MeshLambertMaterial({ color: cores[i % cores.length] })); m.scale.set(.15 + Math.random() * .5, .1 + Math.random() * .15, .15 + Math.random() * .5); m.position.set(p.x + (Math.random() - .5) * 2, p.y + .4 + Math.random() * 1.8, p.z + (Math.random() - .5) * 2);
        const v = V3((Math.random() - .5) * 11, 4 + Math.random() * 7, (Math.random() - .5) * 11), r = Math.random() * 9; poe(m, 1 + Math.random() * .5, (o, k, dt) => { v.y -= 24 * dt; o.position.addScaledVector(v, dt); if (o.position.y < .1) { o.position.y = .1; v.set(v.x * .5, Math.abs(v.y) * .35, v.z * .5); } o.rotation.x += r * dt; o.rotation.z += r * dt; if (k > .8) o.scale.multiplyScalar(.9); }); } },
    risco(a, b, cor, esp = .5, vida = .3) { const m = new THREE.Mesh(gPlano, mb(cor)), d = b.clone().sub(a), l = d.length(); if (l < .05) { m.material.dispose(); return; } m.position.copy(a).addScaledVector(d, .5); m.rotation.y = Math.atan2(-d.z, d.x); m.scale.set(l, esp, 1); poe(m, vida, (o, k) => { o.scale.y = esp * (1 - k); o.material.opacity = 1 - k; }); },
    rachadura(p) { for (let i = 0; i < 11; i++) { const m = new THREE.Mesh(gPlano, mb('#150c1c')), a = i / 11 * 6.28 + Math.random() * .4, l = 2.4 + Math.random() * 3.6; m.rotation.set(-Math.PI / 2, 0, a); m.position.set(p.x + Math.cos(a) * l / 2, p.y + .03 + i * .001, p.z - Math.sin(a) * l / 2); m.scale.set(l, .1 + Math.random() * .22, 1); poe(m, 4, (o, k) => { o.material.opacity = Math.min(1, 4 * (1 - k)); }); } },
    fio(a, b, cor, esp = .08, vida = .16, quebra = .5) { const n = Math.max(3, Math.round(a.distanceTo(b) * 1.4)); let p = a.clone(); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(quebra * 2)); const m = new THREE.Mesh(gCaixa, mb(i % 3 ? cor : '#fff', { side: THREE.FrontSide })), l = p.distanceTo(q); m.position.copy(p).lerp(q, .5); m.lookAt(q); const e0 = esp * .42; m.scale.set(e0, e0, l); poe(m, vida, (o, k) => { o.scale.x = o.scale.y = e0 * (1 - k); o.material.opacity = 1 - k * k; }); p = q; } },
    glitch(p) { for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(gPlano, mb(['#fff', '#2fd0b8', '#ff5a36', '#120b18'][i % 4])), y = Math.random() * 2; poe(m, .3, (o, k) => { o.position.set(p.x + (Math.random() - .5) * 1.1, p.y + y, p.z + (Math.random() - .5) * 1.1); o.scale.set(.2 + Math.random() * 1.1, .05 + Math.random() * .12, 1); o.quaternion.copy(cam.quaternion); o.material.opacity = 1 - k; }); } },
  };
  return F;
})();

const QUANDO = { onda: .13, fenda: .22, caldeira: .22, tiro: .2, gancho: .16, rocha: .26, faisca: .12, descarga: .2 };

/* ================= impacto de cada lutador no Modo Ritmo ================= */
const mais = (p, v, k, y = 0) => p.clone().addScaledVector(v, k).add(V3(0, y, 0));
const GOLPE_FX = {
  caco(p, chao, g, cor, l) { for (const s of g ? [1, -1] : [RITMO.lado]) FX.fio(mais(p, l, -2.3 * s, 1.5), mais(p, l, 2.3 * s, -1), s > 0 ? '#fff1d6' : cor, g ? .13 : .08, .24, 0); FX.impacto(p, '#ffb14a', g ? 2.3 : 1.2); if (g) FX.destrocos(p, [0xffb14a, 0x8a8f98], 5); },
  trilho(p, chao, g, cor, l, f, a) { const b = a.pos.clone(); b.y += 1.3; FX.fio(b, mais(p, f, g ? 9 : 4), '#fff', g ? .16 : .09, .2, 0); FX.fio(b, mais(p, f, g ? 9 : 4), cor, g ? .32 : .18, .13, 0); for (let i = 1; i < (g ? 4 : 2); i++) FX.anel(mais(p, f, i * 1.6), cor, 1.9 - i * .35, .28 + i * .07, false); FX.impacto(p, cor, g ? 1.9 : 1); },
  marreta(p, chao, g, cor) { FX.impacto(p, cor, g ? 2.2 : 1.2); if (g) { FX.rachadura(chao); FX.poeira(chao, 9); FX.destrocos(chao, [0x4b4257, 0xf2c21a, 0x33283f], 9); } else FX.poeira(chao, 3); },
  navalha(p, chao, g, cor, l, f) { for (let i = 0; i < (g ? 6 : 2); i++) { const a = Math.random() * 3.14, v = l.clone().multiplyScalar(Math.cos(a) * 2.6).add(V3(0, Math.sin(a) * 1.7, 0)); FX.depois(i * .022, () => FX.fio(p.clone().sub(v), p.clone().add(v), i % 2 ? '#fff' : cor, .05, .26, 0)); } FX.impacto(p, cor, g ? 1.6 : .9); },
  calcario(p, chao, g, cor) { FX.impacto(p, '#efe2c0', g ? 2.4 : 1.3); FX.destrocos(chao, [0x9a8c80, 0xcfc2a8, 0x6f655e], g ? 16 : 4); if (g) { FX.rachadura(chao); FX.poeira(chao, 12); } },
  enguia(p, chao, g, cor) { for (let i = 0; i < (g ? 7 : 3); i++) { const a = Math.random() * 6.28, r = g ? 3.4 : 1.8; FX.fio(p, p.clone().add(V3(Math.cos(a) * r, (Math.random() - .3) * r, Math.sin(a) * r)), i % 2 ? '#fff' : cor, .08, .24, .45); } FX.impacto(p, cor, g ? 1.9 : 1); },
};

/* ================= lutador ================= */
const GRAV = 27, VIDA = 1000;
const gSombra = new THREE.CircleGeometry(.62, 20);
class Lutador {
  constructor(id, M) {
    this.id = id; this.d = LUTADORES[id]; this.M = M; this.raiz = M.raiz; this.raio = this.d.raio || .5; this.raiz.rotation.order = 'YXZ';
    Object.assign(this, { pos: V3(), vel: V3(), yaw: 0, fase: 0, incl: 0 });
    this.sombra = new THREE.Mesh(gSombra, new THREE.MeshBasicMaterial({ color: 0x0e0714, transparent: true, opacity: .4, depthWrite: false }));
    this.sombra.rotation.x = -Math.PI / 2; cena.add(this.raiz, this.sombra); this.recomecar(0, 0, 0);
  }
  mostrar(v) { this.ativo = v; this.raiz.visible = this.sombra.visible = v; }
  recomecar(x, z, yaw) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.yaw = yaw;
    Object.assign(this, { vida: VIDA, vidaLenta: VIDA, mana: 20, armadura: 0, mult: 1, guarda: 100, est: 'livre', t: 0, chao: true, pulos: 0, inv: 0, esperaDash: 0, dashAr: 0, golpe: null, idx: 0, fila: false, acertou: false, stun: 0, combo: 0, comboT: 0, danoCombo: 0, juggle: 0, flash: 0, tGuarda: 0, dirDash: V3(), marcado: 0, fila_t: 0, visivel: true, pousou: 0, baque: 0, tAr: 0, dorF: 0, treme: 0, molas: null, reac: null, reacT: 9, golpesAr: 0 });
  }
  frente() { return V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }
  ir(e) { this.est = e; this.t = 0; }
  encarar(o, forca = 1) { const a = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z); this.yaw += difAng(this.yaw, a) * forca; }
  distH(o) { return Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z); }
  indefeso() { return ['dor', 'voa', 'tonto'].includes(this.est); }

  atualizar(dt, c, o) {
    this.t += dt; this.inv = Math.max(0, this.inv - dt); this.esperaDash -= dt; this.flash = Math.max(0, this.flash - dt * 7); this.fila_t -= dt; this.pousou -= dt; this.tAr = this.chao ? 0 : this.tAr + dt;
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = this.danoCombo = 0;
    this.mana = Math.min(100, this.mana + (RITMO.on && this === eu ? 0 : dt * 1.6)); this.armadura -= dt;
    if (this.est !== 'guarda') this.guarda = Math.min(100, this.guarda + dt * 16);
    if (this.marcado > 0) { this.marcado -= dt; this.vel.set(0, 0, 0); this.gravidade = 0; } else this.gravidade = GRAV;
    if (c.ataque) this.fila_t = .22;

    // Estática: some no meio do combo do rival e reaparece nas costas dele
    if (c.dash && this.indefeso() && this.mana >= 35 && !this.marcado && this.t > .04) {
      this.mana -= 35; FX.glitch(this.pos); Som.sfx('sumir');
      const f = o.frente(); this.pos.copy(o.pos).addScaledVector(f, -1.7); this.pos.y = Math.max(o.pos.y, arena.alturaDo(this.pos.x, this.pos.z, o.pos.y + .5)); arena.colidir(this.pos, this.raio);
      this.vel.set(0, 0, 0); this.encarar(o); this.inv = .45; this.juggle = 0; o.combo = o.comboT = o.danoCombo = 0; FX.glitch(this.pos); aviso(this, 'ESTÁTICA'); this.ir('livre');
    }

    const mov = V3(c.mx, 0, c.mz), forca = Math.min(1, mov.length()); if (forca > .01) mov.normalize();
    switch (this.est) {
      case 'livre': {
        const pesado = this.d.peso ** 1.3, acel = this.chao ? (this.pousou > 0 ? 8 : 13) / pesado : 4.5; // quem pesa mais demora pra arrancar, frear e virar
        this.vel.x = suave(this.vel.x, mov.x * forca * this.d.vel, acel, dt); this.vel.z = suave(this.vel.z, mov.z * forca * this.d.vel, acel, dt);
        if (forca > .15) this.yaw += difAng(this.yaw, Math.atan2(mov.x, mov.z)) * Math.min(1, dt * 14 / pesado); else if (this.chao) this.encarar(o, Math.min(1, dt * 8));
        this.acoes(c, o, mov, forca);
        if (this.est === 'livre' && c.guarda && this.chao) { this.ir('guarda'); this.encarar(o); }
        break; }
      case 'guarda':
        this.vel.x = suave(this.vel.x, 0, 12, dt); this.vel.z = suave(this.vel.z, 0, 12, dt); this.encarar(o, Math.min(1, dt * 10));
        if (c.dash) this.dash(mov, forca, o); else if (!c.guarda && this.t > .12) this.ir('livre');
        break;
      case 'dash': {
        const alvo = this.perseguir;
        if (alvo) { const d = o.pos.clone().sub(this.pos); if (this.distH(o) < 1.7 && Math.abs(d.y) < 1.4) { this.vel.multiplyScalar(.15); this.ir('livre'); this.acoes(c, o, mov, forca); break; } this.dirDash.copy(d.normalize()); this.encarar(o); }
        const v = alvo ? 27 : 23; this.vel.x = this.dirDash.x * v; this.vel.z = this.dirDash.z * v; this.vel.y = alvo && !this.chao ? this.dirDash.y * v : 0; this.gravidade = 0;
        if (this.t > (alvo ? .5 : .2)) { this.vel.multiplyScalar(.35); this.ir('livre'); }
        else if (c.pulo && this.pulos < 2) { this.vel.multiplyScalar(.45); this.ir('livre'); this.pular(); }
        else if (this.fila_t > 0 && this.t > .08 && !alvo) { this.ir('livre'); this.acoes(c, o, mov, forca); }
        break; }
      case 'golpe': this.golpear(dt, c, o, mov, forca); break;
      case 'especial': this.especial(dt, o); break;
      case 'skill': this.usarSkill(dt, o); break;
      case 'dor': this.vel.x = suave(this.vel.x, 0, 5, dt); this.vel.z = suave(this.vel.z, 0, 5, dt); if (this.t > this.stun) { this.juggle = 0; this.ir('livre'); } break;
      case 'tonto': this.vel.x = suave(this.vel.x, 0, 6, dt); this.vel.z = suave(this.vel.z, 0, 6, dt); if (this.t > this.stun) this.ir('livre'); break;
      case 'voa': if (this.puxado > 0 && (this.puxado -= dt) <= 0) { this.vel.x *= .1; this.vel.z *= .1; } break;
      case 'chao': this.vel.x = suave(this.vel.x, 0, 7, dt); this.vel.z = suave(this.vel.z, 0, 7, dt); if (this.t > .5 && this.vida > 0) { this.inv = .5; this.juggle = 0; this.ir('livre'); } break;
      case 'fora': case 'vence': this.vel.x = suave(this.vel.x, 0, 8, dt); this.vel.z = suave(this.vel.z, 0, 8, dt); break;
    }
    // física
    this.vel.y -= this.gravidade * dt; this.pos.addScaledVector(this.vel, dt);
    const forte = Math.hypot(this.vel.x, this.vel.z) > 6;
    const b = arena.colidir(this.pos, this.raio);
    if (b && forte && (this.est === 'voa' || this.est === 'especial')) {
      if (b.barraca) quebrar(b); else if (this.est === 'voa' && this.t > .05) { this.vel.x *= -.3; this.vel.z *= -.3; FX.poeira(this.pos, 6); tremer(.25); }
    }
    const h = arena.alturaDo(this.pos.x, this.pos.z, this.pos.y + .05);
    if (this.chao && !['especial', 'chao', 'fora', 'vence'].includes(this.est)) for (const j of arena.jatos) if (j.on && Math.hypot(j.x - this.pos.x, j.z - this.pos.z) < j.r) { this.vel.y = 17; this.chao = false; this.pulos = 1; this.pos.y += .1; Som.sfx('vapor'); FX.poeira(this.pos, 8); if (this.est !== 'voa' && this.est !== 'dor') this.ir('livre'); break; }
    if (this.pos.y <= h && this.vel.y <= 0) {
      const v = -this.vel.y; this.pos.y = h; this.vel.y = 0;
      if (!this.chao) { this.chao = true; this.pulos = this.dashAr = this.golpesAr = 0; this.baque = lim((v - 4) / 13 * Math.sqrt(this.d.peso), 0, 1); this.pousou = .1 + .16 * this.baque; if (v > 5) FX.poeira(this.pos, 4 + Math.round(5 * this.baque));
        if (this.est === 'livre') { this.vel.x *= 1 - .4 * this.baque; this.vel.z *= 1 - .4 * this.baque; this.sacode(5 * this.baque, 0); if (this.d.peso > 1.3) { Som.sfx('pisada'); tremer(.45 * this.baque); FX.anel(this.pos.clone().setY(h + .05), '#d8b8ac', 1.8, .3); } }
        if (this.est === 'voa') { this.ir('chao'); this.inv = 1; Som.sfx('queda'); if (v > 14) { tremer(.35); FX.anel(this.pos.clone().setY(h + .05), '#fff1d6', 2.4); } }
        if (this.est === 'golpe' && this.golpe.aereo) { if (this.golpe.queda) { tremer(.4); FX.anel(this.pos.clone().setY(h + .05), this.d.cor, 3); } if (this.acertou || this.t < this.golpe.hit) this.ir('livre'); } }
    } else if (this.pos.y > h + .06) this.chao = false;
  }
  acoes(c, o, mov, forca) {
    const final = this === eu && RITMO.podeFinal();
    if (c.especial && (this.mana >= 100 || final) && this.chao) { if (this === eu) RITMO.acabar(); this.mana = 0; this.encarar(o); this.ir('especial'); this.vel.set(0, 0, 0); this.fez = 0; this.golpeEm = 0; this.vezes = 0; cine = { f: this, t: 0 }; aviso(this, this.d.especial.toUpperCase(), true); Som.sfx('carga'); return; }
    if (c.s1 && this.iniciarSkill(0, o)) return; if (c.s2 && this.iniciarSkill(1, o)) return;
    if (c.dash) { this.dash(mov, forca, o); return; }
    if (c.pulo && this.pulos < 2) { this.pular(); return; }
    if (this.fila_t > 0) { this.fila_t = 0; this.iniciarGolpe(0, o); }
  }
  iniciarSkill(n, o, mult = this.mult) {
    const s = this.d.skills[n]; if (this.mana < s.custo) { if (this === eu) { Som.sfx('vazio'); aviso(this, 'SEM MANA'); } return false; }
    this.mana -= s.custo; this.sk = n; this.fez = 0; this.vezes = 0; this.forcaSk = mult; this.encarar(o); this.ir('skill'); Som.sfx('tecnica', s.tipo); FX.anel(this.pos.clone().setY(this.pos.y + .06), this.d.cor, 2.2, .3); return true;
  }
  usarSkill(dt, o) {
    const m = this.forcaSk, f = this.frente(), tipo = this.d.skills[this.sk].tipo, cor = this.d.cor, perto = r => this.distH(o) < r + o.raio - .5 && Math.abs(o.pos.y - this.pos.y) < 2.2;
    const quebra = r => { for (const b of arena.barracas) if (b.vivo && Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < r) quebrar(b); };
    if (tipo === 'ciclone') { // gira andando e puxa o rival
      this.gravidade = 5; const d = this.distH(o); if (d > 1) this.encarar(o, Math.min(1, dt * 9)); this.vel.x = f.x * 8; this.vel.z = f.z * 8;
      if (this.t > .1 + this.vezes * .13 && this.vezes < 5) { const u = this.vezes++ === 4; FX.arco(this, this.vezes % 2 ? 0 : .4, u ? '#fff1d6' : this.d.corGolpe, 2.9); Som.sfx('corte'); if (perto(2.9)) acertar(this, o, { dano: (u ? 48 : 21) * m, emp: u ? 9 : 1.5, sobe: u ? 12 : 0, gd: 13, skill: 1, forte: u }); quebra(2.4); }
      if (this.t > .85) this.ir('livre'); return; }
    this.vel.x = suave(this.vel.x, 0, 12, dt); this.vel.z = suave(this.vel.z, 0, 12, dt); if (['onda', 'tiro', 'faisca', 'gancho'].includes(tipo)) this.gravidade = 6;
    const quando = QUANDO[tipo];
    if (!this.fez && this.t > quando) { this.fez = 1; const p = this.pos.clone(); p.y += 1.1;
      if (tipo === 'onda' || tipo === 'tiro' || tipo === 'rocha') { TIROS[tipo](this, m); if (tipo === 'onda') { FX.arco(this, 0, this.d.corGolpe, 2.6); Som.sfx('onda'); } else { FX.impacto(p.addScaledVector(f, 1.2), cor, 1); tremer(.35); Som.sfx(tipo); } }
      else if (tipo === 'fenda') { TIROS.fenda(this, m); FX.rachadura(this.pos.clone().addScaledVector(f, .8)); tremer(.5); Som.sfx('terremoto'); }
      else if (tipo === 'caldeira') { this.armadura = 4; FX.explosao(p, '#e8f4f0', 2); for (let i = 0; i < 4; i++) FX.poeira(p, 6); FX.anel(this.pos.clone().setY(this.pos.y + .07), cor, 5, .4); tremer(.5); Som.sfx('vapor'); if (perto(4.6)) acertar(this, o, { dano: 78 * m, emp: 11, sobe: 8, gd: 70, skill: 1, forte: 1 }); }
      else if (tipo === 'gancho') { const d = this.distH(o), ok = d < 15 && Math.abs(o.pos.y - this.pos.y) < 5, q = ok ? o.pos.clone().setY(o.pos.y + 1) : p.clone().addScaledVector(f, 13); FX.fio(p, q, '#d8dde0', .09, .3, .05); Som.sfx('gancho');
        if (ok && acertar(this, o, { dano: 46 * m, emp: 0, gd: 30, skill: 1, longe: 1 }) === 'pegou') { const k = Math.max(0, d - 1.6) / .32; o.vel.set(-f.x * k, (this.pos.y - o.pos.y) / .32 + 4, -f.z * k); o.chao = false; o.ir('voa'); o.puxado = .32; } }
      else if (tipo === 'faisca') { FX.glitch(this.pos); const de = p.clone(); if (this.distH(o) < 16) { const t = o.frente(); this.pos.copy(o.pos).addScaledVector(t, -1.6); this.pos.y = Math.max(o.pos.y, arena.alturaDo(this.pos.x, this.pos.z, o.pos.y + .5)); arena.colidir(this.pos, this.raio); this.encarar(o); } FX.fio(de, this.pos.clone().setY(this.pos.y + 1.1), cor, .12, .3, .5); FX.glitch(this.pos); Som.sfx('estatica'); if (perto(2.8)) acertar(this, o, { dano: 64 * m, emp: 5, gd: 26, skill: 1, forte: 1, choque: 1 }); }
      else if (tipo === 'descarga') { for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; FX.fio(p, this.pos.clone().add(V3(Math.cos(a) * 5, .1 + Math.random() * 1.6, Math.sin(a) * 5)), cor, .11, .34, .6); } FX.anel(this.pos.clone().setY(this.pos.y + .07), cor, 5.4, .4); tremer(.45); Som.sfx('estatica'); Som.sfx('explosao'); if (perto(5)) acertar(this, o, { dano: 72 * m, emp: 4, gd: 45, skill: 1, forte: 1, choque: 1 }); quebra(4); } }
    if (this.t > quando + .3) this.ir('livre');
  }
  // golpe do Modo Ritmo: voa até o rival e acerta junto com a batida
  golpeRitmo(r, o) {
    if (['voa', 'tonto', 'chao', 'fora', 'especial', 'skill'].includes(this.est)) return; // levando golpe comum, acertar o tempo devolve o controle
    const quando = lim(r.espera, .05, .14), l = this.d.combo, i = (this.idx + 1) % l.length, d = this.distH(o), lanca = RITMO.seq % 8 === 0; this.idx = i; this.acertou = this.soltou = false; this.ir('golpe'); this.encarar(o); this.rastro = this.pos.clone();
    this.golpe = { ...l[i], hit: quando, dur: quando + .22, dano: this.d.danoRitmo * r.mult, alc: 3.1, emp: r.grave ? 4 : 2, sobe: lanca ? 11 : undefined, gd: r.grave ? 40 : 16, forte: r.grave, giro: 0, queda: 0, aereo: false, ritmo: r };
    this.avanco = d < 11 ? Math.max(0, d - 1.5) / quando : 14; this.subida = d < 11 ? lim((o.pos.y - this.pos.y) / quando, -60, 60) : 0;
  }
  impactoRitmo(r) {
    const p = ele.pos.clone(); p.y += 1; const chao = ele.pos.clone().setY(arena.alturaDo(ele.pos.x, ele.pos.z, ele.pos.y + .1) + .06), g = r.grave, cor = this.d.cor, F = r.perf ? 1 : .7, f = this.frente(), lado = V3(-f.z, 0, f.x);
    FX.anel(p, r.perf ? '#f7d23e' : '#2fd0b8', g ? 3.6 : 2.2, .3, false); if (g) { FX.anel(chao, cor, 6 + r.seq * .15, .45); FX.anel(chao, '#fff1d6', 4, .3); }
    (GOLPE_FX[this.id] || GOLPE_FX.caco)(p, chao, g, cor, lado, f, this);
    // câmera: soco para dentro, tranco de lado e parada seca
    RITMO.lado *= -1; RITMO.soco = Math.max(RITMO.soco, (g ? 1 : .5) * F); RITMO.giro += RITMO.lado * (g ? .085 : .035) * F; socoFov = Math.max(socoFov, (g ? 1.25 : .5) * F); tremer((g ? .85 : .35) * F);
    congela = Math.max(congela, Math.min((g ? .14 : .06) * F, RITMO.proxima() * .35)); vibra(g ? 55 : 20);
    if (g && r.perf && tempo - RITMO.ultClarao > .7) { RITMO.ultClarao = tempo; const e = $('#clarao'); e.classList.remove('ver'); void e.offsetWidth; e.classList.add('ver'); }
  }
  pular() { this.vel.y = this.d.pulo; this.chao = false; this.tAr = this.golpesAr = 0; this.pulos++; Som.sfx('pulo'); if (this.pulos === 2) FX.anel(this.pos.clone(), '#fff1d6', 1.2, .25); else FX.poeira(this.pos, 3); }
  dash(mov, forca, o) {
    if (this.esperaDash > 0 || (!this.chao && this.dashAr >= 2)) return;
    if (!this.chao) this.dashAr++;
    const ate = o.pos.clone().sub(this.pos); ate.y = 0; ate.normalize();
    this.perseguir = forca < .15 || mov.dot(ate) > .75; this.dirDash.copy(this.perseguir ? ate : mov);
    if (!this.perseguir) { this.yaw = Math.atan2(mov.x, mov.z); this.inv = Math.max(this.inv, .16); }
    this.esperaDash = .42; this.ir('dash'); Som.sfx('dash'); FX.poeira(this.pos, 4); this.rastro = this.pos.clone();
  }
  iniciarGolpe(i, o) {
    const ar = !this.chao, lista = ar ? this.d.aereo : this.d.combo; if (i >= lista.length) return;
    if (ar && this.golpesAr++ >= lista.length) return; // uma sequência por pulo: sem isso, cada golpe segura o corpo no ar e ele nunca cai
    this.golpe = { ...lista[i], aereo: ar }; this.idx = i; this.acertou = false; this.soltou = false; this.ir('golpe');
    const d = this.distH(o); if (d < 6) { this.encarar(o); this.avanco = lim((d - 1.3) / this.golpe.hit * .8, 0, ar ? 11 : 13); } else this.avanco = 4;
    if (ar) { this.vel.y = this.golpe.sobe < 0 ? 3.5 : 2; }
  }
  golpear(dt, c, o, mov, forca) {
    const g = this.golpe, f = this.frente();
    if (g.ritmo) { this.gravidade = 0; const k = this.t < g.hit ? this.avanco : 0; this.vel.set(f.x * k, this.t < g.hit ? this.subida : 0, f.z * k); if (k > 20) { const a = this.rastro.clone(), b = this.pos.clone(); a.y += 1; b.y += 1; FX.risco(a, b, this.d.cor, .9, .22); this.rastro.copy(this.pos); } }
    else {
    const v = this.t < g.hit ? this.avanco : 0; this.vel.x = suave(this.vel.x, f.x * v, 22, dt); this.vel.z = suave(this.vel.z, f.z * v, 22, dt); }
    if (g.aereo) { this.gravidade = g.queda && this.t > g.hit ? 70 : 9; }
    if (!this.soltou && this.t > g.hit * .7) { this.soltou = true; Som.sfx(this.d.somGolpe); FX.arco(this, g.arco, this.d.corGolpe, g.alc * (g.forte ? .95 : .82)); }
    if (!this.acertou && this.t >= g.hit && this.t < g.hit + .1) {
      const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d < g.alc + o.raio - .5 && Math.abs(o.pos.y - this.pos.y) < 1.9 && (d < .8 || (dx * f.x + dz * f.z) / d > .1)) { this.acertou = acertar(this, o, g); if (g.ritmo && this.acertou === 'pegou') this.impactoRitmo(g.ritmo); }
      if (g.forte) for (const b of arena.barracas) if (b.vivo && Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < 2.6 && (b.x - this.pos.x) * f.x + (b.z - this.pos.z) * f.z > 0) quebrar(b);
    }
    const podeSair = this.t > g.dur * (this.acertou ? .55 : .8);
    if (podeSair) {
      if (this.acertou && (c.s1 || c.s2) && this.iniciarSkill(c.s1 ? 0 : 1, o)) return;
      if (this.acertou && c.dash) { this.dash(mov, forca, o); if (this.est === 'dash') return; }
      if (this.acertou && c.pulo && this.pulos < 2) { this.ir('livre'); this.pular(); if (!o.chao) this.vel.y += 1.5; this.encarar(o); return; }
      const lista = g.aereo ? this.d.aereo : this.d.combo;
      if (this.fila_t > 0 && this.idx + 1 < lista.length && this.t > g.dur * .62 && (!g.aereo || !this.chao)) { this.fila_t = 0; this.iniciarGolpe(this.idx + 1, o); return; }
    }
    if (this.t > g.dur) this.ir('livre');
  }
  especial(dt, o) {
    const C = .95, tipo = this.d.tipoEsp, cor = this.d.cor; // C = tempo da cena de abertura
    if (this.t < C) { this.vel.set(0, 0, 0); this.gravidade = 0; return; }
    const t = this.t - C, f = this.frente(), chao = y => this.pos.clone().setY(this.pos.y + (y || .07));
    if (tipo === 'corte') {
      if (!this.fez) { this.fez = 1; this.encarar(o); this.origem = this.pos.clone(); Som.sfx('dash'); this.pegou = false; tremer(.3); }
      if (t < .26) { const f = this.frente(); this.vel.set(f.x * 62, 0, f.z * 62); this.gravidade = 0;
        if (!this.pegou && this.distH(o) < 2.1 + o.raio - .5 && Math.abs(o.pos.y - this.pos.y) < 2.2) { const r = acertar(this, o, { dano: 40, emp: 0, gd: 50, alc: 3, especial: 1 }); this.pegou = r; if (r === 'pegou') o.marcado = .55; } }
      else { if (this.fez === 1) { this.fez = 2; this.vel.multiplyScalar(.05); const a = this.origem.clone().setY(this.pos.y + 1.1), b = this.pos.clone().setY(this.pos.y + 1.1); FX.risco(a, b, '#ff5a1f', 1.5, .6); FX.risco(a, b, '#fff1d6', .5, .5); }
        this.vel.x = suave(this.vel.x, 0, 12, dt); this.vel.z = suave(this.vel.z, 0, 12, dt);
        if (this.fez === 2 && t > .62) { this.fez = 3; if (this.pegou === 'pegou' && o.vida > 0) { o.marcado = 0; const p = o.pos.clone(); p.y += 1; FX.explosao(p, '#ff5a1f', 2.6); Som.sfx('explosao'); tremer(.9); acertar(this, o, { dano: 215, emp: 13, sobe: 11, gd: 0, alc: 3, especial: 1, forte: 1, certo: 1 }); } } }
      if (t > .95) this.ir('livre');
    } else if (tipo === 'prensa') {
      if (!this.fez) { this.fez = 1; this.encarar(o); const f = this.frente(), v = lim(this.distH(o) - 1.2, 0, 9) / .42; this.vel.set(f.x * v, GRAV * .21, f.z * v); this.chao = false; Som.sfx('pulo'); }
      if (this.fez === 1 && t > .38 && this.chao) { this.fez = 2; this.vel.set(0, 0, 0); const p = this.pos.clone().addScaledVector(f, .8); p.y += .06; this.golpeEm = t;
        FX.rachadura(p); FX.explosao(p, '#f2c21a', 2.2); FX.anel(p, '#ff7a3c', 8, .5); FX.anel(p, '#fff1d6', 6, .4); FX.destrocos(p, [0x4b4257, 0x6b5f78, 0x33283f], 16); Som.sfx('explosao'); tremer(1.1);
        for (const b of arena.barracas) if (b.vivo && Math.hypot(b.x - p.x, b.z - p.z) < 6) quebrar(b);
        const d = this.distH(o); if (d < 7.5 && o.pos.y - this.pos.y < 1.3) acertar(this, o, { dano: d < 3.5 ? 260 : 170, emp: 12, sobe: 13, gd: 90, alc: 8, especial: 1, forte: 1 }); }
      if (this.fez === 1 && t > 1.4) this.fez = 2, this.golpeEm = t;
      if (this.fez === 2 && t > this.golpeEm + .6) this.ir('livre');
    } else if (tipo === 'feixe') { // dois trilhos de luz atravessam a arena
      if (!this.fez) { this.fez = 1; this.encarar(o, 1); }
      if (this.fez === 1 && t > .1) { this.fez = 2; const f = this.frente(), l = V3(f.z, 0, -f.x), a = this.pos.clone().addScaledVector(f, 1); a.y += 1.25; const b = a.clone().addScaledVector(f, 34);
        for (const [c, e, v] of [['#5ecbff', 1.9, .7], ['#ffffff', .8, .5]]) FX.risco(a, b, c, e, v); for (const k of [-.5, .5]) { FX.risco(a.clone().addScaledVector(l, k).setY(this.pos.y + .15), b.clone().addScaledVector(l, k).setY(this.pos.y + .15), '#aee8ff', .3, .9); FX.fio(a, b, '#5ecbff', .12, .5, .5); } FX.explosao(a, '#5ecbff', 1.5); for (let i = 1; i < 6; i++) FX.anel(a.clone().addScaledVector(f, i * 3), '#aee8ff', 1.8, .35, false); Som.sfx('explosao'); Som.sfx('carga'); tremer(1.1);
        this.vel.set(-f.x * 9, 0, -f.z * 9); const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, frente = dx * f.x + dz * f.z, lado = Math.abs(dx * f.z - dz * f.x); for (const s of arena.barracas) { const x = s.x - this.pos.x, z = s.z - this.pos.z; if (s.vivo && x * f.x + z * f.z > 0 && Math.abs(x * f.z - z * f.x) < 1.8) quebrar(s); }
        if (frente > 0 && lado < 1.5 + o.raio && Math.abs(o.pos.y - this.pos.y) < 2.4) acertar(this, o, { dano: 245, emp: 15, sobe: 9, gd: 90, especial: 1, forte: 1 }); }
      this.vel.x = suave(this.vel.x, 0, 8, dt); this.vel.z = suave(this.vel.z, 0, 8, dt); if (t > .8) this.ir('livre');
    } else if (tipo === 'danca') { // sequência de cortes em volta do rival
      this.gravidade = 0; if (!this.fez) { this.fez = 1; this.vezes = 0; this.encarar(o); Som.sfx('dash'); this.pegou = this.distH(o) < 11; }
      if (this.pegou && this.vezes < 8 && t > .08 + this.vezes * .11) { const i = this.vezes++, u = i === 7, a = i * 2.4; const de = this.pos.clone(); this.pos.set(o.pos.x + Math.cos(a) * 1.7, o.pos.y + (i % 2) * .6, o.pos.z + Math.sin(a) * 1.7); arena.colidir(this.pos, this.raio); this.encarar(o); de.y += 1; FX.risco(de, this.pos.clone().setY(this.pos.y + 1), '#ff6fa8', .7, .3); FX.arco(this, i % 2 ? 0 : 1.5, i % 2 ? '#ffb3d0' : '#fff', 2.8); Som.sfx('corte'); this.fez = 2; this.golpeEm = t;
        const r = acertar(this, o, { dano: u ? 118 : 24, emp: u ? 13 : 0, sobe: u ? 13 : 0, gd: 14, especial: 1, forte: u, certo: i > 0 && o.marcado > 0 }); if (r === 'pegou' && !u) o.marcado = .2; else if (r !== 'pegou') this.pegou = false; }
      this.vel.set(0, 0, 0); if (t > (this.pegou ? 1.25 : .45)) this.ir('livre');
    } else if (tipo === 'atropelo') { // couraça fechada, passa por cima de tudo
      if (!this.fez) { this.fez = 1; this.encarar(o); Som.sfx('dash'); this.pegou = false; }
      if (t < .85 && this.fez === 1) { if (!this.pegou) this.encarar(o, Math.min(1, dt * 3)); const f = this.frente(); this.vel.x = f.x * 23; this.vel.z = f.z * 23; if (Math.random() < .5) FX.poeira(this.pos, 3); tremer(.3);
        for (const b of arena.barracas) if (b.vivo && Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < 2.6) quebrar(b);
        if (!this.pegou && this.distH(o) < 2.3 && Math.abs(o.pos.y - this.pos.y) < 2.4) { this.pegou = acertar(this, o, { dano: 250, emp: 17, sobe: 12, gd: 100, especial: 1, forte: 1 }); if (this.pegou) { const p = o.pos.clone(); p.y += 1; FX.explosao(p, '#efe2c0', 2.2); FX.anel(chao(), '#c4ee4c', 6, .5); FX.destrocos(p, [0xe3d6b8, 0x7d8580], 10); Som.sfx('explosao'); tremer(1.1); } } }
      else { this.fez = 2; this.vel.x = suave(this.vel.x, 0, 9, dt); this.vel.z = suave(this.vel.z, 0, 9, dt); } if (t > 1.15) this.ir('livre');
    } else { // curto: três descargas que cobrem quase a arena toda
      if (!this.fez) { this.fez = 1; this.vezes = 0; this.encarar(o); } this.vel.x = this.vel.z = 0;
      if (this.vezes < 3 && t > .06 + this.vezes * .24) { const u = this.vezes++ === 2, p = this.pos.clone(), R = 5 + this.vezes * 1.6; p.y += 1.4; this.fez = 2; this.golpeEm = t; for (let i = 0; i < 13; i++) { const a = Math.random() * 6.28, r = R * (.6 + Math.random() * .4); FX.fio(p, V3(p.x + Math.cos(a) * r, Math.random() * 3.4, p.z + Math.sin(a) * r), i % 2 ? '#5ff0ff' : '#d9f03c', .14, .32, .8); } FX.fio(V3(p.x, 15, p.z), p, '#fff', .3, .3, .7); FX.anel(chao(), '#5ff0ff', R, .4); tremer(u ? 1.1 : .5); Som.sfx('estatica'); Som.sfx(u ? 'explosao' : 'pesado');
        for (const b of arena.barracas) if (b.vivo && Math.hypot(b.x - p.x, b.z - p.z) < R * .7) quebrar(b);
        if (this.distH(o) < R && o.pos.y - this.pos.y < 4) { const r = acertar(this, o, { dano: u ? 130 : 58, emp: u ? 12 : 0, sobe: u ? 12 : 0, gd: 34, especial: 1, forte: u, certo: o.marcado > 0, choque: 1 }); if (r === 'pegou' && !u) o.marcado = .3; } }
      if (t > 1) this.ir('livre');
    }
  }
  // o corpo dobra pro lado de onde veio o golpe: [frente, torce, tomba, cabeça frente, cabeça torce]
  reagir(g, forte) {
    const a = g.arco, k = (forte ? .75 : .42) / Math.sqrt(this.d.peso), L = Math.random() < .5 ? -1 : 1;
    const r = a === undefined || a === .2 ? [1.1, .15 * L, 0, .5, 0] // reto na barriga: fecha pra frente
      : a === 1.5 ? [.9, .25 * L, .3 * L, 1, 0] // de cima: afunda
      : a === -1.4 ? [-.9, .2 * L, 0, -1, .2 * L] // de baixo: queixo pra cima
      : a > 1 ? [-.25, 1, .35, -.2, 1.1] : [-.25, -1, -.35, -.2, -1.1]; // de lado: o rosto vira
    this.reac = r.map(v => v * k); this.reacT = 0; this.reacD = forte ? .55 : .36;
  }
  // solta energia no tronco: frente (+) ou trás (-), e torção. Fica guardada durante a pausa e aparece depois dela
  sacode(frente, torce) { const m = this.molas; if (m) { m.v[2] += frente; m.v[3] += torce; m.v[5] += frente * 1.3; m.v[6] += torce; } }
  // o corpo sente a própria velocidade: inclina pra arrancar, senta pra frear, deita na curva. Tronco e braços chegam depois, passam do ponto e assentam
  balancar(dt, parado) {
    const m = this.molas || (this.molas = { x: new Float32Array(8), v: new Float32Array(8), vx: this.vel.x, vz: this.vel.z, yaw: this.yaw }), solto = ['livre', 'guarda', 'dash', 'dor', 'tonto'].includes(this.est);
    this.ar = (this.ar || 0) + (parado ? 0 : dt) * (2.6 / Math.sqrt(this.d.peso)); const calmo = this.chao && (this.est === 'guarda' || this.est === 'livre' && Math.hypot(this.vel.x, this.vel.z) < .8) ? 1 : 0; this.quieto = suave(this.quieto || 0, calmo, 6, dt); // respira e troca o peso de lado quando está parado
    if (parado || dt <= 0) return m.x;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), ax = (this.vel.x - m.vx) / dt, az = (this.vel.z - m.vz) / dt, gira = lim(difAng(m.yaw, this.yaw) / dt, -9, 9), v = Math.hypot(this.vel.x, this.vel.z); m.vx = this.vel.x; m.vz = this.vel.z; m.yaw = this.yaw;
    const k = solto && this.chao ? 1 : 0, frente = lim(ax * s + az * c, -60, 60) * k, lado = lim(ax * c - az * s, -60, 60) * k, curva = gira * Math.min(1, v / 8) * k, g = this.est === 'golpe' ? this.golpe : null;
    const bate = g ? (this.t < g.hit * .55 ? -.14 : g.forte ? .26 : .16) : 0; // recolhe antes, joga o tronco na hora
    // 0 e 1: corpo todo (frente, lado). 2 a 4: tronco (frente, torção, lado). 5 a 7: braços
    const alvo = [frente * .0065, -lado * .005 - curva * .035, bate - frente * .003, -gira * .035 * k, lado * .003, -frente * .009 - lim(this.vel.y, -14, 14) * (this.chao ? 0 : .022), -gira * .06 * k, lado * .006];
    { const q = this.quieto, r = Math.sin(this.ar), l = Math.sin(this.ar * .43 + 1); alvo[2] += q * .045 * r; alvo[3] += q * .06 * l; alvo[4] += q * .03 * l; alvo[5] += q * .06 * Math.sin(this.ar - .7); alvo[6] += q * .04 * l; }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, P = this.d.peso;
    for (let r = 0; r < n; r++) for (let i = 0; i < 8; i++) { const f = (i < 2 ? 150 : i < 5 ? 210 : 120) / P * (g && i > 1 ? 1.8 : 1), am = 2 * Math.sqrt(f) * (i < 2 ? .6 : i < 5 ? .42 : .34); m.v[i] += ((alvo[i] - m.x[i]) * f - m.v[i] * am) * h; m.x[i] = lim(m.x[i] + m.v[i] * h, -.6, .6); }
    return m.x;
  }
  posar(dt, tempo, parado) {
    if (parado) this.flash = Math.max(0, this.flash - dt * 9); this.reacT += dt;
    if (!this.ativo) return;
    const C = this.d.clipes, vh = Math.hypot(this.vel.x, this.vel.z), T = this.t; let n, t, taxa = 14, giro = 0, incl = 0, aj = null;
    const vai = (c, k) => { n = c[0]; t = c[1] + ((c[2] ?? c[1]) - c[1]) * lim(k, 0, 1); }, volta = (c, v = 1) => { const L = c[2] - c[1]; if (L < .02) { n = c[0]; t = c[1]; return; } const x = (tempo * v) % (L * 2); n = c[0]; t = c[1] + (x > L ? 2 * L - x : x); };
    const bate = (c, h, d, forte) => { // acelera até o impacto, segura a pose e só então recolhe; a duração do golpe não muda
      const seg = Math.min((d - h) * .45, forte ? .18 : .09); n = c[0];
      if (T < h) { t = c[1] + (c[2] - c[1]) * (T / h) ** 1.5; taxa = 46; } else if (T < h + seg) { t = c[2]; taxa = 70; }
      else { const k = lim((T - h - seg) / (d - h - seg), 0, 1); t = c[2] + (c[3] - c[2]) * k * k * (3 - 2 * k); taxa = 30; } };
    const ar = { y: 1 };
    switch (this.est) {
      case 'guarda': vai(C.guarda, 0); taxa = 26; break;
      case 'dash': { const c = C.dash; n = c[0]; t = c[1] + (T * 1.5) % (c[2] - c[1]); taxa = 30; incl = .35; break; }
      case 'golpe': bate(this.golpe.clipe, this.golpe.hit, this.golpe.dur, this.golpe.forte); if (this.golpe.aereo) aj = ar; if (T > this.golpe.dur * .86 && this.chao) { volta(C.parado); taxa = 12; } break;
      case 'especial': if (T < .95) { vai(C.carga, T / .8); taxa = 12; } else if (this.fez >= 2 || T > 1.4) { vai(C.esp2, (T - .95 - (this.golpeEm || 0)) / .4); taxa = 34; } else { vai(C.esp, (T - .95) / .3); taxa = 34; if (this.d.tipoEsp === 'atropelo') { n = C.esp[0]; t = (T * 1.3) % .5; incl = .4; } } if (this.d.tipoEsp === 'danca' && this.fez === 2) { const l = this.d.combo[this.vezes % 3].clipe; n = l[0]; t = l[2] + (T - .95 - this.golpeEm) * 1.5; taxa = 60; } aj = this.chao ? null : ar; break;
      case 'skill': { const tipo = this.d.skills[this.sk].tipo; if (tipo === 'ciclone') { vai(C.s1, T / .85); taxa = 24; giro = T * 22; aj = ar; } else { bate(this.sk ? C.s1 : C.s0, QUANDO[tipo], QUANDO[tipo] + .34); if (!this.chao) aj = ar; } break; }
      case 'dor': { const k = lim(T / .4, 0, 1); vai(C.dor, 1 - (1 - k) ** 2); taxa = 44; incl = -this.dorF * (1 - lim(T / .28, 0, 1)); break; } // o tronco vai pra trás e volta
      case 'tonto': volta(C.tonto, .9); break;
      case 'voa': vai(C.voa, T / .6); taxa = 18; aj = { y: .8 }; break;
      case 'chao': case 'fora': if (this.chao) vai(C.chao, .6 + T); else { vai(C.voa, 1); aj = { y: .8 }; } taxa = 16; break;
      case 'vence': { const c = C.vence, L = c[2] - c[1]; vai(c, T > L * .9 ? .9 + Math.sin(tempo * 3) * .04 : T / L); taxa = 9; break; }
      default:
        if (!this.chao) { if (this.vel.y > 0) vai(C.sobe, this.tAr / .4); else vai(C.cai, -this.vel.y / 13); aj = ar; }
        else if (this.pousou > .06 && this.baque > .25) { vai(C.pouso, 0); taxa = 34; }
        else if (vh > .8) { this.fase += (parado ? 0 : dt) * lim(vh / this.d.vel, .35, 1.2) * this.d.passo; n = this.id + '_corre'; t = this.fase % .66; taxa = 22; incl = .2 * lim(vh / this.d.vel, 0, 1); }
        else { volta(C.parado, .7); taxa = 10; aj = { Head: _nod.setFromAxisAngle(_ex, Som.batida * .16) }; }
    }
    this.incl = suave(this.incl, incl, this.est === 'dor' ? 40 : 12, dt); this.M.posar(n, t, taxa, dt, aj);
    const mo = this.balancar(dt, parado), deita = ['voa', 'chao', 'fora', 'vence', 'especial'].includes(this.est) ? 0 : 1, braco = this.est === 'golpe' ? .35 : 1; { const T = this.reacT, D = this.reacD || 1, k = this.reac && T < D ? Math.min(1, T / .045) * (1 - lim((T - D * .35) / (D * .65), 0, 1) ** 2) : 0, on = k > 0 && (deita || this.est === 'voa');
      if (deita || on) this.M.dobrar(deita ? mo : ZERO8, braco, on ? this.reac : null, k); }
    this.raiz.position.copy(this.pos); this.raiz.rotation.set(this.incl + mo[0] * deita, this.yaw + giro, mo[1] * deita); if (this.pousou > 0 && this.est === 'livre') this.raiz.scale.y = suave(this.raiz.scale.y, 1 - .04 - .06 * this.baque, 30, dt); else this.raiz.scale.y = suave(this.raiz.scale.y, 1, 14, dt);
    if (this.marcado > 0) this.raiz.position.x += (Math.random() - .5) * .12;
    if (congela > 0 && this.treme > 0) { const q = this.treme * Math.sin(tempo * 95) * Math.min(1, congela / .06); this.raiz.position.x += Math.cos(this.yaw) * q; this.raiz.position.z -= Math.sin(this.yaw) * q; } // a vítima treme enquanto o tempo para
    const u = this.M.mat.userData.u, carga = this.est === 'especial' && T < .95; u.flash.value = Math.max(this.flash * .5, carga ? .035 + Math.sin(tempo * 40) * .02 : 0, this.armadura > 0 ? .07 + .05 * Math.sin(tempo * 14) : 0, RITMO.on && this === eu ? Som.batida * .16 : 0); u.corFlash.value.set(this.flash > .05 ? '#fff1dc' : this.d.cor);
    u.forca.value = (this.d.forcaBrilho || 1.6) * (carga ? 2.4 : 1); if (this.M.matArma) this.M.matArma.userData.u.forca.value = 2 + (['golpe', 'skill', 'especial'].includes(this.est) ? 1.6 : 0);
    this.raiz.visible = !(this.inv > 0 && this.est === 'livre' && modo === 'luta' && Math.floor(tempo * 24) % 2);
    const h = arena ? arena.alturaDo(this.pos.x, this.pos.z, this.pos.y + .1) : 0; this.sombra.position.set(this.pos.x, h + .03, this.pos.z); this.sombra.scale.setScalar(lim(1.15 - (this.pos.y - h) * .12, .45, 1.15) * this.raio * 1.8);
    if (this.est === 'dash' && this.rastro) { const a = this.rastro.clone(), b = this.pos.clone(); a.y += 1; b.y += 1; FX.risco(a, b, this.d.cor, .8, .22); this.rastro.copy(this.pos); }
  }
}
const ZERO8 = new Float32Array(8), _nod = new THREE.Quaternion(), _ex = V3(1, 0, 0);

function acertar(a, d, g) {
  if (!g.certo && (d.inv > 0 || ['chao', 'fora', 'vence'].includes(d.est) || d.est === 'especial')) return false;
  if (d.marcado > 0 && !g.especial) return false;
  a.treme = d.treme = 0; const p = d.pos.clone().lerp(a.pos, .3); p.y = d.pos.y + 1.15; const dir = d.pos.clone().sub(a.pos); dir.y = 0; if (dir.lengthSq() < .01) dir.copy(a.frente()); dir.normalize();
  const olha = d.frente().dot(dir) < .3;
  if (d.est === 'guarda' && olha && !g.certo) {
    if (d.t < .16 && !g.especial) { // aparo no tempo certo
      if (!g.longe) { a.stun = .75; a.ir('tonto'); a.vel.copy(dir).multiplyScalar(-6); } d.mana = Math.min(100, d.mana + (d === eu && RITMO.on ? 0 : 15)); FX.impacto(p, '#2fd0b8', 1.6); FX.anel(p, '#2fd0b8', 2, .3, false); Som.sfx('aparo'); aviso(d, 'APAROU!'); congela = .13; return 'aparo'; }
    d.guarda -= g.gd; d.vida = Math.max(1, d.vida - g.dano * .12); d.vel.copy(dir).multiplyScalar(4 + g.emp * .4); FX.pancada(p, dir, { cor: '#9fd8ff', forte: false, tipo: 'defesa' }); Som.sfx('bloqueio'); congela = .05; d.sacode(-6, 0); d.reac = [-.16, 0, 0, .1, 0]; d.reacT = 0; d.reacD = .25;
    if (d.guarda <= 0) { d.guarda = 60; d.stun = 1.35; d.ir('tonto'); Som.sfx('quebraGuarda'); aviso(d, 'DEFESA QUEBRADA'); tremer(.5); FX.anel(p, '#ff5a36', 2.6, .35, false); congela = .12; }
    return 'bloqueio';
  }
  const dano = Math.round(g.dano * Math.max(g.ritmo ? .52 : .45, 1 - a.combo * .055)); d.vida -= dano; a.combo++; a.danoCombo += dano; a.comboT = 1.5; d.combo = d.danoCombo = 0;
  if (d.armadura > 0 && !g.especial && !g.forte && d.vida > dano) { d.vida += Math.round(dano * .35); d.flash = .6; FX.impacto(p, '#fff1d6', .7); Som.sfx('bloqueio'); congela = .04; return 'pegou'; }
  if (!g.especial) a.mana = Math.min(100, a.mana + (g.skill || (a === eu && RITMO.on) ? 0 : g.dano * .14)); d.mana = Math.min(100, d.mana + (d === eu && RITMO.on ? 0 : dano * .07));
  if (g.choque) { const c = d.pos.clone(); for (let i = 0; i < 4; i++) FX.fio(c.clone().setY(c.y + .2), c.clone().add(V3((Math.random() - .5) * 2, 2, (Math.random() - .5) * 2)), '#5ff0ff', .07, .3, .4); }
  d.flash = 1; d.encarar(a); d.juggle++;
  const f = !!g.forte; if (g.ritmo) FX.estouro(p, a.d.cor, .7); else FX.pancada(p, dir, { cor: a.d.corGolpe, forte: f, tipo: a.d.somGolpe, id: a.id, arco: g.arco, pes: d.chao ? d.pos.clone().setY(d.pos.y + .06) : null }); Som.sfx(f ? 'pesado' : 'acerto', a.d.somGolpe); vibra(f ? 40 : 15); d.treme = f ? .14 : .07; d.dorF = f ? .55 : .28; d.reagir(g, f); d.sacode(-(f ? 9 : 5), RITMO.lado * (f ? 9 : 5)); a.sacode(f ? 4 : 2, 0);
  if (g.ritmo) { congela = Math.max(congela, f ? .11 : .055); tremer(f ? .5 : .18); } // no Modo Ritmo quem cuida da câmera é impactoRitmo
  else { congela = Math.max(congela, f ? .2 : g.skill ? .06 : .09); tremer(f ? .62 : .34); pancada(dir, f); }
  const dr = d.d.peso;
  if (g.sobe || !d.chao || d.juggle > 9 || d.vida <= 0) {
    const fim = d.juggle > 8; d.vel.copy(dir).multiplyScalar((fim ? 12 : g.emp) / dr); d.vel.y = fim ? 5 : (g.sobe || 4) / (g.sobe > 0 ? Math.sqrt(dr) : 1); if (d.vel.y > 0) { d.chao = false; d.pos.y += .08; }
    d.ir('voa'); if (fim) d.inv = 1.2;
  } else { d.stun = g.choque ? .85 : .4; d.ir('dor'); d.vel.copy(dir).multiplyScalar(g.emp * 1.3 / dr); }
  if (d.vida <= 0) { d.vida = 0; cair(a, d); }
  return 'pegou';
}
function quebrar(b) { if (!b.vivo) return; b.vivo = false; b.g.visible = false; FX.destrocos({ x: b.x, y: 0, z: b.z }, b.cor, 16); FX.poeira(V3(b.x, .4, b.z), 8); Som.sfx('quebra'); tremer(.35); if (b.explode) { const p = V3(b.x, 1, b.z); FX.explosao(p, b.explode, 1.9); FX.anel(p.clone().setY(.08), b.explode, 4, .45); Som.sfx('explosao'); tremer(.6); for (const f of [eu, ele]) if (f && modo === 'luta' && Math.hypot(f.pos.x - b.x, f.pos.z - b.z) < 3.4 && f.pos.y < 2.5 && !f.inv && !['especial', 'chao', 'fora'].includes(f.est)) { f.vida = Math.max(1, f.vida - 45); const v = V3(f.pos.x - b.x, 0, f.pos.z - b.z).normalize().multiplyScalar(9); f.vel.set(v.x, 9, v.z); f.pos.y += .1; f.chao = false; f.flash = 1; f.ir('voa'); } } }

/* ================= rival ================= */
const NIVEIS = { treino: null, facil: { reage: .42, def: .2, agr: .45, foge: .1, est: 0 }, normal: { reage: .26, def: .45, agr: .7, foge: .3, est: .35 }, dificil: { reage: .13, def: .75, agr: .92, foge: .6, est: .8 } };
class Rival {
  constructor(n) { this.n = NIVEIS[n]; this.espera = 0; this.plano = 'chega'; this.guardaT = 0; this.lado = 1; this.golpes = 0; this.viu = null; }
  pensar(e, j, dt) {
    const c = { mx: 0, mz: 0 }, n = this.n; if (!n) return c;
    const d = V3(j.pos.x - e.pos.x, 0, j.pos.z - e.pos.z), dist = d.length() || 1; d.divideScalar(dist); const anda = (x, z) => { c.mx = x; c.mz = z; };
    this.espera -= dt; this.guardaT -= dt;
    if (e.indefeso()) { if (e.mana >= 35 && e.juggle >= 3 && Math.random() < n.est * dt * 5) c.dash = true; return c; }
    // reação a cada ataque novo do jogador
    const ameaca = (j.est === 'golpe' && dist < 4 && j.t < j.golpe.hit) || (j.est === 'especial' && j.t > .95);
    if (ameaca && this.viu !== j.golpe + j.est) { if (j.est !== 'golpe' || this.idV !== j.golpe) { this.idV = j.golpe; this.viu = j.golpe + j.est; const r = Math.random(); if (r < n.def) { if (j.est === 'especial' || Math.random() < n.foge * .5) { if (j.id === 'marreta' && j.est === 'especial') c.pulo = true; else { anda(-d.z * this.lado, d.x * this.lado); c.dash = true; } } else this.guardaT = .35 + Math.random() * .3; } } }
    if (!ameaca) this.viu = null;
    if (this.guardaT > 0 && e.est !== 'golpe') { c.guarda = true; return c; }
    if (e.est === 'golpe') { if (this.golpes > 0 && e.t > e.golpe.dur * .5) { c.ataque = true; this.golpes -= dt * 3; } if (e.acertou === 'pegou' && !j.chao && e.chao && e.golpe.forte && Math.random() < n.agr * dt * 9) c.pulo = true; return c; }
    if (e.mana >= 100 && dist < 9 && e.chao && (j.indefeso() || j.est === 'golpe') && Math.random() < n.agr * dt * 4) { c.especial = true; return c; }
    if (e.est === 'livre' && dist < 13 && !j.inv) { // skills do rival
      if (dist > 4 && e.mana >= 45 && Math.random() < n.agr * dt * .55) { c.s1 = true; return c; }
      if (dist < 3.4 && e.mana >= 40 && Math.random() < n.agr * dt * .6) { c.s2 = true; return c; } }
    for (const t of TIROS.lista) if (t.a === j && !t.viu && Math.hypot(t.p.x - e.pos.x, t.p.z - e.pos.z) < 5) { t.viu = 1; if (Math.random() < n.def) { if (t.tipo === 'fenda') c.pulo = true; else this.guardaT = .4; } }
    if (!e.chao && !j.chao && dist < 3 && Math.random() < n.agr * dt * 12) { c.ataque = true; return c; }
    if (this.espera <= 0) { this.espera = n.reage + Math.random() * .4; this.lado = Math.random() < .5 ? -1 : 1; const r = Math.random();
      if (dist > 7) this.plano = r < n.agr * .7 ? 'dash' : 'chega'; else if (dist > 2.6) this.plano = r < n.agr * .55 ? 'dash' : r < .8 ? 'chega' : 'ronda'; else this.plano = r < n.agr ? 'ataca' : r < .9 ? 'recua' : 'pula'; }
    if (['chao', 'fora'].includes(j.est)) { anda(-d.z * this.lado * .5, d.x * this.lado * .5); return c; }
    switch (this.plano) {
      case 'dash': anda(d.x, d.z); if (e.est === 'livre') { c.dash = true; this.plano = 'chega'; this.espera = .25; } break;
      case 'chega': anda(d.x, d.z); if (dist < 2.3 && Math.random() < n.agr * dt * 9) this.plano = 'ataca'; if (j.pos.y > e.pos.y + 1.6 && Math.random() < dt * 4) c.pulo = true; if (this.preso > .3) { c.pulo = true; this.preso = 0; } break;
      case 'ronda': anda(-d.z * this.lado + d.x * .2, d.x * this.lado + d.z * .2); break;
      case 'recua': anda(-d.x, -d.z); break;
      case 'pula': c.pulo = true; this.plano = 'chega'; break;
      case 'ataca': c.ataque = true; this.golpes = 1 + Math.random() * 3 * n.agr; this.plano = 'chega'; break;
    }
    this.preso = (this.plano === 'chega' && dist > 3 && Math.hypot(e.vel.x, e.vel.z) > 0 && this.ult && Math.hypot(e.pos.x - this.ult.x, e.pos.z - this.ult.z) < dt * 2) ? (this.preso || 0) + dt : 0; this.ult = e.pos.clone();
    return c;
  }
}

/* ================= estado do jogo ================= */
let modo = 'menu', tempo = 0, tModo = 0, congela = 0, camLenta = 0, cine = null, tremor = 0, socoFov = 0;
let eu, ele, rival, nivel = 'normal', escolhido = 'caco', rivalId = 'acaso', arenaId = 'mercado', carregando = false, vitorias = [0, 0], round = 1, pausado = false;
let camYaw = 0, camDesvio = 0, camAlt = 0, travado = true; const camPos = V3(0, 3, 8), camOlha = V3(0, 1, 0);
const lutadores = {};
const ctrl = { mx: 0, my: 0, guarda: false, p: {} };
const aperta = a => { ctrl.p[a] = true; if (RITMO.on) ctrl.hora = RITMO.tempo(); };
// golpe comum: a lente fecha, a vista gira um pouco e leva um empurrão na direção da pancada
const tranco = V3(); const pancada = (dir, f) => { RITMO.lado *= -1; RITMO.soco = Math.max(RITMO.soco, f ? .6 : .28); RITMO.giro += RITMO.lado * (f ? .05 : .018); socoFov = Math.max(socoFov, f ? 1 : .45); tranco.addScaledVector(dir, f ? .34 : .14).clampLength(0, .42); };
const tremer = v => { tremor = Math.max(tremor, v); };
const vibra = ms => { if (!PC && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

function entrada() {
  const T = teclas; let x = ctrl.mx, y = ctrl.my;
  x += (T.KeyD || T.ArrowRight ? 1 : 0) - (T.KeyA || T.ArrowLeft ? 1 : 0); y += (T.KeyW || T.ArrowUp ? 1 : 0) - (T.KeyS || T.ArrowDown ? 1 : 0);
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  const a = camYaw + camDesvio, fx = Math.sin(a), fz = Math.cos(a);
  const c = { mx: fx * y - fz * x, mz: fz * y + fx * x, guarda: ctrl.guarda || T.KeyK || ctrl.mouseGuarda, ...ctrl.p }; ctrl.p = {}; return c;
}
const nada = () => ({ mx: 0, mz: 0 });

const ativos = () => Object.values(lutadores).filter(f => f.ativo);
async function garantir(id) { if (!lutadores[id]) { const p = garantir[id] || (garantir[id] = criarModelo(id)); const M = await p; if (!lutadores[id]) { lutadores[id] = new Lutador(id, M); lutadores[id].mostrar(false); } } return lutadores[id]; }
async function garantirArena(id) { if (arena && arena.id === id) return; const n = await criarArena(cena, id, PC); if (arena) arena.remover(); arena = n; aplicarTema(n.tema); }
function aplicarTema(T) { const c = x => new THREE.Color(x); cNev[0].set(T.nevoa[0]); cNev[1].copy(c(T.nevoa[0])).lerp(c('#1c0c38'), .75); cena.fog.near = T.nevoa[1]; cena.fog.far = T.nevoa[2]; cena.fog.color.copy(cNev[0]); hemi.color.set(T.hemi[0]); hemi.groundColor.set(T.hemi[1]); tema = { hemi: T.hemi[2], sol: T.luz[1] }; sol.color.set(T.luz[0]); solDir.set(T.luz[2], T.luz[3], T.luz[4]); contraluz.color.set(T.borda); contraluz.position.set(-T.luz[2], 9, -T.luz[4]); LUZ.borda.value.set(T.borda); }
let tema = { hemi: 1.7, sol: 2.4 }; const solDir = V3(-14, 24, 10);
function espera(v, t) { carregando = v; $('#carrega').style.display = v ? 'grid' : 'none'; if (t) $('#carrega').textContent = t; }
async function comecar(mesmo) {
  if (carregando) return; Som.iniciar(); if (!mesmo || !ele) { const l = Object.keys(LUTADORES).filter(k => k !== escolhido); rivalAtual = rivalId === 'acaso' || rivalId === escolhido ? l[Math.floor(Math.random() * l.length)] : rivalId; }
  espera(true, `Preparando ${TEMAS[arenaId].nome}…`);
  try { await Promise.all([garantir(escolhido), garantir(rivalAtual), garantirArena(arenaId)]); } catch (e) { espera(false); aviso(lutadores[escolhido] || { d: { cor: '#ff5a36' } }, 'FALHA AO CARREGAR. TENTE DE NOVO'); return; }
  espera(false); for (const f of Object.values(lutadores)) f.mostrar(false); eu = lutadores[escolhido]; ele = lutadores[rivalAtual]; eu.mostrar(true); ele.mostrar(true);
  vitorias = [0, 0]; round = 1; document.body.dataset.tela = 'luta'; $('#nEu').textContent = eu.d.nome; document.querySelectorAll('[data-sk] em').forEach((x, i) => { x.textContent = eu.d.skills[i % 2].nome; }); document.querySelectorAll('[data-sk] small').forEach((x, i) => { x.textContent = eu.d.skills[i % 2].custo; }); $('#nEle').textContent = ele.d.nome;
  $('#hud').style.setProperty('--eu', eu.d.cor); $('#hud').style.setProperty('--ele', ele.d.cor); Som.tocar(eu.id); novoRound();
}
let rivalAtual = 'marreta';
function novoRound() {
  FX.limpar(); TIROS.limpar(); RITMO.zerar(); arena.restaurar(); eu.recomecar(0, 6, Math.PI); ele.recomecar(0, -6, 0); rival = new Rival(nivel); cine = null; congela = camLenta = 0; ctrl.p = {}; camYaw = Math.PI; camDesvio = camAlt = 0; camPos.set(2, 3, 14);
  Som.entrar(round, 1.25); modo = 'intro'; tModo = 0; Som.intensidade = 0; Som.abafar(true); pips();
  cartaz(nivel === 'treino' ? 'TREINO' : 'ROUND ' + round, 1.1);
}
function cair(a, d) { if (modo !== 'luta') return; modo = 'ko'; tModo = 0; RITMO.acabar(); camLenta = .9; cartaz('NOCAUTE', 1.8); Som.abafar(false); d.est = 'voa'; if (a === eu) vitorias[0]++; else vitorias[1]++; pips(); vibra(120); }
function fimDeRound() {
  const v = vitorias[0] > vitorias[1];
  if (nivel !== 'treino' && Math.max(...vitorias) < 2) { round++; novoRound(); return; }
  if (nivel === 'treino') { vitorias = [0, 0]; novoRound(); return; }
  modo = 'fim'; document.body.dataset.tela = 'fim'; $('#fimTitulo').textContent = v ? 'Vitória' : 'Derrota'; $('#fimTexto').textContent = v ? `${eu.d.nome} venceu por ${vitorias[0]} a ${vitorias[1]}. A plateia aumentou o volume.` : `${ele.d.nome} levou por ${vitorias[1]} a ${vitorias[0]}. Troca a pilha do fone e volta.`; soltarMouse();
}
function menu() { modo = 'menu'; pausado = false; Som.pausar(false); FX.limpar(); TIROS.limpar(); RITMO.zerar(); if (arena) arena.restaurar(); cine = null; congela = camLenta = 0; document.body.dataset.tela = 'menu'; escolher(escolhido, true); soltarMouse(); }
function escolher(id, quieto) {
  escolhido = id; document.querySelectorAll('[data-lutador]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lutador === id));
  const d = LUTADORES[id]; $('#ficha').textContent = d.frase; $('#nomeF').textContent = d.nome; $('#tituloF').textContent = d.titulo; $('#menu').style.setProperty('--c', d.cor); $('#skF').textContent = d.skills.map(s => s.nome).join(', ') + ' e especial ' + d.especial; $('#faixa').textContent = `${d.faixa}, versão ${Som.versao[id]}`; Som.abafar(false); Som.intensidade = 2; Som.tocar(id); if (!quieto) Som.sfx('menu');
  document.body.classList.add('buscando'); garantir(id).then(f => { if (modo !== 'menu' || escolhido !== id) return; document.body.classList.remove('buscando'); for (const g of Object.values(lutadores)) g.mostrar(g === f); f.recomecar(0, 0, .25); f.ir('vence'); });
}
function pausar(v) { if (!['luta', 'intro', 'ko'].includes(modo)) return; pausado = v; document.body.dataset.tela = v ? 'pausa' : 'luta'; Som.pausar(v); if (v) { soltarMouse(); soltarTudo(); } else { ant = performance.now(); prenderMouse(); } }

/* ================= passo do jogo ================= */
function passo(dtReal) {
  tempo += dtReal; tModo += dtReal; let dt = dtReal;
  if (camLenta > 0) { camLenta -= dtReal; dt *= .25; }
  if (congela > 0) { congela -= dtReal; dt = 0; }
  if (modo === 'intro') { eu.posar(dt, tempo); ele.posar(dt, tempo); if (tModo > 1.25) { modo = 'luta'; tModo = 0; Som.abafar(false); Som.intensidade = 1; cartaz('SOLTA O SOM!', .7); } ctrl.p = {}; }
  else if (modo === 'menu' || modo === 'fim') { for (const f of ativos()) { f.t += dt; if (modo === 'menu' && f.est === 'vence' && f.t > f.d.clipes.vence[2] - f.d.clipes.vence[1]) f.ir('livre'); f.posar(dt, tempo); } }
  else if (dt > 0) {
    const cE = modo === 'luta' ? entrada() : nada(), cR = modo === 'luta' ? rival.pensar(ele, eu, dt) : nada();
    if (cine) {
      cine.t += dtReal; Som.abafar(true, true); cine.f.atualizar(dt, nada(), cine.f === eu ? ele : eu); cine.f.posar(dt, tempo); (cine.f === eu ? ele : eu).posar(0, tempo);
      if (cine.t > .95) { if (cine.f === eu) Som.pico(); cine = null; Som.abafar(false, true); }
    } else {
      if (RITMO.on && modo === 'luta') {
        if (cE.especial && !RITMO.podeFinal()) { cE.especial = false; aviso(eu, `FALTAM ${RITMO.FINAL - RITMO.seq} NO TEMPO`); }
        if (cE.ataque || cE.s1 || cE.s2) { const r = RITMO.julgar(ctrl.hora); if (!r) cE.s1 = cE.s2 = false; else if (cE.ataque && !cE.s1 && !cE.s2) eu.golpeRitmo(r, ele); eu.mult = r ? r.mult : 1; cE.ataque = false; }
        eu.fila_t = 0;
      } else eu.mult = 1;
      eu.atualizar(dt, cE, ele); TIROS.andar(dt); if (!cine) ele.atualizar(dt, cR, eu);
      // não deixa um atravessar o outro
      const dx = ele.pos.x - eu.pos.x, dz = ele.pos.z - eu.pos.z, d = Math.hypot(dx, dz) || .01, junto = eu.raio + ele.raio + .05;
      if (d < junto && Math.abs(ele.pos.y - eu.pos.y) < 1.5 && eu.est !== 'especial' && ele.est !== 'especial') { const k = (junto - d) / 2 / d; eu.pos.x -= dx * k; eu.pos.z -= dz * k; ele.pos.x += dx * k; ele.pos.z += dz * k; arena.colidir(eu.pos, eu.raio); arena.colidir(ele.pos, ele.raio); }
      eu.posar(dt, tempo); ele.posar(dt, tempo);
    }
    if (nivel === 'treino' && modo === 'luta') { if (ele.est === 'livre' && ele.comboT <= 0 && !eu.combo) ele.vida = VIDA; if (ele.vida < 120) ele.vida = VIDA; eu.mana = Math.min(100, eu.mana + dt * 14); }
    if (modo === 'ko') { const g = eu.vida > 0 ? eu : ele; if (tModo > 1.2 && g.est === 'livre' && g.chao) g.ir('vence'); if (tModo > 3.6) fimDeRound(); }
    if (modo === 'luta' && !cine) RITMO.andar(dt);
    const c = eu.combo; if (modo === 'luta' && !cine) Som.intensidade = RITMO.on || eu.est === 'especial' || c >= 7 ? 3 : c >= 3 || eu.mana > 70 ? 2 : 1; if (modo === 'ko') Som.intensidade = eu.vida > 0 ? 3 : 0;
  } else if (!cine && congela > -.05) { eu.posar(dtReal, tempo, true); ele.posar(dtReal, tempo, true); } // tempo parado: ninguém anda, mas os corpos terminam de chegar na pose do impacto
  FX.atualizar(dt > 0 ? dt : dtReal * .4); socoFov = Math.max(0, socoFov - dtReal * 5); clima(dtReal);
  for (const f of ativos()) f.vidaLenta = f.vidaLenta > f.vida ? Math.max(f.vida, f.vidaLenta - dtReal * (f.indefeso() ? 40 : 420)) : f.vida;
  Som.atualizar(dtReal, modo === 'luta' && eu && eu.vida < VIDA * .22);
  camera(dtReal);
}
let clim = 0, sobe = 0; const cNev = [new THREE.Color(0x8a3a4c), new THREE.Color(0x2a1440)], cCeu = [new THREE.Color(0xffffff), new THREE.Color(0x6a5a9a)];
function clima(dt) { // o mundo escurece e as luzes batem com a música
  const luz = clim = suave(clim, RITMO.on ? 1 : 0, 5, dt); cena.fog.color.lerpColors(cNev[0], cNev[1], luz); arena.ceu.material.color.lerpColors(cCeu[0], cCeu[1], luz); sol.intensity = tema.sol * (1 - luz * (.45 - Som.batida * .4)); hemi.intensity = tema.hemi * (1 - luz * .4); LUZ.batida.value = Som.batida; if (passeBrilho) passeBrilho.strength = .26 + luz * (.2 + Som.batida * .35); contraluz.intensity = .9 + luz * (1 + Som.batida * 3);
  $('#pulso').style.opacity = RITMO.on ? .25 + .75 * Math.max(Som.batida * .5, RITMO.pulso, RITMO.aperto * .8) : 0; const L = $('#linhas'); L.style.opacity = RITMO.on ? Math.min(.8, RITMO.soco * .85 + RITMO.aperto * .12 + Math.min(.12, RITMO.seq * .012)) : 0; if (RITMO.soco > .3) L.style.transform = `scale(${1 + RITMO.soco * .25}) rotate(${RITMO.lado * 7}deg)`;
}
const semMovimento = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
function camera(dt) {
  const retrato = cam.aspect < 1; tremor = Math.max(0, tremor - dt * 2.2); let fov = retrato ? 68 : 52;
  if (modo === 'menu') {
    const f = lutadores[escolhido], a = f ? f.d.alt : 1.8, q = a / 1.8, s = Math.sin(tempo * .4) * .35; camPos.lerp(V3(s, 1.5 * q, (retrato ? 5.3 : 4.7) * q), 1 - Math.exp(-5 * dt)); camOlha.lerp(V3(0, (retrato ? .12 : .98) * q, 0), 1 - Math.exp(-5 * dt)); fov = retrato ? 56 : 42;
  } else if (cine) {
    const f = cine.f, q = f.d.alt / 1.8, a = f.yaw - .75 + cine.t * .45, r = ((retrato ? 4 : 3.5) - cine.t * .6) * q; camPos.lerp(V3(f.pos.x + Math.sin(a) * r, f.pos.y + 1, f.pos.z + Math.cos(a) * r), 1 - Math.exp(-16 * dt)); camOlha.lerp(V3(f.pos.x, f.pos.y + 1.3 * q, f.pos.z), 1 - Math.exp(-16 * dt)); fov = 50;
  } else if (modo === 'ko' || modo === 'fim') {
    const f = tModo < 1.4 && modo === 'ko' ? (eu.vida > 0 ? ele : eu) : (eu.vida > 0 ? eu : ele), a = f.yaw + .5 + tModo * .12; const r = modo === 'ko' && tModo < 1.4 ? 5 : retrato ? 4.4 : 3.6;
    camPos.lerp(V3(f.pos.x + Math.sin(a) * r, f.pos.y + 1.5, f.pos.z + Math.cos(a) * r), 1 - Math.exp(-4 * dt)); camOlha.lerp(V3(f.pos.x, f.pos.y + 1, f.pos.z), 1 - Math.exp(-6 * dt));
  } else if (eu) {
    const dx = ele.pos.x - eu.pos.x, dz = ele.pos.z - eu.pos.z, d = Math.hypot(dx, dz);
    if (travado) { camYaw += difAng(camYaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * lim((d - .8) * 1.5, .15, 4.5))); if (!ctrl.girando) camDesvio = suave(camDesvio, 0, PC ? 1.6 : 2.2, dt); }
    const a = camYaw + camDesvio, r = lim(3.7 + d * .36 + (eu.d.alt - 1.8) * 1.6, 4.3, 11.5) * (retrato ? 1.12 : 1), k = travado ? .4 : .05;
    const foco = V3(eu.pos.x + dx * k, Math.max(eu.pos.y, eu.pos.y * .5 + ele.pos.y * .5) + 1.25, eu.pos.z + dz * k);
    const p = V3(eu.pos.x - Math.sin(a) * r - Math.cos(a) * .9, eu.pos.y * .7 + 1.95 + d * .075 + (eu.d.alt - 1.8) * .8 + camAlt, eu.pos.z - Math.cos(a) * r + Math.sin(a) * .9);
    const L = MEIA + .1; p.x = lim(p.x, -L, L); p.z = lim(p.z, -L, L); for (const s of arena.solidos) if (s.vivo !== false && p.y < s.h + .5 && Math.abs(p.x - s.x) < s.w / 2 + .5 && Math.abs(p.z - s.z) < s.d / 2 + .5) p.y = s.h + .7;
    if (RITMO.on) { // pressão: a câmera fecha no rival conforme a nota chega e a sequência cresce
      const q = RITMO.aperto, s = Math.min(1, RITMO.seq / 10), v = .13 + s * .07 + q * .1; p.x += (foco.x - p.x) * v; p.z += (foco.z - p.z) * v; p.y += (foco.y - .5 - p.y) * (.22 + q * .12); foco.x += dx * .12; foco.z += dz * .12; }
    camPos.lerp(p, 1 - Math.exp(-9 * dt)); camOlha.lerp(foco, 1 - Math.exp(-11 * dt)); if (eu.est === 'dash') fov += 9;
  }
  const t = tremor * tremor * .35; cam.position.set(camPos.x + (Math.random() - .5) * t, Math.max(.5, camPos.y + (Math.random() - .5) * t), camPos.z + (Math.random() - .5) * t); cam.lookAt(camOlha);
  const falta = RITMO.on && modo === 'luta' && !cine ? RITMO.proxima() : 9, calma = semMovimento ? .3 : 1; RITMO.aperto = falta < .5 ? (1 - falta / .5) ** 2 : RITMO.aperto * Math.exp(-14 * dt); RITMO.soco *= Math.exp(-7 * dt); RITMO.giro *= Math.exp(-8 * dt);
  if (RITMO.soco > .01) cam.position.addScaledVector(camOlha.clone().sub(cam.position), RITMO.soco * .2 * calma);
  tranco.multiplyScalar(Math.exp(-13 * dt)); cam.position.addScaledVector(tranco, calma);
  if (Math.abs(RITMO.giro) > .001 || RITMO.on) cam.rotateZ((RITMO.giro + (RITMO.on ? RITMO.lado * .012 * RITMO.aperto : 0)) * calma);
  mirar(); const nf = suave(cam.fov, fov, 9, dt); const zoom = (socoFov * 7 + (RITMO.on ? Som.batida * 1.2 + RITMO.aperto * 4.5 : 0)) * calma;
  const desl = (modo === 'menu' || modo === 'fim') && !retrato; sobe = suave(sobe, retrato && modo !== 'menu' && !cine ? (RITMO.on ? .15 : .06) : 0, 5, dt);
  if (desl) cam.setViewOffset(W, H, -W * .2, 0, W, H); else if (sobe > .002) cam.setViewOffset(W, H, 0, H * sobe, W, H); else if (cam.view) cam.clearViewOffset();
  cam.fov = nf - zoom; cam.updateProjectionMatrix(); cam.fov = nf; if (arena) arena.ceu.position.set(cam.position.x, 0, cam.position.z);
  const m = modo === 'menu' || !eu ? V3(0, 0, 0) : eu.pos.clone().lerp(ele.pos, .5).setY(0); sol.target.position.copy(m); sol.position.copy(m).add(solDir);
}

/* ================= placar ================= */
const eqs = ['#rEu', '#rEle'].map(s => { const e = $(s); e.innerHTML = '<i></i>'.repeat(10); return [...e.children]; });
const H$ = { vEu: $('#vEu'), lEu: $('#lEu'), vEle: $('#vEle'), lEle: $('#lEle'), gEu: $('#gEu'), gEle: $('#gEle'), combo: $('#combo'), nC: $('#nCombo'), dC: $('#dCombo'), esp: $('#bEspecial'), sk: [...document.querySelectorAll('[data-sk]')], atk: $('#botoes [data-a=ataque]') };
function placar() {
  if (!eu) return;
  for (const [f, v, l, g, e] of [[eu, H$.vEu, H$.lEu, H$.gEu, eqs[0]], [ele, H$.vEle, H$.lEle, H$.gEle, eqs[1]]]) {
    v.style.transform = `scaleX(${f.vida / VIDA})`; l.style.transform = `scaleX(${f.vidaLenta / VIDA})`; g.style.transform = `scaleX(${lim(f.guarda / 100, 0, 1)})`; g.parentNode.style.opacity = f.guarda < 99 ? 1 : 0;
    e.forEach((b, i) => { const on = f.mana >= (i + 1) * 10 - .01; b.className = on ? (f.mana >= 100 ? 'on cheio' : 'on') : ''; b.style.transform = `scaleY(${on ? .45 + .55 * Math.abs(Math.sin(tempo * (3 + i % 4) + i * 1.7)) * (.4 + .6 * Som.batida) : .22})`; });
  }
  H$.combo.classList.toggle('ver', eu.combo > 1); if (eu.combo > 1) { H$.nC.textContent = eu.combo; H$.dC.textContent = eu.danoCombo + ' de dano'; }
  if (H$.esp) { H$.esp.style.setProperty('--r', eu.mana / 100); H$.esp.classList.toggle('pronto', RITMO.on ? RITMO.podeFinal() : eu.mana >= 100); }
  H$.sk.forEach((b, i) => b.classList.toggle('sem', eu.mana < eu.d.skills[i % 2].custo));
  const falta = RITMO.ESPERA - RITMO.cheia; $('#espera').textContent = RITMO.on || eu.mana < 100 || modo !== 'luta' ? '' : falta > 0 ? `Mana cheia. Modo Ritmo em ${Math.ceil(falta)}` : '';
  if (H$.atk) H$.atk.style.setProperty('--n', RITMO.on ? lim(RITMO.proxima(), 0, .9) : 9);
  if (RITMO.on) { RITMO.desenhar(); const j = $('#juiz'); j.textContent = RITMO.tTxt > 0 ? RITMO.txt : ''; j.style.color = RITMO.corTxt; $('#seq').textContent = RITMO.seq > 1 ? RITMO.seq + ' seguidas' : ''; }
  const fugir = eu.indefeso() && eu.mana >= 35; document.body.classList.toggle('fuga', fugir);
}
function pips() { ['#pEu', '#pEle'].forEach((s, k) => { $(s).innerHTML = [0, 1].map(i => `<b class="${vitorias[k] > i ? 'g' : ''}"></b>`).join(''); }); }
let tCartaz, tAviso;
function cartaz(t, s) { const e = $('#cartaz'); e.textContent = t; e.classList.remove('ver'); void e.offsetWidth; e.classList.add('ver'); clearTimeout(tCartaz); tCartaz = setTimeout(() => e.classList.remove('ver'), s * 1000); }
function aviso(f, t, grande) { const e = $('#aviso'); e.textContent = t; e.style.background = f.d.cor; e.style.color = '#160d1c'; e.classList.remove('ver'); void e.offsetWidth; e.classList.add('ver'); clearTimeout(tAviso); tAviso = setTimeout(() => e.classList.remove('ver'), grande ? 1300 : 800); }

/* ================= controles ================= */
const teclas = {};
const MAPA = { Space: 'pulo', ShiftLeft: 'dash', ShiftRight: 'dash', KeyJ: 'ataque', KeyE: 'especial', KeyL: 'especial', Digit1: 's1', KeyR: 's1', KeyU: 's1', Digit2: 's2', KeyF: 's2', KeyI: 's2' };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) return;
  if (modo !== 'menu' && modo !== 'fim' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code) && !pausado) e.preventDefault();
  if (e.repeat) return; teclas[e.code] = true;
  if (e.code === 'Escape' || e.code === 'KeyP') { pausar(!pausado); return; }
  if (e.code === 'KeyQ') { travado = !travado; aviso(eu || { d: LUTADORES.caco }, travado ? 'MIRA PRESA' : 'CÂMERA LIVRE'); if (!travado) { camYaw += camDesvio; camDesvio = 0; } else camAlt = 0; }
  if (!pausado && MAPA[e.code]) aperta(MAPA[e.code]);
});
addEventListener('keyup', e => { teclas[e.code] = false; });
function soltarTudo() { for (const k in teclas) teclas[k] = false; ctrl.mx = ctrl.my = 0; ctrl.guarda = ctrl.mouseGuarda = false; ctrl.p = {}; ctrl.girando = false; if (window.resetAnalogico) resetAnalogico(); }
addEventListener('blur', () => { soltarTudo(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (['luta', 'intro', 'ko'].includes(modo)) pausar(true); else Som.pausar(true); } else if (!pausado) Som.pausar(false); });
addEventListener('contextmenu', e => e.preventDefault());

function prenderMouse() { if (!PC) return; try { const r = $('#tela').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
function soltarMouse() { if (PC && document.pointerLockElement) document.exitPointerLock(); }
function girarCam(dx, dy) { if (travado) camDesvio = lim(camDesvio - dx, -2.6, 2.6); else camYaw -= dx; camAlt = lim(camAlt + dy, -1.6, 4); }
if (PC) {
  let preso = false;
  document.addEventListener('pointerlockchange', () => { const agora = !!document.pointerLockElement; if (preso && !agora && !pausado && modo === 'luta') pausar(true); preso = agora; });
  addEventListener('mousemove', e => { if (document.pointerLockElement) girarCam(e.movementX * .0032, e.movementY * .006); });
  $('#tela').addEventListener('mousedown', e => { if (pausado || modo === 'menu' || modo === 'fim') return; if (!document.pointerLockElement) prenderMouse(); if (e.button === 0) aperta('ataque'); if (e.button === 2) ctrl.mouseGuarda = true; if (e.button === 1) { e.preventDefault(); aperta('especial'); } });
  addEventListener('mouseup', e => { if (e.button === 2) ctrl.mouseGuarda = false; });
} else {
  // posição do toque dentro do palco, mesmo com a tela girada pelo botão
  const local = e => girado ? [e.clientY, window.innerWidth - e.clientX] : [e.clientX, e.clientY];
  const zona = $('#zona'), base = $('#analogico'), pino = $('#pino'); let id = null, ox = 0, oy = 0;
  window.resetAnalogico = () => { id = null; ctrl.mx = ctrl.my = 0; base.style.left = base.style.top = ''; base.classList.remove('uso'); pino.style.transform = ''; base.dataset.d = ''; };
  zona.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zona.setPointerCapture(id); } catch (x) {} const [x, y] = local(e), r = base.offsetWidth / 2; ox = lim(x, r + 4, W - r); oy = lim(y, r, H - r - 4); base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('uso'); mexe(e); });
  const mexe = e => { const [x, y] = local(e), R = base.offsetWidth * .36; let dx = x - ox, dy = y - oy; const m = Math.hypot(dx, dy); if (m > R) { dx *= R / m; dy *= R / m; } pino.style.transform = `translate(${dx}px,${dy}px)`; const q = Math.min(1, m / R); if (q < .16) { ctrl.mx = ctrl.my = 0; base.dataset.d = ''; } else { ctrl.mx = dx / R; ctrl.my = -dy / R; base.dataset.d = (dy < -R * .38 ? 'c' : '') + (dy > R * .38 ? 'b' : '') + (dx < -R * .38 ? 'e' : '') + (dx > R * .38 ? 'd' : ''); } };
  zona.addEventListener('pointermove', e => { if (e.pointerId === id) mexe(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zona.addEventListener(t, e => { if (e.pointerId === id) resetAnalogico(); });
  document.querySelectorAll('#botoes button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (x) {} b.classList.add('ap'); if (b.dataset.a === 'guarda') ctrl.guarda = true; else aperta(b.dataset.a); vibra(8); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { b.classList.remove('ap'); if (b.dataset.a === 'guarda') ctrl.guarda = false; });
  });
  // arrastar no espaço livre gira a câmera
  let gid = null, gx, gy; const giro = $('#giro');
  giro.addEventListener('pointerdown', e => { gid = e.pointerId; [gx, gy] = local(e); ctrl.girando = true; try { giro.setPointerCapture(gid); } catch (x) {} });
  giro.addEventListener('pointermove', e => { if (e.pointerId !== gid) return; const [x, y] = local(e); girarCam((x - gx) * .008, (y - gy) * .012); gx = x; gy = y; });
  for (const t of ['pointerup', 'pointercancel']) giro.addEventListener(t, e => { if (e.pointerId === gid) { gid = null; ctrl.girando = false; } });
  document.addEventListener('touchmove', e => { if (document.body.dataset.tela === 'luta') e.preventDefault(); }, { passive: false });
}

/* ================= tela ================= */
let W = 1, H = 1, girado = false, querGirar = false;
function ajustar() {
  const w = window.innerWidth || 1, h = window.innerHeight || 1; girado = querGirar && h > w; palco.classList.toggle('girado', girado);
  [W, H] = girado ? [h, w] : [w, h]; palco.style.width = W + 'px'; palco.style.height = H + 'px'; palco.dataset.forma = W > H ? 'deitado' : 'em-pe';
  render.setPixelRatio(densidade); render.setSize(W, H, false); if (comp) { comp.setPixelRatio(densidade); comp.setSize(W, H); } cam.aspect = W / H; cam.updateProjectionMatrix(); if (window.resetAnalogico) resetAnalogico(); if (RITMO.on) medirPista();
}
addEventListener('resize', ajustar);

/* ================= botões das telas ================= */
document.querySelectorAll('[data-nivel]').forEach(b => b.addEventListener('click', () => { nivel = b.dataset.nivel; Som.iniciar(); Som.tocar(escolhido); Som.sfx('menu'); document.querySelectorAll('[data-nivel]').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
$('#versao').addEventListener('click', () => { const v = Som.versao; v[escolhido] = 3 - v[escolhido]; try { localStorage.setItem('estatica-faixas', JSON.stringify(v)); } catch (e) {} Som.iniciar(); escolher(escolhido); });
try { const v = JSON.parse(localStorage.getItem('estatica-faixas')); for (const k in Som.versao) if (v && [1, 2].includes(v[k])) Som.versao[k] = v[k]; } catch (e) {}
$('#lutar').addEventListener('click', e => { e.currentTarget.blur(); comecar(); prenderMouse(); });
$('#denovo').addEventListener('click', e => { e.currentTarget.blur(); comecar(true); prenderMouse(); });
try { RITMO.atraso = lim(+localStorage.getItem('estatica-atraso') || 0, -.1, .4); } catch (e) {}
const mostraAtraso = () => { $('#atraso').textContent = Math.round(RITMO.atraso * 1000) + ' ms'; }; mostraAtraso();
for (const [s, v] of [['#atMenos', -.02], ['#atMais', .02]]) $(s).addEventListener('click', () => { RITMO.atraso = lim(Math.round((RITMO.atraso + v) * 50) / 50, -.1, .4); mostraAtraso(); try { localStorage.setItem('estatica-atraso', RITMO.atraso); } catch (e) {} });
$('#trocar').addEventListener('click', menu); $('#sair').addEventListener('click', menu); $('#voltar').addEventListener('click', e => { e.currentTarget.blur(); pausar(false); }); $('#bPausa').addEventListener('click', () => pausar(true));
document.querySelectorAll('.bSom').forEach(b => b.addEventListener('click', () => { Som.iniciar(); Som.silenciar(!Som.mudo); document.querySelectorAll('.bSom').forEach(x => { x.textContent = Som.mudo ? 'Som desligado' : 'Som ligado'; }); }));
const bg = $('#girar'); if (bg) bg.addEventListener('click', () => { querGirar = !querGirar; bg.textContent = querGirar ? 'Jogar em pé' : 'Jogar deitado'; ajustar(); });

/* ================= laço principal ================= */
let ant = 0, lento = 0, quadro = 0;
function laco(agora) {
  requestAnimationFrame(laco); if (window.__parado) return;
  const bruto = (agora - ant) / 1000; ant = agora; const dt = lim(bruto, 0, .05);
  if (!pausado) { passo(dt); if (arena) arena.andar(dt, tempo, Som.batida); if (arena && quadro++ % 2) arena.plateia(tempo, Som.batida, modo === 'ko'); }
  placar(); desenha();
  // aparelho lento: baixa a resolução aos poucos
  if (bruto > .029 && bruto < .2) lento++; else lento = Math.max(0, lento - .6); if (lento > 70 && densidade > .75) { densidade = Math.max(.75, densidade - .25); lento = 0; render.setPixelRatio(densidade); render.setSize(W, H, false); if (comp) { comp.setPixelRatio(densidade); comp.setSize(W, H); if (densidade <= 1 && passeBrilho.enabled) { passeBrilho.enabled = false; render.shadowMap.autoUpdate = true; } } }
}
async function iniciar() {
  $('#elenco').innerHTML = Object.entries(LUTADORES).map(([k, d]) => `<button data-lutador="${k}" style="--c:${d.cor};background-image:url(modelos/rosto_${k}.jpg)" aria-label="${d.nome}"><b>${d.nome}</b></button>`).join('');
  $('#arenas').innerHTML = Object.entries(TEMAS).map(([k, t]) => `<button data-arena="${k}" aria-pressed="${k === arenaId}">${t.nome}</button>`).join('');
  document.querySelectorAll('[data-lutador]').forEach(b => b.addEventListener('click', () => { Som.iniciar(); escolher(b.dataset.lutador); }));
  document.querySelectorAll('[data-arena]').forEach(b => b.addEventListener('click', async () => { if (carregando) return; arenaId = b.dataset.arena; Som.iniciar(); Som.sfx('menu'); document.querySelectorAll('[data-arena]').forEach(x => x.setAttribute('aria-pressed', x === b)); const q = arenaId; carregando = true; try { await garantirArena(q); } catch (e) {} carregando = false; if (arenaId !== arena.id) garantirArena(arenaId); }));
  $('#rival').addEventListener('click', () => { const l = ['acaso', ...Object.keys(LUTADORES)]; rivalId = l[(l.indexOf(rivalId) + 1) % l.length]; if (rivalId === escolhido) rivalId = l[(l.indexOf(rivalId) + 1) % l.length]; $('#rival').textContent = 'Rival: ' + (rivalId === 'acaso' ? 'ao acaso' : LUTADORES[rivalId].nome); Som.sfx('menu'); });
  ajustar(); try { await Promise.all([garantirArena(arenaId), garantir(escolhido)]); } catch (e) { console.error(e); $('#carrega').textContent = 'Não consegui carregar o jogo. Recarregue a página.'; return; }
  menu(); camPos.set(0, 1.8, 7); espera(false); requestAnimationFrame(t => { ant = t; laco(t); });
  if (PC && matchMedia('(hover: none)').matches) $('#ficha').textContent = 'Esta versão precisa de teclado e mouse. Abra no computador.';
}
// espera a fonte dos letreiros por no máximo 1,5 s
Promise.race([document.fonts ? document.fonts.load('40px "Dela Gothic One"', 'PRÓTESES') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(iniciar);
