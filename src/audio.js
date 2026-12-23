// Som do jogo. As músicas ficam em musicas/ e os tempos de cada uma em faixas.js.
// Enquanto a música baixa (ou se falhar), toca uma trilha sintetizada em camadas. A intensidade vai de 0 a 3.
'use strict';
const Som = (() => {
  let ctx, master, busMusica, filtro, passaAlta, falha, volMusica, busSfx, ruido, chiado, timer;
  let faixa = null, passo = 0, proximo = 0, alvo = 1;
  const camadas = [];
  const S = { mudo: false, intensidade: 1, batida: 0, ligado: false };

  const nota = m => 440 * Math.pow(2, (m - 69) / 12);

  function iniciar() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    master = ctx.createGain(); master.gain.value = S.mudo ? 0 : 0.8;
    const teto = ctx.createDynamicsCompressor(); teto.threshold.value = -5; teto.knee.value = 0; teto.ratio.value = 20; teto.attack.value = .001; teto.release.value = .09; // evita estourar
    comp.connect(master); master.connect(teto); teto.connect(ctx.destination);
    busSfx = ctx.createGain(); busSfx.gain.value = 0.8; busSfx.connect(comp);
    volMusica = ctx.createGain(); volMusica.gain.value = 0.55; volMusica.connect(comp);
    falha = ctx.createGain(); falha.connect(volMusica);
    passaAlta = ctx.createBiquadFilter(); passaAlta.type = 'highpass'; passaAlta.frequency.value = 20; passaAlta.connect(falha);
    filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 18000; filtro.connect(passaAlta);
    busMusica = ctx.createGain(); busMusica.connect(filtro);
    for (let i = 0; i < 4; i++) { const g = ctx.createGain(); g.gain.value = 0; g.connect(busMusica); camadas.push(g); }
    ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // chiado do fone com defeito (pouca vida)
    const src = ctx.createBufferSource(); src.buffer = ruido; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3400; bp.Q.value = 0.8;
    chiado = ctx.createGain(); chiado.gain.value = 0;
    src.connect(bp); bp.connect(chiado); chiado.connect(volMusica); src.start();
    ctx.resume(); S.ligado = true;
    carregarSons(); criarArq(); timer = setInterval(agendar, 30);
  }

  // ---------- instrumentos ----------
  function env(g, t, pico, dur, atk = 0.003) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(pico, 0.0002), t + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function osc(dest, tipo, f0, f1, t, dur, pico, atk) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 10), t + dur * 0.8);
    env(g, t, pico, dur, atk); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }
  function chi(dest, tipo, freq, q, t, dur, pico, freq2) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; f.type = tipo; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freq2) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    env(g, t, pico, dur); s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }
  let curva;
  function distorce(dest) {
    if (!curva) { curva = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curva[i] = Math.tanh(x * 5); } }
    const w = ctx.createWaveShaper(); w.curve = curva; w.connect(dest); return w;
  }
  const kick = (d, t, v = 1) => { osc(d, 'sine', 160, 42, t, 0.28, v); chi(d, 'highpass', 2000, 0.5, t, 0.02, 0.3 * v); };
  const palma = (d, t, v = 0.5) => { for (let i = 0; i < 3; i++) chi(d, 'bandpass', 1500, 1.2, t + i * 0.011, i === 2 ? 0.16 : 0.02, v); };
  const chimbal = (d, t, v = 0.2, dur = 0.04) => chi(d, 'highpass', 8000, 0.7, t, dur, v);
  const baixo = (d, t, m, dur, v = 0.7, desliza = 1) => osc(distorce(d), 'sine', nota(m), nota(m) * desliza, t, dur, v, 0.006);
  const sino = (d, t, m, v = 0.22) => { // cowbell de phonk
    const f = nota(m); osc(d, 'square', f, f, t, 0.24, v * 0.5); osc(d, 'square', f * 1.48, f * 1.48, t, 0.18, v * 0.35);
  };
  const metal = (d, t, v = 0.3) => { for (const f of [410, 743, 1187, 1930]) osc(d, 'triangle', f, f * 0.98, t, 0.35, v * 0.4); chi(d, 'bandpass', 3200, 3, t, 0.08, v); };
  const tambor = (d, t, f, v = 0.6) => { osc(d, 'triangle', f * 1.6, f, t, 0.16, v); chi(d, 'bandpass', f * 6, 1, t, 0.03, v * 0.4); };
  const serra = (d, t, m, dur, v = 0.12) => { osc(d, 'sawtooth', nota(m), nota(m), t, dur, v); osc(d, 'sawtooth', nota(m) * 1.007, nota(m) * 1.007, t, dur, v); };

  // ---------- trilhas: 64 passos (4 compassos) ----------
  const Mel = [69, 0, 0, 69, 0, 0, 72, 0, 69, 0, 67, 0, 64, 0, 0, 0, 69, 0, 0, 69, 0, 0, 74, 0, 72, 0, 69, 0, 67, 0, 64, 0];
  const FAIXAS = {
    // Caco: phonk com metal batendo
    caco: { bpm: 142, toca(p, t, c) {
      const q = p % 16, comp = p >> 4;
      if ([0, 6, 10].includes(q) || (comp === 3 && q === 14)) kick(c[0], t, 0.9);
      if (q === 8) palma(c[0], t, 0.55);
      if (q % 2 === 0) chimbal(c[1], t, q % 4 === 2 ? 0.22 : 0.12);
      if (comp % 2 && q > 11) chimbal(c[1], t, 0.14);
      const raiz = [33, 33, 29, 31][comp];
      if ([0, 3, 6, 10].includes(q)) baixo(c[1], t, raiz, 0.34, 0.5, q === 10 ? 1.33 : 1);
      const n = Mel[p % 32]; if (n) sino(c[2], t, n, 0.34);
      if (q === 4 || q === 12) metal(c[3], t, 0.3);
      if (n && comp > 1) sino(c[3], t, n + 12, 0.16);
      if (p === 0) serra(c[3], t, 45, 1.6, 0.07);
    } },
    // Marreta: funk pesado com som de máquina
    marreta: { bpm: 130, toca(p, t, c) {
      const q = p % 16, comp = p >> 4;
      if (q === 0 || q === 8 || q === 10 || (comp === 3 && q === 13)) kick(c[0], t, 1);
      if ([3, 6, 11, 14].includes(q)) palma(c[0], t, q === 6 || q === 14 ? 0.5 : 0.35);
      const tom = { 2: 190, 4: 150, 5: 190, 9: 230, 12: 150, 13: 190, 15: 230 }[q];
      if (tom) tambor(c[1], t, tom, 0.38);
      const raiz = [36, 36, 39, 34][comp];
      if ([0, 3, 6, 8, 11].includes(q)) baixo(c[1], t, raiz, 0.2, 0.6);
      if ([0, 3, 6, 10, 12].includes(q)) serra(c[2], t, raiz + 24 + [0, 0, 3, 1, 0][[0, 3, 6, 10, 12].indexOf(q)], 0.12, 0.13);
      if (q === 12 && comp % 2) chi(c[2], 'bandpass', 5000, 1, t, 0.45, 0.22, 900); // vapor
      if (q % 4 === 2) metal(c[3], t, 0.26);
      if (q === 0) chi(c[3], 'lowpass', 300, 4, t, 0.5, 0.5, 90);
      if (q % 2) chimbal(c[3], t, 0.13);
    } },
  };

  // ---------- músicas em arquivo ----------
  const MUSICA = { caco: 'caco', trilho: 'caco', enguia: 'caco', marreta: 'marreta', navalha: 'marreta', calcario: 'marreta' }; // trilhas provisórias para quem ainda não tem a sua
  const versao = { caco: 1, marreta: 1, trilho: 2, enguia: 2, navalha: 2, calcario: 1 }, baixadas = new Map();
  let busArq, brilho, arq = null, pedido = null, nPico = 0;
  let elem, buraco, vida, sala, eco, ritmo = null; // Modo Ritmo: camada que o jogador toca
  function criarArq() {
    brilho = ctx.createBiquadFilter(); brilho.type = 'highshelf'; brilho.frequency.value = 2400;
    busArq = ctx.createGain(); busArq.gain.value = 0.9; brilho.connect(busArq);
    // elem = faixa de frequência do instrumento do lutador; buraco = abre espaço para o golpe; vida = a música murcha ou floresce
    elem = ctx.createBiquadFilter(); elem.type = 'peaking'; elem.Q.value = .8; elem.gain.value = 0;
    buraco = ctx.createGain(); vida = ctx.createBiquadFilter(); vida.type = 'lowpass'; vida.frequency.value = 20000; vida.Q.value = .4;
    busArq.connect(elem); elem.connect(buraco); buraco.connect(vida); vida.connect(filtro);
    // sala grande e eco, só para os golpes no tempo
    const n = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const k = i / n; y += ((Math.random() * 2 - 1) - y) * (.75 - k * .6); d[i] = y * Math.pow(1 - k, 3.2); } }
    const cv = ctx.createConvolver(); cv.buffer = ir; sala = ctx.createGain(); sala.gain.value = .5; sala.connect(cv); cv.connect(busSfx);
    eco = ctx.createDelay(1.2); eco.delayTime.value = .4; const re = ctx.createGain(), lp = ctx.createBiquadFilter(); re.gain.value = .42; lp.type = 'lowpass'; lp.frequency.value = 2600; eco.connect(lp); lp.connect(re); re.connect(eco); lp.connect(busSfx);
  }
  function baixar(k) {
    if (!baixadas.has(k)) {
      const p = fetch('musicas/' + k + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(b => new Promise((ok, no) => ctx.decodeAudioData(b, ok, no)));
      p.catch(() => baixadas.delete(k)); baixadas.set(k, p);
      if (baixadas.size > 2) for (const x of baixadas.keys()) if (x !== k && !(arq && arq.k === x)) { baixadas.delete(x); break; } // poupa memória do celular
    }
    return baixadas.get(k);
  }
  function calar(t) { if (!arq) return; arq.g.gain.setTargetAtTime(0, t, 0.012); arq.src.stop(t + 0.12); arq = null; }
  function partir(k, buf, pos) {
    const t = ctx.currentTime + 0.01, F = FAIXAS_MP3[k], src = ctx.createBufferSource(), g = ctx.createGain(); calar(t);
    src.buffer = buf; src.loop = true; src.loopStart = F.ini; src.loopEnd = F.fim; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.015);
    src.connect(g); g.connect(brilho); src.start(t, pos); arq = { k, buf, F, src, g, t0: t, pos, ib: -1 };
  }
  function posicao() { const F = arq.F; let p = arq.pos + Math.max(0, ctx.currentTime - arq.t0); if (p > F.fim) p = F.ini + (p - F.ini) % (F.fim - F.ini); return p; }
  // o que o ouvido escuta agora (desconta o atraso da saída de som)
  const ouvida = () => arq ? posicao() - Math.min(.35, ctx.outputLatency || ctx.baseLatency || 0) : 0;
  function irPara(pos) { if (arq) partir(arq.k, arq.buf, Math.max(0, pos)); }
  // começo do round: o grave entra junto com o "SOLTA O SOM!"
  function entrar(round, espera) { if (arq) { const l = [arq.F.queda, ...arq.F.picos.filter(p => p > arq.F.queda + 4)]; nPico = round; irPara(l[(round - 1) % l.length] - espera); } }
  // especial: pula para o próximo auge da música
  function pico() { if (arq) { const l = arq.F.picos; irPara(l[nPico++ % l.length]); } }

  function agendar() {
    cavar();
    if (arq || !faixa || ctx.state !== 'running') return;
    const F = FAIXAS[faixa], dur = 60 / F.bpm / 4;
    if (proximo < ctx.currentTime - 0.3) proximo = ctx.currentTime + 0.05;
    while (proximo < ctx.currentTime + 0.14) {
      F.toca(passo, proximo, camadas);
      if (passo % 4 === 0) { const ms = Math.max(0, (proximo - ctx.currentTime) * 1000); setTimeout(() => { S.batida = 1; }, ms); }
      passo = (passo + 1) % 64; proximo += dur;
    }
  }
  function tocar(id) {
    if (!ctx) return;
    const m = MUSICA[id]; if (faixa !== m) { faixa = m; passo = 0; proximo = ctx.currentTime + 0.08; }
    const k = m + versao[id]; if (arq && arq.k === k) return; if (arq) calar(ctx.currentTime); if (pedido === k) return; pedido = k;
    baixar(k).then(buf => { if (pedido === k) { pedido = null; partir(k, buf, FAIXAS_MP3[k].queda); } }).catch(() => { if (pedido === k) pedido = null; });
  }
  function atualizar(dt, vidaBaixa) {
    S.batida = Math.max(0, S.batida - dt * 3.2);
    if (!ctx) return;
    const t = ctx.currentTime;
    if (arq) {
      const p = posicao(), B = arq.F.batidas; let i = arq.ib; if (i >= 0 && B[i] > p + .05) i = -1; while (i + 1 < B.length && B[i + 1] <= p) i++; if (i !== arq.ib) { arq.ib = i; S.batida = 1; }
      brilho.gain.setTargetAtTime([-10, -6, -1.5, 1][S.intensidade], t, 0.15); busArq.gain.setTargetAtTime([0.7, 0.75, 0.9, 1.05][S.intensidade], t, 0.15);
    }
    camadas.forEach((g, i) => g.gain.setTargetAtTime(S.intensidade >= i ? 1 : 0, t, 0.12));
    // fone falhando
    const defeito = vidaBaixa && Math.random() < dt * 2.4;
    if (defeito) { falha.gain.setValueAtTime(0.08, t); falha.gain.setTargetAtTime(1, t + 0.05 + Math.random() * 0.1, 0.02); }
    chiado.gain.setTargetAtTime(vidaBaixa ? 0.06 + (defeito ? 0.2 : 0) : 0, t, 0.05);
    passaAlta.frequency.setTargetAtTime(vidaBaixa ? 260 : 20, t, 0.3);
  }
  function abafar(sim, rapido) { if (ctx) filtro.frequency.setTargetAtTime(sim ? 260 : 18000, ctx.currentTime, rapido ? 0.02 : 0.08); }
  function mudo(v) { S.mudo = v; if (ctx) master.gain.setTargetAtTime(v ? 0 : 0.8, ctx.currentTime, 0.02); }
  function pausar(v) { if (ctx) v ? ctx.suspend() : ctx.resume(); }

  // ---------- sons que seguem a música ----------
  // devolve a nota do baixo agora, o tom e a duração de meia batida, para o som encaixar na faixa
  function harmonia() {
    if (!arq) return { raiz: 5, tom: 5, passo: 60 / FAIXAS[faixa].bpm / 2, prox: 0 };
    const p = posicao(), B = arq.F.batidas; let i = 0; while (i + 1 < B.length && B[i + 1] <= p) i++;
    const dur = Math.max(.3, Math.min(.6, (B[i + 1] || B[i] + .43) - B[i])), m = dur / 4, prox = m - ((p - B[i]) % m + m) % m; return { raiz: arq.F.baixo[i], tom: arq.F.tom, passo: m, prox };
  }
  const naEscala = (h, m) => { while (![0, 3, 5, 7, 10].includes((((m - h.tom) % 12) + 12) % 12)) m++; return m; };
  // ---------- Modo Ritmo: o golpe é um instrumento da música ----------
  // f/q: onde mora o instrumento dentro da faixa. Ele some da música e só volta quando o jogador acerta.
  const INSTR = {
    caco: { f: 2300, q: .7, toca(d, t, m, r) { // lâmina na bigorna
      const f = nota(m + 12); for (const [k, v, l] of [[1, .34, .9], [2.76, .2, .6], [5.4, .13, .35], [8.93, .08, .2]]) osc(d, 'sine', f * k, f * k * .997, t, l * (r.grave ? 1.3 : .8), v); osc(d, 'square', f, f, t, .12, .1); chi(d, 'highpass', 5200, .7, t, .05, .55); chi(d, 'bandpass', 3000, 2, t, .16, .35, 7000); } },
    trilho: { f: 1700, q: .6, toca(d, t, m, r) { // tiro que ecoa no túnel, com corda grave de guitarra
      chi(d, 'highpass', 900, .5, t, .035, 1.1); chi(d, 'lowpass', 5200, .7, t, .24, 1.1, 380); osc(d, 'sine', 190, 46, t, .2, .8); serra(distorce(d), t, m - 24, r.grave ? .55 : .25, .1); }, eco: 1 },
    marreta: { f: 90, q: .6, toca(d, t, m, r) { // prensa: baque e vapor
      osc(d, 'sine', 170, nota(m - 36), t, .5, 1.3); baixo(d, t, m - 36, r.grave ? .5 : .22, .5); metal(d, t, .5); chi(d, 'lowpass', 2200, 1, t, .1, .9, 200); chi(d, 'highpass', 2500, .6, t + .07, r.grave ? .4 : .16, .3, 700); } },
    navalha: { f: 1300, q: .8, toca(d, t, m, r) { // ataque seco de cordas e o fio da lâmina
      for (const x of r.grave ? [0, 3, 7, 12] : [0, 12]) { const f = nota(m + x), l = r.grave ? .34 : .18; osc(d, 'sawtooth', f * .994, f, t, l, .12, .012); osc(d, 'sawtooth', f * 1.006, f * 1.002, t, l, .12, .009); } chi(d, 'bandpass', 3800, 3, t, .2, .5, 9000); osc(d, 'sine', nota(m + 36), nota(m + 36), t, .5, .05); } },
    calcario: { f: 120, q: .5, toca(d, t, m, r) { // tambor colossal e pedra rachando
      osc(d, 'sine', 125, 36, t, 1, 1.4); osc(d, 'triangle', 210, 70, t, .3, .6); chi(d, 'lowpass', 1400, 1, t, .3, 1, 120); for (let i = 0; i < 4; i++) chi(d, 'bandpass', 700 + Math.random() * 1600, 5, t + .03 + i * .035, .04, .5); if (r.grave) osc(d, 'sawtooth', nota(m - 24), nota(m - 24), t, .9, .1, .05); } },
    enguia: { f: 3100, q: .7, toca(d, t, m, r) { // descarga elétrica afinada
      const w = distorce(d), f = nota(m); osc(w, 'sawtooth', f * 8, f, t, .09, .22); osc(w, 'square', f, f, t + .03, r.grave ? .34 : .16, .13); for (let i = 0; i < 5; i++) chi(d, 'bandpass', 2500 + Math.random() * 5500, 5, t + i * .022, .02, .8); osc(d, 'sine', 140, 40, t, .22, .8); } },
  };
  function modoRitmo(id, notas) {
    if (!ctx) return; const t = ctx.currentTime;
    if (!id) { if (ritmo) { ritmo = null; for (const [p, v] of [[elem.gain, 0], [buraco.gain, 1], [vida.frequency, 20000]]) { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, .08); } } return; }
    const I = INSTR[id]; ritmo = { I, notas, feito: new Map(), seq: 0 }; elem.frequency.value = I.f; elem.Q.value = I.q; elem.gain.setTargetAtTime(-13, t, .1); florescer(0);
  }
  // sequência alta = música aberta; sequência zerada = música ouvida de trás da porta
  function florescer(seq) { if (ritmo) { ritmo.seq = seq; const t = ctx.currentTime; vida.frequency.cancelScheduledValues(t); vida.frequency.setTargetAtTime(Math.min(20000, 2600 * Math.pow(1.34, Math.min(seq, 8))), t, .05); } }
  // segundos (no relógio do áudio) até a música tocar o ponto pos
  function ate(pos) { const F = arq.F, l = F.fim - F.ini; let d = pos - posicao(); if (d < -l / 2) d += l; else if (d > l / 2) d -= l; return d; }
  function cavar() { // tira o acento da música logo antes de cada nota pedida
    if (!ritmo || !arq) return; const t = ctx.currentTime;
    for (const n of ritmo.notas) { const d = ate(n.t); if (d < .03 || d > .16 || t - (ritmo.feito.get(n) || -9) < 2) continue; ritmo.feito.set(n, t); buraco.gain.setTargetAtTime(n.g ? .3 : .5, t + d - .025, .006); buraco.gain.setTargetAtTime(1, t + d + (n.g ? .13 : .08), .045); }
  }
  function golpeRitmo(id, n, seq, perf) {
    if (!ctx || ctx.state !== 'running' || !ritmo) return; const h = harmonia(), I = ritmo.I, t = ctx.currentTime + Math.max(0, Math.min(.14, arq ? ate(n.t) : 0)), r = { grave: n.g, perf }, m = 60 + h.tom - (h.tom > 6 ? 12 : 0) + penta[(seq - 1) % penta.length];
    const g = ctx.createGain(); g.gain.value = (n.g ? .55 : .42) * (perf ? 1 : .7); g.connect(busSfx);
    const s = ctx.createGain(); s.gain.value = (n.g ? .55 : .25) * (perf ? 1 : .5) * Math.min(1.5, .7 + seq * .06); g.connect(s); s.connect(sala); if (I.eco || (n.g && seq % 4 === 0)) { eco.delayTime.setValueAtTime(Math.min(1.1, h.passo * 3), t); const e = ctx.createGain(); e.gain.value = .45; g.connect(e); e.connect(eco); }
    I.toca(g, t, m, r); if (seq % 4 === 0) { I.toca(g, t + h.passo, m + 7, { grave: false, perf }); I.toca(g, t + h.passo * 2, m + 12, { grave: false, perf }); }
    // o instrumento salta para a frente da mixagem e a base abaixa em volta dele
    elem.gain.cancelScheduledValues(t); elem.gain.setValueAtTime(Math.min(10, 5 + seq * .5), t); elem.gain.setTargetAtTime(-13, t + (perf ? .3 : .15), .12);
    if (n.g) { osc(busSfx, 'sine', nota(36 + h.raiz) * 2.5, nota(24 + h.raiz), t, .6, perf ? .7 : .45); }
    florescer(seq);
    return Math.max(0, t - ctx.currentTime);
  }
  function errar() { if (!ritmo) return; const t = ctx.currentTime; ritmo.seq = 0; vida.frequency.cancelScheduledValues(t); vida.frequency.setTargetAtTime(330, t, .015); vida.frequency.setTargetAtTime(2600, t + .45, .2); osc(busSfx, 'sawtooth', 98, 62, t, .22, .16); }

  const SFX = {
    tecnica: (t, d) => SFX.corte(t, d), tiro: (t, d) => SFX.pesado(t, d), rocha: (t, d) => SFX.pesado(t, d), terremoto: (t, d) => SFX.pesado(t, d), gancho: (t, d) => SFX.bloqueio(t, d), onda: (t, d) => SFX.corte(t, d), sumir: (t, d) => SFX.estatica(t, d),
    queda: (t, d) => chi(d, 'bandpass', 700, 1.2, t, 0.2, 0.6, 220),
    pisada: (t, d) => osc(d, 'sine', 90, 34, t, 0.3, .8),
    vazio: (t, d) => osc(d, 'square', 150, 90, t, .12, .2),
    arranhao: (t, d) => { chi(d, 'bandpass', 700, 5, t, .09, .9, 3200); chi(d, 'bandpass', 2600, 5, t + .08, .1, .7, 500); },
    vapor: (t, d) => chi(d, 'highpass', 1800, .6, t, .7, .55, 600),
    corte: (t, d) => chi(d, 'bandpass', 2600, 1.4, t, 0.14, 0.4, 700),
    soco: (t, d) => chi(d, 'bandpass', 700, 1.2, t, 0.2, 0.6, 220),
    acerto: (t, d) => { osc(d, 'square', 210, 60, t, 0.12, 0.4); chi(d, 'lowpass', 3000, 1, t, 0.12, 0.8, 400); },
    pesado: (t, d) => { osc(d, 'sine', 130, 34, t, 0.4, 1); chi(d, 'lowpass', 1800, 1, t, 0.28, 0.9, 200); metal(d, t, 0.25); },
    bloqueio: (t, d) => metal(d, t, 0.4),
    aparo: (t, d) => { osc(d, 'triangle', 1800, 2600, t, 0.35, 0.4); metal(d, t, 0.5); },
    dash: (t, d) => chi(d, 'bandpass', 500, 0.9, t, 0.22, 0.5, 2800),
    pulo: (t, d) => osc(d, 'triangle', 220, 480, t, 0.12, 0.22),
    estatica: (t, d) => { for (let i = 0; i < 5; i++) chi(d, 'bandpass', 1500 + Math.random() * 5000, 4, t + i * 0.035, 0.03, 0.9); },
    carga: (t, d) => { osc(d, 'sawtooth', 70, 620, t, 0.85, 0.18, 0.2); chi(d, 'bandpass', 300, 2, t, 0.85, 0.4, 5000); },
    explosao: (t, d) => { osc(d, 'sine', 120, 24, t, 0.9, 1.2); chi(d, 'lowpass', 4000, 0.8, t, 0.8, 1.1, 100); },
    quebra: (t, d) => { chi(d, 'highpass', 900, 0.7, t, 0.25, 0.6); tambor(d, t, 120, 0.6); tambor(d, t + 0.06, 90, 0.5); },
    quebraGuarda: (t, d) => { osc(d, 'sawtooth', 900, 90, t, 0.5, 0.35); metal(d, t, 0.5); },
    menu: (t, d) => osc(d, 'square', 520, 780, t, 0.08, 0.14),
  };
  // ---------- gravações (pasta sons/, origem em sons/CREDITOS.md) ----------
  const SONS = 'corte1 corte2 corte3 vento1 vento2 vento3 baque1 baque2 baque3 baque4 grave1 grave2 rasga1 rasga2 osso1 osso2 metal1 metal2 queda1 queda2 pisada fio1 fio2 fio3 fio4 brilho tinido saque vulto1 vulto2 fumaca raio1 raio2 raio3 aura carrega estouro trovao rajada energia tiro taiko1 taiko2 vidro caixa1 caixa2 pedra vapor fundo clique negado'.split(' '), amostra = {}, ultima = {};
  function carregarSons() { for (const n of SONS) fetch('sons/' + n + '.wav').then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => { amostra[n] = b; }).catch(() => {}); } // sem o arquivo, toca o som sintetizado
  // toca uma da lista sem repetir a anterior, com tom e volume um pouco diferentes a cada vez
  function toca(lista, vol, taxa = 1, { corta, espera = 0, varia = .08 } = {}) {
    let L = lista.filter(n => amostra[n]); if (!L.length) return; const ch = lista.join(); if (L.length > 1) L = L.filter(n => n !== ultima[ch]); const n = ultima[ch] = L[Math.floor(Math.random() * L.length)];
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = amostra[n]; s.playbackRate.value = taxa * (1 + (Math.random() * 2 - 1) * varia); g.gain.value = vol * (.9 + Math.random() * .2);
    if (corta) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corta; s.connect(f); f.connect(g); } else s.connect(g); g.connect(busSfx); s.start(ctx.currentTime + espera);
  }
  // a música sai da frente na hora da pancada e volta sozinha
  function abre(k, seg) { const g = volMusica.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(.55 * (1 - k), t, .01); g.setTargetAtTime(.55, t + seg, .12); }
  const FIO = ['fio1', 'fio2', 'fio3', 'fio4', 'corte1', 'corte2'], BAQUE = ['baque1', 'baque2', 'baque3', 'baque4'], REAL = {
    // direção de anime de luta: ataque seco e agudo por cima, grave curto por baixo, e brilho de lâmina nos golpes grandes
    corte() { toca(FIO, .42, 1.08); toca(['vento1', 'vento3'], .3, 1.2); }, soco() { toca(['vulto2', 'vento1', 'vento3'], .5, .95); toca(['vulto1'], .25, 1.1); },
    acerto(tipo) { if (!ritmo) abre(.25, .06); toca(BAQUE, .7, 1.12); toca(['grave2'], .42, 1.35); if (tipo === 'corte') toca(['rasga1', 'fio2'], .42, 1.15); else toca(['taiko1', 'taiko2'], .3, 1.5); },
    pesado(tipo) { if (!ritmo) abre(.5, .18); toca(BAQUE, .8, .85); toca(['grave1', 'taiko1', 'taiko2'], .8, .8); toca(['energia'], .5, .95); if (tipo === 'corte') { toca(['fio3', 'rasga1', 'rasga2'], .5, .95); toca(['brilho'], .3, 1, { espera: .03 }); } else toca(['osso1', 'osso2'], .36, .95); },
    bloqueio() { toca(['metal1', 'metal2'], .4, 1.1); toca(['baque4'], .4, .9); }, aparo() { toca(['tinido'], .6, 1.1); toca(['brilho'], .5, 1.15); toca(['taiko2'], .4, 1.2); },
    quebraGuarda() { abre(.5, .2); toca(['vidro'], .6, .9); toca(['taiko1'], .7, .8); toca(['metal2'], .35, .8); },
    dash() { toca(['vulto2', 'vulto1'], .5, 1); toca(['vento2'], .35, 1.25); }, pulo() { toca(['vento1', 'vulto2'], .32, .85); },
    sumir() { toca(['vulto1'], .6, 1); toca(['fumaca'], .7, 1.05, { espera: .03 }); }, // some e deixa a fumaça, como uma substituição
    estatica() { toca(['raio1', 'raio2', 'raio3'], .5, 1); toca(['raio1', 'raio2', 'raio3'], .35, 1.2, { espera: .08 }); },
    carga() { abre(.55, .9); toca(['aura'], .7, 1, { varia: 0 }); toca(['taiko1'], .75, .7); toca(['taiko2'], .6, .8, { espera: .42, varia: 0 }); toca(['saque'], .3, 1, { espera: .1 }); },
    explosao() { abre(.55, .35); toca(['estouro', 'trovao'], .85, 1); toca(['rajada'], .5, .9); toca(['grave1'], .6, .75); },
    quebra() { toca(['caixa1', 'caixa2'], .6, 1); toca(['pedra'], .35, 1.1); }, vapor() { toca(['vapor'], .5, 1); toca(['fumaca'], .4, .8); },
    onda() { toca(['fio3', 'fio4'], .55, .85); toca(['rajada'], .4, 1.25); }, tiro() { toca(['tiro'], .6, 1); toca(['grave1'], .6, 1.1); },
    rocha() { toca(['pedra'], .6, .85); toca(['fundo'], .5, 1.2); }, terremoto() { abre(.4, .2); toca(['pedra'], .6, .7); toca(['grave1'], .85, .7); toca(['trovao'], .5, 1.1); }, gancho() { toca(['metal1'], .5, 1.25); toca(['vulto2'], .5, .8); },
    // preparação de cada técnica
    tecnica(tipo) {
      if (tipo === 'onda') { toca(['saque'], .4, 1.2); toca(['carrega'], .3, 1.2); } else if (tipo === 'ciclone') { toca(['fundo'], .6, 1); toca(['saque'], .3, 1); }
      else if (tipo === 'tiro' || tipo === 'gancho') toca(['carrega'], .5, tipo === 'tiro' ? 1 : .8); else if (tipo === 'faisca' || tipo === 'descarga') { toca(['raio2', 'raio3'], .45, 1.1); toca(['carrega'], .4, 1.3); }
      else { toca(['fundo'], .5, .85); toca(['taiko1', 'taiko2'], .5, .85); }
    },
    menu() { toca(['clique'], .5, 1); }, vazio() { toca(['negado'], .3, 1); }, arranhao() { toca(['negado'], .35, .7); toca(['raio1'], .3, .8); },
    queda() { toca(['queda1', 'queda2'], .75, .95); }, pisada() { toca(['pisada'], .45, 1.1); toca(['grave2'], .5, .8); },
  };
  const PRECISA = { corte: 'fio1', soco: 'vento1', acerto: 'baque1', pesado: 'grave1', bloqueio: 'metal1', aparo: 'tinido', quebraGuarda: 'vidro', dash: 'vulto2', pulo: 'vento1', sumir: 'fumaca', estatica: 'raio1', carga: 'aura', explosao: 'estouro', quebra: 'caixa1', vapor: 'vapor', onda: 'fio3', tiro: 'tiro', rocha: 'pedra', terremoto: 'pedra', gancho: 'metal1', tecnica: 'carrega', menu: 'clique', vazio: 'negado', arranhao: 'negado', queda: 'queda1', pisada: 'pisada' };
  function sfx(n, tipo) { if (!ctx || ctx.state !== 'running') return; if (REAL[n] && amostra[PRECISA[n]]) REAL[n](tipo); else SFX[n](ctx.currentTime, busSfx); }
  return Object.assign(S, { versao, entrar, pico, modoRitmo, golpeRitmo, errar, posicao: ouvida, faixa: () => arq && arq.F, estado: () => arq && { k: arq.k, pos: posicao() }, iniciar, tocar, atualizar, abafar, silenciar: mudo, pausar, sfx });
})();
