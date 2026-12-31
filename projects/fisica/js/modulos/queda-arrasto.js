// ============================================================
// FÍSICA — Mecânica · Queda com Arrasto (cap. 5, problema 5.5)
// Lançamento/queda vertical com resistência do ar, linear ou
// quadrática, por FÓRMULA FECHADA (nunca Euler/RK4 — a física é
// toda analítica, a integração numérica serviria só pra animar e
// aqui nem isso é preciso). Física pura isolada em funções
// testáveis (tests/queda-arrasto.test.mjs); o resto do arquivo é
// o módulo visual, montado via montar(container, utilidades).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², mesmo valor-padrão didático usado no resto do lab

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — ARRASTO LINEAR (k = b/m)
// --------------------------------------------------------
// dv/dt = -g - k·v vale para todo t (subindo e caindo, sem trocar
// de fórmula): o arrasto linear F=-bv já se opõe sozinho ao sinal
// de v. v(t) é a solução fechada dessa EDO; shortcut: k→0 cai na
// forma 0/0, por isso degeneramos à cinemática clássica abaixo de
// 1e-9 em vez de dividir por k.
export function vLinear(t, v0, k, g = G) {
  if (k < 1e-9) return v0 - g * t;
  return (v0 + g / k) * Math.exp(-k * t) - g / k;
}
export function xLinear(t, v0, k, g = G) {
  if (k < 1e-9) return v0 * t - 0.5 * g * t * t;
  return (v0 + g / k) / k * (1 - Math.exp(-k * t)) - (g / k) * t;
}
export function tSubidaLinear(v0, k, g = G) {
  if (v0 <= 0) return 0;
  if (k < 1e-9) return v0 / g;
  return Math.log(1 + v0 * k / g) / k;
}
export function vTerminalLinear(k, g = G) {
  return k < 1e-9 ? -Infinity : -g / k; // negativo: aponta pra baixo
}
// t_descida: não tem forma elementar fechada (recai em Lambert W);
// shortcut: biseca a própria x(t) fechada (não é integração da
// EDO, só inverte a álgebra) — upgrade só se precisar da fórmula
// exata via Lambert W.
export function tDescidaLinear(v0, k, g = G) {
  const tSub = tSubidaLinear(v0, k, g);
  const hMax = xLinear(tSub, v0, k, g);
  if (hMax <= 1e-9) return 0;
  let lo = tSub, hi = tSub + 1;
  while (xLinear(hi, v0, k, g) > 0 && hi < tSub + 1e5) hi = tSub + (hi - tSub) * 2;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (xLinear(mid, v0, k, g) > 0) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2 - tSub;
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — ARRASTO QUADRÁTICO (k = c/m)
// --------------------------------------------------------
// v_t = √(g/k): velocidade terminal (magnitude). Subindo (v0>0):
// v(t)=v_t·tan(arctan(v0/v_t)-gt/v_t) até t_subida. Caindo, forma
// geral com velocidade inicial v0d≤0: v(t)=-v_t·tanh((g/v_t)t +
// artanh(-v0d/v_t)) — generaliza a fórmula "caindo do repouso" da
// espec (v0d=0 → artanh(0)=0).
export function vTerminalQuad(k, g = G) { return Math.sqrt(g / k); }
export function tSubidaQuad(v0, k, g = G) {
  if (v0 <= 0) return 0;
  const vt = vTerminalQuad(k, g);
  return (vt / g) * Math.atan(v0 / vt);
}
export function alturaMaximaQuad(v0, k, g = G) {
  if (v0 <= 0) return 0;
  const vt = vTerminalQuad(k, g);
  return (vt * vt / (2 * g)) * Math.log(1 + (v0 / vt) * (v0 / vt));
}
export function tDescidaQuad(v0, k, g = G) {
  if (v0 <= 0) return 0;
  const vt = vTerminalQuad(k, g);
  const hMax = alturaMaximaQuad(v0, k, g);
  return (vt / g) * Math.acosh(Math.exp(g * hMax / (vt * vt)));
}
function vQuadCaindo(tLocal, v0dCimaZero, k, g = G) {
  // tLocal medido a partir do início da queda; v0dCimaZero é a
  // velocidade (≤0) nesse instante inicial da queda.
  const vt = vTerminalQuad(k, g);
  const a0 = Math.atanh(Math.max(-0.999999, Math.min(0.999999, -v0dCimaZero / vt)));
  return -vt * Math.tanh((g / vt) * tLocal + a0);
}
export function vQuad(t, v0, k, g = G) {
  const vt = vTerminalQuad(k, g);
  if (v0 > 0) {
    const tSub = tSubidaQuad(v0, k, g);
    if (t <= tSub) {
      const A = Math.atan(v0 / vt);
      return vt * Math.tan(A - (g / vt) * t);
    }
    return vQuadCaindo(t - tSub, 0, k, g);
  }
  return vQuadCaindo(t, v0, k, g);
}

// --------------------------------------------------------
// CAPÍTULO 03: INVARIANTE — dv/dt analítico × derivada numérica central
// --------------------------------------------------------
export function derivadaAnalitica(v, k, quadratico, g = G) {
  return quadratico ? -g - k * v * Math.abs(v) : -g - k * v;
}
export function derivadaNumerica(fV, t, h) {
  return (fV(t + h) - fV(t - h)) / (2 * h);
}

// --------------------------------------------------------
// CAPÍTULO 04: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_V = '#5aa8f5';   // velocidade
const COR_A = '#ff9f0a';   // peso (sempre pra baixo)
const COR_ARR = '#6fe0c4'; // arrasto (opõe-se à velocidade)
const COR_EQ = '#30d158';  // destaque quando peso e arrasto convergem (~terminal)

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

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Modelo de arrasto">
      <div class="ds-segmented" role="tablist" aria-label="Modelo de arrasto">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modelo="linear">Linear</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-modelo="quad">Quadrático</button>
      </div>
    </div>
    <main class="lab-stage" id="qaPalco">
      <canvas id="qaTela" tabindex="0" role="img" aria-label="Queda com resistência do ar: trajetória vertical e gráfico de v(t)."></canvas>
      <p class="lab-hint" id="qaDica" aria-live="polite">Ajuste v₀ e lance</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card">
        <h2>Lançamento</h2>
        <div class="lab-row"><span class="lab-key">v₀</span><output id="qaOV0">20,0 m/s</output></div>
        <input class="ds-range" id="qaV0" type="range" min="0" max="30" step="0.5" value="20">
        <div class="lab-row"><span class="lab-key" id="qaKLabel">b/m</span><output id="qaOK">0,50 s⁻¹</output></div>
        <input class="ds-range" id="qaK" type="range" min="0.1" max="2" step="0.01" value="0.5">
      </section>

      <section class="lab-card">
        <h2>Medidas</h2>
        <div class="lab-row"><span class="lab-key">t_subida</span><output id="qaTSub">—</output></div>
        <div class="lab-row"><span class="lab-key">t_descida</span><output id="qaTDesc">—</output></div>
        <div class="lab-row"><span class="lab-key">h_máx</span><output id="qaHMax">—</output></div>
        <div class="lab-row"><span class="lab-key">v_terminal</span><output id="qaVTerm">—</output></div>
        <div class="lab-row"><span class="lab-key">Δt (desc-sub)</span><output id="qaDeltaT">—</output></div>
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row"><span class="lab-key">dv/dt analítico</span><output id="qaDvAn">—</output></div>
        <div class="lab-row"><span class="lab-key">dv/dt numérico</span><output id="qaDvNum">—</output></div>
        <div class="lab-row">
          <span class="lab-key">erro</span>
          <span class="fis-par"><output id="qaErro">—</output><span class="ds-pill is-ok" id="qaPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="qaEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> lança
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Layout responsivo (mesma receita dos outros módulos): sem isto,
  // o painel transborda por baixo do palco, cortado pelo overflow
  // do container genérico — inacessível mesmo rolando a página.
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

  const tela = container.querySelector('#qaTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#qaPalco');
  const dica = container.querySelector('#qaDica');
  const estadoEl = container.querySelector('#qaEstado');

  const abas = container.querySelectorAll('[data-modelo]');
  const kLabel = container.querySelector('#qaKLabel');
  const v0R = container.querySelector('#qaV0'), oV0 = container.querySelector('#qaOV0');
  const kR = container.querySelector('#qaK'), oK = container.querySelector('#qaOK');
  const secLancamento = v0R.closest('.lab-card');

  const oTSub = container.querySelector('#qaTSub');
  const oTDesc = container.querySelector('#qaTDesc');
  const oHMax = container.querySelector('#qaHMax');
  const oVTerm = container.querySelector('#qaVTerm');
  const oDeltaT = container.querySelector('#qaDeltaT');
  const oDvAn = container.querySelector('#qaDvAn');
  const oDvNum = container.querySelector('#qaDvNum');
  const oErro = container.querySelector('#qaErro');
  const pill = container.querySelector('#qaPill');

  let modelo = 'linear'; // 'linear' | 'quad'
  let estado = 'Configurando';
  let pausado = false;
  let voo = null; // { t, tFinal }
  const historico = []; // { t, v } pra desenhar o osciloscópio
  const trilha = []; // { t, x } pra desenhar o rastro de posição na cena
  let bandaCacheKey = null, bandaCacheVal = null; // memoiza a faixa de v≈0,95·v_term

  // --------------------------------------------------------
  // CAPÍTULO 06: TROCA DE MODELO E CONTROLES
  // --------------------------------------------------------
  function selecionarModelo(novo) {
    modelo = novo;
    abas.forEach((b) => {
      const ativo = b.dataset.modelo === modelo;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    if (modelo === 'linear') {
      kLabel.textContent = 'b/m';
      kR.min = '0.1'; kR.max = '2';
      if (parseFloat(kR.value) > 2) kR.value = '2';
    } else {
      kLabel.textContent = 'c/m';
      kR.min = '0.01'; kR.max = '0.5';
      if (parseFloat(kR.value) > 0.5) kR.value = '0.3';
    }
    oK.textContent = fmt(kAtual(), 2) + (modelo === 'linear' ? ' s⁻¹' : ' m⁻¹');
    reiniciar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarModelo(b.dataset.modelo)));

  function v0Atual() { return parseFloat(v0R.value); }
  function kAtual() { return parseFloat(kR.value); }

  v0R.addEventListener('input', () => { oV0.textContent = fmt(v0Atual(), 1) + ' m/s'; if (!voo) atualizarMedidas(); desenhar(); });
  kR.addEventListener('input', () => { oK.textContent = fmt(kAtual(), 2) + (modelo === 'linear' ? ' s⁻¹' : ' m⁻¹'); if (!voo) atualizarMedidas(); desenhar(); });

  // arrasto (m/s²) no instante t — mesma fórmula usada no desenho dos
  // vetores (CAPÍTULO 08); reaproveitada aqui só pra exportar no CSV.
  function arrastoDe(t) {
    const v = vDe(t), k = kAtual();
    return modelo === 'quad' ? k * v * v : k * Math.abs(v);
  }

  function vDe(t) { return modelo === 'linear' ? vLinear(t, v0Atual(), kAtual()) : vQuad(t, v0Atual(), kAtual()); }
  function xDe(t) {
    if (modelo === 'linear') return xLinear(t, v0Atual(), kAtual());
    // quadrático: integra por amostragem fina (só pra desenhar a bolinha —
    // a física que importa, v(t) e t_subida/t_descida, já é fechada acima).
    const n = 400, dt = t / n; let x = 0, tt = 0;
    for (let i = 0; i < n; i++) { x += vQuad(tt, v0Atual(), kAtual()) * dt; tt += dt; }
    return x;
  }

  function medidas() {
    const v0 = v0Atual(), k = kAtual();
    if (modelo === 'linear') {
      return {
        tSub: tSubidaLinear(v0, k), tDesc: tDescidaLinear(v0, k),
        hMax: xLinear(tSubidaLinear(v0, k), v0, k), vTerm: vTerminalLinear(k),
      };
    }
    return {
      tSub: tSubidaQuad(v0, k), tDesc: tDescidaQuad(v0, k),
      hMax: alturaMaximaQuad(v0, k), vTerm: -vTerminalQuad(k),
    };
  }

  function atualizarMedidas() {
    const m = medidas();
    oTSub.textContent = fmt(m.tSub, 3) + ' s';
    oTDesc.textContent = m.tDesc > 0 ? fmt(m.tDesc, 3) + ' s' : '—';
    oHMax.textContent = fmt(m.hMax, 2) + ' m';
    oVTerm.textContent = fmt(m.vTerm, 2) + ' m/s';
    const deltaT = m.tDesc - m.tSub;
    oDeltaT.textContent = m.tDesc > 0 ? fmt(deltaT, 3) + ' s' : '—';

    // invariante: dv/dt analítico × derivada numérica central, no
    // instante atual do voo (ou em t=0,5s de referência, parado).
    const t = voo ? voo.t : 0.5;
    const v0 = v0Atual(), k = kAtual();
    const h = 1e-4;
    const dAn = derivadaAnalitica(vDe(t), k, modelo === 'quad');
    const dNum = derivadaNumerica((tt) => vDe(tt), t, h);
    const erro = Math.abs(dAn - dNum);
    oDvAn.textContent = fmt(dAn, 4) + ' m/s²';
    oDvNum.textContent = fmt(dNum, 4) + ' m/s²';
    oErro.textContent = erro.toExponential(2);
    const ok = erro < 1e-6;
    pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
    pill.textContent = ok ? 'Confere' : 'Divergindo';
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: AÇÃO PRINCIPAL E TECLADO
  // --------------------------------------------------------
  // painel padrão (Rodar/Pausar/Parar + leitura/gráfico/CSV) — reaproveita
  // lancar()/alternarPausa()/reiniciar() já existentes, sem mexer na física.
  const painelQA = montarPainelSimulacao(secLancamento, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'arrasto', rotulo: 'arrasto', unidade: 'm/s²' },
    ],
    seriesGrafico: [{ chave: 'x', cor: '#5aa8f5' }, { chave: 'v', cor: '#ff9f0a' }],
    nomeArquivo: 'queda-arrasto',
    aoRodar() { if (pausado) { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; return; } if (!voo) lancar(); },
    aoPausar(p) { if (voo) { pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado; } },
    aoParar() { reiniciar(); },
  });

  function lancar() {
    const m = medidas();
    const tFinal = m.tDesc > 0 ? m.tSub + m.tDesc : Math.max(2, m.tSub + 2);
    voo = { t: 0, tFinal };
    historico.length = 0;
    trilha.length = 0;
    estado = 'Rodando'; pausado = false;
    estadoEl.textContent = 'Rodando';
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    painelQA.definirEstado('rodando');
    painelQA.registrarPonto({ t: 0, x: 0, v: v0Atual(), arrasto: arrastoDe(0) }, true);
  }

  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
    painelQA.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    voo = null; pausado = false; historico.length = 0; trilha.length = 0;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = 'Ajuste v₀ e lance';
    painelQA.definirEstado('parado');
    atualizarMedidas();
    desenhar();
  }
  function onKeydown(e) {
    const alvo = document.activeElement;
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName) && alvo !== tela) return;
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter' && !voo) { lancar(); e.preventDefault(); }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 08: DESENHO — trajetória vertical (esquerda) + osciloscópio v(t) (direita)
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Altura (posição, não velocidade) em que |v| cruza 0,95·v_terminal
  // durante a queda — só desenho, memoizado por (modelo,v0,k) porque
  // é recalculado por varredura numérica, não vale repetir por frame.
  function alturaBanda95(v0, k) {
    const chave = modelo + '|' + v0 + '|' + k;
    if (chave === bandaCacheKey) return bandaCacheVal;
    bandaCacheKey = chave;
    const vt = modelo === 'quad' ? vTerminalQuad(k) : -vTerminalLinear(k);
    if (!isFinite(vt) || vt <= 0) return (bandaCacheVal = null);
    const alvo = 0.95 * vt;
    const tSub = modelo === 'quad' ? tSubidaQuad(v0, k) : tSubidaLinear(v0, k);
    const passoT = 0.05, tMax = tSub + 30;
    for (let t = tSub; t < tMax; t += passoT) {
      if (Math.abs(vDe(t)) >= alvo) return (bandaCacheVal = xDe(t));
    }
    return (bandaCacheVal = null); // queda curta demais: nunca chega a 95%
  }

  function desenharTrajetoria(areaX, areaW, h) {
    const v0 = v0Atual(), k = kAtual();
    const m = medidas();
    const hMaxRef = Math.max(1, m.hMax, Math.abs(v0 * v0 / (2 * G)));
    const margem = 24;
    const baseY = h - margem;
    const topoY = margem;
    const pxPorMetro = (baseY - topoY) / (hMaxRef * 1.15);

    const bx = areaX + areaW * 0.5;

    // banda de v_terminal (posição onde |v| cruza 0,95·v_term na queda)
    const alturaBanda = alturaBanda95(v0, k);
    if (alturaBanda != null && alturaBanda > 0 && alturaBanda < hMaxRef * 1.2) {
      const yBanda = baseY - alturaBanda * pxPorMetro;
      ctx.fillStyle = 'rgba(111,224,196,0.10)';
      ctx.fillRect(areaX + 8, yBanda - 5, areaW - 16, 10);
      ctx.strokeStyle = 'rgba(111,224,196,0.45)'; ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(areaX + 8, yBanda); ctx.lineTo(areaX + areaW - 8, yBanda); ctx.stroke();
      ctx.setLineDash([]);
    }

    // régua vertical com ticks a cada hMaxRef/5
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, baseY); ctx.lineTo(bx, topoY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(areaX + 10, baseY); ctx.lineTo(areaX + areaW - 10, baseY); ctx.stroke();
    ctx.font = '500 9px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(169,211,255,0.55)'; ctx.strokeStyle = 'rgba(169,211,255,0.55)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const hTick = i * hMaxRef / 5;
      const yTick = baseY - hTick * pxPorMetro;
      ctx.beginPath(); ctx.moveTo(bx - 5, yTick); ctx.lineTo(bx + 5, yTick); ctx.stroke();
      if (i > 0) ctx.fillText(fmt(hTick, 1), bx - 44, yTick);
    }

    const xAtual = voo ? xDe(voo.t) : 0;
    const by = baseY - xAtual * pxPorMetro;

    // trilha de posição: pontos do rastro recente, mais apagados quanto mais velhos
    if (voo) {
      trilha.forEach((p) => {
        const alpha = clamp(1 - (voo.t - p.t) / 1.2, 0, 1) * 0.35;
        if (alpha <= 0.01) return;
        const py = baseY - p.x * pxPorMetro;
        ctx.fillStyle = 'rgba(234,244,255,' + alpha.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(bx, py, 3, 0, Math.PI * 2); ctx.fill();
      });
    }

    // bola com gradiente radial (dá volume sem textura)
    const grad = ctx.createRadialGradient(bx - 2, by - 3, 1, bx, by, 8);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, '#eaf4ff');
    grad.addColorStop(1, COR_V);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();

    // vetores: v (azul), peso (laranja, fixo pra baixo) e arrasto (verde-água,
    // oposto a v) — duas forças separadas, não a soma pronta, pra deixar
    // visível quando convergem perto da terminal (realce verde).
    const vAtual = voo ? vDe(voo.t) : v0;
    const refV = Math.max(1, Math.abs(v0));
    const lenV = escalaVetor(vAtual, refV, 26);
    if (lenV > 0) {
      const dirV = -Math.sign(vAtual); // tela cresce pra baixo: v>0 (subindo) desenha pra cima
      seta(ctx, bx + 18, by, bx + 18, by + dirV * lenV, COR_V, 1.8, false);
    }
    const pesoMag = G; // sempre pra baixo, não depende de v
    const arrastoMag = modelo === 'quad' ? k * vAtual * vAtual : k * Math.abs(vAtual);
    const equilibrio = pesoMag > 0 && Math.abs(arrastoMag - pesoMag) / pesoMag < 0.05;
    const corPeso = equilibrio ? COR_EQ : COR_A;
    const corArrasto = equilibrio ? COR_EQ : COR_ARR;
    const refA = Math.max(1, G * 1.5);
    const lenPeso = escalaVetor(pesoMag, refA, 22);
    seta(ctx, bx - 14, by, bx - 14, by + lenPeso, corPeso, equilibrio ? 2.2 : 1.4, false);
    const lenArrasto = escalaVetor(arrastoMag, refA, 22);
    if (lenArrasto > 0) {
      const dirArrasto = Math.sign(vAtual); // oposto à velocidade
      seta(ctx, bx - 34, by, bx - 34, by + dirArrasto * lenArrasto, corArrasto, equilibrio ? 2.2 : 1.4, false);
    }

    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
    const txtV = 'v = ' + fmt(vAtual, 2) + ' m/s';
    const txtPeso = 'peso = ' + fmt(pesoMag, 2) + ' m/s²';
    const txtArr = 'arrasto = ' + fmt(arrastoMag, 2) + ' m/s²' + (equilibrio ? ' (equilíbrio)' : '');
    ctx.strokeText(txtV, areaX + 10, topoY + 2); ctx.fillStyle = COR_V; ctx.fillText(txtV, areaX + 10, topoY + 2);
    ctx.strokeText(txtPeso, areaX + 10, topoY + 18); ctx.fillStyle = corPeso; ctx.fillText(txtPeso, areaX + 10, topoY + 18);
    ctx.strokeText(txtArr, areaX + 10, topoY + 34); ctx.fillStyle = corArrasto; ctx.fillText(txtArr, areaX + 10, topoY + 34);
  }

  function desenharOsciloscopio(areaX, areaW, h) {
    const margem = 24;
    const topoY = margem, baseY = h - margem;
    const m = medidas();
    const v0 = v0Atual();
    const vMaxRef = Math.max(Math.abs(v0), Math.abs(m.vTerm), 1) * 1.2;
    const meioY = (topoY + baseY) / 2;
    const pxPorVel = (baseY - topoY) / (2 * vMaxRef);

    ctx.strokeStyle = 'rgba(169,211,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(areaX + 8, meioY); ctx.lineTo(areaX + areaW - 8, meioY); ctx.stroke();

    // assíntota v_terminal tracejada
    const yTerm = meioY - m.vTerm * pxPorVel;
    ctx.strokeStyle = 'rgba(255,159,10,0.5)'; ctx.lineWidth = 1.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(areaX + 8, yTerm); ctx.lineTo(areaX + areaW - 8, yTerm); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '600 10px -apple-system, system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,159,10,0.8)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText('v_terminal', areaX + 10, yTerm - 3);

    // traço (osciloscópio): janela deslizante dos últimos ~ (tSub+tDesc) s
    if (historico.length > 1) {
      const tFinal = voo ? voo.tFinal : historico[historico.length - 1].t;
      const janela = Math.max(0.5, tFinal);
      const pxPorT = (areaW - 16) / janela;
      ctx.strokeStyle = COR_V; ctx.lineWidth = 1.8; ctx.beginPath();
      historico.forEach((p, i) => {
        const px = areaX + 8 + p.t * pxPorT;
        const py = meioY - p.v * pxPorVel;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(areaX + areaW - 70, h - 24, 62, 20);
    ctx.fillStyle = COR_V; ctx.fillText('v(t)', areaX + areaW - 64, h - 14);
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = (estado === 'Pausado' || estado === 'Terminado') ? 0.85 : 1;
    // cena principal maior e o gráfico recessado (fundo escurecido) —
    // o movimento é o protagonista, o osciloscópio é apoio de leitura.
    const divisor = w * 0.58;
    desenharTrajetoria(0, divisor, h);
    ctx.fillStyle = 'rgba(6,10,18,0.22)'; ctx.fillRect(divisor, 0, w - divisor, h);
    ctx.strokeStyle = 'rgba(169,211,255,0.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(divisor, 0); ctx.lineTo(divisor, h); ctx.stroke();
    desenharOsciloscopio(divisor, w - divisor, h);
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  let raf = 0;
  function passo() {
    raf = requestAnimationFrame(passo);
    if (estado === 'Rodando' && !pausado && voo) {
      voo.t += 1 / 60;
      historico.push({ t: voo.t, v: vDe(voo.t) });
      trilha.push({ t: voo.t, x: xDe(voo.t) });
      while (trilha.length && voo.t - trilha[0].t > 1.2) trilha.shift(); // só os últimos ~1,2s
      painelQA.registrarPonto({ t: voo.t, x: xDe(voo.t), v: vDe(voo.t), arrasto: arrastoDe(voo.t) });
      if (voo.t >= voo.tFinal) {
        voo.t = voo.tFinal;
        estado = 'Terminado'; estadoEl.textContent = 'Terminado';
        dica.textContent = 'Pousou — R reinicia';
        painelQA.definirEstado('parado');
        painelQA.registrarPonto({ t: voo.t, x: xDe(voo.t), v: vDe(voo.t), arrasto: arrastoDe(voo.t) }, true);
      }
      atualizarMedidas();
    }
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
    painelQA.destruir();
    container.innerHTML = '';
  }

  return { destruir };
}
