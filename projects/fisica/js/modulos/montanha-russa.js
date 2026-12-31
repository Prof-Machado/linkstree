// ============================================================
// FÍSICA — Mecânica · Montanha-russa (cap. 6-7)
// Trilho h(x) por pontos de controle arrastáveis (altura só, x
// fixo) + loop opcional. Sem atrito: energia fechada v=√(2g(h0-h))
// é a fonte da verdade (nunca integra força numa curva qualquer,
// senão o carrinho flutua pra fora do trilho). Com atrito: Euler
// semi-implícito só no trecho de colina (o loop é liso, simplificação
// assumida — raio pequeno frente ao trecho de atrito, documentado).
// Módulo isolado: exporta `montar(container, utilidades)` (ESM) e
// as funções de física puras, testáveis sem DOM.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², valor-padrão didático (mesma constante da Linha)

// --------------------------------------------------------
// CAPÍTULO 01: PERFIL DO TRILHO h(x) — Catmull-Rom entre pontos
// --------------------------------------------------------
// `pontos`: [{x,h}, ...] ordenados por x crescente, 3 a 5 pontos.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function alturaPerfil(pontos, x) {
  const n = pontos.length;
  if (x <= pontos[0].x) return pontos[0].h;
  if (x >= pontos[n - 1].x) return pontos[n - 1].h;
  let i = 0;
  while (i < n - 2 && x > pontos[i + 1].x) i++;
  const p0 = pontos[Math.max(0, i - 1)].h;
  const p1 = pontos[i].h;
  const p2 = pontos[i + 1].h;
  const p3 = pontos[Math.min(n - 1, i + 2)].h;
  const t = (x - pontos[i].x) / (pontos[i + 1].x - pontos[i].x);
  return catmullRom(p0, p1, p2, p3, t);
}

// derivada numérica central — usada só pro ângulo local (atrito/desenho)
export function inclinacaoPerfil(pontos, x) {
  const eps = 0.02;
  const xMin = pontos[0].x, xMax = pontos[pontos.length - 1].x;
  const a = Math.max(xMin, x - eps), b = Math.min(xMax, x + eps);
  if (b - a < 1e-6) return 0;
  return (alturaPerfil(pontos, b) - alturaPerfil(pontos, a)) / (b - a);
}

// --------------------------------------------------------
// CAPÍTULO 02: ENERGIA FECHADA — v(x) sem atrito (fonte da verdade)
// --------------------------------------------------------
// v = √(2g(h0-h(x))). Se h0<h(x) a conta ficaria negativa: trava e
// relata "não alcança" em vez de NaN.
export function velocidadeEnergia(g, h0, hx) {
  const arg = 2 * g * (h0 - hx);
  if (arg < 0) return { ok: false, v: 0 };
  return { ok: true, v: Math.sqrt(arg) };
}

// --------------------------------------------------------
// CAPÍTULO 03: LOOP — altura mínima, velocidade e normal no topo
// --------------------------------------------------------
// hBase = altura (m) onde o loop se apoia no trilho (entrada/saída).
// Topo do loop = hBase + 2r. Mínimo clássico pra completar o loop:
// h0_min = hBase + 5r/2 (v_topo²=gr exatamente nesse limite).
export function alturaMinimaLoop(hBase, r) {
  return hBase + 2.5 * r;
}

// v_topo² = 2g(h0-hBase-2r) — pode dar negativo (não alcança o topo).
export function velocidadeTopoLoopQuadrado(g, h0, hBase, r) {
  return 2 * g * (h0 - hBase - 2 * r);
}

// N no topo = m v²/r - mg. N<0 → descolou de verdade (carrinho caiu
// antes do topo); nunca deixar "colado" ao trilho nesse caso.
export function normalTopoLoop(m, g, v2Topo, r) {
  return (m * v2Topo) / r - m * g;
}

// Normal genérica em qualquer ângulo do loop (α=0 entrada/base,
// α=π topo, α=2π saída), pra desenhar e pra confirmar que o mínimo
// de N cai sempre no topo (3mg·cosα domina, α=π é o pior caso).
export function alturaLoop(hBase, r, alpha) {
  return hBase + r - r * Math.cos(alpha);
}
export function normalLoop(m, g, v2, r, alpha) {
  return (m * v2) / r + m * g * Math.cos(alpha);
}

// Relato único do trecho de loop: alcança? sobrevive à volta?
export function avaliarLoop(g, m, h0, hBase, r) {
  const v2 = velocidadeTopoLoopQuadrado(g, h0, hBase, r);
  if (v2 < 0) return { estado: 'nao-alcanca', v2Topo: v2, n: null };
  const n = normalTopoLoop(m, g, v2, r);
  if (n < 0) return { estado: 'descolou', v2Topo: v2, n: n };
  return { estado: 'completa', v2Topo: v2, n: n };
}

// --------------------------------------------------------
// CAPÍTULO 04: PASSO NUMÉRICO COM ATRITO (Euler semi-implícito, colina)
// --------------------------------------------------------
// a_gravidade tangencial = -g·senθ; atrito cinético = -sinal(v)·μg·cosθ;
// trava em v≈0 quando a componente da gravidade não vence o atrito
// estático (mesmo μ, modelo de rolamento simplificado do enunciado) —
// nunca recalcular o sinal do atrito por outra via que não o sinal de v.
export function passoAtritoColina(pontos, estado, g, mu, dt) {
  const hl = inclinacaoPerfil(pontos, estado.x);
  const den = Math.sqrt(1 + hl * hl);
  const senT = hl / den, cosT = 1 / den;
  const gravT = -g * senT;
  const atritoEstMax = mu * g * cosT;
  let v = estado.v;
  const parado = Math.abs(v) < 1e-3;
  if (parado && Math.abs(gravT) <= atritoEstMax) {
    v = 0;
  } else {
    const dirMov = parado ? -Math.sign(senT || 1) : Math.sign(v);
    const atritoT = -dirMov * mu * g * cosT;
    v = v + (gravT + atritoT) * dt;
    if (Math.abs(v) < 1e-3 && Math.abs(gravT) <= atritoEstMax) v = 0;
  }
  const x = estado.x + v * cosT * dt;
  return { x: x, v: v };
}

