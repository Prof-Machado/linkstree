// ============================================================
// FÍSICA — Mecânica · Forças
// Dois sub-modos (abas internas): DCL/equilíbrio (até 3 forças
// arrastáveis pela ponta da seta + peso automático) e Atwood
// (fórmula fechada — nunca integrar F=ma ingenuamente aqui,
// porque T depende de a que depende de T; só anima x(t)=½at²).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

const G = 9.8; // m/s², fonte: valor-padrão didático (igual Linha)

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — DCL/equilíbrio
// --------------------------------------------------------
// Força = { modulo (N, ≥0), angulo (graus, convenção matemática:
// 0°=+x, sentido anti-horário, eixo y pra cima), ativa (bool) }.
function componentesForca(forca) {
  if (!forca || !forca.ativa || forca.modulo <= 0) return { fx: 0, fy: 0 };
  const rad = (forca.angulo * Math.PI) / 180;
  return { fx: forca.modulo * Math.cos(rad), fy: forca.modulo * Math.sin(rad) };
}

function somaForcas(forcas) {
  let fx = 0, fy = 0;
  for (const f of forcas) {
    const c = componentesForca(f);
    fx += c.fx; fy += c.fy;
  }
  return { fx, fy };
}

// Peso automático: sempre ativo, aponta pra baixo (270° = -y).
function pesoForca(massa, g) {
  g = g === undefined ? G : g;
  return { modulo: Math.max(0, massa) * g, angulo: 270, ativa: true };
}

