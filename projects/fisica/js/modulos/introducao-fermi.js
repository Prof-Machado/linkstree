// ============================================================
// FÍSICA — Mecânica · Introdução: estimativa de Fermi (cap. 1)
// Módulo isolado: `montar(container, utilidades)` preenche o
// container recebido com os 8 casos (chips), sliders de premissa,
// fórmula e régua logarítmica (HTML/CSS puro, sem canvas) — a
// física pura (testável por `node`) fica nas funções e na lista
// `CASOS` exportadas no topo.
// ============================================================
'use strict';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — sem DOM, fonte da verdade
// --------------------------------------------------------

// floor(log10(n)) travado: nunca NaN/-Infinity na tela, mesmo se
// alguma premissa chegar a zero por engano de slider.
export function ordemGrandeza(n) {
  return n > 0 ? Math.floor(Math.log10(n)) : -Infinity;
}

// Invariante do capítulo: a ordem de grandeza calculada confere
// com a do livro se a diferença for ≤1 década — é essa robustez
// a Fermi que a ferramenta prova.
export function compararOrdem(nCalc, nLivro) {
  const ordemCalc = ordemGrandeza(nCalc);
  const ordemLivro = ordemGrandeza(nLivro);
  const deltaDecadas = Math.abs(ordemCalc - ordemLivro);
  return { ordemCalc: ordemCalc, ordemLivro: ordemLivro, deltaDecadas: deltaDecadas, confere: deltaDecadas <= 1 };
}

// Para resultados que não são "ordem de grandeza" (ex. 1.10: ⟨k⟩ e
// P são números de ordem 1) — confere por erro relativo, não por década.
export function compararDireto(valor, referencia, tolerancia) {
  const tol = tolerancia == null ? 0.15 : tolerancia;
  const erroRelativo = referencia !== 0 ? Math.abs(valor - referencia) / Math.abs(referencia) : Math.abs(valor);
  return { erroRelativo: erroRelativo, confere: erroRelativo <= tol };
}

// Compara um resultado (tipo 'ordem' ou 'direto') contra sua referência.
export function compararResultado(resultado) {
  return resultado.tipo === 'direto'
    ? compararDireto(resultado.valor, resultado.referencia, resultado.tolerancia)
    : compararOrdem(resultado.valor, resultado.referencia);
}

const N_A = 6.022e23; // /mol, CODATA

