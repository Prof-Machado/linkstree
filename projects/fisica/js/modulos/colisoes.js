// ============================================================
// FÍSICA — Mecânica · Colisões (cap. 9)
// Módulo isolado: `montar(container, utilidades)` preenche o
// container recebido com toda a cena, controles e painel; física
// pura (testável por `node`) fica nas funções exportadas no topo.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — sem DOM, fonte da verdade
// --------------------------------------------------------

// Restituição sempre travada em [0,1] — nunca deixa e sair da
// faixa física por erro de digitação/slider.
export function clampRestituicao(e) {
  return Math.min(1, Math.max(0, e));
}

// Colisão 1D clássica (cap. 9, Moysés): v1', v2' pela fórmula
// fechada com restituição e. e=1 → elástica; e=0 → perfeitamente
// inelástica (as duas fórmulas convergem para v_f comum).
export function colisao1D(m1, v1, m2, v2, e) {
  const eC = clampRestituicao(e);
  const mt = m1 + m2;
  const v1p = ((m1 - eC * m2) * v1 + (1 + eC) * m2 * v2) / mt;
  const v2p = ((m2 - eC * m1) * v2 + (1 + eC) * m1 * v1) / mt;
  return { v1p: v1p, v2p: v2p };
}

// Colisão 2D oblíqua: decompõe nas direções normal (linha de
// centros) e tangencial, aplica a fórmula 1D só na normal — a
// tangencial não muda (esferas lisas, sem atrito de contato) —
// e recompõe os vetores. Erro crítico que isso evita: aplicar a
// fórmula 1D direto às velocidades totais.
export function colisao2D(m1, v1, m2, v2, e, normal) {
  const nn = Math.hypot(normal.x, normal.y) || 1;
  const n = { x: normal.x / nn, y: normal.y / nn };
  const t = { x: -n.y, y: n.x };
  const u1n = v1.x * n.x + v1.y * n.y;
  const u1t = v1.x * t.x + v1.y * t.y;
  const u2n = v2.x * n.x + v2.y * n.y;
  const u2t = v2.x * t.x + v2.y * t.y;
  const r = colisao1D(m1, u1n, m2, u2n, e);
  return {
    v1: { x: r.v1p * n.x + u1t * t.x, y: r.v1p * n.y + u1t * t.y },
    v2: { x: r.v2p * n.x + u2t * t.x, y: r.v2p * n.y + u2t * t.y },
  };
}

// Instante de colisão por interseção analítica de círculos no
// tempo (|Δp0 + Δv·t| = r1+r2), evita tunelamento a alta
// velocidade porque não depende do tamanho do passo. Retorna o
// menor t≥0, ou null se as esferas nunca se tocam (já passaram
// uma pela outra ou se afastam).
export function tempoColisao(p1, v1, r1, p2, v2, r2) {
  const dp = { x: p2.x - p1.x, y: p2.y - p1.y };
  const dv = { x: v2.x - v1.x, y: v2.y - v1.y };
  const somaR = r1 + r2;
  const c = dp.x * dp.x + dp.y * dp.y - somaR * somaR;
  if (c <= 0) return 0; // já encostando/sobrepostas
  const a = dv.x * dv.x + dv.y * dv.y;
  if (a < 1e-12) return null; // velocidade relativa nula: nunca se tocam
  const b = 2 * (dp.x * dv.x + dp.y * dv.y);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  const t1 = (-b - sq) / (2 * a);
  const t2 = (-b + sq) / (2 * a);
  const cands = [t1, t2].filter((t) => t >= 0).sort((x, y) => x - y);
  return cands.length ? cands[0] : null;
}

export function energiaCinetica(m, v) {
  return 0.5 * m * (v.x * v.x + v.y * v.y);
}

// ΔEc negativo pequeno (ruído de ponto flutuante) nunca pode
// aparecer na tela como "energia surgindo do nada".
export function zerarEpsilon(x, eps) {
  return Math.abs(x) < (eps || 1e-6) ? 0 : x;
}

// --- Sub-modo 1: referencial do centro de massa (9.3,9.4,9.12,9.14,9.19) ---
// V_CM = (m1v1+m2v2)/M; v_i' = v_i - V_CM. No CM, p1'+p2'=0 sempre
// (reaproveita as velocidades do laboratório, só subtrai V_CM de novo).
export function calcularCM(m1, v1, m2, v2) {
  const M = m1 + m2;
  const vcm = { x: (m1 * v1.x + m2 * v2.x) / M, y: (m1 * v1.y + m2 * v2.y) / M };
  return {
    vcm: vcm,
    v1cm: { x: v1.x - vcm.x, y: v1.y - vcm.y },
    v2cm: { x: v2.x - vcm.x, y: v2.y - vcm.y },
  };
}

export function anguloVetor(v) {
  return Math.atan2(v.y, v.x);
}

// --- Sub-modo 2: restituição experimental / quique (3º modo) ---
// Queda livre até o chão, bate com v→e·v (reaproveita colisao1D com
// "chão" de massa fictícia enorme), sobe até h_n=e²h_{n-1}, repete
// até h<h_min. e_medido=√(h_depois/h_antes) deve bater com o e do
// slider — é a prova visual/numérica da restituição.
export function velocidadeQueda(h, g) {
  return Math.sqrt(2 * (g || 9.8) * Math.max(0, h));
}

export function quicarAlturas(h0, e, g, hMin) {
  g = g || 9.8;
  hMin = hMin == null ? 0.02 : hMin;
  const eC = clampRestituicao(e);
  const quiques = [];
  let hAntes = h0;
  let n = 0;
  while (hAntes >= hMin && n < 50) {
    n += 1;
    const vImpacto = velocidadeQueda(hAntes, g);
    const r = colisao1D(1, -vImpacto, 1e9, 0, eC); // "chão" = massa ~infinita
    const vSaida = r.v1p;
    const hDepois = (vSaida * vSaida) / (2 * g);
    const eMedido = Math.sqrt(hDepois / hAntes);
    quiques.push({ n: n, hAntes: hAntes, hDepois: hDepois, eMedido: eMedido });
    hAntes = hDepois;
  }
  return quiques;
}

// --- Sub-modo 3: pêndulo balístico (9.8, estrutura de 9.9) ---
// Colisão perfeitamente inelástica (e=0, reaproveita colisao1D) dá
// a velocidade comum V; a energia só entra depois, na subida —
// nunca na colisão em si. h trava em L (fio nunca fica frouxo e
// "passa" de 90°); acima disso sinaliza "projétil forte demais".
export function penduloBalistico(mBala, vBala, mBloco, g, comprimento) {
  g = g || 9.8;
  const r = colisao1D(mBala, vBala, mBloco, 0, 0);
  const V = r.v1p;
  const hIdeal = (V * V) / (2 * g);
  const excedeu = hIdeal > comprimento;
  const h = Math.min(hIdeal, comprimento);
  const thetaMax = Math.acos(1 - h / comprimento);
  const vMedido = ((mBala + mBloco) / mBala) * Math.sqrt(2 * g * h);
  return { V: V, h: h, thetaMax: thetaMax, vMedido: vMedido, excedeu: excedeu };
}

// Variante "atravessa" (réplica de 9.8 com projétil vazando o bloco):
// m(v_entra-v_saída)=M·V — ainda só momento, sem energia na colisão.
export function penduloAtravessa(mBala, vEntra, vSaida, mBloco) {
  return (mBala * (vEntra - vSaida)) / mBloco;
}

