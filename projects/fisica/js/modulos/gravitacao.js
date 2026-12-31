// ============================================================
// FÍSICA — Mecânica · Gravitação (cap. 10)
// Sandbox didático 2D (1 corpo central fixo + 1 de prova), em SI.
// Não duplica o ÓRBITAS (N-corpos 3D): aqui a fórmula fechada da
// elipse é sempre a fonte da verdade, Euler semi-implícito só
// anima o traço (espec cap.10). Três sub-modos: A) Órbita,
// B) Peso noutro mundo/medir G, C) Campo dentro da esfera/túnel.
// Física pura isolada em funções testáveis (tests/gravitacao.test.mjs).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: CONSTANTES E DADOS (com fonte — espec cap.10)
// --------------------------------------------------------
export const G = 6.674e-11;     // N·m²/kg², CODATA
export const C_LUZ = 2.998e8;   // m/s, CODATA

// Corpos centrais do sub-modo A (massa, raio em metros).
export const CORPOS = {
  terra: { nome: 'Terra', M: 5.972e24, R: 6371e3 },        // NASA
  lua: { nome: 'Lua', M: 7.35e22, R: 1737.4e3 },            // NASA
  sol: { nome: 'Sol', M: 1.989e30, R: 6.957e8 },            // NASA
};
// "Buraco negro de Laplace": mesma massa do Sol, mas comprimido até o
// raio de Schwarzschild (R tal que v_escape(R)=c) — caso-limite didático,
// não um corpo real do catálogo NASA.
export function raioSchwarzschild(GM, c) { return (2 * GM * 1) / (c * c); }
CORPOS.buraco = {
  nome: 'Buraco negro de Laplace',
  M: CORPOS.sol.M,
  get R() { return raioSchwarzschild(G * CORPOS.sol.M, C_LUZ); },
};

// Planetas do sub-modo B (g de superfície e raio médio, NASA Planetary
// Fact Sheet) — g por altitude vem da escala inversa do quadrado a
// partir do g de superfície (g(h)=g0·(R/(R+h))²), sem precisar da massa.
export const PLANETAS = [
  { nome: 'Mercúrio', g0: 3.70, R: 2439.7e3 },
  { nome: 'Vênus', g0: 8.87, R: 6051.8e3 },
  { nome: 'Terra', g0: 9.80, R: 6371.0e3 },
  { nome: 'Lua', g0: 1.62, R: 1737.4e3 },
  { nome: 'Marte', g0: 3.71, R: 3389.5e3 },
  { nome: 'Júpiter', g0: 24.79, R: 69911e3 },
  { nome: 'Saturno', g0: 10.44, R: 58232e3 },
  { nome: 'Urano', g0: 8.69, R: 25362e3 },
  { nome: 'Netuno', g0: 11.15, R: 24622e3 },
];

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — SUB-MODO A (ÓRBITA)
// --------------------------------------------------------
// v0 decomposto em radial (vr) e tangencial (vt) por um ângulo φ medido
// a partir da tangente local (φ=0 → tangencial pura, órbita circular
// possível; φ=90° → radial pura, queda/escape reto). Corpo de prova
// parte sempre de (r0,0), então a direção radial inicial é o eixo x e a
// tangencial é o eixo y — decompor fica trivial.
export function vCircular(r, GM) { return Math.sqrt(GM / r); }
export function vEscape(r, GM) { return Math.sqrt(2 * GM / r); }

// Parâmetros da cônica pela energia e momento angular específicos — a
// mesma álgebra fechada vale para elipse, parábola (E=0) e hipérbole
// (E>0), sem precisar de ramos separados (espec: "fórmula fechada da
// elipse como fonte da verdade").
export function parametrosOrbita(r0, v0, phiRad, GM) {
  const vr = v0 * Math.sin(phiRad);
  const vt = v0 * Math.cos(phiRad);
  const h = r0 * vt;                      // momento angular específico
  const E = 0.5 * v0 * v0 - GM / r0;      // energia específica
  const p = (h * h) / GM;                 // semi-latus rectum
  const e = Math.sqrt(Math.max(0, 1 + (2 * E * h * h) / (GM * GM)));
  const rp = p / (1 + e);                 // periapsis (sempre definido, mesmo e=1)
  const a = Math.abs(E) > 1e-15 ? -GM / (2 * E) : Infinity;
  const T = E < 0 ? 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / GM) : Infinity;
  return { vr, vt, h, E, p, e, rp, a, T };
}

export function classificarOrbita(params, Rcentral) {
  if (params.rp <= Rcentral) return 'Colide';
  if (params.E >= 0) return 'Escapa';
  if (params.e < 0.01) return 'Circular';
  return 'Elíptica';
}

// Um passo de Euler semi-implícito (vetor gravitacional 2D, corpo
// central fixo na origem) — simplético: a energia oscila mas não
// diverge; só anima o traço, nunca substitui a², e, T fechados acima.
export function passoOrbita(state, GM, dt) {
  const r = Math.hypot(state.x, state.y);
  const fator = -GM / (r * r * r);
  const vx = state.vx + fator * state.x * dt;
  const vy = state.vy + fator * state.y * dt;
  return { x: state.x + vx * dt, y: state.y + vy * dt, vx, vy };
}

export function energiaEspecificaOrbita(state, GM) {
  const r = Math.hypot(state.x, state.y);
  const v2 = state.vx * state.vx + state.vy * state.vy;
  return 0.5 * v2 - GM / r;
}

