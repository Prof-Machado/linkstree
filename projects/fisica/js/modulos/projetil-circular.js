// ============================================================
// FÍSICA — Mecânica · Projétil/Circular
// Dois sub-modos (abas internas): lançamento de projétil (cap. 3)
// e movimento circular uniforme. Fórmula fechada é a fonte da
// verdade (shortcut: nunca integramos por Euler aqui — como o
// trajeto tem solução exata, animar com a fórmula é mais simples
// e nunca diverge; upgrade só seria preciso se um dia entrasse
// resistência do ar, que tira a solução fechada).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

const G = 9.8; // m/s², fonte: valor-padrão didático (igual Linha)

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — Projétil
// --------------------------------------------------------
function projPos(x0, y0, v0, thetaRad, t) {
  const vx = v0 * Math.cos(thetaRad);
  const vy0 = v0 * Math.sin(thetaRad);
  return {
    x: x0 + vx * t,
    y: y0 + vy0 * t - 0.5 * G * t * t,
    vx: vx,
    vy: vy0 - G * t,
  };
}

// Tempo até y=0 (chão), resolvendo -½g t² + v0·senθ·t + y0 = 0.
// y0 e v0 sempre ≥0 aqui, então há sempre uma raiz futura válida.
function projTempoQueda(y0, v0, thetaRad) {
  const a = -0.5 * G, b = v0 * Math.sin(thetaRad), c = y0;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return 0; // nunca acontece com y0≥0, mas trava em vez de NaN
  const raiz = Math.sqrt(disc);
  return Math.max((-b - raiz) / (2 * a), (-b + raiz) / (2 * a));
}

function projAlcance(x0, y0, v0, thetaRad) {
  const t = projTempoQueda(y0, v0, thetaRad);
  return projPos(x0, y0, v0, thetaRad, t).x - x0;
}

function projAlturaMax(y0, v0, thetaRad) {
  return y0 + Math.pow(v0 * Math.sin(thetaRad), 2) / (2 * G);
}

function projEnergiaEspecifica(v0, y0) {
  // energia por unidade de massa (½v²+gy) — é constante sem atrito.
  return 0.5 * v0 * v0 + G * y0;
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA PURA — Circular (MCU)
// --------------------------------------------------------
function circPos(r, omega, theta0, t) {
  const theta = theta0 + omega * t;
  return {
    x: r * Math.cos(theta),
    y: r * Math.sin(theta),
    vx: -r * omega * Math.sin(theta),
    vy: r * omega * Math.cos(theta),
    v: r * Math.abs(omega),
    theta: theta,
  };
}

function circPeriodo(omega) {
  return omega === 0 ? Infinity : (2 * Math.PI) / Math.abs(omega);
}

function circAcCentripeta(omega, r) { return omega * omega * r; }
function circForcaCentripeta(m, omega, r) { return m * circAcCentripeta(omega, r); }

// --------------------------------------------------------
// CAPÍTULO 03: AUTOTESTE DE BIBLIOTECA (node --check + console.assert)
// --------------------------------------------------------
function autoteste() {
  const r1 = projAlcance(0, 0, 20, Math.PI / 4);
  console.assert(Math.abs(r1 - 40.77) < 0.05, 'Projétil: R(20,45°) deveria ser 40,77m, deu ' + r1);
  const p90 = projPos(0, 0, 20, Math.PI / 2, 1.3);
  console.assert(Math.abs(p90.vx) < 1e-9, 'Projétil: vx deveria ser 0 em θ=90°');
  const Tc = circPeriodo(2);
  console.assert(Math.abs(Tc - 3.14159) < 0.002, 'Circular: T(ω=2) deveria ser 3,1416s, deu ' + Tc);
  const c0 = circPos(5, 0, 0, 1);
  console.assert(!Number.isNaN(c0.x) && !Number.isNaN(c0.v), 'Circular: ω=0 não pode gerar NaN');
  return { r1: r1, vx90: p90.vx, Tc: Tc, c0: c0 };
}

export const fisica = {
  G, projPos, projTempoQueda, projAlcance, projAlturaMax, projEnergiaEspecifica,
  circPos, circPeriodo, circAcCentripeta, circForcaCentripeta, autoteste,
};

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETOR (padrão comum, seta ÓRBITAS)
// --------------------------------------------------------
const COR_V = '#5aa8f5'; // velocidade
const COR_A = '#ff9f0a'; // aceleração

function escalaVetorPx(mag, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  return Math.max(12, Math.min(70, L));
}

// Desenha a seta (traço + duas pontas finas, nunca polígono cheio)
// de (x,y) na direção `ang` (rad, eixo tela: y cresce pra baixo)
// com comprimento em px já calculado. `tracejado` = estado "Configurando".
function seta(ctx, x, y, ang, comp, cor, espessura, tracejado) {
  const x2 = x + Math.cos(ang) * comp, y2 = y + Math.sin(ang) * comp;
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = espessura; ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash([5, 4]); else ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
  const abertura = 0.42, pontaComp = 7;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang - abertura) * pontaComp, y2 - Math.sin(ang - abertura) * pontaComp);
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang + abertura) * pontaComp, y2 - Math.sin(ang + abertura) * pontaComp);
  ctx.stroke();
  ctx.restore();
  return { x2: x2, y2: y2 };
}

