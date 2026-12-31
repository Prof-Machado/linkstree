// ============================================================
// FÍSICA — Mecânica · Impacto (cap. 4.6-4.8)
// Força média de frenagem/impulso: F̄ = m·v²/(2d), cruzada com
// a=v²/2d e F̄=m·a (dois caminhos, mesmo número, erro<1e-9).
// Interação fundamentalmente diferente de Forças (sem vetor
// arrastável nem polia) — por isso é módulo separado, não
// sub-modo de forcas.js. Chips de cenário pré-carregam m,v,d;
// sliders em escala log (3 ordens de grandeza cada).
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², mesmo valor-padrão didático dos outros módulos

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA
// --------------------------------------------------------
// Trabalho-energia: F̄·d = ½mv² (o alvo faz o corpo parar em d).
// d→0 trava num piso pequeno — nunca Infinity.
const D_MIN = 1e-6; // m, piso de segurança pra divisão

function aFrenagem(v, d) {
  const dSeg = Math.max(Math.abs(d), D_MIN);
  return (v * v) / (2 * dSeg);
}

function forcaMediaPorEnergia(m, v, d) {
  return Math.max(0, m) * aFrenagem(v, d);
}

// Segundo caminho, independente: F̄ = m·a com a = v²/2d calculado
// separadamente — cruzamento prova a mesma física por duas contas.
function forcaMediaPorNewton(m, v, d) {
  const a = aFrenagem(v, d);
  return Math.max(0, m) * a;
}

// Cenários do enunciado (cap. 4.6-4.8): valores ilustrativos,
// cobrindo 3 ordens de grandeza em m, v e d (bala perfura madeira,
// pulga comprime o exosqueleto ao pousar, martelo amassa o prego).
const CENARIOS = {
  pulga: { nome: 'Pulga', m: 0.001, v: 1, d: 0.0001 },
  bala: { nome: 'Bala', m: 0.01, v: 400, d: 0.1 },
  martelo: { nome: 'Martelo', m: 0.5, v: 5, d: 0.001 },
};

// --------------------------------------------------------
// CAPÍTULO 02: AUTOTESTE DE BIBLIOTECA
// --------------------------------------------------------
function autoteste() {
  // Cruzamento F̄=mv²/2d × F̄=ma (a=v²/2d) — mesma conta, dois caminhos.
  Object.values(CENARIOS).forEach((c) => {
    const f1 = forcaMediaPorEnergia(c.m, c.v, c.d);
    const f2 = forcaMediaPorNewton(c.m, c.v, c.d);
    console.assert(Math.abs(f1 - f2) < 1e-9, 'Impacto: invariante não bateu em ' + c.nome);
  });
  // d→0 nunca gera Infinity.
  const fLimite = forcaMediaPorEnergia(1, 10, 0);
  console.assert(isFinite(fLimite), 'Impacto: d=0 deveria travar, não dar Infinity');
  return { ok: true };
}

export const fisica = { G, D_MIN, aFrenagem, forcaMediaPorEnergia, forcaMediaPorNewton, CENARIOS, autoteste };

// --------------------------------------------------------
// CAPÍTULO 03: GEOMETRIA DE VETOR (padrão comum §0 do FISICA-ESPEC,
// duplicado aqui como nos demais módulos — ver nota em forcas.js)
// --------------------------------------------------------
const COR_RES = '#ff453a';        // força média (resultante)
const COR_REACAO = 'rgba(169,211,255,0.55)'; // reação (3ª lei), cinza-translúcido

function escalaVetorPx(mag, ref, basePx, maxPx) {
  basePx = basePx || 40;
  maxPx = maxPx || 70;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  return Math.max(12, Math.min(maxPx, L));
}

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
  return { x2, y2 };
}

// `larguraPalco` (quando informada) clampa o rótulo pra nunca vazar a
// borda direita do canvas — bug visto em telas estreitas (375px).
function rotuloVetor(ctx, x, y, texto, cor, larguraPalco) {
  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  let xx = x;
  if (larguraPalco) {
    const margem = 6;
    const largaTexto = ctx.measureText(texto).width;
    xx = Math.max(margem, Math.min(x, larguraPalco - largaTexto - margem));
  }
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,17,28,0.75)';
  ctx.strokeText(texto, xx, y);
  ctx.fillStyle = cor;
  ctx.fillText(texto, xx, y);
  ctx.restore();
}

