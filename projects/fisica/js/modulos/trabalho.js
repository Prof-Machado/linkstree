// ============================================================
// FÍSICA — Mecânica · Trabalho e energia (cap. 6)
// F(x) piecewise-linear por 3-6 pontos arrastáveis (eixo F em vez
// de h, mesma mecânica de arrasto do trilho da montanha-russa).
// Trabalho = área sob a curva por trapézios — exata, pois F(x) é
// linear por trechos (Simpson seria complexidade sem ganho). Bloco
// sem atrito: a=F(x)/m, Euler semi-implícito (sem fórmula fechada
// pra F(x) arbitrário). Invariante: W_área(0→x)=ΔEc_medido(0→x).
// Módulo isolado: exporta `montar(container, utilidades)` (ESM) e
// as funções de física puras, testáveis sem DOM.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: F(x) PIECEWISE-LINEAR — avaliação e cruzamentos de sinal
// --------------------------------------------------------
// `pontos`: [{x,F}, ...] ordenados por x crescente, 3 a 6 pontos.
export function avaliarF(pontos, x) {
  const n = pontos.length;
  if (x <= pontos[0].x) return pontos[0].F;
  if (x >= pontos[n - 1].x) return pontos[n - 1].F;
  let i = 0;
  while (i < n - 2 && x > pontos[i + 1].x) i++;
  const p0 = pontos[i], p1 = pontos[i + 1];
  const t = (x - p0.x) / (p1.x - p0.x);
  return p0.F + (p1.F - p0.F) * t;
}

// x onde F muda de sinal (um por segmento que cruza zero por dentro,
// sem contar extremidades exatamente em zero) — pro marcador do eixo.
export function cruzamentosDeSinal(pontos) {
  const xs = [];
  for (let i = 0; i < pontos.length - 1; i++) {
    const a = pontos[i].F, b = pontos[i + 1].F;
    if (a === 0 || b === 0) continue; // toca zero na borda, não é cruzamento interno
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const t = -a / (b - a);
      xs.push(pontos[i].x + t * (pontos[i + 1].x - pontos[i].x));
    }
  }
  return xs;
}

// --------------------------------------------------------
// CAPÍTULO 02: TRABALHO POR TRAPÉZIOS — fonte da verdade (exata)
// --------------------------------------------------------
// ∫F dx entre xa e xb, quebrando em cada ponto de controle no meio
// do intervalo (cada trecho é reto, então o trapézio é exato, não
// uma aproximação — ao contrário da área sob uma curva qualquer).
export function trabalho(pontos, xa, xb) {
  if (xa === xb) return 0;
  const sinal = xb < xa ? -1 : 1;
  const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
  const xs = [x0];
  for (const p of pontos) if (p.x > x0 && p.x < x1) xs.push(p.x);
  xs.push(x1);
  xs.sort((a, b) => a - b);
  let w = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], b = xs[i + 1];
    const fa = avaliarF(pontos, a), fb = avaliarF(pontos, b);
    w += ((fa + fb) / 2) * (b - a);
  }
  return sinal * w;
}

// --------------------------------------------------------
// CAPÍTULO 03: PASSO NUMÉRICO — Euler semi-implícito (sem atrito)
// --------------------------------------------------------
// a=F(x)/m; velocidade atualizada antes da posição (simplético).
export function passoEuler(estado, pontos, m, dt) {
  const F = avaliarF(pontos, estado.x);
  const a = F / m;
  const v = estado.v + a * dt;
  const x = estado.x + v * dt;
  return { x, v, a, F };
}

export function energiaCinetica(m, v) { return 0.5 * m * v * v; }
export function potencia(F, v) { return F * v; }

// --------------------------------------------------------
// CAPÍTULO 04: PRESETS — Constante / Elástica / Do gráfico (6.7)
// --------------------------------------------------------
export function presetConstante() {
  return [{ x: 0, F: 3 }, { x: 8, F: 3 }];
}
// F=-kx é linear de ponta a ponta: 2 pontos reproduzem a reta inteira
// sem aproximação (Hooke já é "piecewise" com um trecho só).
export function presetElastica(k = 2) {
  return [{ x: -4, F: 4 * k }, { x: 4, F: -4 * k }];
}
// Números literais de 6.7: -2N em 0-2m, rampa até +2N em 4m,
// patamar até 6m, rampa a zero em 7m.
export function presetGrafico() {
  return [{ x: 0, F: -2 }, { x: 2, F: -2 }, { x: 4, F: 2 }, { x: 6, F: 2 }, { x: 7, F: 0 }];
}

