// ============================================================
// FÍSICA — Mecânica · Projétil/Circular
// Dois sub-modos (abas internas): lançamento de projétil (cap. 3)
// e movimento circular uniforme/variado. Fórmula fechada é a fonte
// da verdade (shortcut: nunca integramos por Euler aqui — como o
// trajeto tem solução exata, animar com a fórmula é mais simples
// e nunca diverge; upgrade só seria preciso se um dia entrasse
// resistência do ar, que tira a solução fechada).
// Cada sub-modo ganha sub-sub-modos (alvo fixo/móvel/dois-ângulos
// no Projétil; MCU/MCUV/Correia/Relógio no Circular).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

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
// CAPÍTULO 01B: FÍSICA PURA — Projétil: alvo móvel, dois ângulos,
// parábola de segurança (sub-modos novos do cap. 3)
// --------------------------------------------------------
// Alvo móvel (macaco solta no disparo): atira-se direto na posição
// inicial do alvo (d,h); como os dois caem com a mesma gravidade, o
// encontro acontece sempre em t*=hypot(d,h)/v0, pra qualquer v0>0
// (clássico "caçador e macaco" — nunca falha).
function alvoMovelTheta(d, h) { return Math.atan2(h, d); }
function alvoMovelTempoEncontro(d, h, v0) { return Math.hypot(d, h) / Math.max(v0, 1e-9); }
function alvoMovelPosAlvo(d, h, t) { return { x: d, y: h - 0.5 * G * t * t }; }
function alvoMovelErro(d, h, v0) {
  const theta = alvoMovelTheta(d, h);
  const t = alvoMovelTempoEncontro(d, h, v0);
  const p = projPos(0, 0, v0, theta, t);
  const a = alvoMovelPosAlvo(d, h, t);
  return Math.hypot(p.x - a.x, p.y - a.y);
}

// Dois ângulos pra acertar um alvo fixo (xt,yt) com o mesmo v0:
// A·T²−xt·T+(yt+A)=0, T=tanθ, A=g·xt²/(2v0²).
// Discriminante>0 ⟺ os dois ângulos (trajetória baixa e alta) acertam.
function doisAngulosResolve(v0, xt, yt) {
  const A = G * xt * xt / (2 * v0 * v0);
  const a = A, b = -xt, c = yt + A;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return { disc: disc, thetas: [] };
  const raiz = Math.sqrt(disc);
  const T1 = (-b - raiz) / (2 * a), T2 = (-b + raiz) / (2 * a);
  return { disc: disc, thetas: [Math.atan(T1), Math.atan(T2)] };
}
function doisAngulosErroAcerto(v0, xt, yt, theta) {
  if (Math.cos(theta) <= 1e-9) return Infinity;
  const t = xt / (v0 * Math.cos(theta));
  const p = projPos(0, 0, v0, theta, t);
  return Math.abs(p.y - yt);
}

// Parábola de segurança: envoltória de todas as trajetórias possíveis
// pra um dado v0 (qualquer θ) — nenhum alvo fora dela pode ser atingido.
function paraboladeSegurancaAm(v0) { return v0 * v0 / G; }
function paraboladeSeguranca(x, v0) {
  const Am = paraboladeSegurancaAm(v0);
  return (Am / 2) * (1 - (x * x) / (Am * Am));
}
// shortcut: OP=R(1+√(1+d/h)) (3.16) implementada como identidade algébrica
// isolada da espec — a geometria exata do problema do livro (declive) não
// foi redesenhada em canvas; upgrade: se o card exigir conferência visual,
// simular a intersecção trajetória×declive e comparar com esta fórmula.
function paraboladeSegurancaOP(R, d, h) {
  return R * (1 + Math.sqrt(1 + d / h));
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA PURA — Circular (MCU/MCUV unificados por α)
// --------------------------------------------------------
// ω(t)=ω0+αt; θ(t)=θ0+ω0t+½αt² — fórmula fechada única; MCU é α=0.
function circOmega(omega0, alpha, t) { return omega0 + alpha * t; }
function circTheta(theta0, omega0, alpha, t) { return theta0 + omega0 * t + 0.5 * alpha * t * t; }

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

// Aceleração exata (vetor Cartesiano) pra MCU/MCUV, derivada direta de
// x=r cosθ, y=r senθ com θ'=ω, θ''=α — sem Euler, fórmula fechada.
function circAceleracaoVec(r, omega, alpha, theta) {
  return {
    ax: -r * alpha * Math.sin(theta) - r * omega * omega * Math.cos(theta),
    ay: r * alpha * Math.cos(theta) - r * omega * omega * Math.sin(theta),
  };
}
function mcuvAceleracoes(omega, alpha, r) {
  const ac = omega * omega * r, at = alpha * r;
  return { ac: ac, at: at, modulo: Math.hypot(ac, at) };
}
// arco percorrido s(t)=∫v dt (integração numérica, só pra conferir contra
// a fórmula fechada r·Δθ(t) — nunca usada pra animar).
function mcuvArco(r, omega0, alpha, t, passos) {
  passos = passos || 400;
  const dt = t / passos;
  let s = 0;
  for (let i = 0; i < passos; i++) {
    const ti = (i + 0.5) * dt;
    s += r * Math.abs(circOmega(omega0, alpha, ti)) * dt;
  }
  return s;
}

// Correia: duas rodas ligadas, mesma velocidade linear na borda —
// v=ω1r1=ω2r2 (restrição de correia, sempre exata).
function correiaOmega2(omega1, r1, r2) { return omega1 * r1 / Math.max(r2, 1e-9); }

// Relógio: ponteiros com ω reais (rad/s). t em segundos, 0 a 12h (43200s).
const RELOGIO_OMEGA_H = (2 * Math.PI) / 43200;
const RELOGIO_OMEGA_M = (2 * Math.PI) / 3600;
const RELOGIO_OMEGA_S = (2 * Math.PI) / 60;
function mod2pi(a) { return ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); }
function relogioAngulos(tSeg) {
  return {
    h: mod2pi(RELOGIO_OMEGA_H * tSeg),
    m: mod2pi(RELOGIO_OMEGA_M * tSeg),
    s: mod2pi(RELOGIO_OMEGA_S * tSeg),
  };
}
// diferença angular entre ponteiro das horas e dos minutos, em graus, no
// intervalo [0,180] (Pill "Alinhados" quando < 1°, cobre 3.18/3.21).
function relogioDiferencaGraus(tSeg) {
  const a = relogioAngulos(tSeg);
  let d = Math.abs(a.h - a.m) * 180 / Math.PI;
  d = d % 360;
  if (d > 180) d = 360 - d;
  return d;
}
function relogioAlinhado(tSeg, tolGraus) {
  return relogioDiferencaGraus(tSeg) < (tolGraus || 1);
}
function relogioFormatoHMS(tSeg) {
  const t = ((tSeg % 43200) + 43200) % 43200;
  const h = Math.floor(t / 3600) % 12;
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  const dois = (n) => String(n).padStart(2, '0');
  return dois(h === 0 ? 12 : h) + ':' + dois(m) + ':' + dois(s);
}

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
  const erroMacaco = alvoMovelErro(20, 8, 15);
  console.assert(erroMacaco < 1e-9, 'Alvo móvel: encontro deveria ser exato, erro=' + erroMacaco);
  const correia = correiaOmega2(3, 0.5, 1);
  console.assert(Math.abs(3 * 0.5 - correia * 1) < 1e-9, 'Correia: ω1r1=ω2r2 deveria valer sempre');
  return { r1: r1, vx90: p90.vx, Tc: Tc, c0: c0 };
}

