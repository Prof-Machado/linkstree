// ============================================================
// FÍSICA — Mecânica · Vetores & Referenciais (cap. 3, módulo irmão
// do Projétil/Circular). Dois sub-modos (abas internas): Soma/
// Diferença (álgebra vetorial pura, origem comum, sem trajetória)
// e Velocidade relativa (v_rel = v_A − v_B, com presets de rotas
// reais entre capitais via coordenadas IBGE e projeção plana local).
// Sem integração nem RAF contínuo: é um diagrama estático que
// redesenha a cada interação, não uma animação (shortcut: nada
// evolui no tempo aqui — upgrade só se um dia este módulo ganhar
// movimento, o que a espec marca como fora de escopo).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — álgebra vetorial (origem comum)
// --------------------------------------------------------
function vSoma(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
function vSub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; } // a - b
function vMod(v) { return Math.hypot(v.x, v.y); }
function vAng(v) { return Math.atan2(v.y, v.x); } // rad, matemático (y pra cima)
function vDeAngMod(anguloRad, modulo) { return { x: modulo * Math.cos(anguloRad), y: modulo * Math.sin(anguloRad) }; }

// Ângulo entre dois vetores (0..π rad), por produto escalar.
function anguloEntre(a, b) {
  const ma = vMod(a), mb = vMod(b);
  if (ma < 1e-12 || mb < 1e-12) return 0;
  const cos = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (ma * mb)));
  return Math.acos(cos);
}

// Invariante 1 — fechamento vetorial: a + (b-a) deve bater com b
// exatamente (identidade algébrica; só erro de ponto flutuante).
function fechamentoErro(a, b) {
  const ponto = vSoma(a, vSub(b, a));
  return vMod(vSub(ponto, b));
}

