'use strict';

/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO                                   */
/* app.js — D20: mesa, painel, gráfico e laço principal         */
/* ============================================================ */

import { DICE, qmul, qaxis, qnorm, add, sub, mul, len } from './geometry.js';
import { World, Body, SURFACES } from './physics.js';
import { Renderer } from './render.js';
import * as S from './stats.js';


/* ============================================================ */
/* CAPÍTULO 01: ESTADO E ELEMENTOS                               */
/* ============================================================ */

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const TYPES = [4, 6, 8, 10, 12, 20, 100];
const HOLD_Y = 6;                      // altura da "mão" ao arrastar (cm)
const EMPTY = { groups: [], mod: 0 };

const stage = $('stage'), canvas = $('cv');
const world = new World(S.rand);
const view = new Renderer(canvas);

const state = {
  spec: EMPTY, key: '', dist: { min: 0, p: [1] }, countsPhys: [0], countsRng: [0], seqPhys: [], seqRng: [], src: null,
  faceCounts: { phys: {}, rng: {} }, view: 'sum', chiTrail: [],
  history: [], rolls: 0, rolling: false,
  vectors: false, force: 1, surface: 'madeira',
  floats: [], drag: null, hand: null, handV: [0, 0, 0],
  last: 0, raf: 0, fps: 0, statusAt: 0, drawnAt: 0, dirty: true,
};

// Milhar com espaço fino (10 000), como no botão; em pt-BR o ponto só aparece como milhar
const nf = (x, d = 0) => x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\./g, '\u202F');
const plural = (n, one, many) => `${nf(n)} ${n === 1 ? one : many}`;


/* ============================================================ */
/* CAPÍTULO 02: NOTAÇÃO ↔ DADOS NA MESA                          */
/* ============================================================ */

// Lista de corpos pedidos pela notação: [tipo, grupo, índice no grupo]
function wanted(spec) {
  const out = [];
  spec.groups.forEach((g, gi) => {
    for (let i = 0; i < g.n; i++) {
      if (g.sides === 100) out.push(['d10t', gi, i], ['d10u', gi, i]);
      else out.push(['d' + g.sides, gi, i]);
    }
  });
  return out;
}

// Reaproveita os corpos que já estão na mesa; os novos caem de cima
function sync() {
  const pool = world.bodies.slice(), next = [];
  for (const [kind, gi, di] of wanted(state.spec)) {
    const k = pool.findIndex(b => b.die.kind === kind);
    let b;
    if (k >= 0) b = pool.splice(k, 1)[0];
    else {
      b = new Body(DICE[kind]);
      world.bodies.push(b);                      // entra já, para o lugar livre enxergá-lo
      if (reduced.matches) restAt(b, randomFace(b)); else world.drop(b);
    }
    Object.assign(b, { gi, di, dim: false, glow: 0 });
    next.push(b);
  }
  world.bodies = next;
}

function setSpec(spec) {
  const key = S.format(spec);
  state.spec = spec;
  $('notation').value = key;
  showError('');
  if (key !== state.key) {                       // notação nova: zera a contagem
    state.key = key;
    state.dist = spec.groups.length ? S.pmf(spec) : { min: 0, p: [1] };
    // Física e RNG em contagens separadas: misturá-las diluiria o teste da física
    state.countsPhys = new Array(state.dist.p.length).fill(0);
    state.countsRng = new Array(state.dist.p.length).fill(0);
    state.seqPhys = [];           // ordem das rolagens (teste de corridas)
    state.seqRng = [];
    state.src = null;
    state.faceCounts = { phys: {}, rng: {} };   // contagem por face, separada de counts* (que já são kh/kl)
    state.chiTrail = [];
  }
  sync();
  state.dirty = true;
  updatePanel();
}

const clone = spec => ({ mod: spec.mod, groups: spec.groups.map(g => ({ ...g, keep: g.keep && { ...g.keep } })) });

function addDie(sides) {
  const spec = clone(state.spec);
  const g = spec.groups.find(g => g.sides === sides && !g.keep && g.sign > 0);
  if (g) g.n++; else spec.groups.push({ sign: 1, n: 1, sides, keep: null });
  if (S.bodies(spec.groups) > S.MAX_BODIES) { showError(`Máx. ${S.MAX_BODIES} dados`); return; }
  setSpec(spec);
}

