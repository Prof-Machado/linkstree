// ============================================================
// FÍSICA — Mecânica · Diagrama de Energia Potencial (cap. 7)
// Dada U(x) e energia total E, onde a partícula pode estar, onde
// para, e qual ponto é equilíbrio estável/instável? Sem fórmula
// fechada para U(x) genérico (desenho livre) — Euler semi-implícito
// é a fonte do movimento em todo preset, convenção já fixada do
// projeto (ver FISICA-ESPEC.md §0). Canvas 2D com Catmull-Rom,
// reaproveitando o padrão de montanha-russa.js.
// Módulo isolado: exporta `montar(container, utilidades)` (ESM) e
// as funções de física puras, testáveis sem DOM.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: PRESETS FECHADOS — U(x) e dU/dx analíticos
// --------------------------------------------------------
// Poço (mola): U=½k(x-x0)²
export function potencialMola(k, x0, x) { return 0.5 * k * (x - x0) * (x - x0); }
export function dUdxMola(k, x0, x) { return k * (x - x0); }

// Poço com inclinação: U=½k(x-x0)²-Ax (problema 7.10)
export function potencialInclinado(k, x0, A, x) { return 0.5 * k * (x - x0) * (x - x0) - A * x; }
export function dUdxInclinado(k, x0, A, x) { return k * (x - x0) - A; }

// Poço duplo biestável: U=ax⁴-bx²+cx (c pequeno e fixo por preset,
// quebra a simetria de propósito — ver detalhe 5 do capítulo 07).
export function potencialDuplo(a, b, c, x) { return a * x * x * x * x - b * x * x + c * x; }
export function dUdxDuplo(a, b, c, x) { return 4 * a * x * x * x - 2 * b * x + c; }

// --------------------------------------------------------
// CAPÍTULO 02: DESENHO LIVRE — Catmull-Rom entre pontos {x,u}
// --------------------------------------------------------
// Mesma receita de montanha-russa.js: x fixo por ponto, só a altura
// (aqui U) é arrastável — arrasto sempre mapeia grandeza espacial.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function potencialPontos(pontos, x) {
  const n = pontos.length;
  if (x <= pontos[0].x) return pontos[0].u;
  if (x >= pontos[n - 1].x) return pontos[n - 1].u;
  let i = 0;
  while (i < n - 2 && x > pontos[i + 1].x) i++;
  const p0 = pontos[Math.max(0, i - 1)].u;
  const p1 = pontos[i].u;
  const p2 = pontos[i + 1].u;
  const p3 = pontos[Math.min(n - 1, i + 2)].u;
  const t = (x - pontos[i].x) / (pontos[i + 1].x - pontos[i].x);
  return catmullRom(p0, p1, p2, p3, t);
}

// --------------------------------------------------------
// CAPÍTULO 03: DERIVADAS NUMÉRICAS — usadas no desenho livre e
// como ferramenta genérica de classificação de equilíbrio em
// qualquer preset (2ª derivada não tem forma fechada simples o
// bastante pra valer a pena duplicar por preset).
// --------------------------------------------------------
export function derivadaCentral(fn, x, eps) {
  const e = eps || 1e-3;
  return (fn(x + e) - fn(x - e)) / (2 * e);
}
export function segundaDerivada(fn, x, eps) {
  const e = eps || 1e-2;
  return (fn(x + e) - 2 * fn(x) + fn(x - e)) / (e * e);
}

// --------------------------------------------------------
// CAPÍTULO 04: RAÍZES POR VARREDURA + BISSEÇÃO — função genérica
// usada tanto pra equilíbrios (fn=dU/dx) quanto pra pontos de
// retorno (fn=x→U(x)-E). Varredura evita perder raiz em curva com
// mais de um poço; bisseção refina sem precisar de derivada de fn.
// --------------------------------------------------------
export function raizesPorVarredura(fn, xMin, xMax, amostras) {
  const n = amostras || 400;
  const passo = (xMax - xMin) / n;
  const raizes = [];
  let xA = xMin, fA = fn(xA);
  for (let i = 1; i <= n; i++) {
    const xB = xMin + i * passo;
    const fB = fn(xB);
    if (fA === 0) raizes.push(xA);
    else if ((fA < 0 && fB > 0) || (fA > 0 && fB < 0)) {
      let lo = xA, hi = xB, flo = fA;
      for (let k = 0; k < 40; k++) {
        const mid = (lo + hi) / 2, fm = fn(mid);
        if (fm === 0) { lo = hi = mid; break; }
        if ((flo < 0 && fm > 0) || (flo > 0 && fm < 0)) hi = mid;
        else { lo = mid; flo = fm; }
      }
      raizes.push((lo + hi) / 2);
    }
    xA = xB; fA = fB;
  }
  if (Math.abs(fn(xMax)) < 1e-9) raizes.push(xMax);
  return raizes;
}

// estável: d²U/dx²>0 (bolinha cheia azul); instável: <0 (vazada laranja)
export function classificarEquilibrio(d2U) {
  if (d2U > 1e-6) return 'estavel';
  if (d2U < -1e-6) return 'instavel';
  return 'neutro';
}

export function encontrarEquilibrios(Ufn, dUdxFn, xMin, xMax, amostras) {
  return raizesPorVarredura(dUdxFn, xMin, xMax, amostras).map((x) => ({
    x: x,
    tipo: classificarEquilibrio(segundaDerivada(Ufn, x)),
  }));
}

// --------------------------------------------------------
// CAPÍTULO 05: REGIÕES ACESSÍVEIS E PONTOS DE RETORNO (U(x)=E)
// --------------------------------------------------------
// Divide o domínio nos pontos onde U(x)-E muda de sinal e devolve
// os trechos [a,b] onde U(x)≤E (onde a partícula pode estar). Um
// trecho que toca a borda do domínio é "aberto" (escapa); um trecho
// interior nos dois lados é um poço fechado (oscila).
export function regioesAcessiveis(Ufn, xMin, xMax, E, amostras) {
  const raizes = raizesPorVarredura((x) => Ufn(x) - E, xMin, xMax, amostras);
  const cortes = [xMin].concat(raizes, [xMax]).sort((a, b) => a - b);
  const regioes = [];
  for (let i = 0; i < cortes.length - 1; i++) {
    const a = cortes[i], b = cortes[i + 1];
    if (b - a < 1e-9) continue;
    const mid = (a + b) / 2;
    if (Ufn(mid) <= E + 1e-9) regioes.push({ a: a, b: b, aberta: a <= xMin + 1e-9, abertaDir: b >= xMax - 1e-9 });
  }
  return regioes;
}
export function regiaoContendo(regioes, x) {
  for (let i = 0; i < regioes.length; i++) {
    const r = regioes[i];
    if (x >= r.a - 1e-9 && x <= r.b + 1e-9) return r;
  }
  return null;
}