// Invariante 2 — limites do triângulo: ||a|-|b|| ≤ |a+b| ≤ |a|+|b|.
function limitesTriangulo(a, b) {
  const ma = vMod(a), mb = vMod(b);
  const min = Math.abs(ma - mb), max = ma + mb;
  const somaMod = vMod(vSoma(a, b));
  const dentro = somaMod >= min - 1e-9 && somaMod <= max + 1e-9;
  return { min, max, somaMod, dentro };
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA PURA — velocidade relativa e geografia
// --------------------------------------------------------
// Coordenadas de capitais (fonte: IBGE, graus decimais, lat/lon).
const CIDADES = {
  brasilia: { nome: 'Brasília', lat: -15.7939, lon: -47.8828 },
  belem: { nome: 'Belém', lat: -1.4558, lon: -48.5039 },
  manaus: { nome: 'Manaus', lat: -3.1190, lon: -60.0217 },
  saopaulo: { nome: 'São Paulo', lat: -23.5505, lon: -46.6333 },
  riodejaneiro: { nome: 'Rio de Janeiro', lat: -22.9068, lon: -43.1729 },
  belohorizonte: { nome: 'Belo Horizonte', lat: -19.9167, lon: -43.9345 },
};

const RAIO_TERRA_KM = 6371; // fonte: IUGG, raio médio

// Projeção plana local (válida pra distâncias curtas, erro<5% — fora
// de escopo a projeção geográfica exata, ver espec cap.3).
// x = R·Δλ·cos(φ̄), y = R·Δφ, com φ̄ a latitude média em rad.
function projecaoLocal(lat0, lon0, lat, lon) {
  const rad = Math.PI / 180;
  const phiMed = ((lat0 + lat) / 2) * rad;
  const dLon = (lon - lon0) * rad;
  const dLat = (lat - lat0) * rad;
  return { x: RAIO_TERRA_KM * dLon * Math.cos(phiMed), y: RAIO_TERRA_KM * dLat };
}

function velocidadeRelativa(vA, vB) { return vSub(vA, vB); }

const PRESETS_REL = [
  { id: 'bsb', nome: 'Brasília → Belém/Manaus', origem: 'brasilia', destinoA: 'belem', destinoB: 'manaus' },
  { id: 'sp', nome: 'São Paulo → Rio/BH', origem: 'saopaulo', destinoA: 'riodejaneiro', destinoB: 'belohorizonte' },
];

// --------------------------------------------------------
// CAPÍTULO 03: AUTOTESTE DE BIBLIOTECA (node --check + console.assert)
// --------------------------------------------------------
function autoteste() {
  const a = { x: 3, y: -2 }, b = { x: -5, y: 4 };
  const erroFechamento = fechamentoErro(a, b);
  console.assert(erroFechamento < 1e-9, 'Fechamento a+(b-a)=b deveria ser ~0, deu ' + erroFechamento);

  const tri = limitesTriangulo(a, b);
  console.assert(tri.dentro, 'Limites do triângulo deveriam conter |a+b|');

  const vA = { x: 10, y: 0 }, vB = { x: 0, y: 10 };
  const rel = velocidadeRelativa(vA, vB);
  console.assert(Math.abs(rel.x - 10) < 1e-9 && Math.abs(rel.y + 10) < 1e-9, 'v_rel=vA-vB errado');

  const bsb = CIDADES.brasilia, belem = CIDADES.belem;
  const p = projecaoLocal(bsb.lat, bsb.lon, belem.lat, belem.lon);
  console.assert(!Number.isNaN(p.x) && !Number.isNaN(p.y) && vMod(p) > 1000, 'Projeção Brasília→Belém devia dar centenas de km, deu ' + JSON.stringify(p));

  return { erroFechamento, tri, rel, p };
}

export const fisica = {
  vSoma, vSub, vMod, vAng, vDeAngMod, anguloEntre, fechamentoErro, limitesTriangulo,
  projecaoLocal, velocidadeRelativa, CIDADES, PRESETS_REL, RAIO_TERRA_KM, autoteste,
};

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETOR (padrão comum §0 do FISICA-ESPEC)
// --------------------------------------------------------
const COR_A = '#5e5ce6';     // vetor a / vA (roxo, "forças individuais")
const COR_B = '#5aa8f5';     // vetor b / vB (azul-aço, "velocidade")
const COR_SOMA = '#ff453a';  // resultante a+b (vermelho)
const COR_DIF = '#40cbe0';   // diferença b-a / v_rel (teal)

function escalaVetorPx(mag, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  return Math.max(12, Math.min(70, L));
}
function magnitudeDePx(comp, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const razao = Math.max(0, comp) / basePx;
  return r * Math.pow(razao, 3);
}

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

// Arco do ângulo entre duas setas (tela), rotulado no meio do arco.
function arcoAngulo(ctx, cx, cy, angTela1, angTela2, raio, cor, textoGraus) {
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);
  ctx.beginPath(); ctx.arc(cx, cy, raio, angTela1, angTela2, false); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  const meio = (angTela1 + angTela2) / 2;
  rotuloVetor(ctx, cx, cy, meio, raio, textoGraus, cor);
}

