// ============================================================
// FÍSICA — Mecânica · Forças de Inércia (cap. 13)
// Dois sub-módulos: Elevador/Carrinho (referencial acelerado
// linear) e Disco Girante (referencial em rotação). Nenhuma EDO
// a integrar — em todo problema a partícula faz MRU/MRUV no
// referencial fixo (chão); a força de inércia é só o artefato de
// reexpressar esse resultado fechado num eixo que acelera ou gira
// (rotação/soma de vetores, álgebra pura). Física isolada em
// funções testáveis (tests/forcas-inercia.test.mjs); o resto do
// arquivo é o módulo visual, montado via montar(container, utilidades).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², mesmo valor-padrão didático dos outros módulos
export const OMEGA_TERRA = 7.29e-5; // rad/s, dia sideral 86164s (IAU)
export const R_TERRA = 6.37e6;      // m, raio médio (IUGG/IAU)
export const RHO_AR = 1.29;         // kg/m³, CNTP (fonte: problema 13.9 do Moysés)

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — ELEVADOR (VERTICAL)
// --------------------------------------------------------
// N = m(g+a). a>0 acelera pra cima (N>mg, "mais pesado");
// a<0 acelera pra baixo; a=-g é queda livre (N=0, "quase sem peso").
export function normalElevador(m, a) { return m * (G + a); }

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — CARRINHO (HORIZONTAL): MOLA, CAIXOTE, CUNHA
// --------------------------------------------------------
// Mola (13.2): no referencial do carrinho a pseudo-força -mA desloca o
// equilíbrio; reusa F=-kx do Plano-Atrito-Mola em torno de x_eq=mA/k.
export function xEqMolaCarrinho(m, A, k) { return m * A / k; }

// Caixote com atrito (13.5): desliza (em relação ao carrinho) se a
// aceleração do carrinho supera o atrito estático máximo por unidade
// de massa (μs·g). Deslizando, a_rel = A-μk·g é a aceleração relativa
// do caixote no referencial do carrinho (caixote "fica pra trás").
export function deslizaCaixote(A, mus) { return A > mus * G; }
export function aRelCaixote(A, muk) { return A - muk * G; }

// Cunha (13.6): A_min = aceleração mínima do carrinho para o bloco não
// escorregar cunha abaixo (atrito estático eficaz μe segurando-o).
export function aMinCunha(thetaRad, mu) {
  return G * (Math.tan(thetaRad) + mu) / (1 - mu * Math.tan(thetaRad));
}

// Pêndulo/bolinha no teto (13.3): pende de β=arctan(A/g) em relação à
// vertical — mesma fórmula em qualquer sub-view horizontal (de graça).
export function anguloPendulo(A) { return Math.atan(A / G); }

