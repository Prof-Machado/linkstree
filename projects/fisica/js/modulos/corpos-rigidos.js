// ============================================================
// FÍSICA — Mecânica · Corpos Rígidos (cap. 12)
// Duas situações (abas): A) Corrida de Rolamento (Rampa/Boliche)
// B) Ioiô (Vertical/Puxado). Física pura isolada em funções
// testáveis (tests/corpos-rigidos.test.mjs); fórmula fechada é a
// fonte da verdade (a=g·senθ/(1+I/MR²) etc.); Euler semi-implícito
// só anima quadro a quadro. O resto do arquivo monta o DOM/loop via
// montar(container, utilidades).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², mesmo valor-padrão didático usado no resto do laboratório

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — 4 FORMAS FIXAS (I/MR², fonte Nussenzveig/Halliday)
// --------------------------------------------------------
export const FORMAS = [
  { id: 'cilindro', nome: 'Cilindro', coef: 0.5 },       // ½MR²
  { id: 'esfera-macica', nome: 'Esfera maciça', coef: 2 / 5 }, // ⅖MR²
  { id: 'esfera-oca', nome: 'Esfera oca', coef: 2 / 3 },  // ⅔MR² (casca esférica)
  { id: 'anel', nome: 'Anel', coef: 1 },                  // MR²
];

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — CORRIDA DE ROLAMENTO (RAMPA)
// --------------------------------------------------------
// a = g·senθ/(1+I/MR²) — independe de M e R (prova visual do capítulo).
export function aceleracaoRampa(g, thetaRad, coef) { return g * Math.sin(thetaRad) / (1 + coef); }

// E = ½mv²(1+I/mR²) + mgh(s) — deve ser constante e igual a mgh0.
export function energiaCorrida(m, g, h0, s, thetaRad, v, coef) {
  const pe = m * g * (h0 - s * Math.sin(thetaRad));
  const ke = 0.5 * m * v * v * (1 + coef);
  return pe + ke;
}

// Euler semi-implícito (v antes de s) — a é constante, anima a fórmula fechada.
export function passoRampa(state, a, dt) {
  const v = state.v + a * dt;
  const s = state.s + v * dt;
  return { s, v };
}

// --------------------------------------------------------
// CAPÍTULO 03: FÍSICA — CORRIDA DE ROLAMENTO (BOLICHE, deslizar→rolar)
// --------------------------------------------------------
// Problema 12.17 generalizado para qualquer I/MR²=coef: atrito cinético
// μc·mg desacelera v e acelera ω até v=ωR; depois disso rola sem deslizar
// (sem atrito). t,v,d em forma fechada (fonte da verdade); passoBoliche
// só anima.
export function transicaoBoliche(v0, g, muc, coef) {
  const t = (v0 * coef) / (muc * g * (1 + coef));
  const v = v0 / (1 + coef);
  const d = (v0 * v0 - v * v) / (2 * muc * g);
  return { t, v, d };
}

export function passoBoliche(state, g, muc, coef, R, dt) {
  if (state.rolando) {
    return { s: state.s + state.v * dt, v: state.v, omega: state.v / R, rolando: true };
  }
  const a = -muc * g;                 // atrito cinético freia a translação
  const alpha = (muc * g) / (coef * R); // e acelera a rotação (torque = f·R, I=coef·M·R²)
  const v = state.v + a * dt;
  const omega = state.omega + alpha * dt;
  const s = state.s + state.v * dt;
  const rolando = v <= omega * R + 1e-9; // ponto de contato atinge v-ωR=0
  return { s, v: rolando ? omega * R : v, omega, rolando };
}

// --------------------------------------------------------
// CAPÍTULO 04: FÍSICA — IOIÔ VERTICAL (θ=90° da mesma fórmula da rampa)
// --------------------------------------------------------
// a = g/(1+Icm/mr²); T = mg·(Icm/mr²)/(1+Icm/mr²) — disco: a=⅔g,T=⅓mg.
export function aceleracaoIoioVertical(g, coef) { return g / (1 + coef); }
export function tensaoIoioVertical(m, g, coef) { return (m * g * coef) / (1 + coef); }
export function passoIoioVertical(state, a, dt) {
  const v = state.v + a * dt;
  const s = state.s + v * dt;
  return { s, v };
}
// Invariante: a fita não trabalha (ponto de contato v=0) ⇒ ½mv²(1+coef)=mgs.
export function energiaIoioVertical(m, g, s, v, coef) { return 0.5 * m * v * v * (1 + coef) - m * g * s; }

