// ============================================================
// FÍSICA — Mecânica · Forças
// Dois sub-modos (abas internas): DCL/equilíbrio (até 3 forças
// arrastáveis pela ponta da seta + peso automático) e Atwood
// (fórmula fechada — nunca integrar F=ma ingenuamente aqui,
// porque T depende de a que depende de T; só anima x(t)=½at²).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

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
// CAPÍTULO 03b: FÍSICA PURA — Bloco-Peso (cap.4, 4.11/4.12)
// --------------------------------------------------------
// 4.11 — corda com massa: sistema inteiro (M+m) acelera com a=F/(M+m).
// T(x) = (M + (x/L)·m)·a, x medido a partir do bloco (x=0) até a mão
// que aplica F (x=L). T(0)=M·a, T(L) deveria bater com F (ΣF=ma).
function blocoPesoCorda(M, m, F, L) {
  M = Math.max(0, M); m = Math.max(0, m); L = Math.max(1e-9, L);
  const soma = M + m;
  const a = soma > 0 ? F / soma : 0;
  function T(x) {
    const xc = Math.max(0, Math.min(L, x));
    return (M + (xc / L) * m) * a;
  }
  return { a, T, tBloco: T(0), tMao: T(L) };
}

// 4.12 — peso suspenso via polia de canto: disco de massa m na mesa
// (sem atrito) puxado por massa m' pendurada. a=m'g/(m+m'); T=m·a
// (igual T=m'(g-a), cruzado no autoteste).
function blocoPesoSuspenso(m, mLinha, g) {
  g = g === undefined ? G : g;
  m = Math.max(0, m); mLinha = Math.max(0, mLinha);
  const soma = m + mLinha;
  const a = soma > 0 ? (mLinha * g) / soma : 0;
  const T = m * a;
  return { a, T };
}

// --------------------------------------------------------
// CAPÍTULO 03c: FÍSICA PURA — Pêndulo cônico (cap.4, 4.13)
// --------------------------------------------------------
// T senθ = mω²(d+l senθ) [centrípeta]; T cosθ = mg [vertical].
// Dividindo: tanθ·g = ω²(d+l senθ) → resolve θ por bissecção (função
// monótona crescente em θ∈[0,π/2)). ω=0 trava θ=0 sem NaN.
function penduloConicoTheta(omega, d, l, g) {
  g = g === undefined ? G : g;
  if (omega <= 0) return 0;
  const f = (theta) => Math.tan(theta) * g - omega * omega * (d + l * Math.sin(theta));
  let lo = 0, hi = Math.PI / 2 - 1e-6;
  // f(0) = -ω²d ≤ 0; f(hi)→+∞ (tan diverge) — raiz sempre existe em (0,hi).
  if (f(hi) <= 0) return hi; // ω extremo: satura perto da horizontal
  for (let i = 0; i < 60; i++) {
    const meio = (lo + hi) / 2;
    if (f(meio) > 0) hi = meio; else lo = meio;
  }
  return (lo + hi) / 2;
}
function penduloConico(omega, d, l, m, g) {
  g = g === undefined ? G : g;
  const theta = penduloConicoTheta(omega, d, l, g);
  const T = m * g / Math.max(Math.cos(theta), 1e-9);
  const r = d + l * Math.sin(theta);
  return { theta, T, r };
}

// --------------------------------------------------------
// CAPÍTULO 03d: FÍSICA PURA — Curva com atrito / centrífuga (cap.5)
// --------------------------------------------------------
// Pista (curva plana, atrito horizontal faz a centrípeta): v_max=√(μgR).
function curvaVmax(mu, R, g) { g = g === undefined ? G : g; return Math.sqrt(Math.max(0, mu * g * R)); }
// Parede vertical (rotor): atrito vertical sustenta o peso, N=mω²r faz
// a centrípeta (girado 90° — mesma fórmula N, eixo trocado). ω_min=√(g/(μR)).
function curvaOmegaMin(mu, R, g) {
  g = g === undefined ? G : g;
  if (mu <= 0 || R <= 0) return Infinity;
  return Math.sqrt(g / (mu * R));
}
function curvaNormal(m, omega, R) { return Math.max(0, m) * omega * omega * Math.max(0, R); }

// --------------------------------------------------------
// CAPÍTULO 03e: FÍSICA PURA — Atwood generalizado Plano+Plano (cap.5)
// --------------------------------------------------------
// Cada lado com ângulo próprio (90°=vertical degenera no Atwood comum).
// Atrito: troca senθ por (senθ∓μcosθ) do lado que resiste ao movimento,
// decidido pelo sinal de (m2senθ2-m1senθ1) sem atrito (direção que o
// sistema tenderia a mover).
function atwoodGeralA(m1, m2, theta1Graus, theta2Graus, mu, g) {
  g = g === undefined ? G : g; mu = Math.max(0, mu || 0);
  const t1 = (theta1Graus * Math.PI) / 180, t2 = (theta2Graus * Math.PI) / 180;
  const soma = m1 + m2;
  if (soma <= 0) return 0;
  const semAtrito = m2 * Math.sin(t2) - m1 * Math.sin(t1);
  const dir = Math.sign(semAtrito);
  if (dir === 0) return 0;
  // lado que "puxa" (dir>0 → m2 desce) perde atrito; lado que "resiste" ganha.
  const a = dir > 0
    ? g * (m2 * (Math.sin(t2) - mu * Math.cos(t2)) - m1 * (Math.sin(t1) + mu * Math.cos(t1))) / soma
    : g * (m1 * (Math.sin(t1) - mu * Math.cos(t1)) - m2 * (Math.sin(t2) + mu * Math.cos(t2))) / soma;
  return Math.max(0, a) * dir; // magnitude não pode inverter de sinal pelo atrito (travaria em repouso, não inverteria)
}
// Tensão pelo corpo 1 (ΣF=ma nele), consistente com atwoodGeralA.
function atwoodGeralT(m1, m2, theta1Graus, theta2Graus, mu, g) {
  g = g === undefined ? G : g; mu = Math.max(0, mu || 0);
  const t1 = (theta1Graus * Math.PI) / 180;
  const aSinal = atwoodGeralA(m1, m2, theta1Graus, theta2Graus, mu, g);
  const dir = Math.sign(aSinal) || Math.sign(m2 * Math.sin((theta2Graus * Math.PI) / 180) - m1 * Math.sin(t1));
  const a = Math.abs(aSinal);
  const f1 = mu * m1 * g * Math.cos(t1);
  // dir>0: corpo1 sobe no seu plano → T = m1(a+g·senθ1)+f1.
  // dir<0: corpo1 desce → T = m1(g·senθ1-a)-f1.
  return dir >= 0 ? m1 * (a + g * Math.sin(t1)) + f1 : m1 * (g * Math.sin(t1) - a) - f1;
}
// Modo Equilíbrio (5.15): faixa [m2_min,m2_max] de m2 (lado solto) que
// mantém m1 parado no plano θ1 com atrito μ (θ2=90° = fio vertical
// degenera no caso clássico testado na especificação).
function atwoodGeralEquilibrio(m1, theta1Graus, theta2Graus, mu) {
  const t1 = (theta1Graus * Math.PI) / 180;
  const t2 = (theta2Graus * Math.PI) / 180;
  const senT2 = Math.max(Math.sin(t2), 1e-9);
  const base = m1 * Math.sin(t1);
  const folga = mu * m1 * Math.cos(t1);
  return { m2Min: Math.max(0, (base - folga) / senT2), m2Max: (base + folga) / senT2 };
}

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

  // Atwood generalizado degenera exatamente no Atwood comum (θ1=θ2=90°,μ=0).
  const aGeral = atwoodGeralA(m1, m2, 90, 90, 0);
  console.assert(Math.abs(Math.abs(aGeral) - atwoodA(m1, m2)) < 1e-9, 'Forças: Atwood geral não degenerou em atwoodA');

  // Pêndulo cônico: ω=0 trava θ=0 sem NaN; T senθ=mω²(d+l senθ) e T cosθ=mg lado a lado.
  const pc0 = penduloConico(0, 1, 1, 2);
  console.assert(pc0.theta === 0, 'Forças: pêndulo ω=0 deveria travar θ=0');
  const pc = penduloConico(3, 0.5, 1, 2);
  const ladoCentripeto = pc.T * Math.sin(pc.theta);
  const ladoCentripetoEsperado = 2 * 3 * 3 * pc.r;
  console.assert(Math.abs(ladoCentripeto - ladoCentripetoEsperado) < 1e-6, 'Forças: pêndulo T senθ ≠ mω²r');
  console.assert(Math.abs(pc.T * Math.cos(pc.theta) - 2 * G) < 1e-6, 'Forças: pêndulo T cosθ ≠ mg');

  return { s3, s2, dec, T, aSinal, aGeral, pc };
}