function fmt(n, casas) {
  if (!isFinite(n)) return n > 0 ? '∞' : (n < 0 ? '-∞' : '—');
  return n.toFixed(casas).replace('.', ',');
}

// Notação científica curta pra ordem de grandeza em destaque (ex. "8,0×10³ N").
function fmtCientifico(n) {
  if (!isFinite(n) || n === 0) return '0';
  const exp = Math.floor(Math.log10(Math.abs(n)));
  const mant = n / Math.pow(10, exp);
  const sobrescrito = String(exp).split('').map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[parseInt(c, 10)] || (c === '-' ? '⁻' : c)).join('');
  return fmt(mant, 1) + '×10' + sobrescrito;
}

// Mapeia valor (escala log) pra uma fração [outMin,outMax], sempre dentro
// da faixa (clampa nas pontas) — usado só pro desenho ilustrativo do
// gráfico F×t (§2.2 da spec visual), nunca na física.
function mapLog(valor, minExp, maxExp, outMin, outMax) {
  const e = Math.log10(Math.max(valor, 1e-12));
  const t = Math.max(0, Math.min(1, (e - minExp) / (maxExp - minExp)));
  return outMin + t * (outMax - outMin);
}
(function autotesteMapLog() {
  console.assert(mapLog(1e-12, -6, -1, 0.1, 0.9) === 0.1, 'mapLog: deveria clampar no mínimo');
  console.assert(mapLog(1e3, -6, -1, 0.1, 0.9) === 0.9, 'mapLog: deveria clampar no máximo');
  const meio = mapLog(Math.pow(10, -3.5), -6, -1, 0.1, 0.9);
  console.assert(meio > 0.4 && meio < 0.6, 'mapLog: ponto médio em log deveria cair ~no meio da faixa');
})();