// --------------------------------------------------------
// CAPÍTULO 05: FÍSICA — IOIÔ PUXADO NA MESA (problema 11.16)
// --------------------------------------------------------
// cosφ0 = r/R — ângulo crítico onde o sinal de α muda exatamente, nunca
// por erro numérico (fórmula fechada, não limiar numérico).
export function anguloCriticoPuxado(r, R) { return Math.acos(r / R); }
export function alfaPuxado(F, r, R, phiRad, coef, M) {
  const Icm = coef * M * R * R;
  return (F * (r - R * Math.cos(phiRad))) / (Icm + M * R * R);
}
// Rótulo pedagógico (pill): φ<φ0 ⇒ r-Rcosφ<0 ⇒ rola na direção da força,
// desenrolando mais fita; φ>φ0 ⇒ sinal oposto, enrolando.
export function estadoPuxado(phiRad, phi0Rad) {
  const EPS = 1e-6;
  if (Math.abs(phiRad - phi0Rad) < EPS) return 'equilibrio';
  return phiRad < phi0Rad ? 'recua e desenrola' : 'avança e enrola';
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

const COR_V = '#5aa8f5';
const COR_A = '#ff9f0a';
const COR_F = '#5e5ce6';
const COR_RES = '#ff453a';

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

function rotuloVetor(ctx, texto, x, y, cor) {
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(texto, x, y);
  ctx.fillStyle = cor || '#eef3f6';
  ctx.fillText(texto, x, y);
}

const CORES_FORMA = ['#5aa8f5', '#6fe0c4', '#f0c060', '#ff8a8a'];

// Desenha um corpo circular com padrão interno conforme coef=I/MR² (0,4 maciço
// → 1 anel): quanto maior coef, mais "vazado" o centro (massa afastada do
// eixo), em vez de 4 círculos idênticos só com cor — a física fica visível no
// desenho, não só no resultado (coef precisa estar no quadro local, já
// transladado/rotacionado pelo chamador; origem em 0,0).
function desenharCorpoForma(ctx, raioPx, cor, coef) {
  const vazio = clamp((coef - 0.4) / 0.6, 0, 1); // 0 (maciço) .. 1 (anel)
  const grad = ctx.createRadialGradient(0, 0, raioPx * 0.1, 0, 0, raioPx);
  if (vazio > 0.02) {
    const borda = clamp(0.15 + 0.55 * vazio, 0.2, 0.72);
    grad.addColorStop(0, 'rgba(10,17,28,0.9)');
    grad.addColorStop(Math.max(0.05, borda - 0.04), 'rgba(10,17,28,0.9)');
    grad.addColorStop(Math.min(0.99, borda + 0.1), cor);
  } else {
    grad.addColorStop(0, '#ffffff55');
    grad.addColorStop(0.6, cor);
  }
  grad.addColorStop(1, cor);
  ctx.beginPath(); ctx.arc(0, 0, raioPx, 0, Math.PI * 2);
  ctx.fillStyle = grad; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(10,17,28,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  // 3 marcadores na borda (em vez de 1 traço radial único) — a rotação w fica
  // perceptível mesmo quando os 4 corpos giram em velocidades próximas.
  for (let k = 0; k < 3; k++) {
    const ang = k * (2 * Math.PI / 3);
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * raioPx * 0.82, Math.sin(ang) * raioPx * 0.82, Math.max(2, raioPx * 0.13), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,17,28,0.82)'; ctx.fill();
  }
}

// --------------------------------------------------------
// CAPÍTULO 06: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Situação">
      <div class="ds-segmented" role="tablist" aria-label="Situação">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sit="corrida">Corrida de Rolamento</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sit="ioio">Ioiô</button>
      </div>
    </div>
    <main class="lab-stage" id="crPalco">
      <canvas id="crTela" tabindex="0" role="img" aria-label="Cena de corpos rígidos: rampa, boliche ou ioiô."></canvas>
      <p class="lab-hint" id="crDica" aria-live="polite">Ajuste o ângulo e solte os quatro corpos</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="crCardCorrida">
        <div class="ds-segmented" role="tablist" aria-label="Sub-aba corrida">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="rampa">Rampa</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="boliche">Boliche</button>
        </div>
        <div class="lab-row"><span class="lab-key">θ</span><output id="crOTheta">30°</output></div>
        <input class="ds-range" id="crTheta" type="range" min="10" max="45" step="1" value="30">
        <div class="lab-row"><span class="lab-key">R</span><output id="crOR">0,10 m</output></div>
        <input class="ds-range" id="crR" type="range" min="0.03" max="0.15" step="0.01" value="0.10">
        <div class="lab-row" id="crLinhaV0" hidden><span class="lab-key">v₀</span><output id="crOV0">3,0 m/s</output></div>
        <input class="ds-range" id="crV0" type="range" min="1" max="8" step="0.5" value="3" hidden>
        <div class="lab-row" id="crLinhaMuc" hidden><span class="lab-key">μc</span><output id="crOMuc">0,20</output></div>
        <input class="ds-range" id="crMuc" type="range" min="0.05" max="0.5" step="0.01" value="0.2" hidden>
      </section>

      <section class="lab-card" id="crCardIoio" hidden>
        <div class="ds-segmented" role="tablist" aria-label="Sub-aba ioiô">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="vertical">Vertical</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="puxado">Puxado</button>
        </div>
        <div class="lab-row"><span class="lab-key">forma</span></div>
        <div class="ds-segmented" role="tablist" aria-label="Forma do ioiô">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-forma-ioio="0.5">Disco</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-forma-ioio="1">Anel</button>
        </div>
        <div class="lab-row"><span class="lab-key">r (eixo)</span><output id="crOEixo">0,02 m</output></div>
        <input class="ds-range" id="crEixo" type="range" min="0.01" max="0.08" step="0.005" value="0.02">
        <div class="lab-row" id="crLinhaRaioMesa" hidden><span class="lab-key">R</span><output id="crORaioMesa">0,10 m</output></div>
        <input class="ds-range" id="crRaioMesa" type="range" min="0.05" max="0.2" step="0.01" value="0.10" hidden>
        <div class="lab-row" id="crLinhaPhi" hidden><span class="lab-key">φ</span><output id="crOPhi">60°</output></div>
        <input class="ds-range" id="crPhi" type="range" min="0" max="90" step="1" value="60" hidden>
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row"><span class="lab-key" id="crChaveInv">E (num)</span><output id="crInvNum">—</output></div>
        <div class="lab-row"><span class="lab-key" id="crChaveInvAn">E (esperado)</span><output id="crInvAn">—</output></div>
        <div class="lab-row">
          <span class="lab-key">erro</span>
          <span class="fis-par"><output id="crErro">—</output><span class="ds-pill is-ok" id="crPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="crEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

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

  const tela = container.querySelector('#crTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#crPalco');
  const dica = container.querySelector('#crDica');
  const estadoEl = container.querySelector('#crEstado');

  const abasSit = container.querySelectorAll('[data-sit]');
  const cardCorrida = container.querySelector('#crCardCorrida');
  const cardIoio = container.querySelector('#crCardIoio');
  const abasSubCorrida = cardCorrida.querySelectorAll('[data-sub]');
  const abasSubIoio = cardIoio.querySelectorAll('[data-sub]');
  const botoesFormaIoio = cardIoio.querySelectorAll('[data-forma-ioio]');

  const thetaR = container.querySelector('#crTheta'), oTheta = container.querySelector('#crOTheta');
  const rR = container.querySelector('#crR'), oR = container.querySelector('#crOR');
  const linhaV0 = container.querySelector('#crLinhaV0'), v0R = container.querySelector('#crV0'), oV0 = container.querySelector('#crOV0');
  const linhaMuc = container.querySelector('#crLinhaMuc'), mucR = container.querySelector('#crMuc'), oMuc = container.querySelector('#crOMuc');

  const eixoR = container.querySelector('#crEixo'), oEixo = container.querySelector('#crOEixo');
  const linhaRaioMesa = container.querySelector('#crLinhaRaioMesa'), raioMesaR = container.querySelector('#crRaioMesa'), oRaioMesa = container.querySelector('#crORaioMesa');
  const linhaPhi = container.querySelector('#crLinhaPhi'), phiR = container.querySelector('#crPhi'), oPhi = container.querySelector('#crOPhi');

  const chaveInv = container.querySelector('#crChaveInv');
  const chaveInvAn = container.querySelector('#crChaveInvAn');
  const invNum = container.querySelector('#crInvNum');
  const invAn = container.querySelector('#crInvAn');
  const oErro = container.querySelector('#crErro');
  const pill = container.querySelector('#crPill');

  let situacao = 'corrida';   // 'corrida' | 'ioio'
  let subCorrida = 'rampa';   // 'rampa' | 'boliche'
  let subIoio = 'vertical';   // 'vertical' | 'puxado'
  let formaIoio = 0.5;        // coef do ioiô (disco/anel)
  let estado = 'Configurando';
  let pausado = false;

  const M_PADRAO = 1; // kg, massa "aparente" comum aos 4 corpos (invariante não depende dela)
  const L_VISIVEL = 3; // m, trecho de rampa/piso até "chegar" — a prova é a ordem, não a distância
  const F_PUXADO = 6; // N, força de puxão fixa do ioiô-na-mesa (não há slider de F na UI)
  const S_LIMITE_PUXADO = 0.5; // m, percurso visível antes de "terminar" o puxado

  // corpos da corrida: um estado {s,v,omega,rolando,terminado} por forma
  let corpos = null;
  let tempoCorrida = 0;

  // ioiô: um único estado {s,v} (vertical) ou {phi} (puxado, controlado por slider/arrasto)
  let ioioVert = null;
  let arrastandoPhi = false;

  // --------------------------------------------------------
  // CAPÍTULO 07: TROCA DE ABAS
  // --------------------------------------------------------
  function selecionarSituacao(novo) {
    situacao = novo;
    abasSit.forEach((b) => { const ativo = b.dataset.sit === situacao; b.classList.toggle('is-active', ativo); b.setAttribute('aria-selected', String(ativo)); });
    cardCorrida.hidden = situacao !== 'corrida';
    cardIoio.hidden = situacao !== 'ioio';
    reiniciar();
  }
  abasSit.forEach((b) => b.addEventListener('click', () => selecionarSituacao(b.dataset.sit)));

  function selecionarSubCorrida(novo) {
    subCorrida = novo;
    abasSubCorrida.forEach((b) => { const ativo = b.dataset.sub === subCorrida; b.classList.toggle('is-active', ativo); b.setAttribute('aria-selected', String(ativo)); });
    linhaV0.hidden = v0R.hidden = subCorrida !== 'boliche';
    linhaMuc.hidden = mucR.hidden = subCorrida !== 'boliche';
    reiniciar();
  }
  abasSubCorrida.forEach((b) => b.addEventListener('click', () => selecionarSubCorrida(b.dataset.sub)));

  function selecionarSubIoio(novo) {
    subIoio = novo;
    abasSubIoio.forEach((b) => { const ativo = b.dataset.sub === subIoio; b.classList.toggle('is-active', ativo); b.setAttribute('aria-selected', String(ativo)); });
    linhaRaioMesa.hidden = raioMesaR.hidden = subIoio !== 'puxado';
    linhaPhi.hidden = phiR.hidden = subIoio !== 'puxado';
    travarEixoMesa();
    reiniciar();
  }
  abasSubIoio.forEach((b) => b.addEventListener('click', () => selecionarSubIoio(b.dataset.sub)));

  botoesFormaIoio.forEach((b) => b.addEventListener('click', () => {
    formaIoio = parseFloat(b.dataset.formaIoio);
    botoesFormaIoio.forEach((x) => { const ativo = x === b; x.classList.toggle('is-active', ativo); x.setAttribute('aria-selected', String(ativo)); });
    reiniciar();
  }));

  // --------------------------------------------------------
  // CAPÍTULO 08: CONTROLES
  // --------------------------------------------------------
  function thetaAtual() { return parseFloat(thetaR.value) * Math.PI / 180; }
  function raioAtual() { return parseFloat(rR.value); }
  function v0Atual() { return parseFloat(v0R.value); }
  function mucAtual() { return parseFloat(mucR.value); }
  function eixoAtual() { return parseFloat(eixoR.value); }
  function raioMesaAtual() { return parseFloat(raioMesaR.value); }
  function phiAtual() { return parseFloat(phiR.value) * Math.PI / 180; }

  thetaR.addEventListener('input', () => { oTheta.textContent = thetaR.value + '°'; if (!corpos) desenhar(); });
  rR.addEventListener('input', () => { oR.textContent = fmt(raioAtual(), 2) + ' m'; if (!corpos) desenhar(); });
  v0R.addEventListener('input', () => { oV0.textContent = fmt(v0Atual(), 1) + ' m/s'; if (!corpos) desenhar(); });
  mucR.addEventListener('input', () => { oMuc.textContent = fmt(mucAtual(), 2); if (!corpos) desenhar(); });
  eixoR.addEventListener('input', () => { oEixo.textContent = fmt(eixoAtual(), 3) + ' m'; if (!ioioVert) desenhar(); atualizarLeituras(); });
  raioMesaR.addEventListener('input', () => { oRaioMesa.textContent = fmt(raioMesaAtual(), 2) + ' m'; travarEixoMesa(); desenhar(); atualizarLeituras(); });
  phiR.addEventListener('input', () => { oPhi.textContent = phiR.value + '°'; desenhar(); atualizarLeituras(); });

  // r (eixo) nunca pode exceder R (mesa) — travado para que φ0=acos(r/R) sempre exista
  function travarEixoMesa() {
    if (subIoio !== 'puxado') return;
    const R = raioMesaAtual();
    eixoR.max = String(R - 0.01);
    if (eixoAtual() > R - 0.01) { eixoR.value = String(R - 0.01); oEixo.textContent = fmt(R - 0.01, 3) + ' m'; }
  }

  function soltarCorrida() {
    corpos = FORMAS.map((f) => ({ forma: f, s: 0, v: 0, omega: 0, rolando: subCorrida !== 'boliche', terminado: false }));
    tempoCorrida = 0;
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = subCorrida === 'rampa' ? 'Descendo — Espaço pausa, R reinicia' : 'Deslizando até rolar — Espaço pausa, R reinicia';
    painelCorrida.definirEstado('rodando');
    painelCorrida.registrarPonto({ t: 0, s: 0, v: 0, ec: 0 }, true);
  }

  function soltarIoio() {
    if (subIoio === 'vertical') {
      ioioVert = { s: 0, v: 0, t: 0, terminado: false };
      dica.textContent = 'Descendo — Espaço pausa, R reinicia';
    } else {
      // φ fica fixo no valor do slider/arrasto no instante do Soltar (puxão a
      // ângulo constante); antes disso nada rodava: alfaPuxado() existia mas
      // nunca era chamada no loop de simulação.
      ioioVert = { ativo: true, phiFixo: phiAtual(), omega: 0, theta: 0, s: 0, t: 0, terminado: false };
      dica.textContent = 'Rolando — Espaço pausa, R reinicia';
    }
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    painelIoio.definirEstado('rodando');
    painelIoio.registrarPonto({ t: 0, s: 0, v: 0, ec: 0 }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 08b: PAINÉIS DE SIMULAÇÃO (padrão Rodar/Pausar/Parar
  // + leitura/gráfico/CSV) — um por card, reaproveitando as mesmas
  // funções de solta/pausa/reinício já usadas pelo teclado.
  // --------------------------------------------------------
  const painelCorrida = montarPainelSimulacao(cardCorrida, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 's', rotulo: 's', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'ec', rotulo: 'Ec', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 's', cor: '#5aa8f5' }, { chave: 'v', cor: '#ff9f0a' }],
    nomeArquivo: 'corpos-rigidos-corrida',
    aoRodar() {
      if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; }
      if (!corpos) soltarCorrida();
    },
    aoPausar(p) { if (corpos) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  const painelIoio = montarPainelSimulacao(cardIoio, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 's', rotulo: 's', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'ec', rotulo: 'Ec', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 's', cor: '#5aa8f5' }, { chave: 'v', cor: '#ff9f0a' }],
    nomeArquivo: 'corpos-rigidos-ioio',
    aoRodar() {
      if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; }
      if (!ioioVert) soltarIoio();
    },
    aoPausar(p) { if (ioioVert) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: ARRASTAR A PONTA DO VETOR φ (puxado, gesto único)
  // --------------------------------------------------------
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  function centroIoio() { const w = tela.clientWidth, h = tela.clientHeight; return { x: w * 0.5, y: h * 0.62 }; }

  tela.addEventListener('pointerdown', (e) => {
    if (!(situacao === 'ioio' && subIoio === 'puxado')) return;
    const p = posPointer(e), c = centroIoio();
    const comp = 70, phi = phiAtual();
    const px = c.x + comp * Math.cos(phi), py = c.y - comp * Math.sin(phi);
    if (Math.hypot(p.x - px, p.y - py) < 22) { arrastandoPhi = true; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastandoPhi) return;
    const p = posPointer(e), c = centroIoio();
    const ang = clamp(Math.atan2(-(p.y - c.y), p.x - c.x), 0, Math.PI / 2);
    const graus = Math.round(ang * 180 / Math.PI);
    phiR.value = String(graus); oPhi.textContent = graus + '°';
    desenhar(); atualizarLeituras();
  });
  function soltarArrastoPhi() { arrastandoPhi = false; }
  tela.addEventListener('pointerup', soltarArrastoPhi);
  tela.addEventListener('pointercancel', soltarArrastoPhi);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') arrastandoPhi = false; });

  // --------------------------------------------------------
  // CAPÍTULO 10: TECLADO (padrão comum)
  // --------------------------------------------------------
  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado; estado = pausado ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado;
    (situacao === 'corrida' ? painelCorrida : painelIoio).definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    corpos = null; ioioVert = null; arrastandoPhi = false; pausado = false; acumulador = 0; tempoCorrida = 0;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = situacao === 'corrida'
      ? (subCorrida === 'rampa' ? 'Ajuste o ângulo e largue os quatro corpos' : 'Ajuste v₀ e μc, depois largue')
      : (subIoio === 'vertical' ? 'Escolha a forma e solte o ioiô' : 'Arraste φ para ver o ângulo crítico');
    painelCorrida.definirEstado('parado');
    painelIoio.definirEstado('parado');
    atualizarLeituras();
    desenhar();
  }
  function acaoPrincipal() {
    if (situacao === 'corrida' && !corpos) soltarCorrida();
    else if (situacao === 'ioio' && !ioioVert) soltarIoio();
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
  // CAPÍTULO 11: LEITURAS E INVARIANTE
  // --------------------------------------------------------
  function atualizarLeituras() {
    if (situacao === 'corrida') {
      chaveInv.textContent = 'E (num)'; chaveInvAn.textContent = 'E esperado';
      if (!corpos) { invNum.textContent = '—'; invAn.textContent = '—'; oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere'; return; }
      // invariante da esfera maciça (sempre a primeira a chegar) representa as 4
      const theta = thetaAtual(), coef = FORMAS[1].coef;
      const h0 = subCorrida === 'rampa' ? L_VISIVEL * Math.sin(theta) : 0;
      const c = corpos[1];
      const eNum = subCorrida === 'rampa'
        ? energiaCorrida(M_PADRAO, G, h0, c.s, theta, c.v, coef)
        : 0.5 * M_PADRAO * c.v * c.v * (1 + coef) + 0; // boliche: só cinética (piso plano)
      invNum.textContent = fmt(eNum, 3) + ' J';
      if (subCorrida === 'boliche' && !c.rolando) {
        // enquanto desliza, o atrito cinético dissipa energia de verdade (física
        // correta) — comparar com a energia inicial só acusaria "Divergindo"
        // sempre, como se fosse erro. O invariante válido aqui é depois que
        // rola sem deslizar (ver ramo abaixo).
        invAn.textContent = '—'; oErro.textContent = '—';
        pill.className = 'ds-pill is-wait'; pill.textContent = 'Atrito';
      } else {
        const eAn = subCorrida === 'rampa'
          ? M_PADRAO * G * h0
          : (() => { const { v: vRoll } = transicaoBoliche(v0Atual(), G, mucAtual(), coef); return 0.5 * M_PADRAO * vRoll * vRoll * (1 + coef); })();
        invAn.textContent = fmt(eAn, 3) + ' J';
        const erro = Math.abs(eNum - eAn) / Math.max(1e-9, Math.abs(eAn));
        oErro.textContent = (erro * 100).toFixed(4) + ' %';
        const ok = erro < 1e-3;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pill.textContent = ok ? 'Confere' : 'Divergindo';
      }
    } else if (subIoio === 'vertical') {
      chaveInv.textContent = 'E (num)'; chaveInvAn.textContent = 'E esperado';
      if (!ioioVert) { invNum.textContent = '—'; invAn.textContent = '—'; oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere'; return; }
      const eRes = energiaIoioVertical(M_PADRAO, G, ioioVert.s, ioioVert.v, formaIoio);
      invNum.textContent = fmt(0.5 * M_PADRAO * ioioVert.v * ioioVert.v * (1 + formaIoio), 3) + ' J';
      invAn.textContent = fmt(M_PADRAO * G * ioioVert.s, 3) + ' J';
      const erro = Math.abs(eRes) / Math.max(1e-9, M_PADRAO * G * Math.max(ioioVert.s, 1e-6));
      oErro.textContent = (erro * 100).toFixed(4) + ' %';
      const ok = erro < 1e-3 || ioioVert.s < 1e-6;
      pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pill.textContent = ok ? 'Confere' : 'Divergindo';
    } else {
      const r = eixoAtual(), R = raioMesaAtual();
      const phi0 = anguloCriticoPuxado(r, R);
      chaveInv.textContent = 'cosφ₀'; chaveInvAn.textContent = 'r/R';
      invNum.textContent = fmt(Math.cos(phi0), 4);
      invAn.textContent = fmt(r / R, 4);
      oErro.textContent = fmt(Math.abs(Math.cos(phi0) - r / R), 6);
      pill.className = 'ds-pill is-ok';
      const txt = estadoPuxado(phiAtual(), phi0);
      pill.textContent = txt === 'equilibrio' ? 'Equilíbrio' : (txt === 'avança e enrola' ? 'Avança e enrola' : 'Recua e desenrola');
      if (txt === 'equilibrio') pill.className = 'ds-pill is-wait';
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 12: DESENHO — CORRIDA (RAMPA/BOLICHE)
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharCorrida() {
    const w = tela.clientWidth, h = tela.clientHeight, margem = 30;
    const theta = subCorrida === 'rampa' ? thetaAtual() : 0;
    const R = raioAtual();
    const compPx = Math.min(w, h) * 0.66;
    const baseX = margem + 16, baseY = h - margem;
    const topX = subCorrida === 'rampa' ? baseX + compPx * Math.cos(theta) : w - margem;
    const topY = subCorrida === 'rampa' ? baseY - compPx * Math.sin(theta) : baseY;

    const d = subCorrida === 'rampa' ? { x: -Math.cos(theta), y: Math.sin(theta) } : { x: 1, y: 0 };
    const pxPerMetro = compPx / L_VISIVEL;
    const raioPx = clamp(R * 220, 7, 16);
    // 4 raias paralelas na rampa (perpendicular à descida) — do contrário os 4
    // corpos saem do mesmo ponto e, com coeficientes de inércia tão próximos,
    // ficam visualmente empilhados o jogo inteiro (o objetivo do experimento é
    // justamente ver a ordem de chegada, que fica ilegível sobreposto).
    const faixaPx = clamp(raioPx * 2.6, 18, 26);
    const perp = subCorrida === 'rampa' ? { x: Math.sin(theta), y: Math.cos(theta) } : { x: 0, y: 1 };

    // faixa sólida com gradiente dá profundidade à rampa/pista (antes era só
    // grade fina de depuração) — vem antes das raias-guia, que ficam por cima
    const bandaGrad = ctx.createLinearGradient(baseX, baseY, topX, topY);
    bandaGrad.addColorStop(0, 'rgba(70,92,124,0.55)');
    bandaGrad.addColorStop(1, 'rgba(30,40,58,0.4)');
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineWidth = faixaPx * FORMAS.length + 14;
    ctx.strokeStyle = bandaGrad;
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(topX, topY); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    if (subCorrida === 'rampa') {
      FORMAS.forEach((f, i) => {
        const off = (i - (FORMAS.length - 1) / 2) * faixaPx;
        ctx.beginPath(); ctx.moveTo(baseX + perp.x * off, baseY + perp.y * off); ctx.lineTo(w - margem + perp.x * off, baseY + perp.y * off); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(topX + perp.x * off, topY + perp.y * off); ctx.lineTo(baseX + perp.x * off, baseY + perp.y * off); ctx.stroke();
      });
    } else {
      ctx.beginPath(); ctx.moveTo(margem, baseY); ctx.lineTo(w - margem, baseY); ctx.stroke();
    }

    FORMAS.forEach((f, i) => {
      const c = corpos ? corpos[i] : { s: 0, omega: 0, rolando: false };
      const origemX = subCorrida === 'rampa' ? topX : margem;
      const sPx = Math.min(c.s, L_VISIVEL) * pxPerMetro;
      const off = subCorrida === 'rampa' ? (i - (FORMAS.length - 1) / 2) * faixaPx : 0;
      // rampa: uma raia por forma (perpendicular à descida); boliche: uma raia por forma (horizontal)
      const cx = subCorrida === 'rampa' ? origemX + d.x * sPx + perp.x * off : margem + sPx;
      const cy = subCorrida === 'rampa'
        ? topY + d.y * sPx + perp.y * off
        : margem + 20 + i * ((h - margem - 20 - margem) / FORMAS.length);

      // sombra elíptica de contato (fora da rotação) — dá profundidade ao
      // corpo apoiado na rampa/pista, achatada e alinhada com a direção d
      ctx.save();
      ctx.translate(cx + perp.x * raioPx * 0.4, cy + perp.y * raioPx * 0.4);
      ctx.rotate(Math.atan2(d.y, d.x));
      ctx.scale(1, 0.32);
      ctx.beginPath(); ctx.arc(0, 0, raioPx * 0.95, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.fill();
      ctx.restore();

      ctx.save(); ctx.translate(cx, cy); ctx.rotate(c.s / Math.max(R, 1e-6));
      desenharCorpoForma(ctx, raioPx, CORES_FORMA[i], f.coef);
      ctx.restore();

      const rotuloY = subCorrida === 'rampa'
        ? cy + raioPx + 10
        : cy - raioPx - 14;
      ctx.font = '600 10px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(10,17,28,0.75)'; ctx.fillText(f.nome, cx, rotuloY + 1);
      ctx.fillStyle = '#eef3f6'; ctx.fillText(f.nome, cx, rotuloY);
    });

    // boliche: seta da velocidade do ponto de contato (v-ωR), some ao rolar
    if (subCorrida === 'boliche' && corpos) {
      const c0 = corpos[1]; // esfera maciça como referência visual
      const vContato = c0.v - c0.omega * R;
      if (!c0.rolando && Math.abs(vContato) > 1e-3) {
        const cx = margem + Math.min(c0.s, L_VISIVEL) * pxPerMetro;
        const cy = margem + 20 + 1 * ((h - margem - 20 - margem) / FORMAS.length) - raioPx - 10;
        const len = clamp(30 * Math.pow(Math.abs(vContato) / Math.max(1, v0Atual()), 1 / 3), 10, 40);
        seta(ctx, cx, cy, cx + Math.sign(vContato) * len, cy, COR_A, 1.4, false);
        rotuloVetor(ctx, 'v-ωR = ' + fmt(vContato, 2) + ' m/s', cx + 6, cy - 10, COR_A);
      }
    }

    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, h - 24, 130, 20);
    ctx.fillStyle = COR_A; ctx.fillText('● v-ωR', 14, h - 14);
  }

  // --------------------------------------------------------
  // CAPÍTULO 13: DESENHO — IOIÔ (VERTICAL/PUXADO)
  // --------------------------------------------------------
  function desenharIoio() {
    const w = tela.clientWidth, h = tela.clientHeight;
    if (subIoio === 'vertical') {
      const topoY = 24, cx = w / 2;
      const pxPerMetro = (h - 80) / 2;
      const s = ioioVert ? ioioVert.s : 0;
      const cy = clamp(topoY + 20 + s * pxPerMetro, topoY + 20, h - 40);
      const raioPx = 22;
      // bobina de fita: 2 traços paralelos (largura da fita) em vez de 1 fio
      // genérico, tangentes ao carretel interno — sobe/desce com s
      const reixoPx = clamp(raioPx * clamp(eixoAtual() / 0.08, 0.15, 0.6), 3, raioPx * 0.62);
      const fitaOff = Math.max(2, reixoPx * 0.9);
      ctx.strokeStyle = 'rgba(169,211,255,0.45)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx - fitaOff, topoY); ctx.lineTo(cx - fitaOff, cy - 22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + fitaOff, topoY); ctx.lineTo(cx + fitaOff, cy - 22); ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(s / Math.max(eixoAtual(), 1e-6));
      desenharCorpoForma(ctx, raioPx, formaIoio < 0.75 ? '#5aa8f5' : '#f0c060', formaIoio);
      // carretel sobreposto: anel preenchido no raio do eixo r (antes quase
      // invisível, agora é o conceito central do ioiô)
      ctx.beginPath(); ctx.arc(0, 0, reixoPx, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,17,28,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(234,180,90,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      rotuloVetor(ctx, 'r', cx + reixoPx + 4, cy - reixoPx - 4, '#eab45a');

      const v = ioioVert ? ioioVert.v : 0;
      if (Math.abs(v) > 0.02) {
        const len = clamp(26 * Math.pow(Math.abs(v) / 2, 1 / 3), 12, 50);
        seta(ctx, cx + 30, cy, cx + 30, cy + len, COR_V, 1.8, false);
        rotuloVetor(ctx, 'v = ' + fmt(v, 2) + ' m/s', cx + 36, cy + len / 2, COR_V);
      }
      ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(10,17,28,0.75)'; ctx.fillText('θ=90° (caso da rampa)', 12, h - 12);
    } else {
      const cCentro = centroIoio(), R = raioMesaAtual(), r = eixoAtual();
      const raioPx = 50;
      // percurso sobre a mesa (puxado): desloca o desenho inteiro por s, e gira
      // o círculo interno por θ — antes nada disso existia (alfaPuxado() nunca
      // era integrada), então soltar não movia nem girava a bobina.
      const pxPorMetro = 220;
      const dx = ioioVert ? clamp(ioioVert.s * pxPorMetro, -200, 200) : 0;
      const c = { x: cCentro.x + dx, y: cCentro.y };
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(ioioVert ? ioioVert.theta : 0);
      ctx.globalAlpha = 0.55;
      desenharCorpoForma(ctx, raioPx, '#83a8ba', formaIoio);
      ctx.globalAlpha = 1;
      // carretel interno em destaque — anel preenchido no raio do eixo r
      const reixoPx2 = raioPx * (r / R);
      ctx.beginPath(); ctx.arc(0, 0, reixoPx2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10,17,28,0.6)'; ctx.fill();
      ctx.strokeStyle = 'rgba(234,180,90,0.9)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      rotuloVetor(ctx, 'r', c.x + reixoPx2 + 6, c.y - reixoPx2 - 6, '#eab45a');

      const phi0 = anguloCriticoPuxado(r, R);
      // leque tracejado em φ0 (fixo) — mais curto que o vetor F (abaixo) pra
      // nunca terminar no mesmo pixel quando φ≈φ0 (ex. φ0≈78° e φ=90°), senão
      // os dois rótulos ficam ilegíveis sobrepostos ("F, φ=90°0°").
      const compPhi0 = raioPx * 0.9;
      seta(ctx, c.x, c.y, c.x + compPhi0 * Math.cos(phi0), c.y - compPhi0 * Math.sin(phi0), 'rgba(169,211,255,0.5)', 1.2, true);
      rotuloVetor(ctx, 'φ₀ = ' + fmt(phi0 * 180 / Math.PI, 0) + '°', c.x + compPhi0 * Math.cos(phi0) + 6, c.y - compPhi0 * Math.sin(phi0) - 12, 'rgba(169,211,255,0.8)');

      // vetor F arrastável, ângulo φ (fixo em φFixo depois do Soltar)
      const phi = (ioioVert && ioioVert.ativo) ? ioioVert.phiFixo : phiAtual();
      const compF = raioPx * 1.6;
      const fx = c.x + compF * Math.cos(phi), fy = c.y - compF * Math.sin(phi);
      seta(ctx, c.x, c.y, fx, fy, COR_RES, 2.2, false);
      rotuloVetor(ctx, 'F, φ = ' + Math.round(phi * 180 / Math.PI) + '°', fx + 6, fy, COR_RES);

      ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(10,17,28,0.75)'; ctx.fillText('cosφ₀ = r/R', 12, h - 12);
    }
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (situacao === 'corrida') desenharCorrida(); else desenharIoio();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  const DT_FISICA = 1 / 240;
  let acumulador = 0, ultimo = 0, raf = 0;

  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (estado === 'Rodando' && !pausado) {
      acumulador += dt;
      while (acumulador >= DT_FISICA) {
        if (situacao === 'corrida' && corpos) {
          tempoCorrida += DT_FISICA;
          const theta = thetaAtual(), R = raioAtual(), muc = mucAtual(), v0 = v0Atual();
          corpos = corpos.map((c) => {
            if (c.terminado) return c;
            let nova;
            if (subCorrida === 'rampa') {
              // fórmula fechada exata (a é constante) em vez de integrar passo a
              // passo — Euler semi-implícito tem viés de O(dt) que, perto do
              // limiar de 0,1% do invariante, fazia o selo piscar Confere/Divergindo.
              const a = aceleracaoRampa(G, theta, c.forma.coef);
              nova = { ...c, v: a * tempoCorrida, s: 0.5 * a * tempoCorrida * tempoCorrida };
            } else {
              const { t: tTrans, v: vRoll, d: dTrans } = transicaoBoliche(v0, G, muc, c.forma.coef);
              if (tempoCorrida <= tTrans) {
                const v = v0 - muc * G * tempoCorrida;
                const omega = (muc * G / (c.forma.coef * R)) * tempoCorrida;
                const s = v0 * tempoCorrida - 0.5 * muc * G * tempoCorrida * tempoCorrida;
                nova = { ...c, v, omega, s, rolando: false };
              } else {
                const s = dTrans + vRoll * (tempoCorrida - tTrans);
                nova = { ...c, v: vRoll, omega: vRoll / R, s, rolando: true };
              }
            }
            if (nova.s >= L_VISIVEL) nova.terminado = true;
            return nova;
          });
          // leitura do painel: esfera maciça (índice 1) como referência visual,
          // igual ao invariante em atualizarLeituras — Ec=½mv²(1+coef) translação+rotação
          const cRef = corpos[1], terminouTudo = corpos.every((c) => c.terminado);
          const ecRef = 0.5 * M_PADRAO * cRef.v * cRef.v * (1 + FORMAS[1].coef);
          painelCorrida.registrarPonto({ t: tempoCorrida, s: cRef.s, v: cRef.v, ec: ecRef }, terminouTudo);
          if (terminouTudo) { estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Corrida terminou — R reinicia'; painelCorrida.definirEstado('parado'); }
        } else if (situacao === 'ioio' && subIoio === 'vertical' && ioioVert && !ioioVert.terminado) {
          // fórmula fechada exata (a é constante), como na rampa — Euler
          // semi-implícito tinha viés de O(dt) que abria o selo em Divergindo.
          const a = aceleracaoIoioVertical(G, formaIoio);
          const t = ioioVert.t + DT_FISICA;
          ioioVert = { ...ioioVert, t, v: a * t, s: 0.5 * a * t * t };
          if (ioioVert.s >= 1.6) ioioVert.terminado = true;
          const ecIoio = 0.5 * M_PADRAO * ioioVert.v * ioioVert.v * (1 + formaIoio);
          painelIoio.registrarPonto({ t: ioioVert.t, s: ioioVert.s, v: ioioVert.v, ec: ecIoio }, ioioVert.terminado);
          if (ioioVert.terminado) { estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Fim da fita — R reinicia'; painelIoio.definirEstado('parado'); }
        } else if (situacao === 'ioio' && subIoio === 'puxado' && ioioVert && ioioVert.ativo && !ioioVert.terminado) {
          // integra alfaPuxado() — antes calculada e nunca usada, então soltar
          // nunca movia nem girava a bobina.
          const r = eixoAtual(), R = raioMesaAtual();
          const alpha = alfaPuxado(F_PUXADO, r, R, ioioVert.phiFixo, formaIoio, M_PADRAO);
          const omega = ioioVert.omega + alpha * DT_FISICA;
          const theta = ioioVert.theta + omega * DT_FISICA;
          const s = ioioVert.s + omega * R * DT_FISICA;
          const t = ioioVert.t + DT_FISICA;
          const terminado = Math.abs(s) >= S_LIMITE_PUXADO;
          ioioVert = { ...ioioVert, omega, theta, s, t, terminado };
          // v = ωR (rolamento sem deslizar sobre a mesa) — mesma forma de Ec
          // do vertical, pois a restrição v=ωR é a mesma, só muda o raio de rolamento.
          const vPuxado = omega * R;
          const ecPuxado = 0.5 * M_PADRAO * vPuxado * vPuxado * (1 + formaIoio);
          painelIoio.registrarPonto({ t, s, v: vPuxado, ec: ecPuxado }, terminado);
          if (terminado) { estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Fim do percurso — R reinicia'; painelIoio.definirEstado('parado'); }
        }
        acumulador -= DT_FISICA;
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