// --------------------------------------------------------
// CAPÍTULO 02: OS 8 CASOS (Moysés, Mecânica, cap. 1 — só o
// conceito/fórmula, nunca o enunciado copiado)
// --------------------------------------------------------
export const CASOS = [
  {
    id: '1.1', titulo: 'Fios de cabelo', apresentacao: 'regua',
    formula: 'N = n · A,  A = 2πr² (meia esfera do couro cabeludo)',
    premissas: [
      { chave: 'n', label: 'Densidade de fios', min: 100, max: 300, passo: 10, padrao: 200, unidade: 'fios/cm²', fonte: 'dermatologia, 150–250/cm²' },
      { chave: 'r', label: 'Raio da cabeça', min: 7, max: 12, passo: 0.5, padrao: 9, unidade: 'cm', fonte: 'antropometria, estimativa' },
    ],
    calcular(v) {
      const A = 2 * Math.PI * v.r * v.r;
      const N = v.n * A;
      return [{ chave: 'N', label: 'Número de fios', valor: N, unidade: 'fios', tipo: 'ordem', referencia: 1e5, textoReferencia: 'N ~ 10⁵ (livro)' }];
    },
  },
  {
    id: '1.3', titulo: 'Dívida externa em notas', apresentacao: 'regua',
    formula: 'N = D/câmbio;  V = N·c·l·e;  h = N·e',
    premissas: [
      { chave: 'divida', label: 'Dívida externa', min: 100, max: 2000, passo: 50, padrao: 1000, unidade: 'bi US$', fonte: 'ordem de grandeza, época do livro', transformar: (r) => r * 1e9 },
      { chave: 'valorNota', label: 'Valor da nota', min: 1, max: 100, passo: 1, padrao: 1, unidade: 'US$/nota', fonte: 'estimativa' },
    ],
    constantes: [
      { label: 'Comprimento da nota', texto: '15,5 cm', fonte: 'cédula padrão, BIS' },
      { label: 'Largura da nota', texto: '6,6 cm', fonte: 'cédula padrão, BIS' },
      { label: 'Espessura da nota', texto: '0,1 mm', fonte: 'papel-moeda, estimativa' },
    ],
    calcular(v) {
      const comprimento = 0.155, largura = 0.066, espessura = 0.0001;
      const N = v.divida / v.valorNota;
      const V = N * comprimento * largura * espessura;
      const h = N * espessura;
      return [
        { chave: 'V', label: 'Volume empilhado', valor: V, unidade: 'm³', tipo: 'ordem', referencia: 1e6, textoReferencia: 'V ~ 10⁶ m³ (livro)' },
        { chave: 'h', label: 'Altura empilhada', valor: h / 1000, unidade: 'km', tipo: 'ordem', referencia: 1e4, textoReferencia: 'h ~ 10⁴ km (livro)' },
      ];
    },
  },
  {
    id: '1.4', titulo: 'Gotas de chuva em 1 km²', apresentacao: 'regua',
    formula: 'N = V_água/v_gota,  v_gota = (4/3)π(d/2)³',
    premissas: [
      { chave: 'altura', label: 'Altura de chuva', min: 1, max: 50, passo: 1, padrao: 20, unidade: 'mm', fonte: 'chuva forte, estimativa', transformar: (r) => r / 1000 },
      { chave: 'diametro', label: 'Diâmetro da gota', min: 1, max: 6, passo: 0.5, padrao: 4, unidade: 'mm', fonte: 'física das nuvens, estimativa', transformar: (r) => r / 1000 },
    ],
    constantes: [{ label: 'Área', texto: '1 km²', fonte: 'enunciado' }],
    calcular(v) {
      const area = 1e6;
      const vGota = (4 / 3) * Math.PI * Math.pow(v.diametro / 2, 3);
      const vAgua = area * v.altura;
      const N = vAgua / vGota;
      return [{ chave: 'N', label: 'Número de gotas', valor: N, unidade: 'gotas', tipo: 'ordem', referencia: 1e12, textoReferencia: 'N ~ 10¹² (livro)' }];
    },
  },
  {
    id: '1.5', titulo: 'Grãos de areia / átomos', apresentacao: 'regua',
    formula: 'N_g = 0,6·V_praia/v_grão;  N_a = 3·(ρv_grão/M)·N_A',
    premissas: [
      { chave: 'volumePraia', label: 'Volume da praia', min: 1, max: 100, passo: 1, padrao: 10, unidade: '×10⁵ m³', fonte: 'estimativa geométrica', transformar: (r) => r * 1e5 },
      { chave: 'diametroGrao', label: 'Diâmetro do grão', min: 0.1, max: 1, passo: 0.05, padrao: 0.5, unidade: 'mm', fonte: 'granulometria, areia fina-média', transformar: (r) => r / 1000 },
    ],
    constantes: [
      { label: 'Densidade do quartzo', texto: '2,65 g/cm³', fonte: 'mineralogia' },
      { label: 'Massa molar (SiO₂)', texto: '60 g/mol', fonte: 'IUPAC' },
    ],
    calcular(v) {
      const densidade = 2650, M = 0.06;
      const vGrao = (4 / 3) * Math.PI * Math.pow(v.diametroGrao / 2, 3);
      const Ng = 0.6 * v.volumePraia / vGrao;
      const moles = densidade * vGrao / M;
      const Na = 3 * moles * N_A;
      return [
        { chave: 'Ng', label: 'Grãos na praia', valor: Ng, unidade: 'grãos', tipo: 'ordem', referencia: 1e16, textoReferencia: 'N ~ 10¹⁶ (livro)' },
        { chave: 'Na', label: 'Átomos por grão', valor: Na, unidade: 'átomos', tipo: 'ordem', referencia: 1e19, textoReferencia: 'N ~ 10¹⁹ (livro)' },
      ];
    },
  },
  {
    id: '1.8', titulo: 'Matéria no universo', apresentacao: 'regua',
    formula: 'M = n·m_H·V(R);  N = n·V(R),  V = (4/3)πR³',
    premissas: [
      { chave: 'raio', label: 'Raio do universo', min: 0.1, max: 5, passo: 0.1, padrao: 1, unidade: '×10²⁶ m', fonte: 'ordem de grandeza, estimativa didática', transformar: (r) => r * 1e26 },
      { chave: 'densidade', label: 'Densidade de átomos', min: 0.1, max: 10, passo: 0.1, padrao: 1, unidade: 'átomos/m³', fonte: 'estimativa cosmológica, Moysés cap.1' },
    ],
    constantes: [{ label: 'Massa do hidrogênio', texto: '1,673×10⁻²⁷ kg', fonte: 'CODATA' }],
    calcular(v) {
      const massaH = 1.673e-27;
      const V = (4 / 3) * Math.PI * Math.pow(v.raio, 3);
      const M = v.densidade * massaH * V;
      const N = v.densidade * V;
      return [
        { chave: 'M', label: 'Massa de matéria', valor: M, unidade: 'kg', tipo: 'ordem', referencia: 1e52, textoReferencia: 'M ~ 10⁵² kg (livro)' },
        { chave: 'N', label: 'Número de átomos', valor: N, unidade: 'átomos', tipo: 'ordem', referencia: 1e79, textoReferencia: 'N ~ 10⁷⁹ (livro)' },
      ];
    },
  },
  {
    id: '1.9', titulo: 'População da Terra em 3000', apresentacao: 'regua',
    formula: 'P = P₀·2ⁿ,  n = (3000−2000)/duplicação',
    premissas: [
      { chave: 'p0', label: 'População inicial (ano 2000)', min: 1, max: 15, passo: 0.5, padrao: 6, unidade: 'bi hab.', fonte: 'época do livro', transformar: (r) => r * 1e9 },
      { chave: 'tempoDuplicacao', label: 'Tempo de duplicação', min: 20, max: 100, passo: 5, padrao: 50, unidade: 'anos', fonte: 'demografia, estimativa' },
    ],
    constantes: [{ label: 'Período', texto: '2000 → 3000', fonte: 'enunciado' }],
    calcular(v) {
      const n = (3000 - 2000) / v.tempoDuplicacao;
      const P = v.p0 * Math.pow(2, n);
      return [{ chave: 'P', label: 'População em 3000', valor: P, unidade: 'hab.', tipo: 'ordem', referencia: 1e16, textoReferencia: 'P ~ 10¹⁶ (livro)' }];
    },
  },
  {
    id: '1.10', titulo: 'Último suspiro de César', apresentacao: 'barra',
    formula: '⟨k⟩ = n²/N,  P = 1 − e^(−⟨k⟩)',
    premissas: [
      { chave: 'volumeFolego', label: 'Volume do fôlego', min: 0.3, max: 1, passo: 0.05, padrao: 0.5, unidade: 'L', fonte: 'volume corrente, fisiologia respiratória' },
    ],
    constantes: [
      { label: 'Volume molar (CNTP)', texto: '22,4 L/mol', fonte: 'IUPAC' },
      { label: 'Massa da atmosfera', texto: '5,1×10¹⁸ kg', fonte: 'estimativa padrão' },
      { label: 'Massa molar do ar', texto: '29 g/mol', fonte: 'composição do ar' },
    ],
    calcular(v) {
      const volumeMolar = 22.4, massaAtm = 5.1e18, massaMolarAr = 0.029;
      const n = (v.volumeFolego / volumeMolar) * N_A; // moléculas por respiração
      const Ntot = (massaAtm / massaMolarAr) * N_A;   // moléculas na atmosfera
      const k = (n * n) / Ntot;
      const P = 1 - Math.exp(-k);
      return [
        { chave: 'k', label: '⟨k⟩ médio', valor: k, unidade: 'moléculas', tipo: 'direto', referencia: 1.7, tolerancia: 0.15, textoReferencia: '⟨k⟩ ≈ 1,7 (livro)' },
        { chave: 'P', label: 'Probabilidade', valor: P, unidade: '', tipo: 'direto', referencia: 0.82, tolerancia: 0.15, textoReferencia: 'P ≈ 0,82 (livro)' },
      ];
    },
  },
  {
    id: '1.16', titulo: 'Areia de Arquimedes', apresentacao: 'regua',
    formula: 'N = V_universo/d³_grão',
    premissas: [
      { chave: 'raio', label: 'Raio do universo (esfera das estrelas fixas)', min: 0.5, max: 5, passo: 0.1, padrao: 2, unidade: '×10¹² m', fonte: 'estimativa histórica, Arquimedes (Sand Reckoner)', transformar: (r) => r * 1e12 },
      { chave: 'diametroGrao', label: 'Diâmetro do grão de areia', min: 0.05, max: 0.5, passo: 0.01, padrao: 0.1, unidade: 'mm', fonte: 'granulometria, areia fina', transformar: (r) => r / 1000 },
    ],
    calcular(v) {
      const V = (4 / 3) * Math.PI * Math.pow(v.raio, 3);
      const vGrao = (4 / 3) * Math.PI * Math.pow(v.diametroGrao / 2, 3);
      const N = V / vGrao;
      return [{ chave: 'N', label: 'Grãos de areia', valor: N, unidade: 'grãos', tipo: 'ordem', referencia: 1e50, textoReferencia: 'N < 10⁵¹ (livro)' }];
    },
  },
];

