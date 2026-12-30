/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* app.js — ÓRBITAS: laço, interação e painel                   */
/* ============================================================ */

'use strict';

import { KM_POR_UA, KMS_POR_UA_D, DIAS_ANO, elementosParaEstado, fluxoTransito, hohmann } from './physics.js';
import { PRESETS, MASSAS, M_TERRA, criarSistema } from './presets.js';
import { Camera, Rastros, Renderer } from './render.js';

// ================================================================
// CAPÍTULO 01: ELEMENTOS E ESTADO
// ================================================================

const $ = id => document.getElementById(id);
const palco = $('palco'), tela = $('tela'), ctx = tela.getContext('2d');
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const toqueFino = matchMedia('(pointer: coarse)').matches;

const cam = new Camera(), rastros = new Rastros(4096), render = new Renderer(ctx);

const est = {
  k: 0, p: null, sim: null,
  pausado: reduzido, mult: 1,
  seguirId: 0, giranteId: 0, selId: 0,
  integrador: 'verlet',
  op: { rastros: true, vetV: true, vetA: false, vetF: false, rotulos: true, grade: true, girante: false, fusao: true, adaptativo: true, escala: 'px' },
  lancar: false, massa: MASSAS[1], lanc: null,
  E0: 1, serie: [], orb: [], fusoes: 0, proxAmostra: 0, p0fusao: true, epocaBase: 0,
  // Observação: linha de visada fixa pela inclinação da câmera do preset (capítulo 13)
  sky: null, serieObs: [], hohmann: null
};

const CHAVES = [
  ['rastros', 'Rastros'], ['vetV', 'Vetor velocidade'], ['vetA', 'Vetor aceleração'], ['vetF', 'Vetor força'], ['rotulos', 'Rótulos'],
  ['grade', 'Grade da eclíptica'], ['girante', 'Referencial girante'], ['fusao', 'Fusão em colisões'], ['adaptativo', 'Passo adaptativo'],
  ['escala', 'Tamanho real']
];


// ================================================================
// CAPÍTULO 02: FORMATAÇÃO (pt-BR, unidades)
// ================================================================

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const nf = {};
function fmt(x, sig = 3, fixo = false) {
  if (!isFinite(x)) return '—';
  const f = nf[sig + (fixo ? 'f' : '')] ??= new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: sig, minimumSignificantDigits: fixo ? sig : 1 });
  return f.format(x);
}
/* Tópico: notação científica legível: 3,2 × 10⁻⁸ */
function sci(x, sig = 3) {
  if (!isFinite(x)) return '—';
  if (x === 0) return '0';
  const ex = Math.floor(Math.log10(Math.abs(x)));
  if (ex >= -2 && ex < 4) return fmt(x, sig);
  const man = x / 10 ** ex;
  return `${fmt(man, sig, true)}×10${String(ex).replace(/./g, c => SUP[c])}`;
}
const adim = () => !!est.p.adimensional;
function fmtTempo(d) {
  if (adim()) return fmt(d, 4);
  if (Math.abs(d) >= 2 * DIAS_ANO) return `${fmt(d / DIAS_ANO, 4)} anos`;
  return `${fmt(d, d < 10 ? 3 : 4)} d`;
}
function fmtMassa(m) {
  if (adim()) return fmt(m, 3);
  if (m >= 0.01) return `${fmt(m, 4)} M☉`;
  const mt = m / M_TERRA;
  return mt >= 0.01 ? `${fmt(mt, 4)} M⊕` : `${sci(m * 1.98847e30, 2)} kg`;
}
function fmtDist(r) {
  if (adim()) return fmt(r, 4);
  return r < 0.05 ? `${fmt(r * KM_POR_UA, 4)} km` : `${fmt(r, 4)} UA`;
}
const fmtVel = v => adim() ? fmt(v, 4) : `${fmt(v * KMS_POR_UA_D, 4)} km/s`;


// ================================================================
// CAPÍTULO 03: CARREGAR UM SISTEMA
// ================================================================

const indice = id => id ? est.sim.corpos.findIndex(c => c.id === id) : -1;
const idPorNome = nome => (est.sim.corpos.find(c => c.nome === nome) || {}).id || 0;

function carregar(k) {
  est.k = k; est.p = PRESETS[k];
  const p = est.p;
  est.epocaBase = p.epoca || 0;
  est.op.fusao = p.fusao === false ? false : est.p0fusao;
  est.sim = criarSistema(p, { integrador: est.integrador, adaptativo: est.op.adaptativo, fusao: est.op.fusao });
  est.seguirId = p.seguir ? idPorNome(p.seguir) : 0;
  est.op.girante = !!p.girante;
  est.giranteId = p.girante ? idPorNome(p.girante) : 0;
  est.selId = 0; est.mult = p.mult; est.fusoes = 0;
  est.E0 = est.sim.energia(); est.serie = [];
  rastros.limpar(); rastros.amostrar(est.sim); est.proxAmostra = p.rastroDt;
  cam.definirRaio(p.raio, true);
  cam.pitch = p.inclinacao * Math.PI / 180; cam.yaw = -0.55; cam._trig();
  // Trânsito exige visada de cantos (quase 90°): os planetas de TRAPPIST-1 e do
  // Sistema Solar orbitam quase no mesmo plano, mas a câmera 3D usa um ângulo
  // bonito para visualização (ex. 55°), que nunca alinha um trânsito de verdade.
  const pitchObs = (p.id === 'trappist' || p.id === 'solar') ? 89 : p.inclinacao;
  est.sky = linhaDeVisada(pitchObs, -0.55);
  est.serieObs = []; est.hohmann = null;
  definirLancar(!!p.lancar);
  est.orb = est.sim.orbitas();
  $('selPreset').value = String(k);
  $('linhaData').hidden = !p.epoca;
  $('linhaIrData').hidden = !p.epoca;
  if (p.epoca) $('iData').value = new Date(p.epoca).toISOString().slice(0, 10);
  $('uE').textContent = adim() ? 'Energia E' : 'E (M☉·UA²/d²)';
  $('uL').textContent = adim() ? 'Momento angular |L|' : '|L| (M☉·UA²/d)';
  sincronizarUI();
  painel(true);
}


