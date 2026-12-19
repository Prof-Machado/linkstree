'use strict';

/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO                                   */
/* stats.js — Notação de dados, distribuições exatas e teste χ² */
/* ============================================================ */


/* ============================================================ */
/* CAPÍTULO 01: NOTAÇÃO                                          */
/* ============================================================ */
/*
 * Gramática:  termo (± termo)*
 *   termo = [n]d<lados>[khK | klK | adv | dis]  ou  inteiro
 *   lados ∈ {4, 6, 8, 10, 12, 20, 100} (d% = d100)
 *   khK = mantém os K maiores · klK = os K menores
 *   d20adv = 2d20kh1 · d20dis = 2d20kl1
 * Limite: 10 corpos na mesa (o d100 ocupa dois d10).
 */

export const SIDES = [4, 6, 8, 10, 12, 20, 100];
export const MAX_BODIES = 10;

export function parse(text) {
  const s = String(text).toLowerCase().replace(/\s+/g, '').replace(/d%/g, 'd100');
  if (!s) throw new Error('Digite uma notação');
  const re = /([+-])?(?:(\d*)d(\d+)(kh\d+|kl\d+|adv|dis)?|(\d+))/y;
  const groups = [];
  let mod = 0, i = 0;
  while (i < s.length) {
    re.lastIndex = i;
    const m = re.exec(s);
    if (!m || m[0] === '' || (i > 0 && !m[1])) throw new Error('Notação inválida');
    i = re.lastIndex;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[5] != null) { mod += sign * +m[5]; continue; }
    let n = m[2] === '' ? 1 : +m[2];
    const sides = +m[3];
    if (!SIDES.includes(sides)) throw new Error(`Não existe d${sides}`);
    if (n < 1) throw new Error('Mínimo 1 dado');
    let keep = null;
    if (m[4] === 'adv' || m[4] === 'dis') {
      if (n !== 1) throw new Error('adv/dis: um dado só');
      n = 2; keep = { hi: m[4] === 'adv', k: 1, tag: m[4] };
    } else if (m[4]) {
      keep = { hi: m[4][1] === 'h', k: +m[4].slice(2) };
      if (keep.k < 1 || keep.k > n) throw new Error(`k entre 1 e ${n}`);
    }
    groups.push({ sign, n, sides, keep });
  }
  if (!groups.length) throw new Error('Falta um dado');
  if (bodies(groups) > MAX_BODIES) throw new Error(`Máx. ${MAX_BODIES} dados`);
  return { groups, mod };
}

export const bodies = groups => groups.reduce((t, g) => t + g.n * (g.sides === 100 ? 2 : 1), 0);

export function format({ groups, mod }) {
  let out = groups.map((g, i) => {
    const sg = g.sign < 0 ? '-' : i ? '+' : '';
    if (g.keep && g.keep.tag) return `${sg}d${g.sides}${g.keep.tag}`;
    const kp = g.keep && g.keep.k < g.n ? `k${g.keep.hi ? 'h' : 'l'}${g.keep.k}` : '';
    return `${sg}${g.n > 1 ? g.n : ''}d${g.sides}${kp}`;
  }).join('');
  if (mod) out += (mod > 0 ? '+' : '') + mod;
  return out;
}


/* ============================================================ */
/* CAPÍTULO 02: DISTRIBUIÇÕES EXATAS                             */
/* ============================================================ */
/*
 * Uma distribuição é { min, p } com p[i] = P(total = min + i).
 * Soma de dados = convolução das faces. Para "manter os K maiores"
 * percorremos os valores do melhor ao pior decidindo quantos dados
 * (c) caem em cada valor; o peso é C(restantes, c)·(1/s)^c, cujo
 * produto é o multinomial: contagem exata sem enumerar s^n casos.
 */

const uniform = s => ({ min: 1, p: new Array(s).fill(1 / s) });

export function convolve(a, b) {
  const p = new Array(a.p.length + b.p.length - 1).fill(0);
  for (let i = 0; i < a.p.length; i++) {
    if (!a.p[i]) continue;
    for (let j = 0; j < b.p.length; j++) p[i + j] += a.p[i] * b.p[j];
  }
  return { min: a.min + b.min, p };
}

const binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };

function keepPMF(n, s, k, hi) {
  // dp[j][soma]: j dados já decididos, soma dos mantidos
  let dp = Array.from({ length: n + 1 }, () => new Map());
  dp[0].set(0, 1);
  for (let step = 0; step < s; step++) {
    const v = hi ? s - step : step + 1;
    const nd = Array.from({ length: n + 1 }, () => new Map());
    for (let j = 0; j <= n; j++) {
      for (const [sum, w] of dp[j]) {
        for (let c = 0; c <= n - j; c++) {
          const kept = Math.min(c, Math.max(0, k - j));
          const key = sum + kept * v;
          const add = w * binom(n - j, c) * Math.pow(1 / s, c);
          nd[j + c].set(key, (nd[j + c].get(key) || 0) + add);
        }
      }
    }
    dp = nd;
  }
  const end = dp[n], min = Math.min(...end.keys()), max = Math.max(...end.keys());
  const p = new Array(max - min + 1).fill(0);
  for (const [sum, w] of end) p[sum - min] = w;
  return { min, p };
}

export function groupPMF(g) {
  if (g.keep && g.keep.k < g.n) return keepPMF(g.n, g.sides, g.keep.k, g.keep.hi);
  let d = { min: 0, p: [1] };
  for (let i = 0; i < g.n; i++) d = convolve(d, uniform(g.sides));
  return d;
}

export function pmf(spec) {
  let d = { min: spec.mod, p: [1] };
  for (const g of spec.groups) {
    let gd = groupPMF(g);
    if (g.sign < 0) gd = { min: -(gd.min + gd.p.length - 1), p: gd.p.slice().reverse() };
    d = convolve(d, gd);
  }
  return d;
}

export const mean = d => d.p.reduce((m, p, i) => m + p * (d.min + i), 0);

// Mediana teórica: menor valor em que a acumulada passa de 50%
export function median(d) {
  let c = 0;
  for (let i = 0; i < d.p.length; i++) { c += d.p[i]; if (c >= 0.5) return d.min + i; }
  return d.min + d.p.length - 1;
}

// P(total ≥ x): a pergunta clássica de mesa (d20+mod vs. CD, SRD 5e, regra de domínio aberto)
export function survival(d, x) {
  let s = 0;
  for (let i = Math.max(0, x - d.min); i < d.p.length; i++) s += d.p[i];
  return s;
}


/* ============================================================ */
/* CAPÍTULO 03: QUI-QUADRADO DE ADERÊNCIA                        */
/* ============================================================ */
/*
 * χ² = Σ (O − E)² / E, com classes agrupadas pelas pontas até que
 * cada uma tenha E ≥ 5 (regra de Cochran). gl = classes − 1.
 * p = Q(gl/2, χ²/2): função gama incompleta regularizada superior,
 * por série (x < a + 1) ou fração contínua de Lentz (x ≥ a + 1).
 */

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

export function lnGamma(z) {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
  z -= 1;
  let x = LANCZOS[0];
  for (let i = 1; i < 9; i++) x += LANCZOS[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

// P(a, x) regularizada inferior
export function gammaP(a, x) {
  if (x <= 0) return 0;
  const lg = a * Math.log(x) - x - lnGamma(a);
  if (x < a + 1) {
    let sum = 1 / a, term = sum;
    for (let n = 1; n < 500; n++) { term *= x / (a + n); sum += term; if (Math.abs(term) < Math.abs(sum) * 1e-15) break; }
    return sum * Math.exp(lg);
  }
  return 1 - gammaQcf(a, x, lg);
}

function gammaQcf(a, x, lg) {
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c; h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.exp(lg) * h;
}

export const chi2cdf = (x, k) => gammaP(k / 2, x / 2);
export const chi2p = (x, k) => (x / 2 < k / 2 + 1 ? 1 - gammaP(k / 2, x / 2) : gammaQcf(k / 2, x / 2, (k / 2) * Math.log(x / 2) - x / 2 - lnGamma(k / 2)));

// counts[i] observado para o total min + i (mesma grade da distribuição)
export function chiSquare(dist, counts) {
  const N = counts.reduce((a, b) => a + b, 0);
  if (!N) return null;
  const bins = [];
  let o = 0, e = 0;
  for (let i = 0; i < dist.p.length; i++) {
    o += counts[i] || 0; e += dist.p[i] * N;
    if (e >= 5) { bins.push([o, e]); o = 0; e = 0; }
  }
  if (bins.length) { bins[bins.length - 1][0] += o; bins[bins.length - 1][1] += e; }
  if (bins.length < 2) return { N, stat: NaN, df: 0, p: NaN };
  const stat = bins.reduce((s, [O, E]) => s + (O - E) ** 2 / E, 0);
  const df = bins.length - 1;
  return { N, stat, df, p: chi2p(stat, df) };
}


/* ============================================================ */
/* CAPÍTULO 03B: CORRIDAS (WALD–WOLFOWITZ)                       */
/* ============================================================ */
/*
 * Wald, A.; Wolfowitz, J. (1940). "On a Test Whether Two Samples
 * are from the Same Population". Annals of Mathematical Statistics.
 * Classifica cada total como acima/abaixo da mediana TEÓRICA (não a
 * amostral) e conta as corridas R (trechos seguidos do mesmo lado).
 * Sob H₀ de independência: E[R] = 2n₁n₂/N + 1,
 * Var[R] = 2n₁n₂(2n₁n₂ − N) / (N²(N − 1)); com n₁, n₂ grandes a
 * aproximação normal z = (R − E[R]) / √Var[R] vale (teste bicaudal).
 * Simplificação assumida: só esta sequência binária, não a bateria
 * completa de testes de independência — documentado no README.
 */

// Φ(z): normal padrão por Abramowitz & Stegun 26.2.17 (erro máx. ≈ 1,5e-7)
function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const phi = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) * poly;
  return z >= 0 ? 1 - phi : phi;
}