// --------------------------------------------------------
// CAPÍTULO 03: AUTOTESTE DE SANIDADE (os 8 casos, valores-padrão)
// --------------------------------------------------------
function valoresPadrao(caso) {
  const v = {};
  caso.premissas.forEach((p) => { v[p.chave] = (p.transformar || ((x) => x))(p.padrao); });
  return v;
}
function autoteste() {
  CASOS.forEach((caso) => {
    const resultados = caso.calcular(valoresPadrao(caso));
    resultados.forEach((r) => {
      const cmp = compararResultado(r);
      console.assert(cmp.confere, 'Fermi ' + caso.id + ' (' + r.chave + '): premissas-padrão deveriam conferir com o livro');
    });
  });
}

// --------------------------------------------------------
// CAPÍTULO 04: FORMATAÇÃO (vírgula decimal, notação científica)
// --------------------------------------------------------
const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
function sobrescrito(n) { return String(Math.round(n)).split('').map((c) => SUP[c] || c).join(''); }
function fmt(n, casas) { return (casas == null ? n.toFixed(1) : n.toFixed(casas)).replace('.', ','); }
function fmtCientifico(valor) {
  if (!(valor > 0)) return '0';
  const exp = Math.floor(Math.log10(valor));
  const mant = valor / Math.pow(10, exp);
  return fmt(mant, 1) + '×10' + sobrescrito(exp);
}
// Mesma conta de fmtCientifico, mas em HTML com mantissa e expoente em
// canais tipográficos distintos (arXiv 2404.15150: o que importa numa
// ordem de grandeza é a década, não o dígito — por isso o expoente
// ganha destaque visual sobre a mantissa).
function fmtCientificoHTML(valor) {
  if (!(valor > 0)) return '0';
  const exp = Math.floor(Math.log10(valor));
  const mant = valor / Math.pow(10, exp);
  return '<span class="fis-mant">' + fmt(mant, 1) + '×10</span><strong class="fis-exp">' + sobrescrito(exp) + '</strong>';
}
console.assert(fmtCientifico(5e5).replace(/<[^>]*>/g, '') === fmtCientificoHTML(5e5).replace(/<[^>]*>/g, ''),
  'fmtCientificoHTML deve exibir o mesmo texto de fmtCientifico, só com marcação a mais');