// ================================================================
// CAPÍTULO 04: O LAÇO
// ================================================================

let ultimo = 0, quadros = 0, fpsT = 0, fps = 0, painelT = 0, serieT = 0;

function avancar(T) {
  const sim = est.sim, p = est.p, alvo = sim.t + T, t0 = performance.now();
  let passos = 0;
  while (alvo - sim.t > 1e-9 * p.dt) {
    sim.passo(alvo - sim.t);
    if (sim.t >= est.proxAmostra) {
      rastros.amostrar(sim);
      est.proxAmostra += p.rastroDt;
      if (est.proxAmostra < sim.t) est.proxAmostra = sim.t + p.rastroDt;
    }
    if ((++passos & 7) === 0 && performance.now() - t0 > 9) break;   // orçamento: não travar o quadro
  }
  if (sim.fusoes !== est.fusoes) aposFusao();
}

function quadro(ts) {
  const dt = Math.min(0.1, (ts - (ultimo || ts)) / 1000);
  ultimo = ts;
  if (!est.pausado && !document.hidden) avancar(dt * est.p.taxa * est.mult);

  // corpos que sumiram numa fusão deixam de ser seguidos
  if (est.seguirId && indice(est.seguirId) < 0) est.seguirId = 0;
  if (est.giranteId && indice(est.giranteId) < 0) est.giranteId = 0;
  if (est.selId && indice(est.selId) < 0) est.selId = 0;

  cam.atualizar(dt, reduzido);
  if (est.lanc && est.lanc.sujo) prever();
  desenhar();

  quadros++; fpsT += dt;
  if (fpsT >= 0.5) { fps = quadros / fpsT; quadros = 0; fpsT = 0; }
  painelT += dt; serieT += dt;
  if (serieT >= 0.2 && !est.pausado) { serieT = 0; registrarAmostras(); }
  if (painelT >= 0.125) { painelT = 0; painel(); }
  requestAnimationFrame(quadro);
}

function desenhar() {
  const sim = est.sim, cap = rastros.cap, p = est.p;
  render.desenhar({
    sim, cam, rastros, op: est.op, reduzido,
    seguir: indice(est.seguirId),
    girante: est.op.girante ? indice(est.giranteId) : -1,
    selecionado: indice(est.selId),
    unidade: adim() ? '' : 'UA',
    lanc: est.lanc,
    comprimento: i => {
      if (est.op.girante) return cap;
      const o = est.orb[i];
      if (!o || !o.ligado) return 700;
      return Math.min(cap, Math.max(60, Math.ceil(o.T / p.rastroDt)));
    }
  });
  desenharTransferencia();
}

/* Tópico: elipse de transferência de Hohmann sobre o canvas 3D, presa à posição
   do primário agora (o corpo de origem segue se movendo; a elipse é a trajetória
   planejada, fixa no espaço a partir do instante do cálculo). */
function desenharTransferencia() {
  const H = est.hohmann; if (!H) return;
  const iP = indice(H.primId); if (iP < 0) { est.hohmann = null; return; }
  const sim = est.sim, Ox = sim.x[3 * iP], Oy = sim.x[3 * iP + 1], Oz = sim.x[3 * iP + 2];
  const varpi = H.dir > 0 ? H.angulo : H.angulo - 180;                 // longitude do periélio da transferência
  ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(169,198,212,0.85)'; ctx.lineWidth = 1.3;
  ctx.beginPath();
  let aberto = false; const p = {};
  for (let k = 0; k <= 72; k++) {
    const L = H.angulo + H.dir * k / 72 * 180;
    const s = elementosParaEstado({ a: H.a, e: H.e, i: 0, Omega: 0, varpi, L }, H.mu);
    if (cam.projetar(Ox + s.x[0], Oy + s.x[1], Oz + s.x[2], p)) { aberto ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); aberto = true; } else aberto = false;
  }
  ctx.stroke(); ctx.setLineDash([]);
}

/* Tópico: reconstrói o sistema na data escolhida (só nos presets com época:
   Solar e Terra–Lua), trocando a longitude média L pelo valor em J2000+dias
   (elementosParaEstado/planeta, cap. 02 de presets.js). Elementos válidos só
   de 1800 a 2050 (Standish, tabela 1): fora disso, o ano é fixado na borda. */
const ANO_MIN = 1800, ANO_MAX = 2050;
function irParaData() {
  const p = est.p; if (!p.epoca) return;
  const v = $('iData').value; if (!v) return;
  let [y, m, d] = v.split('-').map(Number);
  if (y < ANO_MIN || y > ANO_MAX) {
    y = Math.min(ANO_MAX, Math.max(ANO_MIN, y));
    dica(`Elementos válidos só de ${ANO_MIN} a ${ANO_MAX}: ano ajustado para ${y}`, true);
  }
  const novaMs = Date.UTC(y, m - 1, d, 12);
  const dias = (novaMs - p.epoca) / 864e5;
  est.sim = criarSistema(p, { integrador: est.integrador, adaptativo: est.op.adaptativo, fusao: est.op.fusao }, dias);
  est.epocaBase = novaMs;
  est.seguirId = p.seguir ? idPorNome(p.seguir) : 0;
  est.giranteId = p.girante ? idPorNome(p.girante) : 0;
  est.selId = 0; est.fusoes = 0;
  est.E0 = est.sim.energia(); est.serie = [];
  rastros.limpar(); rastros.amostrar(est.sim); est.proxAmostra = p.rastroDt;
  est.orb = est.sim.orbitas();
  painel(true);
}

