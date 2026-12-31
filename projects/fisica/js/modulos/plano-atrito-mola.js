// ============================================================
// FÍSICA — Mecânica · Plano-Atrito-Mola (cap. 5)
// Dois sub-modos: plano inclinado com atrito estático/cinético e
// mola de Hooke (SHM). Física pura isolada em funções testáveis
// (tests/plano-atrito-mola.test.mjs); o resto do arquivo é o
// módulo visual, montado via montar(container, utilidades).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², mesmo valor-padrão didático usado em Linha/Momento

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — PLANO INCLINADO COM ATRITO
// --------------------------------------------------------
// N = mg·cosθ; força motriz (componente do peso ao longo do
// plano, sempre "rampa abaixo") = mg·senθ. θc = arctan(μs) é o
// ângulo onde a força motriz passa a superar o atrito estático
// máximo exatamente.
export function normalPlano(m, thetaRad) { return m * G * Math.cos(thetaRad); }
export function forcaMotrizPlano(m, thetaRad) { return m * G * Math.sin(thetaRad); }
export function anguloCriticoPlano(mus) { return Math.atan(mus); }

// Um passo de Euler semi-implícito. Erro crítico evitado (espec
// cap. 4): o sinal do atrito é recalculado a cada passo pelo sinal
// de v (nunca fixo) e v é zerado quando |v|<ε e a força motriz não
// supera o atrito estático máximo — senão o bloco oscila
// artificialmente em torno do repouso em vez de ficar parado.
export function passoPlano(state, m, thetaRad, mus, muk, dt) {
  const EPS = 1e-3; // m/s, limiar de "parado"
  const N = normalPlano(m, thetaRad);
  const motriz = forcaMotrizPlano(m, thetaRad); // sempre ≥0 (rampa abaixo)
  const fsMax = mus * N;
  const v = state.v, x = state.x;

  if (Math.abs(v) < EPS && motriz <= fsMax) {
    return { x, v: 0, a: 0, parado: true }; // repouso estático: atrito estático segura o bloco
  }

  const dir = Math.abs(v) < EPS ? 1 : Math.sign(v); // sentido do movimento (atual ou iminente)
  const fAtrito = muk * N;
  const a = (motriz - dir * fAtrito) / m;
  let vNovo = v + a * dt;

  // trava a oscilação artificial em torno do repouso
  if (Math.abs(vNovo) < EPS && motriz <= fsMax) {
    return { x, v: 0, a: 0, parado: true };
  }
  return { x: x + vNovo * dt, v: vNovo, a, parado: false };
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — MOLA DE HOOKE (SHM)
// --------------------------------------------------------
export function periodoMola(k, m) { return 2 * Math.PI * Math.sqrt(m / k); }
export function energiaPotencialMola(k, x) { return 0.5 * k * x * x; }
export function energiaCineticaMola(m, v) { return 0.5 * m * v * v; }

// Euler semi-implícito — nunca explícito puro num oscilador (a
// amplitude cresce sem limite); semi-implícito é simplético, a
// energia oscila mas não diverge.
export function passoMola(state, k, m, dt) {
  const a = -k * state.x / m;
  const v = state.v + a * dt;
  const x = state.x + v * dt;
  return { x, v, a };
}

// Mede o período pico-a-pico integrando e detectando os dois
// primeiros cruzamentos de v=0 (interpolação linear para precisão
// sub-passo); usado pelo autoteste para validar o Euler semi-implícito.
export function medirPeriodoMola(k, m, x0, dt) {
  const tMax = 4 * periodoMola(k, m);
  let s = passoMola({ x: x0, v: 0 }, k, m, dt);
  let t = dt, prevV = s.v, prevT = t;
  const cruzamentos = [];
  while (cruzamentos.length < 2 && t < tMax) {
    const sN = passoMola(s, k, m, dt);
    const tN = t + dt;
    if (Math.sign(prevV) !== Math.sign(sN.v) && sN.v !== 0) {
      const frac = Math.abs(prevV) / (Math.abs(prevV) + Math.abs(sN.v));
      cruzamentos.push(prevT + frac * dt);
    }
    s = sN; t = tN; prevV = sN.v; prevT = tN;
  }
  return cruzamentos.length === 2 ? 2 * (cruzamentos[1] - cruzamentos[0]) : NaN;
}

// --------------------------------------------------------
// CAPÍTULO 13: FÍSICA — PRANCHA COM BLOCO SOLTO (5.14)
// --------------------------------------------------------
// Bloco (m) sobre prancha (M), prancha sobre mesa sem atrito. Abaixo
// de F_max os dois andam juntos (atrito estático do bloco segura);
// acima, a prancha desliza sob o bloco com atrito cinético nos dois.
export function fMaxPrancha(m, M, mue) { return (M + m) * mue * G; }
export function aBlocoPrancha(muc) { return muc * G; }
export function aPranchaPrancha(F, m, M, muc) { return (F - muc * m * G) / M; }
// Tempo até o bloco cair da ponta da prancha (comprimento livre L);
// Infinity se a prancha não acelera mais que o bloco (nunca cai).
export function tempoQuedaPrancha(L, aPranchaVal, aBlocoVal) {
  const rel = aPranchaVal - aBlocoVal;
  return rel > 0 ? Math.sqrt(2 * L / rel) : Infinity;
}

// --------------------------------------------------------
// CAPÍTULO 14: FÍSICA — ASSOCIAÇÃO DE MOLAS (5.6, 5.8)
// --------------------------------------------------------
export function kSerie(k1, k2) { return (k1 * k2) / (k1 + k2); }
export function kParalelo(k1, k2) { return k1 + k2; }

// --------------------------------------------------------
// CAPÍTULO 14b: PARTÍCULAS DE CALOR (atrito cinético) — função pura,
// testável sem canvas. Envelhece e descarta partículas mortas; nunca
// reintroduz uma já removida (invariante checado abaixo).
// --------------------------------------------------------
export function atualizarParticulasCalor(particulas, dt, duracaoVida) {
  return particulas
    .map((p) => ({ ...p, vida: p.vida - dt / duracaoVida }))
    .filter((p) => p.vida > 0);
}
console.assert(
  atualizarParticulasCalor([{ vida: 1 }, { vida: 0.05 }], 0.1, 1).length === 1,
  'atualizarParticulasCalor deve descartar partículas com vida<=0'
);

// --------------------------------------------------------
// CAPÍTULO 03: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_FORCA = '#5e5ce6';  // forças individuais (peso, normal, atrito)
const COR_RES = '#ff453a';    // resultante
const COR_V = '#5aa8f5';      // velocidade

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

// Comprimento em px por escala comprimida (expoente 1/3), piso 12 teto 70.
function escalaVetor(mag, ref, basePx) {
  if (Math.abs(mag) <= 1e-9) return 0;
  return clamp(basePx * Math.pow(Math.abs(mag) / ref, 1 / 3), 12, 70);
}

// Seta estilo ÓRBITAS: haste + duas pontas finas (não polígono).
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

// Rótulo com halo escuro, deslocado perpendicular ao vetor, no terço final.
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

// --------------------------------------------------------
// CAPÍTULO 04: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Sub-modo">
      <div class="ds-segmented" role="tablist" aria-label="Sub-modo">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="plano">Plano+Atrito</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="mola">Mola</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="prancha">Prancha</button>
      </div>
    </div>
    <main class="lab-stage" id="pamPalco">
      <canvas id="pamTela" tabindex="0" role="img" aria-label="Cena do plano inclinado com atrito, da mola de Hooke ou da prancha com bloco solto."></canvas>
      <p class="lab-hint" id="pamDica" aria-live="polite">Ajuste o ângulo e solte o bloco</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="pamCardPlano">
        <h2>Plano inclinado</h2>
        <div class="lab-row"><span class="lab-key">θ</span><output id="pamOTheta">15°</output></div>
        <input class="ds-range" id="pamTheta" type="range" min="0" max="60" step="1" value="15">
        <div class="lab-row"><span class="lab-key">μs</span><output id="pamOMus">0,40</output></div>
        <input class="ds-range" id="pamMus" type="range" min="0.1" max="2" step="0.05" value="0.4">
        <div class="lab-row"><span class="lab-key">μk</span><output id="pamOMuk">0,20</output></div>
        <input class="ds-range" id="pamMuk" type="range" min="0.1" max="0.8" step="0.05" value="0.2">
        <div class="lab-row"><span class="lab-key">m</span><output id="pamOM">2,0 kg</output></div>
        <input class="ds-range" id="pamM" type="range" min="0.5" max="20" step="0.5" value="2">
      </section>

      <section class="lab-card" id="pamCardMola" hidden>
        <h2>Mola</h2>
        <div class="ds-segmented" role="tablist" aria-label="Associação de molas" id="pamAssocGrupo">
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-assoc="simples">Simples</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-assoc="serie">Série</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-assoc="paralelo">Paralelo</button>
        </div>
        <div class="lab-row" id="pamLinhaK"><span class="lab-key">k</span><output id="pamOK">50 N/m</output></div>
        <input class="ds-range" id="pamK" type="range" min="5" max="200" step="1" value="50">
        <div class="lab-row" id="pamLinhaK1" hidden><span class="lab-key">k₁</span><output id="pamOK1">100 N/m</output></div>
        <input class="ds-range" id="pamK1" type="range" min="5" max="500" step="1" value="100" hidden>
        <div class="lab-row" id="pamLinhaK2" hidden><span class="lab-key">k₂</span><output id="pamOK2">300 N/m</output></div>
        <input class="ds-range" id="pamK2" type="range" min="5" max="500" step="1" value="300" hidden>
        <div class="lab-row"><span class="lab-key">k efetivo</span><output id="pamOKef">50 N/m</output></div>
        <div class="lab-row"><span class="lab-key">m</span><output id="pamOMm">1,0 kg</output></div>
        <input class="ds-range" id="pamMm" type="range" min="0.1" max="5" step="0.1" value="1">
        <div class="lab-row"><span class="lab-key">x₀</span><output id="pamOX0">0,30 m</output></div>
        <input class="ds-range" id="pamX0" type="range" min="-0.5" max="0.5" step="0.01" value="0.3">
      </section>

      <section class="lab-card" id="pamCardPrancha" hidden>
        <h2>Prancha com bloco</h2>
        <div class="lab-row"><span class="lab-key">m (bloco)</span><output id="pamOMb">0,5 kg</output></div>
        <input class="ds-range" id="pamMb" type="range" min="0.1" max="5" step="0.1" value="0.5">
        <div class="lab-row"><span class="lab-key">M (prancha)</span><output id="pamOMp">2,0 kg</output></div>
        <input class="ds-range" id="pamMp" type="range" min="0.5" max="10" step="0.1" value="2">
        <div class="lab-row"><span class="lab-key">μₑ</span><output id="pamOMue">0,40</output></div>
        <input class="ds-range" id="pamMue" type="range" min="0.1" max="1" step="0.05" value="0.4">
        <div class="lab-row"><span class="lab-key">μc</span><output id="pamOMuc">0,30</output></div>
        <input class="ds-range" id="pamMuc" type="range" min="0" max="1" step="0.05" value="0.3">
        <div class="lab-row"><span class="lab-key">F</span><output id="pamOF">10,0 N</output></div>
        <input class="ds-range" id="pamF" type="range" min="0" max="50" step="0.5" value="10">
        <div class="lab-row"><span class="lab-key">L</span><output id="pamOL">1,5 m</output></div>
        <input class="ds-range" id="pamL" type="range" min="0.5" max="3" step="0.1" value="1.5">
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row" id="pamLinhaMotriz"><span class="lab-key">mg·senθ</span><output id="pamMotriz">—</output></div>
        <div class="lab-row" id="pamLinhaEstMax"><span class="lab-key">μs·mg·cosθ</span><output id="pamEstMax">—</output></div>
        <div class="lab-row" id="pamLinhaEc" hidden><span class="lab-key">Ec</span><output id="pamEc">—</output></div>
        <div class="lab-row" id="pamLinhaEp" hidden><span class="lab-key">Ep</span><output id="pamEp">—</output></div>
        <div class="lab-row" id="pamLinhaFmax" hidden><span class="lab-key">F_max</span><output id="pamFmax">—</output></div>
        <div class="lab-row" id="pamLinhaFaplicada" hidden><span class="lab-key">F aplicada</span><output id="pamFaplicada">—</output></div>
        <div class="lab-row">
          <span class="lab-key">erro</span>
          <span class="fis-par"><output id="pamErro">—</output><span class="ds-pill is-ok" id="pamPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="pamEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Layout responsivo (mesma receita de forcas.js/projetil-circular.js):
  // sem isto, container fica no display:block padrão e o painel de
  // controles transborda por baixo do palco, cortado pelo overflow:hidden
  // do #palcoGenerico — inacessível mesmo rolando a página.
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutPam() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const tela = container.querySelector('#pamTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#pamPalco');
  const dica = container.querySelector('#pamDica');
  const estadoEl = container.querySelector('#pamEstado');

  const abas = container.querySelectorAll('[data-sub]');
  const cardPlano = container.querySelector('#pamCardPlano');
  const cardMola = container.querySelector('#pamCardMola');
  const cardPrancha = container.querySelector('#pamCardPrancha');
  const linhaMotriz = container.querySelector('#pamLinhaMotriz');
  const linhaEstMax = container.querySelector('#pamLinhaEstMax');
  const linhaEc = container.querySelector('#pamLinhaEc');
  const linhaEp = container.querySelector('#pamLinhaEp');
  const linhaFmax = container.querySelector('#pamLinhaFmax');
  const linhaFaplicada = container.querySelector('#pamLinhaFaplicada');

  const thetaR = container.querySelector('#pamTheta'), oTheta = container.querySelector('#pamOTheta');
  const musR = container.querySelector('#pamMus'), oMus = container.querySelector('#pamOMus');
  const mukR = container.querySelector('#pamMuk'), oMuk = container.querySelector('#pamOMuk');
  const mR = container.querySelector('#pamM'), oM = container.querySelector('#pamOM');

  const kR = container.querySelector('#pamK'), oK = container.querySelector('#pamOK');
  const k1R = container.querySelector('#pamK1'), oK1 = container.querySelector('#pamOK1');
  const k2R = container.querySelector('#pamK2'), oK2 = container.querySelector('#pamOK2');
  const oKef = container.querySelector('#pamOKef');
  const assocBotoes = container.querySelectorAll('[data-assoc]');
  const linhaK = container.querySelector('#pamLinhaK');
  const linhaK1 = container.querySelector('#pamLinhaK1');
  const linhaK2 = container.querySelector('#pamLinhaK2');
  const mmR = container.querySelector('#pamMm'), oMm = container.querySelector('#pamOMm');
  const x0R = container.querySelector('#pamX0'), oX0 = container.querySelector('#pamOX0');

  const mbR = container.querySelector('#pamMb'), oMb = container.querySelector('#pamOMb');
  const mpR = container.querySelector('#pamMp'), oMp = container.querySelector('#pamOMp');
  const mueR = container.querySelector('#pamMue'), oMue = container.querySelector('#pamOMue');
  const mucR = container.querySelector('#pamMuc'), oMuc = container.querySelector('#pamOMuc');
  const fR = container.querySelector('#pamF'), oF = container.querySelector('#pamOF');
  const lR = container.querySelector('#pamL'), oL = container.querySelector('#pamOL');

  const oMotriz = container.querySelector('#pamMotriz');
  const oEstMax = container.querySelector('#pamEstMax');
  const oEc = container.querySelector('#pamEc');
  const oEp = container.querySelector('#pamEp');
  const oFmax = container.querySelector('#pamFmax');
  const oFaplicada = container.querySelector('#pamFaplicada');
  const oErro = container.querySelector('#pamErro');
  const pill = container.querySelector('#pamPill');

  let sub = 'plano';     // 'plano' | 'mola' | 'prancha'
  let assoc = 'simples';  // 'simples' | 'serie' | 'paralelo' (mola)
  let estado = 'Configurando'; // Configurando | Rodando | Pausado | Terminado
  let pausado = false;

  // ----- plano: estado em andamento (s = distância percorrida ao longo da rampa) -----
  const L_VISIVEL = 5; // m, trecho de rampa mostrado — "chegou embaixo" encerra a corrida
  let bloco = null; // { x, v, a, parado, terminado }
  let particulasCalor = []; // { s (posição na rampa em m), lado (px lateral), vida (1→0) }
  let calorAcumulado = 0; // J acumulados desde a última partícula nascida
  let tPlano = 0; // s, relógio da corrida atual — alimenta o painel de resultados
  let eDissAcumulada = 0; // J, energia dissipada por atrito desde o soltar — coluna do CSV

  // ----- mola: posição arrastável (compressão inicial) e estado em andamento -----
  let x0Pos = parseFloat(x0R.value);
  let arrastandoMola = false;
  let mola = null; // { x, v, a, t, terminado }

  // ----- prancha: estado em andamento (closed-form, não integrado) -----
  let prancha = null; // { F, fmax, aBloco, aPrancha, tQueda, t, terminado, desliza }

  // --------------------------------------------------------
  // CAPÍTULO 05: TROCA DE SUB-MODO
  // --------------------------------------------------------
  function selecionarSub(novo) {
    sub = novo;
    abas.forEach((b) => {
      const ativo = b.dataset.sub === sub;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardPlano.hidden = sub !== 'plano';
    cardMola.hidden = sub !== 'mola';
    cardPrancha.hidden = sub !== 'prancha';
    linhaMotriz.hidden = linhaEstMax.hidden = sub !== 'plano';
    linhaEc.hidden = linhaEp.hidden = sub !== 'mola';
    linhaFmax.hidden = linhaFaplicada.hidden = sub !== 'prancha';
    reiniciar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarSub(b.dataset.sub)));

  // --------------------------------------------------------
  // CAPÍTULO 06: CONTROLES (plano) — μk nunca excede μs (trava obrigatória)
  // --------------------------------------------------------
  function thetaAtual() { return parseFloat(thetaR.value) * Math.PI / 180; }
  function musAtual() { return parseFloat(musR.value); }
  function mukAtual() { return parseFloat(mukR.value); }
  function massaAtual() { return parseFloat(mR.value); }

  function travarMuk() {
    const mus = musAtual();
    mukR.max = String(mus);
    if (mukAtual() > mus) { mukR.value = String(mus); oMuk.textContent = fmt(mus, 2); }
  }
  thetaR.addEventListener('input', () => { oTheta.textContent = thetaR.value + '°'; if (!bloco) desenhar(); atualizarLeituras(); });
  musR.addEventListener('input', () => { oMus.textContent = fmt(musAtual(), 2); travarMuk(); if (!bloco) desenhar(); atualizarLeituras(); });
  mukR.addEventListener('input', () => { oMuk.textContent = fmt(mukAtual(), 2); if (!bloco) desenhar(); atualizarLeituras(); });
  mR.addEventListener('input', () => { oM.textContent = fmt(massaAtual(), 1) + ' kg'; if (!bloco) desenhar(); atualizarLeituras(); });
  travarMuk();

  // Painel de controle/resultados (peça compartilhada) — colunas do CSV:
  // t, x (posição ao longo da rampa), v, energia dissipada por atrito
  // (acumulada desde o soltar, mesma conta já usada nas partículas de calor).
  const painelPlano = montarPainelSimulacao(cardPlano, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'ediss', rotulo: 'E diss', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'x', cor: '#5aa8f5' }, { chave: 'ediss', cor: '#ff8a3d' }],
    nomeArquivo: 'plano-atrito',
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = 'Rodando'; return; } if (!bloco) soltarBloco(); },
    aoPausar(p) { if (bloco && !bloco.terminado) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  function soltarBloco() {
    bloco = { x: 0, v: 0, a: 0, parado: false, terminado: false };
    tPlano = 0; eDissAcumulada = 0;
    estado = 'Rodando'; pausado = false;
    estadoEl.textContent = 'Rodando';
    dica.textContent = 'Deslizando — Espaço pausa, R reinicia';
    painelPlano.definirEstado('rodando');
    painelPlano.registrarPonto({ t: 0, x: 0, v: 0, ediss: 0 }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: CONTROLES (mola) — x0 por slider ou por arrasto do bloco
  // --------------------------------------------------------
  function kAtual() { return parseFloat(kR.value); }
  function k1Atual() { return parseFloat(k1R.value); }
  function k2Atual() { return parseFloat(k2R.value); }
  function massaMolaAtual() { return parseFloat(mmR.value); }
  // k efetivo: Simples usa o slider único; Série/Paralelo recombinam k1,k2
  // pelas fórmulas de associação (5.6/5.8), reaproveitando 100% do motor
  // passoMola — só a rigidez de entrada muda.
  function kEfetivo() {
    if (assoc === 'serie') return kSerie(k1Atual(), k2Atual());
    if (assoc === 'paralelo') return kParalelo(k1Atual(), k2Atual());
    return kAtual();
  }
  function atualizarKEf() { oKef.textContent = Math.round(kEfetivo()) + ' N/m'; }

  function selecionarAssoc(novo) {
    assoc = novo;
    assocBotoes.forEach((b) => {
      const ativo = b.dataset.assoc === assoc;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    const simples = assoc === 'simples';
    linhaK.hidden = kR.hidden = !simples;
    linhaK1.hidden = k1R.hidden = simples;
    linhaK2.hidden = k2R.hidden = simples;
    atualizarKEf();
    reiniciar();
  }
  assocBotoes.forEach((b) => b.addEventListener('click', () => selecionarAssoc(b.dataset.assoc)));

  kR.addEventListener('input', () => { oK.textContent = Math.round(kAtual()) + ' N/m'; atualizarKEf(); if (!mola) desenhar(); atualizarLeituras(); });
  k1R.addEventListener('input', () => { oK1.textContent = Math.round(k1Atual()) + ' N/m'; atualizarKEf(); if (!mola) desenhar(); atualizarLeituras(); });
  k2R.addEventListener('input', () => { oK2.textContent = Math.round(k2Atual()) + ' N/m'; atualizarKEf(); if (!mola) desenhar(); atualizarLeituras(); });
  mmR.addEventListener('input', () => { oMm.textContent = fmt(massaMolaAtual(), 1) + ' kg'; if (!mola) desenhar(); atualizarLeituras(); });
  x0R.addEventListener('input', () => { x0Pos = parseFloat(x0R.value); oX0.textContent = fmt(x0Pos, 2) + ' m'; if (!mola) desenhar(); });

  // Painel de controle/resultados — colunas do CSV: t, x, v, energia total
  // (Ec+Ep, mesma conta do invariante de conservação já mostrado ao lado).
  const painelMola = montarPainelSimulacao(cardMola, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'energia', rotulo: 'E total', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'x', cor: '#5aa8f5' }, { chave: 'energia', cor: '#ff453a' }],
    nomeArquivo: 'mola',
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = 'Rodando'; return; } if (!mola) soltarMola(); },
    aoPausar(p) { if (mola) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  function soltarMola() {
    mola = { x: x0Pos, v: 0, a: -kEfetivo() * x0Pos / massaMolaAtual(), t: 0, terminado: false };
    estado = 'Rodando'; pausado = false;
    estadoEl.textContent = 'Rodando';
    dica.textContent = 'Oscilando — Espaço pausa, R reinicia';
    painelMola.definirEstado('rodando');
    const k0 = kEfetivo(), m0 = massaMolaAtual();
    painelMola.registrarPonto({ t: 0, x: mola.x, v: mola.v, energia: energiaCineticaMola(m0, mola.v) + energiaPotencialMola(k0, mola.x) }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: ARRASTAR O BLOCO DA MOLA (posição espacial, antes de soltar)
  // --------------------------------------------------------
  const worldMinMola = -1, worldMaxMola = 1;
  function pxPerMetroMola() { return (tela.clientWidth - 56) / (worldMaxMola - worldMinMola); }
  function metroParaPxMola(x) { return 28 + (x - worldMinMola) * pxPerMetroMola(); }
  function pxParaMetroMola(px) { return worldMinMola + (px - 28) / pxPerMetroMola(); }

  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  tela.addEventListener('pointerdown', (e) => {
    if (sub !== 'mola' || mola) return;
    const p = posPointer(e);
    const bx = metroParaPxMola(x0Pos), meio = tela.clientHeight / 2;
    if (Math.hypot(p.x - bx, p.y - meio) < 20) { arrastandoMola = true; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastandoMola) return;
    x0Pos = clamp(pxParaMetroMola(posPointer(e).x), worldMinMola + 0.02, worldMaxMola - 0.02);
    x0R.value = String(x0Pos);
    oX0.textContent = fmt(x0Pos, 2) + ' m';
    desenhar();
  });
  function soltarArrastoMola() { arrastandoMola = false; }
  tela.addEventListener('pointerup', soltarArrastoMola);
  tela.addEventListener('pointercancel', soltarArrastoMola);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') arrastandoMola = false; });

  // --------------------------------------------------------
  // CAPÍTULO 15: CONTROLES (prancha) — μc nunca excede μₑ (trava obrigatória)
  // --------------------------------------------------------
  function mbAtual() { return parseFloat(mbR.value); }
  function mpAtual() { return parseFloat(mpR.value); }
  function mueAtual() { return parseFloat(mueR.value); }
  function mucAtual() { return parseFloat(mucR.value); }
  function fAtual() { return parseFloat(fR.value); }
  function lAtual() { return parseFloat(lR.value); }

  function travarMuc() {
    const mue = mueAtual();
    mucR.max = String(mue);
    if (mucAtual() > mue) { mucR.value = String(mue); oMuc.textContent = fmt(mue, 2); }
  }
  mbR.addEventListener('input', () => { oMb.textContent = fmt(mbAtual(), 1) + ' kg'; if (!prancha) desenhar(); atualizarLeituras(); });
  mpR.addEventListener('input', () => { oMp.textContent = fmt(mpAtual(), 1) + ' kg'; if (!prancha) desenhar(); atualizarLeituras(); });
  mueR.addEventListener('input', () => { oMue.textContent = fmt(mueAtual(), 2); travarMuc(); if (!prancha) desenhar(); atualizarLeituras(); });
  mucR.addEventListener('input', () => { oMuc.textContent = fmt(mucAtual(), 2); if (!prancha) desenhar(); atualizarLeituras(); });
  fR.addEventListener('input', () => { oF.textContent = fmt(fAtual(), 1) + ' N'; if (!prancha) desenhar(); atualizarLeituras(); });
  lR.addEventListener('input', () => { oL.textContent = fmt(lAtual(), 1) + ' m'; if (!prancha) desenhar(); });
  travarMuc();

  // Fórmula fechada (5.14): abaixo de F_max os dois andam juntos; acima,
  // a prancha e o bloco aceleram com valores distintos e constantes —
  // a queda é um instante calculado, nunca integrado passo a passo.
  // Painel de controle/resultados — fórmula fechada (5.14), sem atrito já
  // dissipado calculado à parte; colunas do CSV: t, posição relativa
  // bloco×prancha e velocidade relativa (mesmas contas do desenho).
  const painelPrancha = montarPainelSimulacao(cardPrancha, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'posRel', rotulo: 'x relativo', unidade: 'm' },
      { chave: 'vRel', rotulo: 'v relativa', unidade: 'm/s' },
    ],
    seriesGrafico: [{ chave: 'posRel', cor: '#5aa8f5' }, { chave: 'vRel', cor: '#ff9f0a' }],
    nomeArquivo: 'prancha-bloco',
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = 'Rodando'; return; } if (!prancha) aplicarForca(); },
    aoPausar(p) { if (prancha && prancha.desliza && !prancha.terminado) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  function aplicarForca() {
    const m = mbAtual(), M = mpAtual(), mue = mueAtual(), muc = mucAtual(), F = fAtual(), L = lAtual();
    const fmax = fMaxPrancha(m, M, mue);
    if (F <= fmax) {
      prancha = { F, fmax, aBloco: 0, aPrancha: 0, tQueda: Infinity, t: 0, terminado: true, desliza: false };
      estado = 'Terminado'; estadoEl.textContent = 'Terminado';
      dica.textContent = 'Anda junto — não desliza (R reinicia)';
      painelPrancha.definirEstado('parado');
      painelPrancha.registrarPonto({ t: 0, posRel: 0, vRel: 0 }, true);
    } else {
      const aB = aBlocoPrancha(muc), aP = aPranchaPrancha(F, m, M, muc);
      prancha = { F, fmax, aBloco: aB, aPrancha: aP, tQueda: tempoQuedaPrancha(L, aP, aB), t: 0, terminado: false, desliza: true };
      estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
      dica.textContent = 'Prancha deslizando — Espaço pausa, R reinicia';
      painelPrancha.definirEstado('rodando');
      painelPrancha.registrarPonto({ t: 0, posRel: 0, vRel: 0 }, true);
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: TECLADO (padrão comum)
  // --------------------------------------------------------
  // Painel do sub-modo ativo (só um roda de cada vez — ver selecionarSub).
  function painelAtivo() { return sub === 'plano' ? painelPlano : sub === 'mola' ? painelMola : painelPrancha; }

  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
    painelAtivo().definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    bloco = null; mola = null; prancha = null; arrastandoMola = false; pausado = false; acumulador = 0;
    particulasCalor = []; calorAcumulado = 0; tPlano = 0; eDissAcumulada = 0;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = sub === 'plano' ? 'Ajuste o ângulo e solte o bloco'
      : sub === 'mola' ? 'Arraste o bloco contra a mola ou use x₀'
      : 'Ajuste F e aplique a força';
    painelPlano.definirEstado('parado'); painelMola.definirEstado('parado'); painelPrancha.definirEstado('parado');
    atualizarLeituras();
    desenhar();
  }
  function acaoPrincipal() {
    if (sub === 'plano' && !bloco) soltarBloco();
    else if (sub === 'mola' && !mola) soltarMola();
    else if (sub === 'prancha' && !prancha) aplicarForca();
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
  // CAPÍTULO 10: LEITURAS E INVARIANTE
  // --------------------------------------------------------
  function atualizarLeituras() {
    if (sub === 'plano') {
      const theta = thetaAtual(), mus = musAtual();
      const motrizKg = forcaMotrizPlano(1, theta); // "por kg", como na espec (N/kg)
      const estMaxKg = mus * normalPlano(1, theta);
      oMotriz.textContent = fmt(motrizKg, 2) + ' N/kg';
      oEstMax.textContent = fmt(estMaxKg, 2) + ' N/kg';
      if (bloco) {
        // Invariante independente (não circular): ΔKE prevista por energia
        // (mgh - μk·mg·cosθ·d) × ΔKE medida (½mv²) — a mesma conta que
        // tests/plano-atrito-mola.test.mjs já valida; comparar bloco.a com
        // a fórmula que o gerou seria sempre ~0 e não provaria nada.
        if (bloco.parado || bloco.x <= 1e-6) {
          oErro.textContent = '0 (em repouso)';
          pill.className = 'ds-pill is-ok';
        } else {
          const massaKg = massaAtual();
          const d = bloco.x;
          const kePrevisto = massaKg * G * d * Math.sin(theta) - mukAtual() * massaKg * G * Math.cos(theta) * d;
          const keMedido = 0.5 * massaKg * bloco.v * bloco.v;
          const erroRel = Math.abs(keMedido - kePrevisto) / Math.max(1e-9, kePrevisto);
          oErro.textContent = (erroRel * 100).toFixed(2) + ' %';
          pill.className = 'ds-pill ' + (erroRel < 0.02 ? 'is-ok' : 'is-wait');
        }
        pill.textContent = bloco.terminado ? 'Chegou embaixo' : (bloco.parado ? 'Em repouso' : 'Deslizando');
      } else {
        oErro.textContent = '—';
        pill.className = 'ds-pill ' + (motrizKg <= estMaxKg ? 'is-ok' : 'is-wait');
        pill.textContent = motrizKg <= estMaxKg ? 'Fica em repouso' : 'Desliza ao soltar';
      }
    } else if (sub === 'mola') {
      const k = kEfetivo(), m = massaMolaAtual();
      if (mola) {
        const ec = energiaCineticaMola(m, mola.v), ep = energiaPotencialMola(k, mola.x);
        const eAtual = ec + ep, eInicial = energiaPotencialMola(k, x0Pos);
        oEc.textContent = fmt(ec, 3) + ' J';
        oEp.textContent = fmt(ep, 3) + ' J';
        const erroRel = Math.abs(eAtual - eInicial) / Math.max(1e-9, eInicial);
        oErro.textContent = (erroRel * 100).toFixed(2) + ' %';
        const ok = erroRel < 0.005;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pill.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        oEc.textContent = '0,000 J'; oEp.textContent = fmt(energiaPotencialMola(k, x0Pos), 3) + ' J'; oErro.textContent = '—';
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      }
    } else {
      // prancha: F_max × F aplicada é o mesmo par motriz/limite do plano;
      // uma vez deslizando, o invariante compara t_queda previsto (fórmula
      // fechada) × medido (tempo real decorrido até o bloco cair).
      const m = mbAtual(), M = mpAtual(), mue = mueAtual(), F = fAtual();
      const fmax = fMaxPrancha(m, M, mue);
      oFmax.textContent = fmt(fmax, 2) + ' N';
      oFaplicada.textContent = fmt(prancha ? prancha.F : F, 2) + ' N';
      if (!prancha) {
        oErro.textContent = '—';
        pill.className = 'ds-pill ' + (F <= fmax ? 'is-ok' : 'is-wait');
        pill.textContent = F <= fmax ? 'Anda junto' : 'Desliza ao aplicar';
      } else if (!prancha.desliza) {
        oErro.textContent = '0 % (anda junto)';
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Anda junto';
      } else if (!prancha.terminado) {
        oErro.textContent = '—';
        pill.className = 'ds-pill is-wait'; pill.textContent = 'Caindo…';
      } else {
        const erroRel = Math.abs(prancha.t - prancha.tQueda) / prancha.tQueda;
        oErro.textContent = (erroRel * 100).toFixed(2) + ' %';
        const ok = erroRel < 0.02;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pill.textContent = ok ? 'Confere (caiu)' : 'Divergindo';
      }
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 11: DESENHO DO PALCO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenharPlano() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const margem = 30;
    const theta = thetaAtual(), m = massaAtual(), mus = musAtual(), muk = mukAtual();
    const baseX = margem + 16;
    // Comprimento da rampa: o maior que caiba na largura OU na altura
    // disponíveis (o que for mais apertado) — em telas estreitas e
    // altas (mobile), ângulos rasos não "esticam" a rampa na vertical,
    // então o desenho é centrado na altura do palco em vez de colado
    // no rodapé, pra não sobrar ~300px vazios no topo.
    const dispW = w - baseX - margem;
    const dispH = h - margem * 2;
    const compRampaPx = Math.min(dispW / Math.cos(theta), dispH / Math.sin(theta));
    const diagH = compRampaPx * Math.sin(theta);
    const baseY = margem + (dispH + diagH) / 2;
    const topX = baseX + compRampaPx * Math.cos(theta);
    const topY = baseY - diagH;

    // chão e rampa
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(w - margem, baseY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(topX, topY); ctx.lineTo(baseX, baseY); ctx.stroke();

    // textura da rampa: hachuras curtas, densidade e contraste ∝ μk
    // (intervalo de μk é só 0,1–0,8; sem variar opacidade/espessura junto
    // com o espaçamento a diferença visual era imperceptível)
    const passoHach = 18 - muk * 12;
    ctx.strokeStyle = `rgba(169,211,255,${(0.14 + muk * 0.55).toFixed(2)})`;
    ctx.lineWidth = 1 + muk * 1.6;
    for (let dist = passoHach / 2; dist < compRampaPx; dist += passoHach) {
      const px = topX + (baseX - topX) * (dist / compRampaPx);
      const py = topY + (baseY - topY) * (dist / compRampaPx);
      ctx.beginPath();
      ctx.moveTo(px - 5 * Math.sin(theta), py - 5 * Math.cos(theta));
      ctx.lineTo(px + 5 * Math.sin(theta), py + 5 * Math.cos(theta));
      ctx.stroke();
    }

    // arco do ângulo θ no vértice da base (convenção de livro-texto)
    const raioArco = 26;
    ctx.strokeStyle = 'rgba(234,244,255,0.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(baseX, baseY, raioArco, -theta, 0); ctx.stroke();
    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
    const angMeio = -theta / 2;
    const txA = baseX + (raioArco + 14) * Math.cos(angMeio), tyA = baseY + (raioArco + 14) * Math.sin(angMeio);
    ctx.strokeText('θ', txA, tyA); ctx.fillStyle = '#eaf4ff'; ctx.fillText('θ', txA, tyA);

    // direção "rampa abaixo" (do topo para a base) e normal (para fora da rampa)
    const d = { x: -Math.cos(theta), y: Math.sin(theta) };
    const n = { x: -Math.sin(theta), y: -Math.cos(theta) };

    const pxPerMetroRampa = compRampaPx / L_VISIVEL;
    const sAtual = bloco ? Math.min(bloco.x, L_VISIVEL) : 0;
    const bx = topX + d.x * sAtual * pxPerMetroRampa;
    const by = topY + d.y * sAtual * pxPerMetroRampa;

    // sombra de contato (elíptica, achatada contra a rampa, antes do bloco)
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-theta);
    ctx.fillStyle = 'rgba(10,17,28,0.35)';
    ctx.beginPath(); ctx.ellipse(1, 9, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // bloco com volume: face frontal + face lateral mais escura (profundidade)
    const lado = 16, prof = 5;
    ctx.save(); ctx.translate(bx, by); ctx.rotate(-theta);
    // face lateral (direita/baixo), mais escura — dá a ilusão de um cubo, não um quadrado
    ctx.fillStyle = '#39368f';
    ctx.beginPath();
    ctx.moveTo(lado / 2, -lado / 2); ctx.lineTo(lado / 2 + prof, -lado / 2 + prof);
    ctx.lineTo(lado / 2 + prof, lado / 2 + prof); ctx.lineTo(lado / 2, lado / 2);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-lado / 2, lado / 2); ctx.lineTo(-lado / 2 + prof, lado / 2 + prof);
    ctx.lineTo(lado / 2 + prof, lado / 2 + prof); ctx.lineTo(lado / 2, lado / 2);
    ctx.closePath(); ctx.fill();
    // face frontal
    const grad = ctx.createLinearGradient(-lado / 2, -lado / 2, lado / 2, lado / 2);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5e5ce6');
    ctx.fillStyle = grad; ctx.fillRect(-lado / 2, -lado / 2, lado, lado);
    ctx.restore();

    // partículas de calor do atrito cinético: nascem no contato, sobem
    // (ao longo de n, para fora da rampa) e desvanecem com a idade
    particulasCalor.forEach((p) => {
      const ps = Math.min(p.s, L_VISIVEL);
      const distPx = ps * pxPerMetroRampa + p.lado; // espalha ao longo da rampa, perto do contato
      const px0 = topX + d.x * distPx, py0 = topY + d.y * distPx;
      const subida = (1 - p.vida) * 16; // sobe ao longo de n (para fora da rampa)
      const px = px0 + n.x * subida, py = py0 + n.y * subida;
      ctx.fillStyle = `rgba(255,138,61,${p.vida * 0.8})`;
      ctx.beginPath(); ctx.arc(px, py, 2 + p.vida * 1.5, 0, Math.PI * 2); ctx.fill();
    });

    // ----- vetores: peso decomposto (N e atrito, roxo), resultante (vermelho) -----
    // Só as hastes seguem o bloco; os valores numéricos vão num HUD fixo
    // no topo (nunca sobrepostos, mesmo quando o bloco para no canto
    // inferior esquerdo da rampa — onde as 4 hastes ficam coladas).
    const N = normalPlano(m, theta);
    const motriz = forcaMotrizPlano(m, theta);
    const peso = m * G;
    const refF = Math.max(1, peso);

    // peso (vertical, para baixo)
    const lenP = escalaVetor(peso, refF, 30);
    seta(ctx, bx, by, bx, by + lenP, COR_FORCA, 1.4, false);

    // normal (perpendicular à rampa, roxo)
    const lenN = escalaVetor(N, refF, 30);
    seta(ctx, bx, by, bx + n.x * lenN, by + n.y * lenN, COR_FORCA, 1.4, false);

    // atrito (ao longo da rampa, oposto ao movimento — ou à força motriz, se parado)
    const dirAtrito = bloco && !bloco.parado ? -Math.sign(bloco.v || 1) : -1;
    const fAtrito = bloco && !bloco.parado ? muk * N : Math.min(motriz, mus * N);
    const lenAt = escalaVetor(fAtrito, refF, 30);
    if (lenAt > 0) {
      seta(ctx, bx, by, bx + d.x * dirAtrito * lenAt, by + d.y * dirAtrito * lenAt, COR_FORCA, 1.4, !bloco);
    }

    // resultante ao longo da rampa (vermelho, mais grossa)
    const aAtual = bloco ? bloco.a : 0;
    const fRes = m * aAtual;
    const lenRes = escalaVetor(fRes, refF, 30);
    if (lenRes > 0) {
      const dirRes = Math.sign(fRes);
      seta(ctx, bx, by, bx + d.x * dirRes * lenRes, by + d.y * dirRes * lenRes, COR_RES, 2.2, false);
    }

    // HUD fixo: P, N, f (roxo) e F (vermelho), uma linha cada
    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
    const linhas = [
      ['P = ' + fmt(peso, 1) + ' N', COR_FORCA],
      ['N = ' + fmt(N, 1) + ' N', COR_FORCA],
      ['f = ' + fmt(fAtrito, 1) + ' N', COR_FORCA],
      ['F = ' + fmt(Math.abs(fRes), 1) + ' N', COR_RES],
    ];
    linhas.forEach(([texto, cor], i) => {
      const y = margem - 14 + i * 16;
      ctx.strokeText(texto, 8, y); ctx.fillStyle = cor; ctx.fillText(texto, 8, y);
    });
  }

  function desenharMola() {
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    const k = kEfetivo(), m = massaMolaAtual();
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(28, meio); ctx.lineTo(w - 28, meio); ctx.stroke();

    // parede
    ctx.fillStyle = 'rgba(169,211,255,0.4)'; ctx.fillRect(18, meio - 30, 8, 60);

    const xAtual = mola ? mola.x : x0Pos;
    const bx = metroParaPxMola(xAtual), meioEq = metroParaPxMola(0);

    // mola como espiral real: senoide perpendicular ao eixo parede-bloco,
    // amostrada em muitos segmentos (não um zigue-zague de ~10 cantos);
    // espessura ∝ k (convenção PhET Masses&Springs).
    ctx.strokeStyle = '#83a8ba'; ctx.lineWidth = clamp(1 + k / 80, 1.5, 5); ctx.lineCap = 'round';
    const xParede = 26, comprimento = bx - xParede;
    const nVoltas = 9, ampEsp = 9, segsPorVolta = 12;
    const nSegs = nVoltas * segsPorVolta;
    ctx.beginPath(); ctx.moveTo(xParede, meio);
    for (let i = 1; i <= nSegs; i++) {
      const t = i / nSegs;
      const px = xParede + comprimento * t;
      const py = meio + ampEsp * Math.sin(t * nVoltas * Math.PI * 2);
      ctx.lineTo(px, py);
    }
    ctx.lineTo(bx, meio);
    ctx.stroke();

    // bloco
    const lado = 20;
    const grad = ctx.createLinearGradient(bx - lado / 2, meio - lado / 2, bx + lado / 2, meio + lado / 2);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5e5ce6');
    ctx.fillStyle = grad; ctx.fillRect(bx - lado / 2, meio - lado / 2, lado, lado);

    // marca da posição de equilíbrio
    ctx.fillStyle = 'rgba(169,211,255,0.5)'; ctx.fillRect(meioEq - 0.5, meio - 36, 1, 10);

    // vetores: resultante F=-kx (vermelho) e velocidade (azul)
    const refF = Math.max(1, k * 0.5);
    const fMola = -k * xAtual;
    const lenF = escalaVetor(fMola, refF, 26);
    if (lenF > 0) {
      const dirF = Math.sign(fMola);
      seta(ctx, bx, meio - 22, bx + dirF * lenF, meio - 22, COR_RES, 2.2, !mola);
      rotuloVetor(ctx, 'F = ' + fmt(fMola, 1) + ' N', bx, meio - 22, bx + dirF * lenF, meio - 22, -10, COR_RES);
    }
    const vAtual = mola ? mola.v : 0;
    const lenV = escalaVetor(vAtual, Math.max(0.2, Math.sqrt(k / m) * 0.3), 24);
    if (lenV > 0) {
      const dirV = Math.sign(vAtual);
      seta(ctx, bx, meio + 22, bx + dirV * lenV, meio + 22, COR_V, 1.8, false);
      rotuloVetor(ctx, 'v = ' + fmt(vAtual, 2) + ' m/s', bx, meio + 22, bx + dirV * lenV, meio + 22, 10, COR_V);
    }

    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, h - 24, 90, 20);
    ctx.fillStyle = COR_RES; ctx.fillText('● F', 14, h - 14);
    ctx.fillStyle = COR_V; ctx.fillText('● v', 54, h - 14);
  }

  // --------------------------------------------------------
  // CAPÍTULO 16: DESENHO DA PRANCHA (5.14)
  // --------------------------------------------------------
  function desenharPrancha() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const margem = 30;
    const m = mbAtual(), M = mpAtual(), mue = mueAtual(), F = fAtual(), L = lAtual();
    const chaoY = h - margem;

    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margem, chaoY); ctx.lineTo(w - margem, chaoY); ctx.stroke();

    const prW = Math.min(w - 2 * margem - 20, 260), prH = 14;
    const prX = margem + 10, prY = chaoY - prH - 4;
    ctx.fillStyle = 'rgba(169,211,255,0.35)'; ctx.fillRect(prX, prY, prW, prH);

    const rel = prancha ? Math.min(prancha.t, Number.isFinite(prancha.tQueda) ? prancha.tQueda : prancha.t) : 0;
    const relPos = prancha && prancha.desliza ? 0.5 * (prancha.aPrancha - prancha.aBloco) * rel * rel : 0;
    const relPosClamp = clamp(relPos, 0, L);
    const bx = prX + (relPosClamp / L) * (prW - 18) + 9;
    const caiu = !!(prancha && prancha.terminado && prancha.desliza);
    const by = caiu ? prY + 30 : prY - 10;

    const lado = 16;
    const grad = ctx.createLinearGradient(bx - lado / 2, by - lado / 2, bx + lado / 2, by + lado / 2);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5e5ce6');
    ctx.fillStyle = grad; ctx.fillRect(bx - lado / 2, by - lado / 2, lado, lado);

    // vetor força aplicada na prancha (vermelho)
    const refF = Math.max(1, fMaxPrancha(m, M, mue));
    const lenF = escalaVetor(F, refF, 30);
    if (lenF > 0) {
      seta(ctx, prX + prW / 2, prY, prX + prW / 2 + lenF, prY, COR_RES, 2.2, !prancha);
      rotuloVetor(ctx, 'F = ' + fmt(F, 1) + ' N', prX + prW / 2, prY, prX + prW / 2 + lenF, prY, -12, COR_RES);
    }

    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, h - 24, 70, 20);
    ctx.fillStyle = COR_RES; ctx.fillText('● F', 14, h - 14);
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = (estado === 'Pausado' || estado === 'Terminado') ? 0.85 : 1;
    if (sub === 'plano') desenharPlano();
    else if (sub === 'mola') desenharMola();
    else desenharPrancha();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 12: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  const DT_FISICA = 1 / 240; // passo fixo do plano — sem oscilação, não exige passo fino
  let acumulador = 0;
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    // Gate inclui 'Terminado': senão as partículas de calor acumuladas
    // na rampa ficam congeladas pra sempre assim que o bloco chega embaixo
    // (atualizarParticulasCalor só roda dentro deste bloco). Pausado e
    // Configurando continuam parando tudo, como antes.
    if ((estado === 'Rodando' || estado === 'Terminado') && !pausado) {
      acumulador += dt;
      if (sub === 'plano') {
        while (acumulador >= DT_FISICA) {
          if (bloco && !bloco.terminado) {
            bloco = passoPlano(bloco, massaAtual(), thetaAtual(), musAtual(), mukAtual(), DT_FISICA);
            tPlano += DT_FISICA;
            if (bloco.x >= L_VISIVEL) {
              bloco.terminado = true; estado = 'Terminado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Chegou embaixo — R reinicia';
              painelPlano.definirEstado('parado');
              painelPlano.registrarPonto({ t: tPlano, x: bloco.x, v: bloco.v, ediss: eDissAcumulada }, true);
            }
            // calor do atrito cinético: potência dissipada = μk·N·|v|; nasce
            // uma partícula a cada LIMIAR joules acumulados (taxa ∝ potência)
            if (!bloco.parado && Math.abs(bloco.v) > 1e-3) {
              const Np = normalPlano(massaAtual(), thetaAtual());
              const dE = mukAtual() * Np * Math.abs(bloco.v) * DT_FISICA;
              calorAcumulado += dE; eDissAcumulada += dE; // partículas × coluna do CSV, mesma conta
              const LIMIAR = 0.15;
              while (calorAcumulado >= LIMIAR) {
                particulasCalor.push({ s: bloco.x, lado: (Math.random() - 0.5) * 10, vida: 1 });
                calorAcumulado -= LIMIAR;
              }
            }
          }
          particulasCalor = atualizarParticulasCalor(particulasCalor, DT_FISICA, 0.7);
          acumulador -= DT_FISICA;
        }
        if (bloco) painelPlano.registrarPonto({ t: tPlano, x: bloco.x, v: bloco.v, ediss: eDissAcumulada });
      } else if (mola && !mola.terminado) {
        // passo da mola proporcional ao período atual (1500 passos/período,
        // erro de energia <0,5% em qualquer k,m — testado em
        // tests/plano-atrito-mola.test.mjs) em vez de um dt fixo, que
        // divergia (>1%) para k/m grandes (oscilação rápida).
        const k = kEfetivo(), m = massaMolaAtual();
        const dtMola = periodoMola(k, m) / 1500;
        while (acumulador >= dtMola) {
          mola.t += dtMola;
          const n = passoMola(mola, k, m, dtMola);
          mola.x = n.x; mola.v = n.v; mola.a = n.a;
          acumulador -= dtMola;
        }
        painelMola.registrarPonto({ t: mola.t, x: mola.x, v: mola.v, energia: energiaCineticaMola(m, mola.v) + energiaPotencialMola(k, mola.x) });
      } else if (prancha && prancha.desliza && !prancha.terminado) {
        // fórmula fechada (5.14): só acumula tempo real, nada a integrar
        prancha.t += dt;
        const relPos = clamp(0.5 * (prancha.aPrancha - prancha.aBloco) * prancha.t * prancha.t, 0, lAtual());
        const vRel = (prancha.aPrancha - prancha.aBloco) * prancha.t;
        if (prancha.t >= prancha.tQueda) {
          prancha.t = prancha.tQueda;
          prancha.terminado = true;
          estado = 'Terminado'; estadoEl.textContent = 'Terminado';
          dica.textContent = 'Caiu da prancha — R reinicia';
          painelPrancha.definirEstado('parado');
          painelPrancha.registrarPonto({ t: prancha.t, posRel: lAtual(), vRel: (prancha.aPrancha - prancha.aBloco) * prancha.t }, true);
        } else {
          painelPrancha.registrarPonto({ t: prancha.t, posRel: relPos, vRel });
        }
      }
    }

    atualizarLeituras();
    desenhar();
  }

  const ro = new ResizeObserver(() => { ajustarLayoutPam(); desenhar(); });
  ro.observe(container);

  ajustarLayoutPam();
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