// --------------------------------------------------------
// CAPÍTULO 03B: FORMAS DOS 3 CORPOS + TEXTURA DO ALVO (spec visual
// impacto.md §2.1/§2.5) — cada cenário com forma, cor e alvo próprios,
// em vez da bolinha azul genérica de antes.
// --------------------------------------------------------
// `escala` (cap. 09) multiplica todas as dimensões do corpo/alvo pra
// ocupar melhor o palco em telas grandes, sem mudar a física.
const FORMAS = {
  pulga: {
    cor: '#8fd17a',
    desenharCorpo(ctx, x, y, escala) {
      ctx.save();
      ctx.fillStyle = this.cor;
      ctx.beginPath(); ctx.arc(x, y, 5 * escala, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = this.cor; ctx.lineWidth = 1;
      // perninhas finas, só pra diferenciar silhueta
      [-1, 0, 1].forEach((i) => {
        ctx.beginPath();
        ctx.moveTo(x - 3 * escala, y + i * 3 * escala);
        ctx.lineTo(x - 9 * escala, y + i * 5 * escala);
        ctx.stroke();
      });
      ctx.restore();
    },
    desenharAlvo(ctx, xAlvo, meio, escala) {
      ctx.save();
      ctx.strokeStyle = 'rgba(200,220,200,0.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(xAlvo + 18 * escala, meio, 26 * escala, Math.PI * 0.65, Math.PI * 1.35); ctx.stroke();
      ctx.restore();
    },
  },
  bala: {
    cor: '#d9b24a',
    desenharCorpo(ctx, x, y, escala) {
      ctx.save();
      ctx.fillStyle = this.cor;
      ctx.beginPath(); ctx.ellipse(x, y, 5 * escala, 2 * escala, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
    desenharAlvo(ctx, xAlvo, meio, escala) {
      ctx.save();
      const larg = 36 * escala, alt = 80 * escala;
      ctx.fillStyle = 'rgba(169,211,255,0.12)'; ctx.strokeStyle = 'rgba(169,211,255,0.45)'; ctx.lineWidth = 1.5;
      ctx.fillRect(xAlvo, meio - alt / 2, larg, alt); ctx.strokeRect(xAlvo, meio - alt / 2, larg, alt);
      ctx.strokeStyle = 'rgba(169,211,255,0.22)'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) {
        const yy = meio - alt / 2 + i * (alt / 5);
        ctx.beginPath(); ctx.moveTo(xAlvo + 2 * escala, yy); ctx.lineTo(xAlvo + larg - 2 * escala, yy); ctx.stroke();
      }
      ctx.restore();
    },
  },
  martelo: {
    cor: '#9aa3ad',
    desenharCorpo(ctx, x, y, escala) {
      ctx.save();
      ctx.strokeStyle = this.cor; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 18 * escala, y); ctx.lineTo(x - 4 * escala, y); ctx.stroke();
      ctx.fillStyle = this.cor; ctx.fillRect(x - 4 * escala, y - 5 * escala, 7 * escala, 10 * escala);
      ctx.restore();
    },
    desenharAlvo(ctx, xAlvo, meio, escala) {
      ctx.save();
      const larg = 36 * escala, alt = 80 * escala;
      ctx.fillStyle = 'rgba(169,211,255,0.1)'; ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 1.5;
      ctx.fillRect(xAlvo, meio - alt / 2, larg, alt); ctx.strokeRect(xAlvo, meio - alt / 2, larg, alt);
      ctx.strokeStyle = 'rgba(120,90,60,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xAlvo + 18 * escala, meio - 2 * escala);
      ctx.lineTo(xAlvo + 18 * escala, meio + 10 * escala);
      ctx.stroke();
      ctx.restore();
    },
  },
};

// --------------------------------------------------------
// CAPÍTULO 04: ESCALA LOG (3 ordens de grandeza por slider)
// --------------------------------------------------------
// Cada slider guarda o EXPOENTE (base 10); o valor real é 10^slider.
// min/max cobrem exatamente 3 décadas, abrangendo os 3 cenários.
const FAIXAS = {
  m: { min: -3, max: 0 },   // 1e-3 .. 1 kg
  v: { min: 0, max: 3 },    // 1 .. 1000 m/s
  d: { min: -4, max: -1 },  // 1e-4 .. 1e-1 m
};
function paraExpoente(valor) { return Math.log10(Math.max(valor, 1e-12)); }
function deExpoente(exp) { return Math.pow(10, exp); }

// --------------------------------------------------------
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM + interação + loop)
// --------------------------------------------------------
export function montar(container /*, utilidades */) {
  container.innerHTML =
    '<div class="lab-stage" id="imPalco">' +
      '<canvas id="imTela" tabindex="0" role="img" ' +
        'aria-label="Impacto. Setas mostram a força média de frenagem e a reação pela 3ª lei; use os chips de cenário ou os sliders de massa, velocidade e distância de freada."></canvas>' +
      '<span class="ds-pill is-info" id="imLegenda" style="position:absolute;left:10px;bottom:10px;background:rgba(10,17,28,0.55);">● F̄  ● reação</span>' +
      '<p class="lab-hint" id="imDica" aria-live="polite">Escolha um cenário ou ajuste os sliders — Rodar (ou Enter) dispara</p>' +
    '</div>' +
    '<aside class="lab-panel" id="imPainel">' +
      '<section class="lab-card">' +
        '<h2>Cenário</h2>' +
        '<div class="lab-chips" id="imChips">' +
          '<button class="lab-chip" type="button" data-c="pulga">Pulga</button>' +
          '<button class="lab-chip" type="button" data-c="bala">Bala</button>' +
          '<button class="lab-chip" type="button" data-c="martelo">Martelo</button>' +
        '</div>' +
      '</section>' +
      '<div id="imPainelSim"></div>' +
      '<section class="lab-card">' +
        '<h2>Parâmetros (escala log)</h2>' +
        '<div class="lab-row"><label class="lab-key" for="imMassa">m</label><output id="imOMassa">—</output></div>' +
        '<input class="ds-range" id="imMassa" type="range" min="-3" max="0" step="0.01" value="-2">' +
        '<div class="lab-row"><label class="lab-key" for="imVel">v</label><output id="imOVel">—</output></div>' +
        '<input class="ds-range" id="imVel" type="range" min="0" max="3" step="0.01" value="2.6">' +
        '<div class="lab-row"><label class="lab-key" for="imDist">d</label><output id="imODist">—</output></div>' +
        '<input class="ds-range" id="imDist" type="range" min="-4" max="-1" step="0.01" value="-1">' +
        '<p class="t-foot t-2" style="margin-top:4px">escala ampliada — cada passo multiplica/divide por 10 ao longo da barra</p>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Força média</h2>' +
        '<div class="lab-row"><span class="lab-key">F̄</span><output id="imOForca">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">ordem</span><output id="imOOrdem" style="font:700 15px system-ui,sans-serif">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">≈ peso</span><output id="imOPeso">—</output></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Impulso (F×t)</h2>' +
        '<div class="lab-row"><span class="lab-key">t contato (~d/v)</span><output id="imOTempo">—</output></div>' +
        '<canvas class="fis-spark" id="imSpark" aria-hidden="true"></canvas>' +
        '<p class="t-foot t-2" style="margin-top:4px">área sombreada = impulso; largura ∝ duração do contato, altura ∝ F̄ — mesma área, formas bem diferentes entre pulga/bala/martelo</p>' +
      '</section>' +
      '<section class="lab-card">' +
        '<p class="t-foot t-2" style="margin:0">3ª lei: F̄ (no corpo) e a reação (no alvo) têm a mesma intensidade e sentidos opostos, aplicadas no mesmo ponto de contato.</p>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Invariante: F̄=mv²/2d ≡ F̄=ma</h2>' +
        '<div class="lab-row"><span class="lab-key">mv²/2d</span><output id="imOInvEsq">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">m·a (a=v²/2d)</span><output id="imOInvDir">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δ|</span>' +
          '<span class="fis-par"><output id="imOInvErro">—</output><span class="ds-pill is-ok" id="imPInvErro">Confere</span></span>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Teclado</h2>' +
        '<span class="fis-teclas">' +
          '<span class="lab-kbd">←→</span> ajusta' +
          '<span class="lab-kbd">Shift</span> passo grande' +
          '<span class="lab-kbd">1-3</span> cenário' +
          '<span class="lab-kbd">Enter</span> disparar' +
        '</span>' +
      '</section>' +
    '</aside>';

  // layout: palco + painel lado a lado (empilha abaixo de 860px, igual
  // à regra do shell principal em system.css §12.5 e aos demais módulos).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const palco = container.querySelector('#imPalco');
  const painel = container.querySelector('#imPainel');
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
  const tela = container.querySelector('#imTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#imDica');
  const chips = container.querySelectorAll('#imChips .lab-chip');

  const rMassa = container.querySelector('#imMassa'), oMassa = container.querySelector('#imOMassa');
  const rVel = container.querySelector('#imVel'), oVel = container.querySelector('#imOVel');
  const rDist = container.querySelector('#imDist'), oDist = container.querySelector('#imODist');

  const spark = container.querySelector('#imSpark');
  const sparkCtx = spark.getContext('2d');
  const oTempo = container.querySelector('#imOTempo');

  const oForca = container.querySelector('#imOForca');
  const oOrdem = container.querySelector('#imOOrdem');
  const oPeso = container.querySelector('#imOPeso');
  const oInvEsq = container.querySelector('#imOInvEsq');
  const oInvDir = container.querySelector('#imOInvDir');
  const oInvErro = container.querySelector('#imOInvErro');
  const pInvErro = container.querySelector('#imPInvErro');

  // --------------------------------------------------------
  // CAPÍTULO 06: ESTADO — chips carregam m,v,d nos sliders (expoente)
  // --------------------------------------------------------
  let cenarioAtivo = null; // null = ajuste livre
  let formaAtual = 'bala';  // forma/cor do corpo ainda em exibição (persiste no ajuste livre)
  let animTransicao = 0;   // s restantes da animação de 300ms ao trocar cenário (também pisca o impacto)
  const DURACAO_TRANSICAO = 0.3;
  const reduzido = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let flashPausado = false; // Pausar do painel congela o flash de 300ms (não a física, instantânea)

  // Dispara o flash de impacto (§2.3) reaproveitando o mesmo timer da
  // transição de cenário — sem estado novo. Pulado se reduced-motion.
  function dispararImpacto() {
    animTransicao = reduzido ? 0 : DURACAO_TRANSICAO;
  }

  function valores() {
    return {
      m: deExpoente(parseFloat(rMassa.value)),
      v: deExpoente(parseFloat(rVel.value)),
      d: deExpoente(parseFloat(rDist.value)),
    };
  }

  function carregarCenario(chave) {
    const c = CENARIOS[chave];
    if (!c) return;
    cenarioAtivo = chave;
    formaAtual = chave;
    rMassa.value = String(Math.max(FAIXAS.m.min, Math.min(FAIXAS.m.max, paraExpoente(c.m))));
    rVel.value = String(Math.max(FAIXAS.v.min, Math.min(FAIXAS.v.max, paraExpoente(c.v))));
    rDist.value = String(Math.max(FAIXAS.d.min, Math.min(FAIXAS.d.max, paraExpoente(c.d))));
    dispararImpacto();
    chips.forEach((ch) => ch.classList.toggle('is-on', ch.dataset.c === chave));
    dica.textContent = c.nome + ': m=' + fmtCientifico(c.m) + ' kg, v=' + fmtCientifico(c.v) + ' m/s, d=' + fmtCientifico(c.d) + ' m';
    sincronizarLeiturasSlider();
    atualizar();
  }
  chips.forEach((chip) => chip.addEventListener('click', () => carregarCenario(chip.dataset.c)));

  function sincronizarLeiturasSlider() {
    const v = valores();
    oMassa.textContent = fmtCientifico(v.m) + ' kg';
    oVel.textContent = fmtCientifico(v.v) + ' m/s';
    oDist.textContent = fmtCientifico(v.d) + ' m';
  }
  function aoMexerSlider() {
    cenarioAtivo = null;
    chips.forEach((ch) => ch.classList.remove('is-on'));
    sincronizarLeiturasSlider();
    atualizar();
  }
  rMassa.addEventListener('input', aoMexerSlider);
  rVel.addEventListener('input', aoMexerSlider);
  rDist.addEventListener('input', aoMexerSlider);
  // 'change' só dispara ao soltar o slider — flash de impacto (§2.3),
  // não a cada tick de arraste.
  [rMassa, rVel, rDist].forEach((input) => input.addEventListener('change', dispararImpacto));

  // Shift = passo grande (convenção do padrão comum) — em escala log,
  // passo pequeno = 1/10 de década, passo grande = 1 década inteira.
  function passoGrande(input, e) {
    if (!e.shiftKey) return false;
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1;
    const min = parseFloat(input.min), max = parseFloat(input.max);
    input.value = String(Math.max(min, Math.min(max, parseFloat(input.value) + dir)));
    input.dispatchEvent(new Event('input'));
    e.preventDefault();
    return true;
  }
  [rMassa, rVel, rDist].forEach((input) => {
    input.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) passoGrande(input, e);
    });
  });

  // --------------------------------------------------------
  // CAPÍTULO 06B: PAINEL DE SIMULAÇÃO PADRÃO (Rodar/Pausar/Parar + CSV)
  // --------------------------------------------------------
  // Impacto não evolui no tempo (cada cenário é um instantâneo); "Rodar"
  // dispara o mesmo flash de 300ms que antes vivia no botão "Disparar" —
  // ele some daqui, o painel novo assume o gatilho. Cada disparo também
  // vira uma linha no registro (CSV), com t = tempo decorrido desde o
  // primeiro disparo da sessão (volta a 0 ao apertar Parar).
  //
  // Decisão de design sobre o mini-gráfico: o módulo já tem um gráfico
  // F×t dedicado (.fis-spark em "Impulso", pulso triangular ilustrativo
  // de UM disparo). Repetir essa mesma forma aqui seria redundante — em
  // vez disso, o mini-gráfico do painel novo plota o HISTÓRICO de F̄ entre
  // disparos sucessivos (séries 'F' no tempo da sessão), que é uma leitura
  // diferente e complementar, não uma cópia visual.
  let tInicioSessao = 0;
  const painelImpacto = montarPainelSimulacao(container.querySelector('#imPainelSim'), {
    titulo: 'Disparo (Rodar/Pausar/Parar)',
    colunas: [
      { chave: 't', rotulo: 't sessão', unidade: 's' },
      { chave: 'F', rotulo: 'F̄', unidade: 'N' },
      { chave: 'v', rotulo: 'v', unidade: 'm/s' },
      { chave: 'm', rotulo: 'm', unidade: 'kg' },
      { chave: 'd', rotulo: 'd', unidade: 'm' },
      { chave: 'tempoContato', rotulo: 't contato', unidade: 's' },
      { chave: 'impulso', rotulo: 'impulso', unidade: 'N·s' },
    ],
    seriesGrafico: [{ chave: 'F', cor: '#ff453a' }],
    nomeArquivo: 'impacto',
    rotuloRodar: 'Rodar',
    // cada clique em Rodar é um disparo instantâneo que volta a 'parado' sozinho —
    // sem isto, o CSV/gráfico nunca acumula mais de 1 linha entre disparos.
    acumularEntreRodadas: true,
    aoRodar() {
      if (painelImpacto.registro.quantidade() === 0) tInicioSessao = performance.now();
      dispararImpacto();
      registrarDisparo();
      if (reduzido) painelImpacto.definirEstado('parado'); // sem flash, não há "rodando" pra sustentar
    },
    aoPausar(pausado) { flashPausado = pausado; },
    aoParar() { animTransicao = 0; flashPausado = false; },
  });

  // Registra a leitura do disparo atual (fórmulas já existentes, só lidas).
  function registrarDisparo() {
    const v = valores();
    const fEnergia = forcaMediaPorEnergia(v.m, v.v, v.d);
    const tempoContato = v.d / Math.max(v.v, 1e-12);
    const impulso = fEnergia * tempoContato; // J = F̄·Δt (mesmo t já usado na leitura "Impulso")
    const t = (performance.now() - tInicioSessao) / 1000;
    painelImpacto.registrarPonto({ t, F: fEnergia, v: v.v, m: v.m, d: v.d, tempoContato, impulso }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: TECLADO GLOBAL (1-3 troca cenário, nunca rouba de input)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (emControle) return;
    if (e.key === '1') { carregarCenario('pulga'); e.preventDefault(); }
    else if (e.key === '2') { carregarCenario('bala'); e.preventDefault(); }
    else if (e.key === '3') { carregarCenario('martelo'); e.preventDefault(); }
    else if (e.key === 'Enter') {
      const botaoRodar = painelImpacto.elemento.querySelector('[data-acao="rodar"]');
      if (botaoRodar && !botaoRodar.disabled) botaoRodar.click();
      e.preventDefault();
    }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 08: LEITURAS + INVARIANTE
  // --------------------------------------------------------
  const refForcaPx = 1000; // N, magnitude típica pra escala de vetor (ordem da bala/martelo)
  let ultimaLeitura = null;

  function atualizar() {
    const v = valores();
    const fEnergia = forcaMediaPorEnergia(v.m, v.v, v.d);
    const fNewton = forcaMediaPorNewton(v.m, v.v, v.d);
    const erro = Math.abs(fEnergia - fNewton);
    const peso = Math.max(0, v.m) * G;
    const razaoPeso = peso > 1e-12 ? fEnergia / peso : 0;

    oForca.textContent = fmtCientifico(fEnergia) + ' N';
    oOrdem.textContent = fmtCientifico(fEnergia) + ' N';
    oPeso.textContent = '≈ ' + fmt(razaoPeso, 0) + 'x o peso';
    oInvEsq.textContent = fmtCientifico(fEnergia) + ' N';
    oInvDir.textContent = fmtCientifico(fNewton) + ' N';
    oInvErro.textContent = erro.toExponential(2);
    const ok = erro < 1e-9;
    pInvErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
    pInvErro.textContent = ok ? 'Confere' : 'Divergindo';

    const tempo = v.d / Math.max(v.v, 1e-12); // duração estimada do contato
    oTempo.textContent = fmtCientifico(tempo) + ' s';

    ultimaLeitura = { ...v, fEnergia, tempo };
    desenharSpark();
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: DESENHO (corpo em movimento, alvo, F̄ e reação)
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    if (!ultimaLeitura) return;

    const meio = h / 2;
    // escala a cena toda (corpo, alvo, vetores) pra ocupar melhor o palco
    // — antes o conjunto ficava pequeno e descentralizado em telas grandes.
    const escala = Math.max(0.9, Math.min(2.2, Math.min(w, h) / 260));
    const xAlvo = w * 0.58; // ponto de contato (alvo fixo à direita)
    const xCorpo = xAlvo - 24 * escala;
    const forma = FORMAS[formaAtual] || FORMAS.bala;

    // trajetória tracejada preenchendo o espaço vazio à esquerda do corpo
    // até a borda do palco — só decorativa, não entra na física.
    ctx.save();
    ctx.strokeStyle = 'rgba(169,211,255,0.18)'; ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(10, meio); ctx.lineTo(xCorpo - 10 * escala, meio); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // corpo que chega da esquerda, forma/cor própria do cenário (§2.1)
    forma.desenharCorpo(ctx, xCorpo, meio, escala);
    // alvo com textura própria do cenário (§2.5)
    forma.desenharAlvo(ctx, xAlvo, meio, escala);

    const comp = escalaVetorPx(ultimaLeitura.fEnergia, refForcaPx, 40 * escala, 70 * escala);

    // 3ª lei (§2.4): as duas setas saem do MESMO ponto de contato
    // (xAlvo, meio), coordenada idêntica pros 3 cenários — nunca em
    // alturas diferentes, senão a 3ª lei pareceria violada no desenho.
    seta(ctx, xAlvo, meio, Math.PI, comp, COR_RES, 2.2, false);
    rotuloVetor(ctx, xAlvo - comp - 10, meio - 14, 'F̄ = ' + fmtCientifico(ultimaLeitura.fEnergia) + ' N', COR_RES, w);

    seta(ctx, xAlvo, meio, 0, comp, COR_REACAO, 2.2, false);
    rotuloVetor(ctx, xAlvo + comp + 10, meio + 14, 'reação = ' + fmtCientifico(ultimaLeitura.fEnergia) + ' N', COR_REACAO, w);

    // Flash de impacto (§2.3): reaproveita animTransicao (0→0.3s), pulado
    // se prefers-reduced-motion. Círculo que expande e desvanece.
    if (!reduzido && animTransicao > 0) {
      const t = 1 - animTransicao / DURACAO_TRANSICAO; // 0→1 ao longo do flash
      const raio = 4 + t * 16;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.6 * (1 - t));
      ctx.fillStyle = COR_RES;
      ctx.beginPath(); ctx.arc(xAlvo, meio, raio * escala, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 09B: GRÁFICO F×t ILUSTRATIVO (§2.2) — pulso triangular,
  // área sombreada = impulso; largura ∝ log(tempo), altura ∝ log(F̄).
  // --------------------------------------------------------
  function desenharSpark() {
    if (!ultimaLeitura) return;
    const dpr = window.devicePixelRatio || 1;
    const w = spark.clientWidth || spark.offsetWidth, h = spark.clientHeight || 48;
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (spark.width !== pw || spark.height !== ph) { spark.width = pw; spark.height = ph; }
    sparkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sparkCtx.clearRect(0, 0, w, h);
    if (!w || !h) return;

    const margem = 4;
    const larguraFrac = mapLog(ultimaLeitura.tempo, -7, -1, 0.08, 0.9);
    const alturaFrac = mapLog(ultimaLeitura.fEnergia, 0, 10, 0.15, 0.95);
    const largura = larguraFrac * (w - margem * 2);
    const altura = alturaFrac * (h - margem * 2);
    const x0 = margem + ((w - margem * 2) - largura) / 2; // pulso centralizado
    const yBase = h - margem;
    const xMeio = x0 + largura / 2;

    sparkCtx.beginPath();
    sparkCtx.moveTo(x0, yBase);
    sparkCtx.lineTo(xMeio, yBase - altura);
    sparkCtx.lineTo(x0 + largura, yBase);
    sparkCtx.closePath();
    sparkCtx.fillStyle = 'rgba(255,69,58,0.25)'; // COR_RES translúcida — mesma cor da seta F̄
    sparkCtx.fill();
    sparkCtx.strokeStyle = COR_RES; sparkCtx.lineWidth = 1.5;
    sparkCtx.stroke();
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: LOOP (RAF só pra animar a transição de 300ms, pausa quando a aba some)
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    const dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;
    if (animTransicao > 0 && !flashPausado) {
      animTransicao = Math.max(0, animTransicao - dt);
      // flash terminou sozinho (sem passar pelo botão Parar) — devolve o
      // trio a 'parado', mesmo padrão de aPararVoo em linha.js.
      if (animTransicao === 0 && painelImpacto.estadoAtual() === 'rodando') painelImpacto.definirEstado('parado');
    }
    desenhar();
  }

  function onVisibilidade() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  }
  document.addEventListener('visibilitychange', onVisibilidade);

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); desenharSpark(); });
  ro.observe(container);

  // --------------------------------------------------------
  // CAPÍTULO 11: INÍCIO E DESMONTAGEM
  // --------------------------------------------------------
  ajustarLayout();
  carregarCenario('bala');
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