/* Tópico: arrasta a massa do corpo selecionado (escala log, escrita O(1) em
   sim.m, um Float64Array) — mesmo padrão de aposFusao(): muda o invariante
   de referência, não o estado dinâmico (x, v ficam como estavam). */
function ajustarMassa(ev) {
  const i = indice(est.selId); if (i < 0) return;
  est.sim.m[i] = 10 ** +ev.target.value;
  est.sim._aOk = false;                               // força depende da massa: recalcula no próximo passo
  est.E0 = est.sim.energia(); est.serie = [];
  $('oMassa').textContent = fmtMassa(est.sim.m[i]);
}

/* Tópico: depois de uma fusão, a energia mecânica muda: E₀ recomeça */
function aposFusao() {
  est.fusoes = est.sim.fusoes;
  est.E0 = est.sim.energia(); est.serie = [];
  est.orb = est.sim.orbitas();
  dica('Fusão inelástica: massa e momento conservados', true);
}


// ================================================================
// CAPÍTULO 05: PAINEL
// ================================================================

function painel(forcar) {
  const sim = est.sim, p = est.p;
  est.orb = sim.orbitas();

  // tempo
  const taxa = p.taxa * est.mult;
  $('oMult').textContent = `×${fmt(est.mult, est.mult < 1 ? 1 : 2)}`;
  $('oTaxa').textContent = adim() ? `${fmt(taxa, 3)} u.t.` : fmtTempo(taxa);
  $('oTempo').textContent = fmtTempo(sim.t);
  if (p.epoca) $('oData').textContent = new Date(est.epocaBase + sim.t * 864e5).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  // invariantes
  const E = sim.energia(), L = sim.momentoAngular();
  const dE = Math.abs((E - est.E0) / est.E0);
  $('oE').textContent = sci(E, 4);
  $('oL').textContent = sci(Math.hypot(...L), 4);
  $('oDE').textContent = sci(dE, 2);
  const ok = dE < 1e-5, pill = $('pDE');
  pill.hidden = !isFinite(dE);                                     // um corpo só: E = 0, nada a comparar
  pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
  pill.textContent = ok ? 'Conservado' : 'Deriva';
  sparkline();
  kepler(forcar);
  cardCorpo();
  desenharObsTela();

  // status
  $('sN').textContent = `${sim.n} ${sim.n === 1 ? 'corpo' : 'corpos'}`;
  $('sT').textContent = `t = ${fmtTempo(sim.t)}`;
  $('sDt').textContent = `dt = ${adim() ? fmt(sim.proximoPasso(), 2) : fmtTempo(sim.proximoPasso())}`;
  $('sFps').textContent = fps > 0 ? `${Math.round(fps)} fps` : '—';     // sem medição ainda: nada de "0 fps"
  const g = est.op.girante && indice(est.giranteId) >= 0 ? `gira com ${sim.corpos[indice(est.giranteId)].nome || 'corpo'}` : '';
  const o = indice(est.seguirId) >= 0 ? sim.corpos[indice(est.seguirId)].nome : 'CM';
  $('tagRef').textContent = `${est.integrador === 'rk4' ? 'RK4' : 'Verlet'} · ${o}${g ? ' · ' + g : ''}`;
}

/* Tópico: guarda log₁₀|ΔE/E₀| para a sparkline, e a amostra de observação (cap. 13) */
function registrarAmostras() {
  const dE = Math.abs((est.sim.energia() - est.E0) / est.E0);
  est.serie.push(Math.log10(Math.max(dE, 1e-16)));
  if (est.serie.length > 150) est.serie.shift();
  const modo = obsModo();
  if (!modo) { est.serieObs.length = 0; return; }
  est.serieObs.push(modo === 'rv' ? rvAtual() : fluxoAtual());
  if (est.serieObs.length > 300) est.serieObs.shift();
}

/* Tópico: sparkline da deriva em escala log (10⁻¹⁶ a 10⁻²) com o limiar 10⁻⁵ */
function sparkline() {
  const c = $('spark'), dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (!w) return;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const Y = v => 4 + (h - 8) * (1 - (v + 16) / 14);
  g.strokeStyle = 'rgba(255,159,10,0.35)'; g.setLineDash([2, 3]); g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, Y(-5)); g.lineTo(w, Y(-5)); g.stroke(); g.setLineDash([]);
  g.fillStyle = 'rgba(235,240,245,0.42)'; g.font = '500 9px ' + render.fonte;
  g.fillText('10⁻⁵', w - 24, Y(-5) - 3);
  const s = est.serie;
  if (s.length < 2) return;
  g.strokeStyle = 'rgba(90,168,245,0.9)'; g.lineWidth = 1.3; g.lineJoin = 'round';
  g.beginPath();
  s.forEach((v, i) => { const x = i / 149 * w; i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)); });
  g.stroke();
  const x = (s.length - 1) / 149 * w, y = Y(s[s.length - 1]);
  g.fillStyle = '#a9c6d4'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill();
}

/* Tópico: T medido na simulação ('—' até a 1ª volta) e desvio % do T de Kepler */
const tMedido = o => isFinite(o.Tmed) ? fmtTempo(o.Tmed) : '—';
const desvio = o => isFinite(o.Tmed) ? `${fmt(100 * (o.Tmed / o.T - 1), 2)} %` : '—';