// Decomposição no plano inclinado (cap. 4/5): N = mgcosθ (eixo normal
// ao plano), tangencial = mgsenθ (eixo ao longo do plano). θ em graus.
function planoDecompor(massa, thetaGraus, g) {
  g = g === undefined ? G : g;
  const theta = (thetaGraus * Math.PI) / 180;
  const peso = Math.max(0, massa) * g;
  return { normal: peso * Math.cos(theta), tangencial: peso * Math.sin(theta) };
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA PURA — Atwood (fórmula fechada)
// --------------------------------------------------------
// a > 0 sempre (módulo); quem acelera "pra baixo" é o corpo mais
// pesado. m1+m2=0 nunca deveria ocorrer (sliders começam em 0,5kg),
// mas trava em 0 em vez de dividir por zero.
function atwoodA(m1, m2, g) {
  g = g === undefined ? G : g;
  const soma = m1 + m2;
  if (soma <= 0) return 0;
  return (g * Math.abs(m1 - m2)) / soma;
}

function atwoodT(m1, m2, g) {
  g = g === undefined ? G : g;
  const soma = m1 + m2;
  if (soma <= 0) return 0;
  return (2 * m1 * m2 * g) / soma;
}

// a com sinal: positivo quando m1 desce (m1 > m2). Usado só para o
// invariante — cruza duas fórmulas fechadas independentes (T e a) e
// prova que m1·g - T = m1·a_sinal algebricamente, não por construção.
function atwoodASinal(m1, m2, g) {
  g = g === undefined ? G : g;
  const soma = m1 + m2;
  if (soma <= 0) return 0;
  return (g * (m1 - m2)) / soma;
}

// Posição do corpo que desce (ou sobe, se a<0 em módulo) com a cte.
function atwoodX(a, t) { return 0.5 * a * t * t; }

// --------------------------------------------------------
// CAPÍTULO 03: AUTOTESTE DE BIBLIOTECA (node --check + console.assert)
// --------------------------------------------------------
function autoteste() {
  // (a) 3 forças a 120°, módulos iguais → ΣF=(0,0) exato (1e-12).
  const tres = [10, 10, 10].map((modulo, i) => ({ modulo, angulo: i * 120, ativa: true }));
  const s3 = somaForcas(tres);
  console.assert(Math.abs(s3.fx) < 1e-12 && Math.abs(s3.fy) < 1e-12, 'Forças: 3 a 120° deveria somar (0,0), deu ' + JSON.stringify(s3));

  // (b) duas colineares opostas, módulos iguais → ΣF=0.
  const duas = [{ modulo: 15, angulo: 0, ativa: true }, { modulo: 15, angulo: 180, ativa: true }];
  const s2 = somaForcas(duas);
  console.assert(Math.abs(s2.fx) < 1e-9 && Math.abs(s2.fy) < 1e-9, 'Forças: colineares opostas deveriam somar 0, deu ' + JSON.stringify(s2));

  // (c) plano 30°, m=2kg → N=mgcos30°, tangencial=mgsen30°.
  const dec = planoDecompor(2, 30);
  const nEsperado = 2 * G * Math.cos(Math.PI / 6);
  const tEsperado = 2 * G * Math.sin(Math.PI / 6);
  console.assert(Math.abs(dec.normal - nEsperado) < 1e-9, 'Forças: N do plano errado, deu ' + dec.normal);
  console.assert(Math.abs(dec.tangencial - tEsperado) < 1e-9, 'Forças: tangencial do plano errado, deu ' + dec.tangencial);

  // Atwood: cruzamento m1·g - T = m1·a_sinal (duas fórmulas independentes).
  const m1 = 3, m2 = 5;
  const T = atwoodT(m1, m2), aSinal = atwoodASinal(m1, m2);
  const esquerda = m1 * G - T, direita = m1 * aSinal;
  console.assert(Math.abs(esquerda - direita) < 1e-9, 'Forças: invariante Atwood ΣF=ma não bateu');

  return { s3, s2, dec, T, aSinal };
}

export const fisica = {
  G, componentesForca, somaForcas, pesoForca, planoDecompor,
  atwoodA, atwoodT, atwoodASinal, atwoodX, autoteste,
};

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETOR (padrão comum §0 do FISICA-ESPEC)
// --------------------------------------------------------
const COR_RES = '#ff453a';   // força resultante
const COR_F = '#5e5ce6';     // forças individuais (inclui peso)

function escalaVetorPx(mag, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  return Math.max(12, Math.min(70, L));
}

// Converte comprimento em px de volta pra magnitude (inverso exato de
// escalaVetorPx) — usado pra arrastar a ponta da seta e ler o módulo.
function magnitudeDePx(comp, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const razao = Math.max(0, comp) / basePx;
  return r * Math.pow(razao, 3);
}

// Seta estilo ÓRBITAS: traço + duas pontas finas (nunca polígono
// cheio). `ang` em rad, eixo tela (y cresce pra baixo).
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
  return { x2, y2 };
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
    '<div class="lab-stage" id="fsPalco">' +
      '<canvas id="fsTela" tabindex="0" role="img" ' +
        'aria-label="Forças. Arraste a ponta das setas para ajustar módulo e ângulo; Espaço pausa; R reinicia; Enter solta o Atwood."></canvas>' +
      '<span class="ds-pill is-info" id="fsLegenda" style="position:absolute;left:10px;bottom:10px;background:rgba(10,17,28,0.55);"></span>' +
      '<p class="lab-hint" id="fsDica" aria-live="polite">Arraste a ponta de uma força</p>' +
    '</div>' +
    '<aside class="lab-panel" id="fsPainel">' +
      '<section class="lab-card">' +
        '<h2>Modo</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo" id="fsAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modo="dcl">DCL</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="atwood">Atwood</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card" id="fsCardDcl">' +
        '<h2>Corpo</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fsMassa">m</label><output id="fsOMassa">2,0 kg</output></div>' +
        '<input class="ds-range" id="fsMassa" type="range" min="0.5" max="20" step="0.5" value="2">' +
        '<div class="lab-row"><span class="lab-key">P (auto)</span><output id="fsOPeso">19,6 N</output></div>' +
        '<h2 style="margin-top:var(--s-3)">Força selecionada</h2>' +
        '<div class="lab-chips" id="fsChips">' +
          '<button class="lab-chip is-on" type="button" data-f="0">F1</button>' +
          '<button class="lab-chip" type="button" data-f="1">F2</button>' +
          '<button class="lab-chip" type="button" data-f="2">F3</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="fsAtiva">Ativa</label><label class="ds-switch"><input id="fsAtiva" type="checkbox" checked><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="fsModulo">F</label><output id="fsOModulo">30 N</output></div>' +
        '<input class="ds-range" id="fsModulo" type="range" min="0" max="100" step="1" value="30">' +
        '<div class="lab-row"><label class="lab-key" for="fsAngulo">θ</label><output id="fsOAngulo">90°</output></div>' +
        '<input class="ds-range" id="fsAngulo" type="range" min="0" max="360" step="1" value="90">' +
      '</section>' +
      '<section class="lab-card" id="fsCardAtwood" hidden>' +
        '<h2>Massas</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fsM1">m₁</label><output id="fsOM1">3,0 kg</output></div>' +
        '<input class="ds-range" id="fsM1" type="range" min="0.1" max="10" step="0.1" value="3">' +
        '<div class="lab-row"><label class="lab-key" for="fsM2">m₂</label><output id="fsOM2">5,0 kg</output></div>' +
        '<input class="ds-range" id="fsM2" type="range" min="0.1" max="10" step="0.1" value="5">' +
        '<button class="lab-btn is-primary" id="fsSoltar" type="button" aria-keyshortcuts="Enter">Soltar</button>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2 id="fsInvTitulo">Invariante: ΣF=ma</h2>' +
        '<div class="lab-row"><span class="lab-key" id="fsInvLabelEsq">ΣF</span><output id="fsOInvEsq">—</output></div>' +
        '<div class="lab-row"><span class="lab-key" id="fsInvLabelDir">m·a</span><output id="fsOInvDir">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δ|</span>' +
          '<span class="fis-par"><output id="fsOInvErro">—</output><span class="ds-pill is-ok" id="fsPInvErro">Confere</span></span>' +
        '</div>' +
        '<div class="lab-row" id="fsLinhaEquilibrio"><span class="lab-key">Estado</span><span class="ds-pill is-wait" id="fsPEquilibrio">—</span></div>' +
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
  const palco = container.querySelector('#fsPalco');
  const painel = container.querySelector('#fsPainel');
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
  const tela = container.querySelector('#fsTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#fsDica');
  const legenda = container.querySelector('#fsLegenda');
  const abas = container.querySelectorAll('#fsAbas .ds-segment');
  const cardDcl = container.querySelector('#fsCardDcl');
  const cardAtwood = container.querySelector('#fsCardAtwood');
  const linhaEquilibrio = container.querySelector('#fsLinhaEquilibrio');

  const rMassa = container.querySelector('#fsMassa'), oMassa = container.querySelector('#fsOMassa');
  const oPeso = container.querySelector('#fsOPeso');
  const chips = container.querySelectorAll('#fsChips .lab-chip');
  const chkAtiva = container.querySelector('#fsAtiva');
  const rModulo = container.querySelector('#fsModulo'), oModulo = container.querySelector('#fsOModulo');
  const rAngulo = container.querySelector('#fsAngulo'), oAngulo = container.querySelector('#fsOAngulo');

  const rM1 = container.querySelector('#fsM1'), oM1 = container.querySelector('#fsOM1');
  const rM2 = container.querySelector('#fsM2'), oM2 = container.querySelector('#fsOM2');
  const bSoltar = container.querySelector('#fsSoltar');

  const invTitulo = container.querySelector('#fsInvTitulo');
  const invLabelEsq = container.querySelector('#fsInvLabelEsq');
  const invLabelDir = container.querySelector('#fsInvLabelDir');
  const oInvEsq = container.querySelector('#fsOInvEsq');
  const oInvDir = container.querySelector('#fsOInvDir');
  const oInvErro = container.querySelector('#fsOInvErro');
  const pInvErro = container.querySelector('#fsPInvErro');
  const pEquilibrio = container.querySelector('#fsPEquilibrio');

  // --------------------------------------------------------
  // CAPÍTULO 06: ESTADO
  // --------------------------------------------------------
  let modo = 'dcl';
  // até 3 forças arrastáveis; F1 e F2 começam ativas, F3 desligada.
  const forcasDcl = [
    { modulo: 30, angulo: 90, ativa: true },
    { modulo: 30, angulo: 0, ativa: true },
    { modulo: 20, angulo: 200, ativa: false },
  ];
  let selecionada = 0;
  let arrastando = -1;     // índice da força sendo arrastada (-1 = nenhuma)
  let snapshotArrasto = null; // pra Esc cancelar

  // Atwood: Configurando → Rodando → Pausado → Terminado.
  let rodando = false, pausado = false, terminado = 0;
  let tSim = 0;
  let refAtwood = { m1: 3, m2: 5, a: 0, aSinal: 0, T: 0, xMax: 1.1 };

  function valoresDcl() { return { massa: parseFloat(rMassa.value) }; }
  function valoresAtwood() { return { m1: parseFloat(rM1.value), m2: parseFloat(rM2.value) }; }

  // --------------------------------------------------------
  // CAPÍTULO 07: TROCA DE SUB-MODO
  // --------------------------------------------------------
  function selecionarModo(novo) {
    if (novo === modo) return;
    modo = novo;
    rodando = false; pausado = false; terminado = 0; arrastando = -1;
    abas.forEach((b) => {
      const ativo = b.dataset.modo === modo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardDcl.hidden = modo !== 'dcl';
    cardAtwood.hidden = modo !== 'atwood';
    linhaEquilibrio.hidden = modo !== 'dcl';
    invTitulo.textContent = modo === 'dcl' ? 'Invariante: ΣF=ma' : 'Invariante: ΣF=ma (Atwood)';
    invLabelEsq.textContent = modo === 'dcl' ? 'ΣF' : 'm₁g - T';
    invLabelDir.textContent = modo === 'dcl' ? 'm·a' : 'm₁·a';
    dica.textContent = modo === 'dcl' ? 'Arraste a ponta de uma força' : 'Ajuste m₁, m₂ — Soltar inicia';
    legenda.textContent = modo === 'dcl' ? '● F  ● ΣF' : '● F';
    atualizar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarModo(b.dataset.modo)));

  // --------------------------------------------------------
  // CAPÍTULO 08: DCL — seleção de força, sliders, switch
  // --------------------------------------------------------
  function sincronizarPainelForca() {
    const f = forcasDcl[selecionada];
    rModulo.value = String(f.modulo);
    rAngulo.value = String(f.angulo);
    chkAtiva.checked = f.ativa;
    oModulo.textContent = Math.round(f.modulo) + ' N';
    oAngulo.textContent = Math.round(f.angulo) + '°';
  }
  chips.forEach((chip) => chip.addEventListener('click', () => {
    selecionada = parseInt(chip.dataset.f, 10);
    chips.forEach((c) => c.classList.toggle('is-on', c === chip));
    sincronizarPainelForca();
  }));
  rModulo.addEventListener('input', () => {
    forcasDcl[selecionada].modulo = parseFloat(rModulo.value);
    oModulo.textContent = Math.round(forcasDcl[selecionada].modulo) + ' N';
    atualizar();
  });
  rAngulo.addEventListener('input', () => {
    forcasDcl[selecionada].angulo = parseFloat(rAngulo.value);
    oAngulo.textContent = Math.round(forcasDcl[selecionada].angulo) + '°';
    atualizar();
  });
  chkAtiva.addEventListener('change', () => {
    forcasDcl[selecionada].ativa = chkAtiva.checked;
    atualizar();
  });
  rMassa.addEventListener('input', () => {
    oMassa.textContent = fmt(parseFloat(rMassa.value), 1) + ' kg';
    atualizar();
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: ATWOOD — ação principal, pausa, reinício
  // --------------------------------------------------------
  function soltar() {
    const v = valoresAtwood();
    const a = atwoodA(v.m1, v.m2), aSinal = atwoodASinal(v.m1, v.m2), T = atwoodT(v.m1, v.m2);
    refAtwood = { m1: v.m1, m2: v.m2, a, aSinal, T, xMax: 1.1 };
    tSim = 0; rodando = true; pausado = false; terminado = 0;
    dica.textContent = 'Caindo — Espaço pausa, R reinicia';
  }
  function acaoPrincipal() {
    if (modo !== 'atwood' || rodando) return;
    soltar();
  }
  function alternarPausa() {
    if (modo !== 'atwood' || !rodando) return;
    pausado = !pausado;
    dica.textContent = pausado ? 'Pausado' : 'Caindo — Espaço pausa, R reinicia';
  }
  function reiniciar() {
    if (modo === 'atwood') {
      rodando = false; pausado = false; terminado = 0; tSim = 0;
      dica.textContent = 'Ajuste m₁, m₂ — Soltar inicia';
    } else {
      cancelarArrasto();
    }
    atualizar();
  }
  bSoltar.addEventListener('click', acaoPrincipal);
  function ligarRange(input, fn) { input.addEventListener('input', fn); }
  ligarRange(rM1, () => { oM1.textContent = fmt(parseFloat(rM1.value), 1) + ' kg'; atualizar(); });
  ligarRange(rM2, () => { oM2.textContent = fmt(parseFloat(rM2.value), 1) + ' kg'; atualizar(); });

  // Shift = passo grande nos ranges com foco (convenção do padrão comum).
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
  [rMassa, rModulo, rAngulo, rM1, rM2].forEach((input) => {
    input.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) passoGrande(input, e);
    });
  });

  // --------------------------------------------------------
  // CAPÍTULO 10: MUNDO ↔ PIXEL
  // --------------------------------------------------------
  const refForcaPx = 50; // N, magnitude típica pra escala de vetor
  function origemDcl() {
    const w = tela.clientWidth, h = tela.clientHeight;
    return { x: w / 2, y: h / 2 };
  }
  // ponta (px) de uma força na tela, a partir da origem — ângulo
  // matemático (y pra cima) convertido pro eixo da tela (y pra baixo).
  function pontaForcaPx(forca, origem) {
    const comp = escalaVetorPx(forca.modulo, refForcaPx, 40);
    const rad = (forca.angulo * Math.PI) / 180;
    return { x: origem.x + Math.cos(rad) * comp, y: origem.y - Math.sin(rad) * comp, comp, rad };
  }

  // --------------------------------------------------------
  // CAPÍTULO 11: ARRASTO — ponta de cada força (DCL)
  // --------------------------------------------------------
  function posPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function cancelarArrasto() {
    if (arrastando >= 0 && snapshotArrasto) {
      forcasDcl[arrastando].modulo = snapshotArrasto.modulo;
      forcasDcl[arrastando].angulo = snapshotArrasto.angulo;
      if (arrastando === selecionada) sincronizarPainelForca();
    }
    arrastando = -1; snapshotArrasto = null;
  }
  tela.addEventListener('pointerdown', (e) => {
    if (modo !== 'dcl') return;
    const p = posPointer(e);
    const origem = origemDcl();
    for (let i = 0; i < forcasDcl.length; i++) {
      if (!forcasDcl[i].ativa) continue;
      const pv = pontaForcaPx(forcasDcl[i], origem);
      if (Math.hypot(p.x - pv.x, p.y - pv.y) <= 18) {
        arrastando = i;
        snapshotArrasto = { modulo: forcasDcl[i].modulo, angulo: forcasDcl[i].angulo };
        selecionada = i;
        chips.forEach((c) => c.classList.toggle('is-on', parseInt(c.dataset.f, 10) === i));
        sincronizarPainelForca();
        tela.setPointerCapture(e.pointerId);
        break;
      }
    }
  });
  tela.addEventListener('pointermove', (e) => {
    if (arrastando < 0) return;
    const p = posPointer(e);
    const origem = origemDcl();
    const dx = p.x - origem.x, dy = origem.y - p.y; // y da tela cresce pra baixo
    const comp = Math.max(0, Math.min(70, Math.hypot(dx, dy)));
    const anguloRad = Math.atan2(dy, dx);
    let angulo = (anguloRad * 180) / Math.PI;
    if (angulo < 0) angulo += 360;
    const modulo = Math.max(0, Math.min(100, magnitudeDePx(comp, refForcaPx, 40)));
    forcasDcl[arrastando].modulo = modulo;
    forcasDcl[arrastando].angulo = angulo;
    if (arrastando === selecionada) sincronizarPainelForca();
    atualizar();
  });
  function soltarArrasto() { arrastando = -1; snapshotArrasto = null; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // --------------------------------------------------------
  // CAPÍTULO 12: TECLADO (Espaço/R/Enter/Esc, sem roubar foco)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (e.key === ' ' && !emControle) { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r' && !emControle) { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter' && !emControle) { acaoPrincipal(); e.preventDefault(); }
    else if (e.key === 'Escape') { cancelarArrasto(); atualizar(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 13: LEITURAS + INVARIANTE
  // --------------------------------------------------------
  function atualizar() {
    if (modo === 'dcl') {
      const v = valoresDcl();
      const peso = pesoForca(v.massa);
      oPeso.textContent = fmt(peso.modulo, 1) + ' N';
      const todas = forcasDcl.concat([peso]);
      const soma = somaForcas(todas);
      const modSoma = Math.hypot(soma.fx, soma.fy);

      // ΣF (soma vetor a vetor) × m·a (a=ΣF/m) — mostra os dois lados
      // da equação, mesmo sendo algébrico por construção no DCL
      // estático (sem integração — é um diagrama, não uma trajetória).
      const a = { ax: soma.fx / Math.max(v.massa, 1e-9), ay: soma.fy / Math.max(v.massa, 1e-9) };
      const ma = { fx: a.ax * v.massa, fy: a.ay * v.massa };
      const erro = Math.hypot(soma.fx - ma.fx, soma.fy - ma.fy);
      oInvEsq.textContent = '(' + fmt(soma.fx, 1) + ', ' + fmt(soma.fy, 1) + ') N';
      oInvDir.textContent = '(' + fmt(ma.fx, 1) + ', ' + fmt(ma.fy, 1) + ') N';
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < 1e-6;
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pInvErro.textContent = ok ? 'Confere' : 'Divergindo';

      const equilibrio = modSoma < 0.5;
      pEquilibrio.className = 'ds-pill ' + (equilibrio ? 'is-ok' : 'is-wait');
      pEquilibrio.textContent = equilibrio ? 'Equilíbrio' : '|ΣF| = ' + fmt(modSoma, 1) + ' N';
    } else {
      const v = valoresAtwood();
      const a = rodando ? refAtwood.a : atwoodA(v.m1, v.m2);
      const T = rodando ? refAtwood.T : atwoodT(v.m1, v.m2);
      const m1 = rodando ? refAtwood.m1 : v.m1;
      const aSinal = rodando ? refAtwood.aSinal : atwoodASinal(v.m1, v.m2);

      const esquerda = m1 * G - T;
      const direita = m1 * aSinal;
      const erro = Math.abs(esquerda - direita);
      oInvEsq.textContent = fmt(esquerda, 2) + ' N';
      oInvDir.textContent = fmt(direita, 2) + ' N';
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < 1e-6;
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pInvErro.textContent = ok ? 'Confere' : 'Divergindo';

      if (terminado) dica.textContent = 'Parou — a = ' + fmt(refAtwood.a, 2) + ' m/s², T = ' + fmt(refAtwood.T, 1) + ' N';
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: DESENHO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharDcl() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const origem = origemDcl();
    const v = valoresDcl();
    const peso = pesoForca(v.massa);
    const todas = forcasDcl.concat([peso]);

    // corpo (quadrado no centro)
    ctx.fillStyle = 'rgba(169,211,255,0.18)'; ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 1.5;
    ctx.fillRect(origem.x - 16, origem.y - 16, 32, 32);
    ctx.strokeRect(origem.x - 16, origem.y - 16, 32, 32);

    // forças individuais (roxo), inclui peso automático
    todas.forEach((f, i) => {
      if (!f.ativa || f.modulo <= 0) return;
      const comp = escalaVetorPx(f.modulo, refForcaPx, 40);
      const rad = (f.angulo * Math.PI) / 180;
      const angTela = -rad; // y da tela invertido
      const tracejado = i === arrastando;
      seta(ctx, origem.x, origem.y, angTela, comp, COR_F, 1.4, tracejado);
      const rotulo = (i < forcasDcl.length ? 'F' + (i + 1) : 'P') + ' = ' + Math.round(f.modulo) + ' N';
      rotuloVetor(ctx, origem.x, origem.y, angTela, comp, rotulo, COR_F);
    });

    // resultante (vermelho, mais grossa)
    const soma = somaForcas(todas);
    const modSoma = Math.hypot(soma.fx, soma.fy);
    if (modSoma > 1e-6) {
      const compR = escalaVetorPx(modSoma, refForcaPx, 40);
      const angR = Math.atan2(-soma.fy, soma.fx);
      seta(ctx, origem.x, origem.y, angR, compR, COR_RES, 2.2, false);
      rotuloVetor(ctx, origem.x, origem.y, angR, compR, 'ΣF = ' + fmt(modSoma, 1) + ' N', COR_RES);
    }
  }

  function desenharAtwood() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const escalaPx = Math.min(w, h) / 3; // px por metro, visual
    const cx = w / 2, cyPolia = 28;
    const raioPolia = 16;

    // polia
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cyPolia, raioPolia, 0, Math.PI * 2); ctx.stroke();

    const baseY = h / 2;
    const t = rodando ? Math.min(tSim, Math.sqrt((2 * refAtwood.xMax) / Math.max(refAtwood.a, 1e-9))) : 0;
    const x = rodando ? atwoodX(refAtwood.a, t) : 0; // deslocamento (m), ≥0
    const desloc = Math.min(x, refAtwood.xMax) * escalaPx;

    // quem desce depende do sinal: m1>m2 desce m1 (esquerda), senão m2 (direita)
    const m1Desce = (rodando ? refAtwood.m1 : parseFloat(rM1.value)) >= (rodando ? refAtwood.m2 : parseFloat(rM2.value));
    const y1 = baseY + (m1Desce ? desloc : -desloc);
    const y2 = baseY + (m1Desce ? -desloc : desloc);
    const x1 = cx - 60, x2 = cx + 60;

    ctx.strokeStyle = 'rgba(169,211,255,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x1, cyPolia); ctx.lineTo(x1, y1); ctx.moveTo(x2, cyPolia); ctx.lineTo(x2, y2); ctx.stroke();

    function massa(x, y, m, rotulo) {
      const lado = 14 + Math.min(16, m * 1.6);
      ctx.fillStyle = 'rgba(94,92,230,0.25)'; ctx.strokeStyle = COR_F; ctx.lineWidth = 1.4;
      ctx.fillRect(x - lado / 2, y, lado, lado);
      ctx.strokeRect(x - lado / 2, y, lado, lado);
      rotuloVetor(ctx, x, y + lado, 0, 0, rotulo, COR_F);
    }
    massa(x1, y1, rodando ? refAtwood.m1 : parseFloat(rM1.value), 'm₁');
    massa(x2, y2, rodando ? refAtwood.m2 : parseFloat(rM2.value), 'm₂');

    if (pausado) { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, w, h); }
  }

  function desenhar() {
    prepararTela();
    if (modo === 'dcl') desenharDcl(); else desenharAtwood();
    if (pausado && modo === 'dcl') { /* DCL não roda, pausa só vale pro Atwood */ }
  }

  // --------------------------------------------------------
  // CAPÍTULO 15: LOOP (RAF, pausa quando a aba some)
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (modo === 'atwood' && rodando && !pausado) {
      tSim += dt;
      const a = Math.max(refAtwood.a, 1e-9);
      const tFim = Math.sqrt((2 * refAtwood.xMax) / a);
      if (tSim >= tFim) {
        tSim = tFim; rodando = false; terminado = agora;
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
  // CAPÍTULO 16: INÍCIO E DESMONTAGEM
  // --------------------------------------------------------
  ajustarLayout();
  sincronizarPainelForca();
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