// --------------------------------------------------------
// CAPÍTULO 03: FÍSICA — DISCO GIRANTE (ROTAÇÃO DE VETORES)
// --------------------------------------------------------
// Rotaciona um vetor/ponto 2D por `ang` (sentido anti-horário).
export function rotacionar(p, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

// Trajetória no disco = trajetória no chão rotacionada por -ωt, ponto
// a ponto — é literalmente isso, nenhuma integração numérica.
export function pontoChaoParaDisco(pChao, omega, t) { return rotacionar(pChao, -omega * t); }

// Velocidade vista do disco: v' = R(-ωt)·v_chão - ω×r' (termo de
// transporte da rotação; J(x,y)=(-y,x) é o gerador de rotação 2D).
export function velocidadeDisco(pChaoAtual, vChao, omega, t) {
  const rDisco = rotacionar(pChaoAtual, -omega * t);
  const vRot = rotacionar(vChao, -omega * t);
  return { x: vRot.x + omega * rDisco.y, y: vRot.y - omega * rDisco.x };
}

// Centrífuga: mω²ρ, radial (pra fora). Coriolis: -2m·ω×v' com ω=(0,0,ω)
// ⇒ F=(2mωv'y, -2mωv'x) no plano do disco.
export function forcaCentrifuga(m, omega, rho) { return m * omega * omega * rho; }
export function forcaCoriolis(m, omega, vDisco) {
  return { x: 2 * m * omega * vDisco.y, y: -2 * m * omega * vDisco.x };
}

// Balde girante (13.7): superfície livre z(ρ)=ω²ρ²/2g (parabolóide).
export function alturaBalde(omega, rho) { return (omega * omega * rho * rho) / (2 * G); }

// Terra (13.8, 13.9): δ(λ)=ω²R·sen2λ/2g (deflexão do fio de prumo,
// máxima em λ=45° porque sen2λ é máximo ali); Coriolis horizontal
// F=2mωv'senλ e raio de curvatura r=v'/(2ωsenλ) (furacão/trajetória).
export function deflexaoPrumo(omega, R, latRad) { return (omega * omega * R * Math.sin(2 * latRad)) / (2 * G); }
export function forcaCoriolisTerra(m, omega, v, latRad) { return 2 * m * omega * v * Math.sin(latRad); }
export function raioCoriolisTerra(v, omega, latRad) { return v / (2 * omega * Math.sin(latRad)); }

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_P = '#ff9f0a';      // peso/aceleração (laranja)
const COR_RES = '#ff453a';    // resultante/normal (vermelho)
const COR_V = '#5aa8f5';      // velocidade
const COR_INERCIA = '#5e5ce6';  // centrífuga (roxo/índigo)
const COR_CORIOLIS = '#64d2ff'; // Coriolis (ciano) — cor exclusiva, nunca reaproveitada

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

function rotuloVetor(ctx, texto, x0, y0, x1, y1, deslocPx, cor) {
  const mx = x0 + (x1 - x0) * 0.72, my = y0 + (y1 - y0) * 0.72;
  const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const px = mx + Math.cos(ang) * deslocPx, py = my + Math.sin(ang) * deslocPx;
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(texto, px, py);
  ctx.fillStyle = cor || '#eef3f6';
  ctx.fillText(texto, px, py);
}

function legenda(ctx, h, itens) {
  ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const larg = 14 + itens.reduce((s, it) => s + it.texto.length * 6.4 + 18, 0);
  ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, h - 24, larg, 20);
  let x = 14;
  itens.forEach((it) => { ctx.fillStyle = it.cor; ctx.fillText('● ' + it.texto, x, h - 14); x += it.texto.length * 6.4 + 18; });
}

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Sub-módulo">
      <div class="ds-segmented" role="tablist" aria-label="Sub-módulo">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-mod="elevador">Elevador/Carrinho</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-mod="disco">Disco Girante</button>
      </div>
    </div>
    <main class="lab-stage" id="fiPalco">
      <canvas id="fiTela" tabindex="0" role="img" aria-label="Cena do elevador/carrinho acelerado, ou do disco girante."></canvas>
      <canvas id="fiInset" aria-hidden="true"></canvas>
      <p class="lab-hint" id="fiDica" aria-live="polite">Ajuste a aceleração</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="fiCardOrient">
        <div class="ds-segmented" role="tablist" aria-label="Orientação">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-or="vertical">Vertical</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-or="horizontal">Horizontal</button>
        </div>
      </section>

      <section class="lab-card" id="fiCardVertical">
        <h2>Elevador</h2>
        <div class="lab-row"><span class="lab-key">a</span><output id="fiOA">0,0 m/s²</output></div>
        <input class="ds-range" id="fiA" type="range" min="-9.8" max="9.8" step="0.1" value="0">
        <label class="lab-row"><input type="checkbox" id="fiQueda"> Queda livre</label>
        <div class="lab-row"><span class="lab-key">m</span><output id="fiOM">70 kg</output></div>
        <input class="ds-range" id="fiM" type="range" min="40" max="150" step="1" value="70">
      </section>

      <section class="lab-card" id="fiCardHorizontal" hidden>
        <h2>Carrinho</h2>
        <div class="ds-segmented" role="tablist" aria-label="Objeto">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-obj="mola">Mola</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-obj="caixote">Caixote</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-obj="cunha">Cunha</button>
        </div>
        <div class="lab-row"><span class="lab-key">A</span><output id="fiOAh">2,0 m/s²</output></div>
        <input class="ds-range" id="fiAh" type="range" min="0" max="10" step="0.1" value="2">

        <div id="fiLinhaMola">
          <div class="lab-row"><span class="lab-key">k</span><output id="fiOK">50 N/m</output></div>
          <input class="ds-range" id="fiK" type="range" min="5" max="200" step="1" value="50">
          <div class="lab-row"><span class="lab-key">m</span><output id="fiOMk">1,0 kg</output></div>
          <input class="ds-range" id="fiMk" type="range" min="0.1" max="5" step="0.1" value="1">
        </div>
        <div id="fiLinhaCaixote" hidden>
          <div class="lab-row"><span class="lab-key">μs</span><output id="fiOMus">0,30</output></div>
          <input class="ds-range" id="fiMus" type="range" min="0.05" max="1" step="0.05" value="0.3">
          <div class="lab-row"><span class="lab-key">μk</span><output id="fiOMuk">0,20</output></div>
          <input class="ds-range" id="fiMuk" type="range" min="0" max="1" step="0.05" value="0.2">
        </div>
        <div id="fiLinhaCunha" hidden>
          <div class="lab-row"><span class="lab-key">θ</span><output id="fiOTheta">30°</output></div>
          <input class="ds-range" id="fiTheta" type="range" min="5" max="60" step="1" value="30">
          <div class="lab-row"><span class="lab-key">μe</span><output id="fiOMue">0,20</output></div>
          <input class="ds-range" id="fiMue" type="range" min="0" max="0.6" step="0.02" value="0.2">
        </div>
      </section>

      <section class="lab-card" id="fiCardDisco" hidden>
        <h2>Disco</h2>
        <div class="ds-segmented" role="tablist" aria-label="Vista">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-vista="topo">Topo</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-vista="balde">Balde</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-vista="terra">Terra</button>
        </div>

        <div id="fiLinhaTopo">
          <label class="lab-row"><input type="checkbox" id="fiRefDisco"> Referencial: disco</label>
          <div class="lab-row"><span class="lab-key">ω</span><output id="fiOOmega">1,0 rad/s</output></div>
          <input class="ds-range" id="fiOmega" type="range" min="0" max="5" step="0.1" value="1">
          <!-- O trio Rodar/Pausar/Parar do painel de simulação (abaixo) substitui
               o antigo botão "Lançar bola": "Rodar" lança a bola. -->
        </div>
        <div id="fiLinhaBalde" hidden>
          <div class="lab-row"><span class="lab-key">ω</span><output id="fiOOmegaB">1,0 rad/s</output></div>
          <input class="ds-range" id="fiOmegaB" type="range" min="0" max="5" step="0.1" value="1">
        </div>
        <div id="fiLinhaTerra" hidden>
          <div class="lab-row"><span class="lab-key">λ</span><output id="fiOLat">45°</output></div>
          <input class="ds-range" id="fiLat" type="range" min="1" max="89" step="1" value="45">
          <div class="lab-row"><span class="lab-key">v'</span><output id="fiOVp">10 m/s</output></div>
          <input class="ds-range" id="fiVp" type="range" min="0" max="30" step="1" value="10">
        </div>
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row">
          <span class="lab-key" id="fiRotA">—</span>
          <span class="fis-par"><output id="fiNumA">—</output></span>
        </div>
        <div class="lab-row">
          <span class="lab-key" id="fiRotB">—</span>
          <span class="fis-par"><output id="fiNumB">—</output></span>
        </div>
        <div class="lab-row">
          <span class="lab-key" id="fiChaveErro">erro</span>
          <span class="fis-par"><output id="fiErro">—</output><span class="ds-pill is-ok" id="fiPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="fiEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Layout responsivo (mesma receita de plano-atrito-mola.js/forcas.js).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutFi() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const tela = container.querySelector('#fiTela');
  const ctx = tela.getContext('2d');
  const inset = container.querySelector('#fiInset');
  const ctxInset = inset.getContext('2d');
  const palco = container.querySelector('#fiPalco');
  // Tamanho fixo e fora do fluxo: sem isto, herda width/height:100% de
  // `.lab-stage > canvas` igual ao canvas principal, e como prepararTela
  // mede o próprio canvas, os dois entram num ciclo de realimentação que
  // infla o palco a milhares de px (visto no navegador: 3456px de altura).
  inset.style.cssText = 'position:absolute;right:10px;bottom:10px;width:140px;height:96px;pointer-events:none;';
  const dica = container.querySelector('#fiDica');
  const estadoEl = container.querySelector('#fiEstado');

  const abasMod = container.querySelectorAll('[data-mod]');
  const cardVertical = container.querySelector('#fiCardVertical');
  const cardHorizontal = container.querySelector('#fiCardHorizontal');
  const cardDisco = container.querySelector('#fiCardDisco');

  const abasOr = container.querySelectorAll('[data-or]');
  const abasObj = container.querySelectorAll('[data-obj]');
  const abasVista = container.querySelectorAll('[data-vista]');
  const linhaMola = container.querySelector('#fiLinhaMola');
  const linhaCaixote = container.querySelector('#fiLinhaCaixote');
  const linhaCunha = container.querySelector('#fiLinhaCunha');
  const linhaTopo = container.querySelector('#fiLinhaTopo');
  const linhaBalde = container.querySelector('#fiLinhaBalde');
  const linhaTerra = container.querySelector('#fiLinhaTerra');

  const aR = container.querySelector('#fiA'), oA = container.querySelector('#fiOA');
  const queda = container.querySelector('#fiQueda');
  const mR = container.querySelector('#fiM'), oM = container.querySelector('#fiOM');

  const ahR = container.querySelector('#fiAh'), oAh = container.querySelector('#fiOAh');
  const kR = container.querySelector('#fiK'), oK = container.querySelector('#fiOK');
  const mkR = container.querySelector('#fiMk'), oMk = container.querySelector('#fiOMk');
  const musR = container.querySelector('#fiMus'), oMus = container.querySelector('#fiOMus');
  const mukR = container.querySelector('#fiMuk'), oMuk = container.querySelector('#fiOMuk');
  const thetaR = container.querySelector('#fiTheta'), oTheta = container.querySelector('#fiOTheta');
  const mueR = container.querySelector('#fiMue'), oMue = container.querySelector('#fiOMue');

  const refDisco = container.querySelector('#fiRefDisco');
  const omegaR = container.querySelector('#fiOmega'), oOmega = container.querySelector('#fiOOmega');
  const omegaBR = container.querySelector('#fiOmegaB'), oOmegaB = container.querySelector('#fiOOmegaB');
  const latR = container.querySelector('#fiLat'), oLat = container.querySelector('#fiOLat');
  const vpR = container.querySelector('#fiVp'), oVp = container.querySelector('#fiOVp');

  const rotA = container.querySelector('#fiRotA'), numA = container.querySelector('#fiNumA');
  const rotB = container.querySelector('#fiRotB'), numB = container.querySelector('#fiNumB');
  const oErro = container.querySelector('#fiErro'), pill = container.querySelector('#fiPill');
  const chaveErro = container.querySelector('#fiChaveErro');

  let modulo = 'elevador';     // 'elevador' | 'disco'
  let orientacao = 'vertical'; // 'vertical' | 'horizontal'
  let objeto = 'mola';         // 'mola' | 'caixote' | 'cunha'
  let vista = 'topo';          // 'topo' | 'balde' | 'terra'
  let estado = 'Configurando';
  let pausado = false;

  // ----- carrinho/mola: estado em andamento (posição relativa ao equilíbrio) -----
  let mola = null; // { xRel, v, a }
  let molaT = 0; // tempo decorrido da oscilação em curso, para o registro do painel
  // ----- disco/topo: trajetória lançada (MRU no chão, fórmula fechada) -----
  let lancamento = null; // { p0, v0, t }
  let arrastandoBola = false;
  // ----- disco/topo: ângulo acumulado de giro visual do disco (-ω·t), para
  // o traçado radial realmente girar na tela (item A da espec visual) -----
  let tGiroDisco = 0;

  // --------------------------------------------------------
  // CAPÍTULO 06: TROCA DE SUB-MÓDULO / ORIENTAÇÃO / OBJETO / VISTA
  // --------------------------------------------------------
  // Inset (#fiInset) é reaproveitado em dois contextos: pêndulo do carrinho
  // horizontal (sempre existiu) e, agora, vista do chão do disco (item B).
  function atualizarInsetVisivel() {
    inset.style.display = (modulo === 'elevador' && orientacao === 'horizontal') || (modulo === 'disco' && vista === 'topo')
      ? 'block' : 'none';
  }

  function selecionarModulo(novo) {
    modulo = novo;
    abasMod.forEach((b) => { const at = b.dataset.mod === modulo; b.classList.toggle('is-active', at); b.setAttribute('aria-selected', String(at)); });
    cardVertical.hidden = !(modulo === 'elevador' && orientacao === 'vertical');
    cardHorizontal.hidden = !(modulo === 'elevador' && orientacao === 'horizontal');
    cardDisco.hidden = modulo !== 'disco';
    container.querySelector('#fiCardOrient').hidden = modulo !== 'elevador';
    atualizarInsetVisivel();
    reiniciar();
  }
  abasMod.forEach((b) => b.addEventListener('click', () => selecionarModulo(b.dataset.mod)));

  function selecionarOrientacao(nova) {
    orientacao = nova;
    abasOr.forEach((b) => { const at = b.dataset.or === orientacao; b.classList.toggle('is-active', at); b.setAttribute('aria-selected', String(at)); });
    cardVertical.hidden = orientacao !== 'vertical';
    cardHorizontal.hidden = orientacao !== 'horizontal';
    atualizarInsetVisivel();
    reiniciar();
  }
  abasOr.forEach((b) => b.addEventListener('click', () => selecionarOrientacao(b.dataset.or)));

  function selecionarObjeto(novo) {
    objeto = novo;
    abasObj.forEach((b) => { const at = b.dataset.obj === objeto; b.classList.toggle('is-active', at); b.setAttribute('aria-selected', String(at)); });
    linhaMola.hidden = objeto !== 'mola';
    linhaCaixote.hidden = objeto !== 'caixote';
    linhaCunha.hidden = objeto !== 'cunha';
    reiniciar();
  }
  abasObj.forEach((b) => b.addEventListener('click', () => selecionarObjeto(b.dataset.obj)));

  function selecionarVista(nova) {
    vista = nova;
    abasVista.forEach((b) => { const at = b.dataset.vista === vista; b.classList.toggle('is-active', at); b.setAttribute('aria-selected', String(at)); });
    linhaTopo.hidden = vista !== 'topo';
    linhaBalde.hidden = vista !== 'balde';
    linhaTerra.hidden = vista !== 'terra';
    atualizarInsetVisivel();
    // reiniciar (não só desenhar) — senão Balde/Terra herdam o status/dica de
    // "Saiu do disco"/"Em voo" deixado pelo Topo.
    reiniciar();
  }
  abasVista.forEach((b) => b.addEventListener('click', () => selecionarVista(b.dataset.vista)));

  // --------------------------------------------------------
  // CAPÍTULO 07: CONTROLES — ELEVADOR VERTICAL
  // --------------------------------------------------------
  function aAtual() { return queda.checked ? -G : parseFloat(aR.value); }
  function massaAtual() { return parseFloat(mR.value); }
  aR.addEventListener('input', () => { oA.textContent = fmt(parseFloat(aR.value), 1) + ' m/s²'; atualizarLeituras(); desenhar(); });
  queda.addEventListener('change', () => {
    aR.disabled = queda.checked;
    if (queda.checked) { oA.textContent = fmt(-G, 1) + ' m/s²'; }
    else { oA.textContent = fmt(parseFloat(aR.value), 1) + ' m/s²'; }
    atualizarLeituras(); desenhar();
  });
  mR.addEventListener('input', () => { oM.textContent = Math.round(massaAtual()) + ' kg'; atualizarLeituras(); desenhar(); });

  // --------------------------------------------------------
  // CAPÍTULO 08: CONTROLES — CARRINHO HORIZONTAL (MOLA/CAIXOTE/CUNHA)
  // --------------------------------------------------------
  function AAtual() { return parseFloat(ahR.value); }
  function kAtual() { return parseFloat(kR.value); }
  function mkAtual() { return parseFloat(mkR.value); }
  function musAtual() { return parseFloat(musR.value); }
  function mukAtual() { return parseFloat(mukR.value); }
  function thetaAtualRad() { return parseFloat(thetaR.value) * Math.PI / 180; }
  function mueAtual() { return parseFloat(mueR.value); }

  ahR.addEventListener('input', () => { oAh.textContent = fmt(AAtual(), 1) + ' m/s²'; atualizarLeituras(); desenhar(); });
  kR.addEventListener('input', () => { oK.textContent = Math.round(kAtual()) + ' N/m'; mola = null; atualizarLeituras(); desenhar(); });
  mkR.addEventListener('input', () => { oMk.textContent = fmt(mkAtual(), 1) + ' kg'; mola = null; atualizarLeituras(); desenhar(); });
  musR.addEventListener('input', () => {
    oMus.textContent = fmt(musAtual(), 2);
    mukR.max = String(musAtual());
    if (mukAtual() > musAtual()) { mukR.value = String(musAtual()); oMuk.textContent = fmt(musAtual(), 2); }
    atualizarLeituras(); desenhar();
  });
  mukR.addEventListener('input', () => { oMuk.textContent = fmt(mukAtual(), 2); atualizarLeituras(); desenhar(); });
  thetaR.addEventListener('input', () => { oTheta.textContent = thetaR.value + '°'; atualizarLeituras(); desenhar(); });
  mueR.addEventListener('input', () => { oMue.textContent = fmt(mueAtual(), 2); atualizarLeituras(); desenhar(); });

  // Painel Rodar/Pausar/Parar — só a mola tem um ciclo de movimento no
  // tempo (oscilação em torno de x_eq); caixote/cunha são leituras
  // instantâneas (sem "play"), por isso o painel mora dentro da própria
  // div da mola e só aparece quando ela está selecionada.
  const painelMola = montarPainelSimulacao(linhaMola, {
    titulo: 'Execução (oscilação da mola)',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'xRel', rotulo: 'x_rel', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'F', rotulo: 'F_mola', unidade: 'N' },
    ],
    seriesGrafico: [{ chave: 'xRel', cor: COR_INERCIA }, { chave: 'v', cor: COR_V }],
    nomeArquivo: 'forcas-inercia-mola',
    aoRodar() {
      if (estado === 'Pausado') { aplicarPausaExterna(false); return; }
      if (estado !== 'Rodando') iniciarOscilacaoMola();
    },
    aoPausar(p) { aplicarPausaExterna(p); },
    aoParar() { reiniciar(); },
  });

  // --------------------------------------------------------
  // CAPÍTULO 09: CONTROLES — DISCO (TOPO/BALDE/TERRA)
  // --------------------------------------------------------
  function omegaAtual() { return parseFloat(omegaR.value); }
  function omegaBAtual() { return parseFloat(omegaBR.value); }
  function latAtualRad() { return parseFloat(latR.value) * Math.PI / 180; }
  function vpAtual() { return parseFloat(vpR.value); }

  refDisco.addEventListener('change', () => { atualizarLeituras(); desenhar(); });
  omegaR.addEventListener('input', () => { oOmega.textContent = fmt(omegaAtual(), 1) + ' rad/s'; atualizarLeituras(); desenhar(); });
  omegaBR.addEventListener('input', () => { oOmegaB.textContent = fmt(omegaBAtual(), 1) + ' rad/s'; desenhar(); });
  latR.addEventListener('input', () => { oLat.textContent = latR.value + '°'; atualizarLeituras(); desenhar(); });
  vpR.addEventListener('input', () => { oVp.textContent = vpR.value + ' m/s'; atualizarLeituras(); desenhar(); });

  const RAIO_DISCO = 4; // m

  // Decisão sobre o disco contínuo (item 2 da tarefa): o giro do disco
  // (tGiroDisco, no passo()) é sempre ligado enquanto a aba está aberta —
  // é o referencial em si, não "uma simulação" com início/fim, igual ao
  // ponteiro de um relógio. Quem tem de fato um ciclo rodar→observar→parar
  // é o lançamento da bola (trajetória em voo sobre o disco até sair ou
  // ser interrompida) — por isso o painel Rodar/Pausar/Parar abaixo
  // governa "Lançar bola", e não o giro do disco, que nunca pausa com ele.
  const painelDisco = montarPainelSimulacao(linhaTopo, {
    titulo: 'Execução (lançamento da bola)',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'rhoChao', rotulo: 'ρ (chão)', unidade: 'm' },
      { chave: 'rhoDisco', rotulo: 'ρ (disco)', unidade: 'm' },
      { chave: 'fCent', rotulo: 'F_cent/m', unidade: 'm/s²' },
      { chave: 'fCor', rotulo: 'F_cor/m', unidade: 'm/s²' },
    ],
    seriesGrafico: [{ chave: 'rhoChao', cor: COR_V }, { chave: 'fCent', cor: COR_INERCIA }, { chave: 'fCor', cor: COR_CORIOLIS }],
    nomeArquivo: 'forcas-inercia-disco',
    aoRodar() {
      if (estado === 'Pausado' && lancamento && !lancamento.saiu) { aplicarPausaExterna(false); return; }
      if (!lancamento) lancarBola();
    },
    aoPausar(p) { aplicarPausaExterna(p); },
    aoParar() { reiniciar(); },
  });

  function lancarBola() {
    lancamento = { p0: { x: -RAIO_DISCO * 0.7, y: 0 }, v0: { x: 1.4, y: 0.6 }, t: 0 };
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    const omega0 = omegaAtual();
    const rho0 = Math.hypot(lancamento.p0.x, lancamento.p0.y);
    const vDisco0 = velocidadeDisco(lancamento.p0, lancamento.v0, omega0, 0);
    const fCor0 = forcaCoriolis(1, omega0, vDisco0);
    painelDisco.registro.limpar();
    painelDisco.definirEstado('rodando');
    painelDisco.registrarPonto({
      t: 0, rhoChao: rho0, rhoDisco: rho0,
      fCent: forcaCentrifuga(1, omega0, rho0),
      fCor: Math.hypot(fCor0.x, fCor0.y),
    }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: ARRASTAR A BOLA (posição/velocidade inicial, só configurando)
  // --------------------------------------------------------
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  let discoGeom = { cx: 0, cy: 0, pxPorM: 1 };
  function mundoParaPxDisco(p) { return { x: discoGeom.cx + p.x * discoGeom.pxPorM, y: discoGeom.cy - p.y * discoGeom.pxPorM }; }
  function pxParaMundoDisco(px, py) { return { x: (px - discoGeom.cx) / discoGeom.pxPorM, y: -(py - discoGeom.cy) / discoGeom.pxPorM }; }

  tela.addEventListener('pointerdown', (e) => {
    if (!(modulo === 'disco' && vista === 'topo' && !lancamento)) return;
    const p = posPointer(e);
    const bp = mundoParaPxDisco({ x: -RAIO_DISCO * 0.7, y: 0 });
    if (Math.hypot(p.x - bp.x, p.y - bp.y) < 22) { arrastandoBola = true; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastandoBola) return;
    const m = pxParaMundoDisco(posPointer(e).x, posPointer(e).y);
    const rho = Math.hypot(m.x, m.y);
    const pos = rho > RAIO_DISCO ? { x: m.x * RAIO_DISCO / rho, y: m.y * RAIO_DISCO / rho } : m;
    lancamento = { p0: pos, v0: { x: 1.4, y: 0.6 }, t: 0, fantasma: true };
    desenhar();
  });
  function soltarArrastoBola() {
    if (arrastandoBola && lancamento && lancamento.fantasma) lancamento = null;
    arrastandoBola = false;
  }
  tela.addEventListener('pointerup', soltarArrastoBola);
  tela.addEventListener('pointercancel', soltarArrastoBola);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') soltarArrastoBola(); });

  // --------------------------------------------------------
  // CAPÍTULO 11: TECLADO (padrão comum) + SINCRONIA COM OS PAINÉIS
  // --------------------------------------------------------
  // `estado`/`pausado` são o único relógio do módulo (compartilhado entre
  // a oscilação da mola e o lançamento da bola, nunca os dois ao mesmo
  // tempo); os dois painéis só espelham esse relógio nos botões deles.
  function sincronizarPaineis() {
    const mapa = { Rodando: 'rodando', Pausado: 'pausado', Configurando: 'parado' };
    const pEstado = mapa[estado] || 'parado';
    if (modulo === 'elevador' && orientacao === 'horizontal' && objeto === 'mola') painelMola.definirEstado(pEstado);
    if (modulo === 'disco' && vista === 'topo' && lancamento && !lancamento.saiu) painelDisco.definirEstado(pEstado);
  }
  function aplicarPausaExterna(p) {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = p;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
    sincronizarPaineis();
  }
  function alternarPausa() { aplicarPausaExterna(!pausado); }
  function iniciarOscilacaoMola() {
    mola = { xRel: 0.3, v: 0 };
    molaT = 0;
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    painelMola.registro.limpar();
    painelMola.definirEstado('rodando');
    painelMola.registrarPonto({ t: 0, xRel: mola.xRel, v: mola.v, F: -kAtual() * mola.xRel }, true);
  }
  function reiniciar() {
    mola = null; lancamento = null; arrastandoBola = false; pausado = false; tGiroDisco = 0; molaT = 0;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = modulo === 'elevador'
      ? (orientacao === 'vertical' ? 'Ajuste a aceleração do elevador' : 'Escolha o objeto e ajuste A')
      : (vista === 'topo' ? 'Arraste a bola ou Rodar para lançar' : 'Ajuste ω');
    painelMola.definirEstado('parado');
    painelDisco.definirEstado('parado');
    atualizarLeituras();
    desenhar();
  }
  function acaoPrincipal() {
    if (modulo === 'disco' && vista === 'topo' && !lancamento) lancarBola();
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
  // CAPÍTULO 12: LEITURAS E INVARIANTE (dois caminhos, lado a lado)
  // --------------------------------------------------------
  function atualizarLeituras() {
    chaveErro.textContent = 'erro'; // default; cunha troca pra "margem" (não é erro de cálculo)
    if (modulo === 'elevador' && orientacao === 'vertical') {
      const a = aAtual(), m = massaAtual();
      const nBalanca = normalElevador(m, a);          // caminho 1: fórmula fechada
      const nChao = m * G + m * a;                     // caminho 2: ΣF=ma no referencial inercial
      rotA.textContent = 'N (balança) = m(g+a)'; numA.textContent = fmt(nBalanca, 1) + ' N';
      rotB.textContent = 'ΣF=ma (chão)'; numB.textContent = fmt(nChao, 1) + ' N';
      const erro = Math.abs(nBalanca - nChao);
      oErro.textContent = fmt(erro, 6) + ' N';
      pill.className = 'ds-pill is-ok'; pill.textContent = Math.abs(a + G) < 0.05 ? 'N≈0 — quase sem peso' : 'Confere';
    } else if (modulo === 'elevador' && orientacao === 'horizontal') {
      const A = AAtual();
      if (objeto === 'mola') {
        const k = kAtual(), m = mkAtual();
        const xEq = xEqMolaCarrinho(m, A, k);
        rotA.textContent = 'x_eq = mA/k'; numA.textContent = fmt(xEq, 3) + ' m';
        rotB.textContent = 'F_mola em x_eq'; numB.textContent = fmt(k * xEq, 2) + ' N';
        const erro = Math.abs(k * xEq - m * A);
        oErro.textContent = fmt(erro, 6) + ' N';
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      } else if (objeto === 'caixote') {
        const mus = musAtual(), muk = mukAtual();
        const desliza = deslizaCaixote(A, mus);
        rotA.textContent = 'A'; numA.textContent = fmt(A, 2) + ' m/s²';
        rotB.textContent = 'μs·g (limiar)'; numB.textContent = fmt(mus * G, 2) + ' m/s²';
        oErro.textContent = desliza ? fmt(aRelCaixote(A, muk), 2) + ' m/s² (a_rel)' : '0 (parado)';
        pill.className = 'ds-pill ' + (desliza ? 'is-wait' : 'is-ok'); pill.textContent = desliza ? 'Desliza' : 'Fica parado';
      } else {
        const theta = thetaAtualRad(), mue = mueAtual();
        const amin = aMinCunha(theta, mue);
        rotA.textContent = 'A'; numA.textContent = fmt(A, 2) + ' m/s²';
        rotB.textContent = 'A_min'; numB.textContent = fmt(amin, 2) + ' m/s²';
        const ok = A >= amin;
        // A_min−A é uma margem física (quanto falta/sobra pra travar o bloco),
        // não um erro de conservação — rótulo próprio pra não confundir com
        // o "erro" numérico das outras seções.
        chaveErro.textContent = 'A_min − A';
        oErro.textContent = fmt(amin - A, 3) + ' m/s²';
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pill.textContent = ok ? 'Bloco fixo' : 'Bloco escorrega';
      }
    } else if (modulo === 'disco' && vista === 'topo') {
      const omega = omegaAtual();
      if (lancamento) {
        const pChao = { x: lancamento.p0.x + lancamento.v0.x * lancamento.t, y: lancamento.p0.y + lancamento.v0.y * lancamento.t };
        const rhoChao = Math.hypot(pChao.x, pChao.y);
        const pDisco = pontoChaoParaDisco(pChao, omega, lancamento.t);
        const rhoDisco = Math.hypot(pDisco.x, pDisco.y);
        rotA.textContent = 'ρ no chão'; numA.textContent = fmt(rhoChao, 4) + ' m';
        rotB.textContent = 'ρ no disco'; numB.textContent = fmt(rhoDisco, 4) + ' m';
        const erro = Math.abs(rhoChao - rhoDisco); // a rotação preserva a norma — invariante exato
        oErro.textContent = erro.toExponential(2) + ' m';
        const ok = erro < 1e-9;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait'); pill.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        rotA.textContent = 'ρ no chão'; numA.textContent = '—';
        rotB.textContent = 'ρ no disco'; numB.textContent = '—';
        oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      }
    } else if (modulo === 'disco' && vista === 'balde') {
      rotA.textContent = 'z(ρ)=ω²ρ²/2g'; numA.textContent = fmt(alturaBalde(omegaBAtual(), RAIO_DISCO), 3) + ' m (borda)';
      rotB.textContent = 'z(0)'; numB.textContent = '0,000 m';
      oErro.textContent = '0'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
    } else {
      const lat = latAtualRad(), v = vpAtual();
      const delta = deflexaoPrumo(OMEGA_TERRA, R_TERRA, lat);
      const fcor = forcaCoriolisTerra(1, OMEGA_TERRA, v, lat);
      const r = raioCoriolisTerra(v, OMEGA_TERRA, lat);
      rotA.textContent = 'δ (prumo)'; numA.textContent = fmt(delta * 1000, 3) + ' mm';
      rotB.textContent = 'F_cor/m, r'; numB.textContent = fcor.toExponential(2) + ' m/s² · r=' + (r / 1000).toFixed(1) + ' km';
      oErro.textContent = Math.abs(parseFloat(latR.value) - 45) < 0.5 ? 'δ máximo aqui' : '—';
      pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 13: DESENHO — ELEVADOR (VERTICAL)
  // --------------------------------------------------------
  function prepararTela(c, cx, refEl) {
    const dpr = window.devicePixelRatio || 1;
    const ref = refEl || c;
    const w = ref.clientWidth, h = ref.clientHeight;
    c.style.width = w + 'px'; c.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharElevador() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const a = aAtual(), m = massaAtual();
    const N = normalElevador(m, a), P = m * G;

    // poço em corte lateral, com hachuras no trilho (item E: leitura visual
    // de "compartimento fechado", só acabamento — nenhuma física nova)
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    const poçoX = w * 0.42, poçoW = Math.min(120, w * 0.28);
    ctx.strokeRect(poçoX - poçoW / 2, 16, poçoW, h - 32);
    ctx.strokeStyle = 'rgba(169,211,255,0.30)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 14; i++) {
      const y = 16 + (h - 32) * i / 14;
      ctx.beginPath();
      ctx.moveTo(poçoX - poçoW / 2, y); ctx.lineTo(poçoX - poçoW / 2 - 6, y + 6);
      ctx.moveTo(poçoX + poçoW / 2, y); ctx.lineTo(poçoX + poçoW / 2 + 6, y + 6);
      ctx.stroke();
    }

    // cabine (sobe/desce visualmente com a direção de a, sem física de posição —
    // o invariante é a leitura, não um deslocamento animado)
    const cabY = h / 2 - 30;
    ctx.fillStyle = 'rgba(94,92,230,0.25)'; ctx.strokeStyle = COR_INERCIA; ctx.lineWidth = 1.6;
    ctx.fillRect(poçoX - poçoW / 2 + 8, cabY, poçoW - 16, 70);
    ctx.strokeRect(poçoX - poçoW / 2 + 8, cabY, poçoW - 16, 70);
    // sombra/chão na base da cabine, pra dar noção de piso dentro dela
    ctx.fillStyle = 'rgba(10,17,28,0.35)';
    ctx.beginPath(); ctx.ellipse(poçoX, cabY + 70 + 4, (poçoW - 16) / 2 - 4, 4, 0, 0, Math.PI * 2); ctx.fill();

    // pessoa na balança (círculo simples)
    const px = poçoX, py = cabY + 70;
    ctx.fillStyle = '#eaf4ff';
    ctx.beginPath(); ctx.arc(px, py - 18, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(px - 5, py - 9, 10, 16);

    const refF = Math.max(1, P);
    const lenP = escalaVetor(P, refF, 32);
    seta(ctx, px, py, px, py + lenP, COR_P, 1.4, false);
    rotuloVetor(ctx, 'P = ' + fmt(P, 1) + ' N', px, py, px, py + lenP, 10, COR_P);

    const lenN = escalaVetor(N, refF, 32);
    seta(ctx, px + 20, py, px + 20, py - lenN, COR_RES, 2.2, false);
    rotuloVetor(ctx, 'N = ' + fmt(N, 1) + ' N', px + 20, py, px + 20, py - lenN, 12, COR_RES);

    legenda(ctx, h, [{ texto: 'P', cor: COR_P }, { texto: 'N', cor: COR_RES }]);
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: DESENHO — CARRINHO (HORIZONTAL) + PÊNDULO-INSET
  // --------------------------------------------------------
  const worldMinH = -1.5, worldMaxH = 1.5;
  function pxPerMetroH(w) { return (w - 56) / (worldMaxH - worldMinH); }
  function metroParaPxH(x, w) { return 28 + (x - worldMinH) * pxPerMetroH(w); }

  function desenharCarrinho() {
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2 + 20;
    const A = AAtual();

    // carroceria (retângulo acelerando, seta de A no teto)
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.strokeRect(24, meio - 40, w - 48, 80);
    // pista tracejada sob a carroceria + rodas (item E: sugere deslocamento
    // horizontal, só acabamento — nenhuma física nova)
    ctx.strokeStyle = 'rgba(169,211,255,0.18)'; ctx.lineWidth = 1.4; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(24, meio + 46); ctx.lineTo(w - 24, meio + 46); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(169,211,255,0.4)';
    ctx.beginPath(); ctx.arc(24 + 20, meio + 40, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(w - 24 - 20, meio + 40, 6, 0, Math.PI * 2); ctx.fill();
    const lenA = escalaVetor(A, Math.max(0.5, 5), 30);
    if (lenA > 0) {
      seta(ctx, w / 2 - lenA, meio - 54, w / 2 + lenA, meio - 54, COR_P, 1.4, false);
      rotuloVetor(ctx, 'A = ' + fmt(A, 1) + ' m/s²', w / 2, meio - 54, w / 2 + lenA, meio - 54, 10, COR_P);
    }

    if (objeto === 'mola') {
      const k = kAtual(), m = mkAtual();
      const xEq = xEqMolaCarrinho(m, A, k);
      const xRel = mola ? mola.xRel : 0;
      const xAbs = clamp(xEq + xRel, worldMinH, worldMaxH);
      const bx = metroParaPxH(xAbs, w), eqPx = metroParaPxH(xEq, w);
      ctx.strokeStyle = '#83a8ba'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(26, meio); const n = 8;
      for (let i = 1; i < n; i++) ctx.lineTo(26 + (bx - 26) * (i / n), meio + (i % 2 === 0 ? 8 : -8));
      ctx.lineTo(bx, meio); ctx.stroke();
      ctx.fillStyle = 'rgba(169,211,255,0.5)'; ctx.fillRect(eqPx - 0.5, meio - 20, 1, 40);
      ctx.fillStyle = '#5e5ce6'; ctx.fillRect(bx - 10, meio - 10, 20, 20);
      legenda(ctx, h, [{ texto: 'A', cor: COR_P }, { texto: 'x_eq', cor: '#83a8ba' }]);
    } else if (objeto === 'caixote') {
      const mus = musAtual(), muk = mukAtual();
      const desliza = deslizaCaixote(A, mus);
      const bx = metroParaPxH(0, w);
      ctx.fillStyle = desliza ? '#ff9f0a' : '#5e5ce6';
      ctx.fillRect(bx - 12, meio - 10, 24, 20);
      if (desliza) {
        const aRel = aRelCaixote(A, muk);
        const lenAr = escalaVetor(aRel, Math.max(0.5, aRel), 26);
        seta(ctx, bx, meio + 22, bx - lenAr, meio + 22, COR_RES, 1.6, false);
        rotuloVetor(ctx, 'a_rel = ' + fmt(aRel, 1) + ' m/s²', bx, meio + 22, bx - lenAr, meio + 22, 12, COR_RES);
      }
      legenda(ctx, h, [{ texto: 'A', cor: COR_P }, { texto: 'a_rel', cor: COR_RES }]);
    } else {
      const theta = thetaAtualRad();
      const bx = metroParaPxH(0, w);
      ctx.save(); ctx.translate(bx, meio);
      ctx.strokeStyle = COR_INERCIA; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-26, 20); ctx.lineTo(26, 20); ctx.lineTo(26, 20 - 52 * Math.tan(theta)); ctx.closePath(); ctx.stroke();
      ctx.restore();
      legenda(ctx, h, [{ texto: 'A', cor: COR_P }]);
    }
  }

  function desenharPenduloInset() {
    prepararTela(inset, ctxInset);
    const w = inset.clientWidth, h = inset.clientHeight;
    ctxInset.clearRect(0, 0, w, h);
    const A = AAtual();
    const beta = anguloPendulo(A);
    const topoX = w / 2, topoY = 8, L = h - 24;
    const bobX = topoX + L * Math.sin(beta), bobY = topoY + L * Math.cos(beta);
    ctxInset.strokeStyle = 'rgba(169,211,255,0.4)'; ctxInset.lineWidth = 1.4;
    ctxInset.beginPath(); ctxInset.moveTo(topoX, topoY); ctxInset.lineTo(bobX, bobY); ctxInset.stroke();
    ctxInset.fillStyle = '#5aa8f5'; ctxInset.beginPath(); ctxInset.arc(bobX, bobY, 6, 0, Math.PI * 2); ctxInset.fill();
    ctxInset.font = '600 10px -apple-system, system-ui, sans-serif'; ctxInset.fillStyle = 'rgba(234,244,255,0.85)';
    ctxInset.textAlign = 'center'; ctxInset.fillText('β=' + fmt(beta * 180 / Math.PI, 0) + '°', w / 2, h - 6);
  }

  // Vista dupla (item B): o inset mostra sempre a vista do chão (disco
  // girando de verdade, bola em MRU reto) — ao lado da vista principal, que
  // segue o checkbox. É a comparação simultânea que a literatura (EJS
  // Coriolis2D, arXiv 1902.10216) aponta como o que faz o conceito "clicar".
  function desenharDiscoInset() {
    prepararTela(inset, ctxInset);
    const w = inset.clientWidth, h = inset.clientHeight;
    ctxInset.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, raioPx = Math.min(w, h) * 0.42;
    const omega = omegaAtual();
    desenharDiscoTopoBase(ctxInset, cx, cy, raioPx, omega * tGiroDisco);
    const pxPorM = raioPx / RAIO_DISCO;
    const m2p = (p) => ({ x: cx + p.x * pxPorM, y: cy - p.y * pxPorM });
    if (lancamento) {
      const t = lancamento.t;
      const trilho = amostrarTrajetoriaChao(lancamento.p0, lancamento.v0, t, 20);
      ctxInset.strokeStyle = COR_V; ctxInset.lineWidth = 1.4; ctxInset.beginPath();
      trilho.forEach((p, i) => { const px = m2p(p); if (i === 0) ctxInset.moveTo(px.x, px.y); else ctxInset.lineTo(px.x, px.y); });
      ctxInset.stroke();
      const pAtual = m2p({ x: lancamento.p0.x + lancamento.v0.x * t, y: lancamento.p0.y + lancamento.v0.y * t });
      ctxInset.fillStyle = '#eaf4ff'; ctxInset.beginPath(); ctxInset.arc(pAtual.x, pAtual.y, 5, 0, Math.PI * 2); ctxInset.fill();
    }
    ctxInset.font = '600 10px -apple-system, system-ui, sans-serif'; ctxInset.fillStyle = 'rgba(234,244,255,0.85)';
    ctxInset.textAlign = 'center'; ctxInset.fillText('chão (inercial)', w / 2, h - 6);
  }

  // --------------------------------------------------------
  // CAPÍTULO 15: DESENHO — DISCO (TOPO, BALDE, TERRA)
  // --------------------------------------------------------
  function amostrarTrajetoriaChao(p0, v0, tMax, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = (tMax * i) / n;
      pts.push({ x: p0.x + v0.x * t, y: p0.y + v0.y * t });
    }
    return pts;
  }

  // Contorno + padrão radial ("pizza" de 10 fatias claro/escuro) + cruz,
  // tudo rotacionado por `ang` com a própria `rotacionar()` da física —
  // é o que torna o giro do disco (item A) visível de verdade na tela.
  // Reaproveitado pelo canvas principal e pelo inset (item B, vista dupla).
  function desenharDiscoTopoBase(cv, cx, cy, raioPx, ang) {
    const N_FATIAS = 10;
    for (let i = 0; i < N_FATIAS; i++) {
      cv.fillStyle = i % 2 === 0 ? 'rgba(169,211,255,0.22)' : 'rgba(169,211,255,0.08)';
      cv.beginPath(); cv.moveTo(cx, cy);
      const a0 = (i / N_FATIAS) * Math.PI * 2, a1 = ((i + 1) / N_FATIAS) * Math.PI * 2;
      for (let s = 0; s <= 6; s++) {
        const a = a0 + (a1 - a0) * (s / 6);
        const pMundo = rotacionar({ x: Math.cos(a) * RAIO_DISCO, y: Math.sin(a) * RAIO_DISCO }, ang);
        const px = cx + pMundo.x * (raioPx / RAIO_DISCO), py = cy - pMundo.y * (raioPx / RAIO_DISCO);
        cv.lineTo(px, py);
      }
      cv.closePath(); cv.fill();
    }
    cv.strokeStyle = 'rgba(169,211,255,0.28)'; cv.lineWidth = 2;
    cv.beginPath(); cv.arc(cx, cy, raioPx, 0, Math.PI * 2); cv.stroke();
    cv.setLineDash([4, 4]);
    const e1 = rotacionar({ x: RAIO_DISCO, y: 0 }, ang), e2 = rotacionar({ x: 0, y: RAIO_DISCO }, ang);
    const esc = raioPx / RAIO_DISCO;
    cv.beginPath();
    cv.moveTo(cx - e1.x * esc, cy + e1.y * esc); cv.lineTo(cx + e1.x * esc, cy - e1.y * esc);
    cv.moveTo(cx - e2.x * esc, cy + e2.y * esc); cv.lineTo(cx + e2.x * esc, cy - e2.y * esc);
    cv.stroke();
    cv.setLineDash([]);
  }

  function desenharDiscoTopo() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const cx = w / 2, cy = h / 2, raioPx = Math.min(w, h) * 0.42;
    discoGeom = { cx, cy, pxPorM: raioPx / RAIO_DISCO };
    const omega = omegaAtual();
    const emDisco = refDisco.checked;
    // ângulo visual do disco: no referencial do chão ele gira +ω·t de verdade;
    // no referencial do disco (checkbox marcado) ele é, por definição, o que
    // fica parado — quem gira na tela é o resto do mundo (a trajetória).
    const angGiro = emDisco ? 0 : omega * tGiroDisco;

    desenharDiscoTopoBase(ctx, cx, cy, raioPx, angGiro);

    if (lancamento) {
      const t = lancamento.t;
      const pChaoAtual = { x: lancamento.p0.x + lancamento.v0.x * t, y: lancamento.p0.y + lancamento.v0.y * t };
      const tMax = Math.max(t, 0.01) + 1.5;
      const trilhoChao = amostrarTrajetoriaChao(lancamento.p0, lancamento.v0, Math.min(t, tMax), 40);
      const trilho = emDisco ? trilhoChao.map((p, i) => pontoChaoParaDisco(p, omega, (Math.min(t, tMax) * i) / 40)) : trilhoChao;

      ctx.strokeStyle = COR_V; ctx.lineWidth = 1.6; ctx.beginPath();
      trilho.forEach((p, i) => { const px = mundoParaPxDisco(p); if (i === 0) ctx.moveTo(px.x, px.y); else ctx.lineTo(px.x, px.y); });
      ctx.stroke();

      const pAtual = emDisco ? pontoChaoParaDisco(pChaoAtual, omega, t) : pChaoAtual;
      const bp = mundoParaPxDisco(pAtual);
      // depois que sai do disco o marcador fica congelado (estado='Pausado') —
      // sem clamp ele ficava parado fora da área do palco (às vezes sobre a
      // barra de navegação) até o R. Trava na borda e esconde F_cent/F_cor,
      // que só fazem sentido enquanto a bola ainda está em voo sobre o disco.
      const bpClamp = lancamento.saiu
        ? { x: clamp(bp.x, cx - raioPx, cx + raioPx), y: clamp(bp.y, cy - raioPx, cy + raioPx) }
        : bp;
      ctx.fillStyle = '#eaf4ff'; ctx.globalAlpha = lancamento.saiu ? 0.55 : 1;
      ctx.beginPath(); ctx.arc(bpClamp.x, bpClamp.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;

      if (emDisco && !lancamento.saiu) {
        const rho = Math.hypot(pAtual.x, pAtual.y);
        const vDisco = velocidadeDisco(pChaoAtual, lancamento.v0, omega, t);
        const fCent = forcaCentrifuga(1, omega, rho);
        const fCor = forcaCoriolis(1, omega, vDisco);
        const refF = Math.max(0.5, fCent);
        if (rho > 1e-6) {
          const dir = { x: pAtual.x / rho, y: pAtual.y / rho };
          const lenC = escalaVetor(fCent, refF, 26);
          const p1 = mundoParaPxDisco({ x: pAtual.x + dir.x * lenC / discoGeom.pxPorM, y: pAtual.y + dir.y * lenC / discoGeom.pxPorM });
          seta(ctx, bp.x, bp.y, p1.x, p1.y, COR_INERCIA, 1.4, false);
          rotuloVetor(ctx, 'F_cent', bp.x, bp.y, p1.x, p1.y, 10, COR_INERCIA);
        }
        const magCor = Math.hypot(fCor.x, fCor.y);
        if (magCor > 1e-6) {
          const lenCor = escalaVetor(magCor, refF, 24);
          const dirCor = { x: fCor.x / magCor, y: fCor.y / magCor };
          const p2 = mundoParaPxDisco({ x: pAtual.x + dirCor.x * lenCor / discoGeom.pxPorM, y: pAtual.y + dirCor.y * lenCor / discoGeom.pxPorM });
          seta(ctx, bp.x, bp.y, p2.x, p2.y, COR_CORIOLIS, 1.4, true);
          rotuloVetor(ctx, 'F_cor', bp.x, bp.y, p2.x, p2.y, -10, COR_CORIOLIS);
        }
      }
    } else {
      const bp = mundoParaPxDisco({ x: -RAIO_DISCO * 0.7, y: 0 });
      ctx.fillStyle = '#eaf4ff'; ctx.beginPath(); ctx.arc(bp.x, bp.y, 8, 0, Math.PI * 2); ctx.fill();
    }

    legenda(ctx, h, emDisco
      ? [{ texto: 'traj.', cor: COR_V }, { texto: 'F_cent', cor: COR_INERCIA }, { texto: 'F_cor', cor: COR_CORIOLIS }]
      : [{ texto: 'traj.', cor: COR_V }]);
  }

  function desenharBalde() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const omega = omegaBAtual();
    const margem = 30, meioX = w / 2, baseY = h - margem;
    const escalaPx = Math.min(w / 2 - margem, h - margem) / RAIO_DISCO;
    ctx.strokeStyle = COR_V; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let i = -40; i <= 40; i++) {
      const rho = (i / 40) * RAIO_DISCO;
      const z = alturaBalde(omega, rho);
      const px = meioX + rho * escalaPx, py = baseY - z * escalaPx * 4; // z exagerado ×4 pra ser visível
      if (i === -40) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(margem, baseY); ctx.lineTo(w - margem, baseY); ctx.stroke();
    legenda(ctx, h, [{ texto: 'z(ρ)', cor: COR_V }]);
  }

  function desenharTerra() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const lat = latAtualRad();
    const cx = w / 2, cy = h / 2, raio = Math.min(w, h) * 0.35;
    ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.stroke();
    // marca da latitude
    const px = cx + raio * Math.cos(Math.PI / 2 - lat), py = cy - raio * Math.sin(Math.PI / 2 - lat);
    ctx.fillStyle = COR_RES; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
    // marca fixa em 45° (δ máximo)
    const p45x = cx + raio * Math.cos(Math.PI / 4), p45y = cy - raio * Math.sin(Math.PI / 4);
    ctx.strokeStyle = 'rgba(255,159,10,0.8)'; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(p45x, p45y, 8, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '600 10px -apple-system, system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,159,10,0.9)'; ctx.textAlign = 'center';
    ctx.fillText('δ máx (45°)', p45x, p45y - 14);
    legenda(ctx, h, [{ texto: 'λ', cor: COR_RES }]);
  }

  function desenhar() {
    prepararTela(tela, ctx, palco);
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (modulo === 'elevador' && orientacao === 'vertical') desenharElevador();
    else if (modulo === 'elevador' && orientacao === 'horizontal') { desenharCarrinho(); desenharPenduloInset(); }
    else if (vista === 'topo') { desenharDiscoTopo(); desenharDiscoInset(); }
    else if (vista === 'balde') desenharBalde();
    else desenharTerra();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 16: LOOP DE SIMULAÇÃO (mola em torno de x_eq, lançamento no disco)
  // --------------------------------------------------------
  let acumulador = 0, ultimo = 0, raf = 0;
  const DT_FISICA = 1 / 240;

  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    // disco gira sempre que a aba está ativa (ω é propriedade do disco, não
    // do lançamento da bola) — é o que torna o referencial girante visível.
    if (modulo === 'disco' && vista === 'topo' && !pausado) tGiroDisco += dt;

    if (estado === 'Rodando' && !pausado) {
      if (modulo === 'elevador' && orientacao === 'horizontal' && objeto === 'mola') {
        const k = kAtual(), m = mkAtual();
        acumulador += dt;
        while (acumulador >= DT_FISICA) {
          if (!mola) mola = { xRel: 0.3, v: 0 };
          const a = -k * mola.xRel / m;
          const v = mola.v + a * DT_FISICA;
          mola.xRel = mola.xRel + v * DT_FISICA; mola.v = v;
          acumulador -= DT_FISICA;
        }
        molaT += dt;
        painelMola.registrarPonto({ t: molaT, xRel: mola.xRel, v: mola.v, F: -k * mola.xRel });
      } else if (modulo === 'disco' && vista === 'topo' && lancamento && !lancamento.fantasma) {
        lancamento.t += dt;
        const omega = omegaAtual();
        const pChao = { x: lancamento.p0.x + lancamento.v0.x * lancamento.t, y: lancamento.p0.y + lancamento.v0.y * lancamento.t };
        const rhoChao = Math.hypot(pChao.x, pChao.y);
        const pDisco = pontoChaoParaDisco(pChao, omega, lancamento.t);
        const rhoDisco = Math.hypot(pDisco.x, pDisco.y);
        const vDiscoAtual = velocidadeDisco(pChao, lancamento.v0, omega, lancamento.t);
        const fCentAtual = forcaCentrifuga(1, omega, rhoDisco);
        const fCorAtual = forcaCoriolis(1, omega, vDiscoAtual);
        const ponto = { t: lancamento.t, rhoChao, rhoDisco, fCent: fCentAtual, fCor: Math.hypot(fCorAtual.x, fCorAtual.y) };
        if (rhoChao > RAIO_DISCO * 1.6) {
          estado = 'Pausado'; estadoEl.textContent = 'Saiu do disco'; lancamento.saiu = true;
          dica.textContent = 'Saiu do disco — R reinicia';
          painelDisco.registrarPonto(ponto, true);
          painelDisco.definirEstado('parado');
        } else {
          painelDisco.registrarPonto(ponto);
        }
      }
    }

    atualizarLeituras();
    desenhar();
  }

  // ação principal para a mola horizontal: usar Enter/clique na própria carroceria inicia oscilação
  tela.addEventListener('pointerdown', (e) => {
    if (modulo === 'elevador' && orientacao === 'horizontal' && objeto === 'mola' && !mola) iniciarOscilacaoMola();
  });

  const ro = new ResizeObserver(() => { ajustarLayoutFi(); desenhar(); });
  ro.observe(container);

  ajustarLayoutFi();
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
