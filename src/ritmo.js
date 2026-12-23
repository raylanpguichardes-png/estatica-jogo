// Modo Ritmo: com a mana cheia e sem uso por ESPERA segundos, só valem golpes no tempo da música.
'use strict';
const RITMO = {
  // ---- números para ajustar ----
  ESPERA: 6,        // segundos com a mana cheia até começar
  DURA: 16,         // segundos que uma mana cheia aguenta
  PERFEITO: .075, BOM: .15,   // tolerância em segundos
  ERRO: 8,          // mana perdida ao bater fora do tempo
  CRESCE: .03, TETO: .3, // dano a mais por acerto seguido e o máximo
  FINAL: 10,        // acertos seguidos que liberam o especial de graça
  VISAO: 1.7,       // segundos de antecedência na pista

  on: false, cheia: 0, seq: 0, melhor: 0, aperto: 0, soco: 0, giro: 0, lado: 1, ultClarao: -9, acertos: 0, erros: 0, notas: [], feitas: new Map(), txt: '', tTxt: 0, corTxt: '#fff', desde: 0, pulso: 0, atraso: 0,

  zerar() { this.on = false; Som.modoRitmo(null); mira.visible = false; this.cheia = this.seq = this.pulso = this.aperto = this.soco = this.giro = 0; this.feitas.clear(); document.body.classList.remove('ritmo'); $('#pista').style.display = 'none'; },
  // quantas notas entram conforme a dificuldade
  carregar(F) {
    const corte = nivel === 'dificil' ? 1 : .72, vao = nivel === 'facil' || nivel === 'treino' ? .7 : 0; let ult = -9;
    this.F = F; this.notas = F.notas.filter(n => { if (n[2] > corte || n[0] - ult < vao) return false; ult = n[0]; return true; }).map(n => ({ t: n[0], g: n[1] === 'g' }));
  },
  // tempo que falta até a nota (negativo = já passou), contando a repetição da música
  falta(n, p) { const F = this.F, l = F.fim - F.ini; let d = n.t - p; if (n.t >= F.ini && p > F.ini) { if (d < -l / 2) d += l; else if (d > l / 2) d -= l; } return d; },
  tempo() { return Som.posicao() - this.atraso; },
  comecar() {
    const e = Som.estado(); if (!e) return; this.on = true; this.cheia = this.seq = this.melhor = this.acertos = this.erros = 0; this.desde = tempo; this.feitas.clear();
    Som.pico(); this.carregar(Som.faixa()); Som.modoRitmo(eu.id, this.notas); document.body.classList.add('ritmo'); $('#pista').style.display = 'block'; medirPista();
    cartaz('MODO RITMO', 1.1); congela = .18; tremer(.7); this.pulso = 1; FX.anel(eu.pos.clone().setY(eu.pos.y + .06), eu.d.cor, 9, .6); FX.anel(eu.pos.clone().setY(eu.pos.y + .07), '#fff1d6', 6, .45); vibra(60);
  },
  acabar() { if (!this.on) return; this.on = false; Som.modoRitmo(null); mira.visible = false; this.aperto = 0; this.cheia = 0; document.body.classList.remove('ritmo'); $('#pista').style.display = 'none'; if (this.acertos + this.erros) aviso(eu, `${this.acertos} NO TEMPO`, true); },
  // chamada a cada quadro da luta
  andar(dt) {
    this.pulso = Math.max(0, this.pulso - dt * 4); this.tTxt -= dt;
    if (!this.on) {
      if (eu.mana >= 100 && !['especial', 'fora'].includes(eu.est) && Som.estado()) { this.cheia += dt; if (this.cheia >= this.ESPERA) this.comecar(); } else if (eu.mana < 100) this.cheia = 0;
      return;
    }
    eu.mana -= dt * 100 / this.DURA; if (eu.mana <= 0) { eu.mana = 0; this.acabar(); return; }
    const p = this.tempo(); for (const n of this.notas) { const d = this.falta(n, p); if (d < -this.BOM && d > -.5 && !this.feitas.has(n)) { this.feitas.set(n, tempo); if (tempo - this.desde > 1.6) { if (this.seq) Som.errar(); this.seq = 0; this.dizer('PASSOU', '#cbb7c6'); } } }
    for (const [n, t] of this.feitas) if (tempo - t > 3) this.feitas.delete(n);
  },
  dizer(t, c) { this.txt = t; this.corTxt = c; this.tTxt = .45; },
  // o jogador apertou: caiu no tempo?
  julgar(p) {
    let melhor = null, md = 9; for (const n of this.notas) { if (this.feitas.has(n)) continue; const d = Math.abs(this.falta(n, p)); if (d < md) { md = d; melhor = n; } }
    if (md > this.BOM) { this.erros++; this.seq = 0; eu.mana = Math.max(0, eu.mana - this.ERRO); this.dizer('FORA', '#ff5a36'); Som.sfx('arranhao'); Som.errar(); this.giro -= this.lado * .03; vibra(5); return null; }
    this.feitas.set(melhor, tempo); this.seq++; this.acertos++; this.melhor = Math.max(this.melhor, this.seq); const perf = md <= this.PERFEITO;
    this.dizer(perf ? 'NA BATIDA!' : 'BOM', perf ? '#f7d23e' : '#2fd0b8'); this.pulso = 1; const espera = Som.golpeRitmo(eu.id, melhor, this.seq, perf) || 0; if (this.seq === this.FINAL) aviso(eu, 'ESPECIAL LIBERADO', true);
    return { mult: (melhor.g ? 1.4 : 1.15) * (perf ? 1.2 : .85) * (1 + Math.min(this.TETO, this.seq * this.CRESCE)), grave: melhor.g, perf, seq: this.seq, espera };
  },
  podeFinal() { return this.on && this.seq >= this.FINAL; },
  alvo() { const p = this.tempo(); let m = 9, r = null; for (const n of this.notas) if (!this.feitas.has(n)) { const d = this.falta(n, p); if (d > -.08 && d < m) { m = d; r = n; } } return r; },
  proxima() { const p = this.tempo(); let m = 9; for (const n of this.notas) if (!this.feitas.has(n)) { const d = this.falta(n, p); if (d > -.08 && d < m) m = d; } return m; },
  desenhar() {
    if (!this.on) return; const c = $('#pista'), g = c.getContext('2d'), w = pw, h = ph, m = h / 2, x0 = w / 2, R = h * .36, p = this.tempo(), b = Som.batida; g.setTransform(pd, 0, 0, pd, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(22,13,28,.8)'; g.fillRect(0, m - R * .82, w, R * 1.64); g.fillStyle = 'rgba(246,234,211,.35)'; g.fillRect(0, m - 1, w, 2);
    for (const n of this.notas) { const d = this.falta(n, p); if (d > this.VISAO || d < -.16 || this.feitas.has(n)) continue; const k = Math.max(0, d) / this.VISAO, r = n.g ? R * .72 : R * .46; g.globalAlpha = Math.min(1, (1 - k) * 4) * (d < 0 ? .4 : 1);
      for (const s of k ? [-1, 1] : [1]) { const x = x0 + s * k * (x0 - 6); g.beginPath(); g.arc(x, m, r, 0, 7); g.fillStyle = n.g ? '#ff5a36' : '#2fd0b8'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#160d1c'; g.stroke(); if (n.g) { g.beginPath(); g.arc(x, m, r * .4, 0, 7); g.fillStyle = '#f6ead3'; g.fill(); } } }
    g.globalAlpha = 1; g.beginPath(); g.arc(x0, m, R * (1 + b * .1 + this.pulso * .2), 0, 7); g.lineWidth = 5; g.strokeStyle = this.pulso > .3 ? '#f7d23e' : '#f6ead3'; g.stroke();
    g.fillStyle = '#f7d23e'; g.fillRect(x0 - x0 * eu.mana / 100, h - 5, w * eu.mana / 100, 5);
  },
};
// anel que fecha em volta do rival: quando encosta, é a hora do golpe
const mira = new THREE.Group(), miraA = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide })), miraB = new THREE.Mesh(miraA.geometry, new THREE.MeshBasicMaterial({ color: '#f6ead3', transparent: true, opacity: .55, depthTest: false, side: THREE.DoubleSide }));
mira.add(miraA, miraB); mira.visible = false; mira.renderOrder = miraA.renderOrder = miraB.renderOrder = 6;
function mirar() {
  if (!RITMO.on || cine || modo !== 'luta') { mira.visible = false; return; } if (mira.parent !== cena) cena.add(mira);
  const n = RITMO.alvo(), d = n ? RITMO.falta(n, RITMO.tempo()) : 9; mira.visible = d < .8; if (!mira.visible) return;
  mira.position.copy(ele.pos); mira.position.y += ele.d.alt * .55; mira.quaternion.copy(cam.quaternion); const k = Math.max(0, d) / .8, b = n.g ? .95 : .7; miraB.scale.setScalar(b); miraA.scale.setScalar(b + k * 2.6); miraA.material.color.set(d < RITMO.PERFEITO ? '#f7d23e' : n.g ? '#ff5a36' : '#2fd0b8'); miraA.material.opacity = 1 - k * .75;
}
let pw = 1, ph = 1, pd = 1;
function medirPista() { const c = $('#pista'); pw = c.clientWidth || 1; ph = c.clientHeight || 1; pd = Math.min(2, window.devicePixelRatio || 1); c.width = pw * pd; c.height = ph * pd; }