function clamp(x, min, max) { return Math.min(max, Math.max(min, x)); }

// Âncora relacionável por caso (McCandless: nunca número nu) — texto
// curto e fonte citada, indexado por "id:chave" do resultado principal
// de cada caso. Puramente descritivo: não participa de nenhum cálculo.
const ANCORAS = {
  '1.1:N': { texto: 'N ~ 10⁵ ≈ assentos do Maracanã', fonte: 'capacidade de estádio, ordem de grandeza' },
  '1.3:V': { texto: 'V ~ 10⁶ m³ ≈ 400 piscinas olímpicas', fonte: 'piscina olímpica, 2500 m³' },
  '1.4:N': { texto: 'N ~ 10¹² ≈ grãos de areia numa praia pequena', fonte: 'estimativa comparativa' },
  '1.5:Ng': { texto: 'N ~ 10¹⁶ ≈ estrelas em 100 galáxias como a Via Láctea', fonte: 'estimativa comparativa' },
  '1.8:M': { texto: 'M ~ 10⁵² kg ≈ massa de bilhões de galáxias', fonte: 'estimativa comparativa' },
  '1.9:P': { texto: 'P ~ 10¹⁶ ≈ 10 mil vezes a população atual', fonte: 'ONU, população mundial ~10¹⁰' },
  '1.16:N': { texto: 'N ~ 10⁵⁰ ≈ grãos de areia em todas as praias da Terra', fonte: 'The Sand Reckoner, Arquimedes' },
};