export const fisica = {
  G, projPos, projTempoQueda, projAlcance, projAlturaMax, projEnergiaEspecifica,
  alvoMovelTheta, alvoMovelTempoEncontro, alvoMovelPosAlvo, alvoMovelErro,
  doisAngulosResolve, doisAngulosErroAcerto,
  paraboladeSegurancaAm, paraboladeSeguranca, paraboladeSegurancaOP,
  circPos, circPeriodo, circAcCentripeta, circForcaCentripeta,
  circOmega, circTheta, circAceleracaoVec, mcuvAceleracoes, mcuvArco,
  correiaOmega2, relogioAngulos, relogioDiferencaGraus, relogioAlinhado, relogioFormatoHMS,
  autoteste,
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
        '<div class="ds-segmented" role="tablist" aria-label="Tipo de alvo" id="fcAlvoAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-alvo="fixo">Fixo</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-alvo="movel">Móvel</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-alvo="dois">2 ângulos</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="fcV0">v₀</label><output id="fcOV0">20,0 m/s</output></div>' +
        '<input class="ds-range" id="fcV0" type="range" min="2" max="40" step="0.1" value="20">' +
        '<div class="lab-row"><label class="lab-key" for="fcTheta">θ</label><output id="fcOTheta">45°</output></div>' +
        '<input class="ds-range" id="fcTheta" type="range" min="0" max="90" step="1" value="45">' +
        '<div class="lab-row"><label class="lab-key" for="fcY0">y₀</label><output id="fcOY0">0,0 m</output></div>' +
        '<input class="ds-range" id="fcY0" type="range" min="0" max="20" step="0.5" value="0">' +
        '<label class="lab-row" style="cursor:pointer;" id="fcLinhaParabola">' +
          '<input type="checkbox" id="fcParabola"> <span class="lab-key">Parábola de segurança</span>' +
        '</label>' +
      '</section>' +
      '<section class="lab-card" id="fcCardAlvo" hidden>' +
        '<h2 id="fcAlvoTitulo">Alvo</h2>' +
        '<div class="lab-row" id="fcLinhaAlvo1"><span class="lab-key" id="fcAlvoLabel1"></span><output id="fcOAlvo1">—</output></div>' +
        '<div class="lab-row" id="fcLinhaAlvo2"><span class="lab-key" id="fcAlvoLabel2"></span><output id="fcOAlvo2">—</output></div>' +
      '</section>' +
      '<section class="lab-card" id="fcCardCircular" hidden>' +
        '<h2>Giro</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Tipo de giro" id="fcCircAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-circ="mcu">MCU</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-circ="mcuv">MCUV</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-circ="correia">Correia</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-circ="relogio">Relógio</button>' +
        '</div>' +
        '<div class="lab-row" id="fcLinhaR"><label class="lab-key" for="fcR">r</label><output id="fcOR">5,0 m</output></div>' +
        '<input class="ds-range" id="fcR" type="range" min="0.5" max="5" step="0.1" value="5">' +
        '<div class="lab-row" id="fcLinhaOmega"><label class="lab-key" for="fcOmega">ω</label><output id="fcOOmega">2,0 rad/s</output></div>' +
        '<input class="ds-range" id="fcOmega" type="range" min="0" max="15" step="0.1" value="2">' +
        '<div class="lab-row" id="fcLinhaM"><label class="lab-key" for="fcM">m</label><output id="fcOM">1,0 kg</output></div>' +
        '<input class="ds-range" id="fcM" type="range" min="0.1" max="10" step="0.1" value="1">' +
        '<div class="lab-row" id="fcLinhaAlpha" hidden><label class="lab-key" for="fcAlpha">α</label><output id="fcOAlpha">0,0 rad/s²</output></div>' +
        '<input class="ds-range" id="fcAlpha" type="range" min="-5" max="5" step="0.1" value="0" hidden>' +
        '<div class="lab-row" id="fcLinhaR2" hidden><label class="lab-key" for="fcR2">r₂</label><output id="fcOR2">2,5 m</output></div>' +
        '<input class="ds-range" id="fcR2" type="range" min="0.5" max="5" step="0.1" value="2.5" hidden>' +
        '<div class="lab-row" id="fcLinhaRelogio" hidden><label class="lab-key" for="fcTempoRelogio">Hora</label><output id="fcOTempoRelogio">12:00:00</output></div>' +
        '<input class="ds-range" id="fcTempoRelogio" type="range" min="0" max="43200" step="1" value="0" hidden>' +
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
        '<div class="lab-row" id="fcLinhaExtra1" hidden><span class="lab-key" id="fcExtraLabel1"></span><output id="fcOExtra1">—</output></div>' +
        '<div class="lab-row" id="fcLinhaExtra2" hidden><span class="lab-key" id="fcExtraLabel2"></span><output id="fcOExtra2">—</output>' +
          '<span class="ds-pill is-ok" id="fcPExtra2" hidden>Alinhados</span></div>' +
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
  const cardAlvo = container.querySelector('#fcCardAlvo');
  const alvoTitulo = container.querySelector('#fcAlvoTitulo');
  const linhaAlvo1 = container.querySelector('#fcLinhaAlvo1'), alvoLabel1 = container.querySelector('#fcAlvoLabel1'), oAlvo1 = container.querySelector('#fcOAlvo1');
  const linhaAlvo2 = container.querySelector('#fcLinhaAlvo2'), alvoLabel2 = container.querySelector('#fcAlvoLabel2'), oAlvo2 = container.querySelector('#fcOAlvo2');
  const leiturasProjetil = container.querySelector('#fcLeiturasProjetil');
  const leiturasCircular = container.querySelector('#fcLeiturasCircular');
  const linhaTv = container.querySelector('#fcLinhaTv');
  const linhaTc = container.querySelector('#fcLinhaTc');
  const linhaExtra1 = container.querySelector('#fcLinhaExtra1'), extraLabel1 = container.querySelector('#fcExtraLabel1'), oExtra1 = container.querySelector('#fcOExtra1');
  const linhaExtra2 = container.querySelector('#fcLinhaExtra2'), extraLabel2 = container.querySelector('#fcExtraLabel2'), oExtra2 = container.querySelector('#fcOExtra2'), pExtra2 = container.querySelector('#fcPExtra2');

  const abasAlvo = container.querySelectorAll('#fcAlvoAbas .ds-segment');
  const chkParabola = container.querySelector('#fcParabola');
  const linhaParabola = container.querySelector('#fcLinhaParabola');

  const abasCirc = container.querySelectorAll('#fcCircAbas .ds-segment');
  const linhaR = container.querySelector('#fcLinhaR'), linhaOmega = container.querySelector('#fcLinhaOmega'), linhaM = container.querySelector('#fcLinhaM');
  const linhaAlpha = container.querySelector('#fcLinhaAlpha'), rAlpha = container.querySelector('#fcAlpha'), oAlpha = container.querySelector('#fcOAlpha');
  const linhaR2 = container.querySelector('#fcLinhaR2'), rR2 = container.querySelector('#fcR2'), oR2 = container.querySelector('#fcOR2');
  const linhaRelogio = container.querySelector('#fcLinhaRelogio'), rTempoRelogio = container.querySelector('#fcTempoRelogio'), oTempoRelogio = container.querySelector('#fcOTempoRelogio');

  const rV0 = container.querySelector('#fcV0'), oV0 = container.querySelector('#fcOV0');
  const rTheta = container.querySelector('#fcTheta'), oTheta = container.querySelector('#fcOTheta');
  const rY0 = container.querySelector('#fcY0'), oY0 = container.querySelector('#fcOY0');

  const rR = container.querySelector('#fcR'), oR = container.querySelector('#fcOR');
  const rOmega = container.querySelector('#fcOmega'), oOmega = container.querySelector('#fcOOmega');
  const rM = container.querySelector('#fcM'), oM = container.querySelector('#fcOM');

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
  let alvoTipo = 'fixo'; // fixo | movel | dois
  let circTipo = 'mcu'; // mcu | mcuv | correia | relogio
  let rodando = false, pausado = false, terminado = 0; // terminado: timestamp de pouso, p/ contagem ~400ms
  let tSim = 0;
  let xAlvo = 25, yAlvo = 0; // m, posição do alvo (projétil)
  let tRelogio = 0; // s, 0-43200 (12h)

  // referências capturadas no instante do "Lançar"/"Girar"
  let ref = { v0: 20, theta: Math.PI / 4, y0: 0, tQueda: 0, R: 0, H: 0, E0: 0 };
  let refC = { r: 5, r2: 2.5, omega: 2, omega2: 0, alpha: 0, m: 1, theta0: 0, tBase: 0, v0: 10 };

  let arrastandoVetor = false, arrastandoAlvo = false;

  function valoresProjetil() {
    return { v0: parseFloat(rV0.value), thetaDeg: parseFloat(rTheta.value), y0: parseFloat(rY0.value) };
  }
  function valoresCirculares() {
    return {
      r: parseFloat(rR.value), omega: parseFloat(rOmega.value), m: parseFloat(rM.value),
      alpha: parseFloat(rAlpha.value), r2: parseFloat(rR2.value),
    };
  }

  // --------------------------------------------------------
  // CAPÍTULO 06: TROCA DE SUB-MODO (e sub-sub-modo)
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
    dica.textContent = modo === 'projetil' ? 'Arraste a ponta do vetor para mirar' : 'Ajuste r, ω e m — Girar inicia';
    legenda.textContent = '● v  ● a';
    // trocar de sub-modo em plena execução conta como "Parar" pro painel
    // da execução interrompida — nunca deixa o trio de botões travado.
    painelProjetil.definirEstado('parado');
    painelMcu.definirEstado('parado'); painelMcuv.definirEstado('parado'); painelCorreia.definirEstado('parado');
    atualizarVisibilidadeSubtipo();
    atualizar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarModo(b.dataset.modo)));

  function selecionarAlvoTipo(novo) {
    if (novo === alvoTipo) return;
    alvoTipo = novo;
    if (alvoTipo === 'fixo') yAlvo = 0; else if (yAlvo === 0) yAlvo = 8;
    abasAlvo.forEach((b) => {
      const ativo = b.dataset.alvo === alvoTipo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    atualizarVisibilidadeSubtipo();
    atualizar();
  }
  abasAlvo.forEach((b) => b.addEventListener('click', () => selecionarAlvoTipo(b.dataset.alvo)));

  function selecionarCircTipo(novo) {
    if (novo === circTipo) return;
    circTipo = novo;
    rodando = false; pausado = false; terminado = 0; tSim = 0;
    abasCirc.forEach((b) => {
      const ativo = b.dataset.circ === circTipo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    if (circTipo === 'relogio') { rodando = true; } // anima sozinho, sem precisar de "Girar"
    painelMcu.definirEstado('parado'); painelMcuv.definirEstado('parado'); painelCorreia.definirEstado('parado');
    atualizarVisibilidadeSubtipo();
    atualizar();
  }
  abasCirc.forEach((b) => b.addEventListener('click', () => selecionarCircTipo(b.dataset.circ)));

  function atualizarVisibilidadeSubtipo() {
    // Projétil: alvo
    const mostrarAlvo = modo === 'projetil' && alvoTipo !== 'fixo';
    cardAlvo.hidden = !mostrarAlvo;
    if (alvoTipo === 'movel') {
      alvoTitulo.textContent = 'Alvo móvel (cai ao disparo)';
      alvoLabel1.textContent = 't* de encontro'; alvoLabel2.textContent = '|erro| de encontro';
    } else if (alvoTipo === 'dois') {
      alvoTitulo.textContent = 'Dois ângulos pro mesmo alvo';
      alvoLabel1.textContent = 'θ₁ (baixo)'; alvoLabel2.textContent = 'θ₂ (alto)';
    }
    // Circular: sub-sub-modo
    const mostrarPadrao = circTipo === 'mcu' || circTipo === 'mcuv' || circTipo === 'correia';
    linhaR.hidden = !mostrarPadrao; rR.hidden = !mostrarPadrao;
    linhaOmega.hidden = !mostrarPadrao; rOmega.hidden = !mostrarPadrao;
    linhaM.hidden = circTipo !== 'mcu' && circTipo !== 'mcuv'; rM.hidden = linhaM.hidden;
    linhaAlpha.hidden = circTipo !== 'mcuv'; rAlpha.hidden = linhaAlpha.hidden;
    linhaR2.hidden = circTipo !== 'correia'; rR2.hidden = linhaR2.hidden;
    linhaRelogio.hidden = circTipo !== 'relogio'; rTempoRelogio.hidden = linhaRelogio.hidden;

    // cada sub-sub-modo circular tem seu próprio painel Rodar/Pausar/Parar
    // (colunas de CSV diferentes); Relógio não tem — é animação sempre
    // ligada, sincronizada ao relógio real, sem início/fim (ver CAPÍTULO 07B).
    painelMcu.elemento.hidden = circTipo !== 'mcu';
    painelMcuv.elemento.hidden = circTipo !== 'mcuv';
    painelCorreia.elemento.hidden = circTipo !== 'correia';

    invTitulo.textContent = modo === 'projetil' ? 'Invariante: energia'
      : circTipo === 'correia' ? 'Invariante: restrição de correia'
      : circTipo === 'relogio' ? 'Invariante: alinhamento h/m'
      : circTipo === 'mcuv' ? 'Invariante: arco (integrado × fechado)'
      : 'Invariante: velocidade/raio';
    invLabelNum.textContent = modo === 'projetil' ? 'E atual'
      : circTipo === 'correia' ? 'ω₁r₁'
      : circTipo === 'relogio' ? 'Δθ(h,m)'
      : circTipo === 'mcuv' ? 's (integrado)'
      : '|v| atual';
    invLabelAn.textContent = modo === 'projetil' ? 'E inicial'
      : circTipo === 'correia' ? 'ω₂r₂'
      : circTipo === 'relogio' ? 'meta (0°)'
      : circTipo === 'mcuv' ? 'r·Δθ (fechado)'
      : '|v₀| referência';

    linhaExtra1.hidden = !(circTipo === 'mcuv' || circTipo === 'correia');
    linhaExtra2.hidden = !(circTipo === 'mcuv' || circTipo === 'correia' || circTipo === 'relogio');
    extraLabel1.textContent = circTipo === 'mcuv' ? 'a_t' : circTipo === 'correia' ? 'ω₂' : '';
    extraLabel2.textContent = circTipo === 'mcuv' ? '|a|' : circTipo === 'correia' ? 'v (ambas rodas)' : circTipo === 'relogio' ? 'Hora' : '';
    pExtra2.hidden = circTipo !== 'relogio';
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: AÇÃO PRINCIPAL — Lançar / Girar / Pausar / Reiniciar
  // --------------------------------------------------------
  // Painel compartilhado (Rodar/Pausar/Parar + leitura + gráfico + CSV) —
  // um por sub-sub-modo que de fato avança no tempo. Colunas vêm das
  // grandezas que o próprio sub-modo já calcula e mostra nas Leituras;
  // nenhuma fórmula nova. Relógio fica de fora (ver CAPÍTULO 07B).
  const painelProjetil = montarPainelSimulacao(cardProjetil, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'y', rotulo: 'y', unidade: 'm' },
      { chave: 'vx', rotulo: 'vx', unidade: 'm/s' },
      { chave: 'vy', rotulo: 'vy', unidade: 'm/s' },
    ],
    seriesGrafico: [{ chave: 'x', cor: '#5aa8f5' }, { chave: 'y', cor: '#ff9f0a' }],
    nomeArquivo: 'projetil',
    aoRodar() { if (pausado) { pausado = false; dica.textContent = 'Em voo — Espaço pausa, R reinicia'; return; } if (!rodando) lancar(); },
    aoPausar(p) { if (rodando) { pausado = p; dica.textContent = p ? 'Pausado' : 'Em voo — Espaço pausa, R reinicia'; } },
    aoParar() { reiniciar(); },
  });
  const painelMcu = montarPainelSimulacao(cardCircular, {
    titulo: 'Execução — MCU',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'theta', rotulo: 'θ', unidade: '°' },
      { chave: 'omega', rotulo: 'ω', unidade: 'rad/s' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'ac', rotulo: 'a_c', unidade: 'm/s²' },
      { chave: 'fc', rotulo: 'F_c', unidade: 'N' },
    ],
    seriesGrafico: [{ chave: 'v', cor: '#5aa8f5' }, { chave: 'ac', cor: '#ff9f0a' }],
    nomeArquivo: 'mcu',
    aoRodar() { if (pausado) { pausado = false; dica.textContent = 'Girando — Espaço pausa, R reinicia'; return; } if (!rodando) girar(); },
    aoPausar(p) { if (rodando) { pausado = p; dica.textContent = p ? 'Pausado' : 'Girando — Espaço pausa, R reinicia'; } },
    aoParar() { reiniciar(); },
  });
  const painelMcuv = montarPainelSimulacao(cardCircular, {
    titulo: 'Execução — MCUV',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'theta', rotulo: 'θ', unidade: '°' },
      { chave: 'omega', rotulo: 'ω', unidade: 'rad/s' },
      { chave: 'alpha', rotulo: 'α', unidade: 'rad/s²' },
      { chave: 'ac', rotulo: 'a_c', unidade: 'm/s²' },
      { chave: 'at', rotulo: 'a_t', unidade: 'm/s²' },
      { chave: 'amod', rotulo: '|a|', unidade: 'm/s²' },
    ],
    seriesGrafico: [{ chave: 'ac', cor: '#ff9f0a' }, { chave: 'at', cor: '#5aa8f5' }],
    nomeArquivo: 'mcuv',
    aoRodar() { if (pausado) { pausado = false; dica.textContent = 'Girando — Espaço pausa, R reinicia'; return; } if (!rodando) girar(); },
    aoPausar(p) { if (rodando) { pausado = p; dica.textContent = p ? 'Pausado' : 'Girando — Espaço pausa, R reinicia'; } },
    aoParar() { reiniciar(); },
  });
  const painelCorreia = montarPainelSimulacao(cardCircular, {
    titulo: 'Execução — Correia',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'omega1', rotulo: 'ω₁', unidade: 'rad/s' },
      { chave: 'omega2', rotulo: 'ω₂', unidade: 'rad/s' },
      { chave: 'v1', rotulo: 'v₁', unidade: 'm/s' },
      { chave: 'v2', rotulo: 'v₂', unidade: 'm/s' },
    ],
    seriesGrafico: [{ chave: 'v1', cor: '#5aa8f5' }, { chave: 'v2', cor: '#6fe0c4' }],
    nomeArquivo: 'correia',
    aoRodar() { if (pausado) { pausado = false; dica.textContent = 'Girando — Espaço pausa, R reinicia'; return; } if (!rodando) girar(); },
    aoPausar(p) { if (rodando) { pausado = p; dica.textContent = p ? 'Pausado' : 'Girando — Espaço pausa, R reinicia'; } },
    aoParar() { reiniciar(); },
  });
  function painelCircAtivo() {
    return circTipo === 'mcu' ? painelMcu : circTipo === 'mcuv' ? painelMcuv : circTipo === 'correia' ? painelCorreia : null;
  }

  function lancar() {
    const v = valoresProjetil();
    let thetaRad = v.thetaDeg * Math.PI / 180;
    if (alvoTipo === 'movel') thetaRad = alvoMovelTheta(xAlvo, yAlvo); // mira direto no alvo inicial
    else if (alvoTipo === 'dois') {
      const sol = doisAngulosResolve(v.v0, xAlvo, yAlvo);
      if (sol.thetas.length) thetaRad = sol.thetas[0]; // trajetória baixa
    }
    ref = {
      v0: v.v0, theta: thetaRad, y0: v.y0,
      tQueda: projTempoQueda(v.y0, v.v0, thetaRad),
      R: projAlcance(0, v.y0, v.v0, thetaRad),
      H: projAlturaMax(v.y0, v.v0, thetaRad),
      E0: projEnergiaEspecifica(v.v0, v.y0),
    };
    tSim = 0; rodando = true; pausado = false; terminado = 0;
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    painelProjetil.definirEstado('rodando');
    painelProjetil.registrarPonto({ t: 0, x: 0, y: ref.y0, vx: ref.v0 * Math.cos(ref.theta), vy: ref.v0 * Math.sin(ref.theta) }, true);
  }
  function girar() {
    const v = valoresCirculares();
    const omega2 = circTipo === 'correia' ? correiaOmega2(v.omega, v.r, v.r2) : 0;
    refC = {
      r: v.r, r2: v.r2, omega: v.omega, omega2: omega2,
      alpha: circTipo === 'mcuv' ? v.alpha : 0, m: v.m, theta0: 0, tBase: 0, v0: v.r * v.omega,
    };
    tSim = 0; rodando = true; pausado = false; terminado = 0;
    dica.textContent = 'Girando — Espaço pausa, R reinicia';
    const painel = painelCircAtivo();
    if (!painel) return;
    painel.definirEstado('rodando');
    if (circTipo === 'mcu') {
      painel.registrarPonto({ t: 0, theta: 0, omega: refC.omega, v: refC.r * Math.abs(refC.omega), ac: circAcCentripeta(refC.omega, refC.r), fc: circForcaCentripeta(refC.m, refC.omega, refC.r) }, true);
    } else if (circTipo === 'mcuv') {
      const acc0 = mcuvAceleracoes(refC.omega, refC.alpha, refC.r);
      painel.registrarPonto({ t: 0, theta: 0, omega: refC.omega, alpha: refC.alpha, ac: acc0.ac, at: acc0.at, amod: acc0.modulo }, true);
    } else if (circTipo === 'correia') {
      painel.registrarPonto({ t: 0, omega1: refC.omega, omega2: refC.omega2, v1: refC.omega * refC.r, v2: refC.omega2 * refC.r2 }, true);
    }
  }
  function acaoPrincipal() {
    if (modo === 'projetil') { if (!rodando) lancar(); }
    else if (circTipo !== 'relogio') { if (!rodando) girar(); }
  }
  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    dica.textContent = pausado ? 'Pausado' : (modo === 'projetil' ? 'Em voo — Espaço pausa, R reinicia' : 'Girando — Espaço pausa, R reinicia');
    const painel = modo === 'projetil' ? painelProjetil : painelCircAtivo();
    if (painel) painel.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    rodando = circTipo === 'relogio' && modo === 'circular'; pausado = false; terminado = 0; tSim = 0;
    arrastandoVetor = false; arrastandoAlvo = false;
    dica.textContent = modo === 'projetil' ? 'Arraste a ponta do vetor para mirar' : 'Ajuste r, ω e m — Girar inicia';
    painelProjetil.definirEstado('parado');
    painelMcu.definirEstado('parado');
    painelMcuv.definirEstado('parado');
    painelCorreia.definirEstado('parado');
    atualizar();
  }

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
  ligarRange(rAlpha, () => { oAlpha.textContent = fmt(parseFloat(rAlpha.value), 1) + ' rad/s²'; atualizar(); });
  ligarRange(rR2, () => { oR2.textContent = fmt(parseFloat(rR2.value), 1) + ' m'; atualizar(); });
  ligarRange(rTempoRelogio, () => { tRelogio = parseFloat(rTempoRelogio.value); oTempoRelogio.textContent = relogioFormatoHMS(tRelogio); atualizar(); });
  chkParabola.addEventListener('change', () => atualizar());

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
  [rV0, rTheta, rY0, rR, rOmega, rM, rAlpha, rR2, rTempoRelogio].forEach((input) => {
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
      yMin: 0, yMax: Math.max(10, Hest * 1.25, v.y0 + 2, yAlvo + 4),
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
    return { x: c.px(xAlvo), y: c.py(yAlvo) };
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
      if (alvoTipo !== 'fixo') {
        yAlvo = Math.max(0, Math.min(c.m.yMax - 1, (c.h - margemPx - p.y) / c.escala + c.m.yMin));
      } else {
        yAlvo = 0;
      }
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

      // leituras do sub-sub-modo de alvo
      if (alvoTipo === 'movel') {
        const t = alvoMovelTempoEncontro(xAlvo, yAlvo, v.v0);
        const erroEnc = alvoMovelErro(xAlvo, yAlvo, v.v0);
        oAlvo1.textContent = fmt(t, 2) + ' s';
        oAlvo2.textContent = fmt(erroEnc, 6) + ' m';
      } else if (alvoTipo === 'dois') {
        const sol = doisAngulosResolve(v.v0, xAlvo, yAlvo);
        if (sol.thetas.length === 2) {
          oAlvo1.textContent = fmt(sol.thetas[0] * 180 / Math.PI, 1) + '°';
          oAlvo2.textContent = fmt(sol.thetas[1] * 180 / Math.PI, 1) + '°';
        } else {
          oAlvo1.textContent = 'Sem solução'; oAlvo2.textContent = 'fora de alcance';
        }
      }
    } else {
      const v = valoresCirculares();
      if (circTipo === 'relogio') {
        const d = relogioDiferencaGraus(tRelogio);
        oInvNum.textContent = fmt(d, 2) + '°';
        oInvAn.textContent = '0,00°';
        oInvErro.textContent = fmt(d, 2);
        const alinhado = relogioAlinhado(tRelogio, 1);
        pInvErro.className = 'ds-pill ' + (alinhado ? 'is-ok' : 'is-wait');
        pInvErro.textContent = alinhado ? 'Confere' : 'Girando';
        oExtra2.textContent = relogioFormatoHMS(tRelogio);
        pExtra2.className = 'ds-pill ' + (alinhado ? 'is-ok' : 'is-wait');
        pExtra2.textContent = alinhado ? 'Alinhados' : 'Girando';
        return;
      }

      const omega0 = rodando ? refC.omega : v.omega;
      const alpha = rodando ? refC.alpha : (circTipo === 'mcuv' ? v.alpha : 0);
      const r = v.r;
      const t = rodando ? tSim : 0;
      const omegaAtual = circOmega(omega0, alpha, t);
      const ac = circAcCentripeta(omegaAtual, r);
      const fc = circForcaCentripeta(rodando ? refC.m : v.m, omegaAtual, r);
      const T = circPeriodo(omegaAtual);
      oAc.textContent = fmt(ac, 2);
      oFc.textContent = fmt(fc, 2);
      oTc.textContent = fmt(T, 4) + (isFinite(T) ? ' s' : '');

      if (circTipo === 'mcuv') {
        const acc = mcuvAceleracoes(omegaAtual, alpha, r);
        oExtra1.textContent = fmt(acc.at, 2) + ' m/s²';
        oExtra2.textContent = fmt(acc.modulo, 2) + ' m/s²';
        const theta0 = rodando ? refC.theta0 : 0;
        const sInt = mcuvArco(r, omega0, alpha, t);
        const sFechado = r * (circTheta(theta0, omega0, alpha, t) - theta0);
        const erro = Math.abs(sInt - sFechado);
        oInvNum.textContent = fmt(sInt, 4) + ' m';
        oInvAn.textContent = fmt(sFechado, 4) + ' m';
        oInvErro.textContent = fmt(erro, 6);
        const ok = erro < Math.max(1e-6, 1e-6 * Math.abs(sFechado));
        pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
        return;
      }
      if (circTipo === 'correia') {
        const r2v = v.r2;
        const omega2 = rodando ? refC.omega2 : correiaOmega2(omega0, r, r2v);
        oExtra1.textContent = fmt(omega2, 3) + ' rad/s';
        const vBorda1 = omega0 * r, vBorda2 = omega2 * r2v;
        oExtra2.textContent = fmt(vBorda1, 3) + ' / ' + fmt(vBorda2, 3) + ' m/s';
        const erro = Math.abs(vBorda1 - vBorda2);
        oInvNum.textContent = fmt(vBorda1, 4) + ' m/s';
        oInvAn.textContent = fmt(vBorda2, 4) + ' m/s';
        oInvErro.textContent = fmt(erro, 6);
        const ok = erro < 1e-9 + 1e-9 * Math.abs(vBorda1);
        pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pInvErro.textContent = ok ? 'Confere' : 'Divergindo';
        return;
      }

      // MCU "clássico"
      const vAtual = r * Math.abs(omegaAtual);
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

    // régua no chão: ticks numerados a cada 5m (fita métrica, estilo PhET)
    ctx.save();
    ctx.strokeStyle = 'rgba(169,211,255,0.32)'; ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(169,211,255,0.55)';
    ctx.font = '10px system-ui, sans-serif'; ctx.textAlign = 'center';
    const passoRegua = 5;
    for (let x = 0; x <= c.m.xMax; x += passoRegua) {
      const rpx = c.px(x), rpy = c.py(0);
      ctx.beginPath(); ctx.moveTo(rpx, rpy); ctx.lineTo(rpx, rpy - 6); ctx.stroke();
      if (x > 0) ctx.fillText(String(x), rpx, rpy + 13);
    }
    ctx.restore();

    // parábola de segurança (overlay opcional)
    if (chkParabola.checked) {
      const v0ref = rodando ? ref.v0 : v.v0;
      ctx.strokeStyle = 'rgba(255,69,58,0.45)'; ctx.lineWidth = 1.3; ctx.setLineDash([3, 5]);
      ctx.beginPath();
      const Am = paraboladeSegurancaAm(v0ref);
      const passos = 60;
      for (let i = 0; i <= passos; i++) {
        const x = (Am * i) / passos;
        const y = paraboladeSeguranca(x, v0ref);
        if (y < c.m.yMin - 2) continue;
        const px = c.px(x), py = c.py(y);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }

    // em voo OU pousado: mantém a cena no ponto final de queda (não
    // reseta ao lançamento quando o voo termina — mesmo cuidado do Atwood).
    const emVooOuPousado = rodando || terminado;

    // alvo (arrastável) — móvel/dois ângulos ficam acima do chão
    const av = alvoPx();
    const alvoAtivo = alvoTipo === 'movel' && emVooOuPousado
      ? alvoMovelPosAlvo(xAlvo, yAlvo, Math.min(tSim, ref.tQueda))
      : { x: xAlvo, y: yAlvo };
    const avDesenho = { x: c.px(alvoAtivo.x), y: c.py(alvoAtivo.y) };
    // alvo bullseye (3 anéis concêntricos) + haste fina até o chão quando
    // suspenso — troca a bandeirinha triangular por algo mais reconhecível.
    if (alvoAtivo.y > 0.05) {
      ctx.strokeStyle = 'rgba(169,211,255,0.3)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(avDesenho.x, avDesenho.y); ctx.lineTo(avDesenho.x, c.py(0)); ctx.stroke();
    }
    const aneisAlvo = [
      { raio: 11, cor: 'rgba(255,69,58,0.85)' },
      { raio: 7.5, cor: 'rgba(234,244,255,0.9)' },
      { raio: 4, cor: 'rgba(255,69,58,0.85)' },
    ];
    aneisAlvo.forEach((anel) => {
      ctx.fillStyle = anel.cor;
      ctx.beginPath(); ctx.arc(avDesenho.x, avDesenho.y, anel.raio, 0, Math.PI * 2); ctx.fill();
    });
    void av;

    // posição atual (fórmula fechada é a verdade; integração só anima)
    const t = emVooOuPousado ? Math.min(tSim, ref.tQueda) : 0;
    const p = emVooOuPousado ? projPos(0, ref.y0, ref.v0, ref.theta, t) : { x: 0, y: v.y0, vx: v.v0 * Math.cos(thetaRad), vy: v.v0 * Math.sin(thetaRad) };

    // canhão: pedestal fixo + barril que gira com o ângulo mirado (ou o
    // ângulo real do voo, enquanto em voo/pousado) — substitui o projétil
    // "nascendo do nada" em (0,y0).
    const anguloCanhao = emVooOuPousado ? ref.theta : thetaRad;
    const origemX = c.px(0), origemY = c.py(emVooOuPousado ? ref.y0 : v.y0);
    ctx.save();
    ctx.fillStyle = 'rgba(169,211,255,0.22)';
    ctx.fillRect(origemX - 11, origemY, 22, 11);
    ctx.translate(origemX, origemY);
    ctx.rotate(-anguloCanhao);
    ctx.fillStyle = 'rgba(169,211,255,0.42)';
    ctx.fillRect(0, -3.5, 26, 7);
    ctx.restore();

    // cota do alcance (régua com valor de R), só depois de pousar
    if (terminado) {
      const x0px = c.px(0), xRpx = c.px(ref.R), yCota = c.py(0) + 22;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,214,10,0.65)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x0px, yCota); ctx.lineTo(xRpx, yCota); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0px, yCota - 4); ctx.lineTo(x0px, yCota + 4);
      ctx.moveTo(xRpx, yCota - 4); ctx.lineTo(xRpx, yCota + 4);
      ctx.stroke();
      ctx.fillStyle = '#ffd60a'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('R = ' + fmt(ref.R, 1) + ' m', (x0px + xRpx) / 2, yCota + 14);
      ctx.restore();
    }

    // trajetória: pontos a cada 0,1s (não traço contínuo) + ápice
    // destacado em verde (quando vy troca de sinal) — leitura visual do
    // "relógio" do voo, sem mexer na física (ref.* já vem pronto).
    if (emVooOuPousado) {
      ctx.fillStyle = 'rgba(169,211,255,0.55)';
      const passoT = 0.1;
      for (let ti = 0; ti <= t + 1e-9; ti += passoT) {
        const tc = Math.min(ti, t);
        const pi = projPos(0, ref.y0, ref.v0, ref.theta, tc);
        const px = c.px(pi.x), py = c.py(pi.y);
        ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      const tApice = ref.theta > 0 ? (ref.v0 * Math.sin(ref.theta)) / G : -1;
      if (tApice > 0 && tApice <= t) {
        const pApice = projPos(0, ref.y0, ref.v0, ref.theta, tApice);
        const apx = c.px(pApice.x), apy = c.py(pApice.y);
        ctx.fillStyle = '#30d158';
        ctx.beginPath(); ctx.arc(apx, apy, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }

    const bx = c.px(p.x), by = c.py(p.y);

    // vetor aceleração (sempre visível, aponta pra baixo, cte)
    const refA = G;
    const compA = escalaVetorPx(refA, refA, 34);
    seta(ctx, bx, by, Math.PI / 2, compA, COR_A, 1.4, !emVooOuPousado);
    rotuloVetor(ctx, bx, by, Math.PI / 2, compA, 'a = ' + fmt(G, 1) + ' m/s²', COR_A);

    // vetor velocidade
    const velMag = Math.hypot(p.vx, p.vy);
    const angVelTela = Math.atan2(-p.vy, p.vx); // y da tela invertido
    const refV = Math.max(2, v.v0);
    const compV = escalaVetorPx(emVooOuPousado ? velMag : v.v0, refV, 40);
    seta(ctx, bx, by, angVelTela, compV, COR_V, 1.8, !emVooOuPousado);
    rotuloVetor(ctx, bx, by, angVelTela, compV, 'v = ' + fmt(emVooOuPousado ? velMag : v.v0, 1) + ' m/s', COR_V);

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

    if (circTipo === 'relogio') { desenharRelogio(c); return; }

    if (circTipo === 'correia') { desenharCorreia(c, v); return; }

    const r = v.r;
    const omega0 = rodando ? refC.omega : v.omega;
    const alpha = rodando ? refC.alpha : (circTipo === 'mcuv' ? v.alpha : 0);
    const t = rodando ? tSim : 0;
    const theta0 = rodando ? refC.theta0 : 0;
    const theta = circTheta(theta0, omega0, alpha, t);
    const omega = circOmega(omega0, alpha, t);
    const p = circPos(r, omega, 0, 0); // só pra pegar vx/vy via omega na posição theta (abaixo recalculado)
    void p;
    const bx0 = r * Math.cos(theta), by0 = r * Math.sin(theta);

    // trilho circular
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(c.cx, c.cy, r * c.escala, 0, Math.PI * 2); ctx.stroke();
    // centro
    ctx.fillStyle = 'rgba(169,211,255,0.5)';
    ctx.beginPath(); ctx.arc(c.cx, c.cy, 2.5, 0, Math.PI * 2); ctx.fill();

    // marca fixa em θ=0 + arco preenchido do ângulo já percorrido desde o
    // início do giro (θ cresce anti-horário em coordenadas de mundo; na
    // tela, y é invertido, então o ângulo de canvas é −θ).
    const raioPx = r * c.escala;
    ctx.save();
    ctx.strokeStyle = 'rgba(234,244,255,0.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(c.cx, c.cy); ctx.lineTo(c.cx + raioPx, c.cy); ctx.stroke();
    if (rodando && Math.abs(theta - theta0) > 1e-6) {
      // Preenche o setor traçando os pontos reais do percurso (em vez de
      // confiar no parâmetro anti-horário do ctx.arc, que exigia acertar
      // o sentido manualmente e preenchia o arco maior/reflexo por engano)
      // — assim o setor desenhado é sempre exatamente o arco percorrido.
      // theta-theta0 cresce sem limite enquanto gira; mostramos só a volta
      // atual (mod 2π com o sinal preservado), senão depois de 1+ volta
      // completa o setor fica permanentemente cheio (disco sólido).
      let deltaVolta = theta - theta0;
      deltaVolta -= Math.trunc(deltaVolta / (Math.PI * 2)) * Math.PI * 2;
      const thetaInicioVolta = theta - deltaVolta;
      ctx.fillStyle = 'rgba(255,159,10,0.18)';
      ctx.beginPath();
      ctx.moveTo(c.cx, c.cy);
      const passosArco = Math.max(2, Math.ceil(Math.abs(deltaVolta) / 0.12));
      for (let i = 0; i <= passosArco; i++) {
        const th = thetaInicioVolta + deltaVolta * (i / passosArco);
        ctx.lineTo(c.cx + Math.cos(th) * raioPx, c.cy - Math.sin(th) * raioPx);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const bx = c.cx + bx0 * c.escala, by = c.cy - by0 * c.escala;

    // vetor aceleração — exato (centrípeta + tangencial se α≠0)
    const accVec = circAceleracaoVec(r, omega, alpha, theta);
    const accMag = Math.hypot(accVec.ax, accVec.ay);
    if (accMag > 1e-6) {
      const angA = Math.atan2(-accVec.ay, accVec.ax); // y da tela invertido
      const compA = escalaVetorPx(accMag, Math.max(1, omega0 * omega0 * 2.5), 34);
      seta(ctx, bx, by, angA, compA, COR_A, 1.4, !rodando);
      rotuloVetor(ctx, bx, by, angA, compA, 'a = ' + fmt(accMag, 1) + ' m/s²', COR_A);
    }

    // vetor velocidade (tangente)
    const velMag = r * Math.abs(omega);
    if (velMag > 1e-6) {
      const vx = -r * omega * Math.sin(theta), vy = r * omega * Math.cos(theta);
      const angVel = Math.atan2(-vy, vx);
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

  // Correia: duas rodas lado a lado, mesma velocidade de borda (v=ω1r1=ω2r2).
  function desenharCorreia(c, v) {
    const r1 = v.r, r2 = v.r2;
    const omega1 = rodando ? refC.omega : v.omega;
    const omega2 = rodando ? refC.omega2 : correiaOmega2(omega1, r1, r2);
    const t = rodando ? tSim : 0;
    const theta1 = omega1 * t, theta2 = omega2 * t;
    const gap = Math.min(c.w * 0.32, (r1 + r2) * c.escala * 0.75 + 30);
    const c1 = { x: c.cx - gap, y: c.cy }, c2 = { x: c.cx + gap, y: c.cy };

    [{ cc: c1, r: r1, theta: theta1, omega: omega1 }, { cc: c2, r: r2, theta: theta2, omega: omega2 }].forEach((roda) => {
      ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(roda.cc.x, roda.cc.y, roda.r * c.escala, 0, Math.PI * 2); ctx.stroke();
      const bx = roda.cc.x + roda.r * c.escala * Math.cos(roda.theta);
      const by = roda.cc.y - roda.r * c.escala * Math.sin(roda.theta);
      const velMag = roda.r * Math.abs(roda.omega);
      if (velMag > 1e-6) {
        const vx = -roda.r * roda.omega * Math.sin(roda.theta), vy = roda.r * roda.omega * Math.cos(roda.theta);
        const angVel = Math.atan2(-vy, vx);
        const compV = escalaVetorPx(velMag, Math.max(1, omega1 * r1 || 1), 32);
        seta(ctx, bx, by, angVel, compV, COR_V, 1.6, !rodando);
      }
      const grad = ctx.createRadialGradient(bx - 2, by - 2, 1, bx, by, 6);
      grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(bx, by, 6, 0, Math.PI * 2); ctx.fill();
    });

    // correia (duas tangentes retas entre as rodas, topo e base)
    ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(c1.x, c1.y - r1 * c.escala); ctx.lineTo(c2.x, c2.y - r2 * c.escala);
    ctx.moveTo(c1.x, c1.y + r1 * c.escala); ctx.lineTo(c2.x, c2.y + r2 * c.escala);
    ctx.stroke();

    if (pausado) { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, c.w, c.h); }
  }

  // Relógio: mostrador com 3 ponteiros em ω reais; tRelogio avança sozinho.
  function desenharRelogio(c) {
    const raio = Math.min(c.w, c.h) / 2 - margemPx;
    ctx.strokeStyle = 'rgba(169,211,255,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.cx, c.cy, raio, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      const x1 = c.cx + Math.cos(a) * raio * 0.92, y1 = c.cy + Math.sin(a) * raio * 0.92;
      const x2 = c.cx + Math.cos(a) * raio, y2 = c.cy + Math.sin(a) * raio;
      ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    const ang = relogioAngulos(tRelogio);
    const ponteiro = (angRad, comp, cor, espessura) => {
      // 0h aponta pra cima (−90°); ângulos do relógio crescem no sentido horário.
      const a = angRad - Math.PI / 2;
      seta(ctx, c.cx, c.cy, a, comp, cor, espessura, false);
    };
    ponteiro(ang.h, raio * 0.5, '#eaf4ff', 3.2);
    ponteiro(ang.m, raio * 0.75, COR_V, 2.2);
    ponteiro(ang.s, raio * 0.88, COR_A, 1.2);
    ctx.fillStyle = 'rgba(234,244,255,0.9)';
    ctx.beginPath(); ctx.arc(c.cx, c.cy, 3, 0, Math.PI * 2); ctx.fill();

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
  const VELOCIDADE_RELOGIO = 900; // s simulados por s real (demo ~48s pra dar 12h)
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (rodando && !pausado) {
      if (modo === 'circular' && circTipo === 'relogio') {
        tRelogio = (tRelogio + dt * VELOCIDADE_RELOGIO) % 43200;
        rTempoRelogio.value = String(Math.round(tRelogio));
        oTempoRelogio.textContent = relogioFormatoHMS(tRelogio);
      } else {
        tSim += dt;
        if (modo === 'projetil' && tSim >= ref.tQueda) {
          tSim = ref.tQueda; rodando = false; terminado = agora;
          dica.textContent = 'Pousou — R = ' + fmt(ref.R, 1) + ' m';
          const pFinal = projPos(0, ref.y0, ref.v0, ref.theta, tSim);
          painelProjetil.registrarPonto({ t: tSim, x: pFinal.x, y: pFinal.y, vx: pFinal.vx, vy: pFinal.vy }, true);
          painelProjetil.definirEstado('parado');
        } else if (modo === 'projetil') {
          const p = projPos(0, ref.y0, ref.v0, ref.theta, tSim);
          painelProjetil.registrarPonto({ t: tSim, x: p.x, y: p.y, vx: p.vx, vy: p.vy });
        } else if (modo === 'circular') {
          // registra ponto do sub-sub-modo circular ativo (mesmas fórmulas
          // fechadas já usadas em atualizar()/desenharCircular, sem Euler).
          const omegaAtual = circOmega(refC.omega, refC.alpha, tSim);
          const thetaAtual = circTheta(refC.theta0, refC.omega, refC.alpha, tSim);
          if (circTipo === 'mcu') {
            const ac = circAcCentripeta(omegaAtual, refC.r);
            painelMcu.registrarPonto({ t: tSim, theta: thetaAtual * 180 / Math.PI, omega: omegaAtual, v: refC.r * Math.abs(omegaAtual), ac: ac, fc: circForcaCentripeta(refC.m, omegaAtual, refC.r) });
          } else if (circTipo === 'mcuv') {
            const acc = mcuvAceleracoes(omegaAtual, refC.alpha, refC.r);
            painelMcuv.registrarPonto({ t: tSim, theta: thetaAtual * 180 / Math.PI, omega: omegaAtual, alpha: refC.alpha, ac: acc.ac, at: acc.at, amod: acc.modulo });
          } else if (circTipo === 'correia') {
            painelCorreia.registrarPonto({ t: tSim, omega1: refC.omega, omega2: refC.omega2, v1: refC.omega * refC.r, v2: refC.omega2 * refC.r2 });
          }
        }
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
  atualizarVisibilidadeSubtipo();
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