/* Tópico: 3ª lei de Kepler, corpo a corpo: período medido × 2π√(a³/μ) */
let keplerChave = '';
function kepler() {
  const sim = est.sim, box = $('kepler');
  if (adim()) { box.textContent = ''; keplerChave = ''; return; }
  const lin = [];
  for (let i = 0; i < sim.n && lin.length < 9; i++) {
    const o = est.orb[i], c = sim.corpos[i];
    if (!c.nome || !o || o.prim < 0 || !o.ligado) continue;
    lin.push([c, o]);
  }
  const chave = est.k + ':' + lin.map(([c]) => c.id + c.nome).join();
  if (chave !== keplerChave) {
    keplerChave = chave;
    box.innerHTML = lin.length ? '<div class="lab-row orb-cab"><span>3ª lei</span><span>T medido</span><span>T Kepler</span><span>desvio</span></div>' +
      lin.map(([c]) => `<div class="lab-row" data-k="${c.id}"><span class="orb-nome"><span class="orb-dot" style="background:${c.cor}"></span>${c.nome}</span><output></output><output></output><output></output></div>`).join('') : '';
  }
  for (const [c, o] of lin) {
    const [m, k, d] = box.querySelectorAll(`[data-k="${c.id}"] output`);
    m.textContent = tMedido(o); k.textContent = fmtTempo(o.T); d.textContent = desvio(o);
  }
}

/* Tópico: card do corpo selecionado */
let corpoChave = '';
function cardCorpo() {
  const sim = est.sim, i = indice(est.selId);
  $('corpoVazio').hidden = i >= 0; $('corpoInfo').hidden = i < 0;
  if (i < 0) { corpoChave = ''; return; }
  const c = sim.corpos[i], o = est.orb[i];
  $('cNome').textContent = c.nome || 'Corpo';
  $('cDot').style.background = c.tipo === 'buraco' ? '#000' : c.cor;
  const seg = est.seguirId === c.id;
  $('bSeguir').textContent = seg ? 'Seguindo' : 'Seguir';
  $('bSeguir').setAttribute('aria-pressed', seg); $('bSeguir').classList.toggle('is-on', seg);
  cardTransferencia(i, c, o);
  const prim = o.prim >= 0 ? sim.corpos[o.prim].nome || 'primário' : '';
  const ad = adim();
  // alça de massa: só o corpo selecionado, fora do preset adimensional (Figura-8) e
  // nunca na estrela central de um sistema real (Sol, binárias) — livre nenhuma tem "central"
  const ajustavel = !ad && (c.tipo !== 'estrela' || est.p.id === 'livre');
  $('linhaMassa').hidden = !ajustavel; $('rMassa').hidden = !ajustavel;
  if (ajustavel) {
    if (document.activeElement !== $('rMassa')) $('rMassa').value = Math.log10(sim.m[i]);
    $('oMassa').textContent = fmtMassa(sim.m[i]);
  }
  const linhas = ajustavel ? [] : [['Massa', fmtMassa(sim.m[i])]];
  if (o.prim >= 0) {
    linhas.push(
      [`Distância a ${prim}`, fmtDist(o.r)],
      ['Velocidade', fmtVel(o.v)],
      ['T Kepler', o.ligado ? fmtTempo(o.T) : 'não ligado'],
      ['Excentricidade', o.ligado ? fmt(o.e, 3) : fmt(o.e, 3) + ' (aberta)']
    );
    if (o.ligado) linhas.push(['T medido', tMedido(o)], ['Desvio', desvio(o)]);
  } else {
    let r = 0; for (let k = 0; k < 3; k++) r += sim.x[3 * i + k] ** 2;
    linhas.push(['Distância ao CM', fmtDist(Math.sqrt(r))]);
  }
  linhas.push(['Escape local', fmtVel(o.vesc)]);
  const chave = est.k + ':' + c.id + linhas.map(l => l[0]).join();
  const box = $('corpoLinhas');
  if (chave !== corpoChave) {
    corpoChave = chave;
    box.innerHTML = linhas.map(([k]) => `<div class="lab-row"><span class="lab-key">${k}</span><output></output></div>`).join('');
  }
  box.querySelectorAll('output').forEach((el, k) => { el.textContent = linhas[k][1]; });
}


// ================================================================
// CAPÍTULO 05B: TRANSFERÊNCIA DE HOHMANN (entre corpos do mesmo primário)
// ================================================================
/*
 * Botão "Transferir" ao lado de "Seguir": escolhe outro corpo com o mesmo
 * primário (ex. Terra → Marte, ambos em torno do Sol) e mostra Δv e tempo
 * de viagem pela equação vis-viva. A elipse de transferência é desenhada
 * sobre o canvas 3D (desenharTransferencia, cap. 06B), presa à posição do
 * corpo de origem no instante do cálculo.
 */

/* Tópico: índices com o mesmo primário que i, em órbita ligada */
function destinosPossiveis(i) {
  const o = est.orb[i];
  if (!o || o.prim < 0 || !o.ligado) return [];
  const out = [];
  for (let k = 0; k < est.sim.n; k++) {
    const ok = est.orb[k];
    if (k !== i && ok && ok.prim === o.prim && ok.ligado && est.sim.corpos[k].nome) out.push(k);
  }
  return out;
}

function cardTransferencia(i, c, o) {
  const dest = destinosPossiveis(i), tem = dest.length > 0;
  $('bTransferir').hidden = !tem;
  $('linhaDestino').hidden = !tem;
  if (!tem) { if (est.hohmann?.origId === c.id) est.hohmann = null; $('hohmannInfo').hidden = true; return; }
  const sel = $('selDestino');
  if (sel.dataset.origem !== String(c.id)) {
    sel.innerHTML = dest.map(k => `<option value="${est.sim.corpos[k].id}">${est.sim.corpos[k].nome}</option>`).join('');
    sel.dataset.origem = String(c.id);
  }
  const ativo = est.hohmann && est.hohmann.origId === c.id;
  $('bTransferir').textContent = ativo ? 'Cancelar' : 'Transferir';
  $('bTransferir').setAttribute('aria-pressed', !!ativo);
  $('bTransferir').classList.toggle('is-on', !!ativo);
  $('hohmannInfo').hidden = !ativo;
  if (ativo) {
    $('oDv').textContent = adim() ? fmt(est.hohmann.dvTotal, 3) : `${fmt(est.hohmann.dvTotal * KMS_POR_UA_D, 3)} km/s`;
    $('oTviagem').textContent = fmtTempo(est.hohmann.T);
  }
}