function removeLast() {
  const spec = clone(state.spec), g = spec.groups[spec.groups.length - 1];
  if (!g) return;
  g.n--; g.keep = null;
  if (!g.n) spec.groups.pop();
  if (!spec.groups.length) spec.mod = 0;
  setSpec(spec);
}

function showError(msg) {
  $('nerr').textContent = msg;
  $('notation').setAttribute('aria-invalid', msg ? 'true' : 'false');
}


/* ============================================================ */
/* CAPÍTULO 03: ROLAR, LER E MOSTRAR                             */
/* ============================================================ */

const randomFace = b => b.die.ups[S.randInt(b.die.ups.length) - 1].value;

// Qual tipo mostrar na visão "Face": o primeiro grupo com mais de 1 dado
// (dilui-se no kh/kl, que também exige n > 1) — d100 fica de fora (não é uma face só)
const faceKind = () => (state.spec.groups.find(g => g.sides !== 100 && g.n > 1) || {}).sides || null;

// Face bruta de cada dado (antes do kh/kl), por tipo — detecta viés que o total esconde
function recordFaces(spec, vals, target) {
  spec.groups.forEach((g, gi) => {
    if (g.sides === 100) return;
    target[g.sides] ||= new Array(g.sides).fill(0);
    (vals[gi] || []).forEach(v => target[g.sides][v - 1]++);
  });
}

// Autoteste: 2d6 com faces 3 e 5 conta uma vez cada, d100 (sides 100) fica de fora
console.assert((() => {
  const t = {};
  recordFaces({ groups: [{ sides: 6, n: 2 }, { sides: 100, n: 1 }] }, [[3, 5], [42]], t);
  return t[6][2] === 1 && t[6][4] === 1 && !t[100];
})(), 'recordFaces: contagem por face falhou');

// Distribuição + contagem do que está na tela: soma (grade de state.dist) ou face (uniforme 1..s)
function viewDist(src) {
  const fk = state.view === 'face' && faceKind();
  if (fk) return { dist: { min: 1, p: new Array(fk).fill(1 / fk) }, counts: state.faceCounts[src][fk] || new Array(fk).fill(0) };
  return { dist: state.dist, counts: src === 'phys' ? state.countsPhys : state.countsRng };
}

// Um ponto na trilha de convergência do χ² (p-valor) a cada rolagem contada
function trailPoint(src) {
  const { dist, counts } = viewDist(src), N = counts.reduce((a, b) => a + b, 0);
  if (!N) return;
  const chi = S.chiSquare(dist, counts);
  if (!chi || chi.df < 1 || Number.isNaN(chi.p)) return;
  state.chiTrail.push({ N, p: chi.p });
  if (state.chiTrail.length > 200) state.chiTrail = state.chiTrail.filter((_, i) => i % 2 === 0);
}

// Lugar livre na bandeja (sorteio com rejeição) e repouso imediato
function restAt(b, value) {
  const m = 2.2;
  let x = 0, z = 0;
  for (let t = 0; t < 40; t++) {
    x = (S.rand() - 0.5) * (world.W - 2 * m); z = (S.rand() - 0.5) * (world.D - 2 * m);
    if (world.bodies.every(o => o === b || !o.asleep || Math.hypot(o.p[0] - x, o.p[2] - z) > 3.4)) break;
  }
  b.p = [1e3, 0, 1e3];                          // sai do caminho enquanto procura
  world.placeAtRest(b, value, x, z);
}

// Pulso curto num botão (reinicia a animação se clicado de novo)
function pulse(btn) { btn.classList.remove('d20-pulse'); void btn.offsetWidth; btn.classList.add('d20-pulse'); }

function roll() {
  if (state.rolling) pulse($('btn-roll'));      // já rolando: arremessa de novo, com aviso visual
  if (!state.spec.groups.length) setSpec(S.parse('d20'));
  $('stotal').classList.remove('is-on');
  for (const b of world.bodies) { b.dim = false; b.glow = 0; b.trail = []; }
  state.floats = [];
  if (reduced.matches) {
    for (const b of world.bodies) b.p = [1e3, 0, 1e3];
    for (const b of world.bodies) restAt(b, randomFace(b));
    finishRoll(true);                            // sorteio, não física: vai para a Simulação
  } else {
    world.throwAll(state.force);
    state.rolling = true;
  }
  state.dirty = true;
}