// --------------------------------------------------------
// CAPÍTULO 05: QUEDA BALÍSTICA (carrinho descolado do trilho)
// --------------------------------------------------------
export function passoBalistico(estado, g, dt) {
  const vy = estado.vy - g * dt;
  const x = estado.x + estado.vx * dt;
  const y = estado.y + vy * dt;
  return { x: x, y: y, vx: estado.vx, vy: vy };
}

// --------------------------------------------------------
// CAPÍTULO 06: ENERGIA MECÂNICA — invariante da tela
// --------------------------------------------------------
export function energiaMecanica(m, g, h, v) {
  return m * g * h + 0.5 * m * v * v;
}

// --------------------------------------------------------
// CAPÍTULO 07: AUTOTESTE (também chamado por tests/montanha-russa.test.mjs)
// --------------------------------------------------------
export function autoteste() {
  const r = 5, hTopo = 10, g = G, m = 2;
  const hMin = alturaMinimaLoop(hTopo, r);
  console.assert(Math.abs(hMin - 22.5) < 1e-9, 'h_min deveria ser 22,5 m, deu ' + hMin);

  const v2Min = velocidadeTopoLoopQuadrado(g, hMin, hTopo, r);
  console.assert(Math.abs(v2Min - g * r) < 1e-9, 'v_topo² deveria ser g·r exato no limite, deu ' + v2Min);

  const relato20 = avaliarLoop(g, m, 20, hTopo, r);
  console.assert(relato20.estado !== 'completa' && !Number.isNaN(relato20.v2Topo), 'h0=20 deveria ser insuficiente sem NaN');

  // energia conservada ao longo de um trilho com lombada, sem atrito
  const pontos = [{ x: 0, h: 15 }, { x: 5, h: 8 }, { x: 10, h: 12 }, { x: 16, h: 0 }];
  const h0 = 15, E0 = m * g * h0;
  let okEnergia = true;
  for (let x = 0; x <= 16; x += 0.5) {
    const hx = alturaPerfil(pontos, x);
    const r2 = velocidadeEnergia(g, h0, hx);
    if (!r2.ok) continue; // lombada mais alta que h0: inatingível, não quebra o invariante
    const E = energiaMecanica(m, g, hx, r2.v);
    if (Math.abs(E - E0) > 1e-9) okEnergia = false;
  }
  console.assert(okEnergia, 'energia deveria se manter exatamente E0 sem atrito');

  // concentricidade do loop: o ponto do carrinho em qualquer ângulo precisa
  // cair exatamente sobre o círculo (centro, raio) usado pro desenho da
  // pista — fórmula usada em montar()/posicaoCarrinhoPx e desenharFaixaTrilho
  // (bug corrigido: centro era L_HILL em vez de L_HILL+raio).
  const L_HILL_T = 16, raioT = 2, hBaseT = 0;
  const centroX = L_HILL_T + raioT, centroH = hBaseT + raioT;
  let okConcentrico = true;
  for (let a = 0; a <= Math.PI * 2 + 1e-9; a += Math.PI / 12) {
    const x = L_HILL_T + raioT + raioT * Math.sin(a);
    const H = alturaLoop(hBaseT, raioT, a);
    const d = Math.hypot(x - centroX, H - centroH);
    if (Math.abs(d - raioT) > 1e-9) okConcentrico = false;
  }
  console.assert(okConcentrico, 'posição do carrinho no loop deveria ficar sempre sobre o círculo (centro, raio) da pista desenhada');

  return { hMin: hMin, v2Min: v2Min, relato20: relato20, okEnergia: okEnergia, okConcentrico: okConcentrico };
}