/* Tópico: calcula a elipse de transferência entre o corpo selecionado e o destino escolhido */
function calcularHohmann() {
  const i = indice(est.selId), destId = +$('selDestino').value, j = indice(destId);
  if (i < 0 || j < 0) return;
  const oi = est.orb[i], oj = est.orb[j];
  if (oi.prim < 0 || oi.prim !== oj.prim) return;
  const iP = oi.prim, sim = est.sim, mu = sim.G * oi.M;
  const h = hohmann(mu, oi.r, oj.r);
  const angulo = Math.atan2(sim.x[3 * i + 1] - sim.x[3 * iP + 1], sim.x[3 * i] - sim.x[3 * iP]) * 180 / Math.PI;
  // indo para fora (r cresce): origem no periélio da elipse de transferência (M = 0° → 180°);
  // indo para dentro: origem no afélio (M = 180° → 0°), por isso o sentido troca
  const dir = oi.r <= oj.r ? 1 : -1;
  est.hohmann = { origId: est.selId, destId, primId: sim.corpos[iP].id, mu, angulo, dir, ...h };
}

$('bTransferir').addEventListener('click', () => {
  if (est.hohmann && est.hohmann.origId === est.selId) est.hohmann = null;
  else calcularHohmann();
  painel(true);
});


// ================================================================
// CAPÍTULO 06: REFERENCIAL (para converter cliques em estado)
// ================================================================
/*
 * Quadro = origem no corpo seguido (ou no CM) e, se ligado, girando
 * com o corpo de referência. Mesma conta do render.js, ida e volta.
 */

function referencial(sim, idO, idG) {
  const iO = idO ? sim.corpos.findIndex(c => c.id === idO) : -1;
  const iG = idG ? sim.corpos.findIndex(c => c.id === idG) : -1;
  const O = iO >= 0 ? Array.from(sim.x.subarray(3 * iO, 3 * iO + 3)) : [0, 0, 0];
  const V = iO >= 0 ? Array.from(sim.v.subarray(3 * iO, 3 * iO + 3)) : [0, 0, 0];
  let th = 0, w = 0;
  if (iG >= 0 && iG !== iO) {
    const rx = sim.x[3 * iG] - O[0], ry = sim.x[3 * iG + 1] - O[1], ux = sim.v[3 * iG] - V[0], uy = sim.v[3 * iG + 1] - V[1];
    th = Math.atan2(ry, rx); w = (rx * uy - ry * ux) / (rx * rx + ry * ry || 1);
  }
  const c = Math.cos(th), s = Math.sin(th);
  return {
    iO, w,
    para: (x, y, z) => { const a = x - O[0], b = y - O[1]; return [a * c + b * s, -a * s + b * c, z - O[2]]; },
    posMundo: q => [O[0] + q[0] * c - q[1] * s, O[1] + q[0] * s + q[1] * c, O[2] + q[2]],
    velMundo: (u, q) => {
      const ux = u[0] - w * q[1], uy = u[1] + w * q[0];               // soma ω ẑ × r'
      return [V[0] + ux * c - uy * s, V[1] + ux * s + uy * c, V[2] + u[2]];
    }
  };
}


// ================================================================
// CAPÍTULO 07: ESTILINGUE
// ================================================================

function definirLancar(on) {
  est.lancar = on; est.lanc = null;
  $('bLancar').setAttribute('aria-pressed', on);
  $('massas').hidden = !on;
  palco.classList.toggle('is-lancar', on);
  dica(on ? 'Arraste no plano para lançar · toque: órbita circular'
    : toqueFino ? 'Arraste para girar · pinça para zoom · toque num corpo' : 'Arraste para girar · role para zoom · clique num corpo', true);
}

/* Tópico: massa dominante do quadro (o seguido, ou o mais massivo) */
function massaRef() {
  const sim = est.sim, iO = indice(est.seguirId);
  if (iO >= 0) return sim.m[iO];
  let M = 0; for (let i = 0; i < sim.n; i++) M = Math.max(M, sim.m[i]);
  return M;
}

/* Tópico: velocidade do arrasto (quadro). Arrastar ~½ do raio visível ≈ órbita circular ali. */
function velocidadeArrasto(p0, p1) {
  const Rv = cam.raioVisivel(), k = 3 * Math.sqrt(est.sim.G * massaRef() / Rv ** 3);
  return [(p1[0] - p0[0]) * k, (p1[1] - p0[1]) * k, 0];
}

/* Tópico: toque sem arrasto: velocidade circular (inercial) em torno da origem do quadro.
   Devolve a velocidade NO QUADRO: no girante, desconta ω ẑ × r', que velMundo soma de volta. */
function velocidadeCircular(p0) {
  const r = Math.hypot(p0[0], p0[1]) || 1, v = Math.sqrt(est.sim.G * massaRef() / r);
  const Lz = est.sim.momentoAngular()[2] >= 0 ? 1 : -1;                // mesmo sentido do sistema
  const w = referencial(est.sim, est.seguirId, est.op.girante ? est.giranteId : 0).w;
  return [-p0[1] / r * v * Lz + w * p0[1], p0[0] / r * v * Lz - w * p0[0], 0];
}

function corpoLancado(p0, u) {
  const ref = referencial(est.sim, est.seguirId, est.op.girante ? est.giranteId : 0);
  const M = est.massa;
  const conta = Math.max(0, ...est.sim.corpos.map(c => +(/^Corpo (\d+)$/.exec(c.nome) || [0, 0])[1]));   // sem repetir número após fusões
  return {
    nome: `Corpo ${conta + 1}`, m: M.m, R: M.R, cor: M.cor, tipo: M.tipo,
    x: ref.posMundo(p0), v: ref.velMundo(u, p0)
  };
}