function fmt(n, casas) {
  if (!isFinite(n)) return n > 0 ? '∞' : (n < 0 ? '-∞' : '—');
  return n.toFixed(casas).replace('.', ',');
}
function fmtVetor(v, casas, unidade) {
  return '(' + fmt(v.x, casas) + ', ' + fmt(v.y, casas) + ') ' + unidade;
}

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM + interação)
// --------------------------------------------------------
export function montar(container /*, utilidades */) {
  container.innerHTML =
    '<div class="lab-stage" id="vrPalco">' +
      '<canvas id="vrTela" tabindex="0" role="img" ' +
        'aria-label="Vetores e referenciais. Arraste a ponta de a ou b; setas do controle com foco ajustam módulo e ângulo; 1 e 2 trocam de aba."></canvas>' +
      '<span class="ds-pill is-info" id="vrLegenda" style="position:absolute;left:10px;bottom:10px;background:rgba(10,17,28,0.55);"></span>' +
      '<p class="lab-hint" id="vrDica" aria-live="polite">Arraste a ponta de a ou b</p>' +
    '</div>' +
    '<aside class="lab-panel" id="vrPainel">' +
      '<section class="lab-card">' +
        '<h2>Aba</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo" id="vrAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modo="soma">Soma/Diferença</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="relativa">Velocidade relativa</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card" id="vrCardPresets" hidden>' +
        '<h2>Rota</h2>' +
        '<div class="lab-chips" id="vrPresets">' +
          '<button class="lab-chip is-on" type="button" data-preset="0">Brasília</button>' +
          '<button class="lab-chip" type="button" data-preset="1">São Paulo</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Vetor selecionado</h2>' +
        '<div class="lab-chips" id="vrChips">' +
          '<button class="lab-chip is-on" type="button" data-v="a">a</button>' +
          '<button class="lab-chip" type="button" data-v="b">b</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" id="vrLabelModulo" for="vrModulo">|a|</label><output id="vrOModulo">20,0 m</output></div>' +
        '<input class="ds-range" id="vrModulo" type="range" min="0" max="40" step="0.5" value="20">' +
        '<div class="lab-row"><label class="lab-key" for="vrAngulo">ângulo</label><output id="vrOAngulo">30°</output></div>' +
        '<input class="ds-range" id="vrAngulo" type="range" min="0" max="360" step="1" value="30">' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Leituras</h2>' +
        '<div class="lab-row"><span class="lab-key" id="vrLabelSoma">a+b</span><output id="vrOSoma">—</output></div>' +
        '<div class="lab-row"><span class="lab-key" id="vrLabelDif">b−a</span><output id="vrODiferenca">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">ângulo(a,b)</span><output id="vrOAnguloEntre">—</output></div>' +
        '<div class="lab-row" id="vrLinhaLosango" hidden><span class="lab-key">Forma</span><span class="ds-pill is-info">Losango: diagonais ⊥</span></div>' +
        '<div class="lab-row"><span class="lab-key">Estado</span><span class="ds-pill is-wait" id="vrPParalelo">—</span></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Invariante: fechamento a+(b−a)=b</h2>' +
        '<div class="lab-row"><span class="lab-key">a+(b−a)</span><output id="vrOInvNum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">b</span><output id="vrOInvAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δ|</span>' +
          '<span class="fis-par"><output id="vrOInvErro">—</output><span class="ds-pill is-ok" id="vrPInvErro">Confere</span></span>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">Limites do triângulo</span><output id="vrOTriLimites">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|a+b| nos limites</span><span class="ds-pill is-ok" id="vrPTriLimites">Confere</span></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Teclado</h2>' +
        '<span class="fis-teclas">' +
          '<span class="lab-kbd">Tab</span> alterna foco' +
          '<span class="lab-kbd">←→↑↓</span> ajusta' +
          '<span class="lab-kbd">Shift</span> passo grande' +
          '<span class="lab-kbd">1/2</span> aba' +
        '</span>' +
      '</section>' +
    '</aside>';

  // layout: palco + painel lado a lado (empilha abaixo de 860px,
  // igual à regra do shell principal em system.css §12.5).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const palco = container.querySelector('#vrPalco');
  const painel = container.querySelector('#vrPainel');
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
  const tela = container.querySelector('#vrTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#vrDica');
  const legenda = container.querySelector('#vrLegenda');
  const abas = container.querySelectorAll('#vrAbas .ds-segment');
  const cardPresets = container.querySelector('#vrCardPresets');
  const presets = container.querySelectorAll('#vrPresets .lab-chip');
  const chips = container.querySelectorAll('#vrChips .lab-chip');
  const labelModulo = container.querySelector('#vrLabelModulo');
  const rModulo = container.querySelector('#vrModulo'), oModulo = container.querySelector('#vrOModulo');
  const rAngulo = container.querySelector('#vrAngulo'), oAngulo = container.querySelector('#vrOAngulo');
  const labelSoma = container.querySelector('#vrLabelSoma'), oSoma = container.querySelector('#vrOSoma');
  const labelDif = container.querySelector('#vrLabelDif'), oDiferenca = container.querySelector('#vrODiferenca');
  const oAnguloEntre = container.querySelector('#vrOAnguloEntre');
  const linhaLosango = container.querySelector('#vrLinhaLosango');
  const pParalelo = container.querySelector('#vrPParalelo');
  const oInvNum = container.querySelector('#vrOInvNum');
  const oInvAn = container.querySelector('#vrOInvAn');
  const oInvErro = container.querySelector('#vrOInvErro');
  const pInvErro = container.querySelector('#vrPInvErro');
  const oTriLimites = container.querySelector('#vrOTriLimites');
  const pTriLimites = container.querySelector('#vrPTriLimites');

  // --------------------------------------------------------
  // CAPÍTULO 06: ESTADO (um par a/b por aba — significado diferente)
  // --------------------------------------------------------
  let aba = 'soma';
  const estados = {
    soma: { a: { modulo: 20, angulo: 30 }, b: { modulo: 15, angulo: 120 } },
    relativa: { a: { modulo: 80, angulo: 0 }, b: { modulo: 40, angulo: 90 } },
  };
  const config = {
    soma: { unidade: 'm', min: 0, max: 40, step: 0.5, ref: 20, basePx: 40 },
    relativa: { unidade: 'km/h', min: 0, max: 900, step: 5, ref: 300, basePx: 40 },
  };
  let selecionado = 'a'; // 'a' | 'b'
  let presetAtual = 0;
  let arrastando = null; // 'a' | 'b' | null
  let snapshotArrasto = null;

  function vetores() { return estados[aba]; }
  function cfg() { return config[aba]; }

  // --------------------------------------------------------
  // CAPÍTULO 07: TROCA DE ABA
  // --------------------------------------------------------
  function selecionarAba(novo) {
    if (novo === aba) return;
    aba = novo;
    arrastando = null; snapshotArrasto = null;
    abas.forEach((b) => {
      const ativo = b.dataset.modo === aba;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardPresets.hidden = aba !== 'relativa';
    rModulo.min = String(cfg().min); rModulo.max = String(cfg().max); rModulo.step = String(cfg().step);
    labelSoma.textContent = aba === 'soma' ? 'a+b' : 'vA+vB';
    labelDif.textContent = aba === 'soma' ? 'b−a' : 'vA−vB (relativa)';
    dica.textContent = aba === 'soma' ? 'Arraste a ponta de a ou b' : 'Arraste a ponta de vA ou vB, ou escolha a rota';
    legenda.textContent = aba === 'soma' ? '● a  ● b  ● a+b  ● b−a' : '● vA  ● vB  ● vA−vB';
    sincronizarPainelVetor();
    renderizar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarAba(b.dataset.modo)));

  // --------------------------------------------------------
  // CAPÍTULO 08: SELEÇÃO DE VETOR, SLIDERS E PRESETS
  // --------------------------------------------------------
  function sincronizarPainelVetor() {
    const v = vetores()[selecionado];
    rModulo.value = String(v.modulo);
    rAngulo.value = String(v.angulo);
    labelModulo.textContent = '|' + (aba === 'soma' ? selecionado : (selecionado === 'a' ? 'vA' : 'vB')) + '|';
    oModulo.textContent = fmt(v.modulo, 1) + ' ' + cfg().unidade;
    oAngulo.textContent = Math.round(v.angulo) + '°';
    chips.forEach((c) => c.classList.toggle('is-on', c.dataset.v === selecionado));
  }
  chips.forEach((chip) => chip.addEventListener('click', () => {
    selecionado = chip.dataset.v;
    sincronizarPainelVetor();
    desenhar();
  }));
  rModulo.addEventListener('input', () => {
    vetores()[selecionado].modulo = parseFloat(rModulo.value);
    oModulo.textContent = fmt(vetores()[selecionado].modulo, 1) + ' ' + cfg().unidade;
    renderizar();
  });
  rAngulo.addEventListener('input', () => {
    vetores()[selecionado].angulo = parseFloat(rAngulo.value);
    oAngulo.textContent = Math.round(vetores()[selecionado].angulo) + '°';
    renderizar();
  });

  function aplicarPreset(indice) {
    presetAtual = indice;
    const preset = PRESETS_REL[indice];
    const o = CIDADES[preset.origem], dA = CIDADES[preset.destinoA], dB = CIDADES[preset.destinoB];
    const pA = projecaoLocal(o.lat, o.lon, dA.lat, dA.lon);
    const pB = projecaoLocal(o.lat, o.lon, dB.lat, dB.lon);
    let angA = vAng(pA) * 180 / Math.PI; if (angA < 0) angA += 360;
    let angB = vAng(pB) * 180 / Math.PI; if (angB < 0) angB += 360;
    estados.relativa.a.angulo = angA;
    estados.relativa.b.angulo = angB;
    sincronizarPainelVetor();
    renderizar();
  }
  presets.forEach((chip, i) => chip.addEventListener('click', () => {
    presets.forEach((c) => c.classList.toggle('is-on', c === chip));
    aplicarPreset(i);
  }));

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
  [rModulo, rAngulo].forEach((input) => {
    input.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) passoGrande(input, e);
    });
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: MUNDO ↔ PIXEL (origem comum no centro do palco)
  // --------------------------------------------------------
  function origemPx() {
    const w = tela.clientWidth, h = tela.clientHeight;
    return { x: w / 2, y: h / 2 };
  }
  function pontaVetorPx(v, origem) {
    const comp = escalaVetorPx(v.modulo, cfg().ref, cfg().basePx);
    const rad = (v.angulo * Math.PI) / 180;
    return { x: origem.x + Math.cos(rad) * comp, y: origem.y - Math.sin(rad) * comp, comp, rad };
  }

  // Posição de uma cidade em px dentro do palco (projeção local
  // centrada na cidade de origem do preset, fundo do mapa).
  function mapaCidades() {
    const preset = PRESETS_REL[presetAtual];
    const o = CIDADES[preset.origem], dA = CIDADES[preset.destinoA], dB = CIDADES[preset.destinoB];
    const pA = projecaoLocal(o.lat, o.lon, dA.lat, dA.lon);
    const pB = projecaoLocal(o.lat, o.lon, dB.lat, dB.lon);
    const maxKm = Math.max(vMod(pA), vMod(pB), 1);
    const origem = origemPx();
    const raioPx = Math.min(tela.clientWidth, tela.clientHeight) * 0.3;
    const escala = raioPx / maxKm;
    return {
      origem: { x: origem.x, y: origem.y, nome: o.nome },
      destinoA: { x: origem.x + pA.x * escala, y: origem.y - pA.y * escala, nome: dA.nome },
      destinoB: { x: origem.x + pB.x * escala, y: origem.y - pB.y * escala, nome: dB.nome },
    };
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: ARRASTO — ponta de a/b (origem comum, ambas as abas)
  // --------------------------------------------------------
  function posPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function cancelarArrasto() {
    if (arrastando && snapshotArrasto) {
      vetores()[arrastando].modulo = snapshotArrasto.modulo;
      vetores()[arrastando].angulo = snapshotArrasto.angulo;
      if (arrastando === selecionado) sincronizarPainelVetor();
    }
    arrastando = null; snapshotArrasto = null;
  }
  tela.addEventListener('pointerdown', (e) => {
    const p = posPointer(e);
    const origem = origemPx();
    for (const chave of ['a', 'b']) {
      const pv = pontaVetorPx(vetores()[chave], origem);
      if (Math.hypot(p.x - pv.x, p.y - pv.y) <= 18) {
        arrastando = chave;
        snapshotArrasto = { modulo: vetores()[chave].modulo, angulo: vetores()[chave].angulo };
        selecionado = chave;
        sincronizarPainelVetor();
        tela.setPointerCapture(e.pointerId);
        break;
      }
    }
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastando) return;
    const p = posPointer(e);
    const origem = origemPx();
    const dx = p.x - origem.x, dy = origem.y - p.y; // y da tela cresce pra baixo
    const comp = Math.max(0, Math.min(70, Math.hypot(dx, dy)));
    let angulo = Math.atan2(dy, dx) * 180 / Math.PI;
    if (angulo < 0) angulo += 360;
    const modulo = Math.max(cfg().min, Math.min(cfg().max, magnitudeDePx(comp, cfg().ref, cfg().basePx)));
    vetores()[arrastando].modulo = modulo;
    vetores()[arrastando].angulo = angulo;
    if (arrastando === selecionado) sincronizarPainelVetor();
    renderizar();
  });
  function soltarArrasto() { arrastando = null; snapshotArrasto = null; desenhar(); }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // --------------------------------------------------------
  // CAPÍTULO 11: TECLADO (1/2 troca de aba, Esc cancela arrasto)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (e.key === '1' && !emControle) { selecionarAba('soma'); e.preventDefault(); }
    else if (e.key === '2' && !emControle) { selecionarAba('relativa'); e.preventDefault(); }
    else if (e.key === 'Escape') { cancelarArrasto(); renderizar(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 12: LEITURAS + INVARIANTES
  // --------------------------------------------------------
  // Atualiza o painel numérico E redesenha o canvas — antes só o resize
  // chamava desenhar(), então sliders/chips/presets/abas deixavam o
  // desenho congelado com valores e rótulos antigos (bug de sincronismo).
  function renderizar() { atualizar(); desenhar(); }

  function atualizar() {
    const v = vetores();
    const a = vDeAngMod((v.a.angulo * Math.PI) / 180, v.a.modulo);
    const b = vDeAngMod((v.b.angulo * Math.PI) / 180, v.b.modulo);
    const u = cfg().unidade;

    const soma = vSoma(a, b);
    const dif = vSub(b, a);
    oSoma.textContent = fmtVetor(soma, 1, u);
    oDiferenca.textContent = fmtVetor(dif, 1, u);

    const anguloGraus = anguloEntre(a, b) * 180 / Math.PI;
    oAnguloEntre.textContent = fmt(anguloGraus, 1) + '°';

    const ma = v.a.modulo, mb = v.b.modulo;
    const losango = ma > 1e-9 && Math.abs(ma - mb) < 0.01 * Math.max(ma, mb);
    linhaLosango.hidden = !losango;

    if (anguloGraus < 2) { pParalelo.className = 'ds-pill is-wait'; pParalelo.textContent = 'Paralelo'; }
    else if (anguloGraus > 178) { pParalelo.className = 'ds-pill is-wait'; pParalelo.textContent = 'Antiparalelo'; }
    else { pParalelo.className = 'ds-pill is-ok'; pParalelo.textContent = 'Genérico'; }

    // invariante 1: fechamento a+(b-a)=b
    const ponto = vSoma(a, vSub(b, a));
    const erroFech = fechamentoErro(a, b);
    oInvNum.textContent = fmtVetor(ponto, 1, u);
    oInvAn.textContent = fmtVetor(b, 1, u);
    oInvErro.textContent = fmt(erroFech, 6);
    const okFech = erroFech < 1e-6;
    pInvErro.className = 'ds-pill ' + (okFech ? 'is-ok' : 'is-wait');
    pInvErro.textContent = okFech ? 'Confere' : 'Divergindo';

    // invariante 2: limites do triângulo
    const tri = limitesTriangulo(a, b);
    oTriLimites.textContent = fmt(tri.min, 1) + ' ≤ ' + fmt(tri.somaMod, 1) + ' ≤ ' + fmt(tri.max, 1) + ' ' + u;
    pTriLimites.className = 'ds-pill ' + (tri.dentro ? 'is-ok' : 'is-wait');
    pTriLimites.textContent = tri.dentro ? 'Confere' : 'Divergindo';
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

  function desenharMapa() {
    const m = mapaCidades();
    ctx.save();
    ctx.strokeStyle = 'rgba(169,211,255,0.22)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
    [m.destinoA, m.destinoB].forEach((p) => {
      ctx.beginPath(); ctx.moveTo(m.origem.x, m.origem.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(169,211,255,0.55)';
    [m.origem, m.destinoA, m.destinoB].forEach((p) => {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    });
    ctx.font = '500 10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(169,211,255,0.7)';
    [m.origem, m.destinoA, m.destinoB].forEach((p) => {
      ctx.fillText(p.nome, p.x + 6, p.y - 6);
    });
    ctx.restore();
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);

    if (aba === 'relativa') desenharMapa();

    const v = vetores();
    const origem = origemPx();
    const a = vDeAngMod((v.a.angulo * Math.PI) / 180, v.a.modulo);
    const b = vDeAngMod((v.b.angulo * Math.PI) / 180, v.b.modulo);

    const rotA = (v.a.angulo * Math.PI) / 180, angTelaA = -rotA;
    const rotB = (v.b.angulo * Math.PI) / 180, angTelaB = -rotB;
    const compA = escalaVetorPx(v.a.modulo, cfg().ref, cfg().basePx);
    const compB = escalaVetorPx(v.b.modulo, cfg().ref, cfg().basePx);
    const nomeA = aba === 'soma' ? 'a' : 'vA', nomeB = aba === 'soma' ? 'b' : 'vB';

    // arco do ângulo entre a e b (atrás das setas)
    arcoAngulo(ctx, origem.x, origem.y, angTelaA, angTelaB, Math.min(compA, compB) * 0.55 + 6, 'rgba(234,244,255,0.55)', fmt(anguloEntre(a, b) * 180 / Math.PI, 0) + '°');

    // paralelogramo tracejado (diagonal: a a partir da ponta de b)
    const pontaB = { x: origem.x + Math.cos(angTelaB) * compB, y: origem.y + Math.sin(angTelaB) * compB };
    seta(ctx, pontaB.x, pontaB.y, angTelaA, compA, 'rgba(234,244,255,0.35)', 1, true);

    // tip-to-tail sólido: b a partir da ponta de a → chega no mesmo ponto
    const pontaA = { x: origem.x + Math.cos(angTelaA) * compA, y: origem.y + Math.sin(angTelaA) * compA };
    seta(ctx, pontaA.x, pontaA.y, angTelaB, compB, 'rgba(234,244,255,0.45)', 1, true);

    // vetores a e b (origem comum, arrastáveis)
    seta(ctx, origem.x, origem.y, angTelaA, compA, COR_A, 1.6, arrastando === 'a');
    rotuloVetor(ctx, origem.x, origem.y, angTelaA, compA, nomeA + ' = ' + fmt(v.a.modulo, 1) + ' ' + cfg().unidade, COR_A);
    seta(ctx, origem.x, origem.y, angTelaB, compB, COR_B, 1.6, arrastando === 'b');
    rotuloVetor(ctx, origem.x, origem.y, angTelaB, compB, nomeB + ' = ' + fmt(v.b.modulo, 1) + ' ' + cfg().unidade, COR_B);

    // resultante a+b (vermelha, mais grossa)
    const soma = vSoma(a, b);
    const modSoma = vMod(soma);
    if (modSoma > 1e-6) {
      const compSoma = escalaVetorPx(modSoma, cfg().ref, cfg().basePx);
      const angSomaTela = Math.atan2(-soma.y, soma.x);
      seta(ctx, origem.x, origem.y, angSomaTela, compSoma, COR_SOMA, 2.2, false);
      rotuloVetor(ctx, origem.x, origem.y, angSomaTela, compSoma, (nomeA + '+' + nomeB) + ' = ' + fmt(modSoma, 1) + ' ' + cfg().unidade, COR_SOMA);
    }

    // diferença b-a (teal): segmento da ponta de a até a ponta de b,
    // que é exatamente o vetor b-a — prova visual do fechamento.
    const dif = vSub(b, a);
    if (vMod(dif) > 1e-6) {
      const angDifTela = Math.atan2(pontaB.y - pontaA.y, pontaB.x - pontaA.x);
      const compDif = Math.hypot(pontaB.x - pontaA.x, pontaB.y - pontaA.y);
      seta(ctx, pontaA.x, pontaA.y, angDifTela, compDif, COR_DIF, 1.6, false);
      rotuloVetor(ctx, pontaA.x, pontaA.y, angDifTela, compDif, (nomeB + '−' + nomeA) + ' = ' + fmt(vMod(dif), 1) + ' ' + cfg().unidade, COR_DIF);
    }

    // origem (ponto comum)
    ctx.fillStyle = 'rgba(169,211,255,0.7)';
    ctx.beginPath(); ctx.arc(origem.x, origem.y, 3, 0, Math.PI * 2); ctx.fill();
  }

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);

  // --------------------------------------------------------
  // CAPÍTULO 14: INÍCIO E DESMONTAGEM
  // --------------------------------------------------------
  ajustarLayout();
  cardPresets.hidden = true;
  sincronizarPainelVetor();
  atualizar();
  desenhar();

  return {
    destruir() {
      window.removeEventListener('keydown', onKeydown);
      ro.disconnect();
      container.innerHTML = '';
    },
  };
}