// --------------------------------------------------------
// CAPÍTULO 06: MOVIMENTO — Euler semi-implícito, F=-dU/dx
// --------------------------------------------------------
export function passoEuler(x, v, m, dUdxFn, dt) {
  const a = -dUdxFn(x) / m;
  const vNovo = v + a * dt;
  const xNovo = x + vNovo * dt;
  return { x: xNovo, v: vNovo };
}
export function energiaTotal(m, v, U) { return 0.5 * m * v * v + U; }

// --------------------------------------------------------
// CAPÍTULO 07: AUTOTESTE (também chamado por tests/energia-potencial.test.mjs)
// --------------------------------------------------------
// dt=2e-7 é o passo "de laboratório" usado só pra provar que o
// integrador converge dentro de 1e-6 relativo — bem menor que o
// dt visual (a tela usa sub-passos fixos dentro do mesmo dt real,
// ver CAPÍTULO 09). Medido empiricamente: erro de energia do Euler
// semi-implícito cresce ~linear com ω·dt; dt=2e-7 dá margem segura.
export function autoteste() {
  const DT_TESTE = 2e-7;
  function erroMaximoEnergia(m, x0, v0, dUdxFn, Ufn, nPassos) {
    let x = x0, v = v0;
    const E0 = energiaTotal(m, v, Ufn(x));
    let maior = 0;
    for (let i = 0; i < nPassos; i++) {
      const r = passoEuler(x, v, m, dUdxFn, DT_TESTE);
      x = r.x; v = r.v;
      const erro = Math.abs(energiaTotal(m, v, Ufn(x)) - E0) / Math.max(1e-9, Math.abs(E0));
      if (erro > maior) maior = erro;
    }
    return maior;
  }

  // Poço (mola): k=10, x0=0, m=1, parte de x=2,v=0
  const errMola = erroMaximoEnergia(1, 2, 0, (x) => dUdxMola(10, 0, x), (x) => potencialMola(10, 0, x), 1500000);
  console.assert(errMola < 1e-6, 'erro de energia do poço (mola) deveria ser <1e-6, deu ' + errMola);

  // Poço duplo: a=0.1,b=1,c=0.05, parte perto do mínimo em x≈2,236
  const errDuplo = erroMaximoEnergia(1, 2, 0, (x) => dUdxDuplo(0.1, 1, 0.05, x), (x) => potencialDuplo(0.1, 1, 0.05, x), 1500000);
  console.assert(errDuplo < 1e-6, 'erro de energia do poço duplo deveria ser <1e-6, deu ' + errDuplo);

  // Equilíbrios do poço duplo simétrico (c=0): mínimos em ±√(b/2a), máximo instável em 0
  const a = 0.1, b = 1;
  const eqs = encontrarEquilibrios((x) => potencialDuplo(a, b, 0, x), (x) => dUdxDuplo(a, b, 0, x), -6, 6, 600);
  const xEq = Math.sqrt(b / (2 * a));
  const temMinDir = eqs.some((e) => Math.abs(e.x - xEq) < 0.01 && e.tipo === 'estavel');
  const temMinEsq = eqs.some((e) => Math.abs(e.x + xEq) < 0.01 && e.tipo === 'estavel');
  const temMax = eqs.some((e) => Math.abs(e.x) < 0.01 && e.tipo === 'instavel');
  console.assert(temMinDir && temMinEsq && temMax, 'poço duplo simétrico deveria ter 2 mínimos estáveis e 1 máximo instável, deu ' + JSON.stringify(eqs));

  // Pontos de retorno do poço (mola): U(x)=E em x0±√(2E/k)
  const k = 10, E = 5;
  const regs = regioesAcessiveis((x) => potencialMola(k, 0, x), -6, 6, E, 600);
  const raizEsperada = Math.sqrt(2 * E / k);
  const regiaoUnica = regs.length === 1 && Math.abs(regs[0].a + raizEsperada) < 0.02 && Math.abs(regs[0].b - raizEsperada) < 0.02;
  console.assert(regiaoUnica, 'região acessível do poço deveria ser [-1,1] aprox, deu ' + JSON.stringify(regs));

  return { errMola: errMola, errDuplo: errDuplo, eqs: eqs, regs: regs };
}

