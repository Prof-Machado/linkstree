// ============================================================
// FÍSICA — Mecânica · Colisões (cap. 9)
// Módulo isolado: `montar(container, utilidades)` preenche o
// container recebido com toda a cena, controles e painel; física
// pura (testável por `node`) fica nas funções exportadas no topo.
// ============================================================
'use strict';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — sem DOM, fonte da verdade
// --------------------------------------------------------

// Restituição sempre travada em [0,1] — nunca deixa e sair da
// faixa física por erro de digitação/slider.
export function clampRestituicao(e) {
  return Math.min(1, Math.max(0, e));
}

// Colisão 1D clássica (cap. 9, Moysés): v1', v2' pela fórmula
// fechada com restituição e. e=1 → elástica; e=0 → perfeitamente
// inelástica (as duas fórmulas convergem para v_f comum).
export function colisao1D(m1, v1, m2, v2, e) {
  const eC = clampRestituicao(e);
  const mt = m1 + m2;
  const v1p = ((m1 - eC * m2) * v1 + (1 + eC) * m2 * v2) / mt;
  const v2p = ((m2 - eC * m1) * v2 + (1 + eC) * m1 * v1) / mt;
  return { v1p: v1p, v2p: v2p };
}

// Colisão 2D oblíqua: decompõe nas direções normal (linha de
// centros) e tangencial, aplica a fórmula 1D só na normal — a
// tangencial não muda (esferas lisas, sem atrito de contato) —
// e recompõe os vetores. Erro crítico que isso evita: aplicar a
// fórmula 1D direto às velocidades totais.
export function colisao2D(m1, v1, m2, v2, e, normal) {
  const nn = Math.hypot(normal.x, normal.y) || 1;
  const n = { x: normal.x / nn, y: normal.y / nn };
  const t = { x: -n.y, y: n.x };
  const u1n = v1.x * n.x + v1.y * n.y;
  const u1t = v1.x * t.x + v1.y * t.y;
  const u2n = v2.x * n.x + v2.y * n.y;
  const u2t = v2.x * t.x + v2.y * t.y;
  const r = colisao1D(m1, u1n, m2, u2n, e);
  return {
    v1: { x: r.v1p * n.x + u1t * t.x, y: r.v1p * n.y + u1t * t.y },
    v2: { x: r.v2p * n.x + u2t * t.x, y: r.v2p * n.y + u2t * t.y },
  };
}

// Instante de colisão por interseção analítica de círculos no
// tempo (|Δp0 + Δv·t| = r1+r2), evita tunelamento a alta
// velocidade porque não depende do tamanho do passo. Retorna o
// menor t≥0, ou null se as esferas nunca se tocam (já passaram
// uma pela outra ou se afastam).
export function tempoColisao(p1, v1, r1, p2, v2, r2) {
  const dp = { x: p2.x - p1.x, y: p2.y - p1.y };
  const dv = { x: v2.x - v1.x, y: v2.y - v1.y };
  const somaR = r1 + r2;
  const c = dp.x * dp.x + dp.y * dp.y - somaR * somaR;
  if (c <= 0) return 0; // já encostando/sobrepostas
  const a = dv.x * dv.x + dv.y * dv.y;
  if (a < 1e-12) return null; // velocidade relativa nula: nunca se tocam
  const b = 2 * (dp.x * dv.x + dp.y * dv.y);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / (2 * a);
  const t2 = (-b + sq) / (2 * a);
  const cands = [t1, t2].filter((t) => t >= 0).sort((x, y) => x - y);
  return cands.length ? cands[0] : null;
}

export function energiaCinetica(m, v) {
  return 0.5 * m * (v.x * v.x + v.y * v.y);
}

// ΔEc negativo pequeno (ruído de ponto flutuante) nunca pode
// aparecer na tela como "energia surgindo do nada".
export function zerarEpsilon(x, eps) {
  return Math.abs(x) < (eps || 1e-6) ? 0 : x;
}