function readValues() {
  const vals = state.spec.groups.map(() => []);
  for (const b of world.bodies) vals[b.gi][b.di] = (vals[b.gi][b.di] || 0) + b.reading().value;
  state.spec.groups.forEach((g, gi) => { if (g.sides === 100) vals[gi] = vals[gi].map(v => v || 100); });  // 00 + 0 = 100
  return vals;
}

function finishRoll(rng = false) {
  state.rolling = false;
  const spec = state.spec, vals = readValues();
  const masks = spec.groups.map((g, gi) => S.keptMask(g, vals[gi]));
  const total = S.total(spec, vals);
  const now = performance.now();

  // Brilho e número flutuante por dado (no d100, um só, sobre o par); o total vai para o palco
  const seen = new Set();
  for (const b of world.bodies) {
    b.dim = !masks[b.gi][b.di];
    b.glowT0 = now;
    const id = b.gi + ':' + b.di;
    if (seen.has(id)) continue;
    seen.add(id);
    state.floats.push({ p: add(b.p, [0, b.die.size, 0]), text: String(vals[b.gi][b.di]), t0: now, dim: b.dim });
  }

  state.history.unshift({ total, key: state.key });
  state.history.length = Math.min(state.history.length, 12);
  state.rolls++;
  const src = rng ? 'rng' : 'phys';
  if (S.tally(rng ? state.countsRng : state.countsPhys, state.dist, total)) {
    (rng ? state.seqRng : state.seqPhys).push(total);
    recordFaces(spec, vals, state.faceCounts[src]);
    trailPoint(src);
  }
  state.lastRoll = { vals, masks, total };
  $('stotal').textContent = nf(total);
  $('stotal').classList.add('is-on');
  if (!state.vectors) for (const b of world.bodies) b.trail = [];
  updatePanel();
  canvas.setAttribute('aria-label', `Bandeja de dados. Resultado ${total}`);
}

function simulate() {
  if (!state.spec.groups.length) setSpec(S.parse('d20'));
  const spec = state.spec, dist = state.dist;
  for (let r = 0; r < 10000; r++) {
    const vals = spec.groups.map(g => Array.from({ length: g.n }, () => S.randInt(g.sides))), t = S.total(spec, vals);
    if (S.tally(state.countsRng, dist, t)) {
      state.seqRng.push(t);
      recordFaces(spec, vals, state.faceCounts.rng);
      trailPoint('rng');
    }
  }
  state.src = 'rng';                             // mostra o que acabou de simular
  updatePanel();
  const btn = $('btn-sim10k');
  btn.classList.add('is-on');
  setTimeout(() => btn.classList.remove('is-on'), 260);
}

function clearAll() {
  world.bodies = [];
  $('stotal').classList.remove('is-on');
  state.history = []; state.floats = []; state.rolling = false; state.lastRoll = null; state.rolls = 0;
  state.key = '';
  setSpec(EMPTY);
  canvas.setAttribute('aria-label', 'Bandeja de dados vazia');
}


/* ============================================================ */
/* CAPÍTULO 04: PAINEL                                           */
/* ============================================================ */