/* Tópico: trajetória prevista: copia o sistema e integra adiante */
function prever() {
  const L = est.lanc; L.sujo = false;
  const u = L.p1 ? velocidadeArrasto(L.p0, L.p1) : velocidadeCircular(L.p0);
  const s = est.sim.clonar();
  const iNovo = s.adicionar(corpoLancado(L.p0, u)), idNovo = s.corpos[iNovo].id;
  const r = Math.max(Math.hypot(L.p0[0], L.p0[1]), cam.raioVisivel() * 0.05);
  const T = Math.min(2 * Math.PI * Math.sqrt(r ** 3 / (s.G * massaRef())) * 1.15, est.p.taxa * 400);
  s.dt = Math.max(s.dt, T / 1500); s.adaptativo = true;            // prévia: passo maior, encurtado só em encontros
  const AMOSTRAS = 240, orc = Math.max(300, Math.min(6000, 4e6 / (s.n * s.n)));
  const pts = [];
  let passos = 0;
  L.fundiu = false;
  for (let a = 0; a <= AMOSTRAS && passos < orc; a++) {
    const alvo = est.sim.t + T * a / AMOSTRAS;
    while (alvo - s.t > 1e-9 * s.dt && passos < orc) { s.passo(alvo - s.t); passos++; }
    const i = s.corpos.findIndex(c => c.id === idNovo);
    if (i < 0) { L.fundiu = true; break; }
    const ref = referencial(s, est.seguirId, est.op.girante ? est.giranteId : 0);
    pts.push(ref.para(s.x[3 * i], s.x[3 * i + 1], s.x[3 * i + 2]));
  }
  L.pontos = pts;
  L.m = est.massa.m; L.tipo = est.massa.tipo; L.cor = est.massa.cor;
  const vm = Math.hypot(...u);
  L.rotulo = adim() ? `v = ${fmt(vm, 3)}` : `${fmt(vm * KMS_POR_UA_D, 3)} km/s`;
}

function lancarAgora() {
  const L = est.lanc;
  const u = L.p1 ? velocidadeArrasto(L.p0, L.p1) : velocidadeCircular(L.p0);
  const i = est.sim.adicionar(corpoLancado(L.p0, u));
  est.selId = est.sim.corpos[i].id;
  est.E0 = est.sim.energia(); est.serie = [];
  est.lanc = null;
  painel(true);
}

function montarMassas() {
  $('massas').innerHTML = MASSAS.map(M =>
    `<button class="lab-chip" type="button" role="radio" data-m="${M.id}"><i style="background:${M.tipo === 'buraco' ? '#000' : M.cor};${M.tipo === 'buraco' ? 'box-shadow:0 0 0 1px #a9c6d4' : ''}"></i>${M.nome}</button>`).join('');
  $('massas').addEventListener('click', ev => {
    const b = ev.target.closest('[data-m]'); if (!b) return;
    est.massa = MASSAS.find(M => M.id === b.dataset.m);
    sincronizarUI();
  });
}


// ================================================================
// CAPÍTULO 08: PONTEIRO, TOQUE E RODA
// ================================================================

const toques = new Map();
let gesto = null;

function xy(ev) { const r = tela.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }

function corpoEm(x, y) {
  let melhor = null, md = Infinity;
  for (const o of render.tela) {
    const d = Math.hypot(o.x - x, o.y - y);
    if (d < Math.max(16, o.r + 8) && d < md) { md = d; melhor = o; }
  }
  return melhor ? est.sim.corpos[melhor.i].id : 0;
}

tela.addEventListener('contextmenu', ev => ev.preventDefault());