// Rótulo com halo escuro, deslocado perpendicular à seta no terço final.
function rotuloVetor(ctx, x, y, ang, comp, texto, cor) {
  const px = x + Math.cos(ang) * comp * 0.7, py = y + Math.sin(ang) * comp * 0.7;
  const perp = ang + Math.PI / 2;
  const lx = px + Math.cos(perp) * 8, ly = py + Math.sin(perp) * 8;
  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,17,28,0.75)';
  ctx.strokeText(texto, lx, ly);
  ctx.fillStyle = cor;
  ctx.fillText(texto, lx, ly);
  ctx.restore();
}

function fmt(n, casas) {
  if (!isFinite(n)) return n > 0 ? '∞' : (n < 0 ? '-∞' : '—');
  return n.toFixed(casas).replace('.', ',');
}

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM + interação + loop)
// --------------------------------------------------------
export function montar(container /*, utilidades */) {
  container.innerHTML =
    '<div class="lab-stage" id="fcPalco">' +
      '<canvas id="fcTela" tabindex="0" role="img" ' +
        'aria-label="Projétil e circular. Arraste a ponta do vetor para mirar; Espaço pausa; R reinicia; Enter lança/gira."></canvas>' +
      '<span class="ds-pill is-info" id="fcLegenda" style="position:absolute;left:10px;bottom:10px;background:rgba(10,17,28,0.55);"></span>' +
      '<p class="lab-hint" id="fcDica" aria-live="polite">Arraste a ponta do vetor para mirar</p>' +
    '</div>' +
    '<aside class="lab-panel" id="fcPainel">' +
      '<section class="lab-card">' +
        '<h2>Modo</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo" id="fcAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modo="projetil">Projétil</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="circular">Circular</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card" id="fcCardProjetil">' +
        '<h2>Lançamento</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fcV0">v₀</label><output id="fcOV0">20,0 m/s</output></div>' +
        '<input class="ds-range" id="fcV0" type="range" min="2" max="40" step="0.1" value="20">' +
        '<div class="lab-row"><label class="lab-key" for="fcTheta">θ</label><output id="fcOTheta">45°</output></div>' +
        '<input class="ds-range" id="fcTheta" type="range" min="0" max="90" step="1" value="45">' +
        '<div class="lab-row"><label class="lab-key" for="fcY0">y₀</label><output id="fcOY0">0,0 m</output></div>' +
        '<input class="ds-range" id="fcY0" type="range" min="0" max="20" step="0.5" value="0">' +
        '<button class="lab-btn is-primary" id="fcLancar" type="button" aria-keyshortcuts="Enter">Lançar</button>' +
      '</section>' +
      '<section class="lab-card" id="fcCardCircular" hidden>' +
        '<h2>Giro</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fcR">r</label><output id="fcOR">5,0 m</output></div>' +
        '<input class="ds-range" id="fcR" type="range" min="0.5" max="5" step="0.1" value="5">' +
        '<div class="lab-row"><label class="lab-key" for="fcOmega">ω</label><output id="fcOOmega">2,0 rad/s</output></div>' +
        '<input class="ds-range" id="fcOmega" type="range" min="0" max="15" step="0.1" value="2">' +
        '<div class="lab-row"><label class="lab-key" for="fcM">m</label><output id="fcOM">1,0 kg</output></div>' +
        '<input class="ds-range" id="fcM" type="range" min="0.1" max="10" step="0.1" value="1">' +
        '<button class="lab-btn is-primary" id="fcGirar" type="button" aria-keyshortcuts="Enter">Girar</button>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Leituras</h2>' +
        '<div class="lab-grid" id="fcLeiturasProjetil">' +
          '<div class="ds-stat"><p class="ds-stat-value" id="fcOAlcance">0,0</p><p class="ds-stat-label">R (m)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="fcOAltura">0,0</p><p class="ds-stat-label">H (m)</p></div>' +
        '</div>' +
        '<div class="lab-row" id="fcLinhaTv"><span class="lab-key">T de voo</span><output id="fcOTv">0,00 s</output></div>' +
        '<div class="lab-grid" id="fcLeiturasCircular" hidden>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="fcOAc">0,0</p><p class="ds-stat-label">a_c (m/s²)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="fcOFc">0,0</p><p class="ds-stat-label">F_c (N)</p></div>' +
        '</div>' +
        '<div class="lab-row" id="fcLinhaTc" hidden><span class="lab-key">Período T</span><output id="fcOTc">—</output></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2 id="fcInvTitulo">Invariante: energia</h2>' +
        '<div class="lab-row"><span class="lab-key" id="fcInvLabelNum">E atual</span><output id="fcOInvNum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key" id="fcInvLabelAn">E inicial</span><output id="fcOInvAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δ|</span>' +
          '<span class="fis-par"><output id="fcOInvErro">—</output><span class="ds-pill is-ok" id="fcPInvErro">Confere</span></span>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Teclado</h2>' +
        '<span class="fis-teclas">' +
          '<span class="lab-kbd">Espaço</span> pausa' +
          '<span class="lab-kbd">R</span> reinicia' +
          '<span class="lab-kbd">Enter</span> ação' +
          '<span class="lab-kbd">Esc</span> cancela' +
        '</span>' +
      '</section>' +
    '</aside>';

  // layout: palco + painel lado a lado (empilha abaixo de 860px,
  // igual à regra do shell principal em system.css §12.5).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const palco = container.querySelector('#fcPalco');
  const painel = container.querySelector('#fcPainel');
  function ajustarLayout() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painel.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  // --------------------------------------------------------
  // referências de DOM
  // --------------------------------------------------------
  const tela = container.querySelector('#fcTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#fcDica');
  const legenda = container.querySelector('#fcLegenda');
  const abas = container.querySelectorAll('#fcAbas .ds-segment');
  const cardProjetil = container.querySelector('#fcCardProjetil');
  const cardCircular = container.querySelector('#fcCardCircular');
  const leiturasProjetil = container.querySelector('#fcLeiturasProjetil');
  const leiturasCircular = container.querySelector('#fcLeiturasCircular');
  const linhaTv = container.querySelector('#fcLinhaTv');
  const linhaTc = container.querySelector('#fcLinhaTc');

  const rV0 = container.querySelector('#fcV0'), oV0 = container.querySelector('#fcOV0');
  const rTheta = container.querySelector('#fcTheta'), oTheta = container.querySelector('#fcOTheta');
  const rY0 = container.querySelector('#fcY0'), oY0 = container.querySelector('#fcOY0');
  const bLancar = container.querySelector('#fcLancar');

  const rR = container.querySelector('#fcR'), oR = container.querySelector('#fcOR');
  const rOmega = container.querySelector('#fcOmega'), oOmega = container.querySelector('#fcOOmega');
  const rM = container.querySelector('#fcM'), oM = container.querySelector('#fcOM');
  const bGirar = container.querySelector('#fcGirar');

  const oAlcance = container.querySelector('#fcOAlcance'), oAltura = container.querySelector('#fcOAltura');
  const oTv = container.querySelector('#fcOTv');
  const oAc = container.querySelector('#fcOAc'), oFc = container.querySelector('#fcOFc');
  const oTc = container.querySelector('#fcOTc');

  const invTitulo = container.querySelector('#fcInvTitulo');
  const invLabelNum = container.querySelector('#fcInvLabelNum');
  const invLabelAn = container.querySelector('#fcInvLabelAn');
  const oInvNum = container.querySelector('#fcOInvNum');
  const oInvAn = container.querySelector('#fcOInvAn');
  const oInvErro = container.querySelector('#fcOInvErro');
  const pInvErro = container.querySelector('#fcPInvErro');

  // --------------------------------------------------------
  // estado
  // --------------------------------------------------------
  let modo = 'projetil';
  let rodando = false, pausado = false, terminado = 0; // terminado: timestamp de pouso, p/ contagem ~400ms
  let tSim = 0;
  let xAlvo = 25; // m, posição do alvo no chão (projétil)

  // referências capturadas no instante do "Lançar"/"Girar"
  let ref = { v0: 20, theta: Math.PI / 4, y0: 0, tQueda: 0, R: 0, H: 0, E0: 0 };
  let refC = { r: 5, omega: 2, m: 1, theta0: 0, tBase: 0, v0: 10 };

  let arrastandoVetor = false, arrastandoAlvo = false;

  function valoresProjetil() {
    return { v0: parseFloat(rV0.value), thetaDeg: parseFloat(rTheta.value), y0: parseFloat(rY0.value) };
  }
  function valoresCirculares() {
    return { r: parseFloat(rR.value), omega: parseFloat(rOmega.value), m: parseFloat(rM.value) };
  }

  // --------------------------------------------------------
  // CAPÍTULO 06: TROCA DE SUB-MODO
  // --------------------------------------------------------
  function selecionarModo(novo) {
    if (novo === modo) return;
    modo = novo;
    rodando = false; pausado = false; terminado = 0;
    abas.forEach((b) => {
      const ativo = b.dataset.modo === modo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardProjetil.hidden = modo !== 'projetil';
    cardCircular.hidden = modo !== 'circular';
    leiturasProjetil.hidden = modo !== 'projetil';
    leiturasCircular.hidden = modo !== 'circular';
    linhaTv.hidden = modo !== 'projetil';
    linhaTc.hidden = modo !== 'circular';
    invTitulo.textContent = modo === 'projetil' ? 'Invariante: energia' : 'Invariante: velocidade/raio';
    invLabelNum.textContent = modo === 'projetil' ? 'E atual' : '|v| atual';
    invLabelAn.textContent = modo === 'projetil' ? 'E inicial' : '|v₀| referência';
    dica.textContent = modo === 'projetil' ? 'Arraste a ponta do vetor para mirar' : 'Ajuste r, ω e m — Girar inicia';
    legenda.textContent = modo === 'projetil' ? '● v  ● a' : '● v  ● a';
    atualizar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarModo(b.dataset.modo)));

  // --------------------------------------------------------
  // CAPÍTULO 07: AÇÃO PRINCIPAL — Lançar / Girar / Pausar / Reiniciar
  // --------------------------------------------------------
  function lancar() {
    const v = valoresProjetil();
    const thetaRad = v.thetaDeg * Math.PI / 180;
    ref = {
      v0: v.v0, theta: thetaRad, y0: v.y0,
      tQueda: projTempoQueda(v.y0, v.v0, thetaRad),
      R: projAlcance(0, v.y0, v.v0, thetaRad),
      H: projAlturaMax(v.y0, v.v0, thetaRad),
      E0: projEnergiaEspecifica(v.v0, v.y0),
    };
    tSim = 0; rodando = true; pausado = false; terminado = 0;
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
  }
  function girar() {
    const v = valoresCirculares();
    refC = { r: v.r, omega: v.omega, m: v.m, theta0: 0, tBase: 0, v0: v.r * v.omega };
    tSim = 0; rodando = true; pausado = false; terminado = 0;
    dica.textContent = 'Girando — Espaço pausa, R reinicia';
  }
  function acaoPrincipal() {
    if (rodando) return;
    if (modo === 'projetil') lancar(); else girar();
  }
  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    dica.textContent = pausado ? 'Pausado' : (modo === 'projetil' ? 'Em voo — Espaço pausa, R reinicia' : 'Girando — Espaço pausa, R reinicia');
  }
  function reiniciar() {
    rodando = false; pausado = false; terminado = 0; tSim = 0;
    arrastandoVetor = false; arrastandoAlvo = false;
    dica.textContent = modo === 'projetil' ? 'Arraste a ponta do vetor para mirar' : 'Ajuste r, ω e m — Girar inicia';
    atualizar();
  }
  bLancar.addEventListener('click', acaoPrincipal);
  bGirar.addEventListener('click', acaoPrincipal);

  // --------------------------------------------------------
  // CAPÍTULO 08: SLIDERS (feedback ao vivo, bidirecional c/ arrasto)
  // --------------------------------------------------------
  function ligarRange(input, fn) { input.addEventListener('input', fn); }
  ligarRange(rV0, () => { oV0.textContent = fmt(parseFloat(rV0.value), 1) + ' m/s'; atualizar(); });
  ligarRange(rTheta, () => { oTheta.textContent = Math.round(parseFloat(rTheta.value)) + '°'; atualizar(); });
  ligarRange(rY0, () => { oY0.textContent = fmt(parseFloat(rY0.value), 1) + ' m'; atualizar(); });
  ligarRange(rR, () => { oR.textContent = fmt(parseFloat(rR.value), 1) + ' m'; atualizar(); });
  ligarRange(rOmega, () => { oOmega.textContent = fmt(parseFloat(rOmega.value), 1) + ' rad/s'; atualizar(); });
  ligarRange(rM, () => { oM.textContent = fmt(parseFloat(rM.value), 1) + ' kg'; atualizar(); });

  // Shift = passo grande nos ranges com foco (convenção do padrão comum)
  function passoGrande(input, e) {
    if (!e.shiftKey) return false;
    const step = parseFloat(input.step) || 1, grande = step * 10;
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1;
    const min = parseFloat(input.min), max = parseFloat(input.max);
    input.value = String(Math.max(min, Math.min(max, parseFloat(input.value) + dir * grande)));
    input.dispatchEvent(new Event('input'));
    e.preventDefault();
    return true;
  }
  [rV0, rTheta, rY0, rR, rOmega, rM].forEach((input) => {
    input.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) passoGrande(input, e);
    });
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: MUNDO ↔ PIXEL (projétil: chão embaixo, autoescala)
  // --------------------------------------------------------
  const margemPx = 30;
  function mundoProjetil() {
    const v = valoresProjetil();
    const thetaRad = v.thetaDeg * Math.PI / 180;
    const Rest = projAlcance(0, v.y0, v.v0, thetaRad);
    const Hest = projAlturaMax(v.y0, v.v0, thetaRad);
    return {
      xMin: 0, xMax: Math.max(30, Rest * 1.15, xAlvo + 8),
      yMin: 0, yMax: Math.max(10, Hest * 1.25, v.y0 + 2),
    };
  }
  function conversorProjetil() {
    const m = mundoProjetil();
    const w = tela.clientWidth, h = tela.clientHeight;
    const escala = Math.min((w - 2 * margemPx) / (m.xMax - m.xMin), (h - 2 * margemPx) / (m.yMax - m.yMin));
    const px = (x) => margemPx + (x - m.xMin) * escala;
    const py = (y) => h - margemPx - (y - m.yMin) * escala;
    return { px, py, escala, m, w, h };
  }
  function conversorCircular() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const cx = w / 2, cy = h / 2;
    const escala = (Math.min(w, h) / 2 - margemPx) / 5; // 5m = raio máximo do slider
    return { cx, cy, escala, w, h };
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: ARRASTO — ponta do vetor (projétil) e alvo
  // --------------------------------------------------------
  function posPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pontaVetorPx() {
    const v = valoresProjetil();
    const thetaRad = v.thetaDeg * Math.PI / 180;
    const c = conversorProjetil();
    const comp = Math.min(90, 20 + v.v0 * 2);
    const x0 = c.px(0), y0 = c.py(v.y0);
    return { x: x0 + Math.cos(-thetaRad) * comp, y: y0 + Math.sin(-thetaRad) * comp, x0, y0 };
  }
  function alvoPx() {
    const c = conversorProjetil();
    return { x: c.px(xAlvo), y: c.py(0) };
  }

  tela.addEventListener('pointerdown', (e) => {
    if (rodando || modo !== 'projetil') return;
    const p = posPointer(e);
    const pv = pontaVetorPx();
    const av = alvoPx();
    if (Math.hypot(p.x - pv.x, p.y - pv.y) <= 18) {
      arrastandoVetor = true; tela.setPointerCapture(e.pointerId);
    } else if (Math.hypot(p.x - av.x, p.y - av.y) <= 16) {
      arrastandoAlvo = true; tela.setPointerCapture(e.pointerId);
    }
  });
  tela.addEventListener('pointermove', (e) => {
    const p = posPointer(e);
    if (arrastandoVetor) {
      const c = conversorProjetil();
      const origem = { x: c.px(0), y: c.py(parseFloat(rY0.value)) };
      const dx = p.x - origem.x, dy = origem.y - p.y; // y da tela cresce pra baixo
      const ang = Math.max(0, Math.min(90, Math.atan2(Math.max(dy, 0), Math.max(dx, 0.001)) * 180 / Math.PI));
      const mag = Math.max(2, Math.min(40, Math.hypot(dx, dy) / 2.2));
      rTheta.value = String(ang); rV0.value = String(mag.toFixed(1));
      rTheta.dispatchEvent(new Event('input')); rV0.dispatchEvent(new Event('input'));
    } else if (arrastandoAlvo) {
      const c = conversorProjetil();
      xAlvo = Math.max(1, Math.min(c.m.xMax - 1, (p.x - margemPx) / c.escala + c.m.xMin));
      atualizar();
    }
  });
  function soltarArrasto() { arrastandoVetor = false; arrastandoAlvo = false; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // --------------------------------------------------------
  // CAPÍTULO 11: TECLADO (Espaço/R/Enter/Esc, sem roubar foco)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (e.key === ' ' && !emControle) { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r' && !emControle) { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter' && !emControle) { acaoPrincipal(); e.preventDefault(); }
    else if (e.key === 'Escape') { soltarArrasto(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 12: LEITURAS + INVARIANTE
  // --------------------------------------------------------
  function atualizar() {
    if (modo === 'projetil') {
      const v = valoresProjetil();
      const thetaRad = v.thetaDeg * Math.PI / 180;
      const R = rodando ? ref.R : projAlcance(0, v.y0, v.v0, thetaRad);
      const H = rodando ? ref.H : projAlturaMax(v.y0, v.v0, thetaRad);
      const Tv = rodando ? ref.tQueda : projTempoQueda(v.y0, v.v0, thetaRad);
      oAlcance.textContent = fmt(R, 1);
      oAltura.textContent = fmt(H, 1);
      oTv.textContent = fmt(Tv, 2) + ' s';

      let Eatual = projEnergiaEspecifica(v.v0, v.y0);
      let E0 = Eatual;
      if (rodando) {
        const p = projPos(0, ref.y0, ref.v0, ref.theta, Math.min(tSim, ref.tQueda));
        Eatual = 0.5 * (p.vx * p.vx + p.vy * p.vy) + G * p.y;
        E0 = ref.E0;
      }
      const erro = Math.abs(Eatual - E0);
      oInvNum.textContent = fmt(Eatual, 2) + ' J/kg';
      oInvAn.textContent = fmt(E0, 2) + ' J/kg';
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < Math.max(1e-3 * Math.abs(E0), 1e-6);
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else {
      const v = valoresCirculares();
      const omega = rodando ? refC.omega : v.omega;
      const r = v.r; // r pode variar durante o giro (ω é preservado, nunca v)
      const ac = circAcCentripeta(omega, r);
      const fc = circForcaCentripeta(rodando ? refC.m : v.m, omega, r);
      const T = circPeriodo(omega);
      oAc.textContent = fmt(ac, 2);
      oFc.textContent = fmt(fc, 2);
      oTc.textContent = fmt(T, 4) + (isFinite(T) ? ' s' : '');

      const vAtual = r * Math.abs(omega);
      const vRef = rodando ? refC.v0 : v.r * v.omega;
      const erro = Math.abs(vAtual - vRef);
      oInvNum.textContent = fmt(vAtual, 3) + ' m/s';
      oInvAn.textContent = fmt(vRef, 3) + ' m/s';
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < Math.max(1e-3 * Math.abs(vRef), 1e-6);
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 13: DESENHO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharProjetil() {
    const c = conversorProjetil();
    const v = valoresProjetil();
    const thetaRad = v.thetaDeg * Math.PI / 180;
    ctx.clearRect(0, 0, c.w, c.h);

    // chão
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, c.py(0)); ctx.lineTo(c.w, c.py(0)); ctx.stroke();

    // alvo (arrastável)
    const av = alvoPx();
    ctx.fillStyle = 'rgba(255,159,10,0.75)';
    ctx.beginPath(); ctx.moveTo(av.x, av.y); ctx.lineTo(av.x - 9, av.y + 14); ctx.lineTo(av.x + 9, av.y + 14); ctx.closePath(); ctx.fill();

    // posição atual (fórmula fechada é a verdade; integração só anima)
    const t = rodando ? Math.min(tSim, ref.tQueda) : 0;
    const p = rodando ? projPos(0, ref.y0, ref.v0, ref.theta, t) : { x: 0, y: v.y0, vx: v.v0 * Math.cos(thetaRad), vy: v.v0 * Math.sin(thetaRad) };

    // trajetória (traço fino, só enquanto em voo)
    if (rodando) {
      ctx.strokeStyle = 'rgba(169,211,255,0.35)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      const passos = 40;
      for (let i = 0; i <= passos; i++) {
        const ti = (t * i) / passos;
        const pi = projPos(0, ref.y0, ref.v0, ref.theta, ti);
        const px = c.px(pi.x), py = c.py(pi.y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    const bx = c.px(p.x), by = c.py(p.y);

    // vetor aceleração (sempre visível, aponta pra baixo, cte)
    const refA = G;
    const compA = escalaVetorPx(refA, refA, 34);
    seta(ctx, bx, by, Math.PI / 2, compA, COR_A, 1.4, !rodando);
    rotuloVetor(ctx, bx, by, Math.PI / 2, compA, 'a = ' + fmt(G, 1) + ' m/s²', COR_A);

    // vetor velocidade
    const velMag = Math.hypot(p.vx, p.vy);
    const angVelTela = Math.atan2(-p.vy, p.vx); // y da tela invertido
    const refV = Math.max(2, v.v0);
    const compV = escalaVetorPx(rodando ? velMag : v.v0, refV, 40);
    seta(ctx, bx, by, angVelTela, compV, COR_V, 1.8, !rodando);
    rotuloVetor(ctx, bx, by, angVelTela, compV, 'v = ' + fmt(rodando ? velMag : v.v0, 1) + ' m/s', COR_V);

    // bola
    const grad = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 9);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();

    if (pausado) { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, c.w, c.h); }
  }

  function desenharCircular() {
    const c = conversorCircular();
    const v = valoresCirculares();
    ctx.clearRect(0, 0, c.w, c.h);

    const r = v.r;
    const omega = rodando ? refC.omega : v.omega;
    const theta = rodando ? refC.theta0 + omega * tSim : 0;
    const p = circPos(r, omega, rodando ? refC.theta0 : 0, rodando ? tSim : 0);

    // trilho circular
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(c.cx, c.cy, r * c.escala, 0, Math.PI * 2); ctx.stroke();
    // centro
    ctx.fillStyle = 'rgba(169,211,255,0.5)';
    ctx.beginPath(); ctx.arc(c.cx, c.cy, 2.5, 0, Math.PI * 2); ctx.fill();

    const bx = c.cx + p.x * c.escala, by = c.cy - p.y * c.escala;

    // vetor aceleração centrípeta (aponta pro centro)
    const ac = circAcCentripeta(omega, r);
    const angA = Math.atan2(c.cy - by, c.cx - bx);
    const compA = escalaVetorPx(ac, Math.max(1, omega * omega * 2.5), 34);
    if (ac > 1e-6) {
      seta(ctx, bx, by, angA, compA, COR_A, 1.4, !rodando);
      rotuloVetor(ctx, bx, by, angA, compA, 'a = ' + fmt(ac, 1) + ' m/s²', COR_A);
    }

    // vetor velocidade (tangente)
    const velMag = r * Math.abs(omega);
    if (velMag > 1e-6) {
      const angVel = Math.atan2(-p.vy, p.vx);
      const compV = escalaVetorPx(velMag, Math.max(1, v.omega * 2.5 || 2), 40);
      seta(ctx, bx, by, angVel, compV, COR_V, 1.8, !rodando);
      rotuloVetor(ctx, bx, by, angVel, compV, 'v = ' + fmt(velMag, 1) + ' m/s', COR_V);
    }

    const grad = ctx.createRadialGradient(bx - 3, by - 3, 1, bx, by, 9);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();

    if (pausado) { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, c.w, c.h); }
  }

  function desenhar() {
    prepararTela();
    if (modo === 'projetil') desenharProjetil(); else desenharCircular();
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: LOOP (RAF, pausa quando a aba some)
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (rodando && !pausado) {
      tSim += dt;
      if (modo === 'projetil' && tSim >= ref.tQueda) {
        tSim = ref.tQueda; rodando = false; terminado = agora;
        dica.textContent = 'Pousou — R = ' + fmt(ref.R, 1) + ' m';
      }
    }
    atualizar();
    desenhar();
  }

  function onVisibilidade() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  }
  document.addEventListener('visibilitychange', onVisibilidade);

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);

  // --------------------------------------------------------
  // CAPÍTULO 15: INÍCIO E DESMONTAGEM
  // --------------------------------------------------------
  ajustarLayout();
  reiniciar();
  raf = requestAnimationFrame(passo);

  return {
    destruir() {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibilidade);
      window.removeEventListener('keydown', onKeydown);
      ro.disconnect();
      container.innerHTML = '';
    },
  };
}