// --------------------------------------------------------
// CAPÍTULO 05: AUTOTESTE (também chamado por tests/trabalho.test.mjs)
// --------------------------------------------------------
export function autoteste() {
  // W exato dos trechos do preset "do gráfico" (trapézios à mão)
  const g = presetGrafico();
  const w02 = trabalho(g, 0, 2), w24 = trabalho(g, 2, 4), w46 = trabalho(g, 4, 6), w67 = trabalho(g, 6, 7);
  const okTrechos = Math.abs(w02 - -4) < 1e-9 && Math.abs(w24 - 0) < 1e-9 && Math.abs(w46 - 4) < 1e-9 && Math.abs(w67 - 1) < 1e-9;
  console.assert(okTrechos, 'trabalho por trecho do preset "do gráfico" deveria ser -4,0,4,1');

  // invariante W_área(0→x)=ΔEc_medido(0→x), erro<1%, integrando por Euler
  const m = 1, dt = 0.0005;
  let estado = { x: 0, v: 1.5 };
  let okInvariante = true, piorErro = 0;
  for (let i = 0; i < 6000 && estado.x < 7; i++) {
    const ecAntes = energiaCinetica(m, estado.v);
    const r = passoEuler(estado, g, m, dt);
    estado = { x: r.x, v: r.v };
    if (estado.x >= 0 && estado.x <= 7) {
      const W = trabalho(g, 0, estado.x);
      const dEc = energiaCinetica(m, estado.v) - energiaCinetica(m, 1.5);
      const erroRel = Math.abs(W - dEc) / Math.max(1e-6, Math.abs(dEc), ecAntes);
      piorErro = Math.max(piorErro, erroRel);
    }
  }
  if (piorErro > 0.01) okInvariante = false;
  console.assert(okInvariante, 'W_área deveria bater com ΔEc medido (erro<1%), pior erro=' + piorErro);

  const cruz = cruzamentosDeSinal(g);
  const okCruz = cruz.length === 1 && Math.abs(cruz[0] - 3) < 1e-9;
  console.assert(okCruz, 'preset "do gráfico" deveria cruzar zero só em x=3, deu ' + JSON.stringify(cruz));

  return { okTrechos, okInvariante, piorErro, cruz };
}