// --------------------------------------------------------
// CAPÍTULO 02: AUTOTESTE DE INVARIANTE (usado por tests/*.mjs,
// mas também roda aqui como console.assert de sanidade)
// --------------------------------------------------------
function autoteste() {
  const r1 = colisao1D(2, 5, 2, -3, 1);
  console.assert(Math.abs(r1.v1p + 3) < 1e-9 && Math.abs(r1.v2p - 5) < 1e-9,
    'colisões: 1D elástica massas iguais deveria trocar velocidades');
  const r2 = colisao2D(1, { x: 4, y: 0 }, 1, { x: 0, y: 0 }, 1, { x: Math.cos(0.5), y: Math.sin(0.5) });
  const dot = r2.v1.x * r2.v2.x + r2.v1.y * r2.v2.y;
  console.assert(Math.abs(dot) < 1e-6, 'colisões: 2D elástica massas iguais deveria sair perpendicular');
  const cm = calcularCM(2, { x: 5, y: 0 }, 3, { x: -2, y: 0 });
  const pCm = 2 * cm.v1cm.x + 3 * cm.v2cm.x;
  console.assert(Math.abs(pCm) < 1e-9, 'colisões: p1\'+p2\'=0 no referencial do CM');
  const quiques = quicarAlturas(2, 0.7);
  console.assert(Math.abs(quiques[0].eMedido - 0.7) < 1e-6, 'colisões: e_medido do quique deveria bater com e');
  const pend = penduloBalistico(0.01, 300, 2, 9.8, 1);
  console.assert(Math.abs(pend.vMedido - 300) < 0.5, 'colisões: pêndulo balístico deveria reconstruir v_bala por h');
  return { r1: r1, r2: r2, dot: dot, cm: cm, quiques: quiques, pend: pend };
}

