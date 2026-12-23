// Dados dos lutadores. Para criar outro: some uma entrada aqui e o modelo em modelos/.
// Golpe: dur = duração, hit = instante do acerto, alc = alcance, dano, emp = empurrão, sobe = lança ao ar, gd = dano na defesa
// clipe: [animação, começo, instante do impacto, fim] em segundos da animação original
'use strict';
const BASE_CLIPES = { parado: ['caco_idle', 0, 1.7], guarda: ['caco_aparo', .42], dor: ['caco_dor', .2, .75], tonto: ['caco_dor', .5, 1.4], voa: ['caco_voa', .12, .5], chao: ['caco_cai', 1.6, 2.5], sobe: ['caco_pulo', .5, .8], cai: ['caco_pulo', .85, 1.12], pouso: ['caco_pulo', 1.32], vence: ['caco_vence', 0, 1.5], dash: ['calcario_investida', 0, .5], carga: ['enguia_carga', .7, 1.3] };
const LUTADORES = {
  caco: {
    nome: 'Caco', titulo: 'Espadachim de sucata', cor: '#ff5a36', faixa: 'Scrap Circuit', frase: 'Rápido, vive de dash e combo.', alt: 1.75,
    especial: 'Corte do Reator', tipoEsp: 'corte', skills: [{ nome: 'Onda', custo: 25, tipo: 'onda' }, { nome: 'Ciclone', custo: 40, tipo: 'ciclone' }],
    vel: 9.2, pulo: 11.5, peso: 1, somGolpe: 'corte', corGolpe: '#ff8a3c', danoRitmo: 34, passo: 1.55, brilho: ['#35d8d0'], forcaBrilho: 1.5,
    arma: { arq: 'espada', osso: 'RightHand', esc: .0072, punho: [-.72, 0, 0], dir: [0, .75, -.65], cima: [1, 0, 0], pos: [0, 8, 0], brilho: ['#ff7a10', '#ffb21e'] },
    clipes: { ...BASE_CLIPES, vence: ['caco_grito', .7, 3], carga: ['caco_juizo', .15, .8], esp: ['caco_juizo', .85, 1.2], esp2: ['caco_juizo', 1.1, 1.5], s0: ['caco_thrust', .5, .78, 1.2], s1: ['caco_giro', 1.2, 1.6] },
    combo: [
      { dur: .30, hit: .11, alc: 2.7, dano: 38, emp: 3, gd: 11, clipe: ['caco_c2', .36, .58, .85], arco: 0 },
      { dur: .30, hit: .10, alc: 2.7, dano: 38, emp: 3, gd: 11, clipe: ['caco_c1', .45, .7, 1], arco: Math.PI },
      { dur: .34, hit: .13, alc: 2.8, dano: 44, emp: 3, gd: 13, clipe: ['caco_c3', .95, 1.2, 1.5], arco: 1.5 },
      { dur: .34, hit: .12, alc: 3.1, dano: 44, emp: 4, gd: 13, clipe: ['caco_thrust', .5, .78, 1.1], arco: .2 },
      { dur: .62, hit: .18, alc: 3.0, dano: 62, emp: 5, sobe: 12.5, gd: 20, clipe: ['caco_sobe', .8, 1.08, 1.7], arco: -1.4, forte: 1 },
    ],
    aereo: [
      { dur: .30, hit: .10, alc: 2.8, dano: 30, emp: 2, sobe: 5, gd: 8, clipe: ['caco_c2', .36, .58, .85], arco: 0 },
      { dur: .30, hit: .10, alc: 2.8, dano: 30, emp: 2, sobe: 5, gd: 8, clipe: ['caco_c1', .45, .7, 1], arco: Math.PI },
      { dur: .46, hit: .15, alc: 3.0, dano: 58, emp: 9, sobe: -16, gd: 18, clipe: ['caco_juizo', .8, 1.05, 1.5], arco: 1.5, forte: 1 },
    ],
  },
  marreta: {
    nome: 'Marreta', titulo: 'Boxeadora hidráulica', cor: '#f2c21a', faixa: 'Prensa Hidráulica', frase: 'Lenta, mas quebra qualquer defesa.', alt: 1.8,
    especial: 'Prensa Total', tipoEsp: 'prensa', skills: [{ nome: 'Fenda', custo: 25, tipo: 'fenda' }, { nome: 'Caldeira', custo: 40, tipo: 'caldeira' }],
    vel: 7.6, pulo: 11, peso: 1.35, somGolpe: 'soco', corGolpe: '#ffe27a', danoRitmo: 35, passo: 1.35, brilho: ['#30c8a8'], forcaBrilho: 1.6,
    clipes: { ...BASE_CLIPES, parado: ['marreta_idle', 0, 1.2], guarda: ['marreta_bloco', 1.5], vence: ['marreta_peito', 1.2, 4.2], carga: ['marreta_slam', .5, 1.2], esp: ['marreta_salto', .7, 1.2], esp2: ['marreta_slam', 1.6, 2], s0: ['marreta_slam', 1.25, 1.68, 2.1], s1: ['marreta_peito', 1.5, 2.1, 2.7] },
    combo: [
      { dur: .47, hit: .21, alc: 2.5, dano: 54, emp: 4, gd: 24, clipe: ['marreta_gancho', .08, .38, .8], arco: Math.PI },
      { dur: .49, hit: .21, alc: 2.5, dano: 58, emp: 4, gd: 26, clipe: ['marreta_cruzado', .25, .58, 1], arco: 0 },
      { dur: .84, hit: .35, alc: 2.8, dano: 98, emp: 11, sobe: 11, gd: 48, clipe: ['marreta_ambos', 1, 1.45, 2.1], arco: -1.4, forte: 1 },
    ],
    aereo: [
      { dur: .38, hit: .15, alc: 2.6, dano: 48, emp: 3, sobe: 5, gd: 18, clipe: ['marreta_cruzado', .3, .58, .95], arco: 0 },
      { dur: .60, hit: .22, alc: 2.9, dano: 84, emp: 8, sobe: -18, gd: 40, clipe: ['marreta_slam', 1.25, 1.68, 2], arco: 1.5, forte: 1, queda: 1 },
    ],
  },
  trilho: {
    nome: 'Trilho', titulo: 'Atirador ferroviário', cor: '#5ecbff', faixa: 'Scrap Circuit', frase: 'Controla a distância e puxa com o gancho.', alt: 1.9,
    especial: 'Trem Fantasma', tipoEsp: 'feixe', skills: [{ nome: 'Disparo', custo: 25, tipo: 'tiro' }, { nome: 'Gancho', custo: 40, tipo: 'gancho' }],
    vel: 8.2, pulo: 11.2, peso: 1.1, somGolpe: 'soco', corGolpe: '#8fe0ff', danoRitmo: 35, passo: 1.4, brilho: ['#4fc8ff'], forcaBrilho: 1.4,
    arma: { arq: 'rifle', osso: 'RightHand', esc: .0058, punho: [-.36, .12, 0], dir: [0, 1, 0], cima: [-1, 0, 0], pos: [0, 8, 0], brilho: ['#38c8f0', '#ff6a1c'] },
    clipes: { ...BASE_CLIPES, vence: ['trilho_cotovelo', 0, .4], carga: ['trilho_rolatiro', 2.2, 3.2], esp: ['trilho_rolatiro', 2.4, 2.8], esp2: ['trilho_rolatiro', 2.6, 3.2], s0: ['trilho_rolatiro', 2.2, 2.5, 3], s1: ['marreta_gancho', .08, .38, .9] },
    combo: [
      { dur: .38, hit: .15, alc: 2.6, dano: 44, emp: 3, gd: 13, clipe: ['trilho_cotovelo', 1, 1.28, 1.6], arco: 0 },
      { dur: .38, hit: .15, alc: 2.6, dano: 46, emp: 4, gd: 14, clipe: ['marreta_cruzado', .25, .58, 1], arco: Math.PI },
      { dur: .60, hit: .20, alc: 2.9, dano: 74, emp: 12, sobe: 9, gd: 26, clipe: ['trilho_chute', .25, .55, 1], arco: .2, forte: 1 },
    ],
    aereo: [
      { dur: .34, hit: .12, alc: 2.7, dano: 36, emp: 2, sobe: 5, gd: 10, clipe: ['trilho_cotovelo', 1, 1.28, 1.6], arco: 0 },
      { dur: .48, hit: .16, alc: 2.9, dano: 62, emp: 9, sobe: -15, gd: 20, clipe: ['trilho_chute', .25, .55, .9], arco: 1.5, forte: 1 },
    ],
  },
  navalha: {
    nome: 'Navalha', titulo: 'Dançarina de pernas-lâmina', cor: '#ff6fa8', faixa: 'Prensa Hidráulica', frase: 'A melhor no ar, com chutes em sequência.', alt: 1.85,
    especial: 'Ato Final', tipoEsp: 'danca', skills: [{ nome: 'Lua', custo: 25, tipo: 'onda' }, { nome: 'Pirueta', custo: 40, tipo: 'ciclone' }],
    vel: 9.6, pulo: 12.4, peso: .92, somGolpe: 'corte', corGolpe: '#ffb3d0', danoRitmo: 33, passo: 1.6, brilho: [], forcaBrilho: 1,
    clipes: { ...BASE_CLIPES, parado: ['navalha_passo', 0, .12], vence: ['navalha_pirueta', .6, 1.6], carga: ['navalha_lunge', .1, .6], esp: ['navalha_lunge', .8, 1.1], esp2: ['navalha_alto', 1.05, 1.5], s0: ['navalha_giro', 1.25, 1.53, 2], s1: ['navalha_pirueta', 1.1, 1.7] },
    combo: [
      { dur: .32, hit: .12, alc: 2.8, dano: 37, emp: 3, gd: 11, clipe: ['navalha_alto', .8, 1.08, 1.45], arco: 0 },
      { dur: .34, hit: .13, alc: 2.8, dano: 39, emp: 3, gd: 11, clipe: ['navalha_passo', 1.35, 1.6, 1.9], arco: Math.PI },
      { dur: .36, hit: .13, alc: 2.9, dano: 42, emp: 3, gd: 13, clipe: ['navalha_giro', 1.25, 1.53, 1.95], arco: .2 },
      { dur: .62, hit: .20, alc: 3.0, dano: 62, emp: 5, sobe: 13.5, gd: 18, clipe: ['navalha_mortal', 3.35, 3.68, 4.2], arco: -1.4, forte: 1 },
    ],
    aereo: [
      { dur: .28, hit: .09, alc: 2.9, dano: 31, emp: 2, sobe: 5.5, gd: 8, clipe: ['navalha_alto', .85, 1.08, 1.4], arco: 0 },
      { dur: .28, hit: .09, alc: 2.9, dano: 31, emp: 2, sobe: 5.5, gd: 8, clipe: ['navalha_passo', 1.4, 1.6, 1.85], arco: Math.PI },
      { dur: .30, hit: .10, alc: 2.9, dano: 33, emp: 2, sobe: 5.5, gd: 9, clipe: ['navalha_giro', 1.3, 1.53, 1.9], arco: 0 },
      { dur: .46, hit: .15, alc: 3.1, dano: 58, emp: 9, sobe: -17, gd: 18, clipe: ['navalha_lunge', 1.1, 1.38, 1.6], arco: 1.5, forte: 1 },
    ],
  },
  calcario: {
    nome: 'Calcário', titulo: 'Colosso mutante', cor: '#c4ee4c', faixa: 'Prensa Hidráulica', frase: 'Gigante de investidas e pedradas.', alt: 2.5, raio: .8,
    especial: 'Atropelo', tipoEsp: 'atropelo', skills: [{ nome: 'Pedrada', custo: 25, tipo: 'rocha' }, { nome: 'Couraça', custo: 40, tipo: 'caldeira' }],
    vel: 7.1, pulo: 10.4, peso: 1.6, somGolpe: 'soco', corGolpe: '#efe2c0', danoRitmo: 35, passo: 1.05, brilho: ['#9be21a'], forcaBrilho: 1.7,
    clipes: { ...BASE_CLIPES, guarda: ['marreta_bloco', 1.5], vence: ['marreta_peito', 2, 4.2], carga: ['calcario_pisao', .1, .9], esp: ['calcario_investida', 0, .5], esp2: ['marreta_ambos', 1.4, 2], s0: ['calcario_arremesso', 5, 5.45, 5.9], s1: ['marreta_peito', 1.5, 2.1, 2.7] },
    combo: [
      { dur: .52, hit: .23, alc: 2.9, dano: 58, emp: 5, gd: 24, clipe: ['marreta_cruzado', .25, .58, 1], arco: 0 },
      { dur: .52, hit: .23, alc: 2.9, dano: 60, emp: 5, gd: 26, clipe: ['marreta_gancho', .05, .38, .8], arco: Math.PI },
      { dur: .90, hit: .38, alc: 3.3, dano: 106, emp: 12, sobe: 10, gd: 50, clipe: ['calcario_martelo', 1.1, 1.58, 1.86], arco: 1.5, forte: 1 },
    ],
    aereo: [
      { dur: .60, hit: .22, alc: 3.2, dano: 88, emp: 8, sobe: -18, gd: 42, clipe: ['calcario_martelo', 1.2, 1.58, 1.86], arco: 1.5, forte: 1, queda: 1 },
    ],
  },
  enguia: {
    nome: 'Enguia', titulo: 'Lutador elétrico', cor: '#5ff0ff', faixa: 'Scrap Circuit', frase: 'Teleporta, atordoa e bate rápido.', alt: 1.7,
    especial: 'Curto-circuito', tipoEsp: 'curto', skills: [{ nome: 'Faísca', custo: 25, tipo: 'faisca' }, { nome: 'Descarga', custo: 40, tipo: 'descarga' }],
    vel: 9.8, pulo: 11.8, peso: .95, somGolpe: 'soco', corGolpe: '#a8f8ff', danoRitmo: 33, passo: 1.65, brilho: ['#3fd0e0'], forcaBrilho: 2.2,
    clipes: { ...BASE_CLIPES, parado: ['enguia_kungfu', 0, .35], vence: ['enguia_raio', .3, 1.4], carga: ['enguia_carga', .7, 1.4], esp: ['enguia_raio', .5, .75], esp2: ['enguia_raio', .65, 1.3], s0: ['enguia_voadora', 2.65, 2.93, 3.4], s1: ['enguia_raio', .35, .65, 1.2] },
    combo: [
      { dur: .28, hit: .10, alc: 2.6, dano: 33, emp: 2, gd: 9, clipe: ['marreta_gancho', .15, .38, .7], arco: 0 },
      { dur: .28, hit: .10, alc: 2.6, dano: 34, emp: 2, gd: 9, clipe: ['marreta_cruzado', .35, .58, .9], arco: Math.PI },
      { dur: .32, hit: .12, alc: 2.7, dano: 40, emp: 3, gd: 11, clipe: ['enguia_kungfu', 1.2, 1.5, 1.9], arco: .2 },
      { dur: .60, hit: .20, alc: 3.0, dano: 62, emp: 7, sobe: 11.5, gd: 18, clipe: ['enguia_voadora', 2.6, 2.93, 3.5], arco: -1.4, forte: 1 },
    ],
    aereo: [
      { dur: .28, hit: .10, alc: 2.7, dano: 29, emp: 2, sobe: 5, gd: 8, clipe: ['marreta_gancho', .15, .38, .7], arco: 0 },
      { dur: .46, hit: .15, alc: 3.0, dano: 60, emp: 9, sobe: -16, gd: 18, clipe: ['enguia_voadora', 2.65, 2.93, 3.4], arco: 1.5, forte: 1 },
    ],
  },
};