tela.addEventListener('pointerdown', ev => {
  tela.setPointerCapture(ev.pointerId);
  const [x, y] = xy(ev);
  toques.set(ev.pointerId, { x, y });
  esconderDica();
  if (toques.size === 2) {                                         // pinça: zoom + giro
    est.lanc = null;
    const [a, b] = [...toques.values()];
    gesto = { tipo: 'pinca', d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    return;
  }
  if (toques.size > 2) return;
  const girar = ev.button === 2 || ev.shiftKey;
  if (est.lancar && !girar && ev.button === 0) {
    const p0 = cam.noPlano(x, y);
    if (p0) { est.lanc = { p0, p1: null, sujo: true }; gesto = { tipo: 'lancar', x0: x, y0: y }; return; }
  }
  gesto = { tipo: 'girar', x0: x, y0: y, x, y, moveu: false };
});

tela.addEventListener('pointermove', ev => {
  if (!toques.has(ev.pointerId) || !gesto) return;
  const [x, y] = xy(ev);
  toques.set(ev.pointerId, { x, y });
  if (gesto.tipo === 'pinca' && toques.size === 2) {
    const [a, b] = [...toques.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    if (d > 0 && gesto.d > 0) cam.zoom(gesto.d / d);
    cam.girar((mx - gesto.mx) * 0.006, -(my - gesto.my) * 0.005);
    Object.assign(gesto, { d, mx, my });
  } else if (gesto.tipo === 'girar') {
    cam.girar((x - gesto.x) * 0.006, -(y - gesto.y) * 0.005);
    gesto.x = x; gesto.y = y;
    if (Math.hypot(x - gesto.x0, y - gesto.y0) > 4) gesto.moveu = true;
  } else if (gesto.tipo === 'lancar' && est.lanc) {
    if (Math.hypot(x - gesto.x0, y - gesto.y0) > 6) { est.lanc.p1 = cam.noPlano(x, y) || est.lanc.p1; est.lanc.sujo = true; }
  }
});

function soltar(ev) {
  if (!toques.has(ev.pointerId)) return;
  toques.delete(ev.pointerId);
  if (!gesto) return;
  if (gesto.tipo === 'lancar' && est.lanc && ev.type === 'pointerup') lancarAgora();
  else if (gesto.tipo === 'girar' && !gesto.moveu && ev.type === 'pointerup') {
    const [x, y] = xy(ev);
    est.selId = corpoEm(x, y);
    painel();
  }
  if (gesto.tipo !== 'pinca' || toques.size === 0) gesto = null;
  if (toques.size === 0) gesto = null;
}
tela.addEventListener('pointerup', soltar);
tela.addEventListener('pointercancel', soltar);

tela.addEventListener('dblclick', ev => {
  const [x, y] = xy(ev);
  const id = corpoEm(x, y);
  seguir(id);
});

tela.addEventListener('wheel', ev => {
  ev.preventDefault();
  const k = ev.deltaMode === 1 ? 40 : 1;
  cam.zoom(Math.exp(ev.deltaY * k * 0.0015));
  esconderDica();
}, { passive: false });

/* Tópico: seguir um corpo (id) ou voltar ao centro de massa (0) */
function seguir(id) {
  est.seguirId = id;
  if (id) est.selId = id;
  painel();
}


// ================================================================
// CAPÍTULO 09: BOTÕES, CHAVES E TECLADO
// ================================================================

function montarUI() {
  $('selPreset').innerHTML = PRESETS.map((p, k) => `<option value="${k}">${k + 1} · ${p.nome}</option>`).join('');
  $('selPreset').addEventListener('change', ev => carregar(+ev.target.value));
  $('bReiniciar').addEventListener('click', () => carregar(est.k));
  $('bPausar').addEventListener('click', alternarPausa);
  $('bPasso').addEventListener('click', () => {
    est.pausado = true; sincronizarUI();
    avancar(Math.max(est.p.dt, est.p.taxa * est.mult / 30));
    painel();
  });
  $('bLimpar').addEventListener('click', () => { rastros.limpar(); rastros.amostrar(est.sim); });
  $('bLancar').addEventListener('click', () => definirLancar(!est.lancar));
  $('bSeguir').addEventListener('click', () => seguir(est.seguirId === est.selId ? 0 : est.selId));
  $('rVel').addEventListener('input', ev => { est.mult = 10 ** +ev.target.value; painel(); });
  $('bIrData').addEventListener('click', irParaData);
  $('rMassa').addEventListener('input', ajustarMassa);

  document.querySelectorAll('[data-int]').forEach(b => b.addEventListener('click', () => {
    est.integrador = b.dataset.int; est.sim.integrador = est.integrador; sincronizarUI(); painel();
  }));

  $('chaves').innerHTML = CHAVES.map(([k, nome]) =>
    `<div class="lab-row orb-chave"><label class="lab-key" for="ch-${k}">${nome}</label><label class="ds-switch"><input type="checkbox" id="ch-${k}" data-op="${k}"><span></span></label></div>`).join('');
  $('chaves').addEventListener('change', ev => {
    const k = ev.target.dataset.op; if (!k) return;
    if (k === 'escala') { est.op.escala = ev.target.checked ? 'real' : 'px'; painel(); return; }
    est.op[k] = ev.target.checked;
    if (k === 'fusao') { est.sim.fusao = est.op.fusao; est.p0fusao = est.op.fusao; }
    if (k === 'adaptativo') est.sim.adaptativo = est.op.adaptativo;
    if (k === 'girante' && est.op.girante) est.giranteId = escolherGirante();
    painel();
  });

  montarMassas();
  document.addEventListener('keydown', teclado);
}

/* Tópico: corpo de referência do giro: selecionado, o do preset ou o 2º mais massivo */
function escolherGirante() {
  const sim = est.sim;
  if (est.selId && est.selId !== est.seguirId) return est.selId;
  if (est.p.girante) return idPorNome(est.p.girante);
  const ordem = [...sim.corpos.keys()].sort((a, b) => sim.m[b] - sim.m[a]);
  return ordem.length > 1 ? sim.corpos[ordem[1]].id : 0;
}

function alternarPausa() { est.pausado = !est.pausado; sincronizarUI(); }

function sincronizarUI() {
  $('bPausar').textContent = est.pausado ? 'Continuar' : 'Pausar';
  $('bPausar').classList.toggle('is-on', est.pausado);
  $('rVel').value = Math.log10(est.mult);
  for (const [k] of CHAVES) $('ch-' + k).checked = k === 'escala' ? est.op.escala === 'real' : est.op[k];
  document.querySelectorAll('[data-int]').forEach(b => {
    const on = b.dataset.int === est.integrador;
    b.classList.toggle('is-active', on); b.setAttribute('aria-checked', on);
  });
  document.querySelectorAll('[data-m]').forEach(b => {
    const on = b.dataset.m === est.massa.id;
    b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on);
  });
}

function teclado(ev) {
  const alvo = ev.target, campo = alvo.closest && alvo.closest('input, select, textarea');
  if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (campo && ev.key !== 'Escape') return;
  const k = ev.key.toLowerCase();
  if (k === ' ') { if (alvo.closest('button')) return; ev.preventDefault(); alternarPausa(); }
  else if (k === 'r') carregar(est.k);
  else if (k === 't') { est.op.rastros = !est.op.rastros; sincronizarUI(); }
  else if (k === 'v') { est.op.vetV = !est.op.vetV; sincronizarUI(); }
  else if (k === '+' || k === '=') mudarVelocidade(2);
  else if (k === '-' || k === '_') mudarVelocidade(0.5);
  else if (k >= '1' && k <= String(PRESETS.length)) carregar(+k - 1);
  else if (k === 'escape') { if (est.lancar) definirLancar(false); else { est.selId = 0; seguir(0); } }
  else return;
  painel();
}

function mudarVelocidade(f) { est.mult = Math.min(1000, Math.max(0.1, est.mult * f)); sincronizarUI(); }


// ================================================================
// CAPÍTULO 09B: ABA OBSERVAÇÃO — curva de luz e velocidade radial
// ================================================================
/*
 * Simplificação assumida (documentada no README): o ângulo de observação é
 * a linha de visada fixa pela inclinação de câmera do preset no instante em
 * que o sistema é carregado — não é ajustável nesta rodada, mesmo girando
 * a câmera na aba 3D.
 */

document.querySelectorAll('#abas .ds-segment').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#abas .ds-segment').forEach(o => { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); });
  b.classList.add('is-active'); b.setAttribute('aria-selected', 'true');
  const obs = b.dataset.aba === 'obs';
  $('palco').hidden = obs; $('palco-obs').hidden = !obs;
  if (obs) desenharObsTela();
}));