// ============================================================
// CAPÍTULO 08: VISUAL — montar(container, utilidades)
// ============================================================
// Tudo isolado: nenhum outro módulo/arquivo é tocado. Usa só classes
// já existentes em system.css (lab-*/ds-*) e style.css do projeto
// (fis-*). Nenhum CSS novo é necessário.
export function montar(container, _utilidades) {
  // Cores por grandeza (detalhe 3): lidas do design system (system.css),
  // nunca hex cravado — curva/U, KE, força, equilíbrio estável/instável.
  const csRaiz = getComputedStyle(document.documentElement);
  const corU = (csRaiz.getPropertyValue('--serie-1') || '#5aa8f5').trim();
  const corKE = (csRaiz.getPropertyValue('--serie-4') || '#8e78ff').trim();
  const corForca = (csRaiz.getPropertyValue('--red') || '#ff453a').trim();
  const corEstavel = (csRaiz.getPropertyValue('--green') || '#30d158').trim();
  const corInstavel = (csRaiz.getPropertyValue('--orange') || '#ff9f0a').trim();
  function hexParaRgba(hex, alfa) {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16), g = parseInt(h.substring(2, 4), 16), b = parseInt(h.substring(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alfa + ')';
  }

  container.innerHTML =
    '<div class="lab-stage" id="epPalco">' +
      '<canvas id="epTela" tabindex="0" role="img" aria-label="Diagrama de energia potencial U(x). Arraste a reta tracejada para mudar a energia total e a bolinha para mudar a posição inicial. Enter solta, Espaço pausa, R reinicia, setas movem posição/energia, 1 a 4 trocam o preset."></canvas>' +
      '<canvas id="epBarra" aria-hidden="true" style="position:absolute;top:8px;right:8px;width:72px;height:132px;background:rgba(10,17,28,0.45);border-radius:6px;"></canvas>' +
      '<p class="lab-hint" id="epDica" aria-live="polite">Arraste a reta (energia) e a bolinha (posição) — Enter solta</p>' +
    '</div>' +
    '<aside class="lab-panel" aria-label="Controles e medidas — Energia potencial">' +
      '<section class="lab-card">' +
        '<h2>Potencial U(x)</h2>' +
        '<div class="lab-chips">' +
          '<button class="lab-chip is-on" type="button" data-preset="mola" aria-pressed="true">Poço (mola)</button>' +
          '<button class="lab-chip" type="button" data-preset="inclinado" aria-pressed="false">Poço inclinado</button>' +
          '<button class="lab-chip" type="button" data-preset="duplo" aria-pressed="false">Poço duplo</button>' +
          '<button class="lab-chip" type="button" data-preset="desenho" aria-pressed="false">Desenhar</button>' +
        '</div>' +
        '<div class="lab-row" id="epLinhaK"><label class="lab-key" for="epK">Rigidez k</label><output id="epOK">20,0 N/m</output></div>' +
        '<input class="ds-range" id="epK" type="range" min="5" max="200" step="1" value="20" aria-describedby="epOK">' +
        '<div class="lab-row" id="epLinhaX0c"><label class="lab-key" for="epX0c">Centro x₀</label><output id="epOX0c">0,0 m</output></div>' +
        '<input class="ds-range" id="epX0c" type="range" min="-3" max="3" step="0.1" value="0" aria-describedby="epOX0c">' +
        '<div class="lab-row" id="epLinhaA"><label class="lab-key" for="epA">Inclinação A</label><output id="epOA">10,0 N</output></div>' +
        '<input class="ds-range" id="epA" type="range" min="0" max="40" step="0.5" value="10" aria-describedby="epOA">' +
        '<div class="lab-row" id="epLinhaAq"><label class="lab-key" for="epAq">Largura a</label><output id="epOAq">0,10</output></div>' +
        '<input class="ds-range" id="epAq" type="range" min="0.02" max="0.3" step="0.01" value="0.1" aria-describedby="epOAq">' +
        '<div class="lab-row" id="epLinhaBq"><label class="lab-key" for="epBq">Profundidade b</label><output id="epOBq">1,00</output></div>' +
        '<input class="ds-range" id="epBq" type="range" min="0.3" max="3" step="0.05" value="1" aria-describedby="epOBq">' +
        '<div class="lab-row"><label class="lab-key" for="epM">Massa</label><output id="epOM">1,0 kg</output></div>' +
        '<input class="ds-range" id="epM" type="range" min="0.5" max="5" step="0.1" value="1" aria-describedby="epOM">' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Leituras</h2>' +
        '<div class="lab-grid">' +
          '<div class="ds-stat"><p class="ds-stat-value" id="epOE">0,0</p><p class="ds-stat-label">E (J)</p></div>' +
          '<div class="ds-stat"><p class="ds-stat-value" id="epOKE">0,0</p><p class="ds-stat-label">KE (J)</p></div>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">U(x)</span><output id="epOU">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">Equilíbrios</span><output id="epOEq">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">Estado</span><span class="fis-par"><output id="epOEstado">Configurando</output><span class="ds-pill is-info" id="epPEstado">Configurando</span></span></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Invariante: E numérica × E₀</h2>' +
        '<div class="lab-row"><span class="lab-key">E numérica</span><output id="epOENum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">E₀</span><output id="epOEAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">erro</span><span class="fis-par"><output id="epOErro">—</output><span class="ds-pill is-ok" id="epPErro">Confere</span></span></div>' +
        '<p class="fis-rotulo"><span style="color:' + corU + '">●</span> U(t) e <span style="color:' + corKE + '">●</span> KE(t) — gangorra de energia</p>' +
        '<canvas class="fis-spark" id="epSpark" role="img" aria-label="Gráfico de energia potencial e cinética pelo tempo"></canvas>' +
      '</section>' +
    '</aside>';

  // Layout responsivo (mesma receita de montanha-russa.js).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutEp() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  // CAPÍTULO 08.0b: painel compartilhado Rodar/Pausar/Parar + leitura +
  // mini-gráfico + CSV (padrão obrigatório do laboratório). Colunas do
  // registro: tempo, posição x, energia potencial U, energia cinética K —
  // reaproveitam exatamente Ufn/massa/vSim já existentes, sem nova fórmula.
  const painelSim = montarPainelSimulacao(painelLayout, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x', rotulo: 'x', unidade: 'm' },
      { chave: 'u', rotulo: 'U', unidade: 'J' },
      { chave: 'ke', rotulo: 'K', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'u', cor: corU }, { chave: 'ke', cor: corKE }],
    nomeArquivo: 'energia-potencial',
    aoRodar() { if (estadoUI === 'pausado') { pausado = false; estadoUI = 'rodando'; return; } if (!rodando) soltar(); },
    aoPausar(p) { if (rodando) { pausado = p; estadoUI = p ? 'pausado' : 'rodando'; } },
    aoParar() { reiniciar(); },
  });

  const palco = container.querySelector('#epPalco');
  const tela = container.querySelector('#epTela');
  const ctx = tela.getContext('2d');
  const barra = container.querySelector('#epBarra');
  const ctxBarra = barra.getContext('2d');
  const dica = container.querySelector('#epDica');
  const chips = Array.prototype.slice.call(container.querySelectorAll('.lab-chip'));
  const linhaK = container.querySelector('#epLinhaK');
  const linhaX0c = container.querySelector('#epLinhaX0c');
  const linhaA = container.querySelector('#epLinhaA');
  const linhaAq = container.querySelector('#epLinhaAq');
  const linhaBq = container.querySelector('#epLinhaBq');
  const rK = container.querySelector('#epK'), oK = container.querySelector('#epOK');
  const rX0c = container.querySelector('#epX0c'), oX0c = container.querySelector('#epOX0c');
  const rA = container.querySelector('#epA'), oA = container.querySelector('#epOA');
  const rAq = container.querySelector('#epAq'), oAq = container.querySelector('#epOAq');
  const rBq = container.querySelector('#epBq'), oBq = container.querySelector('#epOBq');
  const rM = container.querySelector('#epM'), oM = container.querySelector('#epOM');
  const oE = container.querySelector('#epOE'), oKE = container.querySelector('#epOKE');
  const oU = container.querySelector('#epOU'), oEq = container.querySelector('#epOEq');
  const oEstado = container.querySelector('#epOEstado'), pEstado = container.querySelector('#epPEstado');
  const oENum = container.querySelector('#epOENum'), oEAn = container.querySelector('#epOEAn');
  const oErro = container.querySelector('#epOErro'), pErro = container.querySelector('#epPErro');
  const spark = container.querySelector('#epSpark');

  // Detalhe 3: cor única por grandeza também nos números (.ds-stat).
  oE.style.color = corU;
  oKE.style.color = corKE;
  oU.style.color = corU;

  function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

  // ----------------------------------------------------------
  // CAPÍTULO 08.1: ESTADO DOS PARÂMETROS POR PRESET
  // ----------------------------------------------------------
  const XMIN = -6, XMAX = 6;
  let preset = 'mola';
  let k = parseFloat(rK.value), x0c = parseFloat(rX0c.value), Aincl = parseFloat(rA.value);
  let aq = parseFloat(rAq.value), bq = parseFloat(rBq.value);
  const cDuplo = 0.12; // assimetria fixa do poço duplo (detalhe 5 — não é controle do usuário)
  let massa = parseFloat(rM.value);

  // pontos do desenho livre: x fixo, u arrastável (só altura, convenção do projeto)
  let pontosDesenho = [
    { x: -6, u: 4 }, { x: -3, u: 1 }, { x: 0, u: 3 }, { x: 3, u: 0.5 }, { x: 6, u: 3.5 },
  ];

  function Ufn(x) {
    if (preset === 'mola') return potencialMola(k, x0c, x);
    if (preset === 'inclinado') return potencialInclinado(k, x0c, Aincl, x);
    if (preset === 'duplo') return potencialDuplo(aq, bq, cDuplo, x);
    return potencialPontos(pontosDesenho, x);
  }
  function dUdxFn(x) {
    if (preset === 'mola') return dUdxMola(k, x0c, x);
    if (preset === 'inclinado') return dUdxInclinado(k, x0c, Aincl, x);
    if (preset === 'duplo') return dUdxDuplo(aq, bq, cDuplo, x);
    return derivadaCentral((xx) => potencialPontos(pontosDesenho, xx), x, 0.01);
  }

  function mostrarControlesPreset() {
    linhaK.hidden = rK.hidden = !(preset === 'mola' || preset === 'inclinado');
    linhaX0c.hidden = rX0c.hidden = !(preset === 'mola' || preset === 'inclinado');
    linhaA.hidden = rA.hidden = preset !== 'inclinado';
    linhaAq.hidden = rAq.hidden = preset !== 'duplo';
    linhaBq.hidden = rBq.hidden = preset !== 'duplo';
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.2: ESTADO DA SIMULAÇÃO
  // ----------------------------------------------------------
  let xMundoMin = XMIN, xMundoMax = XMAX; // domínio exibido (fixo; o desenho usa os mesmos limites)
  let Umin = 0, Umax = 10;
  let E = 5; // energia total — definida pelo arrasto da reta, nunca por slider
  let x0 = 2; // posição inicial — definida pelo arrasto da bolinha
  let regioesAtuais = [];
  let equilibriosAtuais = [];

  let estadoUI = 'configurando'; // configurando | rodando | pausado | terminado
  let xSim = 0, vSim = 0, tSim = 0;
  let mensagemFinal = '';
  let terminando = 0;
  let rodando = false, pausado = false;
  let fadeInicio = performance.now();
  const buf = { t: [], u: [], ke: [] };

  function recalcularFaixaU() {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= 200; i++) {
      const x = xMundoMin + (i / 200) * (xMundoMax - xMundoMin);
      const u = Ufn(x);
      if (u < lo) lo = u;
      if (u > hi) hi = u;
    }
    if (hi - lo < 1e-6) hi = lo + 1;
    const pad = (hi - lo) * 0.15;
    Umin = lo - pad; Umax = hi + pad;
    E = Math.max(Umin, Math.min(Umax, E));
  }

  function recalcularGeometria() {
    recalcularFaixaU();
    equilibriosAtuais = encontrarEquilibrios(Ufn, dUdxFn, xMundoMin, xMundoMax, 500);
    regioesAtuais = regioesAcessiveis(Ufn, xMundoMin, xMundoMax, E, 500);
    const r0 = regiaoContendo(regioesAtuais, x0);
    if (!r0) {
      // x0 caiu fora do alcance (ex.: trocou de preset) — leva pro equilíbrio mais
      // próximo acessível em vez de travar com um x0 inválido.
      let melhor = regioesAtuais[0];
      regioesAtuais.forEach((r) => { if (Math.abs((r.a + r.b) / 2 - x0) < Math.abs((melhor.a + melhor.b) / 2 - x0)) melhor = r; });
      if (melhor) x0 = Math.max(melhor.a, Math.min(melhor.b, x0));
    }
  }

  function trocarPreset(novo) {
    preset = novo;
    chips.forEach((c) => {
      const on = c.dataset.preset === preset;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', String(on));
    });
    mostrarControlesPreset();
    fadeInicio = performance.now();
    reiniciar();
  }

  function reiniciar() {
    rodando = false; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'configurando';
    xSim = x0; vSim = 0; tSim = 0;
    buf.t.length = 0; buf.u.length = 0; buf.ke.length = 0;
    recalcularGeometria();
    atualizarLeituras();
    painelSim.definirEstado('parado');
  }

  function soltar() {
    const r0 = regiaoContendo(regioesAtuais, x0);
    if (!r0) { dica.textContent = 'x₀ fora do alcance — ajuste a posição ou a energia'; return; }
    rodando = true; pausado = false; terminando = 0; mensagemFinal = '';
    estadoUI = 'rodando';
    xSim = x0; vSim = Math.sqrt(Math.max(0, 2 * (E - Ufn(x0)) / massa));
    tSim = 0;
    buf.t.length = 0; buf.u.length = 0; buf.ke.length = 0;
    dica.textContent = 'Em movimento — Espaço pausa, R reinicia';
    painelSim.definirEstado('rodando');
    painelSim.registrarPonto({ t: tSim, x: xSim, u: Ufn(xSim), ke: 0.5 * massa * vSim * vSim }, true);
  }

  function terminar(msg) {
    estadoUI = 'terminado'; rodando = false; mensagemFinal = msg;
    terminando = performance.now();
    dica.textContent = msg + ' — R reinicia';
    painelSim.registrarPonto({ t: tSim, x: xSim, u: Ufn(xSim), ke: 0.5 * massa * vSim * vSim }, true);
    painelSim.definirEstado('parado');
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.3: FÍSICA POR QUADRO — sub-passos fixos (dt pequeno,
  // ver CAPÍTULO 07) pra manter o erro de energia baixo mesmo num
  // quadro de 60fps real.
  // ----------------------------------------------------------
  const DT_FISICA = 2e-6; // s por sub-passo; erro<1e-6 medido no autoteste com 2e-7 — aqui 10x maior é a folga de desempenho em tela, pill mostra o erro real
  const MAX_SUBPASSOS = 20000;

  function passoFisica(dtQuadro) {
    const nSub = Math.min(MAX_SUBPASSOS, Math.max(1, Math.round(dtQuadro / DT_FISICA)));
    const dtSub = dtQuadro / nSub;
    for (let i = 0; i < nSub; i++) {
      const r = passoEuler(xSim, vSim, massa, dUdxFn, dtSub);
      xSim = r.x; vSim = r.v;
      if (xSim <= xMundoMin) { xSim = xMundoMin; if (vSim < 0) { terminar('Escapou pela esquerda'); break; } }
      if (xSim >= xMundoMax) { xSim = xMundoMax; if (vSim > 0) { terminar('Escapou pela direita'); break; } }
    }
  }

  function narrarEstado() {
    if (estadoUI !== 'rodando') return;
    const r = regiaoContendo(regioesAtuais, xSim);
    if (!r) return;
    if (r.aberta || r.abertaDir) {
      dica.textContent = (vSim >= 0 ? 'Escapando pela direita' : 'Escapando pela esquerda') + ' — Espaço pausa';
    } else {
      dica.textContent = 'Oscila entre ' + fmt(r.a, 1) + ' e ' + fmt(r.b, 1) + ' m';
    }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.4: LEITURAS + INVARIANTE
  // ----------------------------------------------------------
  function atualizarLeituras() {
    oK.textContent = fmt(k, 1) + ' N/m';
    oX0c.textContent = fmt(x0c, 1) + ' m';
    oA.textContent = fmt(Aincl, 1) + ' N';
    oAq.textContent = fmt(aq, 2);
    oBq.textContent = fmt(bq, 2);
    oM.textContent = fmt(massa, 1) + ' kg';

    const xAtual = rodando || estadoUI === 'terminado' ? xSim : x0;
    const Uatual = Ufn(xAtual);
    const KEatual = rodando || estadoUI === 'terminado' ? Math.max(0, E - Uatual) : Math.max(0, E - Ufn(x0));
    oE.textContent = fmt(E, 1);
    oKE.textContent = fmt(KEatual, 1);
    oU.textContent = fmt(Uatual, 2) + ' J';
    oEq.textContent = equilibriosAtuais.length
      ? equilibriosAtuais.map((eq) => fmt(eq.x, 1) + (eq.tipo === 'estavel' ? '●' : '○')).join(' ')
      : '—';

    const rotulos = { configurando: 'Configurando', rodando: 'Em movimento', pausado: 'Pausado', terminado: mensagemFinal || 'Terminado' };
    oEstado.textContent = rotulos[estadoUI];
    const erroEstado = estadoUI === 'terminado' && mensagemFinal.indexOf('fora') >= 0;
    pEstado.className = 'ds-pill ' + (erroEstado ? 'is-error' : estadoUI === 'terminado' ? 'is-ok' : 'is-info');
    pEstado.textContent = rotulos[estadoUI];

    if (rodando) {
      const Enum = energiaTotal(massa, vSim, Ufn(xSim));
      const erro = Math.abs(Enum - E);
      oENum.textContent = fmt(Enum, 3) + ' J';
      oEAn.textContent = fmt(E, 3) + ' J';
      oErro.textContent = fmt(erro, 6) + ' J';
      // Tolerância relativa (não absoluta): 1e-6 J fixo reprovava qualquer
      // integração numérica normal a 60fps mesmo com erro relativo de
      // 0,0004% — o invariante quase nunca mostrava "Confere".
      const tolerancia = (preset === 'desenho' ? 0.02 : 0.002) * Math.max(1e-6, Math.abs(E));
      const ok = erro < Math.max(tolerancia, 1e-9);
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
  chips.forEach((c) => c.addEventListener('click', () => { if (!rodando) trocarPreset(c.dataset.preset); }));
  rK.addEventListener('input', () => { k = parseFloat(rK.value); if (!rodando) recalcularGeometria(); atualizarLeituras(); });
  rX0c.addEventListener('input', () => { x0c = parseFloat(rX0c.value); if (!rodando) recalcularGeometria(); atualizarLeituras(); });
  rA.addEventListener('input', () => { Aincl = parseFloat(rA.value); if (!rodando) recalcularGeometria(); atualizarLeituras(); });
  rAq.addEventListener('input', () => { aq = parseFloat(rAq.value); if (!rodando) recalcularGeometria(); atualizarLeituras(); });
  rBq.addEventListener('input', () => { bq = parseFloat(rBq.value); if (!rodando) recalcularGeometria(); atualizarLeituras(); });
  rM.addEventListener('input', () => { massa = parseFloat(rM.value); atualizarLeituras(); });

  // ----------------------------------------------------------
  // CAPÍTULO 08.6: GEOMETRIA DE TELA (mundo → pixel)
  // ----------------------------------------------------------
  const margemPx = 34;
  let escala = { w: 600, h: 320 };
  const xParaPx = (x) => margemPx + ((x - xMundoMin) / (xMundoMax - xMundoMin)) * (escala.w - 2 * margemPx);
  const pxParaX = (px) => xMundoMin + ((px - margemPx) / (escala.w - 2 * margemPx)) * (xMundoMax - xMundoMin);
  const uParaPy = (u) => (escala.h - margemPx) - ((u - Umin) / (Umax - Umin)) * (escala.h - 2 * margemPx);
  const pyParaU = (py) => Umin + (((escala.h - margemPx) - py) / (escala.h - 2 * margemPx)) * (Umax - Umin);

  // ----------------------------------------------------------
  // CAPÍTULO 08.7: ARRASTO — reta de energia (E), partícula (x0),
  // pontos do desenho livre (só altura, mesma convenção do trilho).
  // ----------------------------------------------------------
  let arrastando = null; // 'energia' | 'particula' | idx (número) do ponto do desenho
  let valorAntesDoArrasto = null;

  function posicaoPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pertoDaLinhaE(py) { return Math.abs(py - uParaPy(E)) < 10; }
  function pertoDaParticula(px, py) {
    const pxP = xParaPx(x0), pyP = uParaPy(Ufn(x0));
    return Math.hypot(px - pxP, py - pyP) < 14;
  }
  function pontoDesenhoMaisPerto(px, py) {
    let melhor = -1, melhorD = 20;
    pontosDesenho.forEach((p, i) => {
      const d = Math.hypot(px - xParaPx(p.x), py - uParaPy(p.u));
      if (d < melhorD) { melhorD = d; melhor = i; }
    });
    return melhor;
  }

  tela.addEventListener('pointerdown', (e) => {
    if (rodando) return;
    const p = posicaoPointer(e);
    if (preset === 'desenho') {
      const idx = pontoDesenhoMaisPerto(p.x, p.y);
      if (idx >= 0) { arrastando = idx; valorAntesDoArrasto = pontosDesenho[idx].u; tela.setPointerCapture(e.pointerId); return; }
    }
    if (pertoDaParticula(p.x, p.y)) { arrastando = 'particula'; valorAntesDoArrasto = x0; tela.setPointerCapture(e.pointerId); return; }
    if (pertoDaLinhaE(p.y)) { arrastando = 'energia'; valorAntesDoArrasto = E; tela.setPointerCapture(e.pointerId); }
  });
  tela.addEventListener('pointermove', (e) => {
    if (arrastando === null) return;
    const p = posicaoPointer(e);
    if (arrastando === 'energia') {
      E = Math.max(Umin, Math.min(Umax, pyParaU(p.y)));
      regioesAtuais = regioesAcessiveis(Ufn, xMundoMin, xMundoMax, E, 500);
    } else if (arrastando === 'particula') {
      const xTentativa = Math.max(xMundoMin, Math.min(xMundoMax, pxParaX(p.x)));
      if (Ufn(xTentativa) <= E + 1e-9) x0 = xTentativa; // trava: nunca solta fora do alcance
    } else if (typeof arrastando === 'number') {
      pontosDesenho[arrastando].u = pyParaU(p.y);
      recalcularGeometria();
    }
    atualizarLeituras();
    desenhar();
  });
  function soltarArrasto() { arrastando = null; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  // ----------------------------------------------------------
  // CAPÍTULO 08.8: TECLADO (padrão comum do capítulo 0)
  // ----------------------------------------------------------
  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    estadoUI = pausado ? 'pausado' : 'rodando';
    painelSim.definirEstado(estadoUI);
  }
  tela.addEventListener('keydown', (e) => {
    if (rodando && e.key !== ' ' && e.key.toLowerCase() !== 'r') return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      const passo = (e.shiftKey ? 0.5 : 0.1) * (e.key === 'ArrowRight' ? 1 : -1);
      const tentativa = Math.max(xMundoMin, Math.min(xMundoMax, x0 + passo));
      if (Ufn(tentativa) <= E + 1e-9) x0 = tentativa;
      atualizarLeituras(); desenhar(); e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const passo = (e.shiftKey ? 1 : 0.2) * (e.key === 'ArrowUp' ? 1 : -1);
      E = Math.max(Umin, Math.min(Umax, E + passo));
      regioesAtuais = regioesAcessiveis(Ufn, xMundoMin, xMundoMax, E, 500);
      atualizarLeituras(); desenhar(); e.preventDefault();
    } else if (e.key === 'Enter') {
      soltar(); e.preventDefault();
    } else if (e.key === ' ') {
      alternarPausa(); e.preventDefault();
    } else if (e.key === 'Escape') {
      if (arrastando === 'particula') x0 = valorAntesDoArrasto;
      else if (arrastando === 'energia') E = valorAntesDoArrasto;
      else if (typeof arrastando === 'number') pontosDesenho[arrastando].u = valorAntesDoArrasto;
      arrastando = null; recalcularGeometria(); desenhar(); e.preventDefault();
    } else if (e.key.toLowerCase() === 'r') {
      reiniciar(); desenhar(); e.preventDefault();
    } else if (['1', '2', '3', '4'].indexOf(e.key) >= 0) {
      trocarPreset(['mola', 'inclinado', 'duplo', 'desenho'][Number(e.key) - 1]); e.preventDefault();
    }
  });

  // ----------------------------------------------------------
  // CAPÍTULO 08.9: DESENHO — curva U(x), reta E, equilíbrios,
  // pontos de retorno, partícula e vetor F (vermelho)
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
    const w = escala.w, h = escala.h;
    ctx.clearRect(0, 0, w, h);

    const fadeMs = Math.min(1, (performance.now() - fadeInicio) / 200);
    ctx.globalAlpha = 0.25 + 0.75 * fadeMs;

    // eixo x
    ctx.strokeStyle = 'rgba(169,211,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(margemPx, h - margemPx); ctx.lineTo(w - margemPx, h - margemPx); ctx.stroke();

    // curva U(x) — pontos calculados uma vez e reaproveitados no preenchimento (detalhe 2)
    const pontosCurva = [];
    for (let i = 0; i <= 160; i++) {
      const x = xMundoMin + (i / 160) * (xMundoMax - xMundoMin);
      pontosCurva.push({ px: xParaPx(x), py: uParaPy(Ufn(x)) });
    }
    const baseY = h - margemPx;
    const pyE = uParaPy(E);

    // detalhe 2a: preenchimento de área sob U(x) até o eixo
    ctx.beginPath();
    ctx.moveTo(pontosCurva[0].px, baseY);
    pontosCurva.forEach((p) => ctx.lineTo(p.px, p.py));
    ctx.lineTo(pontosCurva[pontosCurva.length - 1].px, baseY);
    ctx.closePath();
    ctx.fillStyle = hexParaRgba(corU, 0.10);
    ctx.fill();

    // detalhe 2b: sombreamento da região acessível (U(x)≤E) entre a curva e a reta E
    regioesAtuais.forEach((r) => {
      const n = 40;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const x = r.a + (i / n) * (r.b - r.a);
        const p0 = xParaPx(x), p1 = uParaPy(Ufn(x));
        if (i === 0) ctx.moveTo(p0, p1); else ctx.lineTo(p0, p1);
      }
      for (let i = n; i >= 0; i--) {
        const x = r.a + (i / n) * (r.b - r.a);
        ctx.lineTo(xParaPx(x), pyE);
      }
      ctx.closePath();
      ctx.fillStyle = hexParaRgba(corEstavel, 0.09);
      ctx.fill();
    });

    ctx.strokeStyle = hexParaRgba(corU, 0.85); ctx.lineWidth = 2.2;
    ctx.beginPath();
    pontosCurva.forEach((p, i) => { if (i === 0) ctx.moveTo(p.px, p.py); else ctx.lineTo(p.px, p.py); });
    ctx.stroke();

    // reta de energia E (tracejada)
    ctx.strokeStyle = arrastando === 'energia' ? corU : hexParaRgba(corU, 0.7);
    ctx.lineWidth = 1.6; ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.moveTo(margemPx, pyE); ctx.lineTo(w - margemPx, pyE); ctx.stroke();
    ctx.setLineDash([]);
    rotulo(ctx, 'E = ' + fmt(E, 1) + ' J', w - margemPx - 70, pyE - 6);

    // pontos de retorno (×)
    ctx.strokeStyle = corU; ctx.lineWidth = 1.6;
    regioesAtuais.forEach((r) => {
      [r.a, r.b].forEach((x, idx) => {
        if ((idx === 0 && r.aberta) || (idx === 1 && r.abertaDir)) return;
        const px = xParaPx(x);
        ctx.beginPath();
        ctx.moveTo(px - 5, pyE - 5); ctx.lineTo(px + 5, pyE + 5);
        ctx.moveTo(px - 5, pyE + 5); ctx.lineTo(px + 5, pyE - 5);
        ctx.stroke();
      });
    });

    // equilíbrios: bolinha cheia verde (estável) / vazada laranja (instável),
    // com rótulo textual (detalhe 4 — convenção OpenStax §8.4)
    const rotulosEquilibrio = [];
    equilibriosAtuais.forEach((eq) => {
      const px = xParaPx(eq.x), py = uParaPy(Ufn(eq.x));
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
      if (eq.tipo === 'estavel') { ctx.fillStyle = corEstavel; ctx.fill(); }
      else if (eq.tipo === 'instavel') { ctx.strokeStyle = corInstavel; ctx.lineWidth = 1.8; ctx.stroke(); }
      if (eq.tipo !== 'neutro') {
        const lx = px - 17, ly = py - 10;
        rotulo(ctx, eq.tipo === 'estavel' ? 'estável' : 'instável', lx, ly);
        rotulosEquilibrio.push({ x: lx, y: ly });
      }
    });

    // pontos do desenho livre
    if (preset === 'desenho' && !rodando) {
      pontosDesenho.forEach((p) => {
        const px = xParaPx(p.x), py = uParaPy(p.u);
        ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(234,244,255,0.85)'; ctx.fill();
      });
    }

    // partícula + vetor F
    const xAtual = rodando || estadoUI === 'terminado' ? xSim : x0;
    const pxP = xParaPx(xAtual), pyP = uParaPy(Ufn(xAtual));
    const corParticula = rodando
      ? corU
      : (regiaoContendo(regioesAtuais, x0) ? '#eaf4ff' : corForca);

    // detalhe 5: sombra de contato — elipse achatada projetada no eixo,
    // alpha proporcional à distância da curva até o eixo (quanto mais
    // "alto" o ponto, mais fraca a sombra — leitura de profundidade).
    const distEixo = Math.max(0, baseY - pyP);
    const distMax = Math.max(1, baseY - margemPx);
    const alphaSombra = 0.32 * (1 - Math.min(1, distEixo / distMax));
    if (alphaSombra > 0.01) {
      ctx.save();
      ctx.translate(pxP, baseY - 2);
      ctx.scale(1, 0.28);
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,' + alphaSombra.toFixed(3) + ')';
      ctx.fill();
      ctx.restore();
    }

    const grad = ctx.createRadialGradient(pxP - 3, pyP - 3, 1, pxP, pyP, 9);
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, corParticula);
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(pxP, pyP, 9, 0, Math.PI * 2); ctx.fill();

    const F = -dUdxFn(xAtual);
    if (Math.abs(F) > 0.05) {
      const refF = 20, Lpx = Math.max(12, Math.min(70, 26 * Math.pow(Math.abs(F) / refF, 1 / 3)));
      const dir = F >= 0 ? 1 : -1;
      seta(ctx, pxP, pyP, pxP + dir * Lpx, pyP, corForca, 2.2);
      let lxF = pxP + dir * Lpx + 6 * dir, lyF = pyP - 6;
      // afasta o rótulo de F do rótulo de equilíbrio quando ficam perto
      // demais (ex.: preset "poço/mola" com x0≈0), senão colidem.
      rotulosEquilibrio.forEach((r) => {
        if (Math.hypot(lxF - r.x, lyF - r.y) < 20) lyF -= 16;
      });
      rotulo(ctx, 'F = ' + fmt(Math.abs(F), 1) + ' N', lxF, lyF);
    }

    ctx.globalAlpha = 1;

    // legenda (cor única por grandeza — detalhe 3)
    ctx.fillStyle = 'rgba(10,17,28,0.55)';
    ctx.fillRect(margemPx, h - 24, 130, 18);
    ctx.font = '600 10px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = corForca; ctx.fillText('● F', margemPx + 6, h - 11);
    ctx.fillStyle = corU; ctx.fillText('● E/U', margemPx + 42, h - 11);
    ctx.fillStyle = corKE; ctx.fillText('● KE', margemPx + 88, h - 11);

    if (estadoUI === 'pausado') { ctx.fillStyle = 'rgba(10,17,28,0.15)'; ctx.fillRect(0, 0, w, h); }
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.9b: BARRA DE ENERGIA LADO A LADO (detalhe 1) —
  // mini-canvas com U, KE e E total, mesma cor por grandeza do
  // diagrama principal (reaproveita corU/corKE/E da reta tracejada).
  // ----------------------------------------------------------
  function desenharBarra() {
    const dpr = window.devicePixelRatio || 1;
    const w = barra.clientWidth, h = barra.clientHeight;
    if (!w || !h) return;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (barra.width !== pw || barra.height !== ph) { barra.width = pw; barra.height = ph; }
    ctxBarra.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctxBarra.clearRect(0, 0, w, h);

    const xAtual = rodando || estadoUI === 'terminado' ? xSim : x0;
    const Uatual = Ufn(xAtual);
    const KEatual = rodando ? 0.5 * massa * vSim * vSim : Math.max(0, E - Uatual);
    const faixa = Math.max(1e-6, Umax - Umin);
    const baixo = h - 16, altoDisp = h - 30;
    const escalaBarra = altoDisp / faixa;

    function barraValor(cx, largura, valor, cor) {
      const alturaPx = Math.max(0, Math.min(altoDisp, valor * escalaBarra));
      ctxBarra.fillStyle = 'rgba(255,255,255,0.08)';
      ctxBarra.fillRect(cx, baixo - altoDisp, largura, altoDisp);
      ctxBarra.fillStyle = cor;
      ctxBarra.fillRect(cx, baixo - alturaPx, largura, alturaPx);
    }
    barraValor(6, 16, Math.max(0, Uatual - Umin), corU);
    barraValor(28, 16, KEatual, corKE);
    barraValor(50, 16, Math.max(0, E - Umin), '#eaf4ff');

    ctxBarra.font = '600 9px -apple-system, system-ui, sans-serif';
    ctxBarra.fillStyle = corU; ctxBarra.fillText('U', 8, h - 4);
    ctxBarra.fillStyle = corKE; ctxBarra.fillText('KE', 26, h - 4);
    ctxBarra.fillStyle = '#eaf4ff'; ctxBarra.fillText('E', 56, h - 4);
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.10: GRÁFICO EMPILHADO U(t) / KE(t)
  // ----------------------------------------------------------
  function desenharSpark() {
    const dpr = window.devicePixelRatio || 1;
    const w = spark.clientWidth, h = spark.clientHeight;
    if (spark.width !== Math.round(w * dpr) || spark.height !== Math.round(h * dpr)) { spark.width = Math.round(w * dpr); spark.height = Math.round(h * dpr); }
    const g = spark.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!buf.t.length) return;
    const tMin = Math.max(0, tSim - 6);
    const px = (t) => ((t - tMin) / Math.max(1e-6, tSim - tMin)) * w;
    const py = (v) => h - ((v - Umin) / Math.max(1e-6, Umax - Umin)) * h;
    g.strokeStyle = hexParaRgba(corU, 0.9); g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < buf.t.length; i++) { const x = px(buf.t[i]), y = py(buf.u[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = hexParaRgba(corKE, 0.95); g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i < buf.t.length; i++) { const x = px(buf.t[i]), y = py(Umin + buf.ke[i]); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }

  // ----------------------------------------------------------
  // CAPÍTULO 08.11: LOOP DE ANIMAÇÃO
  // ----------------------------------------------------------
  let raf = 0, ultimo = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = (agora - ultimo) / 1000; ultimo = agora;
    dt = Math.min(dt, 0.05);

    if (rodando && !pausado) {
      passoFisica(dt);
      tSim += dt;
      const Uatual = Ufn(xSim);
      const KEreal = 0.5 * massa * vSim * vSim;
      buf.t.push(tSim); buf.u.push(Uatual); buf.ke.push(KEreal);
      while (buf.t.length && buf.t[0] < tSim - 6) { buf.t.shift(); buf.u.shift(); buf.ke.shift(); }
      painelSim.registrarPonto({ t: tSim, x: xSim, u: Uatual, ke: KEreal });
      narrarEstado();
    } else if (estadoUI === 'terminado' && terminando && performance.now() - terminando > 400) {
      terminando = 0;
    }

    atualizarLeituras();
    desenhar();
    desenharBarra();
    desenharSpark();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  });

  const ro = new ResizeObserver(() => { ajustarLayoutEp(); desenhar(); });
  ro.observe(container);
  // Reforço: o ResizeObserver pode descartar notificações em lote quando
  // vários observers da página disparam no mesmo frame ("ResizeObserver
  // loop completed with undelivered notifications"), deixando o painel
  // sobreposto ao palco até o próximo gatilho — o resize da window não
  // depende dessa fila e garante que o layout seja reaplicado.
  function aoRedimensionarJanela() { ajustarLayoutEp(); desenhar(); }
  window.addEventListener('resize', aoRedimensionarJanela);
  ajustarLayoutEp();
  mostrarControlesPreset();

  reiniciar();
  raf = requestAnimationFrame(passo);

  // ----------------------------------------------------------
  // CAPÍTULO 08.12: DESMONTAGEM
  // ----------------------------------------------------------
  return {
    destruir() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', aoRedimensionarJanela);
      container.innerHTML = '';
    }
  };
}