/* ---------- projéteis das skills ---------- */
const TIROS = {
  lista: [], geo: new THREE.RingGeometry(.62, 1.25, 24, 1, -1.15, 2.3),
  limpar() { for (const t of this.lista) if (t.m) cena.remove(t.m); this.lista = []; },
  onda(a, mult) { const f = a.frente(), m = new THREE.Group(); for (const [c, s, z] of [[a.d.cor, 1.15, 0], ['#ffe2a0', .85, .12]]) { const k = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: .95 })); k.scale.setScalar(s); k.rotation.x = -Math.PI / 2; k.rotation.z = -Math.PI / 2 + Math.PI; k.position.z = z - .6; k.position.y = z; m.add(k); }
    m.position.copy(a.pos).addScaledVector(f, .8); m.position.y += 1.1; m.rotation.y = a.yaw; m.rotation.z = .35; cena.add(m); this.lista.push({ a, tipo: 'onda', m, p: m.position, f, v: 25, vida: .7, mult }); },
  fenda(a, mult) { const f = a.frente(), p = a.pos.clone().addScaledVector(f, 1); this.lista.push({ a, tipo: 'fenda', p, f, v: 21, vida: .62, passo: 0, mult }); },
  tiro(a, mult) { const f = a.frente(), m = new THREE.Group(); for (const [c, e, l] of [['#5ecbff', .3, 2.4], ['#ffffff', .13, 3]]) { const k = new THREE.Mesh(new THREE.BoxGeometry(e, e, l), new THREE.MeshBasicMaterial({ color: c })); m.add(k); } m.position.copy(a.pos).addScaledVector(f, 1.4); m.position.y += 1.25; m.rotation.y = a.yaw; cena.add(m); a.vel.x = -f.x * 7; a.vel.z = -f.z * 7; const o = a === eu ? ele : eu, d = a.distH(o); this.lista.push({ a, tipo: 'tiro', m, p: m.position, f, v: 52, vy: lim((o.pos.y - a.pos.y) / Math.max(d, 3), -.6, .6) * 52, vida: .55, mult }); },
  rocha(a, mult) { const f = a.frente(), m = new THREE.Mesh(new THREE.DodecahedronGeometry(.75, 0), new THREE.MeshLambertMaterial({ color: 0x9a8c80, flatShading: true })); m.castShadow = true; m.position.copy(a.pos).addScaledVector(f, 1.2); m.position.y += 1.9; cena.add(m); this.lista.push({ a, tipo: 'rocha', m, p: m.position, f, v: 21, vy: 3.4, g: 11, vida: 1.3, mult }); },
  andar(dt) {
    for (let i = this.lista.length - 1; i >= 0; i--) { const t = this.lista[i], o = t.a === eu ? ele : eu; t.vida -= dt; t.p.addScaledVector(t.f, t.v * dt); if (t.vy) { t.vy -= (t.g || 0) * dt; t.p.y += t.vy * dt; } if (t.tipo === 'rocha') { t.m.rotation.x += dt * 9; if (t.p.y < .5) t.vida = 0; } let fim = t.vida <= 0 || Math.abs(t.p.x) > MEIA || Math.abs(t.p.z) > MEIA;
      if (t.tipo === 'fenda') { t.passo -= dt; t.p.y = arena.alturaDo(t.p.x, t.p.z, t.p.y + .2); if (t.passo <= 0) { t.passo = .05; FX.destrocos(t.p, [0x4b4257, 0xf2c21a, 0x33283f], 3); FX.anel(t.p.clone().setY(t.p.y + .06), '#f2c21a', 1.5, .25); FX.poeira(t.p, 2); tremer(.16); } }
      for (const b of arena.barracas) if (b.vivo && Math.abs(b.x - t.p.x) < b.w / 2 + .5 && Math.abs(b.z - t.p.z) < b.d / 2 + .5) quebrar(b);
      const d = Math.hypot(o.pos.x - t.p.x, o.pos.z - t.p.z), dy = o.pos.y - t.p.y;
      if (!fim && d < { onda: 1.35, fenda: 1.5, tiro: 1.5, rocha: 1.6 }[t.tipo] + o.raio - .5 && (t.tipo === 'fenda' ? dy < .9 && dy > -1 : dy > -2.6 && dy < .9)) { const g = { onda: { dano: 70, emp: 6, gd: 22 }, fenda: { dano: 82, emp: 3, sobe: 12, gd: 45, forte: 1 }, tiro: { dano: 68, emp: 9, gd: 24, forte: 1 }, rocha: { dano: 86, emp: 9, sobe: 8, gd: 48, forte: 1 } }[t.tipo]; g.dano *= t.mult; g.longe = g.skill = 1; if (acertar(t.a, o, g)) fim = true; }
      if (fim) { if (t.m) { cena.remove(t.m); FX.impacto(t.p.clone(), t.a.d.cor, .8); if (t.tipo === 'rocha') { FX.destrocos(t.p, [0x9a8c80, 0x6a5f58], 9); FX.poeira(t.p, 6); tremer(.4); Som.sfx('quebra'); } } this.lista.splice(i, 1); } }
  },
};