/* Tópico: rotação mundo → céu (sem perspectiva): mesma conta de Camera.projetar, congelada no preset */
function linhaDeVisada(inclinacaoGraus, yaw) {
  const pitch = inclinacaoGraus * Math.PI / 180;
  const cY = Math.cos(yaw), sY = Math.sin(yaw), cP = Math.cos(pitch), sP = Math.sin(pitch);
  return (x, y, z) => {
    const x1 = x * cY + y * sY, y1 = -x * sY + y * cY;
    return [x1, y1 * cP + z * sP, -y1 * sP + z * cP];                // [X do céu, Y do céu, profundidade]
  };
}

/* Tópico: qual curva faz sentido no preset atual */
function obsModo() {
  const id = est.p.id;
  if (id === 'binaria') return 'rv';
  if (id === 'trappist' || id === 'solar') return 'transito';
  return null;
}

/* Tópico: fluxo estelar relativo agora, com o corpo mais ocultante entre todos os planetas */
function fluxoAtual() {
  const sim = est.sim;
  const iE = sim.corpos.findIndex((c, k) => c.tipo === 'estrela' && sim.R[k] > 0);
  if (iE < 0) return 1;
  const sE = est.sky(sim.x[3 * iE], sim.x[3 * iE + 1], sim.x[3 * iE + 2]), Rs = sim.R[iE];
  let flux = 1;
  for (let i = 0; i < sim.n; i++) {
    if (i === iE || sim.corpos[i].tipo === 'estrela') continue;
    const s = est.sky(sim.x[3 * i], sim.x[3 * i + 1], sim.x[3 * i + 2]);
    if (s[2] <= sE[2]) continue;                                    // atrás da estrela: sem trânsito
    flux = Math.min(flux, fluxoTransito(Math.hypot(s[0] - sE[0], s[1] - sE[1]), Rs, sim.R[i]));
  }
  return flux;
}

/* Tópico: velocidade radial (ao longo da visada) da estrela mais massiva */
function rvAtual() {
  const sim = est.sim;
  let iE = -1, mE = 0;
  for (let i = 0; i < sim.n; i++) if (sim.corpos[i].tipo === 'estrela' && sim.m[i] > mE) { mE = sim.m[i]; iE = i; }
  return iE < 0 ? 0 : est.sky(sim.v[3 * iE], sim.v[3 * iE + 1], sim.v[3 * iE + 2])[2];
}

/* Tópico: desenha a curva no canvas da aba Observação, no mesmo estilo da sparkline */
function desenharObsTela() {
  const c = $('obsTela'), dpr = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const g = c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const modo = obsModo();
  if (!modo) { $('obsDica').textContent = 'Sem curva para este sistema — escolha TRAPPIST-1, Sistema Solar ou Binárias.'; return; }
  const titulo = modo === 'rv' ? 'Velocidade radial sintética' : 'Curva de luz do trânsito';
  const s = est.serieObs;
  if (s.length < 2) { $('obsDica').textContent = `${titulo} · aguardando amostras…`; return; }
  let min = Math.min(...s), max = Math.max(...s);
  if (modo === 'transito') max = Math.max(max, 1);
  const folga = (max - min) * 0.18 || (modo === 'rv' ? 1e-4 : 1e-5);
  min -= folga; max += folga;
  const Y = v => h - 8 - (h - 16) * (v - min) / (max - min || 1);
  g.strokeStyle = 'rgba(90,168,245,0.9)'; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath();
  s.forEach((v, i) => { const x = i / (s.length - 1) * w; i ? g.lineTo(x, Y(v)) : g.moveTo(x, Y(v)); });
  g.stroke();
  g.fillStyle = '#a9c6d4'; g.beginPath(); g.arc(w - 3, Y(s[s.length - 1]), 2.6, 0, 7); g.fill();
  const ultimo = modo === 'rv' ? `${fmt(s[s.length - 1] * KMS_POR_UA_D, 3)} km/s` : `${fmt(s[s.length - 1] * 100, 4)} %`;
  $('obsDica').textContent = `${titulo} · visada fixa pela câmera do preset · agora ${ultimo}`;
}


// ================================================================
// CAPÍTULO 10: DICA, TAMANHO E VISIBILIDADE
// ================================================================

let dicaTimer = 0;
function dica(txt, mostrar) {
  const d = $('dica');
  d.textContent = txt;
  if (mostrar) { d.classList.remove('is-oculta'); clearTimeout(dicaTimer); dicaTimer = setTimeout(esconderDica, 7000); }
}
function esconderDica() { if (!est.lancar) $('dica').classList.add('is-oculta'); }

function ajustarTela() {
  const dpr = Math.min(devicePixelRatio || 1, 2.5), w = palco.clientWidth, h = palco.clientHeight;
  tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam.ajustar(w, h);
  desenhar();
}
new ResizeObserver(ajustarTela).observe(palco);
document.addEventListener('visibilitychange', () => { ultimo = 0; });


// ================================================================
// CAPÍTULO 11: INÍCIO
// ================================================================
/* O Sistema Solar já gira ao abrir (pausado se o sistema pede menos movimento). */

montarUI();
carregar(0);
ajustarTela();
requestAnimationFrame(quadro);

// autoteste de invariante no navegador: a força interna não cria momento
console.assert(Math.hypot(...est.sim.momentoLinear()) < 1e-15, 'momento linear inicial deveria ser nulo');