// --------------------------------------------------------
// CAPÍTULO 05: CONSTRUÇÃO DO MÓDULO (DOM, sliders, régua)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};
  const uid = 'fer' + Math.random().toString(36).slice(2, 8);

  container.innerHTML =
    '<div class="lab-stage fis-fermiStage" tabindex="0" role="group" ' +
      'aria-label="Estimativa de Fermi. Números 1 a 8 trocam de caso, setas ajustam o controle com foco, R restaura as premissas.">' +
      '<div class="lab-chips" data-chips></div>' +
      '<div data-palco style="flex:1; display:flex; flex-direction:column; justify-content:center; gap:10px; padding:4px 2px;"></div>' +
      '<p class="lab-hint" aria-live="polite" data-dica>Ajuste as premissas — a ordem de grandeza aparece ao vivo</p>' +
    '</div>' +
    '<aside class="lab-panel" aria-label="Premissas, fórmula e resultado">' +
      '<section class="lab-card">' +
        '<h2>Premissas</h2>' +
        '<div data-premissas></div>' +
        '<div class="lab-row"><span class="lab-key">Ação</span>' +
          '<button class="lab-btn" type="button" data-reset aria-keyshortcuts="R">Resetar premissas</button>' +
        '</div>' +
      '</section>' +
      '<section class="lab-card" data-constantesCard hidden>' +
        '<h2>Constantes</h2>' +
        '<div data-constantes></div>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Fórmula</h2>' +
        '<p class="fis-rotulo" data-formula></p>' +
      '</section>' +
      '<section class="lab-card">' +
        '<h2>Resultado</h2>' +
        '<div data-resultados></div>' +
      '</section>' +
    '</aside>';

  container.style.display = 'grid';
  container.style.minHeight = '0';
  container.style.height = '100%';
  function ajustarLayout() {
    container.style.gridTemplate = container.clientWidth < 860 ? '56vh 1fr / 1fr' : '1fr / 1fr 320px';
  }
  ajustarLayout();

  const $ = (sel) => container.querySelector(sel);
  const elChips = $('[data-chips]');
  const elPalco = $('[data-palco]');
  const dica = $('[data-dica]');
  const elPremissas = $('[data-premissas]');
  const elConstantesCard = $('[data-constantesCard]');
  const elConstantes = $('[data-constantes]');
  const elFormula = $('[data-formula]');
  const elResultados = $('[data-resultados]');
  const bReset = $('[data-reset]');
  const palco = $('.fis-fermiStage');

  // --- 05.1: chips dos 8 casos ---
  let casoAtual = CASOS[0];
  let janela = null; // {minExp, maxExp} — fixa por caso, recalculada só ao trocar

  CASOS.forEach((caso, i) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'lab-chip' + (i === 0 ? ' is-on' : '');
    chip.textContent = caso.id + ' ' + caso.titulo;
    chip.setAttribute('data-casoId', caso.id);
    chip.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    chip.addEventListener('click', () => selecionarCaso(caso));
    elChips.appendChild(chip);
  });

  function calcularJanela(caso) {
    const principal = caso.calcular(valoresPadrao(caso))[0];
    const ordemRef = Math.log10(principal.referencia);
    return { minExp: Math.floor(ordemRef) - 5, maxExp: Math.floor(ordemRef) + 5 };
  }

  // --- 05.2: monta os sliders de premissa do caso atual ---
  const sliders = []; // { premissa, input, output }
  function montarPremissas(caso) {
    elPremissas.innerHTML = '';
    sliders.length = 0;
    caso.premissas.forEach((p) => {
      const linha = document.createElement('div');
      linha.className = 'lab-row';
      const id = uid + caso.id.replace('.', '_') + p.chave;
      linha.innerHTML =
        '<label class="lab-key" for="' + id + '">' + p.label + ' <span style="opacity:.6;">(' + p.fonte + ')</span></label>' +
        '<output id="' + id + 'Out"></output>';
      const input = document.createElement('input');
      input.className = 'ds-range';
      input.type = 'range'; input.id = id;
      input.min = String(p.min); input.max = String(p.max); input.step = String(p.passo); input.value = String(p.padrao);
      elPremissas.appendChild(linha);
      elPremissas.appendChild(input);
      const output = document.getElementById(id + 'Out');
      sliders.push({ premissa: p, input: input, output: output });
      input.addEventListener('input', aoMudarSlider);
    });

    if (caso.constantes && caso.constantes.length) {
      elConstantesCard.hidden = false;
      elConstantes.innerHTML = caso.constantes.map((c) =>
        '<div class="lab-row"><span class="lab-key">' + c.label + ' <span style="opacity:.6;">(' + c.fonte + ')</span></span><output>' + c.texto + '</output></div>'
      ).join('');
    } else {
      elConstantesCard.hidden = true;
      elConstantes.innerHTML = '';
    }
  }

  // --- 05.3: lê valores transformados dos sliders ---
  function lerValores() {
    const v = {};
    sliders.forEach((s) => { v[s.premissa.chave] = (s.premissa.transformar || ((x) => x))(parseFloat(s.input.value)); });
    return v;
  }

  // --- 05.4: régua logarítmica (HTML/CSS puro, sem canvas) ---
  let regua = null; // elementos da régua quando apresentacao==='regua'
  let barra = null; // elementos da barra de progresso quando apresentacao==='barra'

  function montarPalco(caso) {
    elPalco.innerHTML = '';
    regua = null; barra = null;
    if (caso.apresentacao === 'barra') {
      elPalco.innerHTML =
        '<div style="display:flex; flex-direction:column; gap:6px; padding:0 8px;">' +
          '<div style="height:28px; border-radius:8px; background:rgba(169,211,255,0.12); overflow:hidden; position:relative;">' +
            '<div data-barraFill style="position:absolute; left:0; top:0; bottom:0; width:0%; background:#5aa8f5; transition:width .2s ease, background-color .15s ease;"></div>' +
            '<div data-barraMarkerLivro title="Valor do livro" style="position:absolute; top:-3px; bottom:-3px; width:0; border-left:2px dashed rgba(232,241,247,0.75); transform:translateX(-1px);"></div>' +
          '</div>' +
          '<p class="fis-rotulo" data-barraLabel style="text-align:center;">P = 0%</p>' +
        '</div>';
      barra = { fill: $('[data-barraFill]'), label: $('[data-barraLabel]'), markerLivro: $('[data-barraMarkerLivro]') };
      return;
    }
    // régua: trilho com marcas de década, zona-sombra ±1 década (o
    // elemento mais importante do capítulo — é ela que prova a
    // robustez de Fermi), marcador do calculado (cor confere/diverge)
    // e marcador tracejado do livro.
    elPalco.innerHTML =
      '<div role="img" aria-label="Régua logarítmica. O marcador colorido é o valor calculado (verde quando confere com o livro, laranja quando diverge); o marcador tracejado é o valor do livro." ' +
        'style="position:relative; height:70px; margin:0 10px;">' +
        '<div data-trilho style="position:absolute; left:0; right:0; top:28px; height:2px; background:rgba(169,211,255,0.25);"></div>' +
        '<div data-bandas style="position:absolute; left:0; right:0; top:18px; height:22px; border-radius:4px; overflow:hidden;"></div>' +
        '<div data-sombra style="position:absolute; top:14px; height:30px; background:var(--tint-2); border:1px dashed rgba(90,168,245,0.65); border-radius:5px;"></div>' +
        '<div data-ticks style="position:absolute; left:0; right:0; top:0; bottom:0;"></div>' +
        '<div data-markerLivro title="Valor do livro" style="position:absolute; top:10px; width:0; height:40px; border-left:2px dashed rgba(232,241,247,0.55); transform:translateX(-1px);"></div>' +
        '<div data-markerCalc title="Valor calculado" style="position:absolute; top:22px; width:12px; height:12px; border-radius:50%; background:#5aa8f5; box-shadow:0 0 6px rgba(90,168,245,0.7); transform:translate(-6px,-1px); transition:left .2s ease, background-color .15s ease, box-shadow .15s ease;"></div>' +
      '</div>';
    const elTicks = $('[data-ticks]');
    const elBandas = $('[data-bandas]');
    const SERIE = ['var(--serie-1)', 'var(--serie-2)', 'var(--serie-3)', 'var(--serie-4)', 'var(--serie-5)', 'var(--serie-6)'];
    for (let e = janela.minExp; e < janela.maxExp; e++) {
      // faixa de década [e, e+1): cor alternada por série — a unidade
      // visual primária da régua, não o traço fino do tick.
      const pos = ((e - janela.minExp) / (janela.maxExp - janela.minExp)) * 100;
      const largura = (1 / (janela.maxExp - janela.minExp)) * 100;
      const banda = document.createElement('div');
      const cor = SERIE[((e % SERIE.length) + SERIE.length) % SERIE.length];
      banda.style.cssText = 'position:absolute; top:0; bottom:0; left:' + pos + '%; width:' + largura + '%; background:' + cor + '; opacity:' + (e % 2 === 0 ? 0.16 : 0.09) + ';';
      elBandas.appendChild(banda);
    }
    for (let e = janela.minExp; e <= janela.maxExp; e++) {
      const pos = ((e - janela.minExp) / (janela.maxExp - janela.minExp)) * 100;
      // hierarquia: múltiplos de 3 (10³,10⁶,10⁹...) ganham tick mais
      // alto/grosso e label em peso cheio — são as décadas "âncora".
      const destaque = e % 3 === 0;
      const tick = document.createElement('div');
      tick.style.cssText = 'position:absolute; top:' + (destaque ? 18 : 24) + 'px; bottom:14px; left:' + pos + '%; width:' + (destaque ? 2 : 1) + 'px; background:' + (destaque ? 'rgba(232,241,247,0.55)' : 'rgba(169,211,255,0.28)') + ';';
      elTicks.appendChild(tick);
      const label = document.createElement('span');
      label.textContent = '10' + sobrescrito(e);
      label.style.cssText = 'position:absolute; bottom:-2px; left:' + pos + '%; transform:translateX(-50%); font:' + (destaque ? '700 11px' : '600 10px') + ' system-ui, sans-serif; color:' + (destaque ? 'var(--label)' : 'rgba(232,241,247,0.6)') + ';';
      elTicks.appendChild(label);
    }
    regua = { sombra: $('[data-sombra]'), markerCalc: $('[data-markerCalc]'), markerLivro: $('[data-markerLivro]') };
  }

  function posicaoNaJanela(valor) {
    return clamp(((Math.log10(valor) - janela.minExp) / (janela.maxExp - janela.minExp)) * 100, 0, 100);
  }

  function atualizarRegua(principal, cmp) {
    if (!regua) return;
    const cor = cmp.confere ? 'var(--green)' : 'var(--orange)';
    regua.markerCalc.style.left = posicaoNaJanela(principal.valor) + '%';
    regua.markerCalc.style.background = cor;
    regua.markerCalc.style.boxShadow = '0 0 6px ' + cor;
    regua.markerLivro.style.left = posicaoNaJanela(principal.referencia) + '%';
    const refExp = Math.log10(principal.referencia);
    const esq = clamp(((refExp - 1 - janela.minExp) / (janela.maxExp - janela.minExp)) * 100, 0, 100);
    const dir = clamp(((refExp + 1 - janela.minExp) / (janela.maxExp - janela.minExp)) * 100, 0, 100);
    regua.sombra.style.left = esq + '%';
    regua.sombra.style.width = (dir - esq) + '%';
  }

  function atualizarBarra(principal, cmp) {
    if (!barra) return;
    const pct = clamp(principal.valor * 100, 0, 100);
    barra.fill.style.width = pct + '%';
    barra.fill.style.background = cmp.confere ? 'var(--green)' : 'var(--orange)';
    barra.markerLivro.style.left = clamp(principal.referencia * 100, 0, 100) + '%';
    barra.label.textContent = 'P = ' + fmt(pct, 0) + '%';
  }

  // --- 05.5: card de resultado — todas as linhas, cada uma com pill ---
  function atualizarResultados(resultados) {
    elResultados.innerHTML = resultados.map((r) => {
      const cmp = compararResultado(r);
      const texto = r.tipo === 'direto' ? fmt(r.valor, 2) : fmtCientificoHTML(r.valor);
      const ancora = ANCORAS[casoAtual.id + ':' + r.chave];
      return (
        '<div class="lab-row"><span class="lab-key">' + r.label + '</span>' +
          '<span class="fis-par">' +
            '<output>' + texto + ' ' + r.unidade + '</output>' +
            '<output style="opacity:.7;">× ' + r.textoReferencia + '</output>' +
          '</span>' +
        '</div>' +
        '<div class="lab-row"><span class="lab-key">' +
          (r.tipo === 'direto' ? 'erro relativo' : 'Δ décadas') + '</span>' +
          '<span class="fis-par">' +
            '<output>' + (r.tipo === 'direto' ? fmt(cmp.erroRelativo * 100, 0) + '%' : cmp.deltaDecadas) + '</output>' +
            '<span class="ds-pill ' + (cmp.confere ? 'is-ok' : 'is-wait') + '" style="transition:background-color .15s ease, color .15s ease;">' +
              (cmp.confere ? 'Confere' : 'Divergindo') + '</span>' +
          '</span>' +
        '</div>' +
        (ancora ? '<p class="fis-ancora">' + ancora.texto + ' <span class="fis-fonte">— ' + ancora.fonte + '</span></p>' : '')
      );
    }).join('');
  }

  // --- 05.6: recálculo completo a partir dos sliders atuais ---
  function recalcular() {
    const v = lerValores();
    const resultados = casoAtual.calcular(v);
    atualizarResultados(resultados);
    if (casoAtual.apresentacao === 'barra') {
      const principal = resultados.find((r) => r.chave === 'P') || resultados[0];
      atualizarBarra(principal, compararResultado(principal));
    } else {
      atualizarRegua(resultados[0], compararResultado(resultados[0]));
    }
  }

  function atualizarRotulosSliders() {
    sliders.forEach((s) => {
      s.output.textContent = fmt(parseFloat(s.input.value), s.premissa.passo < 1 ? 2 : 1) + ' ' + s.premissa.unidade;
    });
  }

  function aoMudarSlider() { atualizarRotulosSliders(); recalcular(); }

  // --- 05.7: seleção de caso, formatação de fórmula ---
  function selecionarCaso(caso) {
    casoAtual = caso;
    container.querySelectorAll('[data-casoId]').forEach((chip) => {
      const on = chip.getAttribute('data-casoId') === caso.id;
      chip.classList.toggle('is-on', on);
      chip.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    janela = caso.apresentacao === 'regua' ? calcularJanela(caso) : null;
    montarPremissas(caso);
    montarPalco(caso);
    elFormula.textContent = caso.formula;
    atualizarRotulosSliders();
    recalcular();
    dica.textContent = 'Ajuste as premissas — a ordem de grandeza aparece ao vivo';
  }

  // --- 05.8: resetar premissas (com flash nos sliders) ---
  function resetarPremissas() {
    sliders.forEach((s) => {
      s.input.value = String(s.premissa.padrao);
      s.input.style.transition = 'outline-color .15s ease';
      s.input.style.outline = '2px solid rgba(90,168,245,0.55)';
      setTimeout(() => { s.input.style.outline = ''; }, 220);
    });
    atualizarRotulosSliders();
    recalcular();
  }
  bReset.addEventListener('click', resetarPremissas);

  // --- 05.9: teclado — 1-8 troca de caso, R restaura, ←→ já é nativo do range ---
  function aoTeclado(e) {
    const alvo = document.activeElement;
    const emControle = alvo && /^(INPUT|BUTTON)$/.test(alvo.tagName);
    const digito = parseInt(e.key, 10);
    if (digito >= 1 && digito <= CASOS.length && !emControle) {
      selecionarCaso(CASOS[digito - 1]); e.preventDefault();
    } else if (e.key.toLowerCase() === 'r' && !emControle) {
      resetarPremissas(); e.preventDefault();
    }
  }
  container.addEventListener('keydown', aoTeclado);

  const ro = new ResizeObserver(() => { ajustarLayout(); });
  ro.observe(container);

  // --- início ---
  selecionarCaso(CASOS[0]);
  autoteste();

  return {
    destruir() {
      ro.disconnect();
      container.innerHTML = '';
    },
  };
}