// --------------------------------------------------------
// CAPÍTULO 02: AUTOTESTE DE INVARIANTE (usado por tests/*.mjs,
// mas também roda aqui como console.assert de sanidade)
// --------------------------------------------------------
function autoteste() {
  const r1 = colisao1D(2, 5, 2, -3, 1);
  console.assert(Math.abs(r1.v1p + 3) < 1e-9 && Math.abs(r1.v2p - 5) < 1e-9,
    'colisões: 1D elástica massas iguais deveria trocar velocidades');
  const r2 = colisao2D(1, { x: 4, y: 0 }, 1, { x: 0, y: 0 }, 1, { x: Math.cos(0.5), y: Math.sin(0.5) });
  const dot = r2.v1.x * r2.v2.x + r2.v1.y * r2.v2.y;
  console.assert(Math.abs(dot) < 1e-6, 'colisões: 2D elástica massas iguais deveria sair perpendicular');
  return { r1: r1, r2: r2, dot: dot };
}

// --------------------------------------------------------
// CAPÍTULO 03: CONSTRUÇÃO DO MÓDULO (DOM, cena, interação)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};
  const uid = 'col' + Math.random().toString(36).slice(2, 8);

  // --- 03.1: esqueleto HTML (classes já existentes do system.css) ---
  container.innerHTML =
    '<div class="lab-stage fis-colStage" tabindex="0" role="img" ' +
      'aria-label="Colisão entre dois corpos. Setas ajustam o controle com foco, Enter colide, Espaço pausa, R reinicia.">' +
      '<canvas class="fis-colTela"></canvas>' +
      '<p class="lab-hint" aria-live="polite" data-dica>Ajuste os controles e aperte Colidir</p>' +
    '</div>' +
    '<aside class="lab-panel" aria-label="Controles e invariante de colisão">' +
      '<section class="lab-card">' +
        '<h2>Modo</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Modo de colisão" data-modo>' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-valor="1d">1D</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-valor="2d">2D</button>' +
        '</div>' +
        '<div class="lab-row" hidden data-rowAngulo>' +
          '<label class="lab-key" for="' + uid + 'Angulo">Ângulo de impacto</label>' +
          '<output id="' + uid + 'OAngulo">30°</output>' +
        '</div>' +
        '<input hidden class="ds-range" id="' + uid + 'Angulo" type="range" min="0" max="90" step="1" value="30" data-rowAngulo>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Corpo 1</h2>' +
        '<div class="lab-row"><label class="lab-key" for="' + uid + 'M1">Massa</label><output id="' + uid + 'OM1">2,0 kg</output></div>' +
        '<input class="ds-range" id="' + uid + 'M1" type="range" min="0.1" max="20" step="0.1" value="2">' +
        '<div class="lab-row"><label class="lab-key" for="' + uid + 'V1">Velocidade</label><output id="' + uid + 'OV1">5,0 m/s</output></div>' +
        '<input class="ds-range" id="' + uid + 'V1" type="range" min="-20" max="20" step="0.5" value="5">' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Corpo 2</h2>' +
        '<div class="lab-row"><label class="lab-key" for="' + uid + 'M2">Massa</label><output id="' + uid + 'OM2">2,0 kg</output></div>' +
        '<input class="ds-range" id="' + uid + 'M2" type="range" min="0.1" max="20" step="0.1" value="2">' +
        '<div class="lab-row"><label class="lab-key" for="' + uid + 'V2">Velocidade</label><output id="' + uid + 'OV2">-3,0 m/s</output></div>' +
        '<input class="ds-range" id="' + uid + 'V2" type="range" min="-20" max="20" step="0.5" value="-3">' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Restituição</h2>' +
        '<div class="lab-row"><label class="lab-key" for="' + uid + 'E">e</label><output id="' + uid + 'OE">1,00 (elástica)</output></div>' +
        '<input class="ds-range" id="' + uid + 'E" type="range" min="0" max="1" step="0.05" value="1">' +
        '<div class="lab-row">' +
          '<span class="lab-key">Ação</span>' +
          '<button class="lab-btn is-primary" type="button" data-colidir aria-keyshortcuts="Enter">Colidir</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Momento p = Σmv</h2>' +
        '<div class="lab-row"><span class="lab-key">antes</span><output data-pAntes>—</output></div>' +
        '<div class="lab-row"><span class="lab-key">depois</span><output data-pDepois>—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δp|</span>' +
          '<span class="fis-par"><output data-pErroNum>—</output><span class="ds-pill is-ok" data-pErro>Confere</span></span>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Energia cinética</h2>' +
        '<div class="lab-grid">' +
          '<div class="ds-stat"><p class="ds-stat-value" data-keAntes>0,0</p><p class="ds-stat-label">antes (J)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" data-keDepois>0,0</p><p class="ds-stat-label">depois (J)</p></div>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">ΔEc</span><output data-deltaKe>0,0 J</output></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<div class="lab-row"><span class="lab-key">Estado</span><span class="ds-pill is-wait" data-estado>Configurando</span></div>' +
        '<div class="fis-teclas">' +
          '<span class="lab-kbd">Enter</span> colide ' +
          '<span class="lab-kbd">Espaço</span> pausa ' +
          '<span class="lab-kbd">R</span> reinicia' +
        '</div>' +
      '</section>' +
    '</aside>';

  // layout em duas colunas dentro do próprio container (classes
  // lab-stage/lab-panel já existem, só a divisão do espaço entre
  // elas precisa ser combinada aqui porque fora de .lab-app elas
  // não têm grid-template herdado).
  container.style.display = 'grid';
  container.style.minHeight = '0';
  container.style.height = '100%';
  // Abaixo de 860px o painel desce pra baixo do palco (mesma regra dos
  // outros módulos) — sem isso o painel fixo de 320px espremia o palco
  // a quase nada em telas de celular.
  function ajustarLayout() {
    container.style.gridTemplate = container.clientWidth < 860 ? '56vh 1fr / 1fr' : '1fr / 1fr 320px';
  }
  ajustarLayout();

  const $ = (sel) => container.querySelector(sel);
  const palco = $('.fis-colStage');
  const tela = $('.fis-colTela');
  const ctx = tela.getContext('2d');
  const dica = $('[data-dica]');
  const segModo = container.querySelectorAll('[data-modo] .ds-segment');
  const rowAngulo = $('[data-rowAngulo]');
  const rAngulo = document.getElementById(uid + 'Angulo');
  const oAngulo = document.getElementById(uid + 'OAngulo');
  const rM1 = document.getElementById(uid + 'M1'), oM1 = document.getElementById(uid + 'OM1');
  const rV1 = document.getElementById(uid + 'V1'), oV1 = document.getElementById(uid + 'OV1');
  const rM2 = document.getElementById(uid + 'M2'), oM2 = document.getElementById(uid + 'OM2');
  const rV2 = document.getElementById(uid + 'V2'), oV2 = document.getElementById(uid + 'OV2');
  const rE = document.getElementById(uid + 'E'), oE = document.getElementById(uid + 'OE');
  const bColidir = $('[data-colidir]');
  const pEstado = $('[data-estado]');
  const oPAntes = $('[data-pAntes]'), oPDepois = $('[data-pDepois]');
  const oPErroNum = $('[data-pErroNum]'), pPErro = $('[data-pErro]');
  const oKeAntes = $('[data-keAntes]'), oKeDepois = $('[data-keDepois]');
  const oDeltaKe = $('[data-deltaKe]');

  function fmt(n, casas) { return n.toFixed(casas == null ? 1 : casas).replace('.', ','); }
  function fmtVet(v, casas) { return fmt(v.x, casas) + ', ' + fmt(v.y, casas); }

  // --- 03.2: estado da simulação ---
  let modo = '1d';
  let rodando = false, pausado = false, terminado = false;
  let tSim = 0, tColisao = null, colidiuJa = false;
  let p1 = { x: -6, y: 0 }, p2 = { x: 6, y: 0 };
  let v1 = { x: 5, y: 0 }, v2 = { x: -3, y: 0 };
  let v1Depois = null, v2Depois = null, p1Col = null, p2Col = null;
  let invariante = null; // { pAntes, pDepois, keAntes, keDepois, deltaKe }

  function raioM(m) { return 0.28 + 0.12 * Math.cbrt(m); }
  function lerParametros() {
    return {
      m1: parseFloat(rM1.value), m2: parseFloat(rM2.value),
      v1: parseFloat(rV1.value), v2: parseFloat(rV2.value),
      e: parseFloat(rE.value), angulo: parseFloat(rAngulo.value) * Math.PI / 180,
    };
  }

  function atualizarRotulos() {
    oM1.textContent = fmt(parseFloat(rM1.value), 1) + ' kg';
    oM2.textContent = fmt(parseFloat(rM2.value), 1) + ' kg';
    oV1.textContent = fmt(parseFloat(rV1.value), 1) + ' m/s';
    oV2.textContent = fmt(parseFloat(rV2.value), 1) + ' m/s';
    const e = parseFloat(rE.value);
    oE.textContent = fmt(e, 2) + (e >= 0.999 ? ' (elástica)' : e <= 0.001 ? ' (inelástica)' : '');
    oAngulo.textContent = fmt(parseFloat(rAngulo.value), 0) + '°';
  }

  // Configurando: redesenha a cena ao vivo com os parâmetros dos
  // sliders, antes de rodar (feedback imediato exigido pelo padrão).
  function montarCenaInicial() {
    const par = lerParametros();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    p1 = { x: -6, y: 0 };
    const dy = modo === '2d' ? (r1 + r2) * Math.sin(par.angulo) : 0;
    p2 = { x: 6, y: dy };
    v1 = { x: par.v1, y: 0 };
    v2 = { x: par.v2, y: 0 };
  }

  // --- 03.3: ação principal — Colidir ---
  function colidir() {
    const par = lerParametros();
    montarCenaInicial();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    const t = tempoColisao(p1, v1, r1, p2, v2, r2);
    if (t === null) {
      pEstado.className = 'ds-pill is-wait'; pEstado.textContent = 'Não se aproximam';
      dica.textContent = 'As velocidades afastam os corpos — ajuste v1/v2';
      return;
    }
    tColisao = t; tSim = 0; colidiuJa = false;
    v1Depois = null; v2Depois = null; invariante = null;
    rodando = true; pausado = false; terminado = false;
    pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Rodando';
    dica.textContent = 'Espaço pausa, R reinicia';
    [rM1, rM2, rV1, rV2, rE, rAngulo, ...segModo].forEach((el) => { el.disabled = true; });
  }

  function reiniciar() {
    rodando = false; pausado = false; terminado = false;
    tSim = 0; tColisao = null; colidiuJa = false;
    v1Depois = null; v2Depois = null; invariante = null;
    montarCenaInicial();
    pEstado.className = 'ds-pill is-wait'; pEstado.textContent = 'Configurando';
    dica.textContent = 'Ajuste os controles e aperte Colidir';
    [rM1, rM2, rV1, rV2, rE, rAngulo, ...segModo].forEach((el) => { el.disabled = false; });
    oPAntes.textContent = '—'; oPDepois.textContent = '—'; oPErroNum.textContent = '—';
    pPErro.className = 'ds-pill is-ok'; pPErro.textContent = 'Confere';
    oKeAntes.textContent = '0,0'; oKeDepois.textContent = '0,0'; oDeltaKe.textContent = '0,0 J';
  }

  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    pEstado.className = 'ds-pill ' + (pausado ? 'is-wait' : 'is-ok');
    pEstado.textContent = pausado ? 'Pausado' : 'Rodando';
    palco.style.opacity = pausado ? '0.85' : '1';
  }

  // --- 03.4: aplica a colisão no instante exato (fórmula fechada) ---
  function aplicarColisao(par) {
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    p1Col = { x: p1.x + v1.x * tColisao, y: p1.y + v1.y * tColisao };
    p2Col = { x: p2.x + v2.x * tColisao, y: p2.y + v2.y * tColisao };
    const dx = p2Col.x - p1Col.x, dy = p2Col.y - p1Col.y;
    const dist = Math.hypot(dx, dy) || 1;
    const normal = { x: dx / dist, y: dy / dist };
    const keAntes = energiaCinetica(par.m1, v1) + energiaCinetica(par.m2, v2);
    const pAntes = { x: par.m1 * v1.x + par.m2 * v2.x, y: par.m1 * v1.y + par.m2 * v2.y };
    const r = colisao2D(par.m1, v1, par.m2, v2, par.e, normal);
    v1Depois = r.v1; v2Depois = r.v2;
    const keDepois = energiaCinetica(par.m1, v1Depois) + energiaCinetica(par.m2, v2Depois);
    const pDepois = { x: par.m1 * v1Depois.x + par.m2 * v2Depois.x, y: par.m1 * v1Depois.y + par.m2 * v2Depois.y };
    const erroP = Math.hypot(pDepois.x - pAntes.x, pDepois.y - pAntes.y);
    const deltaKe = zerarEpsilon(keDepois - keAntes, 1e-6);
    invariante = { pAntes: pAntes, pDepois: pDepois, erroP: erroP, keAntes: keAntes, keDepois: keDepois, deltaKe: deltaKe };
    colidiuJa = true;
  }

  // --- 03.5: leituras e invariante na tela ---
  function atualizarLeituras() {
    if (!invariante) return;
    oPAntes.textContent = fmtVet(invariante.pAntes, 2) + ' kg·m/s';
    oPDepois.textContent = fmtVet(invariante.pDepois, 2) + ' kg·m/s';
    oPErroNum.textContent = fmt(invariante.erroP, 6) + ' kg·m/s';
    const okP = invariante.erroP < 1e-6;
    pPErro.className = 'ds-pill ' + (okP ? 'is-ok' : 'is-wait');
    pPErro.textContent = okP ? 'Confere' : 'Divergindo';
    oKeAntes.textContent = fmt(invariante.keAntes, 1);
    oKeDepois.textContent = fmt(invariante.keDepois, 1);
    oDeltaKe.textContent = fmt(invariante.deltaKe, 2) + ' J';
  }

  // --------------------------------------------------------
  // CAPÍTULO 04: VETORES NA CENA (padrão comum: momento, teal)
  // --------------------------------------------------------
  const COR_P = '#40cbe0';
  const REF_P = 40; // kg·m/s típico do módulo (m~5kg, v~8m/s)

  function compPx(mag) {
    return Math.min(70, Math.max(12, 26 * Math.cbrt(Math.abs(mag) / REF_P)));
  }

  function seta(g, x0, y0, x1, y1) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const abert = 0.42, comp = 7;
    g.beginPath();
    g.moveTo(x1, y1); g.lineTo(x1 - comp * Math.cos(ang - abert), y1 - comp * Math.sin(ang - abert));
    g.moveTo(x1, y1); g.lineTo(x1 - comp * Math.cos(ang + abert), y1 - comp * Math.sin(ang + abert));
    g.stroke();
  }

  function rotuloHalo(g, texto, x, y) {
    g.font = '600 11px system-ui, sans-serif';
    g.lineWidth = 3; g.strokeStyle = 'rgba(10,17,28,0.75)'; g.strokeText(texto, x, y);
    g.fillStyle = COR_P; g.fillText(texto, x, y);
  }

  function vetorMomento(g, corpoPx, corpoPy, m, v, opacidade) {
    const mag = m * Math.hypot(v.x, v.y);
    if (mag < 1e-6) return;
    const L = compPx(mag);
    const ang = Math.atan2(v.y, v.x);
    const x1 = corpoPx + L * Math.cos(ang), y1 = corpoPy + L * Math.sin(ang);
    g.save();
    g.globalAlpha = opacidade; g.strokeStyle = COR_P; g.lineWidth = 1.6;
    seta(g, corpoPx, corpoPy, x1, y1);
    g.restore();
    g.save(); g.globalAlpha = Math.min(1, opacidade + 0.2);
    rotuloHalo(g, 'p=' + fmt(mag, 1), x1 + 6 * Math.cos(ang + Math.PI / 2), y1 + 6 * Math.sin(ang + Math.PI / 2));
    g.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 05: PALCO — mundo em metros → pixels, corpos
  // --------------------------------------------------------
  const worldMin = -14, worldMax = 14, margemPx = 30;
  function pxPorM() { return (tela.clientWidth - 2 * margemPx) / (worldMax - worldMin); }
  function mParaPx(x) { return margemPx + (x - worldMin) * pxPorM(); }
  function yParaPx(y) { return tela.clientHeight / 2 - y * pxPorM(); }

  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function posicaoAtual() {
    // Colidiu (rodando pós-colisão OU já terminado, posição congelada
    // em tSim fixo): sempre prioridade sobre "!rodando", senão o
    // estado Terminado reconstruiria a cena de configuração por cima.
    if (colidiuJa) {
      const dt = tSim - tColisao;
      return {
        p1: { x: p1Col.x + v1Depois.x * dt, y: p1Col.y + v1Depois.y * dt }, v1: v1Depois,
        p2: { x: p2Col.x + v2Depois.x * dt, y: p2Col.y + v2Depois.y * dt }, v2: v2Depois,
      };
    }
    if (rodando) {
      return { p1: { x: p1.x + v1.x * tSim, y: p1.y + v1.y * tSim }, v1: v1,
               p2: { x: p2.x + v2.x * tSim, y: p2.y + v2.y * tSim }, v2: v2 };
    }
    return lerParametrosSeguro();
  }
  function lerParametrosSeguro() {
    montarCenaInicial();
    return { p1: p1, v1: v1, p2: p2, v2: v2 };
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(169,211,255,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, meio); ctx.lineTo(w - margemPx, meio); ctx.stroke();

    const par = lerParametros();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    const pos = posicaoAtual();
    const escalaPx = pxPorM();
    const c1x = mParaPx(pos.p1.x), c1y = yParaPx(pos.p1.y);
    const c2x = mParaPx(pos.p2.x), c2y = yParaPx(pos.p2.y);
    const raioPx1 = Math.max(8, r1 * escalaPx), raioPx2 = Math.max(8, r2 * escalaPx);

    // corpos: tracejado em "Configurando", sólido rodando/parado
    [{ x: c1x, y: c1y, r: raioPx1, cor: '#5aa8f5' }, { x: c2x, y: c2y, r: raioPx2, cor: '#ff9f0a' }]
      .forEach((b) => {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = b.cor; ctx.globalAlpha = rodando || terminado ? 1 : 0.85; ctx.fill();
        ctx.globalAlpha = 1;
        if (!rodando && !terminado) { ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]); }
      });

    // vetores de momento: 0,4 antes da colisão, 1,0 depois
    const depoisJa = colidiuJa;
    vetorMomento(ctx, c1x, c1y, par.m1, pos.v1, depoisJa ? 1 : 0.4);
    vetorMomento(ctx, c2x, c2y, par.m2, pos.v2, depoisJa ? 1 : 0.4);

    // legenda: só o vetor ativo no módulo (momento)
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(10,17,28,0.55)';
    ctx.fillRect(margemPx - 6, h - 26, 62, 18);
    ctx.fillStyle = COR_P; ctx.beginPath(); ctx.arc(margemPx + 2, h - 17, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8f1f7'; ctx.fillText('p', margemPx + 10, h - 13);
  }

  // --------------------------------------------------------
  // CAPÍTULO 06: LOOP, VISIBILIDADE, RESIZE, TECLADO
  // --------------------------------------------------------
  let raf = 0, ultimo = 0;

  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (rodando && !pausado) {
      tSim += dt;
      const par = lerParametros();
      if (!colidiuJa && tSim >= tColisao) {
        tSim = tColisao;
        aplicarColisao(par);
        pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Rodando';
      }
      if (colidiuJa && tSim - tColisao > 1.6) {
        rodando = false; terminado = true;
        pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Terminado';
        dica.textContent = 'R reinicia, ou ajuste os controles';
        [rM1, rM2, rV1, rV2, rE, rAngulo, ...segModo].forEach((el) => { el.disabled = false; });
      }
    }

    atualizarLeituras();
    desenhar();
  }

  // --- teclado: convenção única do padrão (cap. 0) ---
  function aoTeclado(e) {
    const alvo = document.activeElement;
    const emControle = alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName) && alvo !== palco;
    if (e.key === ' ' ) { if (!emControle) { alternarPausa(); e.preventDefault(); } }
    else if (e.key.toLowerCase() === 'r') { if (!emControle) { reiniciar(); e.preventDefault(); } }
    else if (e.key === 'Enter') { if (!rodando && !emControle) { colidir(); e.preventDefault(); } }
  }
  palco.addEventListener('keydown', aoTeclado);
  container.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement === bColidir) return; // botão já trata
    if (document.activeElement === palco) return;
    aoTeclado(e);
  });

  // --- controles ---
  function aoMudarSlider() { atualizarRotulos(); if (!rodando) { montarCenaInicial(); desenhar(); } }
  [rM1, rM2, rV1, rV2, rE, rAngulo].forEach((el) => el.addEventListener('input', aoMudarSlider));
  segModo.forEach((btn) => btn.addEventListener('click', () => {
    segModo.forEach((b) => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('is-active'); btn.setAttribute('aria-selected', 'true');
    modo = btn.getAttribute('data-valor');
    const mostra2d = modo === '2d';
    rowAngulo.hidden = !mostra2d; rAngulo.hidden = !mostra2d;
    if (!rodando) { montarCenaInicial(); desenhar(); }
  }));
  bColidir.addEventListener('click', () => { if (!rodando) colidir(); });

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);

  function aoVisibilidade() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  }
  document.addEventListener('visibilitychange', aoVisibilidade);

  // --- início ---
  atualizarRotulos();
  reiniciar();
  raf = requestAnimationFrame(passo);

  // autoteste de sanidade silencioso (não falha a montagem)
  autoteste();

  return {
    destruir() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', aoVisibilidade);
      container.innerHTML = '';
    },
  };
}