// Mede o período integrando até o ângulo varrido completar 2π (o sinal
// de dθ/dt nunca muda — momento angular conservado — então a borda é
// sempre cruzada uma única vez; interpola no cruzamento para precisão
// sub-passo). Usado pelo autoteste para validar T²=4π²a³/GM contra o
// Euler semi-implícito, não só contra ele mesmo.
export function medirPeriodoOrbita(r0, v0, phiRad, GM, dt, maxPassos) {
  maxPassos = maxPassos || 5_000_000;
  const vr = v0 * Math.sin(phiRad), vt = v0 * Math.cos(phiRad);
  let s = { x: r0, y: 0, vx: vr, vy: vt };
  let anguloAcum = 0, t = 0, n = 0;
  let thetaAnterior = Math.atan2(s.y, s.x);
  while (Math.abs(anguloAcum) < 2 * Math.PI && n < maxPassos) {
    const sN = passoOrbita(s, GM, dt);
    const thetaDepois = Math.atan2(sN.y, sN.x);
    let dtheta = thetaDepois - thetaAnterior;
    if (dtheta > Math.PI) dtheta -= 2 * Math.PI;
    if (dtheta < -Math.PI) dtheta += 2 * Math.PI;
    anguloAcum += dtheta;
    thetaAnterior = thetaDepois;
    s = sN; t += dt; n++;
  }
  return n >= maxPassos ? NaN : t;
}

// --------------------------------------------------------
// CAPÍTULO 03: FÍSICA — SUB-MODO B (PESO NOUTRO MUNDO / MEDIR G)
// --------------------------------------------------------
export function gAltitude(g0, R, h) {
  const k = R / (R + h);
  return g0 * k * k;
}
export function forcaCavendish(m1, m2, d) { return G * m1 * m2 / (d * d); }
export function paraKgf(forcaN) { return forcaN / 9.8; }

// --------------------------------------------------------
// CAPÍTULO 04: FÍSICA — SUB-MODO C (CAMPO DENTRO DA ESFERA / TÚNEL)
// --------------------------------------------------------
export function gForaEsfera(GM, r) { return GM / (r * r); }
export function gDentroMacica(GM, R, r) { return GM * r / (R * R * R); }
export function gCascaOca() { return 0; }

export function omegaTunel(GM, R) { return Math.sqrt(GM / (R * R * R)); }
export function periodoTunel(GM, R) { return 2 * Math.PI / omegaTunel(GM, R); }
// Mesma fórmula do túnel — é o próprio invariante do sub-modo C: a
// órbita circular rasante ao solo tem o mesmo período que o túnel pelo
// centro (decisão da espec, não coincidência numérica).
export function periodoOrbitaRasante(GM, R) { return periodoTunel(GM, R); }
export function posicaoTunel(R, omega, t) { return R * Math.cos(omega * t); }
export function velocidadeTunel(R, omega, t) { return -R * omega * Math.sin(omega * t); }

// --------------------------------------------------------
// CAPÍTULO 05: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_V = '#5aa8f5';   // velocidade
const COR_F = '#ff453a';   // força/aceleração resultante
const COR_A = '#ff9f0a';   // aceleração (g)

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) {
  if (!isFinite(n)) return n > 0 ? '∞' : (n < 0 ? '-∞' : '—');
  return n.toFixed(casas).replace('.', ',');
}
function fmtCientifico(n) {
  if (n === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(n)));
  const mant = n / Math.pow(10, exp);
  return fmt(mant, 2) + '×10' + String(exp).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
}

function escalaVetor(mag, ref, basePx) {
  if (Math.abs(mag) <= 1e-12) return 0;
  return clamp(basePx * Math.cbrt(Math.abs(mag) / ref), 12, 70);
}

// Melhoria 3 (glow): shadowBlur na cor do próprio vetor — destaca F/v sobre a
// trilha sem mudar espessura/cor base (decisão da espec: "pouco destaque").
function seta(ctx, x0, y0, x1, y1, cor, espessura, tracejado, glow) {
  if (Math.hypot(x1 - x0, y1 - y0) < 1) return;
  const ang = Math.atan2(y1 - y0, x1 - x0), abertura = 0.42, pontaLen = 7;
  ctx.save();
  if (glow) { ctx.shadowColor = cor; ctx.shadowBlur = 8; }
  ctx.strokeStyle = cor; ctx.lineWidth = espessura; ctx.lineCap = 'round';
  ctx.setLineDash(tracejado ? [5, 4] : []);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x1 - pontaLen * Math.cos(ang - abertura), y1 - pontaLen * Math.sin(ang - abertura));
  ctx.moveTo(x1, y1); ctx.lineTo(x1 - pontaLen * Math.cos(ang + abertura), y1 - pontaLen * Math.sin(ang + abertura));
  ctx.stroke();
  ctx.restore();
}

// Ângulo entre dois vetores 2D (0=paralelos, π=antiparalelos) — usado só para
// decidir se os rótulos de F e v precisam de mais distância (melhoria 3).
function anguloEntre(ax, ay, bx, by) {
  const magA = Math.hypot(ax, ay), magB = Math.hypot(bx, by);
  if (magA < 1e-12 || magB < 1e-12) return Math.PI / 2;
  return Math.acos(clamp((ax * bx + ay * by) / (magA * magB), -1, 1));
}
console.assert(Math.abs(anguloEntre(1, 0, 1, 0)) < 1e-9, 'vetores paralelos devem dar ângulo 0');
console.assert(Math.abs(anguloEntre(1, 0, -1, 0) - Math.PI) < 1e-9, 'vetores opostos devem dar ângulo π');

function rotuloVetor(ctx, texto, x0, y0, x1, y1, deslocPx, cor, fracPos) {
  const f = fracPos == null ? 0.72 : fracPos;
  const mx = x0 + (x1 - x0) * f, my = y0 + (y1 - y0) * f;
  const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const px = mx + Math.cos(ang) * deslocPx, py = my + Math.sin(ang) * deslocPx;
  ctx.save();
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(texto, px, py);
  ctx.fillStyle = cor || '#eef3f6';
  ctx.fillText(texto, px, py);
  ctx.restore();
}

