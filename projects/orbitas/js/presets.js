/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* presets.js — Sistemas prontos, com dados e fontes             */
/* ============================================================ */

'use strict';

import { G_GAUSS, Sistema, elementosParaEstado } from './physics.js';

// ================================================================
// CAPÍTULO 01: MASSAS, RAIOS E CORES
// ================================================================
/*
 * Massas: razões M☉/M do IAU 2009 (Luzum et al. 2011) e JPL DE440.
 * Raios: NASA Planetary Fact Sheet, em UA.
 * Cores: tons naturais suaves sobre a paleta ardósia/aço.
 */

export const M_TERRA = 1 / 332946.0487;
export const M_JUPITER = 1 / 1047.348644;
const R_SOL = 0.00465047;

/* Tópico: J2000 = 1 jan 2000, 12:00 TT (data inicial dos elementos) */
export const J2000_MS = Date.UTC(2000, 0, 1, 12);

/* Tópico: elementos keplerianos médios em J2000.
   Fonte: NASA JPL, "Approximate Positions of the Planets", tabela 1
   (E. M. Standish, válida de 1800 a 2050). a [UA], e, i, Ω, ϖ, L [°].
   "Terra" é o baricentro Terra–Lua. */
const PLANETAS = [
  { nome: 'Mercúrio', a: 0.38709927, e: 0.20563593, i: 7.00497902,  L: 252.25032350, varpi: 77.45779628,  Omega: 48.33076593,  m: 1 / 6023657.9, R: 1.631e-5, cor: '#b9b4ac' },
  { nome: 'Vênus',    a: 0.72333566, e: 0.00677672, i: 3.39467605,  L: 181.97909950, varpi: 131.60246718, Omega: 76.67984255,  m: 1 / 408523.72, R: 4.045e-5, cor: '#e3d5b4' },
  { nome: 'Terra',    a: 1.00000261, e: 0.01671123, i: -0.00001531, L: 100.46457166, varpi: 102.93768193, Omega: 0,            m: 1 / 328900.56, R: 4.264e-5, cor: '#8fb8d2' },
  { nome: 'Marte',    a: 1.52371034, e: 0.09339410, i: 1.84969142,  L: -4.55343205,  varpi: -23.94362959, Omega: 49.55953891,  m: 1 / 3098703.6, R: 2.271e-5, cor: '#cc8f72' },
  { nome: 'Júpiter',  a: 5.20288700, e: 0.04838624, i: 1.30439695,  L: 34.39644051,  varpi: 14.72847983,  Omega: 100.47390909, m: M_JUPITER,      R: 4.779e-4, cor: '#d9c4a2' },
  { nome: 'Saturno',  a: 9.53667594, e: 0.05386179, i: 2.48599187,  L: 49.95424423,  varpi: 92.59887831,  Omega: 113.66242448, m: 1 / 3497.9018,  R: 4.029e-4, cor: '#e2d2a4' },
  { nome: 'Urano',    a: 19.18916464, e: 0.04725744, i: 0.77263783, L: 313.23810451, varpi: 170.95427630, Omega: 74.01692503,  m: 1 / 22902.951,  R: 1.709e-4, cor: '#a9d3d8' },
  { nome: 'Netuno',   a: 30.06992276, e: 0.00859048, i: 1.77004347, L: -55.12002969, varpi: 44.96476227,  Omega: 131.78422574, m: 1 / 19412.26,   R: 1.656e-4, cor: '#87a3d4' },
  { nome: 'Plutão',   a: 39.48211675, e: 0.24882730, i: 17.14001206, L: 238.92903833, varpi: 224.06891629, Omega: 110.30393684, m: 1 / 136045556,  R: 7.94e-6,  cor: '#c9bba8' }
];

const SOL = { nome: 'Sol', m: 1, x: [0, 0, 0], v: [0, 0, 0], R: R_SOL, cor: '#fff2dc', tipo: 'estrela' };

/* Tópico: soma vetorial curta */
const soma = (p, q, k = 1) => p.map((c, i) => c + k * q[i]);