// ============================================================
// CAPÍTULO 06: VISUAL — montar(container, utilidades)
// ============================================================
// Tudo isolado: nenhum outro módulo/arquivo é tocado. Usa só classes
// já existentes em system.css (lab-*/ds-*) e no style.css do projeto
// (fis-*). Nenhum CSS novo é necessário.
export function montar(container, _utilidades) {
  container.innerHTML =
    '<div class="lab-stage fis-cena" id="tbPalco">' +
      '<canvas id="tbTela" tabindex="0" role="img" aria-label="Gráfico de força por posição em cima e trilho do bloco embaixo. Arraste os pontos para mudar a força; setas ajustam o ponto selecionado; Enter lança."></canvas>' +
      '<p class="lab-hint" id="tbDica" aria-live="polite">Arraste os pontos do gráfico — Enter lança</p>' +
    '</div>' +
    '<aside class="lab-panel" aria-label="Controles e medidas — Trabalho e energia">' +
      '<section class="lab-card">' +
        '<h2>Força F(x)</h2>' +
        '<div class="lab-chips">' +
          '<button class="lab-chip" type="button" id="tbChipConst" aria-pressed="false">Constante</button>' +
          '<button class="lab-chip" type="button" id="tbChipElastica" aria-pressed="false">Elástica</button>' +
          '<button class="lab-chip" type="button" id="tbChipGrafico" aria-pressed="true">Do gráfico</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="tbV0">Velocidade inicial v₀</label><output id="tbOV0">1,5 m/s</output></div>' +
        '<input class="ds-range" id="tbV0" type="range" min="-10" max="10" step="0.1" value="1.5" aria-describedby="tbOV0">' +
        '<div class="lab-row"><label class="lab-key" for="tbM">Massa</label><output id="tbOM">1,0 kg</output></div>' +
        '<input class="ds-range" id="tbM" type="range" min="0.5" max="5" step="0.1" value="1" aria-describedby="tbOM">' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Leituras</h2>' +
        '<div class="lab-grid">' +
          '<div class="ds-stat"><p class="ds-stat-value" id="tbOV">0,0</p><p class="ds-stat-label">v (m/s)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="tbOF">0,0</p><p class="ds-stat-label">F (N)</p></div>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">P instantânea</span><output id="tbOP">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">P média</span><output id="tbOPMed">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">Estado</span><span class="fis-par"><output id="tbOEstado">Configurando</output><span class="ds-pill is-info" id="tbPEstado">Configurando</span></span></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Invariante: trabalho × ΔEc</h2>' +
        '<div class="lab-row"><span class="lab-key">W (área)</span><output id="tbOW">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">ΔEc (medido)</span><output id="tbOEc">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">erro</span><span class="fis-par"><output id="tbOErro">—</output><span class="ds-pill is-ok" id="tbPErro">Confere</span></span></div>' +
        '<p class="fis-rotulo">W(t) e ΔEc(t) sobrepostos</p>' +
        '<canvas class="fis-spark" id="tbSpE" role="img" aria-label="Gráfico de trabalho e energia cinética pelo tempo"></canvas>' +
        '<p class="fis-rotulo">W e ΔEc agora (barras)</p>' +
        '<canvas class="fis-spark" id="tbBar" role="img" aria-label="Barras de trabalho e energia cinética no instante atual"></canvas>' +
      '</section>' +
    '</aside>';

  // Layout responsivo (mesma receita de montanha-russa.js): sem isto
  // o painel transborda por baixo do palco, cortado pelo overflow:hidden.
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

  const palco = container.querySelector('#tbPalco');
  const tela = container.querySelector('#tbTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#tbDica');
  const chipConst = container.querySelector('#tbChipConst');
  const chipElastica = container.querySelector('#tbChipElastica');
  const chipGrafico = container.querySelector('#tbChipGrafico');
  const rV0 = container.querySelector('#tbV0');
  const oV0 = container.querySelector('#tbOV0');
  const rM = container.querySelector('#tbM');
  const oM = container.querySelector('#tbOM');
  const oV = container.querySelector('#tbOV');
  const oF = container.querySelector('#tbOF');
  const oP = container.querySelector('#tbOP');
  const oPMed = container.querySelector('#tbOPMed');
  const oEstado = container.querySelector('#tbOEstado');
  const pEstado = container.querySelector('#tbPEstado');
  const oW = container.querySelector('#tbOW');
  const oEc = container.querySelector('#tbOEc');
  const oErro = container.querySelector('#tbOErro');
  const pErro = container.querySelector('#tbPErro');
  const spE = container.querySelector('#tbSpE');
  const barE = container.querySelector('#tbBar');

  function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

  // ----------------------------------------------------------
  // CAPÍTULO 06.0: PAINEL PADRÃO (Rodar/Pausar/Parar + CSV) — peça
  // compartilhada; a física continua 100% nas funções abaixo (lancar/
  // reiniciar/alternarPausa/terminar), o painel só reflete o estado.
  // ----------------------------------------------------------
  const painelSim = montarPainelSimulacao(container.querySelector('.lab-panel'), {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'W', rotulo: 'W', unidade: 'J' },
      { chave: 'Ec', rotulo: 'ΔEc', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'W', cor: '#5e5ce6' }, { chave: 'Ec', cor: '#5aa8f5' }],
    nomeArquivo: 'trabalho-energia',
    aoRodar() { if (rodando && pausado) { alternarPausa(); return; } if (!rodando) lancar(); },
    aoPausar() { alternarPausa(); },
    aoParar() { reiniciar(); },
  });

  // ----------------------------------------------------------
  // CAPÍTULO 06.1: ESTADO DOS PONTOS E DA SIMULAÇÃO
  // ----------------------------------------------------------
  let pontos = presetGrafico();
  let v0 = parseFloat(rV0.value);
  let massa = parseFloat(rM.value);
  let pontoSelecionado = 0;

  let estadoUI = 'configurando'; // configurando | rodando | pausado | terminado
  let bloco = { x: 0, v: 0, a: 0, F: 0 };
  let xLancamento = 0;
  // Snapshot de v0/massa no instante do lançamento: o invariante usa só
  // estes valores (não os sliders ao vivo), senão arrastar um slider
  // depois de terminar recalcula ΔEc com o valor errado — contradição.
  let v0Lancamento = v0;
  let massaLancamento = massa;
  let tSim = 0;
  let sinalVAnterior = 1;
  const buf = { t: [], w: [], ec: [] };
  let rodando = false, pausado = false, terminando = 0;
  let mensagemFinal = '';

  function xMin() { return pontos[0].x; }
  function xMax() { return pontos[pontos.length - 1].x; }

  function trocarPreset(novosPontos) {
    pontos = novosPontos;
    pontoSelecionado = 0;
    reiniciar();
  }
  function marcarChip(ativo) {
    [chipConst, chipElastica, chipGrafico].forEach((c) => {
      c.classList.toggle('is-on', c === ativo);
      c.setAttribute('aria-pressed', String(c === ativo));
    });
  }

  function reiniciar() {
    rodando = false; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'configurando'; tSim = 0; sinalVAnterior = 1;
    xLancamento = Math.max(xMin(), Math.min(xMax(), xMin()));
    bloco = { x: xLancamento, v: 0, a: 0, F: avaliarF(pontos, xLancamento) };
    buf.t.length = 0; buf.w.length = 0; buf.ec.length = 0;
    painelSim.definirEstado('parado');
    atualizarLeituras();
    desenhar();
  }

  function lancar() {
    rodando = true; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'rodando'; tSim = 0; sinalVAnterior = Math.sign(v0) || 1;
    v0Lancamento = v0; massaLancamento = massa;
    xLancamento = Math.max(xMin(), Math.min(xMax(), xMin()));
    bloco = { x: xLancamento, v: v0, a: avaliarF(pontos, xLancamento) / massa, F: avaliarF(pontos, xLancamento) };
    buf.t.length = 0; buf.w.length = 0; buf.ec.length = 0;
    dica.textContent = 'Em movimento — Espaço pausa, R reinicia';
    painelSim.definirEstado('rodando');
    painelSim.registrarPonto({ t: 0, x: bloco.x, v: bloco.v, W: 0, Ec: 0 }, true);
  }

  function terminar(msg) {
    estadoUI = 'terminado'; rodando = false; mensagemFinal = msg;
    terminando = performance.now();
    dica.textContent = msg + ' — R reinicia';
    const W = trabalho(pontos, xLancamento, bloco.x);
    const dEc = energiaCinetica(massaLancamento, bloco.v) - energiaCinetica(massaLancamento, v0Lancamento);
    painelSim.registrarPonto({ t: tSim, x: bloco.x, v: bloco.v, W, Ec: dEc }, true);
    painelSim.definirEstado('parado');
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.2: FÍSICA POR QUADRO
  // ----------------------------------------------------------
  function passoFisica(dt) {
    const r = passoEuler(bloco, pontos, massa, dt);
    const sinalV = Math.sign(r.v) || sinalVAnterior;
    if (sinalV !== sinalVAnterior) {
      dica.textContent = 'Voltou — a força inverteu o movimento';
      sinalVAnterior = sinalV;
    }
    if (r.x < xMin()) { terminar('Saiu do intervalo (esquerda)'); return { ...r, x: xMin() }; }
    if (r.x > xMax()) { terminar('Saiu do intervalo (direita)'); return { ...r, x: xMax() }; }
    return r;
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.3: LEITURAS + INVARIANTE
  // ----------------------------------------------------------
  function atualizarLeituras() {
    oV0.textContent = fmt(v0, 1) + ' m/s';
    oM.textContent = fmt(massa, 1) + ' kg';
    oV.textContent = fmt(bloco.v, 1);
    oF.textContent = fmt(bloco.F, 1);

    const rotulos = { configurando: 'Configurando', rodando: 'Em movimento', pausado: 'Pausado', terminado: mensagemFinal || 'Terminado' };
    oEstado.textContent = rotulos[estadoUI];
    pEstado.className = 'ds-pill ' + (estadoUI === 'terminado' ? 'is-ok' : 'is-info');
    pEstado.textContent = rotulos[estadoUI];

    if (rodando || estadoUI === 'terminado') {
      const W = trabalho(pontos, xLancamento, bloco.x);
      const Ec0 = energiaCinetica(massaLancamento, v0Lancamento);
      const dEc = energiaCinetica(massaLancamento, bloco.v) - Ec0;
      const erro = Math.abs(W - dEc);
      // Escala de energia típica do cenário (não ΔEc, que pode ser ~0 por
      // simetria do movimento mesmo com erro absoluto pequeno): usa Ec0
      // no lançamento e a amplitude de W possível no trecho, com piso.
      const escala = Math.max(Ec0, Math.abs(trabalho(pontos, xMin(), xMax())), 0.05);
      const P = potencia(bloco.F, bloco.v);
      const Pmed = tSim > 1e-6 ? W / tSim : 0;
      oP.textContent = fmt(P, 1) + ' W';
      oPMed.textContent = fmt(Pmed, 1) + ' W';
      oW.textContent = fmt(W, 2) + ' J';
      oEc.textContent = fmt(dEc, 2) + ' J';
      oErro.textContent = fmt(erro, 4) + ' J';
      const ok = erro < 0.02 * escala;
      pErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else {
      oP.textContent = '—'; oPMed.textContent = '—';
      oW.textContent = '—'; oEc.textContent = '—'; oErro.textContent = '—';
      pErro.className = 'ds-pill is-ok'; pErro.textContent = 'Confere';
    }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.4: CONTROLES DO PAINEL
  // ----------------------------------------------------------
  rV0.addEventListener('input', () => { v0 = parseFloat(rV0.value); oV0.textContent = fmt(v0, 1) + ' m/s'; if (!rodando) desenhar(); });
  rM.addEventListener('input', () => { massa = parseFloat(rM.value); oM.textContent = fmt(massa, 1) + ' kg'; });
  chipConst.addEventListener('click', () => { marcarChip(chipConst); trocarPreset(presetConstante()); });
  chipElastica.addEventListener('click', () => { marcarChip(chipElastica); trocarPreset(presetElastica()); });
  chipGrafico.addEventListener('click', () => { marcarChip(chipGrafico); trocarPreset(presetGrafico()); });

  // ----------------------------------------------------------
  // CAPÍTULO 06.5: ARRASTAR PONTOS DO GRÁFICO (restrito à curva: só F, x fixo)
  // ----------------------------------------------------------
  const margemPx = 30;
  let escala = { w: 600, h: 320 };
  const faixaTopoFrac = 0.55; // fração da altura do palco pro gráfico F×x
  const pxPorMetroX = () => (escala.w - 2 * margemPx) / Math.max(1e-6, xMax() - xMin());
  const xParaPx = (x) => margemPx + (x - xMin()) * pxPorMetroX();
  const pxParaX = (px) => xMin() + (px - margemPx) / pxPorMetroX();
  function fMaxAtual() {
    let m = 1;
    pontos.forEach((p) => { if (Math.abs(p.F) > m) m = Math.abs(p.F); });
    return m * 1.25;
  }
  const topoY0 = () => 0;
  const topoAltura = () => escala.h * faixaTopoFrac;
  const baseY0 = () => topoAltura() + 24;
  const fParaPy = (F) => {
    const fMax = fMaxAtual();
    const meio = topoY0() + topoAltura() / 2;
    const pxPorF = (topoAltura() / 2 - 14) / fMax;
    return meio - F * pxPorF;
  };
  const pyParaF = (py) => {
    const fMax = fMaxAtual();
    const meio = topoY0() + topoAltura() / 2;
    const pxPorF = (topoAltura() / 2 - 14) / fMax;
    return (meio - py) / pxPorF;
  };

  let arrastandoIdx = -1;
  let fAntesDoArrasto = 0;

  function posicaoPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pontoMaisPerto(px, py) {
    let melhor = -1, melhorD = 20;
    pontos.forEach((p, i) => {
      const d = Math.hypot(px - xParaPx(p.x), py - fParaPy(p.F));
      if (d < melhorD) { melhorD = d; melhor = i; }
    });
    return melhor;
  }
  tela.addEventListener('pointerdown', (e) => {
    if (rodando) return;
    const p = posicaoPointer(e);
    const idx = pontoMaisPerto(p.x, p.y);
    if (idx < 0) return;
    arrastandoIdx = idx; pontoSelecionado = idx; fAntesDoArrasto = pontos[idx].F;
    tela.setPointerCapture(e.pointerId);
  });
  tela.addEventListener('pointermove', (e) => {
    if (arrastandoIdx < 0) return;
    const p = posicaoPointer(e);
    pontos[arrastandoIdx].F = pyParaF(p.y);
    desenhar();
  });
  function soltarArrasto() { arrastandoIdx = -1; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // ----------------------------------------------------------
  // CAPÍTULO 06.6: TECLADO (padrão comum do capítulo 0)
  // ----------------------------------------------------------
  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    estadoUI = pausado ? 'pausado' : 'rodando';
    painelSim.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  tela.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (rodando) return;
      const passo = e.shiftKey ? 2 : 0.5;
      const fMax = fMaxAtual();
      const p = pontos[pontoSelecionado];
      if (p) {
        p.F = Math.max(-fMax, Math.min(fMax, p.F + (e.key === 'ArrowUp' ? passo : -passo)));
        desenhar();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (rodando) return;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      pontoSelecionado = (pontoSelecionado + dir + pontos.length) % pontos.length;
      desenhar();
      e.preventDefault();
    } else if (e.key === 'Enter') {
      if (!rodando) lancar();
      e.preventDefault();
    } else if (e.key === ' ') {
      alternarPausa(); e.preventDefault();
    } else if (e.key === 'Escape') {
      if (arrastandoIdx >= 0) { pontos[arrastandoIdx].F = fAntesDoArrasto; arrastandoIdx = -1; desenhar(); }
      e.preventDefault();
    } else if (e.key.toLowerCase() === 'r') {
      reiniciar(); e.preventDefault();
    }
  });
  function teclaGlobal(e) {
    const alvo = document.activeElement;
    if (alvo === tela) return;
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName)) return;
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
  }
  window.addEventListener('keydown', teclaGlobal);

  // ----------------------------------------------------------
  // CAPÍTULO 06.7: DESENHO — gráfico F×x, área, bloco, vetores
  // ----------------------------------------------------------
  function seta(g, x1, y1, x2, y2, cor, espessura) {
    g.strokeStyle = cor; g.lineWidth = espessura; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1), abertura = 0.42, comp = 7;
    g.beginPath();
    g.moveTo(x2, y2); g.lineTo(x2 - comp * Math.cos(ang - abertura), y2 - comp * Math.sin(ang - abertura));
    g.moveTo(x2, y2); g.lineTo(x2 - comp * Math.cos(ang + abertura), y2 - comp * Math.sin(ang + abertura));
    g.stroke();
  }
  function rotulo(g, texto, x, y) {
    g.font = '600 11px -apple-system, system-ui, sans-serif';
    g.strokeStyle = 'rgba(10,17,28,0.75)'; g.lineWidth = 3; g.strokeText(texto, x, y);
    g.fillStyle = '#eef3f7'; g.fillText(texto, x, y);
  }

  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    escala = { w: w, h: h };
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenhar() {
    prepararTela();
    const w = escala.w;
    ctx.clearRect(0, 0, w, escala.h);

    // --- faixa de cima: gráfico F×x ---
    const yEixo = fParaPy(0);
    ctx.strokeStyle = 'rgba(169,211,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(margemPx, yEixo); ctx.lineTo(w - margemPx, yEixo); ctx.stroke();

    // área sombreada por trecho (verde se F>0, vermelho se F<0), do
    // início do domínio até a posição atual do bloco (ou tudo, parado)
    const xAteOnde = (rodando || estadoUI === 'terminado') ? bloco.x : xMax();
    for (let i = 0; i < pontos.length - 1; i++) {
      const a = Math.max(pontos[i].x, xMin()), b = Math.min(pontos[i + 1].x, xAteOnde);
      if (b <= a) continue;
      const fa = avaliarF(pontos, a), fb = avaliarF(pontos, b);
      const positivo = (fa + fb) >= 0;
      ctx.fillStyle = positivo ? 'rgba(111,224,196,0.28)' : 'rgba(255,69,58,0.22)';
      ctx.beginPath();
      ctx.moveTo(xParaPx(a), yEixo);
      ctx.lineTo(xParaPx(a), fParaPy(fa));
      ctx.lineTo(xParaPx(b), fParaPy(fb));
      ctx.lineTo(xParaPx(b), yEixo);
      ctx.closePath(); ctx.fill();
    }
    // borda da área acumulada pulsa sutilmente conforme o bloco avança —
    // liga palco↔painel (invariante W×ΔEc), só durante o movimento.
    if (rodando) {
      const pulso = 0.4 + 0.3 * Math.sin(tSim * 6);
      const pxBorda = xParaPx(xAteOnde);
      ctx.strokeStyle = 'rgba(234,244,255,' + pulso.toFixed(2) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pxBorda, topoY0()); ctx.lineTo(pxBorda, topoAltura()); ctx.stroke();
    }

    // curva F(x)
    ctx.strokeStyle = 'rgba(94,92,230,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    pontos.forEach((p, i) => {
      const px = xParaPx(p.x), py = fParaPy(p.F);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // marcador de cruzamento de sinal
    cruzamentosDeSinal(pontos).forEach((xc) => {
      const px = xParaPx(xc);
      ctx.strokeStyle = 'rgba(234,244,255,0.6)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(px, topoY0()); ctx.lineTo(px, topoAltura()); ctx.stroke(); ctx.setLineDash([]);
    });

    // pontos de controle — continuam visíveis durante `rodando`, só
    // esmaecidos (globalAlpha), em vez de sumir: são referência estável.
    ctx.globalAlpha = rodando ? 0.35 : 1;
    pontos.forEach((p, i) => {
      const px = xParaPx(p.x), py = fParaPy(p.F);
      ctx.beginPath(); ctx.arc(px, py, i === pontoSelecionado ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = i === pontoSelecionado ? '#5e5ce6' : 'rgba(234,244,255,0.85)';
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // vetor F no gráfico, na posição x do bloco
    if (rodando) {
      const px = xParaPx(bloco.x), py = fParaPy(0);
      if (Math.abs(bloco.F) > 0.05) {
        const refF = 5, Lpx = Math.max(12, Math.min(60, 18 * Math.pow(Math.abs(bloco.F) / refF, 1 / 3)));
        const py2 = py - Math.sign(bloco.F) * Lpx;
        seta(ctx, px, py, px, py2, '#5e5ce6', 1.4);
        rotulo(ctx, 'F = ' + fmt(bloco.F, 1) + ' N', px + 6, py2);
      }
    }

    // --- faixa de baixo: trilho reto do bloco ---
    const yBase = baseY0() + (escala.h - baseY0()) / 2;
    ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, yBase); ctx.lineTo(w - margemPx, yBase); ctx.stroke();

    if (rodando || estadoUI === 'terminado') {
      const px = xParaPx(bloco.x);
      // sombra de contato elíptica — ancora o bloco ao trilho (ponto 4)
      ctx.fillStyle = 'rgba(10,17,28,0.35)';
      ctx.beginPath(); ctx.ellipse(px, yBase + 7, 10, 3, 0, 0, Math.PI * 2); ctx.fill();
      const grad = ctx.createRadialGradient(px - 3, yBase - 3, 1, px, yBase, 9);
      grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, yBase, 9, 0, Math.PI * 2); ctx.fill();

      // vetor v (azul-aço), horizontal
      if (Math.abs(bloco.v) > 0.05) {
        const refV = 5, Lpx = Math.max(12, Math.min(60, 18 * Math.pow(Math.abs(bloco.v) / refV, 1 / 3)));
        const px2 = px + Math.sign(bloco.v) * Lpx;
        seta(ctx, px, yBase, px2, yBase, '#5aa8f5', 1.8);
        rotulo(ctx, 'v = ' + fmt(bloco.v, 1) + ' m/s', px2 + 6, yBase - 8);
      }
      // cursor do gráfico = o próprio bloco, mesma posição x (ponto 2)
      ctx.beginPath(); ctx.arc(px, yEixo, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#5aa8f5'; ctx.fill();
    }

    // legenda
    ctx.fillStyle = 'rgba(10,17,28,0.55)';
    ctx.fillRect(margemPx, escala.h - 24, 118, 18);
    ctx.font = '600 10px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#5e5ce6'; ctx.fillText('● F', margemPx + 6, escala.h - 11);
    ctx.fillStyle = '#5aa8f5'; ctx.fillText('● v', margemPx + 46, escala.h - 11);

    if (estadoUI === 'pausado') { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, w, escala.h); }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.8: SPARKLINE — W(t) e ΔEc(t) sobrepostos (ponto 3)
  // ----------------------------------------------------------
  function desenharSparkE() {
    const dpr = window.devicePixelRatio || 1;
    const w = spE.clientWidth, h = spE.clientHeight;
    if (spE.width !== Math.round(w * dpr) || spE.height !== Math.round(h * dpr)) { spE.width = Math.round(w * dpr); spE.height = Math.round(h * dpr); }
    const g = spE.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!buf.t.length) return;
    let vMin = 0, vMax = 0;
    buf.w.forEach((v) => { if (v < vMin) vMin = v; if (v > vMax) vMax = v; });
    buf.ec.forEach((v) => { if (v < vMin) vMin = v; if (v > vMax) vMax = v; });
    if (vMax - vMin < 1e-6) { vMax += 1; vMin -= 1; }
    const pad = (vMax - vMin) * 0.12; vMin -= pad; vMax += pad;
    const tMin = Math.max(0, tSim - 6);
    const px = (t) => ((t - tMin) / Math.max(1e-6, tSim - tMin)) * w;
    const py = (v) => h - ((v - vMin) / (vMax - vMin)) * h;
    // W=indigo (mesma cor do vetor F), ΔEc=steel (mesma cor do vetor v) —
    // cor fixa por grandeza em toda a sim, não mais verde/azul soltos.
    g.strokeStyle = 'rgba(94,92,230,0.9)'; g.lineWidth = 1.8;
    g.beginPath();
    for (let i = 0; i < buf.t.length; i++) { const x = px(buf.t[i]), y = py(buf.w[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(90,168,245,0.95)'; g.lineWidth = 1.4; g.setLineDash([4, 3]);
    g.beginPath();
    for (let i = 0; i < buf.t.length; i++) { const x = px(buf.t[i]), y = py(buf.ec[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke(); g.setLineDash([]);
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.8b: MINI-GRÁFICO DE BARRAS W×ΔEc — complementa a
  // sparkline (linha=histórico, barra=instante), melhoria 1 da spec.
  // Zero ao centro pra caber valores negativos. Mesmas cores de W/ΔEc.
  // ----------------------------------------------------------
  function desenharBarras() {
    const dpr = window.devicePixelRatio || 1;
    const w = barE.clientWidth, h = barE.clientHeight;
    if (barE.width !== Math.round(w * dpr) || barE.height !== Math.round(h * dpr)) { barE.width = Math.round(w * dpr); barE.height = Math.round(h * dpr); }
    const g = barE.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const Wagora = buf.w.length ? buf.w[buf.w.length - 1] : 0;
    const ECagora = buf.ec.length ? buf.ec[buf.ec.length - 1] : 0;
    const escalaBar = Math.max(Math.abs(Wagora), Math.abs(ECagora), 0.05) * 1.2;
    const meioY = h / 2;
    const pxPorValor = (h / 2 - 4) / escalaBar;
    g.strokeStyle = 'rgba(169,211,255,0.2)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, meioY); g.lineTo(w, meioY); g.stroke();
    const larguraBarra = Math.min(28, w * 0.22);
    const xW = w * 0.35, xEc = w * 0.65;
    g.fillStyle = 'rgba(94,92,230,0.85)';
    g.fillRect(xW - larguraBarra / 2, Math.min(meioY, meioY - Wagora * pxPorValor), larguraBarra, Math.abs(Wagora * pxPorValor));
    g.fillStyle = 'rgba(90,168,245,0.85)';
    g.fillRect(xEc - larguraBarra / 2, Math.min(meioY, meioY - ECagora * pxPorValor), larguraBarra, Math.abs(ECagora * pxPorValor));
  }

  // ----------------------------------------------------------
  // CAPÍTULO 06.9: LOOP DE ANIMAÇÃO
  // ----------------------------------------------------------
  let raf = 0, ultimo = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = (agora - ultimo) / 1000; ultimo = agora;
    dt = Math.min(dt, 0.02);

    if (rodando && !pausado) {
      bloco = passoFisica(dt);
      tSim += dt;
      const W = trabalho(pontos, xLancamento, bloco.x);
      const dEc = energiaCinetica(massaLancamento, bloco.v) - energiaCinetica(massaLancamento, v0Lancamento);
      buf.t.push(tSim); buf.w.push(W); buf.ec.push(dEc);
      while (buf.t.length && buf.t[0] < tSim - 6) { buf.t.shift(); buf.w.shift(); buf.ec.shift(); }
      painelSim.registrarPonto({ t: tSim, x: bloco.x, v: bloco.v, W, Ec: dEc });
    } else if (estadoUI === 'terminado' && terminando && performance.now() - terminando > 400) {
      terminando = 0; // contagem final encerrada (~400ms, padrão comum)
    }

    atualizarLeituras();
    desenhar();
    desenharSparkE();
    desenharBarras();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  });

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);
  ajustarLayout();

  reiniciar();
  raf = requestAnimationFrame(passo);

  // ----------------------------------------------------------
  // CAPÍTULO 06.10: DESMONTAGEM
  // ----------------------------------------------------------
  return {
    destruir() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', teclaGlobal);
      container.innerHTML = '';
    }
  };
}