function updatePanel() {
  // Contador por tipo nos chips
  for (const s of TYPES) {
    const n = state.spec.groups.filter(g => g.sides === s).reduce((t, g) => t + g.n, 0);
    const chip = document.querySelector(`[data-sides="${s}"]`);
    chip.classList.toggle('is-on', n > 0);
    chip.querySelector('.d20-count').textContent = n ? n : '';
    chip.setAttribute('aria-label', `d${s}${n ? `, ${n} na mesa` : ''}`);
  }

  // Resultado
  const r = state.lastRoll;
  $('total').textContent = r ? nf(r.total) : '—';
  $('total-label').textContent = state.key || 'Mesa vazia';
  const det = $('detail');
  det.innerHTML = '';
  if (r) {
    state.spec.groups.forEach((g, gi) => (r.vals[gi] || []).forEach((v, i) => {
      const el = document.createElement('span');
      el.className = 'd20-die' + (r.masks[gi][i] ? '' : ' is-off');
      el.innerHTML = `<small>${g.sign < 0 ? '−' : ''}d${g.sides}</small>${v}`;
      det.append(el);
    }));
    if (state.spec.mod) {
      const el = document.createElement('span');
      el.className = 'd20-die is-mod';
      el.textContent = (state.spec.mod > 0 ? '+' : '−') + Math.abs(state.spec.mod);
      det.append(el);
    }
  }
  $('hist').innerHTML = state.history.map((h, i) =>
    `<li class="lab-chip d20-hchip${i ? '' : ' is-on'}" title="${h.key}">${nf(h.total)}</li>`).join('');
  $('hist').hidden = !state.history.length;

  // Distribuição e χ² da contagem escolhida (Mesa ou Simulação; Soma ou Face)
  const src = shownSrc();
  document.querySelectorAll('[data-src]').forEach(b => {
    const on = b.dataset.src === src;
    b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on));
  });
  const fk = faceKind();
  $('viewseg').hidden = !fk;
  if (!fk && state.view === 'face') state.view = 'sum';
  document.querySelectorAll('[data-view]').forEach(b => {
    const on = b.dataset.view === state.view;
    b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on));
  });
  const { dist: d, counts } = viewDist(src), N = counts.reduce((a, b) => a + b, 0);
  const chi = N ? S.chiSquare(d, counts) : null;
  const ok = chi && chi.df > 0 && N >= 30;
  $('chi').textContent = ok ? nf(chi.stat, 2) : '—';
  $('df').textContent = ok ? nf(chi.df) : '—';
  $('pval').textContent = ok ? (chi.p < 0.001 ? '< 0,001' : nf(chi.p, 3)) : '—';
  const mObs = N ? counts.reduce((s, c, i) => s + c * (d.min + i), 0) / N : NaN;
  $('mean').textContent = state.key ? `${N ? nf(mObs, 2) : '—'} / ${nf(S.mean(d), 2)}` : '—';
  const pill = $('verdict');
  pill.className = 'ds-pill ' + (!N ? '' : !ok ? 'is-wait' : chi.p < 0.01 ? 'is-error' : 'is-ok');
  pill.textContent = !N ? 'Sem dados' : !ok ? 'Poucos dados' : chi.p < 0.01 ? 'Suspeito' : 'Compatível';
  pill.title = !ok ? '' : chi.p < 0.01 ? 'Rejeita H₀ a 1%' : 'Não rejeita H₀ a 1%';
  $('nobs').textContent = `n = ${nf(N)}`;
  $('s-chi').textContent = ok ? `χ² ${nf(chi.stat, 2)} · p ${chi.p < 0.001 ? '< 0,001' : nf(chi.p, 3)}` : 'χ² —';

  // Corridas (Wald–Wolfowitz): 2º invariante de aleatoriedade, sobre a
  // mesma sequência (Mesa ou Simulação), acima/abaixo da mediana teórica
  const seq = src === 'phys' ? state.seqPhys : state.seqRng;
  const rt = state.key && seq.length ? S.runsTest(seq, S.median(state.dist)) : null;
  $('runs').textContent = rt ? `${nf(rt.runs)} / ${nf(rt.mu, 1)}` : '—';
  $('runsp').textContent = rt ? (rt.p < 0.001 ? '< 0,001' : nf(rt.p, 3)) : '—';
  const rpill = $('runsverdict');
  rpill.className = 'ds-pill ' + (!rt ? '' : rt.p < 0.01 ? 'is-error' : 'is-ok');
  rpill.textContent = !rt ? 'Sem dados' : rt.p < 0.01 ? 'Suspeito' : 'Compatível';
  rpill.title = rt ? (rt.p < 0.01 ? 'Rejeita H₀ (independência) a 1%' : 'Não rejeita H₀ a 1%') : '';

  const dice = state.spec.groups.reduce((t, g) => t + g.n, 0);
  $('s-dice').textContent = plural(dice, 'dado', 'dados');
  $('s-rolls').textContent = plural(state.rolls, 'rolagem', 'rolagens');
  updateCD();
  drawChart();
  drawSpark();
}

// Chance vs. CD: P(total ≥ CD) lida direto na pmf — a pergunta de mesa clássica
function updateCD() {
  const cd = +$('cd').value;
  $('cd-v').textContent = nf(cd);
  $('cdchance').textContent = state.key ? nf(S.survival(state.dist, cd) * 100, 0) + '%' : '—';
}

// Padrão: Mesa se houver rolagens físicas, senão Simulação
const sum = a => a.reduce((x, y) => x + y, 0);
const shownSrc = () => state.src || (sum(state.countsPhys) ? 'phys' : 'rng');