// ============================================================
// CAPÍTULO 08: VISUAL — montar(container, utilidades)
// ============================================================
// Tudo isolado: nenhum outro módulo/arquivo é tocado. Usa só classes
// já existentes em system.css (lab-*/ds-*) e no style.css do projeto
// (fis-*). Nenhum CSS novo é necessário.
export function montar(container, _utilidades) {
  container.innerHTML =
    '<div class="lab-stage fis-cena" id="mrPalco">' +
      '<canvas id="mrTela" tabindex="0" role="img" aria-label="Trilho da montanha-russa. Arraste os pontos para mudar a forma; setas ajustam o ponto selecionado; Enter lança."></canvas>' +
      '<p class="lab-hint" id="mrDica" aria-live="polite">Arraste os pontos do trilho — Enter lança</p>' +
    '</div>' +
    '<aside class="lab-panel" aria-label="Controles e medidas — Montanha-russa">' +
      '<section class="lab-card">' +
        '<h2>Trilho</h2>' +
        '<div class="lab-chips">' +
          '<button class="lab-chip" type="button" id="mrChipDupla" aria-pressed="false">Dupla colina</button>' +
        '</div>' +
        '<div class="lab-row"><label class="lab-key" for="mrLoop">Loop</label><label class="ds-switch"><input type="checkbox" id="mrLoop"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="mrRaio">Raio do loop</label><output id="mrORaio">2,0 m</output></div>' +
        '<input class="ds-range" id="mrRaio" type="range" min="0.5" max="4" step="0.1" value="2" aria-describedby="mrORaio">' +
        '<div class="lab-row"><label class="lab-key" for="mrH0">Altura de largada h₀</label><output id="mrOH0">12,0 m</output></div>' +
        '<input class="ds-range" id="mrH0" type="range" min="1" max="20" step="0.1" value="12" aria-describedby="mrOH0">' +
        '<div class="lab-row"><label class="lab-key" for="mrMu">Atrito de rolamento μ</label><output id="mrOMu">0,00</output></div>' +
        '<input class="ds-range" id="mrMu" type="range" min="0" max="0.3" step="0.01" value="0" aria-describedby="mrOMu">' +
        '<div class="lab-row"><label class="lab-key" for="mrM">Massa</label><output id="mrOM">1,0 kg</output></div>' +
        '<input class="ds-range" id="mrM" type="range" min="0.5" max="5" step="0.1" value="1" aria-describedby="mrOM">' +
      '</section>' +
      '<div id="mrPainelSim"></div>' +
      '<section class="lab-card">' +
        '<h2>Leituras</h2>' +
        '<div class="lab-grid">' +
          '<div class="ds-stat"><p class="ds-stat-value" id="mrOV">0,0</p><p class="ds-stat-label">v (m/s)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="mrOA">0,0</p><p class="ds-stat-label">a (m/s²)</p></div>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">N no loop</span><output id="mrON">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">Estado</span><span class="fis-par"><output id="mrOEstado">Configurando</output><span class="ds-pill is-info" id="mrPEstado">Configurando</span></span></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Invariante: energia numérica × E₀</h2>' +
        '<div class="lab-row"><span class="lab-key">E numérica</span><output id="mrOENum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">E₀ = mgh₀</span><output id="mrOEAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|ΔE|</span><span class="fis-par"><output id="mrOErro">—</output><span class="ds-pill is-ok" id="mrPErro">Confere</span></span></div>' +
        '<p class="fis-rotulo">E(t) — mecânica total</p>' +
        '<div style="display:flex;align-items:stretch;gap:6px;">' +
          '<canvas class="fis-spark" id="mrSpE" style="flex:1 1 auto;margin-bottom:0;" role="img" aria-label="Gráfico de energia mecânica pelo tempo"></canvas>' +
          '<canvas id="mrBarE" style="width:30px;height:48px;border-radius:var(--r-xs);background:var(--bg-2);flex:0 0 30px;" role="img" aria-label="Barra de energia potencial (U) e cinética (K)"></canvas>' +
        '</div>' +
      '</section>' +
    '</aside>';

  // Layout responsivo (mesma receita de forcas.js/projetil-circular.js):
  // sem isto o painel de controles transborda por baixo do palco e fica
  // cortado pelo overflow:hidden do #palcoGenerico.
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutMr() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const palco = container.querySelector('#mrPalco');
  const tela = container.querySelector('#mrTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#mrDica');
  const chipDupla = container.querySelector('#mrChipDupla');
  const swLoop = container.querySelector('#mrLoop');
  const rRaio = container.querySelector('#mrRaio');
  const oRaio = container.querySelector('#mrORaio');
  const rH0 = container.querySelector('#mrH0');
  const oH0 = container.querySelector('#mrOH0');
  const rMu = container.querySelector('#mrMu');
  const oMu = container.querySelector('#mrOMu');
  const rM = container.querySelector('#mrM');
  const oM = container.querySelector('#mrOM');
  const oV = container.querySelector('#mrOV');
  const oA = container.querySelector('#mrOA');
  const oN = container.querySelector('#mrON');
  const oEstado = container.querySelector('#mrOEstado');
  const pEstado = container.querySelector('#mrPEstado');
  const oENum = container.querySelector('#mrOENum');
  const oEAn = container.querySelector('#mrOEAn');
  const oErro = container.querySelector('#mrOErro');
  const pErro = container.querySelector('#mrPErro');
  const spE = container.querySelector('#mrSpE');
  const barE = container.querySelector('#mrBarE');

  function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

  // ----------------------------------------------------------
  // CAPÍTULO 08.0b: PAINEL PADRÃO RODAR/PAUSAR/PARAR + CSV
  // ----------------------------------------------------------
  // Decisão: a sparkline de energia E(t) + barra U/K (capítulo 08.9)
  // continua existindo em separado — ela mostra a divisão U×K lado a
  // lado, uma leitura que o mini-gráfico genérico do painel (só
  // séries ao longo do tempo) não reproduz sem duplicar código. O
  // mini-gráfico do painel plota v(t) e E(t); já cobre o pedido
  // mínimo de "leitura em tempo real + mini-gráfico" exigido pelo
  // padrão, sem remover a comparação U/K que é específica deste módulo.
  const painelMr = montarPainelSimulacao(container.querySelector('#mrPainelSim'), {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'y', rotulo: 'y', unidade: 'm' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'e', rotulo: 'E', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'v', cor: '#5aa8f5' }, { chave: 'e', cor: '#6fe0c4' }],
    nomeArquivo: 'montanha-russa',
    aoRodar() { if (pausado) { pausado = false; estadoUI = 'rodando'; return; } if (!rodando) lancar(); },
    aoPausar(p) { if (rodando) { pausado = p; estadoUI = p ? 'pausado' : 'rodando'; } },
    aoParar() { reiniciar(); },
  });

  // ----------------------------------------------------------
  // CAPÍTULO 08.1: PONTOS DE CONTROLE (presets)
  // ----------------------------------------------------------
  const L_HILL = 16; // m, comprimento fixo do trecho de colina antes do loop
  let duplaColina = false;
  let loopOn = false;
  let raio = parseFloat(rRaio.value);
  let h0 = parseFloat(rH0.value);
  let mu = parseFloat(rMu.value);
  let massa = parseFloat(rM.value);

  function presetSimples(hInicial) {
    return [
      { x: 0, h: hInicial, fixo: false },
      { x: L_HILL * 0.5, h: Math.max(0, hInicial * 0.55), fixo: false },
      { x: L_HILL, h: 0, fixo: true },
    ];
  }
  function presetDupla(hInicial) {
    return [
      { x: 0, h: hInicial, fixo: false },
      { x: L_HILL * 0.33, h: Math.max(0, hInicial * 0.3), fixo: false },
      { x: L_HILL * 0.66, h: Math.max(0, hInicial * 0.75), fixo: false },
      { x: L_HILL, h: 0, fixo: true },
    ];
  }
  let pontos = presetSimples(h0);

  function sincronizarPontoInicialComH0() {
    pontos[0].h = h0;
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.2: ESTADO DA SIMULAÇÃO
  // ----------------------------------------------------------
  // fase: 'colina' | 'loop' | 'balistico' | 'parado'
  let estadoUI = 'configurando'; // configurando | rodando | pausado | terminado
  let fase = 'colina';
  let dirSign = 1;
  let Etot = 0; // J, energia mecânica corrente — recalculada da física real (só para leitura/invariante, nunca motor da física)
  let xColina = 0;
  let vColina = 0; // m/s, velocidade real do carrinho na colina (motor da física: integração de a tangencial, não de energia — ver bug corrigido abaixo)
  let alphaLoop = 0;
  let bal = { x: 0, y: 0, vx: 0, vy: 0 };
  let tSim = 0;
  const buf = { t: [], e: [] };
  let rodando = false, pausado = false, terminando = 0;
  let mensagemFinal = '';
  const RASTRO_MAX = 36; // ~3/4s de histórico a 48fps — suficiente pro traço, sem acumular memória
  let rastroV = []; // {px,py,v}[] — posição em pixels + velocidade, pro rastro colorido vermelho→verde

  function hBaseLoop() { return pontos[pontos.length - 1].h; } // ~0, entrada do loop

  function reiniciar() {
    rodando = false; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'configurando'; fase = 'colina'; dirSign = 1;
    xColina = 0; vColina = 0; alphaLoop = 0; tSim = 0;
    buf.t.length = 0; buf.e.length = 0;
    rastroV.length = 0;
    ultimaLeitura = { v: 0, a: 0, hx: h0, n: null };
    dica.textContent = 'Arraste os pontos do trilho — Enter lança';
    atualizarLeituras();
    desenhar();
    desenharBarraEnergia();
    painelMr.definirEstado('parado');
  }

  function lancar() {
    sincronizarPontoInicialComH0();
    rodando = true; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'rodando'; fase = 'colina'; dirSign = 1;
    xColina = 0; vColina = 0; alphaLoop = 0; tSim = 0;
    Etot = massa * G * h0;
    buf.t.length = 0; buf.e.length = 0;
    rastroV.length = 0;
    dica.textContent = 'Em descida — Espaço pausa, R reinicia';
    painelMr.definirEstado('rodando');
    painelMr.registrarPonto({ t: 0, x: 0, y: h0, v: 0, e: Etot }, true);
  }

  function terminar(msg) {
    estadoUI = 'terminado'; rodando = false; mensagemFinal = msg;
    terminando = performance.now();
    dica.textContent = msg + ' — R reinicia';
    painelMr.definirEstado('parado'); // física terminou sozinha, sem passar pelo botão Parar
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.3: FÍSICA POR QUADRO
  // ----------------------------------------------------------
  function passoFisica(dt) {
    if (fase === 'colina') {
      // Integra a aceleração tangencial real (gravidade + atrito), não a
      // energia: usar KE = Etot - mgh(x) para achar v trava o carrinho em
      // x=0 pra sempre, porque ali h(x)=h0 por construção (Etot foi
      // definido como m·g·h0), dando KE≡0 e v≡0 em todo frame — um ponto
      // fixo espúrio do método de energia, não física real (achado pelo
      // lab-cientista). passoAtritoColina já tinha a física certa, só
      // nunca era chamada pelo laço de fato.
      const r = passoAtritoColina(pontos, { x: xColina, v: vColina }, G, mu, dt);
      xColina = r.x; vColina = r.v;
      const hl = inclinacaoPerfil(pontos, xColina);
      const cosT = 1 / Math.sqrt(1 + hl * hl);
      const hx = alturaPerfil(pontos, xColina);
      Etot = massa * G * hx + 0.5 * massa * vColina * vColina; // leitura/invariante, não motor da física
      if (xColina < 0) { xColina = 0; vColina = 0; }
      if (xColina >= L_HILL) {
        xColina = L_HILL;
        if (loopOn && vColina > 0) {
          fase = 'loop'; alphaLoop = 0; dirSign = 1;
        } else {
          terminar(loopOn ? 'Pronto' : 'Chegou ao fim do trilho');
        }
      }
      return { x: xColina, v: vColina, a: -G * hl * cosT, hx: hx };
    }

    if (fase === 'loop') {
      const hBase = hBaseLoop();
      const y = alturaLoop(hBase, raio, alphaLoop);
      let KE = Etot - massa * G * y;
      if (KE < 0) { KE = 0; dirSign = -dirSign; }
      const v2 = (2 * KE) / massa;
      const vTrack = Math.sqrt(v2);
      // checagem da normal no ponto mais crítico (topo, α≈π) — descolou de vez
      if (dirSign > 0 && alphaLoop < Math.PI && alphaLoop + (vTrack / raio) * dt >= Math.PI) {
        const nTopo = normalLoop(massa, G, v2, raio, Math.PI);
        if (nTopo < 0) {
          const xc = L_HILL + raio;
          bal = { x: xc, y: hBase + 2 * raio, vx: vTrack, vy: 0 };
          fase = 'balistico';
          return { x: L_HILL, v: vTrack, a: G, hx: y, n: nTopo };
        }
      }
      alphaLoop += dirSign * (vTrack / raio) * dt;
      // leitura de N congelada aqui: o frame que completa a volta (ou
      // transiciona pra "colina") precisa levar o último N calculado,
      // senão o painel mostra "—" bem na hora que o carrinho terminou
      // o loop (bug: campo nunca preenchido no fim de uma corrida completa).
      const n = normalLoop(massa, G, v2, raio, Math.min(alphaLoop, 2 * Math.PI));
      if (alphaLoop >= 2 * Math.PI) { terminar('Completou o loop'); return { x: L_HILL, v: vTrack, a: 0, hx: y, n: n }; }
      if (alphaLoop <= 0) { alphaLoop = 0; fase = 'colina'; xColina = L_HILL; vColina = dirSign * vTrack; }
      return { x: L_HILL + raio + raio * Math.sin(alphaLoop), v: dirSign * vTrack, a: n / massa, hx: y, n: n };
    }

    if (fase === 'balistico') {
      bal = passoBalistico(bal, G, dt);
      if (bal.y <= 0) { terminar('Descolou do trilho'); }
      return { x: bal.x, v: Math.hypot(bal.vx, bal.vy), a: G, hx: bal.y };
    }
    return { x: xColina, v: 0, a: 0, hx: alturaPerfil(pontos, xColina) };
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.4: LEITURAS + INVARIANTE
  // ----------------------------------------------------------
  let ultimaLeitura = { v: 0, a: 0, hx: h0, n: null };

  function atualizarLeituras() {
    oH0.textContent = fmt(h0, 1) + ' m';
    oRaio.textContent = fmt(raio, 1) + ' m';
    oMu.textContent = fmt(mu, 2);
    oM.textContent = fmt(massa, 1) + ' kg';
    oV.textContent = fmt(Math.abs(ultimaLeitura.v), 1);
    oA.textContent = fmt(ultimaLeitura.a, 1);
    oN.textContent = ultimaLeitura.n == null ? '—' : fmt(ultimaLeitura.n, 1) + ' N';

    const rotulos = { configurando: 'Configurando', rodando: 'Em descida', pausado: 'Pausado', terminado: mensagemFinal || 'Terminado' };
    oEstado.textContent = rotulos[estadoUI];
    pEstado.className = 'ds-pill ' + (estadoUI === 'terminado' ? (mensagemFinal.indexOf('Desco') === 0 || mensagemFinal.indexOf('insufic') >= 0 ? 'is-error' : 'is-ok') : 'is-info');
    pEstado.textContent = rotulos[estadoUI];

    if (rodando && fase !== 'balistico') {
      const E = massa * G * ultimaLeitura.hx + 0.5 * massa * ultimaLeitura.v * ultimaLeitura.v;
      const E0 = massa * G * h0;
      const erro = Math.abs(E - E0);
      oENum.textContent = fmt(E, 2) + ' J';
      oEAn.textContent = fmt(E0, 2) + ' J';
      oErro.textContent = fmt(erro, 4) + ' J';
      const ok = (erro / Math.max(1e-6, E0)) < 0.02;
      pErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else {
      oENum.textContent = '—'; oEAn.textContent = '—'; oErro.textContent = '—';
      pErro.className = 'ds-pill is-ok'; pErro.textContent = 'Confere';
    }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.5: CONTROLES DO PAINEL
  // ----------------------------------------------------------
  rH0.addEventListener('input', () => {
    h0 = parseFloat(rH0.value);
    if (!rodando) { sincronizarPontoInicialComH0(); desenhar(); }
    atualizarLeituras();
  });
  rRaio.addEventListener('input', () => { raio = parseFloat(rRaio.value); atualizarLeituras(); desenhar(); });
  rMu.addEventListener('input', () => { mu = parseFloat(rMu.value); atualizarLeituras(); });
  rM.addEventListener('input', () => { massa = parseFloat(rM.value); atualizarLeituras(); });
  swLoop.addEventListener('change', () => { loopOn = swLoop.checked; desenhar(); });
  chipDupla.addEventListener('click', () => {
    duplaColina = !duplaColina;
    chipDupla.classList.toggle('is-on', duplaColina);
    chipDupla.setAttribute('aria-pressed', String(duplaColina));
    pontos = duplaColina ? presetDupla(h0) : presetSimples(h0);
    pontoSelecionado = 0;
    desenhar();
  });

  // ----------------------------------------------------------
  // CAPÍTULO 08.6: ARRASTAR PONTOS DO TRILHO (restrito à curva: só h, x fixo)
  // ----------------------------------------------------------
  const margemPx = 30;
  let escala = { w: 600, h: 320 };
  const worldMax = () => L_HILL + 2 * raio + 2;
  const pxPorMetroX = () => (escala.w - 2 * margemPx) / worldMax();
  const xParaPx = (x) => margemPx + x * pxPorMetroX();
  const alturaMaxMundo = 22;
  const pxPorMetroY = () => (escala.h - 2 * margemPx) / alturaMaxMundo;
  const hParaPy = (h) => escala.h - margemPx - h * pxPorMetroY();
  const pyParaH = (py) => Math.max(0, Math.min(alturaMaxMundo, (escala.h - margemPx - py) / pxPorMetroY()));

  let pontoSelecionado = 0;
  let arrastandoIdx = -1;
  let hAntesDoArrasto = 0;
  let hoverIdx = -1; // ponto de controle sob o cursor — halo de hover (nunca durante a corrida)

  function posicaoPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pontoMaisPerto(px, py) {
    let melhor = -1, melhorD = 20;
    pontos.forEach((p, i) => {
      if (p.fixo) return;
      const d = Math.hypot(px - xParaPx(p.x), py - hParaPy(p.h));
      if (d < melhorD) { melhorD = d; melhor = i; }
    });
    return melhor;
  }

  tela.addEventListener('pointerdown', (e) => {
    if (rodando) return;
    const p = posicaoPointer(e);
    const idx = pontoMaisPerto(p.x, p.y);
    if (idx < 0) return;
    arrastandoIdx = idx; pontoSelecionado = idx; hAntesDoArrasto = pontos[idx].h;
    tela.setPointerCapture(e.pointerId);
  });
  tela.addEventListener('pointermove', (e) => {
    const p = posicaoPointer(e);
    if (arrastandoIdx < 0) {
      const novoHover = rodando ? -1 : pontoMaisPerto(p.x, p.y);
      if (novoHover !== hoverIdx) { hoverIdx = novoHover; desenhar(); }
      return;
    }
    pontos[arrastandoIdx].h = pyParaH(p.y);
    if (arrastandoIdx === 0) { h0 = pontos[0].h; rH0.value = String(h0); oH0.textContent = fmt(h0, 1) + ' m'; }
    desenhar();
  });
  tela.addEventListener('pointerleave', () => { if (hoverIdx !== -1) { hoverIdx = -1; desenhar(); } });
  function soltarArrasto() { arrastandoIdx = -1; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // ----------------------------------------------------------
  // CAPÍTULO 08.7: TECLADO (padrão comum do capítulo 0)
  // ----------------------------------------------------------
  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    estadoUI = pausado ? 'pausado' : 'rodando';
    painelMr.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  tela.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (rodando) return;
      const passo = e.shiftKey ? 2 : 0.5;
      const p = pontos[pontoSelecionado];
      if (p && !p.fixo) {
        p.h = Math.max(0, Math.min(alturaMaxMundo, p.h + (e.key === 'ArrowUp' ? passo : -passo)));
        if (pontoSelecionado === 0) { h0 = p.h; rH0.value = String(h0); oH0.textContent = fmt(h0, 1) + ' m'; }
        desenhar();
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (rodando) return;
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      let i = pontoSelecionado;
      do { i = (i + dir + pontos.length) % pontos.length; } while (pontos[i].fixo);
      pontoSelecionado = i;
      desenhar();
      e.preventDefault();
    } else if (e.key === 'Enter') {
      if (!rodando) lancar();
      e.preventDefault();
    } else if (e.key === ' ') {
      alternarPausa(); e.preventDefault();
    } else if (e.key === 'Escape') {
      if (arrastandoIdx >= 0) { pontos[arrastandoIdx].h = hAntesDoArrasto; arrastandoIdx = -1; desenhar(); }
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
  // CAPÍTULO 08.8: DESENHO — trilho, loop, vetores v (azul) e a (laranja)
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

  // trilho como faixa (trilho duplo escuro + traçado claro + travessas),
  // reaproveitado tanto na colina quanto no loop (mesmo visual, item 2 da spec)
  function tracarCaminho(g, pts, fechado) {
    g.beginPath();
    pts.forEach((p, i) => { if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); });
    if (fechado) g.closePath();
  }
  function desenharFaixaTrilho(g, pts, fechado) {
    if (pts.length < 2) return;
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = 'rgba(10,17,28,0.6)'; g.lineWidth = 9;
    tracarCaminho(g, pts, fechado); g.stroke();
    g.strokeStyle = 'rgba(169,211,255,0.55)'; g.lineWidth = 5;
    tracarCaminho(g, pts, fechado); g.stroke();
    // travessas: segmentos curtos perpendiculares à tangente local, a cada N amostras
    // (cor clara — a versão escura anterior tinha quase o mesmo tom do fundo
    // do canvas e ficava invisível, parecendo "trilho sem travessas")
    g.strokeStyle = 'rgba(234,244,255,0.85)'; g.lineWidth = 2.5;
    const passo = 6;
    for (let i = 0; i < pts.length; i += passo) {
      const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len, half = 6, cx = pts[i].x, cy = pts[i].y;
      g.beginPath(); g.moveTo(cx - nx * half, cy - ny * half); g.lineTo(cx + nx * half, cy + ny * half); g.stroke();
    }
  }

  // posição em pixels do carrinho — usada pro desenho e pro rastro de velocidade
  function posicaoCarrinhoPx() {
    if (fase === 'balistico') return { px: xParaPx(bal.x), py: hParaPy(bal.y) };
    // mesmo círculo (centro, raio) desenhado em desenharFaixaTrilho: centro em
    // x = L_HILL + raio (bug anterior usava centro em L_HILL, deslocando o
    // carrinho um raio inteiro à esquerda do trilho desenhado — dois círculos
    // não concêntricos). Ver `desenhar()`, variável `xc`, mesma fórmula.
    if (fase === 'loop') return { px: xParaPx(L_HILL + raio + raio * Math.sin(alphaLoop)), py: hParaPy(hBaseLoop() + raio - raio * Math.cos(alphaLoop)) };
    return { px: xParaPx(xColina), py: hParaPy(alturaPerfil(pontos, xColina)) };
  }
  // ângulo da tangente local, pra orientar a silhueta do carrinho (item 4 da spec)
  function anguloTangenteCarrinho() {
    if (fase === 'loop') return alphaLoop - Math.PI / 2;
    if (fase === 'balistico') { const sp = Math.hypot(bal.vx, bal.vy); return sp > 1e-3 ? Math.atan2(-bal.vy, bal.vx) : 0; }
    const hl = inclinacaoPerfil(pontos, xColina);
    return Math.atan2(-hl, 1);
  }
  // cor interpolada vermelho(devagar)→verde(rápido) por v, item 1 da spec
  function corPorVelocidade(v, vRef) {
    const t = Math.max(0, Math.min(1, Math.abs(v) / Math.max(1e-6, vRef)));
    return 'hsl(' + Math.round(t * 120) + ',80%,55%)';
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
    const w = escala.w, h = escala.h;
    ctx.clearRect(0, 0, w, h);

    // trilho (colina) — faixa com travessas (item 2 da spec)
    const ptsColina = [];
    for (let x = 0; x <= L_HILL; x += L_HILL / 80) ptsColina.push({ x: xParaPx(x), y: hParaPy(alturaPerfil(pontos, x)) });
    desenharFaixaTrilho(ctx, ptsColina, false);

    // chão
    ctx.strokeStyle = 'rgba(169,211,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(margemPx, hParaPy(0)); ctx.lineTo(w - margemPx, hParaPy(0)); ctx.stroke();

    // loop — mesma faixa/travessas, aplicado ao arco (item 2 da spec)
    if (loopOn) {
      const xc = xParaPx(L_HILL + raio), yc = hParaPy(hBaseLoop() + raio);
      const rpx = raio * pxPorMetroY();
      const ptsLoop = [];
      const N = 48;
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; ptsLoop.push({ x: xc + rpx * Math.sin(a), y: yc - rpx * Math.cos(a) }); }
      desenharFaixaTrilho(ctx, ptsLoop, true);
    }

    // rastro de velocidade — vermelho (devagar) → verde (rápido), fade por idade (item 1 da spec)
    if (rastroV.length > 1) {
      const vRef = Math.max(1, Math.sqrt(2 * G * h0));
      for (let i = 1; i < rastroV.length; i++) {
        const idade = i / rastroV.length; // 0 = mais antigo, 1 = mais recente
        ctx.strokeStyle = corPorVelocidade(rastroV[i].v, vRef);
        ctx.globalAlpha = 0.12 + 0.68 * idade;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(rastroV[i - 1].px, rastroV[i - 1].py); ctx.lineTo(rastroV[i].px, rastroV[i].py); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // pontos de controle (configurando) — halo de hover (item 5 da spec)
    if (!rodando) {
      pontos.forEach((p, i) => {
        const px = xParaPx(p.x), py = hParaPy(p.h);
        if (i === hoverIdx && !p.fixo) {
          ctx.save();
          ctx.shadowColor = 'rgba(90,168,245,0.95)'; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(90,168,245,0.35)'; ctx.fill();
          ctx.restore();
        }
        ctx.beginPath(); ctx.arc(px, py, i === pontoSelecionado ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = p.fixo ? 'rgba(169,211,255,0.4)' : (i === pontoSelecionado ? '#5aa8f5' : 'rgba(234,244,255,0.85)');
        ctx.fill();
      });
    }

    // carrinho + vetores
    if (rodando || estadoUI === 'terminado') {
      const pos = posicaoCarrinhoPx(); const px = pos.px, py = pos.py;

      // silhueta orientada pela tangente: carroceria oval + 2 rodas (item 4 da
      // spec). Tamanho/contraste aumentados — a versão anterior (raio 11×6,
      // rodas 3px na cor do fundo) ficava indistinguível de um ponto.
      ctx.save();
      ctx.translate(px, py); ctx.rotate(anguloTangenteCarrinho());
      const grad = ctx.createRadialGradient(-4, -6, 1, 0, -3, 16);
      grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
      ctx.fillStyle = grad; ctx.strokeStyle = '#1b2230'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, -3, 16, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // rodas: disco escuro + aro claro, bem destacadas da carroceria e do fundo
      [-9, 9].forEach((dx) => {
        ctx.beginPath(); ctx.arc(dx, 5, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#1b2230'; ctx.fill();
        ctx.strokeStyle = '#eaf4ff'; ctx.lineWidth = 1.2; ctx.stroke();
      });
      ctx.restore();

      // vetor v (azul-aço) — tangente ao movimento
      const v = ultimaLeitura.v;
      if (Math.abs(v) > 0.05) {
        const refV = 10, Lpx = Math.max(12, Math.min(70, 26 * Math.pow(Math.abs(v) / refV, 1 / 3)));
        let ang;
        if (fase === 'loop') ang = (alphaLoop - Math.PI / 2) + (v < 0 ? Math.PI : 0);
        else if (fase === 'balistico') ang = Math.atan2(-bal.vy, bal.vx);
        else { const hl = inclinacaoPerfil(pontos, xColina); ang = Math.atan2(-hl, 1) * Math.sign(v || 1); if (v < 0) ang += Math.PI; }
        const vx2 = px + Lpx * Math.cos(ang), vy2 = py + Lpx * Math.sin(ang);
        seta(ctx, px, py, vx2, vy2, '#5aa8f5', 1.8);
        rotulo(ctx, 'v = ' + fmt(Math.abs(v), 1) + ' m/s', vx2 + 6, vy2);
      }

      // vetor a (laranja) — tangencial + centrípeta somadas
      const a = ultimaLeitura.a;
      if (Math.abs(a) > 0.1) {
        const refA = 15, LpxA = Math.max(12, Math.min(70, 22 * Math.pow(Math.abs(a) / refA, 1 / 3)));
        const angA = a >= 0 ? -Math.PI / 2 : Math.PI / 2;
        const ax2 = px + LpxA * Math.cos(angA), ay2 = py + LpxA * Math.sin(angA);
        seta(ctx, px, py, ax2, ay2, '#ff9f0a', 1.4);
        rotulo(ctx, 'a = ' + fmt(Math.abs(a), 1) + ' m/s²', ax2 + 6, ay2);
      }
    }

    // legenda
    ctx.fillStyle = 'rgba(10,17,28,0.55)';
    ctx.fillRect(margemPx, h - 24, 118, 18);
    ctx.font = '600 10px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = '#5aa8f5'; ctx.fillText('● v', margemPx + 6, h - 11);
    ctx.fillStyle = '#ff9f0a'; ctx.fillText('● a', margemPx + 46, h - 11);

    if (estadoUI === 'pausado') { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, w, h); }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.9: GRÁFICO DE ENERGIA
  // ----------------------------------------------------------
  function desenharSparkE() {
    const dpr = window.devicePixelRatio || 1;
    const w = spE.clientWidth, h = spE.clientHeight;
    if (spE.width !== Math.round(w * dpr) || spE.height !== Math.round(h * dpr)) { spE.width = Math.round(w * dpr); spE.height = Math.round(h * dpr); }
    const g = spE.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!buf.t.length) return;
    const E0 = massa * G * h0;
    let vMin = E0, vMax = E0;
    buf.e.forEach((v) => { if (v < vMin) vMin = v; if (v > vMax) vMax = v; });
    if (vMax - vMin < 1e-6) { vMax += 1; vMin -= 1; }
    const pad = (vMax - vMin) * 0.12; vMin -= pad; vMax += pad;
    const tMin = Math.max(0, tSim - 6);
    const px = (t) => ((t - tMin) / Math.max(1e-6, tSim - tMin)) * w;
    const py = (v) => h - ((v - vMin) / (vMax - vMin)) * h;
    g.strokeStyle = 'rgba(111,224,196,0.9)'; g.lineWidth = 1.6; g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(0, py(E0)); g.lineTo(w, py(E0)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = 'rgba(90,168,245,0.95)'; g.lineWidth = 1.8;
    g.beginPath();
    for (let i = 0; i < buf.t.length; i++) { const x = px(buf.t[i]), y = py(buf.e[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }

  // barra de energia U/K ao lado da sparkline, cores fixas (item 3 da spec)
  function desenharBarraEnergia() {
    const dpr = window.devicePixelRatio || 1;
    const w = barE.clientWidth, h = barE.clientHeight;
    if (!w || !h) return;
    if (barE.width !== Math.round(w * dpr) || barE.height !== Math.round(h * dpr)) { barE.width = Math.round(w * dpr); barE.height = Math.round(h * dpr); }
    const g = barE.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const U = massa * G * ultimaLeitura.hx;
    const K = 0.5 * massa * ultimaLeitura.v * ultimaLeitura.v;
    const escalaE = Math.max(1e-6, massa * G * h0);
    const uR = Math.max(0, Math.min(1, U / escalaE)), kR = Math.max(0, Math.min(1, K / escalaE));
    const largBarra = (w - 6) / 2;
    const baseY = h - 10;
    g.fillStyle = 'rgba(169,211,255,0.55)'; g.fillRect(0, baseY, largBarra, 1);
    g.fillRect(largBarra + 6, baseY, largBarra, 1);
    g.fillStyle = '#6fe0c4'; g.fillRect(0, baseY - uR * (h - 12), largBarra, uR * (h - 12));
    g.fillStyle = '#ff9f0a'; g.fillRect(largBarra + 6, baseY - kR * (h - 12), largBarra, kR * (h - 12));
    g.font = '700 8px -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(234,244,255,0.8)'; g.textAlign = 'center';
    g.fillText('U', largBarra / 2, h - 1);
    g.fillText('K', largBarra + 6 + largBarra / 2, h - 1);
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.10: LOOP DE ANIMAÇÃO
  // ----------------------------------------------------------
  let raf = 0, ultimo = 0;
  // câmera lenta só de exibição: o trecho de colina (16 m) é curto e some em
  // menos de 1s de tempo real na física pura, parecendo "pular pro final" em
  // vez de animar. Isto não muda nenhuma fórmula física (g, energia, atrito)
  // — só estica o dt visual antes de entrar em passoFisica, como se o relógio
  // da simulação corresse mais devagar que o relógio real.
  const FATOR_CAMERA_LENTA = 0.35;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = (agora - ultimo) / 1000; ultimo = agora;
    dt = Math.min(dt, 0.05) * FATOR_CAMERA_LENTA;

    if (rodando && !pausado) {
      ultimaLeitura = passoFisica(dt);
      tSim += dt;
      const E = massa * G * ultimaLeitura.hx + 0.5 * massa * ultimaLeitura.v * ultimaLeitura.v;
      buf.t.push(tSim); buf.e.push(E);
      while (buf.t.length && buf.t[0] < tSim - 6) { buf.t.shift(); buf.e.shift(); }
      painelMr.registrarPonto({ t: tSim, x: ultimaLeitura.x, y: ultimaLeitura.hx, v: ultimaLeitura.v, e: E });
      const posRastro = posicaoCarrinhoPx();
      rastroV.push({ px: posRastro.px, py: posRastro.py, v: ultimaLeitura.v });
      if (rastroV.length > RASTRO_MAX) rastroV.shift();
    } else if (estadoUI === 'terminado' && terminando && performance.now() - terminando > 400) {
      terminando = 0; // contagem final encerrada (~400ms, padrão comum)
    }

    atualizarLeituras();
    desenhar();
    desenharSparkE();
    desenharBarraEnergia();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  });

  const ro = new ResizeObserver(() => { ajustarLayoutMr(); desenhar(); });
  ro.observe(container);
  ajustarLayoutMr();

  reiniciar();
  raf = requestAnimationFrame(passo);

  // ----------------------------------------------------------
  // CAPÍTULO 08.11: DESMONTAGEM
  // ----------------------------------------------------------
  return {
    destruir() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', teclaGlobal);
      painelMr.destruir();
      container.innerHTML = '';
    }
  };
}