export const fisica = {
  G, componentesForca, somaForcas, pesoForca, planoDecompor,
  atwoodA, atwoodT, atwoodASinal, atwoodX, autoteste,
  blocoPesoCorda, blocoPesoSuspenso,
  penduloConicoTheta, penduloConico,
  curvaVmax, curvaOmegaMin, curvaNormal,
  atwoodGeralA, atwoodGeralT, atwoodGeralEquilibrio,
};

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETOR (padrão comum §0 do FISICA-ESPEC)
// --------------------------------------------------------
const COR_RES = '#ff453a';   // força resultante
const COR_F = '#5e5ce6';     // tração/aplicada genérica (compat., mesmo papel de antes)
const COR_ESCORA = '#2a8f8f'; // escora rígida (teal, nunca a cor de tração)
// Paleta fixa por TIPO de força (só rotulagem visual — `tipo` não entra em
// nenhum cálculo; ΣF/invariantes continuam somando módulo+ângulo como sempre).
const COR_PESO = '#ff9f0a';
const COR_TRACAO = COR_F;
const COR_NORMAL = '#30d158';
const COR_ATRITO = '#bf5af2';
const COR_APLICADA = '#64d2ff';
function corDoTipo(tipo) {
  switch (tipo) {
    case 'peso': return COR_PESO;
    case 'normal': return COR_NORMAL;
    case 'atrito': return COR_ATRITO;
    case 'aplicada': return COR_APLICADA;
    case 'tracao': default: return COR_TRACAO;
  }
}
// Sombra de contato: elipse translúcida sob um corpo, pra ele parar de
// "flutuar" no vácuo visual. (cx,cyBase) = ponto de contato com o chão/mesa.
function sombraContato(ctx, cx, cyBase, largura) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cyBase, Math.max(8, largura * 0.6), Math.max(3, largura * 0.16), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Preenchimento em gradiente (claro no topo → escuro embaixo) pra dar
// volume/sombra de contato ao corpo — retângulo liso antes parecia um
// recorte 2D "flutuando", sem nenhuma pista de luz/profundidade.
function preenchimentoVolume(ctx, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.55, 'rgba(120,140,200,0.20)');
  grad.addColorStop(1, 'rgba(8,12,26,0.34)');
  return grad;
}
function corpoComVolume(ctx, x, y, w, h, corBorda) {
  ctx.save();
  ctx.fillStyle = preenchimentoVolume(ctx, x, y, w, h);
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = corBorda; ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

// Limites de comprimento (px) proporcionais a basePx — antes eram um
// clamp absoluto (12..70px), que truncava o vetor quando o palco (e
// por tanto basePx) crescia, deixando a cena pequena num canvas grande.
function limitesVetorPx(basePx) {
  return { min: basePx * 0.3, max: basePx * 1.75 };
}
function escalaVetorPx(mag, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  const lim = limitesVetorPx(basePx);
  return Math.max(lim.min, Math.min(lim.max, L));
}

// Converte comprimento em px de volta pra magnitude (inverso exato de
// escalaVetorPx) — usado pra arrastar a ponta da seta e ler o módulo.
function magnitudeDePx(comp, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const lim = limitesVetorPx(basePx);
  const compClamp = Math.max(lim.min, Math.min(lim.max, comp));
  const razao = compClamp / basePx;
  return r * Math.pow(razao, 3);
}

// basePx (px por "unidade" de força na escala cúbica) proporcional ao
// menor lado do palco — corrige vetores/corpo minúsculos num canvas
// grande (antes era 40px fixo, ~80% do palco ficava vazio).
function escalaBasePx(w, h) {
  const menor = Math.min(w, h);
  return Math.max(30, Math.min(100, menor * 0.14));
}
// Lado (px) do corpo-bloco desenhado, mesma lógica de proporção ao palco.
function ladoCorpoPx(w, h) {
  const menor = Math.min(w, h);
  return Math.max(28, Math.min(84, menor * 0.12));
}

// Seta: traço + ponta em triângulo preenchido (antes eram 2 tracinhos
// abertos — lia como gráfico de plotagem, não "força"). `ang` em rad,
// eixo tela (y cresce pra baixo).
function seta(ctx, x, y, ang, comp, cor, espessura, tracejado) {
  const x2 = x + Math.cos(ang) * comp, y2 = y + Math.sin(ang) * comp;
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = espessura; ctx.lineCap = 'round';
  if (tracejado) ctx.setLineDash([5, 4]); else ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.setLineDash([]);
  const abertura = 0.42, pontaComp = 9;
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(ang - abertura) * pontaComp, y2 - Math.sin(ang - abertura) * pontaComp);
  ctx.lineTo(x2 - Math.cos(ang + abertura) * pontaComp, y2 - Math.sin(ang + abertura) * pontaComp);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return { x2, y2 };
}

