// ============================================================
// FÍSICA — Mecânica · Rotações e momento angular (cap. 11)
// 3 sub-modos: (A) conservação de L com I(r) variável; (B) potencial
// efetivo e órbitas (força central genérica); (C) torque/impulso
// angular/corpo rígido pós-impulso. Física pura isolada em funções
// testáveis (tests/rotacoes.test.mjs); o resto é o módulo visual,
// montado via montar(container, utilidades).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — SUB-MODO A (momento angular, I(r) variável)
// --------------------------------------------------------
// I = Σ m_i r_i². Nenhum torque externo no eixo ⇒ L=I·ω constante;
// arrastar uma massa muda r (e I), ω é recalculado pra preservar L.
export function momentoInercia(massas) {
  return massas.reduce((s, p) => s + p.m * p.r * p.r, 0);
}
export function velocidadeAngularConservada(L0, I) {
  if (!(I > 0)) throw new RangeError('I deve ser positivo');
  return L0 / I;
}
export function energiaCineticaRotacional(I, omega) { return 0.5 * I * omega * omega; }

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — SUB-MODO B (potencial efetivo e órbitas)
// --------------------------------------------------------
// U(r) e dU/dr por tipo de força central. 'cubo' = força ∝ 1/r³
// atrativa (U=-C/2r²); 'coulomb' = repulsiva (U=+k·q1q2/r).
export function potencialU(tipo, r, p) {
  switch (tipo) {
    case 'gravitacao': return { U: -(p.G * p.M * p.m) / r, dUdr: (p.G * p.M * p.m) / (r * r) };
    case 'coulomb': return { U: (p.kC * p.q1 * p.q2) / r, dUdr: -(p.kC * p.q1 * p.q2) / (r * r) };
    case 'cubo': return { U: -p.C / (2 * r * r), dUdr: p.C / (r * r * r) };
    case 'bohr': return { U: -(p.kC * p.qe * p.qe) / r, dUdr: (p.kC * p.qe * p.qe) / (r * r) };
    default: throw new RangeError('tipo de força desconhecido: ' + tipo);
  }
}
// V_ef(r) = U(r) + l²/(2mr²) — reduz o problema central a 1D.
export function potencialEfetivo(tipo, r, l, m, p) {
  const { U, dUdr } = potencialU(tipo, r, p);
  const termoCentrifugo = (l * l) / (2 * m * r * r);
  const Veff = U + termoCentrifugo;
  // d/dr do termo centrífugo = -l²/(m r³)
  const dVeffdr = dUdr - (l * l) / (m * r * r * r);
  return { U, Veff, dVeffdr };
}
// a_r = -dV_ef/dr / m (Velocity Verlet em r,vr; θ̇=l/(mr²) exato).
export function aceleracaoRadial(tipo, r, l, m, p) {
  return -potencialEfetivo(tipo, r, l, m, p).dVeffdr / m;
}
// Velocity Verlet (2ª ordem) em vez de Euler semi-implícito (1ª ordem):
// no periápside, a força central é íngreme e o Euler semi-implícito só
// fica preciso com passos impraticavelmente curtos (erro de energia na
// casa de vários % no passo usado pela cena). O Verlet dá a mesma ordem
// de erro com ~10x menos substeps.
export function passoOrbital(estado, tipo, l, m, p, dt, rMin) {
  rMin = rMin || 1e-6;
  const a0 = aceleracaoRadial(tipo, estado.r, l, m, p);
  const r = Math.max(rMin, estado.r + estado.vr * dt + 0.5 * a0 * dt * dt);
  const a1 = aceleracaoRadial(tipo, r, l, m, p);
  const vr = estado.vr + 0.5 * (a0 + a1) * dt;
  const thetaDot = l / (m * r * r);
  const theta = estado.theta + thetaDot * dt;
  return { r, vr, theta };
}
export function energiaOrbital(tipo, r, vr, l, m, p) {
  const vTheta = l / (m * r);
  return 0.5 * m * (vr * vr + vTheta * vTheta) + potencialU(tipo, r, p).U;
}
// Validação cruzada (gravidade): a=-GMm/2E ; e=√(1+l²/2ma²E).
export function semiEixoGravidade(E, G, M, m) { return -(G * M * m) / (2 * E); }
export function excentricidadeGravidade(E, l, m, a) {
  const radicando = 1 + (l * l) / (2 * m * a * a * E);
  return Math.sqrt(Math.max(0, radicando));
}
export function raioPorAngulo(a, e, theta) { return a * (1 - e * e) / (1 + e * Math.cos(theta)); }
// Raio de Bohr r_n=n²r1, r1=ħ²/(m·kC·qe²); l=nħ sai exatamente no
// mínimo de V_ef (órbita circular quantizada).
export function raioBohr(n, m, kC, qe, hbar) { return (n * n * hbar * hbar) / (m * kC * qe * qe); }