// --------------------------------------------------------
// CAPÍTULO 03: CONSTRUÇÃO DO MÓDULO (DOM, cena, interação)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};
  const uid = 'col' + Math.random().toString(36).slice(2, 8);

  // --- 03.1: esqueleto HTML (classes já existentes do system.css) ---
  container.innerHTML = `
    <div class="lab-stage fis-colStage" tabindex="0" role="img"
      aria-label="Colisão entre dois corpos. Setas ajustam o controle com foco, Enter colide, Espaço pausa, R reinicia.">
      <div class="fis-colCenas" data-cenas style="position:absolute;inset:0;display:grid;gap:4px;min-width:0;min-height:0;">
        <canvas class="fis-colTela" data-telaLab style="display:block;width:100%;height:100%;min-width:0;min-height:0;touch-action:none;"></canvas>
        <canvas class="fis-colTela" data-telaCm hidden style="display:block;width:100%;height:100%;min-width:0;min-height:0;touch-action:none;"></canvas>
      </div>
      <p class="lab-hint" aria-live="polite" data-dica>Ajuste os controles e aperte Colidir</p>
    </div>
    <aside class="lab-panel" aria-label="Controles e invariante de colisão">
      <section class="lab-card">
        <h2>Modo</h2>
        <div class="ds-segmented" role="tablist" aria-label="Modo de colisão" data-modo>
          <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-valor="1d">1D</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-valor="2d">2D</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-valor="quique">Quique</button>
          <button class="ds-segment" type="button" role="tab" aria-selected="false" data-valor="pendulo">Pêndulo</button>
        </div>
        <div class="lab-row" hidden data-rowAngulo>
          <label class="lab-key" for="${uid}Angulo">Ângulo de impacto</label>
          <output id="${uid}OAngulo">30°</output>
        </div>
        <input hidden class="ds-range" id="${uid}Angulo" type="range" min="0" max="90" step="1" value="30" data-rowAngulo>
        <div class="lab-row" data-rowCm>
          <label class="lab-key" for="${uid}Cm">Mostrar no CM</label>
          <label class="ds-switch"><input type="checkbox" id="${uid}Cm"><span></span></label>
        </div>
      </section>
      <section class="lab-card" data-cardCorpo1>
        <h2>Corpo 1</h2>
        <div class="lab-row"><label class="lab-key" for="${uid}M1">Massa</label><output id="${uid}OM1">2,0 kg</output></div>
        <input class="ds-range" id="${uid}M1" type="range" min="0.1" max="20" step="0.1" value="2">
        <div class="lab-row"><label class="lab-key" for="${uid}V1">Velocidade</label><output id="${uid}OV1">5,0 m/s</output></div>
        <input class="ds-range" id="${uid}V1" type="range" min="-20" max="20" step="0.5" value="5">
      </section>
      <section class="lab-card" data-cardCorpo2>
        <h2>Corpo 2</h2>
        <div class="lab-row"><label class="lab-key" for="${uid}M2">Massa</label><output id="${uid}OM2">2,0 kg</output></div>
        <input class="ds-range" id="${uid}M2" type="range" min="0.1" max="20" step="0.1" value="2">
        <div class="lab-row"><label class="lab-key" for="${uid}V2">Velocidade</label><output id="${uid}OV2">-3,0 m/s</output></div>
        <input class="ds-range" id="${uid}V2" type="range" min="-20" max="20" step="0.5" value="-3">
      </section>
      <section class="lab-card" data-cardCm hidden>
        <h2>Centro de massa</h2>
        <div class="lab-row"><span class="lab-key">V_CM</span><output data-vCm>—</output></div>
        <div class="lab-row"><span class="lab-key">p1' / p2'</span><output data-pCm>—</output></div>
        <div class="lab-row" data-rowChi hidden><span class="lab-key">χ no CM</span><output data-chiCm>—</output></div>
      </section>
      <section class="lab-card" data-cardQuique hidden>
        <h2>Quique</h2>
        <div class="lab-row"><label class="lab-key" for="${uid}H0">Altura inicial</label><output id="${uid}OH0">2,0 m</output></div>
        <input class="ds-range" id="${uid}H0" type="range" min="0.2" max="3" step="0.1" value="2">
        <table class="fis-quiqueTab" data-tabQuique aria-label="Quiques (altura antes/depois e e medido)">
          <thead><tr><th>#</th><th>h antes</th><th>h depois</th><th>e medido</th></tr></thead>
          <tbody data-corpoQuique></tbody>
        </table>
      </section>
      <section class="lab-card" data-cardPendulo hidden>
        <h2>Pêndulo balístico</h2>
        <div class="lab-row"><label class="lab-key" for="${uid}MBala">Massa da bala</label><output id="${uid}OMBala">10 g</output></div>
        <input class="ds-range" id="${uid}MBala" type="range" min="1" max="20" step="1" value="10">
        <div class="lab-row"><label class="lab-key" for="${uid}MBloco">Massa do bloco</label><output id="${uid}OMBloco">2,0 kg</output></div>
        <input class="ds-range" id="${uid}MBloco" type="range" min="0.5" max="5" step="0.1" value="2">
        <div class="lab-row"><label class="lab-key" for="${uid}L">Fio (visual)</label><output id="${uid}OL">1,0 m</output></div>
        <input class="ds-range" id="${uid}L" type="range" min="0.5" max="2" step="0.1" value="1">
        <div class="lab-row"><label class="lab-key" for="${uid}VBala">Velocidade da bala <span data-cadeado>🔒</span></label><output id="${uid}OVBala">? m/s</output></div>
        <input class="ds-range" id="${uid}VBala" type="range" min="50" max="500" step="5" value="300">
        <div class="lab-row">
          <label class="lab-key" for="${uid}Atravessa">Bala atravessa</label>
          <label class="ds-switch"><input type="checkbox" id="${uid}Atravessa"><span></span></label>
        </div>
        <div class="lab-row" hidden data-rowVSaida>
          <label class="lab-key" for="${uid}VSaida">Velocidade de saída</label><output id="${uid}OVSaida">80 m/s</output>
        </div>
        <input hidden class="ds-range" id="${uid}VSaida" type="range" min="0" max="300" step="5" value="80" data-rowVSaida>
        <div class="lab-row">
          <span class="lab-key">V após colisão</span><output data-vPendulo>—</output>
        </div>
        <div class="lab-row">
          <span class="lab-key">h no ápice</span><output data-hPendulo>—</output>
        </div>
        <div class="lab-row">
          <span class="lab-key">v medido × v real</span>
          <span class="fis-par"><output data-vCompara>—</output><span class="ds-pill is-wait" data-vPill>—</span></span>
        </div>
        <button class="lab-btn" type="button" data-revelar disabled>Revelar v real</button>
      </section>
      <section class="lab-card" data-cardAcao>
        <h2>Restituição</h2>
        <div class="lab-row" data-rowE><label class="lab-key" for="${uid}E">e</label><output id="${uid}OE">1,00 (elástica)</output></div>
        <input class="ds-range" id="${uid}E" type="range" min="0" max="1" step="0.05" value="1" data-rowE>
        <div class="lab-row" data-rowAcao>
          <span class="lab-key">Ação</span>
          <button class="lab-btn is-primary" type="button" data-colidir aria-keyshortcuts="Enter">Colidir</button>
        </div>
      </section>
      <div data-painelColisaoWrap></div>
      <section class="lab-card" data-cardMomento>
        <h2>Momento p = Σmv</h2>
        <div class="lab-row"><span class="lab-key">antes</span><output data-pAntes>—</output></div>
        <div class="lab-row"><span class="lab-key">depois</span><output data-pDepois>—</output></div>
        <div class="lab-row"><span class="lab-key">|Δp|</span>
          <span class="fis-par"><output data-pErroNum>—</output><span class="ds-pill is-ok" data-pErro>Confere</span></span>
        </div>
      </section>
      <section class="lab-card" data-cardEnergia>
        <h2>Energia cinética</h2>
        <div class="lab-grid">
          <div class="ds-stat"><p class="ds-stat-value" data-keAntes>0,0</p><p class="ds-stat-label">antes (J)</p></div>
          <div class="ds-stat"><p class="ds-stat-value" data-keDepois>0,0</p><p class="ds-stat-label">depois (J)</p></div>
        </div>
        <div class="lab-row"><span class="lab-key">ΔEc</span><output data-deltaKe>0,0 J</output></div>
      </section>
      <section class="lab-card">
        <div class="lab-row"><span class="lab-key">Estado</span><span class="ds-pill is-wait" data-estado>Configurando</span></div>
        <div class="fis-teclas">
          <span class="lab-kbd">Enter</span> colide
          <span class="lab-kbd">Espaço</span> pausa
          <span class="lab-kbd">R</span> reinicia
        </div>
      </section>
    </aside>`;

  // layout em duas colunas dentro do próprio container (classes
  // lab-stage/lab-panel já existem, só a divisão do espaço entre
  // elas precisa ser combinada aqui porque fora de .lab-app elas
  // não têm grid-template herdado).
  container.style.display = 'grid';
  container.style.minHeight = '0';
  container.style.height = '100%';
  // Abaixo de 860px o painel desce pra baixo do palco (mesma regra dos
  // outros módulos) — sem isso o painel fixo de 320px espremia o palco
  // a quase nada em telas de celular.
  function ajustarLayout() {
    container.style.gridTemplate = container.clientWidth < 860 ? '56vh 1fr / 1fr' : '1fr / 1fr 320px';
    cenas.style.gridTemplateColumns = (cmAtivo && (modo === '1d' || modo === '2d'))
      ? (container.clientWidth < 860 ? '1fr' : '1fr 1fr')
      : '1fr';
  }

  const $ = (sel) => container.querySelector(sel);
  const palco = $('.fis-colStage');
  const cenas = $('[data-cenas]');
  const tela = $('[data-telaLab]');
  const telaCm = $('[data-telaCm]');
  const ctx = tela.getContext('2d');
  const ctxCm = telaCm.getContext('2d');
  const dica = $('[data-dica]');
  const segModo = container.querySelectorAll('[data-modo] .ds-segment');
  const rowAngulo = $('[data-rowAngulo]');
  const rAngulo = document.getElementById(uid + 'Angulo');
  const oAngulo = document.getElementById(uid + 'OAngulo');
  const rowCm = $('[data-rowCm]');
  const cCm = document.getElementById(uid + 'Cm');
  const rM1 = document.getElementById(uid + 'M1'), oM1 = document.getElementById(uid + 'OM1');
  const rV1 = document.getElementById(uid + 'V1'), oV1 = document.getElementById(uid + 'OV1');
  const rM2 = document.getElementById(uid + 'M2'), oM2 = document.getElementById(uid + 'OM2');
  const rV2 = document.getElementById(uid + 'V2'), oV2 = document.getElementById(uid + 'OV2');
  const rE = document.getElementById(uid + 'E'), oE = document.getElementById(uid + 'OE');
  const bColidir = $('[data-colidir]');
  const pEstado = $('[data-estado]');
  const oPAntes = $('[data-pAntes]'), oPDepois = $('[data-pDepois]');
  const oPErroNum = $('[data-pErroNum]'), pPErro = $('[data-pErro]');
  const oKeAntes = $('[data-keAntes]'), oKeDepois = $('[data-keDepois]');
  const oDeltaKe = $('[data-deltaKe]');
  const cardCorpo1 = $('[data-cardCorpo1]'), cardCorpo2 = $('[data-cardCorpo2]');
  const cardMomento = $('[data-cardMomento]'), cardEnergia = $('[data-cardEnergia]');
  const cardCm = $('[data-cardCm]'), oVCm = $('[data-vCm]'), oPCm = $('[data-pCm]');
  const rowChi = $('[data-rowChi]'), oChiCm = $('[data-chiCm]');
  const cardQuique = $('[data-cardQuique]'), corpoQuique = $('[data-corpoQuique]');
  const rH0 = document.getElementById(uid + 'H0'), oH0 = document.getElementById(uid + 'OH0');
  const cardPendulo = $('[data-cardPendulo]');
  const rMBala = document.getElementById(uid + 'MBala'), oMBala = document.getElementById(uid + 'OMBala');
  const rMBloco = document.getElementById(uid + 'MBloco'), oMBloco = document.getElementById(uid + 'OMBloco');
  const rL = document.getElementById(uid + 'L'), oL = document.getElementById(uid + 'OL');
  const rVBala = document.getElementById(uid + 'VBala'), oVBala = document.getElementById(uid + 'OVBala');
  const cadeado = $('[data-cadeado]');
  const cAtravessa = document.getElementById(uid + 'Atravessa');
  const rowVSaida = $('[data-rowVSaida]');
  const rVSaida = document.getElementById(uid + 'VSaida'), oVSaida = document.getElementById(uid + 'OVSaida');
  const oVPendulo = $('[data-vPendulo]'), oHPendulo = $('[data-hPendulo]');
  const oVCompara = $('[data-vCompara]'), pVPill = $('[data-vPill]');
  const bRevelar = $('[data-revelar]');
  const cardAcao = $('[data-cardAcao]');
  const rowE = container.querySelectorAll('[data-rowE]');
  const rowAcao = $('[data-rowAcao]');
  const painelColisaoWrap = $('[data-painelColisaoWrap]');

  function fmt(n, casas) { return n.toFixed(casas == null ? 1 : casas).replace('.', ','); }
  function fmtVet(v, casas) { return fmt(v.x, casas) + ', ' + fmt(v.y, casas); }

  // --- 03.2: estado da simulação ---
  let modo = '1d';
  let cmAtivo = false;
  let rodando = false, pausado = false, terminado = false;
  let tSim = 0, tColisao = null, colidiuJa = false;
  let p1 = { x: -6, y: 0 }, p2 = { x: 6, y: 0 };
  let v1 = { x: 5, y: 0 }, v2 = { x: -3, y: 0 };
  let v1Depois = null, v2Depois = null, p1Col = null, p2Col = null;
  let flashT0 = null, flashPonto = null; // instante/ponto do impacto, só para o anel visual
  let invariante = null; // { pAntes, pDepois, keAntes, keDepois, deltaKe }
  let cmInfo = null; // { vcm, v1cmAntes, v2cmAntes, v1cmDepois, v2cmDepois, chi }
  // quique
  let quiques = [], segmentos = [], duracaoQuique = 0, linhaAtual = -1;
  // pêndulo
  let penduloEstado = 'configurando'; // configurando|voando|subindo|apice|revelado
  let penduloInfo = null; // { V, h, thetaMax, vMedido }
  let penduloAngulo = 0;

  // Painel de simulação (padrão do laboratório) — só faz sentido nos
  // sub-modos 1D/2D, onde os dois corpos se movem/colidem no tempo;
  // quique e pêndulo mantêm o botão "Colidir"/"Soltar"/"Lançar" antigo
  // (reaproveita colidir()/alternarPausa()/reiniciar(), sem física nova).
  const painelColisao = montarPainelSimulacao(painelColisaoWrap, {
    titulo: 'Execução (1D/2D)',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'x1', rotulo: 'x₁', unidade: 'm' }, { chave: 'y1', rotulo: 'y₁', unidade: 'm' },
      { chave: 'vx1', rotulo: 'vx₁', unidade: 'm/s' }, { chave: 'vy1', rotulo: 'vy₁', unidade: 'm/s' },
      { chave: 'x2', rotulo: 'x₂', unidade: 'm' }, { chave: 'y2', rotulo: 'y₂', unidade: 'm' },
      { chave: 'vx2', rotulo: 'vx₂', unidade: 'm/s' }, { chave: 'vy2', rotulo: 'vy₂', unidade: 'm/s' },
      { chave: 'px', rotulo: 'pₓ', unidade: 'kg·m/s' }, { chave: 'py', rotulo: 'p_y', unidade: 'kg·m/s' },
      { chave: 'ke', rotulo: 'KE total', unidade: 'J' },
    ],
    seriesGrafico: [{ chave: 'x1', cor: '#5aa8f5' }, { chave: 'x2', cor: '#ff9f0a' }, { chave: 'ke', cor: '#40cbe0' }],
    nomeArquivo: 'colisoes-1d-2d',
    aoRodar() { if (pausado) { alternarPausa(); return; } if (!rodando) colidir(); },
    aoPausar() { if (rodando) alternarPausa(); },
    aoParar() { reiniciar(); },
  });

  // Ponto de leitura único (t, posição/velocidade de cada corpo, momento
  // total px/py, energia cinética total) — reaproveita lerParametros(),
  // posicaoAtual() e energiaCinetica(), nenhuma fórmula nova aqui.
  function registrarPontoColisao(forcar) {
    const par = lerParametros();
    const pos = posicaoAtual();
    const px = par.m1 * pos.v1.x + par.m2 * pos.v2.x;
    const py = par.m1 * pos.v1.y + par.m2 * pos.v2.y;
    const ke = energiaCinetica(par.m1, pos.v1) + energiaCinetica(par.m2, pos.v2);
    painelColisao.registrarPonto({
      t: tSim, x1: pos.p1.x, y1: pos.p1.y, vx1: pos.v1.x, vy1: pos.v1.y,
      x2: pos.p2.x, y2: pos.p2.y, vx2: pos.v2.x, vy2: pos.v2.y, px, py, ke,
    }, forcar);
  }

  function raioM(m) { return 0.28 + 0.12 * Math.cbrt(m); }
  function lerParametros() {
    return {
      m1: parseFloat(rM1.value), m2: parseFloat(rM2.value),
      v1: parseFloat(rV1.value), v2: parseFloat(rV2.value),
      e: parseFloat(rE.value), angulo: parseFloat(rAngulo.value) * Math.PI / 180,
    };
  }

  function atualizarRotulos() {
    oM1.textContent = fmt(parseFloat(rM1.value), 1) + ' kg';
    oM2.textContent = fmt(parseFloat(rM2.value), 1) + ' kg';
    oV1.textContent = fmt(parseFloat(rV1.value), 1) + ' m/s';
    oV2.textContent = fmt(parseFloat(rV2.value), 1) + ' m/s';
    const e = parseFloat(rE.value);
    oE.textContent = fmt(e, 2) + (e >= 0.999 ? ' (elástica)' : e <= 0.001 ? ' (inelástica)' : '');
    oAngulo.textContent = fmt(parseFloat(rAngulo.value), 0) + '°';
    oH0.textContent = fmt(parseFloat(rH0.value), 1) + ' m';
    oMBala.textContent = fmt(parseFloat(rMBala.value), 0) + ' g';
    oMBloco.textContent = fmt(parseFloat(rMBloco.value), 1) + ' kg';
    oL.textContent = fmt(parseFloat(rL.value), 1) + ' m';
    oVBala.textContent = penduloEstado === 'revelado' ? fmt(parseFloat(rVBala.value), 0) + ' m/s' : '? m/s';
    oVSaida.textContent = fmt(parseFloat(rVSaida.value), 0) + ' m/s';
  }

  // Configurando: redesenha a cena ao vivo com os parâmetros dos
  // sliders, antes de rodar (feedback imediato exigido pelo padrão).
  function montarCenaInicial() {
    const par = lerParametros();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    p1 = { x: -6, y: 0 };
    const dy = modo === '2d' ? (r1 + r2) * Math.sin(par.angulo) : 0;
    p2 = { x: 6, y: dy };
    v1 = { x: par.v1, y: 0 };
    v2 = { x: par.v2, y: 0 };
  }

  // --------------------------------------------------------
  // CAPÍTULO 04: SUB-MODO CM — V_CM, p1'/p2' sempre opostos, χ
  // --------------------------------------------------------
  function atualizarCm() {
    if (!cmAtivo || (modo !== '1d' && modo !== '2d')) { cardCm.hidden = true; return; }
    cardCm.hidden = false;
    const par = lerParametros();
    const antes = calcularCM(par.m1, v1, par.m2, v2);
    oVCm.textContent = fmtVet(antes.vcm, 2) + ' m/s';
    if (colidiuJa) {
      const depois = calcularCM(par.m1, v1Depois, par.m2, v2Depois);
      const p1cm = { x: par.m1 * depois.v1cm.x, y: par.m1 * depois.v1cm.y };
      const p2cm = { x: par.m2 * depois.v2cm.x, y: par.m2 * depois.v2cm.y };
      oPCm.textContent = fmtVet(p1cm, 2) + ' / ' + fmtVet(p2cm, 2) + ' kg·m/s';
      const chi = anguloVetor(depois.v1cm) - anguloVetor(antes.v1cm);
      cmInfo = { vcm: antes.vcm, v1cmAntes: antes.v1cm, v2cmAntes: antes.v2cm, v1cmDepois: depois.v1cm, v2cmDepois: depois.v2cm, chi: chi };
      rowChi.hidden = modo !== '2d';
      if (modo === '2d') oChiCm.textContent = fmt(chi * 180 / Math.PI, 1) + '°';
    } else {
      const p1cm = { x: par.m1 * antes.v1cm.x, y: par.m1 * antes.v1cm.y };
      const p2cm = { x: par.m2 * antes.v2cm.x, y: par.m2 * antes.v2cm.y };
      oPCm.textContent = fmtVet(p1cm, 2) + ' / ' + fmtVet(p2cm, 2) + ' kg·m/s';
      rowChi.hidden = true;
      cmInfo = { vcm: antes.vcm, v1cmAntes: antes.v1cm, v2cmAntes: antes.v2cm, v1cmDepois: null, v2cmDepois: null, chi: null };
    }
  }

  // --- 03.3: ação principal — Colidir / Soltar / Lançar ---
  function colidir() {
    if (modo === 'quique') { soltarQuique(); return; }
    if (modo === 'pendulo') { lancarPendulo(); return; }
    const par = lerParametros();
    montarCenaInicial();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    const t = tempoColisao(p1, v1, r1, p2, v2, r2);
    if (t === null) {
      pEstado.className = 'ds-pill is-wait'; pEstado.textContent = 'Não se aproximam';
      dica.textContent = 'As velocidades afastam os corpos — ajuste v1/v2';
      return;
    }
    tColisao = t; tSim = 0; colidiuJa = false;
    v1Depois = null; v2Depois = null; invariante = null;
    rodando = true; pausado = false; terminado = false;
    pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Rodando';
    dica.textContent = 'Espaço pausa, R reinicia';
    travarControles(true);
    painelColisao.definirEstado('rodando');
    registrarPontoColisao(true);
  }

  function travarControles(trava) {
    [rM1, rM2, rV1, rV2, rE, rAngulo, rH0, rMBala, rMBloco, rL, rVBala, rVSaida, cCm, cAtravessa, ...segModo]
      .forEach((el) => { el.disabled = trava; });
  }

  function reiniciar() {
    painelColisao.definirEstado('parado');
    rodando = false; pausado = false; terminado = false;
    tSim = 0; tColisao = null; colidiuJa = false;
    v1Depois = null; v2Depois = null; invariante = null;
    flashT0 = null; flashPonto = null;
    quiques = []; segmentos = []; duracaoQuique = 0; linhaAtual = -1;
    corpoQuique.innerHTML = '';
    penduloEstado = 'configurando'; penduloInfo = null; penduloAngulo = 0;
    bRevelar.disabled = true; cadeado.textContent = '🔒';
    montarCenaInicial();
    pEstado.className = 'ds-pill is-wait'; pEstado.textContent = 'Configurando';
    dica.textContent = rotuloAcao();
    travarControles(false);
    oPAntes.textContent = '—'; oPDepois.textContent = '—'; oPErroNum.textContent = '—';
    pPErro.className = 'ds-pill is-ok'; pPErro.textContent = 'Confere';
    oKeAntes.textContent = '0,0'; oKeDepois.textContent = '0,0'; oDeltaKe.textContent = '0,0 J';
    oVPendulo.textContent = '—'; oHPendulo.textContent = '—'; oVCompara.textContent = '—';
    pVPill.className = 'ds-pill is-wait'; pVPill.textContent = '—';
    atualizarVisibilidade();
  }

  function rotuloAcao() {
    if (modo === 'quique') return 'Ajuste a altura e aperte Soltar';
    if (modo === 'pendulo') return 'Ajuste os controles e aperte Lançar';
    return 'Ajuste os controles e aperte Colidir';
  }

  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    pEstado.className = 'ds-pill ' + (pausado ? 'is-wait' : 'is-ok');
    pEstado.textContent = pausado ? 'Pausado' : 'Rodando';
    palco.style.opacity = pausado ? '0.85' : '1';
    painelColisao.definirEstado(pausado ? 'pausado' : 'rodando');
  }

  // --- 03.4: aplica a colisão no instante exato (fórmula fechada) ---
  function aplicarColisao(par) {
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    p1Col = { x: p1.x + v1.x * tColisao, y: p1.y + v1.y * tColisao };
    p2Col = { x: p2.x + v2.x * tColisao, y: p2.y + v2.y * tColisao };
    const dx = p2Col.x - p1Col.x, dy = p2Col.y - p1Col.y;
    const dist = Math.hypot(dx, dy) || 1;
    const normal = { x: dx / dist, y: dy / dist };
    flashT0 = tColisao;
    flashPonto = { x: (p1Col.x + p2Col.x) / 2, y: (p1Col.y + p2Col.y) / 2 };
    const keAntes = energiaCinetica(par.m1, v1) + energiaCinetica(par.m2, v2);
    const pAntes = { x: par.m1 * v1.x + par.m2 * v2.x, y: par.m1 * v1.y + par.m2 * v2.y };
    const r = colisao2D(par.m1, v1, par.m2, v2, par.e, normal);
    v1Depois = r.v1; v2Depois = r.v2;
    const keDepois = energiaCinetica(par.m1, v1Depois) + energiaCinetica(par.m2, v2Depois);
    const pDepois = { x: par.m1 * v1Depois.x + par.m2 * v2Depois.x, y: par.m1 * v1Depois.y + par.m2 * v2Depois.y };
    const erroP = Math.hypot(pDepois.x - pAntes.x, pDepois.y - pAntes.y);
    const deltaKe = zerarEpsilon(keDepois - keAntes, 1e-6);
    invariante = { pAntes: pAntes, pDepois: pDepois, erroP: erroP, keAntes: keAntes, keDepois: keDepois, deltaKe: deltaKe };
    colidiuJa = true;
  }

  // --- 03.5: leituras e invariante na tela ---
  function atualizarLeituras() {
    if (modo === '1d' || modo === '2d') {
      if (invariante) {
        oPAntes.textContent = fmtVet(invariante.pAntes, 2) + ' kg·m/s';
        oPDepois.textContent = fmtVet(invariante.pDepois, 2) + ' kg·m/s';
        oPErroNum.textContent = fmt(invariante.erroP, 6) + ' kg·m/s';
        const okP = invariante.erroP < 1e-6;
        pPErro.className = 'ds-pill ' + (okP ? 'is-ok' : 'is-wait');
        pPErro.textContent = okP ? 'Confere' : 'Divergindo';
        oKeAntes.textContent = fmt(invariante.keAntes, 1);
        oKeDepois.textContent = fmt(invariante.keDepois, 1);
        oDeltaKe.textContent = fmt(invariante.deltaKe, 2) + ' J';
      }
      atualizarCm();
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 05: SUB-MODO QUIQUE — física pré-calculada, animação
  // por fases analíticas (uma queda livre, depois subidas/descidas)
  // --------------------------------------------------------
  const G = 9.8;
  function soltarQuique() {
    const h0 = parseFloat(rH0.value);
    const e = parseFloat(rE.value);
    quiques = quicarAlturas(h0, e, G);
    segmentos = quiques.map((q, i) => {
      const dur = (i === 0 ? 1 : 2) * Math.sqrt(2 * q.hAntes / G);
      const vLanc = i === 0 ? 0 : Math.sqrt(2 * G * q.hAntes);
      return { dur: dur, hTopo: q.hAntes, vLanc: vLanc };
    });
    duracaoQuique = segmentos.reduce((s, seg) => s + seg.dur, 0);
    linhaAtual = -1;
    corpoQuique.innerHTML = '';
    tSim = 0; rodando = true; pausado = false; terminado = false; colidiuJa = true;
    pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Rodando';
    dica.textContent = 'Espaço pausa, R reinicia';
    travarControles(true);
  }

  // Posição vertical no tempo global tSim: soma de fases, cada uma
  // ou uma queda do repouso (fase 0) ou um lançamento vertical
  // (fases seguintes) — ambas fórmulas fechadas de cinemática.
  function alturaQuique(t) {
    let acumulado = 0;
    for (let i = 0; i < segmentos.length; i += 1) {
      const seg = segmentos[i];
      if (t <= acumulado + seg.dur || i === segmentos.length - 1) {
        const tau = Math.min(t - acumulado, seg.dur);
        const y = seg.vLanc * tau - 0.5 * G * tau * tau + (i === 0 ? seg.hTopo : 0);
        return { y: Math.max(0, y), indice: i, acabou: t >= acumulado + seg.dur && i === segmentos.length - 1 };
      }
      acumulado += seg.dur;
    }
    return { y: 0, indice: segmentos.length - 1, acabou: true };
  }

  function atualizarTabelaQuique(indice) {
    while (linhaAtual < indice && linhaAtual < quiques.length - 1) {
      linhaAtual += 1;
      const q = quiques[linhaAtual];
      const tr = document.createElement('tr');
      tr.innerHTML = '<td>' + q.n + '</td><td>' + fmt(q.hAntes, 2) + ' m</td><td>' +
        fmt(q.hDepois, 2) + ' m</td><td>' + fmt(q.eMedido, 3) + '</td>';
      corpoQuique.appendChild(tr);
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 06: SUB-MODO PÊNDULO BALÍSTICO — v_bala oculta até
  // "Revelar"; momento só na colisão, energia só na subida.
  // --------------------------------------------------------
  function lancarPendulo() {
    const mBala = parseFloat(rMBala.value) / 1000;
    const mBloco = parseFloat(rMBloco.value);
    const vBala = parseFloat(rVBala.value);
    const L = parseFloat(rL.value);
    if (cAtravessa.checked) {
      const vSaida = parseFloat(rVSaida.value);
      const V = penduloAtravessa(mBala, vBala, vSaida, mBloco);
      const h = Math.min((V * V) / (2 * G), L);
      penduloInfo = { V: V, h: h, thetaMax: Math.acos(1 - h / L), vMedido: null, excedeu: false, atravessa: true };
    } else {
      penduloInfo = penduloBalistico(mBala, vBala, mBloco, G, L);
    }
    tSim = 0; rodando = true; pausado = false; terminado = false; colidiuJa = true;
    penduloEstado = 'voando';
    pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Voando';
    dica.textContent = 'Espaço pausa, R reinicia';
    travarControles(true);
    oVPendulo.textContent = fmt(penduloInfo.V, 2) + ' m/s';
    oHPendulo.textContent = '—';
  }

  function passoPendulo(dt) {
    const DUR_VOO = 0.35, DUR_SUBIDA = 0.9;
    if (penduloEstado === 'voando') {
      if (tSim >= DUR_VOO) {
        penduloEstado = 'subindo'; tSim = 0;
        pEstado.textContent = 'Subindo';
      }
    } else if (penduloEstado === 'subindo') {
      const fase = Math.min(1, tSim / DUR_SUBIDA);
      penduloAngulo = fase * penduloInfo.thetaMax;
      if (fase >= 1) {
        penduloEstado = 'apice';
        pEstado.textContent = 'No ápice';
        oHPendulo.textContent = fmt(penduloInfo.h, 3) + ' m' + (penduloInfo.excedeu ? ' (projétil forte demais)' : '');
        if (!penduloInfo.atravessa) bRevelar.disabled = false;
        rodando = false; terminado = true;
        travarControles(false);
        dica.textContent = penduloInfo.atravessa ? 'R reinicia' : 'Revele v real ou aperte R';
      }
    }
  }

  function revelarPendulo() {
    if (!penduloInfo || penduloInfo.vMedido == null) return;
    const vReal = parseFloat(rVBala.value);
    const erro = Math.abs(penduloInfo.vMedido - vReal) / vReal;
    penduloEstado = 'revelado';
    cadeado.textContent = '🔓';
    oVBala.textContent = fmt(vReal, 0) + ' m/s';
    oVCompara.textContent = fmt(penduloInfo.vMedido, 1) + ' × ' + fmt(vReal, 1) + ' m/s';
    const ok = erro < 0.02;
    pVPill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
    pVPill.textContent = ok ? 'Confere' : 'Divergindo';
    pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Revelado';
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: VETORES NA CENA (padrão comum: momento, teal)
  // --------------------------------------------------------
  const COR_P = '#40cbe0';
  const COR1 = '#5aa8f5', COR2 = '#ff9f0a'; // cor própria de cada corpo (bola E vetor)
  const REF_P = 40; // kg·m/s típico do módulo (m~5kg, v~8m/s)

  function compPx(mag) {
    return Math.min(70, Math.max(12, 26 * Math.cbrt(Math.abs(mag) / REF_P)));
  }

  // Escurece uma cor hex (#rrggbb) por um fator 0..1 — usado nos
  // gradientes de volume (esfera/bloco) sem precisar de nova lib.
  function escurecer(hex, fator) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * fator);
    const g2 = Math.round(((n >> 8) & 255) * fator);
    const b = Math.round((n & 255) * fator);
    return 'rgb(' + r + ',' + g2 + ',' + b + ')';
  }

  // Esfera com volume real: sombra de contato elíptica (profundidade)
  // + gradiente radial deslocado (luz incidindo de cima-esquerda).
  function desenharEsfera(g, x, y, r, cor, alpha, tracejado) {
    g.save();
    g.globalAlpha = alpha * 0.35;
    g.beginPath();
    g.ellipse(x, y + r * 0.78, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
    g.fillStyle = '#000';
    g.fill();
    g.restore();

    const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r * 1.05);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.25, cor);
    grad.addColorStop(1, escurecer(cor, 0.5));
    g.save();
    g.globalAlpha = alpha;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = grad; g.fill();
    g.restore();
    if (tracejado) {
      g.save();
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
      g.restore();
    }
  }

  // Momenta diagram (PhET Collision Lab): p1 a partir do centro do
  // quadro, p2 emendado tip-to-tail na ponta de p1, soma tracejada —
  // reaproveita só os vetores já calculados na cena (sem física nova).
  function desenharMomentaDiagram(g, w, h, m1, v1v, m2, v2v) {
    const px1 = { x: m1 * v1v.x, y: m1 * v1v.y };
    const px2 = { x: m2 * v2v.x, y: m2 * v2v.y };
    const ptot = { x: px1.x + px2.x, y: px1.y + px2.y };
    const magMax = Math.max(Math.hypot(px1.x, px1.y), Math.hypot(px2.x, px2.y), Math.hypot(ptot.x, ptot.y), 1e-6);
    const lado = 90, escala = (lado * 0.38) / magMax;
    const ox = w - lado - 10, oy = 10;
    g.save();
    g.globalAlpha = 0.9;
    g.fillStyle = 'rgba(10,17,28,0.55)';
    g.fillRect(ox, oy, lado, lado);
    g.strokeStyle = 'rgba(169,211,255,0.25)'; g.lineWidth = 1;
    g.strokeRect(ox, oy, lado, lado);
    const cx = ox + lado / 2, cy = oy + lado / 2;
    const p1x = cx + px1.x * escala, p1y = cy - px1.y * escala;
    g.lineWidth = 2; g.lineCap = 'round';
    g.strokeStyle = COR1; seta(g, cx, cy, p1x, p1y);
    const p2x = p1x + px2.x * escala, p2y = p1y - px2.y * escala;
    g.strokeStyle = COR2; seta(g, p1x, p1y, p2x, p2y);
    g.setLineDash([3, 3]); g.strokeStyle = COR_P; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(p2x, p2y); g.stroke();
    g.setLineDash([]);
    g.font = '600 9px system-ui, sans-serif'; g.fillStyle = '#9fc3e0';
    g.fillText('p1+p2', ox + 4, oy + lado - 4);
    g.restore();
  }

  function seta(g, x0, y0, x1, y1) {
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const abert = 0.42, comp = 7;
    g.beginPath();
    g.moveTo(x1, y1); g.lineTo(x1 - comp * Math.cos(ang - abert), y1 - comp * Math.sin(ang - abert));
    g.moveTo(x1, y1); g.lineTo(x1 - comp * Math.cos(ang + abert), y1 - comp * Math.sin(ang + abert));
    g.stroke();
  }

  function rotuloHalo(g, texto, x, y, cor) {
    g.font = '600 11px system-ui, sans-serif';
    g.lineWidth = 3; g.strokeStyle = 'rgba(10,17,28,0.75)'; g.strokeText(texto, x, y);
    g.fillStyle = cor || COR_P; g.fillText(texto, x, y);
  }

  function vetorMomento(g, corpoPx, corpoPy, m, v, opacidade, cor) {
    const mag = m * Math.hypot(v.x, v.y);
    if (mag < 1e-6) return;
    const L = compPx(mag);
    const ang = Math.atan2(v.y, v.x);
    const x1 = corpoPx + L * Math.cos(ang), y1 = corpoPy + L * Math.sin(ang);
    const corVetor = cor || COR_P;
    g.save();
    g.globalAlpha = opacidade; g.strokeStyle = corVetor; g.lineWidth = 2.2; g.lineCap = 'round';
    seta(g, corpoPx, corpoPy, x1, y1);
    g.restore();
    g.save(); g.globalAlpha = Math.min(1, opacidade + 0.2);
    rotuloHalo(g, 'p=' + fmt(mag, 1), x1 + 6 * Math.cos(ang + Math.PI / 2), y1 + 6 * Math.sin(ang + Math.PI / 2), corVetor);
    g.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: PALCO — mundo em metros → pixels, corpos
  // --------------------------------------------------------
  const worldMin = -14, worldMax = 14, margemPx = 30;
  function pxPorM(larguraPx) { return (larguraPx - 2 * margemPx) / (worldMax - worldMin); }
  function mParaPx(x, larguraPx) { return margemPx + (x - worldMin) * pxPorM(larguraPx); }
  function yParaPx(y, alturaPx) { return alturaPx / 2 - y * pxPorM(alturaPx); }

  function prepararTelaGenerica(telaEl, ctxEl) {
    const dpr = window.devicePixelRatio || 1;
    const w = telaEl.parentElement.clientWidth || telaEl.clientWidth;
    const h = telaEl.parentElement.clientHeight || telaEl.clientHeight;
    telaEl.style.width = w + 'px'; telaEl.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (telaEl.width !== pw || telaEl.height !== ph) { telaEl.width = pw; telaEl.height = ph; }
    ctxEl.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function posicaoAtual() {
    // Colidiu (rodando pós-colisão OU já terminado, posição congelada
    // em tSim fixo): sempre prioridade sobre "!rodando", senão o
    // estado Terminado reconstruiria a cena de configuração por cima.
    if (colidiuJa) {
      const dt = tSim - tColisao;
      return {
        p1: { x: p1Col.x + v1Depois.x * dt, y: p1Col.y + v1Depois.y * dt }, v1: v1Depois,
        p2: { x: p2Col.x + v2Depois.x * dt, y: p2Col.y + v2Depois.y * dt }, v2: v2Depois,
      };
    }
    if (rodando) {
      return { p1: { x: p1.x + v1.x * tSim, y: p1.y + v1.y * tSim }, v1: v1,
               p2: { x: p2.x + v2.x * tSim, y: p2.y + v2.y * tSim }, v2: v2 };
    }
    return lerParametrosSeguro();
  }
  function lerParametrosSeguro() {
    montarCenaInicial();
    return { p1: p1, v1: v1, p2: p2, v2: v2 };
  }

  function desenharColisao(telaAlvo, ctxAlvo, noCm) {
    prepararTelaGenerica(telaAlvo, ctxAlvo);
    const w = telaAlvo.clientWidth, h = telaAlvo.clientHeight, meio = h / 2;
    ctxAlvo.clearRect(0, 0, w, h);

    ctxAlvo.strokeStyle = 'rgba(169,211,255,0.22)'; ctxAlvo.lineWidth = 2;
    ctxAlvo.beginPath(); ctxAlvo.moveTo(margemPx, meio); ctxAlvo.lineTo(w - margemPx, meio); ctxAlvo.stroke();

    const par = lerParametros();
    const r1 = raioM(par.m1), r2 = raioM(par.m2);
    const pos = posicaoAtual();
    let pos1 = pos.p1, pos2 = pos.p2, vv1 = pos.v1, vv2 = pos.v2;
    if (noCm && cmInfo) {
      // referencial do CM: desloca cada corpo pela posição do CM no
      // instante e troca as velocidades pelas versões relativas — a
      // bolinha-fantasma fica sempre parada na marca fixa (0,0).
      const pCmAtual = {
        x: (p1.x * par.m1 + p2.x * par.m2) / (par.m1 + par.m2) + cmInfo.vcm.x * tSim,
        y: (p1.y * par.m1 + p2.y * par.m2) / (par.m1 + par.m2) + cmInfo.vcm.y * tSim,
      };
      pos1 = { x: pos.p1.x - pCmAtual.x, y: pos.p1.y - pCmAtual.y };
      pos2 = { x: pos.p2.x - pCmAtual.x, y: pos.p2.y - pCmAtual.y };
      vv1 = colidiuJa ? cmInfo.v1cmDepois : cmInfo.v1cmAntes;
      vv2 = colidiuJa ? cmInfo.v2cmDepois : cmInfo.v2cmAntes;
    }
    const escalaPx = pxPorM(w);
    const c1x = mParaPx(pos1.x, w), c1y = yParaPx(pos1.y, h);
    const c2x = mParaPx(pos2.x, w), c2y = yParaPx(pos2.y, h);
    const raioPx1 = Math.max(8, r1 * escalaPx), raioPx2 = Math.max(8, r2 * escalaPx);

    if (noCm) {
      // bolinha-fantasma do CM: sempre parada na marca fixa (prova
      // visual de que o referencial está correto).
      const cx = mParaPx(0, w), cy = yParaPx(0, h);
      ctxAlvo.save(); ctxAlvo.globalAlpha = 0.5;
      ctxAlvo.beginPath(); ctxAlvo.arc(cx, cy, 5, 0, Math.PI * 2);
      ctxAlvo.fillStyle = '#e8f1f7'; ctxAlvo.fill();
      ctxAlvo.restore();
    }

    [{ x: c1x, y: c1y, r: raioPx1, cor: COR1 }, { x: c2x, y: c2y, r: raioPx2, cor: COR2 }]
      .forEach((b) => {
        desenharEsfera(ctxAlvo, b.x, b.y, b.r, b.cor, rodando || terminado ? 1 : 0.85, !rodando && !terminado);
      });

    // flash no instante exato do contato: anel branco que cresce e
    // desvanece em ~0,12s, centrado no ponto médio do contato.
    if (!noCm && flashT0 != null) {
      const dtFlash = tSim - flashT0;
      const DUR_FLASH = 0.12;
      if (dtFlash >= 0 && dtFlash < DUR_FLASH) {
        const fx = mParaPx(flashPonto.x, w), fy = yParaPx(flashPonto.y, h);
        const fase = dtFlash / DUR_FLASH;
        ctxAlvo.save();
        ctxAlvo.globalAlpha = 1 - fase;
        ctxAlvo.strokeStyle = '#ffffff'; ctxAlvo.lineWidth = 3;
        ctxAlvo.beginPath(); ctxAlvo.arc(fx, fy, 6 + fase * 26, 0, Math.PI * 2); ctxAlvo.stroke();
        ctxAlvo.restore();
      }
    }

    const depoisJa = colidiuJa;
    vetorMomento(ctxAlvo, c1x, c1y, par.m1, vv1, depoisJa ? 1 : 0.4, COR1);
    vetorMomento(ctxAlvo, c2x, c2y, par.m2, vv2, depoisJa ? 1 : 0.4, COR2);

    // momenta diagram só na cena do laboratório (não na cópia do CM,
    // que já tem sua própria bolinha-fantasma como referência).
    if (!noCm) desenharMomentaDiagram(ctxAlvo, w, h, par.m1, vv1, par.m2, vv2);

    ctxAlvo.font = '600 11px system-ui, sans-serif';
    ctxAlvo.fillStyle = 'rgba(10,17,28,0.55)';
    ctxAlvo.fillRect(margemPx - 6, h - 26, 62, 18);
    ctxAlvo.fillStyle = COR_P; ctxAlvo.beginPath(); ctxAlvo.arc(margemPx + 2, h - 17, 4, 0, Math.PI * 2); ctxAlvo.fill();
    ctxAlvo.fillStyle = '#e8f1f7'; ctxAlvo.fillText(noCm ? 'p\'' : 'p', margemPx + 10, h - 13);
  }

  // Régua vertical: trilha de cada h_n com opacidade decaindo
  // ("rastro de memória", detalhe 2 da especificação).
  function desenharQuique() {
    prepararTelaGenerica(tela, ctx);
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const margemY = 24, chaoY = h - margemY;
    const h0 = quiques.length ? quiques[0].hAntes : parseFloat(rH0.value);
    const pxPorMetro = (h - 2 * margemY) / Math.max(0.5, h0 * 1.1);
    ctx.strokeStyle = 'rgba(169,211,255,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, chaoY); ctx.lineTo(w - margemPx, chaoY); ctx.stroke();

    // trilhas de cada altura já atingida, mais translúcidas a cada repetição
    for (let i = 0; i <= Math.min(linhaAtual, quiques.length - 1); i += 1) {
      const yTopo = chaoY - quiques[i].hAntes * pxPorMetro;
      ctx.save(); ctx.globalAlpha = Math.max(0.08, 0.5 - i * 0.08);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = '#5aa8f5'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(margemPx, yTopo); ctx.lineTo(w - margemPx, yTopo); ctx.stroke();
      ctx.restore();
    }

    const info = segmentos.length ? alturaQuique(Math.min(tSim, duracaoQuique)) : { y: parseFloat(rH0.value), indice: -1, acabou: false };
    if (segmentos.length) atualizarTabelaQuique(info.indice);
    const bx = w / 2, by = chaoY - info.y * pxPorMetro;
    desenharEsfera(ctx, bx, by, 10, COR2, rodando || terminado ? 1 : 0.85, !rodando && !terminado);

    // vetor velocidade vertical (azul), só enquanto roda
    if (rodando && segmentos.length) {
      const seg = segmentos[Math.max(0, info.indice)];
      const acumulado = segmentos.slice(0, info.indice).reduce((s, sg) => s + sg.dur, 0);
      const tau = Math.min(tSim - acumulado, seg.dur);
      const vy = seg.vLanc - G * tau;
      if (Math.abs(vy) > 0.2) {
        const L = compPx(Math.abs(vy) * 4);
        seta(ctx, bx, by, bx, by - Math.sign(vy) * L);
        rotuloHalo(ctx, 'v=' + fmt(Math.abs(vy), 1), bx + 8, by - Math.sign(vy) * L / 2, '#5aa8f5');
      }
    }

    if (rodando && info.acabou) {
      rodando = false; terminado = true;
      pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Terminado';
      dica.textContent = 'R reinicia, ou ajuste os controles';
      travarControles(false);
    }
  }

  // Arco simples do pêndulo (corda de comprimento L, ângulo de 0 a
  // theta_max) — só visual, a física fica em penduloBalistico().
  function desenharPendulo() {
    prepararTelaGenerica(tela, ctx);
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    const L = parseFloat(rL.value);
    const pxPorMetro = Math.min((h - 60) / (L * 1.3), 160);
    const pivoX = w / 2, pivoY = 24;
    const blocoX = pivoX + L * pxPorMetro * Math.sin(penduloAngulo);
    const blocoY = pivoY + L * pxPorMetro * Math.cos(penduloAngulo);

    // suporte em "T" no pivô — deixa de ser corda saindo do vazio
    ctx.strokeStyle = 'rgba(169,211,255,0.45)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(pivoX - 16, pivoY - 8); ctx.lineTo(pivoX + 16, pivoY - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pivoX, pivoY - 8); ctx.lineTo(pivoX, pivoY); ctx.stroke();

    // corda com leve curvatura de tensão (sag cresce com o ângulo)
    const sag = 4 * Math.sin(penduloAngulo);
    const meioX = (pivoX + blocoX) / 2 + sag * Math.cos(penduloAngulo);
    const meioY = (pivoY + blocoY) / 2 - sag * Math.sin(penduloAngulo);
    ctx.strokeStyle = 'rgba(169,211,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(pivoX, pivoY); ctx.quadraticCurveTo(meioX, meioY, blocoX, blocoY); ctx.stroke();
    ctx.beginPath(); ctx.arc(pivoX, pivoY, 4, 0, Math.PI * 2); ctx.fillStyle = '#e8f1f7'; ctx.fill();

    // bala: visível só enquanto "voando"; some depois, embutida no bloco
    if (penduloEstado === 'voando') {
      const fracao = Math.min(1, tSim / 0.35);
      const bx = margemPx + fracao * (blocoX - margemPx - 14);
      ctx.beginPath(); ctx.arc(bx, blocoY, 4, 0, Math.PI * 2); ctx.fillStyle = '#ff453a'; ctx.fill();
    }

    // bloco com volume: gradiente linear topo claro → base escura
    const bw = 32, bh = 24;
    const gradBloco = ctx.createLinearGradient(0, blocoY - bh / 2, 0, blocoY + bh / 2);
    gradBloco.addColorStop(0, '#ffc266');
    gradBloco.addColorStop(1, escurecer(COR2, 0.55));
    ctx.fillStyle = gradBloco;
    ctx.fillRect(blocoX - bw / 2, blocoY - bh / 2, bw, bh);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    ctx.strokeRect(blocoX - bw / 2, blocoY - bh / 2, bw, bh);

    // flash no instante do impacto bala→bloco (mesmo anel do modo 1D/2D)
    if (penduloEstado === 'subindo' && tSim < 0.12) {
      const fase = tSim / 0.12;
      ctx.save();
      ctx.globalAlpha = 1 - fase;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(blocoX, blocoY, 6 + fase * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // vetor momento logo após a colisão (cor do bloco, padrão do módulo):
    // só ali, nunca redesenhado durante a subida (energia ≠ colisão).
    if (penduloInfo && penduloEstado === 'subindo' && tSim < 0.08) {
      const mTotal = parseFloat(rMBala.value) / 1000 + parseFloat(rMBloco.value);
      vetorMomento(ctx, blocoX, blocoY, mTotal, { x: 0, y: -penduloInfo.V }, 1, COR2);
    }
  }

  function desenhar() {
    if (modo === 'quique') { telaCm.hidden = true; desenharQuique(); return; }
    if (modo === 'pendulo') { telaCm.hidden = true; desenharPendulo(); return; }
    const mostraCm = cmAtivo;
    telaCm.hidden = !mostraCm;
    desenharColisao(tela, ctx, false);
    if (mostraCm) desenharColisao(telaCm, ctxCm, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: VISIBILIDADE DE CARDS POR MODO
  // --------------------------------------------------------
  function atualizarVisibilidade() {
    const doisCorpos = modo === '1d' || modo === '2d';
    cardCorpo1.hidden = !doisCorpos;
    cardCorpo2.hidden = !doisCorpos;
    cardMomento.hidden = modo === 'quique';
    cardEnergia.hidden = !doisCorpos;
    cardQuique.hidden = modo !== 'quique';
    cardPendulo.hidden = modo !== 'pendulo';
    // "Restituição" (e) só faz sentido em 1D/2D/quique — mas o botão de
    // ação (data-colidir) mora na mesma seção e é o gatilho do pêndulo
    // (bug corrigido: a seção inteira ficava escondida no modo pêndulo,
    // deixando o sub-modo sem nenhum jeito de "Lançar"). Só a linha do
    // slider de e se esconde; o botão continua visível em todo modo.
    cardAcao.hidden = false;
    rowE.forEach((el) => { el.hidden = modo === 'pendulo'; });
    // Painel de simulação (Rodar/Pausar/Parar/CSV) só em 1D/2D — nos
    // outros dois sub-modos o botão "Ação" antigo (Soltar/Lançar) continua
    // sendo o único gatilho, porque não há um 2º corpo colidindo no tempo.
    painelColisaoWrap.hidden = !doisCorpos;
    rowAcao.hidden = doisCorpos;
    rowCm.hidden = !doisCorpos;
    if (!doisCorpos) { cCm.checked = false; cmAtivo = false; }
    rowAngulo.hidden = modo !== '2d'; rAngulo.hidden = modo !== '2d';
    bColidir.textContent = modo === 'quique' ? 'Soltar' : modo === 'pendulo' ? 'Lançar' : 'Colidir';
    rowVSaida.hidden = !cAtravessa.checked;
    ajustarLayout();
    atualizarCm();
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: LOOP, VISIBILIDADE, RESIZE, TECLADO
  // --------------------------------------------------------
  let raf = 0, ultimo = 0;

  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (rodando && !pausado) {
      tSim += dt;
      if (modo === '1d' || modo === '2d') {
        const par = lerParametros();
        if (!colidiuJa && tSim >= tColisao) {
          tSim = tColisao;
          aplicarColisao(par);
          pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Rodando';
        }
        registrarPontoColisao(false);
        if (colidiuJa && tSim - tColisao > 1.6) {
          rodando = false; terminado = true;
          pEstado.className = 'ds-pill is-ok'; pEstado.textContent = 'Terminado';
          dica.textContent = 'R reinicia, ou ajuste os controles';
          travarControles(false);
          registrarPontoColisao(true);
          painelColisao.definirEstado('parado');
        }
      } else if (modo === 'pendulo') {
        passoPendulo(dt);
      }
    }

    atualizarLeituras();
    desenhar();
  }

  // --- teclado: convenção única do padrão (cap. 0) ---
  function aoTeclado(e) {
    const alvo = document.activeElement;
    const emControle = alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName) && alvo !== palco;
    if (e.key === ' ' ) { if (!emControle) { alternarPausa(); e.preventDefault(); } }
    else if (e.key.toLowerCase() === 'r') { if (!emControle) { reiniciar(); e.preventDefault(); } }
    else if (e.key === 'Enter') { if (!rodando && !emControle) { colidir(); e.preventDefault(); } }
  }
  palco.addEventListener('keydown', aoTeclado);
  container.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && document.activeElement === bColidir) return; // botão já trata
    if (document.activeElement === palco) return;
    aoTeclado(e);
  });

  // --- controles ---
  function aoMudarSlider() { atualizarRotulos(); if (!rodando) { montarCenaInicial(); atualizarCm(); desenhar(); } }
  [rM1, rM2, rV1, rV2, rE, rAngulo, rH0, rMBala, rMBloco, rL, rVBala, rVSaida].forEach((el) => el.addEventListener('input', aoMudarSlider));
  segModo.forEach((btn) => btn.addEventListener('click', () => {
    segModo.forEach((b) => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
    btn.classList.add('is-active'); btn.setAttribute('aria-selected', 'true');
    modo = btn.getAttribute('data-valor');
    if (!rodando) reiniciar();
  }));
  cCm.addEventListener('change', () => { cmAtivo = cCm.checked; ajustarLayout(); atualizarCm(); desenhar(); });
  cAtravessa.addEventListener('change', () => { rowVSaida.hidden = !cAtravessa.checked; });
  bColidir.addEventListener('click', () => { if (!rodando) colidir(); });
  bRevelar.addEventListener('click', () => { if (penduloEstado === 'apice') revelarPendulo(); });

  const ro = new ResizeObserver(() => { ajustarLayout(); desenhar(); });
  ro.observe(container);

  function aoVisibilidade() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  }
  document.addEventListener('visibilitychange', aoVisibilidade);

  // --- início ---
  atualizarRotulos();
  atualizarVisibilidade();
  reiniciar();
  raf = requestAnimationFrame(passo);

  // autoteste de sanidade silencioso (não falha a montagem)
  autoteste();

  return {
    destruir() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener('visibilitychange', aoVisibilidade);
      container.innerHTML = '';
    },
  };
}