// Descarta empates na mediana; exige ≥ 2 valores de cada lado
export function runsTest(values, med) {
  const signs = values.filter(v => v !== med).map(v => v > med);
  const n1 = signs.filter(Boolean).length, n2 = signs.length - n1;
  if (n1 < 2 || n2 < 2) return null;
  let runs = 1;
  for (let i = 1; i < signs.length; i++) if (signs[i] !== signs[i - 1]) runs++;
  const N = n1 + n2, two = 2 * n1 * n2;
  const mu = two / N + 1;
  const variance = two * (two - N) / (N * N * (N - 1));
  const z = (runs - mu) / Math.sqrt(variance);
  return { n1, n2, runs, mu, z, p: 2 * (1 - normCdf(Math.abs(z))) };
}


/* ============================================================ */
/* CAPÍTULO 04: SORTEIO (crypto) E AVALIAÇÃO                     */
/* ============================================================ */

const buf = new Uint32Array(2048);
let bi = buf.length;
const next32 = () => { if (bi >= buf.length) { crypto.getRandomValues(buf); bi = 0; } return buf[bi++]; };

export const rand = () => next32() / 4294967296;

// 1..s sem viés de módulo (rejeição)
export function randInt(s) {
  const lim = Math.floor(4294967296 / s) * s;
  let x;
  do x = next32(); while (x >= lim);
  return (x % s) + 1;
}

// Aplica kh/kl: devolve os índices mantidos
export function keptMask(g, values) {
  const k = g.keep ? g.keep.k : values.length;
  const order = values.map((v, i) => i).sort((a, b) => (g.keep && !g.keep.hi ? values[a] - values[b] : values[b] - values[a]));
  const mask = values.map(() => false);
  order.slice(0, k).forEach(i => { mask[i] = true; });
  return mask;
}

export function total(spec, valuesByGroup) {
  return spec.groups.reduce((t, g, gi) => {
    const vals = valuesByGroup[gi], mask = keptMask(g, vals);
    return t + g.sign * vals.reduce((s, v, i) => s + (mask[i] ? v : 0), 0);
  }, spec.mod);
}

// N rolagens por RNG puro (sem física), contadas na grade da distribuição;
// se "seq" for passado, também guarda a ordem (para o teste de corridas)
export function simulate(spec, dist, N, counts = new Array(dist.p.length).fill(0), seq) {
  for (let r = 0; r < N; r++) {
    const vals = spec.groups.map(g => Array.from({ length: g.n }, () => randInt(g.sides)));
    const t = total(spec, vals);
    counts[t - dist.min]++;
    if (seq) seq.push(t);
  }
  return counts;
}

// Conta um total na grade da distribuição; fora da grade, ignora
export function tally(counts, dist, t) {
  const i = t - dist.min;
  if (i < 0 || i >= counts.length) return false;
  counts[i]++;
  return true;
}

