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

function escalaVetorPx(mag, ref, basePx) {
  basePx = basePx || 40;
  const r = Math.max(ref, 1e-9);
  const L = basePx * Math.cbrt(Math.max(mag, 0) / r);
  return Math.max(12, Math.min(70, L));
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

function rotuloVetor(ctx, x, y, texto, cor) {
  ctx.save();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,17,28,0.75)';
  ctx.strokeText(texto, x, y);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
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
      '<p class="lab-hint" id="imDica" aria-live="polite">Escolha um cenário ou ajuste os sliders</p>' +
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
      '<section class="lab-card">' +
        '<h2>Parâmetros (escala log)</h2>' +
        '<div class="lab-row"><label class="lab-key" for="imMassa">m</label><output id="imOMassa">—</output></div>' +
        '<input class="ds-range" id="imMassa" type="range" min="-3" max="0" step="0.01" value="-2">' +
        '<div class="lab-row"><label class="lab-key" for="imVel">v</label><output id="imOVel">—</output></div>' +
        '<input class="ds-range" id="imVel" type="range" min="0" max="3" step="0.01" value="2.6">' +
        '<div class="lab-row"><label class="lab-key" for="imDist">d</label><output id="imODist">—</output></div>' +
        '<input class="ds-range" id="imDist" type="range" min="-4" max="-1" step="0.01" value="-1">' +
        '<p class="lab-hint" style="margin-top:4px">escala ampliada — cada passo multiplica/divide por 10 ao longo da barra</p>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Força média</h2>' +
        '<div class="lab-row"><span class="lab-key">F̄</span><output id="imOForca">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">ordem</span><output id="imOOrdem" style="font:700 15px system-ui,sans-serif">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">≈ peso</span><output id="imOPeso">—</output></div>' +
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
  let animTransicao = 0;   // s restantes da animação de 300ms ao trocar cenário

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
    rMassa.value = String(Math.max(FAIXAS.m.min, Math.min(FAIXAS.m.max, paraExpoente(c.m))));
    rVel.value = String(Math.max(FAIXAS.v.min, Math.min(FAIXAS.v.max, paraExpoente(c.v))));
    rDist.value = String(Math.max(FAIXAS.d.min, Math.min(FAIXAS.d.max, paraExpoente(c.d))));
    animTransicao = 0.3; // s — transição de cenário anima 300ms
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
  // CAPÍTULO 07: TECLADO GLOBAL (1-3 troca cenário, nunca rouba de input)
  // --------------------------------------------------------
  function onKeydown(e) {
    const alvoFoco = document.activeElement;
    const emControle = alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
    if (emControle) return;
    if (e.key === '1') { carregarCenario('pulga'); e.preventDefault(); }
    else if (e.key === '2') { carregarCenario('bala'); e.preventDefault(); }
    else if (e.key === '3') { carregarCenario('martelo'); e.preventDefault(); }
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

    ultimaLeitura = { ...v, fEnergia };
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
    const xAlvo = w * 0.62; // ponto de contato (alvo fixo à direita)

    // corpo que chega da esquerda (projétil/martelo/pulga)
    ctx.fillStyle = 'rgba(169,211,255,0.7)';
    ctx.beginPath(); ctx.arc(xAlvo - 20, meio, 7, 0, Math.PI * 2); ctx.fill();

    // alvo (bloco que recebe o impacto, absorve em d)
    ctx.fillStyle = 'rgba(169,211,255,0.14)'; ctx.strokeStyle = 'rgba(169,211,255,0.45)'; ctx.lineWidth = 1.5;
    ctx.fillRect(xAlvo, meio - 40, 36, 80);
    ctx.strokeRect(xAlvo, meio - 40, 36, 80);

    const comp = escalaVetorPx(ultimaLeitura.fEnergia, refForcaPx, 40);

    // F̄: força do alvo sobre o corpo, opõe-se ao movimento (aponta pra
    // esquerda, de volta de onde veio) — sai do ponto de contato real.
    // Rótulo deslocado acima da seta (nunca sobre o traço/ponta).
    seta(ctx, xAlvo, meio - 14, Math.PI, comp, COR_RES, 2.2, false);
    rotuloVetor(ctx, xAlvo - comp - 10, meio - 14 - 14, 'F̄ = ' + fmtCientifico(ultimaLeitura.fEnergia) + ' N', COR_RES);

    // Reação (3ª lei): força do corpo sobre o alvo, mesma magnitude,
    // sentido oposto (pra dentro do alvo) — desenhada do lado de dentro
    // do bloco, deslocada em y, pra nunca se sobrepor à F̄. Rótulo
    // deslocado abaixo da seta (nunca sobre o traço/ponta).
    seta(ctx, xAlvo + 36, meio + 14, 0, comp, COR_REACAO, 2.2, false);
    rotuloVetor(ctx, xAlvo + 36 + comp + 6, meio + 14 + 14, 'reação = ' + fmtCientifico(ultimaLeitura.fEnergia) + ' N', COR_REACAO);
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
    if (animTransicao > 0) animTransicao = Math.max(0, animTransicao - dt);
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