// Barras: frequência observada · linha e pontos: distribuição exata · faixa: IC 95% normal-binomial
function drawChart() {
  const cv = $('chart'), dpr = devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const { dist: d, counts } = viewDist(shownSrc()), n = d.p.length, N = sum(counts);
  const T = 6, B = 18, H = h - T - B;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath(); ctx.moveTo(0, h - B + 0.5); ctx.lineTo(w, h - B + 0.5); ctx.stroke();
  if (!state.key) return;

  // Com poucas rolagens uma barra sozinha esmagaria a curva: teto em 3× o pico exato
  const pk = Math.max(...d.p);
  const ymax = Math.min(pk * 3, Math.max(pk, N ? Math.max(...counts) / N : 0)) * 1.1;
  const bw = w / n, gap = bw > 6 ? 1.5 : bw > 3 ? 0.5 : 0;
  const Y = p => h - B - (p / ymax) * H;

  // Faixa de confiança (±1,96σ, aproximação normal ao binomial) atrás de cada barra
  if (N) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    d.p.forEach((p, i) => {
      const sd = Math.sqrt(N * p * (1 - p)) / N;
      const y0 = Math.max(T, Y(p + 1.96 * sd)), y1 = Math.min(h - B, Y(Math.max(0, p - 1.96 * sd)));
      if (y1 > y0) ctx.fillRect(i * bw, y0, bw, y1 - y0);
    });
  }

  ctx.fillStyle = 'rgba(90, 168, 245, 0.55)';
  if (N) counts.forEach((c, i) => { if (c) { const y = Math.max(T, Y(c / N)); ctx.fillRect(i * bw + gap / 2, y, bw - gap, h - B - y); } });

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  d.p.forEach((p, i) => (i ? ctx.lineTo((i + 0.5) * bw, Y(p)) : ctx.moveTo((i + 0.5) * bw, Y(p))));
  if (n === 1) { ctx.moveTo(0, Y(1)); ctx.lineTo(w, Y(1)); }
  ctx.stroke();
  if (n <= 40) {
    ctx.fillStyle = '#fff';
    d.p.forEach((p, i) => { ctx.beginPath(); ctx.arc((i + 0.5) * bw, Y(p), 2, 0, Math.PI * 2); ctx.fill(); });
  }

  // Eixo: mínimo, média esperada (com tique) e máximo
  ctx.fillStyle = 'rgba(235, 240, 245, 0.42)';
  ctx.font = '500 10px ' + getComputedStyle(document.body).fontFamily;
  ctx.textBaseline = 'bottom';
  const mu = S.mean(d), xm = (mu - d.min + 0.5) * bw;
  ctx.textAlign = 'left'; ctx.fillText(d.min, 0, h);
  ctx.textAlign = 'right'; ctx.fillText(d.min + n - 1, w, h);
  if (n > 2) {
    ctx.textAlign = 'center'; ctx.fillText('μ ' + nf(mu, mu % 1 ? 1 : 0), xm, h);
    ctx.fillRect(xm - 0.5, h - B, 1, 4);
  }
}

// Sparkline: convergência do p-valor do χ² conforme n cresce (estilo Seeing Theory)
function drawSpark() {
  const cv = $('chispark'), dpr = devicePixelRatio || 1;
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const pts = state.chiTrail;
  if (pts.length < 2) {
    ctx.fillStyle = 'rgba(235, 240, 245, 0.32)';
    ctx.font = '500 10px ' + getComputedStyle(document.body).fontFamily;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('role de novo para ver a convergência', w / 2, h / 2);
    return;
  }
  const nMax = pts[pts.length - 1].N;
  const X = p => (p.N / nMax) * w, Y = p => h - Math.min(1, p.p) * h;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';                 // linha de corte p = 0,01
  ctx.beginPath(); ctx.moveTo(0, h - 0.01 * h); ctx.lineTo(w, h - 0.01 * h); ctx.stroke();
  ctx.strokeStyle = '#a9d3ff'; ctx.lineWidth = 1.5; ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
  ctx.stroke();
}


/* ============================================================ */
/* CAPÍTULO 05: ARREMESSO COM A MÃO (arrastar e soltar)          */
/* ============================================================ */

function handPoint(e) {
  const r = canvas.getBoundingClientRect();
  const p = view.unproject(e.clientX - r.left, e.clientY - r.top, HOLD_Y);
  const mx = world.W / 2 - 2.6, mz = world.D / 2 - 2.6;
  return [Math.max(-mx, Math.min(mx, p[0])), HOLD_Y, Math.max(-mz, Math.min(mz, p[2]))];
}

canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button > 0) return;
  canvas.setPointerCapture(e.pointerId);
  state.drag = { x: e.clientX, y: e.clientY, moved: false, samples: [] };
});

canvas.addEventListener('pointermove', e => {
  const dg = state.drag;
  if (!dg) return;
  if (!dg.moved && Math.hypot(e.clientX - dg.x, e.clientY - dg.y) > 8) {
    if (!state.spec.groups.length) setSpec(S.parse('d20'));
    dg.moved = true;
    state.rolling = false; state.floats = [];
    $('stotal').classList.remove('is-on');
    world.bodies.forEach((b, k) => {
      Object.assign(b, { held: true, asleep: false, dim: false, glow: 0, trail: [] });
      // Espiral dourada: os dados se juntam na mão sem se sobrepor
      const a = k * 2.39996, rr = 1.7 * Math.sqrt(k);
      b.hold = [rr * Math.cos(a), (k % 3) * 0.8, rr * Math.sin(a)];
    });
    hideHint();
  }
  if (!dg.moved) return;
  state.hand = handPoint(e);
  dg.samples.push({ p: state.hand, t: e.timeStamp });
  while (dg.samples.length > 2 && e.timeStamp - dg.samples[0].t > 90) dg.samples.shift();
});

function endDrag(e, cancel) {
  const dg = state.drag;
  state.drag = null;
  if (!dg) return;
  if (!dg.moved) { if (!cancel) { roll(); hideHint(); } return; }
  state.hand = null;
  if (reduced.matches) { roll(); return; }
  // Velocidade do gesto (cm/s) nos últimos ~90 ms, limitada
  const s = dg.samples, a = s[0], b = s[s.length - 1];
  const dt = Math.max(0.016, (b.t - a.t) / 1000);
  let v = mul(sub(b.p, a.p), 1 / dt);
  v[1] = -60;
  const sp = len(v), cap = 520 * state.force;
  if (sp > cap) v = mul(v, cap / sp);
  world.release(v);
  state.rolling = true;
}
canvas.addEventListener('pointerup', e => endDrag(e, false));
canvas.addEventListener('pointercancel', e => endDrag(e, true));

// Segura os dados junto da mão, girando devagar
function holdDice(dt) {
  if (!state.hand) return;
  world.bodies.forEach((b, k) => {
    b.p = add(state.hand, b.hold);
    b.q = qnorm(qmul(qaxis([Math.sin(k), 1, Math.cos(k)], 2.4 * dt), b.q));
  });
  state.dirty = true;
}


/* ============================================================ */
/* CAPÍTULO 06: LAÇO PRINCIPAL                                   */
/* ============================================================ */

function frame(t) {
  state.raf = requestAnimationFrame(frame);
  const dt = state.last ? Math.min(0.05, (t - state.last) / 1000) : 0;
  state.last = t;

  holdDice(dt);
  const moving = !world.settled;
  if (moving) world.step(dt);
  if (state.rolling && world.settled) finishRoll();

  // Rastro: com vetores, longo e projetado no chão; sem eles, curto, no ar,
  // e some ponto a ponto quando o dado para
  if (moving && !reduced.matches) for (const b of world.bodies) {
    if (b.held) continue;
    b.trail ||= [];
    if (b.asleep) { b.trail.shift(); continue; }
    b.trail.push(b.p.slice());
    if (b.trail.length > (state.vectors ? 50 : 14)) b.trail.shift();
  }

  // Brilho de aço: sobe em 0,4 s e assenta em 60 %
  let anim = false;
  for (const b of world.bodies) {
    if (!b.glowT0 || b.dim) continue;
    const a = (t - b.glowT0) / 1000;
    b.glow = reduced.matches ? 0.6 : a < 0.4 ? a / 0.4 : Math.max(0.6, 1 - (a - 0.4) * 0.5);
    if (a < 1.3) anim = true;
  }
  state.floats = state.floats.filter(f => t - f.t0 < 1900);

  // Parado: redesenha só 4×/s (economiza bateria sem deixar o quadro velho)
  if (moving || anim || state.floats.length || state.hand || state.dirty || t - state.drawnAt > 250) {
    state.drawnAt = t;
    view.draw({
      bodies: world.bodies, surface: state.surface, vectors: state.vectors,
      floats: state.floats, hand: state.hand, now: t, reduced: reduced.matches,
    });
    state.dirty = false;
    if (dt && (moving || anim)) state.fps = state.fps ? state.fps * 0.92 + 0.08 / dt : 1 / dt;
  }
  if (t - state.statusAt > 500) {
    state.statusAt = t;
    $('s-fps').textContent = moving || anim ? `${Math.round(state.fps)} fps` : 'parado';
  }
}