// --------------------------------------------------------
// CAPÍTULO 05b: CAMPO DE ESTRELAS ESTÁTICO (seed fixa, custo mínimo)
// --------------------------------------------------------
// PRNG determinístico (mulberry32) — mesma seed sempre gera o mesmo céu, sem
// precisar guardar um bitmap: ~70 pontos recalculados por frame é barato.
function gerarEstrelas(n, seed) {
  let s = seed >>> 0;
  function rand() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const out = [];
  for (let i = 0; i < n; i++) out.push({ x: rand(), y: rand(), r: rand() < 0.75 ? 0.6 : 1.3, a: 0.25 + rand() * 0.45 });
  return out;
}
const ESTRELAS = gerarEstrelas(70, 1234567);
console.assert(ESTRELAS.length === 70 && ESTRELAS.every((e) => e.x >= 0 && e.x <= 1 && e.y >= 0 && e.y <= 1), 'estrelas fora do intervalo [0,1]');

function desenharEstrelas(ctx, w, h) {
  ctx.save();
  ESTRELAS.forEach((e) => {
    ctx.globalAlpha = e.a;
    ctx.fillStyle = '#eef3f6';
    ctx.beginPath(); ctx.arc(e.x * w, e.y * h, e.r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}

// --------------------------------------------------------
// CAPÍTULO 06: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Sub-modo">
      <div class="ds-segmented" role="tablist" aria-label="Sub-modo">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="orbita">Órbita</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="peso">Peso / medir G</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="tunel">Túnel</button>
      </div>
    </div>
    <main class="lab-stage" id="grvPalco">
      <canvas id="grvTela" tabindex="0" role="img" aria-label="Cena de gravitação: órbita, peso noutro mundo ou túnel pelo centro da Terra."></canvas>
      <p class="lab-hint" id="grvDica" aria-live="polite">Arraste a ponta do vetor para mirar</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="grvCardOrbita">
        <h2>Órbita</h2>
        <div class="ds-segmented" role="tablist" aria-label="Corpo central">
          <button class="ds-segment is-active" type="button" data-corpo="terra">Terra</button>
          <button class="ds-segment" type="button" data-corpo="lua">Lua</button>
          <button class="ds-segment" type="button" data-corpo="sol">Sol</button>
          <button class="ds-segment" type="button" data-corpo="buraco">Buraco negro</button>
        </div>
        <div class="lab-row"><span class="lab-key" id="grvRotuloR0">r₀</span><output id="grvOR0">—</output></div>
        <input class="ds-range" id="grvR0" type="range" min="1.05" max="8" step="0.05" value="1.3">
        <div class="lab-row"><span class="lab-key">v₀</span><output id="grvOV0">—</output></div>
        <input class="ds-range" id="grvV0" type="range" min="0" max="2" step="0.01" value="1">
        <div class="lab-row"><span class="lab-key">φ (ângulo c/ tangente)</span><output id="grvOPhi">0°</output></div>
        <input class="ds-range" id="grvPhi" type="range" min="-89" max="89" step="1" value="0">
      </section>

      <section class="lab-card" id="grvCardPeso" hidden>
        <h2>Peso noutro mundo</h2>
        <label class="lab-row" for="grvPlaneta"><span class="lab-key">Planeta</span></label>
        <select class="ds-select" id="grvPlaneta"></select>
        <div class="lab-row"><span class="lab-key">altitude h</span><output id="grvOAlt">0 km</output></div>
        <input class="ds-range" id="grvAlt" type="range" min="0" max="3" step="0.01" value="0">
        <div class="lab-row"><span class="lab-key">g(h)</span><output id="grvGCalc">—</output></div>
        <h2>Balança de torção (Cavendish)</h2>
        <div class="lab-row"><span class="lab-key">m₁</span><output id="grvOM1">1,0 kg</output></div>
        <input class="ds-range" id="grvM1" type="range" min="0.1" max="2" step="0.1" value="1">
        <div class="lab-row"><span class="lab-key">m₂</span><output id="grvOM2">1,0 kg</output></div>
        <input class="ds-range" id="grvM2" type="range" min="0.1" max="2" step="0.1" value="1">
        <div class="lab-row"><span class="lab-key">d</span><output id="grvOD">0,30 m</output></div>
        <input class="ds-range" id="grvD" type="range" min="0.2" max="0.5" step="0.01" value="0.3">
        <div class="lab-row"><span class="lab-key">F</span><output id="grvFCav">—</output></div>
      </section>

      <section class="lab-card" id="grvCardTunel" hidden>
        <h2>Dentro da esfera</h2>
        <div class="lab-row"><span class="lab-key">r (em R)</span><output id="grvOR">1,00 R</output></div>
        <input class="ds-range" id="grvR" type="range" min="0" max="3" step="0.01" value="1">
        <canvas id="grvSpark" aria-hidden="true" style="width:100%;height:60px;display:block;"></canvas>
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row" id="grvLinhaNum"><span class="lab-key" id="grvRotuloNum">numérico</span><output id="grvNum">—</output></div>
        <div class="lab-row" id="grvLinhaAn"><span class="lab-key" id="grvRotuloAn">fechado</span><output id="grvAn">—</output></div>
        <div class="lab-row">
          <span class="lab-key" id="grvRotuloErro">erro</span>
          <span class="fis-par"><output id="grvErro">—</output><span class="ds-pill is-ok" id="grvPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="grvEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Mesma receita de layout responsivo de plano-atrito-mola.js/forcas.js —
  // sem isto o painel transborda por baixo do palco no container genérico.
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayout() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const tela = container.querySelector('#grvTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#grvPalco');
  const dica = container.querySelector('#grvDica');
  const estadoEl = container.querySelector('#grvEstado');

  const abasSub = container.querySelectorAll('[data-sub]');
  const cardOrbita = container.querySelector('#grvCardOrbita');
  const cardPeso = container.querySelector('#grvCardPeso');
  const cardTunel = container.querySelector('#grvCardTunel');

  const rotuloNum = container.querySelector('#grvRotuloNum');
  const rotuloAn = container.querySelector('#grvRotuloAn');
  const oNum = container.querySelector('#grvNum');
  const oAn = container.querySelector('#grvAn');
  const oErro = container.querySelector('#grvErro');
  const pill = container.querySelector('#grvPill');
  const rotuloErro = container.querySelector('#grvRotuloErro');

  let sub = 'orbita'; // 'orbita' | 'peso' | 'tunel'
  let estado = 'Configurando';
  let pausado = false;

  // --------------------------------------------------------
  // CAPÍTULO 07: SUB-MODO A — ESTADO E CONTROLES
  // --------------------------------------------------------
  const abasCorpo = container.querySelectorAll('[data-corpo]');
  const rotuloR0 = container.querySelector('#grvRotuloR0');
  const r0R = container.querySelector('#grvR0'), oR0 = container.querySelector('#grvOR0');
  const v0R = container.querySelector('#grvV0'), oV0 = container.querySelector('#grvOV0');
  const phiR = container.querySelector('#grvPhi'), oPhi = container.querySelector('#grvOPhi');

  let corpoId = 'terra';
  let voo = null; // { x, y, vx, vy, trilha:[], params, classe, periodoMedido }

  function corpoAtual() { return CORPOS[corpoId]; }
  function GMAtual() { return G * corpoAtual().M; }
  function r0Metros() { return parseFloat(r0R.value) * corpoAtual().R; }
  function v0Metros() { return parseFloat(v0R.value) * vCircular(r0Metros(), GMAtual()); }
  function phiRad() { return parseFloat(phiR.value) * Math.PI / 180; }

  abasCorpo.forEach((b) => b.addEventListener('click', () => {
    corpoId = b.dataset.corpo;
    abasCorpo.forEach((x) => { const a = x === b; x.classList.toggle('is-active', a); });
    rotuloR0.textContent = corpoId === 'buraco' ? 'r₀ (R = raio de Schwarzschild)' : 'r₀ (em raios)';
    reiniciar();
  }));

  r0R.addEventListener('input', () => { atualizarLeiturasOrbita(); if (!voo) desenhar(); });
  v0R.addEventListener('input', () => { atualizarLeiturasOrbita(); if (!voo) desenhar(); });
  phiR.addEventListener('input', () => { oPhi.textContent = phiR.value + '°'; atualizarLeiturasOrbita(); if (!voo) desenhar(); });

  // Painel padrão Rodar/Pausar/Parar + leitura/gráfico/CSV (espec: todo
  // sub-modo com simulação acontecendo). Substitui o antigo botão solto
  // "Lançar" — Rodar já lança, e Retomar reaproveita o mesmo botão pausado.
  const painelOrbita = montarPainelSimulacao(cardOrbita, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'r', rotulo: 'r', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'e', rotulo: 'E', unidade: 'J/kg' },
    ],
    seriesGrafico: [{ chave: 'r', cor: COR_F }, { chave: 'v', cor: COR_V }],
    nomeArquivo: 'gravitacao-orbita',
    aoRodar() {
      if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; }
      if (!voo) lancarOrbita();
    },
    aoPausar(p) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; },
    aoParar() { reiniciar(); },
  });

  function lancarOrbita() {
    const r0 = r0Metros(), v0 = v0Metros(), phi = phiRad(), GM = GMAtual();
    const params = parametrosOrbita(r0, v0, phi, GM);
    const classe = classificarOrbita(params, corpoAtual().R);
    voo = {
      x: r0, y: 0,
      vx: v0 * Math.sin(phi), vy: v0 * Math.cos(phi),
      trilha: [], params, classe, t: 0,
      periodoMedido: isFinite(params.T) ? medirPeriodoOrbita(r0, v0, phi, GM, Math.max(params.T / 4000, 1e-3), 400000) : NaN,
      colidiu: false, escapou: false,
    };
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = classe + ' — Espaço pausa, R reinicia';
    painelOrbita.definirEstado('rodando');
    painelOrbita.registrarPonto({ t: 0, r: r0, v: v0, e: params.E }, true);
  }

  function atualizarLeiturasOrbita() {
    rotuloErro.textContent = 'erro';
    oR0.textContent = fmt(parseFloat(r0R.value), 2) + ' R';
    oV0.textContent = fmt(parseFloat(v0R.value), 2) + ' v_c';
    if (!voo) {
      const params = parametrosOrbita(r0Metros(), v0Metros(), phiRad(), GMAtual());
      const classe = classificarOrbita(params, corpoAtual().R);
      rotuloNum.textContent = 'classificação'; rotuloAn.textContent = 'E específica';
      oNum.textContent = classe; oAn.textContent = fmtCientifico(params.E) + ' J/kg';
      oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
    } else if (voo.colidiu || voo.escapou) {
      // trajetória não é periódica (colidiu com a superfície ou escapou) —
      // comparar com T=2π√(a³/GM) não faz sentido (bug corrigido: o painel
      // continuava validando "Confere" um período que nunca se completou).
      rotuloNum.textContent = 'T (órbita rompida)'; rotuloAn.textContent = 'T=2π√(a³/GM)';
      oNum.textContent = voo.colidiu ? 'Colidiu' : 'Escapou';
      oAn.textContent = 'não aplicável';
      oErro.textContent = '—'; pill.className = 'ds-pill is-wait'; pill.textContent = 'N/A';
    } else {
      rotuloNum.textContent = 'T medido'; rotuloAn.textContent = 'T=2π√(a³/GM)';
      const Efechada = voo.params.E;
      const Enum = energiaEspecificaOrbita(voo, GMAtual());
      if (isFinite(voo.params.T)) {
        oNum.textContent = fmt(voo.periodoMedido / 60, 2) + ' min';
        oAn.textContent = fmt(voo.params.T / 60, 2) + ' min';
        const erroT = Math.abs(voo.periodoMedido - voo.params.T) / voo.params.T;
        const erroE = Math.abs(Enum - Efechada) / Math.max(1e-30, Math.abs(Efechada));
        const erro = Math.max(erroT, erroE);
        oErro.textContent = (erro * 100).toFixed(2) + ' %';
        const ok = erroT < 0.005 && erroE < 0.001;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pill.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        oNum.textContent = '—'; oAn.textContent = '∞ (não fechada)';
        oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = voo.classe;
      }
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: SUB-MODO A — ARRASTAR A PONTA DO VETOR (v0+ângulo)
  // --------------------------------------------------------
  let escalaMundoA = 1; // m por px, recalculada a cada desenho
  let arrastandoVetor = false;

  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  function pontaVetorPx() {
    const cx = tela.clientWidth / 2, cy = tela.clientHeight / 2;
    const r0px = r0Metros() / escalaMundoA;
    const bx = cx + r0px, by = cy; // corpo de prova inicial sempre no eixo +x
    const phi = phiRad(), v0 = v0Metros();
    const vMagRef = vCircular(r0Metros(), GMAtual());
    const comp = escalaVetor(v0, vMagRef, 30) + 14;
    // v decomposta em radial (+x) e tangencial (-y na tela, pois tela cresce p/ baixo
    // e tangencial "prógrado" sobe visualmente)
    const vrDir = Math.sin(phi), vtDir = Math.cos(phi);
    return { x: bx + vrDir * comp, y: by - vtDir * comp, bx, by };
  }

  tela.addEventListener('pointerdown', (e) => {
    if (sub !== 'orbita' || voo) return;
    const p = posPointer(e), tip = pontaVetorPx();
    if (Math.hypot(p.x - tip.x, p.y - tip.y) < 20) { arrastandoVetor = true; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastandoVetor) return;
    const p = posPointer(e), tip = pontaVetorPx();
    const dx = p.x - tip.bx, dy = tip.by - p.y; // dy>0 = tangencial prógrado
    const vMagRef = vCircular(r0Metros(), GMAtual());
    const vMagPx = Math.hypot(dx, dy);
    const v0 = clamp((vMagPx / 30) ** 3 * vMagRef, 0, 2 * vMagRef);
    const phi = clamp(Math.atan2(dx, dy), -89 * Math.PI / 180, 89 * Math.PI / 180);
    v0R.value = String(clamp(v0 / vMagRef, 0, 2));
    phiR.value = String(Math.round(phi * 180 / Math.PI));
    oPhi.textContent = phiR.value + '°';
    atualizarLeiturasOrbita();
    desenhar();
  });
  function soltarArrastoVetor() { arrastandoVetor = false; }
  tela.addEventListener('pointerup', soltarArrastoVetor);
  tela.addEventListener('pointercancel', soltarArrastoVetor);

  // --------------------------------------------------------
  // CAPÍTULO 09: SUB-MODO B — ESTADO E CONTROLES
  // --------------------------------------------------------
  const selPlaneta = container.querySelector('#grvPlaneta');
  PLANETAS.forEach((p, i) => {
    const op = document.createElement('option');
    op.value = String(i); op.textContent = p.nome;
    selPlaneta.appendChild(op);
  });
  selPlaneta.value = '2'; // Terra

  const altR = container.querySelector('#grvAlt'), oAlt = container.querySelector('#grvOAlt');
  const gCalcEl = container.querySelector('#grvGCalc');
  const m1R = container.querySelector('#grvM1'), oM1 = container.querySelector('#grvOM1');
  const m2R = container.querySelector('#grvM2'), oM2 = container.querySelector('#grvOM2');
  const dR = container.querySelector('#grvD'), oD = container.querySelector('#grvOD');
  const fCavEl = container.querySelector('#grvFCav');

  function planetaAtual() { return PLANETAS[parseInt(selPlaneta.value, 10)]; }
  function altMetros() { return parseFloat(altR.value) * planetaAtual().R; }

  function atualizarLeiturasPeso() {
    const p = planetaAtual();
    oAlt.textContent = fmt(altMetros() / 1000, 0) + ' km';
    const g = gAltitude(p.g0, p.R, altMetros());
    gCalcEl.textContent = fmt(g, 3) + ' m/s²';
    oM1.textContent = fmt(parseFloat(m1R.value), 1) + ' kg';
    oM2.textContent = fmt(parseFloat(m2R.value), 1) + ' kg';
    oD.textContent = fmt(parseFloat(dR.value), 2) + ' m';
    const F = forcaCavendish(parseFloat(m1R.value), parseFloat(m2R.value), parseFloat(dR.value));
    fCavEl.textContent = fmtCientifico(F) + ' N  (' + fmtCientifico(paraKgf(F)) + ' kgf)';

    rotuloNum.textContent = 'g(h) calculado'; rotuloAn.textContent = 'g₀ de superfície';
    oNum.textContent = fmt(g, 3) + ' m/s²'; oAn.textContent = fmt(p.g0, 3) + ' m/s²';
    // Isto não é um erro de cálculo (não há nada "divergindo") — é a
    // variação natural de g com a altitude, prevista pela própria fórmula.
    // Bug corrigido: reaproveitar o selo verde "Confere" aqui era enganoso
    // (ex. h máxima chegava a 93,75% de "erro" e ainda mostrava "Confere").
    const variacao = altMetros() === 0 ? 0 : Math.abs(g - p.g0) / p.g0;
    rotuloErro.textContent = 'variação de g';
    oErro.textContent = (variacao * 100).toFixed(2) + ' %';
    pill.className = 'ds-pill is-wait'; pill.textContent = 'informativo';
  }
  [selPlaneta, altR, m1R, m2R, dR].forEach((el) => el.addEventListener('input', () => { atualizarLeiturasPeso(); desenhar(); }));

  // --------------------------------------------------------
  // CAPÍTULO 10: SUB-MODO C — ESTADO E CONTROLES
  // --------------------------------------------------------
  const rR = container.querySelector('#grvR'), oR = container.querySelector('#grvOR');
  const spark = container.querySelector('#grvSpark');
  let tunelVoo = null; // { t, omega }

  function GMTerraFixa() { return G * CORPOS.terra.M; }
  function RTerraFixa() { return CORPOS.terra.R; }
  function gRaio(rNorm) {
    const r = rNorm * RTerraFixa(), R = RTerraFixa(), GM = GMTerraFixa();
    return r >= R ? gForaEsfera(GM, r) : gDentroMacica(GM, R, r);
  }

  rR.addEventListener('input', () => { oR.textContent = fmt(parseFloat(rR.value), 2) + ' R'; atualizarLeiturasTunel(); desenharSpark(); });

  // T_túnel real é ~84min (Terra) — em tempo de parede isso "parece"
  // travado (bug corrigido: a posição realmente mudava, só que imperceptível
  // em 10s de animação). Comprime o período inteiro em ~9s de animação.
  const DURACAO_ANIM_TUNEL = 9;
  function cairNoTunel() {
    const omega = omegaTunel(GMTerraFixa(), RTerraFixa());
    const periodo = 2 * Math.PI / omega;
    tunelVoo = { t: 0, omega, fatorTempo: periodo / DURACAO_ANIM_TUNEL, trilha: [] };
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = 'Caindo pelo túnel — Espaço pausa, R reinicia';
    painelTunel.definirEstado('rodando');
    painelTunel.registrarPonto({ t: 0, x: RTerraFixa(), v: 0 }, true);
  }

  // Painel padrão Rodar/Pausar/Parar — substitui o antigo botão solto
  // "Cair no túnel"; o movimento é periódico (nunca "termina" sozinho),
  // então Parar é sempre manual aqui.
  const painelTunel = montarPainelSimulacao(cardTunel, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
    ],
    seriesGrafico: [{ chave: 'x', cor: COR_F }, { chave: 'v', cor: COR_V }],
    nomeArquivo: 'gravitacao-tunel',
    aoRodar() {
      if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; }
      if (!tunelVoo) cairNoTunel();
    },
    aoPausar(p) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; },
    aoParar() { reiniciar(); },
  });

  function atualizarLeiturasTunel() {
    rotuloErro.textContent = 'erro';
    const GM = GMTerraFixa(), R = RTerraFixa();
    rotuloNum.textContent = 'T túnel'; rotuloAn.textContent = 'T órbita rasante';
    const tTunel = periodoTunel(GM, R), tOrbita = periodoOrbitaRasante(GM, R);
    oNum.textContent = fmt(tTunel / 60, 2) + ' min'; oAn.textContent = fmt(tOrbita / 60, 2) + ' min';
    const erro = Math.abs(tTunel - tOrbita) / tOrbita;
    oErro.textContent = (erro * 100).toFixed(4) + ' %';
    pill.className = 'ds-pill ' + (erro < 0.001 ? 'is-ok' : 'is-wait');
    pill.textContent = erro < 0.001 ? 'Confere' : 'Divergindo';
  }

  function desenharSpark() {
    const dpr = window.devicePixelRatio || 1;
    const w = spark.clientWidth || 260, h = spark.clientHeight || 60;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (spark.width !== pw || spark.height !== ph) { spark.width = pw; spark.height = ph; }
    const g = spark.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const gMax = gRaio(1); // pico em r=R
    g.strokeStyle = COR_A; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const rNorm = (i / 120) * 3;
      const px = (i / 120) * w, py = h - (gRaio(rNorm) / gMax) * (h * 0.85) - 4;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    // marcador da posição atual
    const rAtual = tunelVoo ? Math.abs(posicaoTunel(RTerraFixa(), tunelVoo.omega, tunelVoo.t)) / RTerraFixa() : parseFloat(rR.value);
    const mx = clamp((rAtual / 3) * w, 0, w);
    g.strokeStyle = 'rgba(234,244,255,0.6)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(mx, 0); g.lineTo(mx, h); g.stroke();
  }

  // --------------------------------------------------------
  // CAPÍTULO 11: TROCA DE SUB-MODO E TECLADO
  // --------------------------------------------------------
  function selecionarSub(novo) {
    sub = novo;
    abasSub.forEach((b) => {
      const ativo = b.dataset.sub === sub;
      b.classList.toggle('is-active', ativo); b.setAttribute('aria-selected', String(ativo));
    });
    cardOrbita.hidden = sub !== 'orbita';
    cardPeso.hidden = sub !== 'peso';
    cardTunel.hidden = sub !== 'tunel';
    reiniciar();
  }
  abasSub.forEach((b) => b.addEventListener('click', () => selecionarSub(b.dataset.sub)));

  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado; estado = pausado ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado;
    if (sub === 'orbita') painelOrbita.definirEstado(pausado ? 'pausado' : 'rodando');
    else if (sub === 'tunel') painelTunel.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    voo = null; tunelVoo = null; arrastandoVetor = false; pausado = false;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = sub === 'orbita' ? 'Arraste a ponta do vetor para mirar'
      : sub === 'peso' ? 'Escolha o planeta e a altitude'
      : 'Ajuste r e caia no túnel';
    painelOrbita.definirEstado('parado');
    painelTunel.definirEstado('parado');
    atualizarLeituras();
    desenhar();
  }
  function acaoPrincipal() {
    if (sub === 'orbita' && !voo) lancarOrbita();
    else if (sub === 'tunel' && !tunelVoo) cairNoTunel();
  }
  function onKeydown(e) {
    const alvo = document.activeElement;
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName) && alvo !== tela) return;
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter') { acaoPrincipal(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  function atualizarLeituras() {
    if (sub === 'orbita') atualizarLeiturasOrbita();
    else if (sub === 'peso') atualizarLeiturasPeso();
    else atualizarLeiturasTunel();
  }

  // --------------------------------------------------------
  // CAPÍTULO 12: DESENHO DO PALCO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharOrbita() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const cx = w / 2, cy = h / 2;
    const r0 = r0Metros();
    const apoapsisEstimada = voo && isFinite(voo.params.a) ? voo.params.a * (1 + voo.params.e) : r0;
    const raioMundo = Math.max(r0, apoapsisEstimada, corpoAtual().R * 1.4) * 1.25;
    escalaMundoA = raioMundo / (Math.min(w, h) / 2 - 20);

    // melhoria 4: céu de fundo antes de tudo (fica atrás do corpo e da trilha)
    desenharEstrelas(ctx, w, h);

    // melhoria 1: halo externo (Sol/buraco negro) + terminador dia/noite
    const Rpx = clamp(corpoAtual().R / escalaMundoA, 3, 40);
    if (corpoId === 'sol' || corpoId === 'buraco') {
      ctx.save();
      ctx.shadowColor = corpoId === 'sol' ? 'rgba(255,214,120,0.9)' : 'rgba(150,80,255,0.55)';
      ctx.shadowBlur = Rpx * (corpoId === 'sol' ? 1.4 : 1.1);
      ctx.fillStyle = corpoId === 'sol' ? 'rgba(255,214,120,0.18)' : 'rgba(80,40,140,0.22)';
      ctx.beginPath(); ctx.arc(cx, cy, Rpx * 1.15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // gradiente deslocado do centro (luz vindo de cima-esquerda) simula o
    // terminador luz/sombra sem precisar de textura/imagem (espec cap.1).
    const grad = ctx.createRadialGradient(cx - Rpx * 0.4, cy - Rpx * 0.4, Rpx * 0.05, cx, cy, Rpx);
    if (corpoId === 'buraco') {
      grad.addColorStop(0, '#2a1840'); grad.addColorStop(0.5, '#140a24'); grad.addColorStop(1, '#030106');
    } else if (corpoId === 'sol') {
      grad.addColorStop(0, '#fff8e6'); grad.addColorStop(0.45, '#ffd678'); grad.addColorStop(0.8, '#ff9d3c'); grad.addColorStop(1, '#8a3a0c');
    } else {
      grad.addColorStop(0, '#fff4da'); grad.addColorStop(0.45, '#cfe3ec'); grad.addColorStop(0.75, '#83a8ba'); grad.addColorStop(1, '#17222b');
    }
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(cx, cy, Rpx, 0, Math.PI * 2); ctx.fill();

    if (voo) {
      // melhoria 2: trilha em baldes de opacidade crescente (mais opaco perto
      // da posição atual, esmaecendo para trás) — mesmo custo O(n), só mais
      // chamadas de stroke (14 em vez de 1).
      const nTr = voo.trilha.length;
      if (nTr > 1) {
        const baldes = 14;
        for (let b = 0; b < baldes; b++) {
          const ini = Math.floor((b / baldes) * (nTr - 1));
          const fim = Math.floor(((b + 1) / baldes) * (nTr - 1));
          if (fim <= ini) continue;
          const alpha = 0.05 + 0.5 * ((b + 1) / baldes);
          ctx.strokeStyle = `rgba(169,211,255,${alpha.toFixed(3)})`; ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = ini; i <= fim; i++) {
            const p = voo.trilha[i];
            const px = cx + p.x / escalaMundoA, py = cy - p.y / escalaMundoA;
            if (i === ini) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }

      const bx = cx + voo.x / escalaMundoA, by = cy - voo.y / escalaMundoA;
      ctx.fillStyle = '#eef3f6'; ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();

      const r = Math.hypot(voo.x, voo.y);
      const Fmag = GMAtual() / (r * r); // por kg
      const refF = GMAtual() / (r0 * r0);
      const lenF = escalaVetor(Fmag, refF, 26);
      const vMag = Math.hypot(voo.vx, voo.vy);
      const refV = vCircular(r0, GMAtual());
      const lenV = escalaVetor(vMag, refV, 26);
      // melhoria 3: quando F e v ficam quase alinhados (ou opostos), os dois
      // rótulos tendem a colidir — afasta o deslocamento e escalona a posição
      // ao longo da seta para abrir espaço entre eles.
      let fx, fy, vx, vy;
      if (lenF > 0) { fx = -voo.x / r; fy = -voo.y / r; }
      if (lenV > 0) { vx = voo.vx / vMag; vy = voo.vy / vMag; }
      const quaseAlinhados = lenF > 0 && lenV > 0 && (() => { const a = anguloEntre(fx, fy, vx, vy); return a < 0.3 || a > Math.PI - 0.3; })();
      if (lenF > 0) {
        seta(ctx, bx, by, bx + fx * lenF, by - fy * lenF, COR_F, 2.2, false, true);
        rotuloVetor(ctx, 'F', bx, by, bx + fx * lenF, by - fy * lenF, quaseAlinhados ? 16 : 10, COR_F, 0.78);
      }
      if (lenV > 0) {
        seta(ctx, bx, by, bx + vx * lenV, by - vy * lenV, COR_V, 1.8, false, true);
        rotuloVetor(ctx, 'v', bx, by, bx + vx * lenV, by - vy * lenV, quaseAlinhados ? -16 : -10, COR_V, quaseAlinhados ? 0.58 : 0.72);
      }

      ctx.save();
      ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(cx - 44, 8, 88, 20);
      ctx.fillStyle = '#eef3f6'; ctx.fillText(voo.classe, cx, 18);
      ctx.restore();
    } else {
      // vetor de mira (tracejado, Configurando) + corpo de prova
      const tip = pontaVetorPx();
      ctx.fillStyle = '#eef3f6'; ctx.beginPath(); ctx.arc(tip.bx, tip.by, 4, 0, Math.PI * 2); ctx.fill();
      seta(ctx, tip.bx, tip.by, tip.x, tip.y, COR_V, 1.8, true, true);
      rotuloVetor(ctx, 'v₀', tip.bx, tip.by, tip.x, tip.y, 10, COR_V);
    }

    ctx.save();
    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, h - 24, 90, 20);
    ctx.fillStyle = COR_F; ctx.fillText('● F', 14, h - 14);
    ctx.fillStyle = COR_V; ctx.fillText('● v', 54, h - 14);
    ctx.restore();
  }

  function desenharPeso() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const p = planetaAtual();
    // chão erguido (90px, não 50px): dá folga para o vetor g e seu rótulo
    // não nascerem atrás da faixa de dica (.lab-hint, fixada no rodapé) quando h=0.
    const solo = h - 90;
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, solo); ctx.lineTo(w - 20, solo); ctx.stroke();

    const hNorm = clamp(parseFloat(altR.value), 0, 3);
    const altPx = hNorm * 90;
    const bx = w / 2, by = solo - 16 - altPx;
    ctx.fillStyle = '#5aa8f5'; ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();

    const g = gAltitude(p.g0, p.R, altMetros());
    const lenG = escalaVetor(g, p.g0, 30);
    if (lenG > 0) {
      seta(ctx, bx, by, bx, by + lenG, COR_A, 1.4, false, true);
      rotuloVetor(ctx, 'g = ' + fmt(g, 2) + ' m/s²', bx, by, bx, by + lenG, 10, COR_A);
    }
    ctx.save();
    ctx.font = '600 12px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#eef3f6'; ctx.fillText(p.nome, bx, 20);
    ctx.restore();
  }

  function desenharTunel() {
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    const R = RTerraFixa();
    const raioPx = Math.min(w, h) * 0.35;

    // melhoria 5: corte transversal real — 3 arcos concêntricos (crosta,
    // manto, núcleo; proporções aproximadas, só para leitura visual — a
    // física do sub-modo C continua esfera maciça homogênea, sem camadas).
    const camadas = [
      { frac: 1.00, cor: 'rgba(169,211,255,0.30)', largura: 1.6 },
      { frac: 0.75, cor: 'rgba(255,159,10,0.28)', largura: 1.6 },
      { frac: 0.35, cor: 'rgba(255,90,60,0.38)', largura: 2.4 },
    ];
    camadas.forEach((c) => {
      ctx.strokeStyle = c.cor; ctx.lineWidth = c.largura;
      ctx.beginPath(); ctx.arc(w / 2, meio, raioPx * c.frac, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w / 2 - raioPx, meio); ctx.lineTo(w / 2 + raioPx, meio); ctx.stroke();

    // rastro de poeira do corpo de prova, mesmo padrão de fade do sub-modo A
    if (tunelVoo && tunelVoo.trilha.length > 1) {
      const trilha = tunelVoo.trilha, n = trilha.length;
      for (let i = 1; i < n; i++) {
        const alpha = 0.04 + 0.35 * (i / n);
        const x0 = w / 2 + clamp(trilha[i - 1], -1.4, 1.4) * raioPx;
        const x1 = w / 2 + clamp(trilha[i], -1.4, 1.4) * raioPx;
        ctx.strokeStyle = `rgba(234,244,255,${alpha.toFixed(3)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x0, meio); ctx.lineTo(x1, meio); ctx.stroke();
      }
    }

    const rNorm = tunelVoo ? posicaoTunel(R, tunelVoo.omega, tunelVoo.t) / R : parseFloat(rR.value);
    const bx = w / 2 + clamp(rNorm, -1.4, 1.4) * raioPx;
    ctx.save(); ctx.shadowColor = '#eef3f6'; ctx.shadowBlur = 6;
    ctx.fillStyle = '#eef3f6'; ctx.beginPath(); ctx.arc(bx, meio, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (sub === 'orbita') desenharOrbita();
    else if (sub === 'peso') desenharPeso();
    else desenharTunel();
    ctx.restore();
    if (sub === 'tunel') desenharSpark();
  }

  // --------------------------------------------------------
  // CAPÍTULO 13: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (estado === 'Rodando' && !pausado) {
      if (sub === 'orbita' && voo && !voo.colidiu && !voo.escapou) {
        const GM = GMAtual();
        const dtSim = isFinite(voo.params.T) ? Math.max(voo.params.T / 1800, 1e-6) : Math.max(r0Metros() / vCircular(r0Metros(), GM) / 600, 1e-6);
        const passosPorFrame = Math.max(1, Math.round(dt / dtSim));
        for (let i = 0; i < passosPorFrame; i++) {
          const n = passoOrbita(voo, GM, dtSim);
          voo.x = n.x; voo.y = n.y; voo.vx = n.vx; voo.vy = n.vy; voo.t += dtSim;
          voo.trilha.push({ x: voo.x, y: voo.y });
          if (voo.trilha.length > 1500) voo.trilha.shift();
          const r = Math.hypot(voo.x, voo.y);
          if (r <= corpoAtual().R) { voo.colidiu = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Colidiu — R reinicia'; break; }
          if (r > r0Metros() * 50) { voo.escapou = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Escapou — R reinicia'; break; }
        }
        const rAtual = Math.hypot(voo.x, voo.y), vAtual = Math.hypot(voo.vx, voo.vy);
        const forcar = voo.colidiu || voo.escapou;
        painelOrbita.registrarPonto({ t: voo.t, r: rAtual, v: vAtual, e: energiaEspecificaOrbita(voo, GM) }, forcar);
        if (forcar) painelOrbita.definirEstado('parado');
      } else if (sub === 'tunel' && tunelVoo) {
        tunelVoo.t += dt * tunelVoo.fatorTempo;
        // melhoria 5: guarda o rastro (posição normalizada) para o "fio de
        // poeira" desenhado no corte transversal.
        tunelVoo.trilha.push(posicaoTunel(RTerraFixa(), tunelVoo.omega, tunelVoo.t) / RTerraFixa());
        if (tunelVoo.trilha.length > 300) tunelVoo.trilha.shift();
        const R = RTerraFixa();
        painelTunel.registrarPonto({
          t: tunelVoo.t,
          x: posicaoTunel(R, tunelVoo.omega, tunelVoo.t),
          v: velocidadeTunel(R, tunelVoo.omega, tunelVoo.t),
        });
      }
    }

    atualizarLeituras();
    desenhar();
  }

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);

  ajustarLayout();
  reiniciar();
  raf = requestAnimationFrame(passo);

  function destruir() {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('keydown', onKeydown);
    container.innerHTML = '';
  }

  return { destruir };
}