// --------------------------------------------------------
// CAPÍTULO 03: FÍSICA — SUB-MODO C (torque/impulso/corpo rígido)
// --------------------------------------------------------
// τ (impulso angular) = r×J (componente z, 2D); P=J (parte do repouso);
// V_cm=J/M; L_cm=r×J; ω=L_cm/I_cm — tudo fechado, sem atrito pós-impulso.
export function impulsoCorpoRigido(M, Icm, J, r) {
  if (!(M > 0) || !(Icm > 0)) throw new RangeError('M e I_cm devem ser positivos');
  const torque = r.x * J.y - r.y * J.x;
  return { Vcm: { x: J.x / M, y: J.y / M }, omega: torque / Icm, torque };
}
export function momentoInerciaHaltere(m, d) { return 2 * m * d * d; }
export function momentoInerciaQuadrado(m, R) { return 4 * m * R * R; }
// Dipolo em campo: τ=pE·senθ, U=-pE·cosθ (θ=0 estável, θ=π instável).
export function torqueDipolo(p, E, theta) { return p * E * Math.sin(theta); }
export function energiaDipolo(p, E, theta) { return -p * E * Math.cos(theta); }

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETORES (padrão comum + cores novas cap.11)
// --------------------------------------------------------
const COR_TAU = '#ff375f'; // torque (rosa-magenta, novo)
const COR_L = '#30d9c5';   // momento angular / indicador ω (verde-água claro, novo)
const COR_P = '#40cbe0';   // momento/impulso (teal, herdado)
const COR_V = '#5aa8f5';   // velocidade
const COR_A = '#ff9f0a';   // aceleração
const COR_CORPO = '#5e5ce6'; // corpo/haste (índigo, herdado — não é vetor)

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }
function escalaVetor(mag, ref, basePx) {
  if (Math.abs(mag) <= 1e-9) return 0;
  return clamp(basePx * Math.pow(Math.abs(mag) / ref, 1 / 3), 12, 70);
}
function seta(ctx, x0, y0, x1, y1, cor, espessura, tracejado) {
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const abertura = 0.42, pontaLen = 7;
  ctx.strokeStyle = cor; ctx.lineWidth = espessura; ctx.lineCap = 'round';
  ctx.setLineDash(tracejado ? [5, 4] : []);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (!tracejado && Math.hypot(x1 - x0, y1 - y0) > 4) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - pontaLen * Math.cos(ang - abertura), y1 - pontaLen * Math.sin(ang - abertura));
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - pontaLen * Math.cos(ang + abertura), y1 - pontaLen * Math.sin(ang + abertura));
    ctx.stroke();
  }
  ctx.setLineDash([]);
}
function rotuloVetor(ctx, texto, x0, y0, x1, y1, deslocPx) {
  const mx = x0 + (x1 - x0) * 0.72, my = y0 + (y1 - y0) * 0.72;
  const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const px = mx + Math.cos(ang) * deslocPx, py = my + Math.sin(ang) * deslocPx;
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(texto, px, py);
  ctx.fillStyle = '#eef3f6';
  ctx.fillText(texto, px, py);
}
// Indicador de ω: arco com ponta "⟳" (vetor axial, não seta reta).
// A velocidade de giro do próprio desenho é proporcional a |ω| real (detalhe 2 da espec).
function indicadorOmega(ctx, cx, cy, raio, omega, cor, faseAcumulada) {
  if (Math.abs(omega) < 1e-6) return;
  const sentido = omega >= 0 ? 1 : -1;
  const extensao = clamp(Math.abs(omega) * 0.6, 0.6, 5.4);
  const inicio = faseAcumulada * sentido;
  ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(cx, cy, raio, inicio, inicio + sentido * extensao, sentido < 0);
  ctx.stroke();
  const ang = inicio + sentido * extensao;
  const px = cx + Math.cos(ang) * raio, py = cy + Math.sin(ang) * raio;
  ctx.font = '700 13px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = cor;
  ctx.save(); ctx.translate(px, py); ctx.rotate(ang + (sentido > 0 ? Math.PI / 2 : -Math.PI / 2));
  ctx.fillText('⟳', 0, 0);
  ctx.restore();
}
// Anel pulsante: affordance de "isto é arrastável", igual nos 3 sub-modos.
// faseArrasto é um relógio global (incrementado sempre, até pausado) — o anel
// pulsa em loop de ~1,2s, independente da física da cena.
function anelArrasto(ctx, x, y, raioBase, cor, faseArrasto) {
  const t = (faseArrasto % 1.2) / 1.2;
  ctx.save();
  ctx.globalAlpha = 0.55 * (1 - t);
  ctx.strokeStyle = cor; ctx.lineWidth = 2; ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(x, y, raioBase + 5 + t * 12, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
// Corpo com volume (gradiente radial + sombra), reaproveitado nos sub-modos A/B/C
// pra dar sensação de esfera 3D em vez de disco chapado.
function corpoVolume(ctx, x, y, raio, corClara, corEscura) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = raio * 0.7; ctx.shadowOffsetY = raio * 0.22;
  const grad = ctx.createRadialGradient(x - raio * 0.3, y - raio * 0.3, raio * 0.1, x, y, raio);
  grad.addColorStop(0, corClara); grad.addColorStop(1, corEscura);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y, raio, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Sub-modo">
      <div class="ds-segmented" role="tablist" aria-label="Sub-modo">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="momang">Momento angular</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="orbita">Órbitas</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="torque">Torque/impulso</button>
      </div>
    </div>
    <main class="lab-stage" id="rtPalco">
      <canvas id="rtTela" tabindex="0" role="img" aria-label="Cena de rotações: massas em hastes, órbita com potencial efetivo, ou corpo rígido após impulso."></canvas>
      <p class="lab-hint" id="rtDica" aria-live="polite">Arraste uma massa ao longo da haste</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="rtCardMomang">
        <h2>Massas/raio</h2>
        <div class="lab-row"><span class="lab-key">m₁,m₂,m₃</span><output id="rtOMassas">2,0 · 2,0 · 2,0 kg</output></div>
        <div class="lab-row"><label class="lab-key" for="rtOmega0">ω₀ (ao girar)</label><output id="rtOOmega0">3,0 rad/s</output></div>
        <input class="ds-range" id="rtOmega0" type="range" min="-10" max="10" step="0.1" value="3">
      </section>

      <section class="lab-card" id="rtCardMomangInv">
        <h2>Invariante: L=I·ω</h2>
        <div class="lab-row"><span class="lab-key">I</span><output id="rtOI">—</output></div>
        <div class="lab-row"><span class="lab-key">L₀ (ao girar)</span><output id="rtOL0">—</output></div>
        <div class="lab-row"><span class="lab-key">L=I·ω (agora)</span><output id="rtOLAgora">—</output></div>
        <div class="lab-row"><span class="lab-key">erro</span><span class="fis-par"><output id="rtOErroL">—</output><span class="ds-pill is-ok" id="rtPillL">Confere</span></span></div>
        <div class="lab-row"><span class="lab-key">K=½Iω² (não conservada)</span><output id="rtOK">—</output></div>
      </section>

      <section class="lab-card" id="rtCardOrbita" hidden>
        <h2>Força central</h2>
        <div class="lab-chips" id="rtChipsForca">
          <button class="lab-chip is-on" type="button" data-f="gravitacao">Gravitação</button>
          <button class="lab-chip" type="button" data-f="coulomb">Coulomb repulsiva</button>
          <button class="lab-chip" type="button" data-f="cubo">1/r³</button>
          <button class="lab-chip" type="button" data-f="bohr">Bohr quantizada</button>
        </div>
        <div id="rtBlocoContinuo">
          <div class="lab-row"><label class="lab-key" for="rtL">l</label><output id="rtOL">0,60 u</output></div>
          <input class="ds-range" id="rtL" type="range" min="0.1" max="2" step="0.01" value="0.6">
          <div class="lab-row"><label class="lab-key" for="rtE">E</label><output id="rtOE">-0,50 u</output></div>
          <input class="ds-range" id="rtE" type="range" min="-2" max="2" step="0.01" value="-0.5">
        </div>
        <div id="rtBlocoBohr" hidden>
          <div class="lab-row"><label class="lab-key" for="rtN">n</label><output id="rtON">1</output></div>
          <input class="ds-range" id="rtN" type="range" min="1" max="6" step="1" value="1">
        </div>
      </section>

      <section class="lab-card" id="rtCardOrbitaInv" hidden>
        <h2>Invariantes</h2>
        <div class="lab-row"><span class="lab-key">E num. × E₀</span><output id="rtOEnergia">—</output></div>
        <div class="lab-row"><span class="lab-key">erro E</span><span class="fis-par"><output id="rtOErroE">—</output><span class="ds-pill is-ok" id="rtPillE">Confere</span></span></div>
        <div class="lab-row"><span class="lab-key">l (exato por construção)</span><output id="rtOLOrb">—</output></div>
        <div class="lab-row" id="rtLinhaEstado"><span class="lab-key">Estado</span><span class="ds-pill is-info" id="rtPillOrb">—</span></div>
      </section>

      <section class="lab-card" id="rtCardTorque" hidden>
        <h2>Corpo</h2>
        <div class="lab-chips" id="rtChipsCorpo">
          <button class="lab-chip is-on" type="button" data-c="haltere">Haltere</button>
          <button class="lab-chip" type="button" data-c="quadrado">Armação quadrada</button>
          <button class="lab-chip" type="button" data-c="dipolo">Dipolo em campo</button>
        </div>
        <div id="rtBlocoImpulso">
          <p class="lab-hint" style="position:static;transform:none;white-space:normal;max-width:100%;">Clique num ponto do corpo, depois arraste a ponta de J — "Rodar" aplica o impulso</p>
        </div>
        <div id="rtBlocoDipolo" hidden>
          <div class="lab-row"><label class="lab-key" for="rtCampoE">E (campo)</label><output id="rtOCampoE">4,0 u</output></div>
          <input class="ds-range" id="rtCampoE" type="range" min="0.5" max="10" step="0.1" value="4">
          <p class="lab-hint" style="position:static;transform:none;white-space:normal;max-width:100%;">Arraste a ponta de p pra girar θ</p>
        </div>
      </section>

      <section class="lab-card" id="rtCardTorqueInv" hidden>
        <h2 id="rtTorqueInvTitulo">Invariantes: P=MV_cm, L_cm=I_cm·ω</h2>
        <div class="lab-row" id="rtLinhaP"><span class="lab-key">J (aplicado)</span><output id="rtOJ">—</output></div>
        <div class="lab-row" id="rtLinhaMVcm"><span class="lab-key">M·V_cm</span><output id="rtOMVcm">—</output></div>
        <div class="lab-row" id="rtLinhaLcm"><span class="lab-key">L_cm = I_cm·ω</span><output id="rtOLcm">—</output></div>
        <div class="lab-row" id="rtLinhaDipolo" hidden><span class="lab-key">τ, U</span><output id="rtOTauU">—</output></div>
        <div class="lab-row"><span class="lab-key">Estado</span><span class="ds-pill is-info" id="rtPillTorque">—</span></div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="rtEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Layout responsivo (mesma receita dos demais módulos: sem isto o painel
  // de controles transborda por baixo do palco e fica cortado).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutRt() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const tela = container.querySelector('#rtTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#rtPalco');
  const dica = container.querySelector('#rtDica');
  const estadoEl = container.querySelector('#rtEstado');
  const abas = container.querySelectorAll('[data-sub]');

  const cardMomang = container.querySelector('#rtCardMomang');
  const cardMomangInv = container.querySelector('#rtCardMomangInv');
  const cardOrbita = container.querySelector('#rtCardOrbita');
  const cardOrbitaInv = container.querySelector('#rtCardOrbitaInv');
  const cardTorque = container.querySelector('#rtCardTorque');
  const cardTorqueInv = container.querySelector('#rtCardTorqueInv');

  let sub = 'momang'; // 'momang' | 'orbita' | 'torque'
  let estado = 'Configurando';
  let pausado = false;

  // Painel de simulação (Rodar/Pausar/Parar + leitura/gráfico/CSV), um por
  // sub-modo — reaproveita a peça compartilhada, sem duplicar física.
  function estadoPainelAtual() { return pausado ? 'pausado' : (estado === 'Rodando' ? 'rodando' : 'parado'); }
  function sincronizarPainelSub() {
    if (sub === 'momang') painelMomang.definirEstado(estadoPainelAtual());
    else if (sub === 'orbita') painelOrbita.definirEstado(estadoPainelAtual());
    else painelTorque.definirEstado(estadoPainelAtual());
  }

  function selecionarSub(novo) {
    sub = novo;
    abas.forEach((b) => {
      const ativo = b.dataset.sub === sub;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardMomang.hidden = cardMomangInv.hidden = sub !== 'momang';
    cardOrbita.hidden = cardOrbitaInv.hidden = sub !== 'orbita';
    cardTorque.hidden = cardTorqueInv.hidden = sub !== 'torque';
    reiniciar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarSub(b.dataset.sub)));

  // --------------------------------------------------------
  // CAPÍTULO 06: SUB-MODO A — MASSAS SOBRE HASTES RADIAIS
  // --------------------------------------------------------
  const R_MIN = 0.3, R_MAX = 3.5;
  const hastes = [
    { m: 2, r: 1.5, angulo: -Math.PI / 2 },
    { m: 2, r: 1.5, angulo: Math.PI / 2 - (2 * Math.PI / 3) },
    { m: 2, r: 1.5, angulo: Math.PI / 2 + (2 * Math.PI / 3) },
  ];
  let girando = false, L0 = 0, thetaRot = 0, arrastandoHaste = -1, tSimMomang = 0;
  const oMassas = container.querySelector('#rtOMassas');
  const omega0r = container.querySelector('#rtOmega0'), oOmega0 = container.querySelector('#rtOOmega0');
  const oI = container.querySelector('#rtOI'), oL0 = container.querySelector('#rtOL0');
  const oLAgora = container.querySelector('#rtOLAgora'), oErroL = container.querySelector('#rtOErroL'), pillL = container.querySelector('#rtPillL');
  const oK = container.querySelector('#rtOK');

  omega0r.addEventListener('input', () => { oOmega0.textContent = fmt(parseFloat(omega0r.value), 1) + ' rad/s'; });

  const painelMomang = montarPainelSimulacao(cardMomangInv, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'I', rotulo: 'I', unidade: 'kg·m²' },
      { chave: 'omega', rotulo: 'ω', unidade: 'rad/s' },
      { chave: 'L', rotulo: 'L', unidade: 'kg·m²/s' },
    ],
    seriesGrafico: [{ chave: 'omega', cor: COR_L }, { chave: 'I', cor: COR_P }],
    nomeArquivo: 'rotacoes-momento-angular',
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; } if (!girando) girar(); },
    aoPausar(p) { if (!girando) return; pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; },
    aoParar() { reiniciar(); },
  });

  function girar() {
    L0 = momentoInercia(hastes) * parseFloat(omega0r.value);
    girando = true; tSimMomang = 0;
    estado = 'Rodando'; estadoEl.textContent = estado;
    dica.textContent = 'Girando — arraste as massas pra mudar r; Espaço pausa, R reinicia';
    omega0r.disabled = true;
    painelMomang.definirEstado('rodando');
    painelMomang.registrarPonto({ t: 0, I: momentoInercia(hastes), omega: omegaAtualMomang(), L: L0 }, true);
  }

  function omegaAtualMomang() {
    if (!girando) return 0;
    return velocidadeAngularConservada(L0, momentoInercia(hastes));
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: SUB-MODO B — POTENCIAL EFETIVO E ÓRBITAS
  // --------------------------------------------------------
  let tipoForca = 'gravitacao';
  const PARAMS = {
    gravitacao: { G: 1, M: 1, m: 1 },
    coulomb: { kC: 1, q1: 1, q2: 1, m: 1 },
    cubo: { C: 1.2, m: 1 },
    bohr: { kC: 1, qe: 1, m: 1, hbar: 1 },
  };
  let orb = null; // { l, m, E, r, vr, theta, E0, l0 }
  const chipsForca = container.querySelectorAll('#rtChipsForca .lab-chip');
  const blocoContinuo = container.querySelector('#rtBlocoContinuo');
  const blocoBohr = container.querySelector('#rtBlocoBohr');
  const lr = container.querySelector('#rtL'), oL = container.querySelector('#rtOL');
  const er = container.querySelector('#rtE'), oE = container.querySelector('#rtOE');
  const nr = container.querySelector('#rtN'), oN = container.querySelector('#rtON');
  const oEnergia = container.querySelector('#rtOEnergia'), oErroE = container.querySelector('#rtOErroE'), pillE = container.querySelector('#rtPillE');
  const oLOrb = container.querySelector('#rtOLOrb'), pillOrb = container.querySelector('#rtPillOrb');
  let tSimOrbita = 0;

  const painelOrbita = montarPainelSimulacao(cardOrbitaInv, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'r', rotulo: 'r', unidade: 'u' },
      { chave: 'theta', rotulo: 'θ', unidade: 'rad' },
      { chave: 'E', rotulo: 'E', unidade: 'u' },
    ],
    seriesGrafico: [{ chave: 'r', cor: COR_L }, { chave: 'E', cor: COR_TAU }],
    nomeArquivo: 'rotacoes-orbita',
    // a órbita já roda sozinha assim que o sub-modo é escolhido — "Rodar" só
    // precisa cobrir o caso de retomar depois de Pausar.
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; } },
    aoPausar(p) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; },
    aoParar() { reiniciar(); },
  });

  function vEfMin(tipo, l, m, p) {
    // busca numérica simples do mínimo de V_ef (não existe fórmula fechada
    // única pra todos os tipos; escaneia r numa faixa razoável).
    let melhor = Infinity;
    for (let r = 0.05; r <= 10; r += 0.01) {
      const v = potencialEfetivo(tipo, r, l, m, p).Veff;
      if (v < melhor) melhor = v;
    }
    return melhor;
  }
  chipsForca.forEach((b) => b.addEventListener('click', () => {
    tipoForca = b.dataset.f;
    chipsForca.forEach((c) => c.classList.toggle('is-on', c === b));
    blocoBohr.hidden = tipoForca !== 'bohr';
    blocoContinuo.hidden = tipoForca === 'bohr';
    // cada força tem sua própria faixa de E/l fisicamente possível (ex.: Coulomb
    // repulsiva nunca tem E<0) — reclampar ao trocar de força evita herdar um E
    // inválido da força anterior (bug: 45966% de erro na Coulomb com E=-0,5 herdado).
    ajustarEMinimo();
    reiniciar();
  }));
  lr.addEventListener('input', () => { oL.textContent = fmt(parseFloat(lr.value), 2) + ' u'; ajustarEMinimo(); desenhar(); });
  er.addEventListener('input', () => { oE.textContent = fmt(parseFloat(er.value), 2) + ' u'; desenhar(); });
  nr.addEventListener('input', () => { oN.textContent = nr.value; iniciarOrbita(); atualizarLeituras(); desenhar(); });
  function ajustarEMinimo() {
    const l = parseFloat(lr.value), p = PARAMS[tipoForca];
    const min = vEfMin(tipoForca, l, p.m, p);
    const minArred = Math.ceil(min * 100) / 100;
    er.min = String(minArred);
    // definir er.min já clampa er.value no próprio input (nativo do browser) quando
    // o valor atual fica abaixo do novo mínimo — por isso o rótulo é resincronizado
    // a partir de er.value (pós-clamp), nunca a partir do "min" calculado aqui, senão
    // o rótulo "E" fica preso no valor antigo mesmo com o slider já tendo mudado.
    if (parseFloat(er.value) < minArred) er.value = String(minArred);
    oE.textContent = fmt(parseFloat(er.value), 2) + ' u';
  }

  function iniciarOrbita() {
    if (tipoForca === 'bohr') {
      const n = parseInt(nr.value, 10);
      const p = PARAMS.bohr;
      const r = raioBohr(n, p.m, p.kC, p.qe, p.hbar);
      const l = n * p.hbar;
      const vTheta = l / (p.m * r);
      orb = { tipo: 'bohr', l, m: p.m, r, vr: 0, theta: 0, E0: energiaOrbital('bohr', r, 0, l, p.m, p), params: p, trace: [] };
      return;
    }
    const l = parseFloat(lr.value), E = parseFloat(er.value), p = PARAMS[tipoForca];
    // ponto de partida: raio onde V_ef(r)=E (periapsis), varredura simples.
    let rp = 0.05;
    for (let r = 0.05; r <= 10; r += 0.005) {
      if (potencialEfetivo(tipoForca, r, l, p.m, p).Veff <= E) { rp = r; break; }
    }
    orb = { tipo: tipoForca, l, m: p.m, r: rp, vr: 0, theta: 0, E0: E, params: p, escapou: false, colapsou: false, trace: [] };
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: SUB-MODO C — TORQUE/IMPULSO/CORPO RÍGIDO
  // --------------------------------------------------------
  let tipoCorpo = 'haltere';
  const D_HALTERE = 1.2, R_QUADRADO = 1.0;
  let pontoAplicacao = null; // {x,y} relativo ao CM, em metros de cena
  let arrastandoJ = false;
  let jVetor = { x: 0, y: 0 };
  let impulsoAtivo = null; // { Vcm, omega, M, Icm, t, cmTrace:[] }
  let thetaDipolo = Math.PI / 6;
  let arrastandoDipolo = false;

  const chipsCorpo = container.querySelectorAll('#rtChipsCorpo .lab-chip');
  const blocoImpulso = container.querySelector('#rtBlocoImpulso');
  const blocoDipolo = container.querySelector('#rtBlocoDipolo');
  const campoEr = container.querySelector('#rtCampoE'), oCampoE = container.querySelector('#rtOCampoE');
  const linhaDipolo = container.querySelector('#rtLinhaDipolo');
  const oJ = container.querySelector('#rtOJ'), oMVcm = container.querySelector('#rtOMVcm'), oLcm = container.querySelector('#rtOLcm');
  const oTauU = container.querySelector('#rtOTauU'), pillTorque = container.querySelector('#rtPillTorque');

  const painelTorque = montarPainelSimulacao(cardTorqueInv, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'theta', rotulo: 'θ', unidade: 'rad' },
      { chave: 'omega', rotulo: 'ω', unidade: 'rad/s' },
    ],
    seriesGrafico: [{ chave: 'theta', cor: COR_CORPO }, { chave: 'omega', cor: COR_L }],
    nomeArquivo: 'rotacoes-torque-impulso',
    // dipolo é interação contínua (sem "rodar"): o botão Rodar fica inerte
    // nesse caso — o painel inteiro é escondido ao escolher o dipolo.
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; } if (!impulsoAtivo) aplicarImpulso(); },
    aoPausar(p) { if (!impulsoAtivo) return; pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; },
    aoParar() { reiniciar(); },
  });
  // mesma função do antigo botão "Aplicar impulso" (removido): o painel
  // compartilhado passa a disparar o impulso via "Rodar".
  const bRodarTorque = painelTorque.elemento.querySelector('[data-acao="rodar"]');
  bRodarTorque.disabled = true;

  chipsCorpo.forEach((b) => b.addEventListener('click', () => {
    tipoCorpo = b.dataset.c;
    chipsCorpo.forEach((c) => c.classList.toggle('is-on', c === b));
    blocoImpulso.hidden = tipoCorpo === 'dipolo';
    blocoDipolo.hidden = tipoCorpo !== 'dipolo';
    linhaDipolo.hidden = tipoCorpo !== 'dipolo';
    painelTorque.elemento.hidden = tipoCorpo === 'dipolo';
    reiniciar();
  }));
  campoEr.addEventListener('input', () => { oCampoE.textContent = fmt(parseFloat(campoEr.value), 1) + ' u'; });

  function corpoGeometria() {
    if (tipoCorpo === 'haltere') return { M: 4, Icm: momentoInerciaHaltere(2, D_HALTERE), pontos: [{ x: -D_HALTERE, y: 0 }, { x: D_HALTERE, y: 0 }] };
    const pts = [1, -1].flatMap((sx) => [1, -1].map((sy) => ({ x: sx * R_QUADRADO, y: sy * R_QUADRADO })));
    return { M: 16, Icm: momentoInerciaQuadrado(4, R_QUADRADO * Math.SQRT2), pontos: pts };
  }

  function aplicarImpulso() {
    if (!pontoAplicacao || (jVetor.x === 0 && jVetor.y === 0)) return;
    const geo = corpoGeometria();
    const { Vcm, omega, torque } = impulsoCorpoRigido(geo.M, geo.Icm, jVetor, pontoAplicacao);
    impulsoAtivo = { Vcm, omega, torque, M: geo.M, Icm: geo.Icm, J: { ...jVetor }, t: 0, cmTrace: [{ x: 0, y: 0 }], theta: 0, pos: { x: 0, y: 0 } };
    estado = 'Rodando'; estadoEl.textContent = estado;
    dica.textContent = 'Corpo translada e gira livremente — R reinicia';
    bRodarTorque.disabled = true;
    painelTorque.definirEstado('rodando');
    painelTorque.registrarPonto({ t: 0, theta: 0, omega }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: COORDENADAS DE CENA (mundo métrico ↔ px)
  // --------------------------------------------------------
  function centroPx() { return { x: tela.clientWidth / (sub === 'orbita' ? 2 / 0.68 : 2), y: tela.clientHeight / 2 }; }
  function escalaPx() { return Math.min(tela.clientWidth, tela.clientHeight) / 9; }

  // --------------------------------------------------------
  // CAPÍTULO 10: PONTEIRO — ARRASTO (por sub-modo)
  // --------------------------------------------------------
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  tela.addEventListener('pointerdown', (e) => {
    const p = posPointer(e);
    if (sub === 'momang') {
      const c = centroPx(), esc = escalaPx();
      hastes.forEach((h, i) => {
        const ang = h.angulo + thetaRot;
        const hx = c.x + Math.cos(ang) * h.r * esc, hy = c.y + Math.sin(ang) * h.r * esc;
        if (Math.hypot(p.x - hx, p.y - hy) < 20) arrastandoHaste = i;
      });
      if (arrastandoHaste >= 0) tela.setPointerCapture(e.pointerId);
    } else if (sub === 'torque' && tipoCorpo !== 'dipolo' && !impulsoAtivo) {
      const c = centroPx(), esc = escalaPx(), geo = corpoGeometria();
      let achou = false;
      geo.pontos.concat([{ x: 0, y: 0 }]).forEach((pt) => {
        const px = c.x + pt.x * esc, py = c.y + pt.y * esc;
        if (!achou && Math.hypot(p.x - px, p.y - py) < 20) { pontoAplicacao = pt; jVetor = { x: 0, y: 0 }; achou = true; }
      });
      // tanto clicar-e-arrastar num único gesto a partir do próprio ponto (achou)
      // quanto clicar em outro ponto qualquer do palco já com o ponto escolhido
      // devem iniciar o arrasto — antes só o segundo caso iniciava, deixando o
      // gesto natural (clicar na massa e já puxar) sem efeito nenhum.
      if (achou || pontoAplicacao) { arrastandoJ = true; tela.setPointerCapture(e.pointerId); }
    } else if (sub === 'torque' && tipoCorpo === 'dipolo') {
      arrastandoDipolo = true; tela.setPointerCapture(e.pointerId);
    }
  });
  tela.addEventListener('pointermove', (e) => {
    const p = posPointer(e);
    if (sub === 'momang' && arrastandoHaste >= 0) {
      const c = centroPx(), esc = escalaPx();
      const h = hastes[arrastandoHaste];
      const ang = h.angulo + thetaRot;
      const dx = p.x - c.x, dy = p.y - c.y;
      const projecao = (dx * Math.cos(ang) + dy * Math.sin(ang)) / esc;
      h.r = clamp(projecao, R_MIN, R_MAX);
    } else if (sub === 'torque' && arrastandoJ) {
      const c = centroPx(), esc = escalaPx();
      const origemX = c.x + pontoAplicacao.x * esc, origemY = c.y + pontoAplicacao.y * esc;
      jVetor = { x: (p.x - origemX) / esc * 2, y: (p.y - origemY) / esc * 2 };
      bRodarTorque.disabled = false;
    } else if (sub === 'torque' && arrastandoDipolo) {
      const c = centroPx();
      thetaDipolo = Math.atan2(p.y - c.y, p.x - c.x);
    }
  });
  function soltar() { arrastandoHaste = -1; arrastandoJ = false; arrastandoDipolo = false; }
  tela.addEventListener('pointerup', soltar);
  tela.addEventListener('pointercancel', soltar);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') soltar(); });

  // --------------------------------------------------------
  // CAPÍTULO 11: TECLADO (padrão comum)
  // --------------------------------------------------------
  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
    sincronizarPainelSub();
  }
  function reiniciar() {
    girando = false; L0 = 0; thetaRot = 0; arrastandoHaste = -1; pausado = false; tSimMomang = 0;
    hastes.forEach((h) => { h.r = 1.5; });
    omega0r.disabled = false;
    orb = null; tSimOrbita = 0; if (sub === 'orbita') iniciarOrbita();
    impulsoAtivo = null; pontoAplicacao = null; jVetor = { x: 0, y: 0 }; bRodarTorque.disabled = true;
    thetaDipolo = Math.PI / 6;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = sub === 'momang' ? 'Arraste uma massa ao longo da haste'
      : sub === 'orbita' ? 'Ajuste l, E ou n — a órbita roda sozinha'
      : (tipoCorpo === 'dipolo' ? 'Arraste a ponta de p pra girar θ' : 'Clique num ponto do corpo, depois arraste a ponta de J');
    if (sub === 'orbita') { estado = 'Rodando'; estadoEl.textContent = estado; painelOrbita.registro.limpar(); }
    atualizarLeituras();
    // os 3 paineis existem sempre (um por sub-modo) — resetar todos evita
    // botão "Rodar" preso em "rodando" ao voltar pra um sub-modo já usado.
    painelMomang.definirEstado(sub === 'momang' ? estadoPainelAtual() : 'parado');
    painelOrbita.definirEstado(sub === 'orbita' ? estadoPainelAtual() : 'parado');
    painelTorque.definirEstado(sub === 'torque' ? estadoPainelAtual() : 'parado');
    // o painel compartilhado reabilita "Rodar" ao entrar em estado 'parado' —
    // sobrescreve a trava manual do torque, que só deve liberar com ponto+J.
    bRodarTorque.disabled = true;
  }
  function acaoPrincipal() {
    if (sub === 'momang' && !girando) girar();
    else if (sub === 'torque' && tipoCorpo !== 'dipolo' && !impulsoAtivo) aplicarImpulso();
  }
  function onKeydown(e) {
    const alvo = document.activeElement;
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName) && alvo !== tela) return;
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter') { acaoPrincipal(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 12: LEITURAS E INVARIANTES
  // --------------------------------------------------------
  function atualizarLeituras() {
    oMassas.textContent = hastes.map((h) => fmt(h.m, 1)).join(' · ') + ' kg';
    if (sub === 'momang') {
      const I = momentoInercia(hastes);
      const omega = omegaAtualMomang();
      oI.textContent = fmt(I, 2) + ' kg·m²';
      oL0.textContent = girando ? fmt(L0, 2) + ' kg·m²/s' : '—';
      const LAgora = I * omega;
      oLAgora.textContent = girando ? fmt(LAgora, 2) + ' kg·m²/s' : '—';
      if (girando) {
        const erro = Math.abs(L0 - LAgora);
        oErroL.textContent = erro.toExponential(2);
        const ok = erro < 1e-9;
        pillL.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
        pillL.textContent = ok ? 'Confere' : 'Divergindo';
        oK.textContent = fmt(energiaCineticaRotacional(I, omega), 2) + ' J';
      } else {
        oErroL.textContent = '—'; pillL.className = 'ds-pill is-ok'; pillL.textContent = 'Confere'; oK.textContent = '—';
      }
    } else if (sub === 'orbita') {
      if (orb) {
        const E = energiaOrbital(orb.tipo, orb.r, orb.vr, orb.l, orb.m, orb.params);
        oEnergia.textContent = fmt(E, 3) + ' × ' + fmt(orb.E0, 3) + ' u';
        if (orb.colapsou) {
          // colapso orbital (ex. força 1/r³ sem barreira centrífuga): a energia
          // não é mais um invariante útil aqui — o corpo já caiu pro centro.
          oErroE.textContent = '—';
          pillE.className = 'ds-pill is-error';
          pillE.textContent = 'Colapso orbital';
        } else {
          const erro = Math.abs(E - orb.E0) / Math.max(1e-6, Math.abs(orb.E0));
          oErroE.textContent = (erro * 100).toFixed(2) + '%';
          const ok = erro < 1e-3 || orb.tipo === 'bohr';
          pillE.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
          pillE.textContent = ok ? 'Confere' : 'Divergindo';
        }
        oLOrb.textContent = fmt(orb.l, 3) + ' u';
        pillOrb.className = 'ds-pill ' + (orb.colapsou ? 'is-error' : orb.escapou ? 'is-wait' : 'is-info');
        pillOrb.textContent = orb.colapsou ? 'Colapso orbital (sem barreira centrífuga)'
          : orb.tipo === 'bohr' ? 'Órbita quantizada'
          : (orb.escapou ? 'Escapou (saiu do palco)' : 'Em órbita');
      }
    } else {
      if (impulsoAtivo) {
        oJ.textContent = `(${fmt(impulsoAtivo.J.x, 2)}, ${fmt(impulsoAtivo.J.y, 2)}) kg·m/s`;
        oMVcm.textContent = `(${fmt(impulsoAtivo.M * impulsoAtivo.Vcm.x, 2)}, ${fmt(impulsoAtivo.M * impulsoAtivo.Vcm.y, 2)}) kg·m/s`;
        oLcm.textContent = fmt(impulsoAtivo.Icm * impulsoAtivo.omega, 3) + ' = ' + fmt(impulsoAtivo.torque, 3) + ' kg·m²/s';
        const erroP = Math.hypot(impulsoAtivo.J.x - impulsoAtivo.M * impulsoAtivo.Vcm.x, impulsoAtivo.J.y - impulsoAtivo.M * impulsoAtivo.Vcm.y);
        const ok = erroP < 1e-9;
        pillTorque.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
        pillTorque.textContent = Math.abs(impulsoAtivo.omega) < 1e-9 ? 'Sem rotação, só translação' : (ok ? 'Confere' : 'Divergindo');
      } else if (tipoCorpo === 'dipolo') {
        const p = 1, E = parseFloat(campoEr.value);
        const tau = torqueDipolo(p, E, thetaDipolo), U = energiaDipolo(p, E, thetaDipolo);
        oTauU.textContent = `τ=${fmt(tau, 2)} N·m, U=${fmt(U, 2)} J`;
        const estavel = Math.cos(thetaDipolo) > 0.98;
        const instavel = Math.cos(thetaDipolo) < -0.98;
        pillTorque.className = 'ds-pill ' + (estavel ? 'is-ok' : instavel ? 'is-error' : 'is-info');
        pillTorque.textContent = estavel ? 'Equilíbrio estável' : instavel ? 'Equilíbrio instável' : 'Girando';
      } else {
        oJ.textContent = '—'; oMVcm.textContent = '—'; oLcm.textContent = '—';
        pillTorque.className = 'ds-pill is-info'; pillTorque.textContent = pontoAplicacao ? 'Arraste a ponta de J' : 'Escolha o ponto';
      }
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 13: DESENHO DO PALCO
  // --------------------------------------------------------
  let faseOmegaMomang = 0, faseOmegaTorque = 0, faseOmegaDipolo = 0, faseArrasto = 0;

  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharMomang() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const c = { x: w / 2, y: h / 2 }, esc = escalaPx();
    const omega = omegaAtualMomang();
    hastes.forEach((hs, i) => {
      const ang = hs.angulo + thetaRot;
      const x1 = c.x + Math.cos(ang) * R_MAX * esc, y1 = c.y + Math.sin(ang) * R_MAX * esc;
      ctx.strokeStyle = 'rgba(150,190,240,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(x1, y1); ctx.stroke();
      const hx = c.x + Math.cos(ang) * hs.r * esc, hy = c.y + Math.sin(ang) * hs.r * esc;
      // raio em área (∝√m), não em volume — diferença de massa fica visível sem
      // exagerar (10-34px cobre massas de ~0,25 a ~20 kg na faixa usada aqui).
      const raioBola = clamp(10 + Math.sqrt(hs.m) * 8, 10, 34);
      if (arrastandoHaste !== i) anelArrasto(ctx, hx, hy, raioBola, '#eef3f6', faseArrasto);
      corpoVolume(ctx, hx, hy, raioBola, '#eaf4ff', COR_CORPO);
    });
    ctx.fillStyle = '#9fb4c4'; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
    indicadorOmega(ctx, c.x, c.y, 34, omega, COR_L, faseOmegaMomang);
  }

  function desenharOrbita() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const larguraTraj = w * 0.68;
    const c = { x: larguraTraj / 2, y: h / 2 }, esc = Math.min(larguraTraj, h) / 9;
    // rastro orbital persistente (buffer circular, opacidade decrescente com a idade).
    if (orb && orb.trace && orb.trace.length > 1) {
      const n = orb.trace.length;
      for (let i = 1; i < n; i++) {
        const p0 = orb.trace[i - 1], p1 = orb.trace[i];
        const x0 = c.x + p0.x * esc, y0 = c.y + p0.y * esc;
        const x1 = c.x + p1.x * esc, y1 = c.y + p1.y * esc;
        ctx.globalAlpha = (i / n) * 0.65;
        ctx.strokeStyle = COR_L; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // corpo central, com sombra/volume (mesmo gradiente do sub-modo A).
    corpoVolume(ctx, c.x, c.y, 9, '#fff3d6', '#ffd166');
    if (orb) {
      const rpx = clamp(orb.r * esc, 2, Math.min(larguraTraj, h) / 2 - 4);
      const x = c.x + Math.cos(orb.theta) * rpx, y = c.y + Math.sin(orb.theta) * rpx;
      // traço do raio vetor (geometria, não "vetor físico" — mantém cor neutra)
      ctx.strokeStyle = 'rgba(150,190,240,0.5)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(x, y); ctx.stroke();
      corpoVolume(ctx, x, y, 7, '#d4fff6', COR_L);
      ctx.strokeStyle = 'rgba(48,217,197,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(c.x - larguraTraj / 2 + 4, c.y); ctx.lineTo(c.x + larguraTraj / 2 - 4, c.y); ctx.stroke();
    }
    // gráfico V_ef(r) na faixa direita (30%)
    const gx0 = larguraTraj + 10, gx1 = w - 10, gy0 = 20, gy1 = h - 20;
    ctx.strokeStyle = 'rgba(150,190,240,0.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
    if (orb) {
      // Bohr tem r_n que cresce com n² — a faixa do gráfico acompanha o raio da órbita.
      const rMaxG = orb.tipo === 'bohr' ? Math.max(6, orb.r * 1.3) : 6;
      const pts = [];
      for (let r = 0.05; r <= rMaxG; r += rMaxG / 200) pts.push({ r, v: potencialEfetivo(orb.tipo, r, orb.l, orb.m, orb.params).Veff });
      const vals = pts.map((p) => p.v).filter((v) => isFinite(v));
      const vMin = Math.min(...vals, orb.E0), vMax = Math.max(...vals.filter((v) => v < 50), orb.E0, 0.1);
      const rParaX = (r) => gx0 + (r / rMaxG) * (gx1 - gx0);
      const vParaY = (v) => clamp(gy1 - ((v - vMin) / (vMax - vMin)) * (gy1 - gy0), gy0, gy1);
      // área preenchida sob a curva (gradiente do traço até a base do gráfico)
      const gradArea = ctx.createLinearGradient(0, gy0, 0, gy1);
      gradArea.addColorStop(0, 'rgba(170,184,255,0.32)'); gradArea.addColorStop(1, 'rgba(170,184,255,0.02)');
      ctx.fillStyle = gradArea;
      ctx.beginPath();
      pts.forEach((p, i) => { const px = rParaX(p.r), py = vParaY(p.v); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.lineTo(rParaX(pts[pts.length - 1].r), gy1); ctx.lineTo(rParaX(pts[0].r), gy1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#aab8ff'; ctx.lineWidth = 1.6; ctx.beginPath();
      pts.forEach((p, i) => { const px = rParaX(p.r), py = vParaY(p.v); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.stroke();
      // ticks numéricos nos eixos (3 em r, 3 em V)
      ctx.fillStyle = '#9fb4c4'; ctx.font = '600 9px -apple-system, system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(150,190,240,0.5)'; ctx.lineWidth = 1;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      [0.25, 0.5, 0.75].forEach((f) => {
        const r = rMaxG * f, px = rParaX(r);
        ctx.beginPath(); ctx.moveTo(px, gy1); ctx.lineTo(px, gy1 + 4); ctx.stroke();
        ctx.fillText(fmt(r, 1), px, gy1 + 5);
      });
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      [0, 0.5, 1].forEach((f) => {
        const v = vMin + (vMax - vMin) * f, py = vParaY(v);
        ctx.beginPath(); ctx.moveTo(gx0 - 4, py); ctx.lineTo(gx0, py); ctx.stroke();
        ctx.fillText(fmt(v, 1), gx0 - 6, py);
      });
      // E marcada
      const yE = vParaY(orb.E0);
      ctx.strokeStyle = COR_TAU; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(gx0, yE); ctx.lineTo(gx1, yE); ctx.stroke(); ctx.setLineDash([]);
      rotuloVetor(ctx, 'E', gx0 + 10, yE, gx0 + 30, yE, -8);
      if (orb.tipo === 'bohr') {
        // órbita circular: marca r_n exatamente no mínimo de V_ef, sem região proibida.
        const xN = rParaX(orb.r);
        ctx.fillStyle = COR_L; ctx.beginPath(); ctx.arc(xN, yE, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fb4c4'; ctx.font = '600 9px -apple-system, system-ui, sans-serif';
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('r_n (mín. de V_ef)', Math.min(gx1 - 70, xN + 6), gy0 + 10);
      } else {
        // região proibida r<r_p sombreada
        const rp0 = rParaX(0.05), rp1 = rParaX(orb.r);
        if (orb.r > 0.06) {
          ctx.fillStyle = 'rgba(255,55,95,0.18)';
          ctx.fillRect(rp0, gy0, Math.max(0, rp1 - rp0), gy1 - gy0);
          ctx.fillStyle = '#ff8fa6'; ctx.font = '600 9px -apple-system, system-ui, sans-serif';
          ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
          ctx.fillText('proibido', rp0 + 4, gy0 + 10);
        }
      }
    }
  }

  function desenharTorque() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const esc = escalaPx();
    const c = impulsoAtivo ? { x: w / 2 + impulsoAtivo.pos.x * esc, y: h / 2 + impulsoAtivo.pos.y * esc } : { x: w / 2, y: h / 2 };
    if (tipoCorpo === 'dipolo') {
      ctx.strokeStyle = 'rgba(150,190,240,0.5)'; ctx.lineWidth = 1.4;
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * 22, h / 2 - 70); ctx.lineTo(w / 2 + i * 22, h / 2 + 70); ctx.stroke(); }
      const lenP = 55;
      const px = c.x + Math.cos(thetaDipolo) * lenP, py = c.y + Math.sin(thetaDipolo) * lenP;
      if (!arrastandoDipolo) anelArrasto(ctx, px, py, 6, '#eef3f6', faseArrasto);
      seta(ctx, c.x, c.y, px, py, COR_CORPO, 2, false);
      rotuloVetor(ctx, 'p', c.x, c.y, px, py, 10);
      ctx.fillStyle = '#9fb4c4'; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();
      // torque reaproveita indicadorOmega (mesmo vetor axial ⟳, cor do torque) em
      // vez de só número — a velocidade do arco cresce/inverte com τ=pE·senθ.
      const E = parseFloat(campoEr.value), torqueAtual = torqueDipolo(1, E, thetaDipolo);
      indicadorOmega(ctx, c.x, c.y, 26, torqueAtual, COR_TAU, faseOmegaDipolo);
      return;
    }
    const theta = impulsoAtivo ? impulsoAtivo.theta : 0;
    const geo = corpoGeometria();
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(theta);
    ctx.strokeStyle = COR_CORPO; ctx.lineWidth = 3;
    if (tipoCorpo === 'haltere') {
      ctx.beginPath(); ctx.moveTo(-D_HALTERE * esc, 0); ctx.lineTo(D_HALTERE * esc, 0); ctx.stroke();
    } else {
      ctx.strokeRect(-R_QUADRADO * esc, -R_QUADRADO * esc, 2 * R_QUADRADO * esc, 2 * R_QUADRADO * esc);
    }
    geo.pontos.forEach((pt) => {
      if (!pontoAplicacao && !impulsoAtivo) anelArrasto(ctx, pt.x * esc, pt.y * esc, 9, '#eef3f6', faseArrasto);
      corpoVolume(ctx, pt.x * esc, pt.y * esc, 9, '#c7c4ff', COR_CORPO);
    });
    ctx.restore();
    if (!pontoAplicacao && !impulsoAtivo) anelArrasto(ctx, c.x, c.y, 4, '#eef3f6', faseArrasto);
    ctx.fillStyle = '#9fb4c4'; ctx.beginPath(); ctx.arc(c.x, c.y, 4, 0, Math.PI * 2); ctx.fill();

    if (impulsoAtivo) {
      indicadorOmega(ctx, c.x, c.y, 28, impulsoAtivo.omega, COR_L, faseOmegaTorque);
      // traço do CM pontilhado, visível por 2s após o impulso (detalhe 4 da espec)
      if (impulsoAtivo.t < 2) {
        ctx.strokeStyle = 'rgba(159,180,196,0.6)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
        ctx.beginPath();
        impulsoAtivo.cmTrace.forEach((pt, i) => {
          const px = w / 2 + pt.x * esc, py = h / 2 + pt.y * esc;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.stroke(); ctx.setLineDash([]);
      }
      // τ no ponto de aplicação registrado (rótulo só, geometria estática pós-fato)
      if (pontoAplicacao) {
        ctx.fillStyle = COR_TAU; ctx.font = '600 11px -apple-system, system-ui, sans-serif';
        ctx.fillText('τ = ' + fmt(impulsoAtivo.torque, 2) + ' kg·m²/s', 10, 18);
      }
    } else if (pontoAplicacao) {
      const esc2 = esc;
      const origemX = c.x + pontoAplicacao.x * esc2, origemY = c.y + pontoAplicacao.y * esc2;
      if (jVetor.x === 0 && jVetor.y === 0) anelArrasto(ctx, origemX, origemY, 6, COR_TAU, faseArrasto);
      ctx.fillStyle = COR_TAU; ctx.beginPath(); ctx.arc(origemX, origemY, 6, 0, Math.PI * 2); ctx.fill();
      if (jVetor.x !== 0 || jVetor.y !== 0) {
        const destX = origemX + jVetor.x * esc2 / 2, destY = origemY + jVetor.y * esc2 / 2;
        seta(ctx, origemX, origemY, destX, destY, COR_P, 1.8, false);
        rotuloVetor(ctx, 'J', origemX, origemY, destX, destY, 10);
      }
    }
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (sub === 'momang') desenharMomang();
    else if (sub === 'orbita') desenharOrbita();
    else desenharTorque();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (!pausado) faseArrasto += dt; // relógio do anel de affordance, roda sempre
    if (!pausado && sub === 'torque' && tipoCorpo === 'dipolo') {
      // indicador de torque (reaproveita indicadorOmega) também avança sempre —
      // o dipolo não tem ciclo "Rodando"/"Configurando", é interação contínua.
      const E = parseFloat(campoEr.value);
      faseOmegaDipolo += torqueDipolo(1, E, thetaDipolo) * dt;
    }

    if (estado === 'Rodando' && !pausado) {
      if (sub === 'momang' && girando) {
        const omega = omegaAtualMomang();
        thetaRot += omega * dt;
        faseOmegaMomang += omega * dt;
        tSimMomang += dt;
        const I = momentoInercia(hastes);
        painelMomang.registrarPonto({ t: tSimMomang, I, omega, L: I * omega });
      } else if (sub === 'orbita' && orb && orb.tipo !== 'bohr' && !orb.colapsou) {
        const subPassos = 24; // periápside íngreme exige substep curto (Verlet)
        for (let i = 0; i < subPassos; i++) {
          const r0 = orb.r;
          const novo = passoOrbital(orb, orb.tipo, orb.l, orb.m, orb.params, dt / subPassos, 0.05);
          orb.r = novo.r; orb.vr = novo.vr; orb.theta = novo.theta;
          if (orb.r >= 5.9) orb.escapou = true;
          if (r0 <= 0.051 && orb.vr < 0) {
            // r no piso numérico (0,05): distingue periápside legítima (barreira
            // centrífuga empurra pra fora, dVeffdr<0 ali) de colapso orbital real
            // (sem barreira, ex. 1/r³ com l²≤C — "cai pro centro" pra sempre).
            const { dVeffdr } = potencialEfetivo(orb.tipo, r0, orb.l, orb.m, orb.params);
            if (dVeffdr < 0) { orb.vr = Math.abs(orb.vr); } // barreira centrífuga: ricocheteia (periápside)
            else { orb.colapsou = true; orb.vr = 0; break; } // sem barreira: colapso, congela no centro
          }
        }
        // rastro orbital persistente: buffer circular, 1 ponto por frame (não por
        // substep) pra densidade ficar estável independente do dt.
        orb.trace.push({ x: orb.r * Math.cos(orb.theta), y: orb.r * Math.sin(orb.theta) });
        if (orb.trace.length > 220) orb.trace.shift();
        tSimOrbita += dt;
        painelOrbita.registrarPonto({ t: tSimOrbita, r: orb.r, theta: orb.theta, E: energiaOrbital(orb.tipo, orb.r, orb.vr, orb.l, orb.m, orb.params) });
      } else if (sub === 'torque' && impulsoAtivo) {
        impulsoAtivo.t += dt;
        impulsoAtivo.theta += impulsoAtivo.omega * dt;
        impulsoAtivo.pos.x += impulsoAtivo.Vcm.x * dt;
        impulsoAtivo.pos.y += impulsoAtivo.Vcm.y * dt;
        faseOmegaTorque += impulsoAtivo.omega * dt;
        if (impulsoAtivo.t < 2) impulsoAtivo.cmTrace.push({ x: impulsoAtivo.pos.x, y: impulsoAtivo.pos.y });
        painelTorque.registrarPonto({ t: impulsoAtivo.t, theta: impulsoAtivo.theta, omega: impulsoAtivo.omega });
      }
    }

    atualizarLeituras();
    desenhar();
  }

  const ro = new ResizeObserver(() => { ajustarLayoutRt(); desenhar(); });
  ro.observe(container);
  ajustarLayoutRt();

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