function start() { if (!state.raf) { state.last = 0; state.raf = requestAnimationFrame(frame); } }
function stop()  { cancelAnimationFrame(state.raf); state.raf = 0; }
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

// Bandeja proporcional ao palco: 200 a 420 cm² de chão, larga no desktop,
// funda no retrato; em tela estreita, 120 cm² para o dado ocupar ~30% da largura
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  const a = w / h, k = Math.sin(50 * Math.PI / 180);
  const narrow = w < 500;
  const area = narrow ? 120 : Math.max(200, Math.min(420, w * h / 1600));
  const D = Math.max(narrow ? 9 : 12, Math.min(26, Math.sqrt(area / (k * a))));
  const W = Math.max(narrow ? 8.5 : 11, Math.min(40, k * a * D));
  world.setTray(W, D);
  view.resize(w, h, devicePixelRatio || 1, W, D);
  state.dirty = true;
  drawChart();
  drawSpark();
}
new ResizeObserver(resize).observe(stage);


/* ============================================================ */
/* CAPÍTULO 07: CONTROLES                                        */
/* ============================================================ */

let hintGone = false;
function hideHint() { if (!hintGone) { hintGone = true; $('hint').classList.add('is-gone'); } }

document.querySelectorAll('[data-sides]').forEach(chip =>
  chip.addEventListener('click', () => addDie(+chip.dataset.sides)));

$('nform').addEventListener('submit', e => {
  e.preventDefault();
  try { setSpec(S.parse($('notation').value)); roll(); } catch (err) { showError(err.message); }
});
$('notation').addEventListener('input', e => {
  if (!e.target.value.trim()) return showError('');
  try { S.parse(e.target.value); showError(''); } catch (err) { showError(err.message); }
});

$('btn-roll').addEventListener('click', roll);
$('btn-clear').addEventListener('click', clearAll);
$('btn-sim').addEventListener('click', simulate);
$('btn-sim10k').addEventListener('click', simulate);
document.querySelectorAll('[data-src]').forEach(b =>
  b.addEventListener('click', () => { state.src = b.dataset.src; state.chiTrail = []; updatePanel(); }));
document.querySelectorAll('[data-view]').forEach(b =>
  b.addEventListener('click', () => { state.view = b.dataset.view; state.chiTrail = []; updatePanel(); }));

document.querySelectorAll('[data-surface]').forEach(chip => chip.addEventListener('click', () => {
  state.surface = chip.dataset.surface;
  world.surface = SURFACES[state.surface];
  document.querySelectorAll('[data-surface]').forEach(c => {
    c.classList.toggle('is-on', c === chip); c.setAttribute('aria-pressed', String(c === chip));
  });
  $('emu').textContent = `${nf(world.surface.e, 2)} · ${nf(world.surface.mu, 2)}`;
  state.dirty = true;
}));

$('vec').addEventListener('change', e => {
  state.vectors = e.target.checked;
  for (const b of world.bodies) b.trail = [];
  state.dirty = true;
});
$('force').addEventListener('input', e => {
  state.force = +e.target.value;
  $('force-v').textContent = nf(state.force, 2) + '×';
});
$('cd').addEventListener('input', updateCD);
$('loaded').addEventListener('change', e => { world.loaded = e.target.checked; });

// Teclado: Espaço rola · 1–7 escolhem o dado · Backspace remove o último
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); roll(); }
  else if (e.key >= '1' && e.key <= '7') addDie(TYPES[+e.key - 1]);
  else if (e.key === 'Backspace') { e.preventDefault(); removeLast(); }
});


/* ============================================================ */
/* CAPÍTULO 08: PRIMEIRA IMPRESSÃO                               */
/* ============================================================ */
/* Um d20 já cai na mesa; com movimento reduzido ele aparece parado. */

resize();
setSpec(S.parse('d20'));
roll();
start();