/* Tópico: gerador pseudoaleatório fixo (mulberry32): o preset é sempre igual */
function aleatorio(semente) {
  return () => {
    semente = (semente + 0x6D2B79F5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Tópico: um planeta pelos elementos J2000, em torno do Sol, avançado "dias"
   pelo movimento médio n = √(μ/a³) (3ª lei de Kepler): L(J2000+dias) = L + n·dias. */
function planeta(p, dias = 0) {
  const mu = G_GAUSS * (1 + p.m);
  const L = dias ? p.L + Math.sqrt(mu / p.a ** 3) * dias * 180 / Math.PI : p.L;
  const s = elementosParaEstado({ ...p, L }, mu);
  return { nome: p.nome, m: p.m, x: s.x, v: s.v, R: p.R, cor: p.cor };
}


// ================================================================
// CAPÍTULO 02: OS SETE SISTEMAS
// ================================================================
/*
 * Cada preset: corpos + escalas. dt = passo base [d]; rastroDt = intervalo
 * entre pontos do rastro; taxa = dias por segundo em ×1; mult = ×inicial;
 * raio = raio visível inicial [UA]; inclinacao = da câmera [°].
 */

export const PRESETS = [

  /* --- 1. Sistema Solar --- */
  {
    id: 'solar', nome: 'Sistema Solar', dt: 0.2, eps: 1e-5, rastroDt: 2, taxa: 1, mult: 30,
    raio: 7, inclinacao: 55, epoca: J2000_MS,
    corpos: (dias = 0) => [SOL, ...PLANETAS.map(p => planeta(p, dias))]
  },

  /* --- 2. Terra–Lua (Sol ao fundo) ---
     Lua: e = 0,0549, i = 5,145° (NASA Moon Fact Sheet); a = 381 850 km,
     o semieixo de um par isolado que dá a distância média real de 384 400 km
     com o Sol perturbando. Ω, ϖ, L médios em J2000 (Meeus, Astronomical
     Algorithms, cap. 47).
     M☾/M⊕ = 0,0123000371 (DE440). */
  {
    id: 'terra-lua', nome: 'Terra–Lua', dt: 0.02, eps: 1e-7, rastroDt: 0.1, taxa: 0.5, mult: 4,
    raio: 0.0065, inclinacao: 50, epoca: J2000_MS, seguir: 'Terra',
    corpos: (dias = 0) => {
      const bar = planeta(PLANETAS[2], dias);
      const mL = M_TERRA * 0.0123000371;
      const muRel = G_GAUSS * (M_TERRA + mL), aRel = 381850 / 149597870.7;
      const L = dias ? 218.3164 + Math.sqrt(muRel / aRel ** 3) * dias * 180 / Math.PI : 218.3164;
      const rel = elementosParaEstado({ a: aRel, e: 0.0549, i: 5.145, Omega: 125.0445, varpi: 83.3531, L }, muRel);
      const fT = mL / (M_TERRA + mL), fL = M_TERRA / (M_TERRA + mL);
      return [
        SOL,
        { nome: 'Terra', m: M_TERRA, x: soma(bar.x, rel.x, -fT), v: soma(bar.v, rel.v, -fT), R: 4.264e-5, cor: '#8fb8d2' },
        { nome: 'Lua', m: mL, x: soma(bar.x, rel.x, fL), v: soma(bar.v, rel.v, fL), R: 1.161e-5, cor: '#cfd3d6' }
      ];
    }
  },

  /* --- 3. Binária + planeta circumbinário ---
     Kepler-16 (Doyle et al. 2011, Science 333, 1602): 0,6897 + 0,20255 M☉,
     a = 0,22431 UA, e = 0,15944; planeta 0,333 M♃ a 0,7048 UA.
     A velocidade circular do planeta inclui o quadrupolo médio da binária
     (fator 1 + ¾·mA·mB/M²·(a/r)²·(1 + 3/2·e²)): sem ele, P sai curto; com ele, P ≈ 229 d. */
  {
    id: 'binaria', nome: 'Estrelas binárias', dt: 0.025, eps: 1e-5, rastroDt: 0.25, taxa: 1, mult: 10,
    raio: 1.1, inclinacao: 50,
    corpos: () => {
      const mA = 0.6897, mB = 0.20255, M = mA + mB;
      const rel = elementosParaEstado({ a: 0.22431, e: 0.15944, i: 0, Omega: 0, varpi: 263.464, L: 0 }, G_GAUSS * M);
      const mp = 0.333 * M_JUPITER, ap = 0.7048, vp = Math.sqrt(G_GAUSS * (M + mp) / ap * (1 + 0.75 * mA * mB / M ** 2 * (0.22431 / ap) ** 2 * (1 + 1.5 * 0.15944 ** 2)));
      return [
        { nome: 'Kepler-16A', m: mA, x: rel.x.map(c => -c * mB / M), v: rel.v.map(c => -c * mB / M), R: 0.649 * R_SOL, cor: '#ffdcb4', tipo: 'estrela' },
        { nome: 'Kepler-16B', m: mB, x: rel.x.map(c => c * mA / M), v: rel.v.map(c => c * mA / M), R: 0.226 * R_SOL, cor: '#ffb994', tipo: 'estrela' },
        { nome: 'Kepler-16b', m: mp, x: [-ap, 0, 0], v: [0, -vp, 0], R: 3.6e-4, cor: '#c7b8a0' }
      ];
    }
  },

  /* --- 4. Figura-8 ---
     Chenciner & Montgomery (2000), condições de Simó: G = m = 1, T ≈ 6,32591398.
     Unidades próprias (adimensionais). */
  {
    id: 'figura8', nome: 'Figura-8', G: 1, eps: 0, dt: 0.002, rastroDt: 0.01, taxa: 0.5, mult: 1,
    raio: 1.25, inclinacao: 28, adimensional: true, fusao: false,
    corpos: () => {
      const x1 = [0.97000436, -0.24308753, 0], v3 = [-0.93240737, -0.86473146, 0];
      const vh = v3.map(c => -c / 2);
      return [
        { nome: 'A', m: 1, x: x1, v: vh, cor: '#e8dcc6', tipo: 'estrela' },
        { nome: 'B', m: 1, x: x1.map(c => -c), v: vh, cor: '#a9c6d4', tipo: 'estrela' },
        { nome: 'C', m: 1, x: [0, 0, 0], v: v3, cor: '#d8b8a8', tipo: 'estrela' }
      ];
    }
  },

  /* --- 5. Troianos de Júpiter ---
     Sol–Júpiter em órbita circular (a = 5,2026 UA); asteroides perto de L4 e L5
     (girinos) e alguns perto de L3 (ferradura). Girinos começam corrotando
     (velocidade ω×r); as ferraduras, com a velocidade kepleriana da própria
     distância (fator (1+d)^−3/2), para não nascerem com energia de escape
     relativa a L3. Melhor visto no referencial girante. */
  {
    id: 'troianos', nome: 'Troianos', dt: 2, eps: 1e-4, rastroDt: 20, taxa: 40, mult: 10,
    raio: 7.5, inclinacao: 40, girante: 'Júpiter',
    corpos: () => {
      const a = 5.2026, mJ = M_JUPITER, M = 1 + mJ, w = Math.sqrt(G_GAUSS * M / a ** 3);
      const pos = (r, f) => [r * Math.cos(f), r * Math.sin(f), 0];
      const giro = p => [-w * p[1], w * p[0], 0];               // v = ω ẑ × r
      const S = pos(-a * mJ / M, 0), J = pos(a / M, 0);
      const lista = [
        { ...SOL, x: S, v: giro(S) },
        { nome: 'Júpiter', m: mJ, x: J, v: giro(J), R: 4.779e-4, cor: '#d9c4a2' }
      ];
      const rnd = aleatorio(7);
      const asteroide = (r, f, k = 1) => { const p = pos(r, f); lista.push({ nome: '', m: 1e-12, x: p, v: giro(p).map(c => c * k), R: 0, cor: '#9eabb4', tipo: 'asteroide' }); };
      const rL = Math.hypot(a / 2 - a * mJ / M, a * Math.sqrt(3) / 2);           // |L4| a partir do CM
      for (let k = 0; k < 14; k++) asteroide(rL * (1 + (rnd() - 0.5) * 0.02), Math.PI / 3 + (rnd() - 0.5) * 0.45);
      for (let k = 0; k < 10; k++) asteroide(rL * (1 + (rnd() - 0.5) * 0.02), -Math.PI / 3 + (rnd() - 0.5) * 0.45);
      for (const d of [-0.012, -0.006, 0.006, 0.012]) asteroide(a * (1 + d), Math.PI, (1 + d) ** -1.5);  // ferradura
      return lista;
    }
  },

  /* --- 6. TRAPPIST-1 ---
     Agol et al. (2021), Planet. Sci. J. 2, 1: M★ = 0,0898 M☉, R★ = 0,1192 R☉;
     períodos [d], massas [M⊕] e raios [R⊕] abaixo. a vem da 3ª lei de Kepler; órbitas
     circulares e coplanares (aproximação), fases fixas. */
  {
    id: 'trappist', nome: 'TRAPPIST-1', dt: 0.004, eps: 1e-7, rastroDt: 0.02, taxa: 0.2, mult: 2,
    raio: 0.068, inclinacao: 55,
    corpos: () => {
      const mS = 0.0898;
      const dados = [['b', 1.510826, 1.374, 1.116], ['c', 2.421937, 1.308, 1.097], ['d', 4.049219, 0.388, 0.788], ['e', 6.101013, 0.692, 0.920],
                     ['f', 9.207540, 1.039, 1.045], ['g', 12.352446, 1.321, 1.129], ['h', 18.772866, 0.326, 0.755]];
      const cores = ['#d6b9a6', '#cbb59d', '#bfc6c0', '#a8bccb', '#9fb4c8', '#b2b8c9', '#c3c0b8'];
      const lista = [{ nome: 'TRAPPIST-1', m: mS, x: [0, 0, 0], v: [0, 0, 0], R: 0.1192 * R_SOL, cor: '#ffb48e', tipo: 'estrela' }];
      dados.forEach(([letra, P, mT, rT], k) => {
        const m = mT * M_TERRA, mu = G_GAUSS * (mS + m);
        const a = Math.cbrt(mu * (P / (2 * Math.PI)) ** 2);
        const s = elementosParaEstado({ a, e: 0, i: 0, Omega: 0, varpi: 0, L: k * 137.5 }, mu);
        lista.push({ nome: letra, m, x: s.x, v: s.v, R: 4.264e-5 * rT, cor: cores[k] });
      });
      return lista;
    }
  },

  /* --- 7. Lançar corpo: uma estrela e o espaço livre --- */
  {
    id: 'livre', nome: 'Lançar corpo', dt: 0.05, eps: 1e-4, rastroDt: 0.5, taxa: 2, mult: 5,
    raio: 3.2, inclinacao: 50, lancar: true,
    corpos: () => [{ ...SOL, nome: 'Estrela' }]
  }
];

/* Tópico: massas do estilingue (M☉) e raios de colisão (UA) */
export const MASSAS = [
  { id: 'asteroide', nome: 'Asteroide', m: 1e-10, R: 3e-6, cor: '#9eabb4', tipo: 'asteroide' },
  { id: 'terra', nome: 'Terra', m: M_TERRA, R: 4.264e-5, cor: '#8fb8d2', tipo: 'planeta' },
  { id: 'jupiter', nome: 'Júpiter', m: M_JUPITER, R: 4.779e-4, cor: '#d9c4a2', tipo: 'planeta' },
  { id: 'estrela', nome: 'Estrela', m: 1, R: R_SOL, cor: '#fff2dc', tipo: 'estrela' },
  // shortcut: raio de captura bem maior que o de Schwarzschild (2×10⁻⁷ UA), para a fusão ser visível com dt finito
  { id: 'buraco', nome: 'Buraco negro', m: 10, R: 2e-3, cor: '#0b131b', tipo: 'buraco' }
];


// ================================================================
// CAPÍTULO 03: MONTAGEM
// ================================================================

/* Tópico: cria o Sistema do preset já no referencial do centro de massa.
   "dias" desloca a época (só tem efeito nos presets com elementos reais: Solar e Terra–Lua). */
export function criarSistema(p, opcoes = {}, dias = 0) {
  const s = new Sistema({ G: p.G ?? G_GAUSS, eps: p.eps, dt: p.dt, fusao: p.fusao ?? true, ...opcoes });
  for (const c of p.corpos(dias)) s.adicionar(c);
  s.centralizar();
  return s;
}