// Rótulo com halo escuro, deslocado perpendicular à seta. `indice` escalona
// a posição ao longo da seta e pro lado alternado — sem isso, dois vetores
// com ângulo/módulo parecidos (ex. ΣF e F2) desenham o texto empilhado no
// mesmo ponto e ficam ilegíveis.
function rotuloVetor(ctx, x, y, ang, comp, texto, cor, indice) {
  indice = indice || 0;
  const distFrac = 0.58 + (indice % 3) * 0.14;
  const px = x + Math.cos(ang) * comp * distFrac, py = y + Math.sin(ang) * comp * distFrac;
  const perp = ang + Math.PI / 2;
  const lado = indice % 2 === 0 ? 1 : -1;
  const offPerp = (8 + indice * 5) * lado;
  const lx = px + Math.cos(perp) * offPerp, ly = py + Math.sin(perp) * offPerp;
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

// Régua de escala fixa no canto do palco ("◄ 10 N ►"), usando a MESMA
// escalaVetorPx() das setas — então o comprimento desenhado é sempre
// fiel à escala real da cena, não um enfeite solto.
function desenharReguaEscala(ctx, w, h, refN, refPx, basePx) {
  refN = refN || 10;
  basePx = basePx || escalaBasePx(w, h);
  const comp = escalaVetorPx(refN, refPx, basePx);
  const x0 = 14, y0 = h - 14;
  ctx.save();
  ctx.strokeStyle = 'rgba(169,211,255,0.6)'; ctx.fillStyle = 'rgba(169,211,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + comp, y0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x0, y0 - 4); ctx.lineTo(x0, y0 + 4); ctx.moveTo(x0 + comp, y0 - 4); ctx.lineTo(x0 + comp, y0 + 4); ctx.stroke();
  ctx.font = '600 10px system-ui, sans-serif'; ctx.textBaseline = 'bottom';
  ctx.fillText(Math.round(refN) + ' N', x0, y0 - 6);
  ctx.restore();
}

// Legenda textual de perspectiva — cenas vistas de cima são ambíguas em
// 2D sem essa âncora de leitura (não muda nada físico, só orientação).
function desenharLegendaPerspectiva(ctx, w, texto) {
  ctx.save();
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(169,211,255,0.7)';
  ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.fillText(texto, w - 10, 10);
  ctx.textAlign = 'left';
  ctx.restore();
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
        '<h2>Modo · Estática</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo estático" id="fsAbasEstatica">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modo="dcl">DCL</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="nos">Nós/Polias</button>' +
        '</div>' +
        '<h2 style="margin-top:var(--s-3)">Modo · Dinâmica</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo dinâmico" id="fsAbasDinamica" style="flex-wrap:wrap;">' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="atwood">Atwood</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="blocopeso">Bloco-Peso</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="pendulo">Pêndulo</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="curva">Curva</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="atwoodgeral">Atwood+Plano</button>' +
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
        '<div class="lab-row"><label class="lab-key" for="fsTipo">Tipo (cor no DCL)</label>' +
          '<select id="fsTipo" class="lab-select">' +
            '<option value="tracao">Tração</option>' +
            '<option value="normal">Normal</option>' +
            '<option value="atrito">Atrito</option>' +
            '<option value="aplicada">Aplicada</option>' +
          '</select>' +
        '</div>' +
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
      '</section>' +
      '<section class="lab-card" id="fsCardNos" hidden>' +
        '<h2>Nó</h2>' +
        '<div class="lab-chips" id="fsChipsNo">' +
          '<button class="lab-chip is-on" type="button" data-no="0">Nó 1</button>' +
          '<button class="lab-chip" type="button" data-no="1">Nó 2</button>' +
          '<button class="lab-chip" type="button" data-no="2">Nó 3</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="fsNoMassa">m pendurada</label><output id="fsONoMassa">2,0 kg</output></div>' +
        '<input class="ds-range" id="fsNoMassa" type="range" min="0" max="10" step="0.5" value="2">' +
        '<h2 style="margin-top:var(--s-3)">Fio/escora</h2>' +
        '<div class="lab-chips" id="fsChipsFio">' +
          '<button class="lab-chip is-on" type="button" data-fio="0">1</button>' +
          '<button class="lab-chip" type="button" data-fio="1">2</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="fsFioTipo">Escora (rígida)</label><label class="ds-switch"><input id="fsFioTipo" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="fsFioModulo">F</label><output id="fsOFioModulo">20 N</output></div>' +
        '<input class="ds-range" id="fsFioModulo" type="range" min="0" max="80" step="1" value="20">' +
        '<div class="lab-row"><label class="lab-key" for="fsFioAngulo">θ</label><output id="fsOFioAngulo">45°</output></div>' +
        '<input class="ds-range" id="fsFioAngulo" type="range" min="0" max="360" step="1" value="45">' +
      '</section>' +
      '<section class="lab-card" id="fsCardBlocoPeso" hidden>' +
        '<h2>Bloco-Peso</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fsBpSuspenso">Peso suspenso (polia de canto)</label><label class="ds-switch"><input id="fsBpSuspenso" type="checkbox"><span></span></label></div>' +
        '<div id="fsBpCorda">' +
          '<div class="lab-row"><label class="lab-key" for="fsBpM">M (bloco)</label><output id="fsOBpM">2,0 kg</output></div>' +
          '<input class="ds-range" id="fsBpM" type="range" min="0.5" max="20" step="0.5" value="2">' +
          '<div class="lab-row"><label class="lab-key" for="fsBpm">m (corda)</label><output id="fsOBpm">1,0 kg</output></div>' +
          '<input class="ds-range" id="fsBpm" type="range" min="0" max="10" step="0.5" value="1">' +
          '<div class="lab-row"><label class="lab-key" for="fsBpF">F</label><output id="fsOBpF">30 N</output></div>' +
          '<input class="ds-range" id="fsBpF" type="range" min="0" max="100" step="1" value="30">' +
        '</div>' +
        '<div id="fsBpSusp" hidden>' +
          '<div class="lab-row"><label class="lab-key" for="fsBpMesa">m (mesa)</label><output id="fsOBpMesa">2,0 kg</output></div>' +
          '<input class="ds-range" id="fsBpMesa" type="range" min="0.5" max="20" step="0.5" value="2">' +
          '<div class="lab-row"><label class="lab-key" for="fsBpPend">m\' (pendurada)</label><output id="fsOBpPend">1,0 kg</output></div>' +
          '<input class="ds-range" id="fsBpPend" type="range" min="0.1" max="10" step="0.1" value="1">' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">a</span><output id="fsOBpA">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">T(bloco)</span><output id="fsOBpT1">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">T(outra ponta)</span><output id="fsOBpT2">—</output></div>' +
      '</section>' +
      '<section class="lab-card" id="fsCardPendulo" hidden>' +
        '<h2>Pêndulo cônico</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fsPdOmega">ω</label><output id="fsOPdOmega">3,0 rad/s</output></div>' +
        '<input class="ds-range" id="fsPdOmega" type="range" min="0" max="10" step="0.1" value="3">' +
        '<div class="lab-row"><label class="lab-key" for="fsPdD">d</label><output id="fsOPdD">0,3 m</output></div>' +
        '<input class="ds-range" id="fsPdD" type="range" min="0" max="2" step="0.05" value="0.3">' +
        '<div class="lab-row"><label class="lab-key" for="fsPdL">l</label><output id="fsOPdL">1,0 m</output></div>' +
        '<input class="ds-range" id="fsPdL" type="range" min="0.2" max="3" step="0.05" value="1">' +
        '<div class="lab-row"><label class="lab-key" for="fsPdM">m</label><output id="fsOPdM">1,0 kg</output></div>' +
        '<input class="ds-range" id="fsPdM" type="range" min="0.1" max="10" step="0.1" value="1">' +
        '<div class="lab-row"><span class="lab-key">θ</span><output id="fsOPdTheta">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">r=d+l senθ</span><output id="fsOPdR">—</output></div>' +
        '<span class="ds-pill is-info" id="fsPPendulo">cônico</span>' +
      '</section>' +
      '<section class="lab-card" id="fsCardCurva" hidden>' +
        '<h2>Curva/Centrífuga</h2>' +
        '<div class="lab-row"><label class="lab-key" for="fsCvParede">Parede vertical</label><label class="ds-switch"><input id="fsCvParede" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="fsCvR">R</label><output id="fsOCvR">30 m</output></div>' +
        '<input class="ds-range" id="fsCvR" type="range" min="1" max="50" step="1" value="30">' +
        '<div class="lab-row"><label class="lab-key" for="fsCvMu">μ</label><output id="fsOCvMu">0,6</output></div>' +
        '<input class="ds-range" id="fsCvMu" type="range" min="0" max="1.2" step="0.05" value="0.6">' +
        '<div class="lab-row"><label class="lab-key" for="fsCvM">m</label><output id="fsOCvM">1,0 kg</output></div>' +
        '<input class="ds-range" id="fsCvM" type="range" min="0.5" max="20" step="0.5" value="1">' +
        '<div class="lab-row"><label class="lab-key" for="fsCvValor">v/ω teste</label><output id="fsOCvValor">10,0</output></div>' +
        '<input class="ds-range" id="fsCvValor" type="range" min="0" max="30" step="0.1" value="10">' +
        '<div class="lab-row"><span class="lab-key" id="fsCvLimiteLabel">v_max</span><output id="fsOCvLimite">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">F_cent</span><output id="fsOCvN">—</output></div>' +
        '<span class="ds-pill is-ok" id="fsPCurva">seguro</span>' +
      '</section>' +
      '<section class="lab-card" id="fsCardAtwoodGeral" hidden>' +
        '<h2>Atwood · Plano+Plano</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Modo" id="fsAgModo">' +
          '<button class="ds-segment is-active" type="button" data-ag="dinamica">Dinâmica</button>' +
          '<button class="ds-segment" type="button" data-ag="equilibrio">Equilíbrio</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="fsAgM1">m₁</label><output id="fsOAgM1">3,0 kg</output></div>' +
        '<input class="ds-range" id="fsAgM1" type="range" min="0.1" max="10" step="0.1" value="3">' +
        '<div class="lab-row"><label class="lab-key" for="fsAgM2">m₂</label><output id="fsOAgM2">5,0 kg</output></div>' +
        '<input class="ds-range" id="fsAgM2" type="range" min="0.1" max="10" step="0.1" value="5">' +
        '<div class="lab-row"><label class="lab-key" for="fsAgT1">θ₁</label><output id="fsOAgT1">90°</output></div>' +
        '<input class="ds-range" id="fsAgT1" type="range" min="0" max="90" step="1" value="90">' +
        '<div class="lab-row"><label class="lab-key" for="fsAgT2">θ₂</label><output id="fsOAgT2">90°</output></div>' +
        '<input class="ds-range" id="fsAgT2" type="range" min="0" max="90" step="1" value="90">' +
        '<div class="lab-row"><label class="lab-key" for="fsAgAtrito">Atrito</label><label class="ds-switch"><input id="fsAgAtrito" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="fsAgMu">μ</label><output id="fsOAgMu">0,3</output></div>' +
        '<input class="ds-range" id="fsAgMu" type="range" min="0" max="1" step="0.05" value="0.3">' +
        '<div class="lab-row" id="fsAgLinhaA"><span class="lab-key">a</span><output id="fsOAgA">—</output></div>' +
        '<div class="lab-row" id="fsAgLinhaT"><span class="lab-key">T</span><output id="fsOAgT">—</output></div>' +
        '<div class="lab-row" id="fsAgLinhaFaixa" hidden><span class="lab-key">m₂ ∈</span><output id="fsOAgFaixa">—</output></div>' +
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
  const abas = container.querySelectorAll('#fsAbasEstatica .ds-segment, #fsAbasDinamica .ds-segment');
  const cardDcl = container.querySelector('#fsCardDcl');
  const cardAtwood = container.querySelector('#fsCardAtwood');
  const cardNos = container.querySelector('#fsCardNos');
  const cardBlocoPeso = container.querySelector('#fsCardBlocoPeso');
  const cardPendulo = container.querySelector('#fsCardPendulo');
  const cardCurva = container.querySelector('#fsCardCurva');
  const cardAtwoodGeral = container.querySelector('#fsCardAtwoodGeral');
  const todosOsCards = [cardDcl, cardAtwood, cardNos, cardBlocoPeso, cardPendulo, cardCurva, cardAtwoodGeral];
  const linhaEquilibrio = container.querySelector('#fsLinhaEquilibrio');

  const rMassa = container.querySelector('#fsMassa'), oMassa = container.querySelector('#fsOMassa');
  const oPeso = container.querySelector('#fsOPeso');
  const chips = container.querySelectorAll('#fsChips .lab-chip');
  const chkAtiva = container.querySelector('#fsAtiva');
  const selTipo = container.querySelector('#fsTipo');
  const rModulo = container.querySelector('#fsModulo'), oModulo = container.querySelector('#fsOModulo');
  const rAngulo = container.querySelector('#fsAngulo'), oAngulo = container.querySelector('#fsOAngulo');

  const rM1 = container.querySelector('#fsM1'), oM1 = container.querySelector('#fsOM1');
  const rM2 = container.querySelector('#fsM2'), oM2 = container.querySelector('#fsOM2');

  // Nós e Polias
  const chipsNo = container.querySelectorAll('#fsChipsNo .lab-chip');
  const chipsFio = container.querySelectorAll('#fsChipsFio .lab-chip');
  const rNoMassa = container.querySelector('#fsNoMassa'), oNoMassa = container.querySelector('#fsONoMassa');
  const chkFioTipo = container.querySelector('#fsFioTipo');
  const rFioModulo = container.querySelector('#fsFioModulo'), oFioModulo = container.querySelector('#fsOFioModulo');
  const rFioAngulo = container.querySelector('#fsFioAngulo'), oFioAngulo = container.querySelector('#fsOFioAngulo');

  // Bloco-Peso
  const chkBpSuspenso = container.querySelector('#fsBpSuspenso');
  const divBpCorda = container.querySelector('#fsBpCorda'), divBpSusp = container.querySelector('#fsBpSusp');
  const rBpM = container.querySelector('#fsBpM'), oBpM = container.querySelector('#fsOBpM');
  const rBpm = container.querySelector('#fsBpm'), oBpm = container.querySelector('#fsOBpm');
  const rBpF = container.querySelector('#fsBpF'), oBpF = container.querySelector('#fsOBpF');
  const rBpMesa = container.querySelector('#fsBpMesa'), oBpMesa = container.querySelector('#fsOBpMesa');
  const rBpPend = container.querySelector('#fsBpPend'), oBpPend = container.querySelector('#fsOBpPend');
  const oBpA = container.querySelector('#fsOBpA'), oBpT1 = container.querySelector('#fsOBpT1'), oBpT2 = container.querySelector('#fsOBpT2');

  // Pêndulo cônico
  const rPdOmega = container.querySelector('#fsPdOmega'), oPdOmega = container.querySelector('#fsOPdOmega');
  const rPdD = container.querySelector('#fsPdD'), oPdD = container.querySelector('#fsOPdD');
  const rPdL = container.querySelector('#fsPdL'), oPdL = container.querySelector('#fsOPdL');
  const rPdM = container.querySelector('#fsPdM'), oPdM = container.querySelector('#fsOPdM');
  const oPdTheta = container.querySelector('#fsOPdTheta'), oPdR = container.querySelector('#fsOPdR');
  const pPendulo = container.querySelector('#fsPPendulo');

  // Curva/Centrífuga
  const chkCvParede = container.querySelector('#fsCvParede');
  const rCvR = container.querySelector('#fsCvR'), oCvR = container.querySelector('#fsOCvR');
  const rCvMu = container.querySelector('#fsCvMu'), oCvMu = container.querySelector('#fsOCvMu');
  const rCvM = container.querySelector('#fsCvM'), oCvM = container.querySelector('#fsOCvM');
  const rCvValor = container.querySelector('#fsCvValor'), oCvValor = container.querySelector('#fsOCvValor');
  const lblCvLimite = container.querySelector('#fsCvLimiteLabel'), oCvLimite = container.querySelector('#fsOCvLimite');
  const oCvN = container.querySelector('#fsOCvN'), pCurva = container.querySelector('#fsPCurva');

  // Atwood generalizado Plano+Plano
  const abasAg = container.querySelectorAll('#fsAgModo .ds-segment');
  const rAgM1 = container.querySelector('#fsAgM1'), oAgM1 = container.querySelector('#fsOAgM1');
  const rAgM2 = container.querySelector('#fsAgM2'), oAgM2 = container.querySelector('#fsOAgM2');
  const rAgT1 = container.querySelector('#fsAgT1'), oAgT1 = container.querySelector('#fsOAgT1');
  const rAgT2 = container.querySelector('#fsAgT2'), oAgT2 = container.querySelector('#fsOAgT2');
  const chkAgAtrito = container.querySelector('#fsAgAtrito');
  const rAgMu = container.querySelector('#fsAgMu'), oAgMu = container.querySelector('#fsOAgMu');
  const linhaAgA = container.querySelector('#fsAgLinhaA'), linhaAgT = container.querySelector('#fsAgLinhaT'), linhaAgFaixa = container.querySelector('#fsAgLinhaFaixa');
  const oAgA = container.querySelector('#fsOAgA'), oAgT = container.querySelector('#fsOAgT'), oAgFaixa = container.querySelector('#fsOAgFaixa');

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
  // `tipo` é só rotulagem visual (cor fixa por tipo no DCL) — nunca
  // entra em componentesForca/somaForcas, que seguem usando só
  // módulo+ângulo+ativa (física inalterada).
  const forcasDcl = [
    { modulo: 30, angulo: 90, ativa: true, tipo: 'tracao' },
    { modulo: 30, angulo: 0, ativa: true, tipo: 'normal' },
    { modulo: 20, angulo: 200, ativa: false, tipo: 'atrito' },
  ];
  let selecionada = 0;
  let arrastando = -1;     // índice da força sendo arrastada (-1 = nenhuma)
  let snapshotArrasto = null; // pra Esc cancelar

  // Atwood: Configurando → Rodando → Pausado → Terminado.
  let rodando = false, pausado = false, terminado = 0;
  let tSim = 0;
  let refAtwood = { m1: 3, m2: 5, a: 0, aSinal: 0, T: 0, xMax: 1.1 };

  // Nós e Polias: até 3 nós independentes, cada um com massa pendurada
  // (peso automático) + 2 forças (fio ou escora) arrastáveis pela ponta.
  const nos = [0, 1, 2].map(() => ({
    massa: 2,
    forcas: [
      { modulo: 20, angulo: 45, ativa: true, escora: false },
      { modulo: 20, angulo: 135, ativa: true, escora: false },
    ],
  }));
  let noSelecionado = 0, fioSelecionado = 0;
  let arrastandoNo = -1, arrastandoFio = -1; // qual nó/força está sendo arrastado no DCL de nós

  let agModo = 'dinamica'; // 'dinamica' | 'equilibrio'
  let tPendulo = 0; // tempo acumulado (s), só pro giro visual do pêndulo cônico
  let pdRodando = false, pdPausado = false; // giro do pêndulo só avança com o painel de simulação em 'rodando'
  // prefers-reduced-motion: congela o giro contínuo do pêndulo cônico
  // (não afeta θ/T/r, só a animação azimutal).
  const prefersReduzido = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function valoresDcl() { return { massa: parseFloat(rMassa.value) }; }
  function valoresAtwood() { return { m1: parseFloat(rM1.value), m2: parseFloat(rM2.value) }; }
  function valoresBlocoPeso() {
    return {
      suspenso: chkBpSuspenso.checked,
      M: parseFloat(rBpM.value), m: parseFloat(rBpm.value), F: parseFloat(rBpF.value),
      mMesa: parseFloat(rBpMesa.value), mPend: parseFloat(rBpPend.value),
    };
  }
  function valoresPendulo() {
    return { omega: parseFloat(rPdOmega.value), d: parseFloat(rPdD.value), l: parseFloat(rPdL.value), m: parseFloat(rPdM.value) };
  }
  function valoresCurva() {
    return { parede: chkCvParede.checked, R: parseFloat(rCvR.value), mu: parseFloat(rCvMu.value), m: parseFloat(rCvM.value), valor: parseFloat(rCvValor.value) };
  }
  function valoresAtwoodGeral() {
    return {
      m1: parseFloat(rAgM1.value), m2: parseFloat(rAgM2.value),
      t1: parseFloat(rAgT1.value), t2: parseFloat(rAgT2.value),
      mu: chkAgAtrito.checked ? parseFloat(rAgMu.value) : 0,
    };
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: TROCA DE SUB-MODO
  // --------------------------------------------------------
  const TITULOS_INV = {
    dcl: ['Invariante: ΣF=ma', 'ΣF', 'm·a'],
    atwood: ['Invariante: ΣF=ma (Atwood)', 'm₁g - T', 'm₁·a'],
    nos: ['Invariante: ΣF=0 por nó', 'ΣF (nó ativo)', 'esperado (equilíbrio)'],
    blocopeso: ['Invariante: ΣF=ma por corpo', 'F aplicada / m\'g', '(M+m)·a / T+m·a'],
    pendulo: ['Invariante: T senθ=mω²r, T cosθ=mg', 'T senθ', 'mω²r'],
    curva: ['Invariante: F_cent=mv²/R=mω²R', 'via v', 'via ω'],
    atwoodgeral: ['Invariante: ΣF=ma (cada lado)', 'm₁g senθ₁ ± atrito', 'm₁·a'],
  };
  const DICAS = {
    dcl: 'Arraste a ponta de uma força', atwood: 'Ajuste m₁, m₂ — Soltar inicia',
    nos: 'Arraste a ponta do fio/escora do nó ativo', blocopeso: 'Ajuste as massas e a força',
    pendulo: 'Ajuste ω, d, l, m', curva: 'Ajuste R, μ, m e a velocidade/rotação de teste',
    atwoodgeral: 'Ajuste θ₁, θ₂, m₁, m₂',
  };
  const LEGENDAS = {
    dcl: '● F  ● ΣF', atwood: '● F', nos: '● F  ● ΣF', blocopeso: '● F',
    pendulo: '● T', curva: '● N', atwoodgeral: '● F',
  };
  function selecionarModo(novo) {
    if (novo === modo) return;
    // sair de um sub-modo dinâmico pára sua simulação e sincroniza o
    // painel compartilhado (senão os botões ficavam com o estado antigo
    // ao voltar pro sub-modo depois).
    if (modo === 'atwood') { rodando = false; pausado = false; terminado = 0; painelAtwood.definirEstado('parado'); }
    if (modo === 'pendulo') { pdRodando = false; pdPausado = false; painelPendulo.definirEstado('parado'); }
    modo = novo;
    arrastando = -1; arrastandoNo = -1;
    abas.forEach((b) => {
      const ativo = b.dataset.modo === modo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    todosOsCards.forEach((c) => { c.hidden = true; });
    const cardPorModo = {
      dcl: cardDcl, atwood: cardAtwood, nos: cardNos, blocopeso: cardBlocoPeso,
      pendulo: cardPendulo, curva: cardCurva, atwoodgeral: cardAtwoodGeral,
    };
    cardPorModo[modo].hidden = false;
    linhaEquilibrio.hidden = modo !== 'dcl';
    const [titulo, esq, dir] = TITULOS_INV[modo];
    invTitulo.textContent = titulo;
    invLabelEsq.textContent = esq;
    invLabelDir.textContent = dir;
    dica.textContent = DICAS[modo];
    legenda.textContent = LEGENDAS[modo];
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
    selTipo.value = f.tipo || 'tracao';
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
  selTipo.addEventListener('change', () => {
    forcasDcl[selecionada].tipo = selTipo.value; // só cor — física não lê este campo
    desenhar();
  });
  rMassa.addEventListener('input', () => {
    oMassa.textContent = fmt(parseFloat(rMassa.value), 1) + ' kg';
    atualizar();
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: ATWOOD — painel de simulação (Rodar/Pausar/Parar)
  // --------------------------------------------------------
  // Painel compartilhado substitui o antigo botão "Soltar": aoRodar faz a
  // física real (fórmula fechada, nunca integração ingênua — ver cap.02),
  // o loop (CAPÍTULO 15) alimenta registrarPonto a cada frame em queda.
  const painelAtwood = montarPainelSimulacao(cardAtwood, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'a', rotulo: 'a', unidade: 'm/s²' },
      { chave: 'T', rotulo: 'T', unidade: 'N' },
    ],
    seriesGrafico: [{ chave: 'x', cor: '#5e5ce6' }, { chave: 'v', cor: '#ff9f0a' }],
    nomeArquivo: 'forcas-atwood',
    aoRodar() {
      if (pausado) { pausado = false; dica.textContent = 'Caindo — Espaço pausa, R reinicia'; return; }
      if (rodando) return;
      const v = valoresAtwood();
      const a = atwoodA(v.m1, v.m2), aSinal = atwoodASinal(v.m1, v.m2), T = atwoodT(v.m1, v.m2);
      refAtwood = { m1: v.m1, m2: v.m2, a, aSinal, T, xMax: 1.1 };
      tSim = 0; rodando = true; pausado = false; terminado = 0;
      dica.textContent = 'Caindo — Espaço pausa, R reinicia';
      painelAtwood.registrarPonto({ t: 0, x: 0, v: 0, a: refAtwood.a, T: refAtwood.T }, true);
    },
    aoPausar(p) { if (rodando) { pausado = p; dica.textContent = p ? 'Pausado' : 'Caindo — Espaço pausa, R reinicia'; } },
    aoParar() {
      rodando = false; pausado = false; terminado = 0; tSim = 0;
      dica.textContent = 'Ajuste m₁, m₂ — Soltar inicia';
      atualizar();
    },
  });
  // Enter/Espaço/R (teclado) acionam os mesmos botões do painel — único
  // caminho de estado, sem duplicar a lógica de aplicarEstadoBotoes().
  function clicarBotaoPainel(painel, acao) {
    const b = painel.elemento.querySelector('[data-acao="' + acao + '"]');
    if (b && !b.disabled) b.click();
  }
  function acaoPrincipal() {
    if (modo === 'atwood') clicarBotaoPainel(painelAtwood, 'rodar');
    else if (modo === 'pendulo') clicarBotaoPainel(painelPendulo, 'rodar');
  }
  function alternarPausa() {
    if (modo === 'atwood') clicarBotaoPainel(painelAtwood, 'pausar');
    else if (modo === 'pendulo') clicarBotaoPainel(painelPendulo, 'pausar');
  }
  function reiniciar() {
    if (modo === 'atwood') clicarBotaoPainel(painelAtwood, 'parar');
    else if (modo === 'pendulo') clicarBotaoPainel(painelPendulo, 'parar');
    else cancelarArrasto();
    atualizar();
  }
  function ligarRange(input, fn) { input.addEventListener('input', fn); }
  ligarRange(rM1, () => { oM1.textContent = fmt(parseFloat(rM1.value), 1) + ' kg'; atualizar(); });
  ligarRange(rM2, () => { oM2.textContent = fmt(parseFloat(rM2.value), 1) + ' kg'; atualizar(); });

  // --------------------------------------------------------
  // CAPÍTULO 09b: NÓS E POLIAS — chips de nó/fio, sliders, switch
  // --------------------------------------------------------
  function sincronizarPainelFio() {
    const f = nos[noSelecionado].forcas[fioSelecionado];
    rFioModulo.value = String(f.modulo);
    rFioAngulo.value = String(f.angulo);
    chkFioTipo.checked = f.escora;
    oFioModulo.textContent = Math.round(f.modulo) + ' N';
    oFioAngulo.textContent = Math.round(f.angulo) + '°';
    oNoMassa.textContent = fmt(nos[noSelecionado].massa, 1) + ' kg';
    rNoMassa.value = String(nos[noSelecionado].massa);
  }
  chipsNo.forEach((chip) => chip.addEventListener('click', () => {
    noSelecionado = parseInt(chip.dataset.no, 10);
    chipsNo.forEach((c) => c.classList.toggle('is-on', c === chip));
    sincronizarPainelFio();
  }));
  chipsFio.forEach((chip) => chip.addEventListener('click', () => {
    fioSelecionado = parseInt(chip.dataset.fio, 10);
    chipsFio.forEach((c) => c.classList.toggle('is-on', c === chip));
    sincronizarPainelFio();
  }));
  rNoMassa.addEventListener('input', () => {
    nos[noSelecionado].massa = parseFloat(rNoMassa.value);
    oNoMassa.textContent = fmt(nos[noSelecionado].massa, 1) + ' kg';
    atualizar();
  });
  rFioModulo.addEventListener('input', () => {
    nos[noSelecionado].forcas[fioSelecionado].modulo = parseFloat(rFioModulo.value);
    oFioModulo.textContent = Math.round(nos[noSelecionado].forcas[fioSelecionado].modulo) + ' N';
    atualizar();
  });
  rFioAngulo.addEventListener('input', () => {
    nos[noSelecionado].forcas[fioSelecionado].angulo = parseFloat(rFioAngulo.value);
    oFioAngulo.textContent = Math.round(nos[noSelecionado].forcas[fioSelecionado].angulo) + '°';
    atualizar();
  });
  chkFioTipo.addEventListener('change', () => {
    nos[noSelecionado].forcas[fioSelecionado].escora = chkFioTipo.checked;
    atualizar();
  });

  // --------------------------------------------------------
  // CAPÍTULO 09c: BLOCO-PESO — toggle corda/suspenso, sliders
  // --------------------------------------------------------
  function sincronizarBlocoPeso() {
    const susp = chkBpSuspenso.checked;
    divBpCorda.hidden = susp; divBpSusp.hidden = !susp;
  }
  chkBpSuspenso.addEventListener('change', () => { sincronizarBlocoPeso(); atualizar(); });
  ligarRange(rBpM, () => { oBpM.textContent = fmt(parseFloat(rBpM.value), 1) + ' kg'; atualizar(); });
  ligarRange(rBpm, () => { oBpm.textContent = fmt(parseFloat(rBpm.value), 1) + ' kg'; atualizar(); });
  ligarRange(rBpF, () => { oBpF.textContent = Math.round(parseFloat(rBpF.value)) + ' N'; atualizar(); });
  ligarRange(rBpMesa, () => { oBpMesa.textContent = fmt(parseFloat(rBpMesa.value), 1) + ' kg'; atualizar(); });
  ligarRange(rBpPend, () => { oBpPend.textContent = fmt(parseFloat(rBpPend.value), 1) + ' kg'; atualizar(); });

  // --------------------------------------------------------
  // CAPÍTULO 09d: PÊNDULO CÔNICO — sliders
  // --------------------------------------------------------
  ligarRange(rPdOmega, () => { oPdOmega.textContent = fmt(parseFloat(rPdOmega.value), 1) + ' rad/s'; atualizar(); });
  ligarRange(rPdD, () => { oPdD.textContent = fmt(parseFloat(rPdD.value), 2) + ' m'; atualizar(); });
  ligarRange(rPdL, () => { oPdL.textContent = fmt(parseFloat(rPdL.value), 2) + ' m'; atualizar(); });
  ligarRange(rPdM, () => { oPdM.textContent = fmt(parseFloat(rPdM.value), 1) + ' kg'; atualizar(); });

  // Painel de simulação: o giro azimutal (CAPÍTULO 15) só avança com
  // pdRodando ativo — antes girava sem parar assim que o sub-modo era
  // selecionado, sem nenhum controle Rodar/Pausar/Parar.
  const painelPendulo = montarPainelSimulacao(cardPendulo, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'azimute', rotulo: 'azimute', unidade: '°' },
      { chave: 'theta', rotulo: 'θ', unidade: '°' },
      { chave: 'T', rotulo: 'T', unidade: 'N' },
    ],
    seriesGrafico: [{ chave: 'azimute', cor: COR_F }],
    nomeArquivo: 'forcas-pendulo-conico',
    aoRodar() {
      if (pdPausado) { pdPausado = false; return; }
      if (!pdRodando) {
        pdRodando = true; pdPausado = false;
        const v = valoresPendulo(); const r = penduloConico(v.omega, v.d, v.l, v.m);
        painelPendulo.registrarPonto({ t: tPendulo, azimute: 0, theta: (r.theta * 180) / Math.PI, T: r.T }, true);
      }
    },
    aoPausar(p) { if (pdRodando) pdPausado = p; },
    aoParar() { pdRodando = false; pdPausado = false; tPendulo = 0; atualizar(); desenhar(); },
  });

  // --------------------------------------------------------
  // CAPÍTULO 09e: CURVA/CENTRÍFUGA — toggle pista/parede, sliders
  // --------------------------------------------------------
  chkCvParede.addEventListener('change', () => { atualizar(); });
  ligarRange(rCvR, () => { oCvR.textContent = Math.round(parseFloat(rCvR.value)) + ' m'; atualizar(); });
  ligarRange(rCvMu, () => { oCvMu.textContent = fmt(parseFloat(rCvMu.value), 2); atualizar(); });
  ligarRange(rCvM, () => { oCvM.textContent = fmt(parseFloat(rCvM.value), 1) + ' kg'; atualizar(); });
  ligarRange(rCvValor, () => { oCvValor.textContent = fmt(parseFloat(rCvValor.value), 1); atualizar(); });

  // --------------------------------------------------------
  // CAPÍTULO 09f: ATWOOD · PLANO+PLANO — toggle modo, atrito, sliders
  // --------------------------------------------------------
  abasAg.forEach((b) => b.addEventListener('click', () => {
    agModo = b.dataset.ag;
    abasAg.forEach((c) => { c.classList.toggle('is-active', c === b); c.setAttribute('aria-selected', String(c === b)); });
    linhaAgA.hidden = agModo === 'equilibrio';
    linhaAgT.hidden = agModo === 'equilibrio';
    linhaAgFaixa.hidden = agModo !== 'equilibrio';
    atualizar();
  }));
  chkAgAtrito.addEventListener('change', () => atualizar());
  ligarRange(rAgM1, () => { oAgM1.textContent = fmt(parseFloat(rAgM1.value), 1) + ' kg'; atualizar(); });
  ligarRange(rAgM2, () => { oAgM2.textContent = fmt(parseFloat(rAgM2.value), 1) + ' kg'; atualizar(); });
  ligarRange(rAgT1, () => { oAgT1.textContent = Math.round(parseFloat(rAgT1.value)) + '°'; atualizar(); });
  ligarRange(rAgT2, () => { oAgT2.textContent = Math.round(parseFloat(rAgT2.value)) + '°'; atualizar(); });
  ligarRange(rAgMu, () => { oAgMu.textContent = fmt(parseFloat(rAgMu.value), 2); atualizar(); });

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
  [
    rMassa, rModulo, rAngulo, rM1, rM2,
    rNoMassa, rFioModulo, rFioAngulo,
    rBpM, rBpm, rBpF, rBpMesa, rBpPend,
    rPdOmega, rPdD, rPdL, rPdM,
    rCvR, rCvMu, rCvM, rCvValor,
    rAgM1, rAgM2, rAgT1, rAgT2, rAgMu,
  ].forEach((input) => {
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
  function pontaForcaPx(forca, origem, basePx) {
    basePx = basePx || escalaBasePx(tela.clientWidth, tela.clientHeight);
    const comp = escalaVetorPx(forca.modulo, refForcaPx, basePx);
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
    const basePx = escalaBasePx(tela.clientWidth, tela.clientHeight);
    const comp = Math.max(0, Math.min(limitesVetorPx(basePx).max, Math.hypot(dx, dy)));
    const anguloRad = Math.atan2(dy, dx);
    let angulo = (anguloRad * 180) / Math.PI;
    if (angulo < 0) angulo += 360;
    const modulo = Math.max(0, Math.min(100, magnitudeDePx(comp, refForcaPx, basePx)));
    forcasDcl[arrastando].modulo = modulo;
    forcasDcl[arrastando].angulo = angulo;
    if (arrastando === selecionada) sincronizarPainelForca();
    atualizar();
  });
  function soltarArrasto() { arrastando = -1; snapshotArrasto = null; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // --------------------------------------------------------
  // CAPÍTULO 11b: ARRASTO — ponta do fio/escora (Nós e Polias)
  // --------------------------------------------------------
  // 3 nós lado a lado no palco, espaçados por 1/4 da largura.
  function origemNo(i) {
    const w = tela.clientWidth, h = tela.clientHeight;
    return { x: w * (i + 1) / 4, y: h / 2 };
  }
  // mesma basePx do desenho (CAPÍTULO 14) — precisa bater com o arrasto,
  // senão o módulo lido some do ponto onde o dedo/mouse está.
  function basePxNos() {
    const w = tela.clientWidth, h = tela.clientHeight;
    return Math.min(escalaBasePx(w, h), (w / 4) * 0.36);
  }
  tela.addEventListener('pointerdown', (e) => {
    if (modo !== 'nos') return;
    const p = posPointer(e);
    for (let n = 0; n < nos.length; n++) {
      const origem = origemNo(n);
      for (let i = 0; i < nos[n].forcas.length; i++) {
        const f = nos[n].forcas[i];
        if (!f.ativa) continue;
        const pv = pontaForcaPx(f, origem, basePxNos());
        if (Math.hypot(p.x - pv.x, p.y - pv.y) <= 18) {
          arrastandoNo = n; arrastandoFio = i;
          noSelecionado = n; fioSelecionado = i;
          chipsNo.forEach((c) => c.classList.toggle('is-on', parseInt(c.dataset.no, 10) === n));
          chipsFio.forEach((c) => c.classList.toggle('is-on', parseInt(c.dataset.fio, 10) === i));
          sincronizarPainelFio();
          tela.setPointerCapture(e.pointerId);
          return;
        }
      }
    }
  });
  tela.addEventListener('pointermove', (e) => {
    if (arrastandoNo < 0) return;
    const p = posPointer(e);
    const origem = origemNo(arrastandoNo);
    const dx = p.x - origem.x, dy = origem.y - p.y;
    const basePx = basePxNos();
    const comp = Math.max(0, Math.min(limitesVetorPx(basePx).max, Math.hypot(dx, dy)));
    const anguloRad = Math.atan2(dy, dx);
    let angulo = (anguloRad * 180) / Math.PI;
    if (angulo < 0) angulo += 360;
    const modulo = Math.max(0, Math.min(80, magnitudeDePx(comp, refForcaPx, basePx)));
    nos[arrastandoNo].forcas[arrastandoFio].modulo = modulo;
    nos[arrastandoNo].forcas[arrastandoFio].angulo = angulo;
    sincronizarPainelFio();
    atualizar();
  });
  function soltarArrastoNo() { arrastandoNo = -1; arrastandoFio = -1; }
  tela.addEventListener('pointerup', soltarArrastoNo);
  tela.addEventListener('pointercancel', soltarArrastoNo);

  // --------------------------------------------------------
  // CAPÍTULO 12: TECLADO (Espaço/R/Enter/Esc, sem roubar foco)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (e.key === ' ' && !emControle) { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r' && !emControle) { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter' && !emControle) { acaoPrincipal(); e.preventDefault(); }
    else if (e.key === 'Escape') { cancelarArrasto(); soltarArrastoNo(); atualizar(); e.preventDefault(); }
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
    } else if (modo === 'atwood') {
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
    } else if (modo === 'nos') {
      // ΣF=0 do nó ativo (os outros nós continuam calculados no desenho).
      const no = nos[noSelecionado];
      const peso = { modulo: Math.max(0, no.massa) * G, angulo: 270, ativa: true };
      const todas = no.forcas.concat([peso]);
      const soma = somaForcas(todas);
      const modSoma = Math.hypot(soma.fx, soma.fy);
      oInvEsq.textContent = '(' + fmt(soma.fx, 1) + ', ' + fmt(soma.fy, 1) + ') N';
      oInvDir.textContent = '(0,0) N';
      oInvErro.textContent = fmt(modSoma, 4);
      const ok = modSoma < 0.5;
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else if (modo === 'blocopeso') {
      const v = valoresBlocoPeso();
      if (v.suspenso) {
        const r = blocoPesoSuspenso(v.mMesa, v.mPend);
        oBpA.textContent = fmt(r.a, 3) + ' m/s²';
        oBpT1.textContent = fmt(r.T, 2) + ' N (= m·a)';
        oBpT2.textContent = fmt(v.mPend * (G - r.a), 2) + ' N (= m\'(g-a))';
        const erro = Math.abs(r.T - v.mPend * (G - r.a));
        oInvEsq.textContent = fmt(r.T, 3) + ' N'; oInvDir.textContent = fmt(v.mPend * (G - r.a), 3) + ' N'; oInvErro.textContent = fmt(erro, 4);
        const ok = erro < 1e-6;
        pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        const r = blocoPesoCorda(v.M, v.m, v.F, 1);
        oBpA.textContent = fmt(r.a, 3) + ' m/s²';
        oBpT1.textContent = fmt(r.tBloco, 2) + ' N (= M·a)';
        oBpT2.textContent = fmt(r.tMao, 2) + ' N (= F)';
        const erro = Math.abs(r.tMao - v.F);
        oInvEsq.textContent = fmt(r.tMao, 3) + ' N'; oInvDir.textContent = fmt(v.F, 3) + ' N'; oInvErro.textContent = fmt(erro, 4);
        const ok = erro < 1e-6;
        pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
      }
    } else if (modo === 'pendulo') {
      const v = valoresPendulo();
      const r = penduloConico(v.omega, v.d, v.l, v.m);
      oPdTheta.textContent = fmt((r.theta * 180) / Math.PI, 1) + '°';
      oPdR.textContent = fmt(r.r, 2) + ' m';
      pPendulo.className = 'ds-pill ' + (v.omega > 0 ? 'is-info' : 'is-wait');
      pPendulo.textContent = v.omega > 0 ? 'cônico' : 'vertical (ω=0)';
      const ladoCentripeto = r.T * Math.sin(r.theta);
      const ladoCentripetoEsp = v.m * v.omega * v.omega * r.r;
      oInvEsq.textContent = fmt(ladoCentripeto, 3) + ' N';
      oInvDir.textContent = fmt(ladoCentripetoEsp, 3) + ' N';
      const erro = Math.abs(ladoCentripeto - ladoCentripetoEsp);
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < 1e-6;
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else if (modo === 'curva') {
      const v = valoresCurva();
      // na Pista, "valor" é v (m/s); na Parede, "valor" já é ω (rad/s).
      // mesmo ponto físico calculado por dois caminhos independentes:
      // F=mv²/R (cinemática linear) × F=mω²R (angular), v=ωR.
      const vLinear = v.parede ? v.valor * v.R : v.valor;
      const omegaAng = v.parede ? v.valor : v.valor / Math.max(v.R, 1e-9);
      const viaV = (v.m * vLinear * vLinear) / Math.max(v.R, 1e-9);
      const viaOmega = v.m * omegaAng * omegaAng * v.R;
      lblCvLimite.textContent = v.parede ? 'ω_min' : 'v_max';
      const limite = v.parede ? curvaOmegaMin(v.mu, v.R) : curvaVmax(v.mu, v.R);
      oCvLimite.textContent = fmt(limite, 2) + (v.parede ? ' rad/s' : ' m/s');
      oCvN.textContent = fmt(viaOmega, 2) + ' N';
      const seguro = v.parede ? v.valor >= limite : v.valor <= limite;
      pCurva.className = 'ds-pill ' + (seguro ? 'is-ok' : 'is-wait');
      pCurva.textContent = seguro ? 'seguro' : 'derrapando';
      oInvEsq.textContent = fmt(viaV, 3) + ' N'; oInvDir.textContent = fmt(viaOmega, 3) + ' N';
      const erro = Math.abs(viaV - viaOmega);
      oInvErro.textContent = fmt(erro, 4);
      const ok = erro < 1e-6;
      pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else if (modo === 'atwoodgeral') {
      const v = valoresAtwoodGeral();
      if (agModo === 'equilibrio') {
        const faixa = atwoodGeralEquilibrio(v.m1, v.t1, v.t2, v.mu);
        oAgFaixa.textContent = '[' + fmt(faixa.m2Min, 1) + ', ' + fmt(faixa.m2Max, 1) + '] kg';
        oInvEsq.textContent = '—'; oInvDir.textContent = '—'; oInvErro.textContent = '—';
        pInvErro.className = 'ds-pill is-ok'; pInvErro.textContent = 'Confere';
      } else {
        const a = atwoodGeralA(v.m1, v.m2, v.t1, v.t2, v.mu);
        const T = atwoodGeralT(v.m1, v.m2, v.t1, v.t2, v.mu);
        oAgA.textContent = fmt(Math.abs(a), 3) + ' m/s²';
        oAgT.textContent = fmt(T, 2) + ' N';
        // cruza ΣF=ma do corpo 1 com a fórmula fechada de a (dois caminhos).
        const t1r = (v.t1 * Math.PI) / 180;
        const f1 = v.mu * v.m1 * G * Math.cos(t1r);
        const esquerda = a >= 0 ? T - v.m1 * G * Math.sin(t1r) - f1 : v.m1 * G * Math.sin(t1r) - T - f1;
        const direita = v.m1 * Math.abs(a);
        oInvEsq.textContent = fmt(esquerda, 3) + ' N'; oInvDir.textContent = fmt(direita, 3) + ' N';
        const erro = Math.abs(esquerda - direita);
        oInvErro.textContent = fmt(erro, 4);
        const ok = erro < 1e-6;
        pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
      }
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
    const basePx = escalaBasePx(w, h);
    const lado = ladoCorpoPx(w, h);

    // sombra de contato (corpo não flutua mais no vácuo visual)
    sombraContato(ctx, origem.x, origem.y + lado * 0.7, lado);
    // corpo (quadrado no centro, com volume — escala com o palco)
    corpoComVolume(ctx, origem.x - lado / 2, origem.y - lado / 2, lado, lado, 'rgba(169,211,255,0.5)');

    // forças individuais — 1 cor fixa por tipo (peso automático = COR_PESO,
    // as demais pelo campo `tipo`, só rotulagem, não entra no cálculo).
    // `i` também desloca o rótulo (CAPÍTULO 04) pra não empilhar texto
    // quando dois vetores têm ângulo/módulo parecidos.
    todas.forEach((f, i) => {
      if (!f.ativa || f.modulo <= 0) return;
      const comp = escalaVetorPx(f.modulo, refForcaPx, basePx);
      const rad = (f.angulo * Math.PI) / 180;
      const angTela = -rad; // y da tela invertido
      const tracejado = i === arrastando;
      const cor = i < forcasDcl.length ? corDoTipo(f.tipo) : COR_PESO;
      seta(ctx, origem.x, origem.y, angTela, comp, cor, 1.4, tracejado);
      const rotulo = (i < forcasDcl.length ? 'F' + (i + 1) : 'P') + ' = ' + Math.round(f.modulo) + ' N';
      rotuloVetor(ctx, origem.x, origem.y, angTela, comp, rotulo, cor, i);
    });

    // resultante (vermelho, mais grossa) — índice = todas.length, lado
    // oposto ao último vetor, então nunca cai sobre o rótulo de F2/F3.
    const soma = somaForcas(todas);
    const modSoma = Math.hypot(soma.fx, soma.fy);
    if (modSoma > 1e-6) {
      const compR = escalaVetorPx(modSoma, refForcaPx, basePx);
      const angR = Math.atan2(-soma.fy, soma.fx);
      seta(ctx, origem.x, origem.y, angR, compR, COR_RES, 2.2, false);
      rotuloVetor(ctx, origem.x, origem.y, angR, compR, 'ΣF = ' + fmt(modSoma, 1) + ' N', COR_RES, todas.length);
    }
    desenharReguaEscala(ctx, w, h, 10, refForcaPx, basePx);
  }

  function desenharAtwood() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const escalaPx = Math.min(w, h) / 3; // px por metro, visual
    const cx = w / 2, cyPolia = Math.max(28, h * 0.05);
    const raioPolia = Math.max(16, Math.min(w, h) * 0.035);
    const afastamento = Math.max(60, w * 0.18); // separação horizontal das massas, cresce com o palco

    // suporte: haste curta do teto até o eixo da polia
    ctx.strokeStyle = 'rgba(169,211,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, 4); ctx.lineTo(cx, cyPolia - raioPolia); ctx.stroke();
    // polia
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cyPolia, raioPolia, 0, Math.PI * 2); ctx.stroke();
    // eixo/cubo central (visível, dá volume à polia)
    ctx.fillStyle = 'rgba(169,211,255,0.55)';
    ctx.beginPath(); ctx.arc(cx, cyPolia, 3.5, 0, Math.PI * 2); ctx.fill();

    const baseY = h / 2;
    // rodando OU terminado: mantém o deslocamento final na cena (não
    // reseta ao estado inicial quando a queda termina).
    const emQuedaOuParado = rodando || terminado;
    const t = emQuedaOuParado ? Math.min(tSim, Math.sqrt((2 * refAtwood.xMax) / Math.max(refAtwood.a, 1e-9))) : 0;
    const x = emQuedaOuParado ? atwoodX(refAtwood.a, t) : 0; // deslocamento (m), ≥0
    const desloc = Math.min(x, refAtwood.xMax) * escalaPx;

    // quem desce depende do sinal: m1>m2 desce m1 (esquerda), senão m2 (direita)
    const m1Desce = (rodando ? refAtwood.m1 : parseFloat(rM1.value)) >= (rodando ? refAtwood.m2 : parseFloat(rM2.value));
    const y1 = baseY + (m1Desce ? desloc : -desloc);
    const y2 = baseY + (m1Desce ? -desloc : desloc);
    const x1 = cx - afastamento, x2 = cx + afastamento;

    // corda real: sobe de cada massa direto até o ponto de tangência
    // lateral da polia (reta única, nunca um cotovelo solto no meio do
    // caminho), contorna o arco por cima e desce reto pro outro lado.
    const tx1 = cx - raioPolia, tx2 = cx + raioPolia;
    ctx.strokeStyle = 'rgba(169,211,255,0.45)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(tx1, cyPolia);
    ctx.arc(cx, cyPolia, raioPolia, Math.PI, Math.PI * 2, false);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    void tx2;

    function massa(x, y, m, rotulo) {
      const lado = Math.max(16, ladoCorpoPx(w, h) * 0.5) + Math.min(18, m * 1.4);
      sombraContato(ctx, x, y + lado + 3, lado);
      corpoComVolume(ctx, x - lado / 2, y, lado, lado, COR_TRACAO);
      rotuloVetor(ctx, x, y + lado, 0, 0, rotulo, COR_TRACAO);
    }
    massa(x1, y1, rodando ? refAtwood.m1 : parseFloat(rM1.value), 'm₁');
    massa(x2, y2, rodando ? refAtwood.m2 : parseFloat(rM2.value), 'm₂');

    desenharReguaEscala(ctx, w, h, 10, refForcaPx, escalaBasePx(w, h));
    if (pausado) { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, w, h); }
  }

  function desenharNos() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    // 3 nós dividem a largura; limita basePx pra vetor de um nó não
    // invadir o vizinho (w/4 de espaçamento), além do limite normal do palco.
    const basePx = Math.min(escalaBasePx(w, h), (w / 4) * 0.36);
    nos.forEach((no, n) => {
      const origem = origemNo(n);
      const ativo = n === noSelecionado;
      ctx.globalAlpha = ativo ? 1 : 0.45;
      ctx.fillStyle = 'rgba(169,211,255,0.18)'; ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(origem.x, origem.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const peso = { modulo: Math.max(0, no.massa) * G, angulo: 270, ativa: true };
      const todas = no.forcas.concat([peso]);
      todas.forEach((f, i) => {
        if (!f.ativa || f.modulo <= 0) return;
        const comp = escalaVetorPx(f.modulo, refForcaPx, basePx);
        const rad = (f.angulo * Math.PI) / 180;
        const angTela = -rad;
        const ehEscora = i < no.forcas.length && f.escora;
        const cor = ehEscora ? COR_ESCORA : (i < no.forcas.length ? COR_TRACAO : COR_PESO);
        const espessura = ehEscora ? 2.2 : 1.4;
        seta(ctx, origem.x, origem.y, angTela, comp, cor, espessura, ehEscora);
        const rotulo = (i < no.forcas.length ? (f.escora ? 'C' : 'F') + (i + 1) : 'P') + ' = ' + Math.round(f.modulo) + ' N';
        rotuloVetor(ctx, origem.x, origem.y, angTela, comp, rotulo, cor, i);
      });
      const soma = somaForcas(todas);
      const modSoma = Math.hypot(soma.fx, soma.fy);
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillStyle = modSoma < 0.5 ? '#30d158' : '#ff9f0a';
      ctx.textAlign = 'center';
      ctx.fillText('Nó ' + (n + 1), origem.x, origem.y + 36);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    });
    desenharReguaEscala(ctx, w, h, 10, refForcaPx, basePx);
  }

  function desenharBlocoPeso() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const v = valoresBlocoPeso();
    const mesaY = h * 0.45;
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(20, mesaY); ctx.lineTo(w - 20, mesaY); ctx.stroke();
    // hachurado simples sob a mesa
    ctx.strokeStyle = 'rgba(169,211,255,0.25)'; ctx.lineWidth = 1;
    for (let x = 20; x < w - 20; x += 10) { ctx.beginPath(); ctx.moveTo(x, mesaY); ctx.lineTo(x - 6, mesaY + 10); ctx.stroke(); }

    if (v.suspenso) {
      const r = blocoPesoSuspenso(v.mMesa, v.mPend);
      const bx = w * 0.55, by = mesaY - 16;
      sombraContato(ctx, bx, by + 16 + 3, 32);
      corpoComVolume(ctx, bx - 16, by, 32, 16, COR_TRACAO);
      rotuloVetor(ctx, bx, by, 0, 0, 'm', COR_TRACAO);
      // polia de canto (quina exata a 90°)
      const px = w - 40, py = mesaY - 16;
      ctx.strokeStyle = 'rgba(169,211,255,0.5)';
      ctx.beginPath(); ctx.moveTo(bx + 16, by + 8); ctx.lineTo(px, by + 8); ctx.lineTo(px, mesaY + 60); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, by + 8, 5, 0, Math.PI * 2); ctx.stroke();
      const lado = 14 + Math.min(16, v.mPend * 1.6);
      sombraContato(ctx, px, mesaY + 60 + lado + 3, lado);
      corpoComVolume(ctx, px - lado / 2, mesaY + 60, lado, lado, COR_TRACAO);
      rotuloVetor(ctx, px, mesaY + 60 + lado, 0, 0, 'm\'', COR_TRACAO);
      rotuloVetor(ctx, (bx + px) / 2, by + 8, 0, 0, 'T→m\'g', COR_TRACAO);
      void r; void py;
    } else {
      const r = blocoPesoCorda(v.M, v.m, v.F, 1);
      const bx = w * 0.2, by = mesaY - 16;
      sombraContato(ctx, bx, by + 16 + 3, 32);
      corpoComVolume(ctx, bx - 16, by, 32, 16, COR_TRACAO);
      rotuloVetor(ctx, bx, by, 0, 0, 'M', COR_TRACAO);
      // corda com gradiente de cor ~ T(x), de bx+16 até bx2 (mão)
      const x0 = bx + 16, x1 = w * 0.85, y = by + 8;
      const passos = 14;
      for (let i = 0; i < passos; i++) {
        const t0 = i / passos, t1 = (i + 1) / passos;
        const tx = r.T(t0 * 1), txProx = r.T(t1 * 1);
        void txProx;
        const cor = 'rgba(' + Math.round(94 + 161 * t0) + ',' + Math.round(92 - 40 * t0) + ',230,0.9)';
        ctx.strokeStyle = cor; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0 + (x1 - x0) * t0, y); ctx.lineTo(x0 + (x1 - x0) * t1, y); ctx.stroke();
        void tx;
      }
      seta(ctx, x1, y, 0, 24, COR_APLICADA, 2.2, false);
      rotuloVetor(ctx, x1, y, 0, 24, 'F→T(x)', COR_APLICADA);
    }
    desenharReguaEscala(ctx, w, h, 10, refForcaPx, escalaBasePx(w, h));
  }

  function desenharPendulo() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const v = valoresPendulo();
    const r = penduloConico(v.omega, v.d, v.l, v.m);
    const topoX = w / 2, topoY = 30;
    const escalaPx = Math.min(w, h) / 4;
    // azimute gira de verdade com o tempo (ω rad/s), projeção elíptica simples.
    const azimute = v.omega * tPendulo;
    const raioBaseoPx = r.r * escalaPx;
    const bobX = topoX + Math.cos(azimute) * raioBaseoPx;
    const bobY = topoY + v.l * Math.cos(r.theta) * escalaPx * 0.6 + Math.sin(azimute) * raioBaseoPx * 0.35;
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(topoX, topoY); ctx.lineTo(topoX, topoY + v.d * escalaPx); ctx.stroke(); // haste d
    seta(ctx, topoX, topoY + v.d * escalaPx, Math.atan2(bobY - (topoY + v.d * escalaPx), bobX - topoX),
      Math.hypot(bobX - topoX, bobY - (topoY + v.d * escalaPx)), COR_F, 1.6, false);
    ctx.fillStyle = 'rgba(94,92,230,0.35)'; ctx.strokeStyle = COR_F; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(bobX, bobY, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    rotuloVetor(ctx, bobX, bobY, 0, 0, 'm', COR_F);
    // elipse pontilhada = trajetória circular vista em perspectiva
    ctx.strokeStyle = 'rgba(169,211,255,0.25)'; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.ellipse(topoX, topoY + v.d * escalaPx + v.l * Math.cos(r.theta) * escalaPx * 0.6, raioBaseoPx, raioBaseoPx * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    desenharReguaEscala(ctx, w, h, 10, refForcaPx, escalaBasePx(w, h));
  }

  function desenharCurva() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const v = valoresCurva();
    const cx = w / 2, cy = h / 2;
    const raioPx = Math.min(w, h) * 0.32;
    if (!v.parede) {
      // Pista: vista de cima, curva circular, atrito (seta) horizontal pra dentro.
      ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.arc(cx, cy, raioPx, 0, Math.PI * 1.4); ctx.stroke();
      const ang = Math.PI * 0.7;
      const bx = cx + Math.cos(ang) * raioPx, by = cy + Math.sin(ang) * raioPx;
      ctx.fillStyle = 'rgba(94,92,230,0.35)'; ctx.strokeStyle = COR_ATRITO;
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      const paraCentro = Math.atan2(cy - by, cx - bx);
      seta(ctx, bx, by, paraCentro, 30, COR_ATRITO, 2.2, false);
      rotuloVetor(ctx, bx, by, paraCentro, 30, 'f = N', COR_ATRITO);
      desenharLegendaPerspectiva(ctx, w, 'visto de cima');
    } else {
      // Parede vertical (rotor): corpo contra a parede, N horizontal pro centro, atrito vertical.
      ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, raioPx, 0, Math.PI * 2); ctx.stroke();
      const bx = cx + raioPx, by = cy;
      ctx.fillStyle = 'rgba(94,92,230,0.35)'; ctx.strokeStyle = COR_NORMAL;
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      seta(ctx, bx, by, Math.PI, 30, COR_NORMAL, 2.2, false); // N pro centro (-x)
      rotuloVetor(ctx, bx, by, Math.PI, 30, 'N', COR_NORMAL);
      seta(ctx, bx, by, Math.PI / 2, 20, COR_ATRITO, 1.4, false); // atrito pra cima (-y em tela é pra cima: PI/2 é +y tela = baixo; usar -PI/2)
      rotuloVetor(ctx, bx, by, -Math.PI / 2, 20, 'f=mg', COR_ATRITO);
      desenharLegendaPerspectiva(ctx, w, 'visto de cima (rotor)');
    }
    desenharReguaEscala(ctx, w, h, 10, refForcaPx, escalaBasePx(w, h));
  }

  function desenharAtwoodGeral() {
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const v = valoresAtwoodGeral();
    const cx = w / 2, topoY = 40;
    const comp = Math.min(w, h) * 0.32;
    const t1 = (v.t1 * Math.PI) / 180, t2 = (v.t2 * Math.PI) / 180;
    // dois planos inclinados em espelho, ápice no topo central. Separação
    // horizontal mínima (offMin) garante que os 2 blocos nunca colapsem
    // na mesma coluna, mesmo no caso-limite θ=90° (planos viram paredes
    // verticais e cos θ=0).
    const offMin = 30;
    const x1 = cx - Math.max(Math.cos(t1) * comp, offMin), y1 = topoY + Math.sin(t1) * comp;
    const x2 = cx + Math.max(Math.cos(t2) * comp, offMin), y2 = topoY + Math.sin(t2) * comp;
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(cx, topoY); ctx.lineTo(x2, y2); ctx.stroke();
    function massa(x, y, m, rotulo) {
      const lado = 14 + Math.min(16, m * 1.2);
      sombraContato(ctx, x, y + lado / 2 + 3, lado);
      corpoComVolume(ctx, x - lado / 2, y - lado / 2, lado, lado, COR_TRACAO);
      rotuloVetor(ctx, x, y, 0, lado, rotulo, COR_TRACAO);
    }
    massa(x1, y1, v.m1, 'm₁'); massa(x2, y2, v.m2, 'm₂');
    if (agModo === 'equilibrio') {
      const faixa = atwoodGeralEquilibrio(v.m1, v.t1, v.t2, v.mu);
      ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = COR_RES; ctx.textAlign = 'center';
      ctx.fillText('m₂ ∈ [' + fmt(faixa.m2Min, 1) + ', ' + fmt(faixa.m2Max, 1) + '] kg', cx, h - 20);
      ctx.textAlign = 'left';
    }
  }

  function desenhar() {
    prepararTela();
    if (modo === 'dcl') desenharDcl();
    else if (modo === 'atwood') desenharAtwood();
    else if (modo === 'nos') desenharNos();
    else if (modo === 'blocopeso') desenharBlocoPeso();
    else if (modo === 'pendulo') desenharPendulo();
    else if (modo === 'curva') desenharCurva();
    else if (modo === 'atwoodgeral') desenharAtwoodGeral();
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
      const parouAgora = tSim >= tFim;
      if (parouAgora) { tSim = tFim; rodando = false; terminado = agora; }
      const ponto = { t: tSim, x: atwoodX(refAtwood.a, tSim), v: refAtwood.a * tSim, a: refAtwood.a, T: refAtwood.T };
      painelAtwood.registrarPonto(ponto, parouAgora);
      if (parouAgora) painelAtwood.definirEstado('parado');
    }
    if (modo === 'pendulo' && pdRodando && !pdPausado && !prefersReduzido) {
      tPendulo += dt; // giro visual em tempo real, não afeta a física fechada (θ/T/r vêm só de ω)
      const v = valoresPendulo(); const r = penduloConico(v.omega, v.d, v.l, v.m);
      const azimDeg = ((v.omega * tPendulo * 180 / Math.PI) % 360 + 360) % 360;
      painelPendulo.registrarPonto({ t: tPendulo, azimute: azimDeg, theta: (r.theta * 180) / Math.PI, T: r.T });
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
  sincronizarPainelFio();
  sincronizarBlocoPeso();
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
