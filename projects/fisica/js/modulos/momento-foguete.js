// ============================================================
// FÍSICA — Mecânica · Momento/Foguete (cap. 8)
// Dois sub-modos: explosão/recuo (conservação de p) e foguete de
// massa variável (equação de Tsiolkovsky). Física pura isolada em
// funções testáveis (tests/momento-foguete.test.mjs); o resto do
// arquivo é o módulo visual, montado via montar(container, utils).
// ============================================================
'use strict';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — EXPLOSÃO/RECUO (conservação de p)
// --------------------------------------------------------
// Sistema parte do repouso relativo (ou de v0 comum) e "explode":
// o usuário escolhe v1' (velocidade final do corpo 1); v2' sai da
// conservação do momento total. |Δp| é o invariante mostrado.
export function recuoExplosao(m1, m2, v1Final, v0Comum) {
  if (!(m1 > 0) || !(m2 > 0)) throw new RangeError('massas devem ser positivas');
  v0Comum = v0Comum || 0;
  const pAntes = (m1 + m2) * v0Comum;
  const v2Final = (pAntes - m1 * v1Final) / m2;
  return v2Final;
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — FOGUETE (Tsiolkovsky + EDO de massa variável)
// --------------------------------------------------------
// Δv = v_e·ln(m0/m_f) — forma fechada, fonte da verdade do invariante.
// Erro crítico evitado: nunca F=ma com m constante durante a queima;
// m_f nunca pode exceder m0 (perderia sentido físico) nem ser ≤0.
export function tsiolkovskyDeltaV(m0, mf, ve) {
  if (!(m0 > 0) || !(ve > 0)) throw new RangeError('m0 e v_e devem ser positivos');
  if (!(mf > 0) || mf > m0) throw new RangeError('m_f fora do intervalo (0, m0]');
  return ve * Math.log(m0 / mf);
}

// Um passo de Euler semi-implícito com massa m(t) explícita, travada
// em m_f (burnout) — nunca cruza abaixo dela. vEmpuxo acumula só a
// parcela do propulsor (sem gravidade), é o que se compara a Tsiolkovsky.
export function passoFoguete(state, ve, vazao, mf, comGravidade, dt) {
  const mAntes = state.m;
  const queimando = mAntes > mf;
  // massa no meio do passo (conhecida em forma fechada) em vez da massa no
  // início: regra do ponto médio, erro O(dt²) — Euler puro aqui (O(dt)) não
  // chegava a 1e-3 de erro nem com dt=1e-4 (testado, ficava em ~7e-2).
  const mMeio = queimando ? Math.max(mf, mAntes - vazao * dt / 2) : mAntes;
  const aEmpuxo = queimando ? (ve * vazao) / mMeio : 0;
  const aGrav = comGravidade ? -9.8 : 0;
  return {
    m: Math.max(mf, mAntes - vazao * dt),
    v: state.v + (aEmpuxo + aGrav) * dt,
    vEmpuxo: state.vEmpuxo + aEmpuxo * dt,
    t: state.t + dt,
  };
}

// Integra até o burnout (ou tMax de segurança) e devolve o estado final.
export function integrarFoguete(m0, mf, ve, vazao, dt, gravidade) {
  let s = { m: m0, v: 0, vEmpuxo: 0, t: 0 };
  const tMax = (m0 - mf) / vazao + 1; // tempo de queima + folga
  while (s.m > mf && s.t < tMax) s = passoFoguete(s, ve, vazao, mf, !!gravidade, dt);
  return s;
}

// --------------------------------------------------------
// CAPÍTULO 03: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_P = '#40cbe0';   // momento (verde-água)
const COR_V = '#5aa8f5';   // velocidade
const COR_A = '#ff9f0a';   // aceleração

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }

// Comprimento em px por escala comprimida (expoente 1/3), piso 12 teto 70.
function escalaVetor(mag, ref, basePx) {
  if (mag <= 1e-9) return 0;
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

// Rótulo com halo escuro, deslocado perpendicular ao vetor.
function rotuloVetor(ctx, texto, x0, y0, x1, y1, deslocPx) {
  const mx = x0 + (x1 - x0) * 0.72, my = y0 + (y1 - y0) * 0.72;
  const ang = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  const px = mx + Math.cos(ang) * deslocPx, py = my + Math.sin(ang) * deslocPx;
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,17,28,0.75)'; ctx.lineWidth = 3;
  ctx.strokeText(texto, px, py);
  ctx.fillStyle = '#eef3f6';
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
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="recuo">Momento/Recuo</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="foguete">Foguete</button>
      </div>
    </div>
    <main class="lab-stage" id="mfPalco">
      <canvas id="mfTela" tabindex="0" role="img" aria-label="Cena de momento e recuo, ou do foguete em queima."></canvas>
      <p class="lab-hint" id="mfDica" aria-live="polite">Arraste os corpos para a separação inicial</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="mfCardRecuo">
        <h2>Explosão/recuo</h2>
        <div class="lab-row"><span class="lab-key">m₁</span><output id="mfOM1">3,0 kg</output></div>
        <input class="ds-range" id="mfM1" type="range" min="1" max="50" step="0.5" value="3">
        <div class="lab-row"><span class="lab-key">m₂</span><output id="mfOM2">1,0 kg</output></div>
        <input class="ds-range" id="mfM2" type="range" min="1" max="50" step="0.5" value="1">
        <div class="lab-row"><span class="lab-key">v₁' (depois)</span><output id="mfOV1">2,0 m/s</output></div>
        <input class="ds-range" id="mfV1" type="range" min="-30" max="30" step="0.1" value="2">
        <button class="lab-btn is-primary" id="mfExplodir" type="button" aria-keyshortcuts="Enter">Explodir</button>
      </section>

      <section class="lab-card" id="mfCardFoguete" hidden>
        <h2>Foguete</h2>
        <div class="lab-row"><span class="lab-key">m₀</span><output id="mfOM0">60000 kg</output></div>
        <input class="ds-range" id="mfM0" type="range" min="1000" max="500000" step="1000" value="60000">
        <div class="lab-row"><span class="lab-key">m₀/m_f</span><output id="mfORazao">6,0</output></div>
        <input class="ds-range" id="mfRazao" type="range" min="1.5" max="20" step="0.1" value="6">
        <div class="lab-row"><span class="lab-key">v_e</span><output id="mfOVe">3000 m/s</output></div>
        <input class="ds-range" id="mfVe" type="range" min="2000" max="4500" step="10" value="3000">
        <div class="lab-row">
          <label class="lab-key" for="mfGrav">Gravidade</label>
          <label class="ds-switch"><input type="checkbox" id="mfGrav"><span></span></label>
        </div>
        <button class="lab-btn is-primary" id="mfIgnicao" type="button" aria-keyshortcuts="Enter">Ignição</button>
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row" id="mfLinhaP"><span class="lab-key">P antes</span><output id="mfPAntes">—</output></div>
        <div class="lab-row" id="mfLinhaP2"><span class="lab-key">P depois</span><output id="mfPDepois">—</output></div>
        <div class="lab-row" id="mfLinhaDv" hidden><span class="lab-key">Δv numérico</span><output id="mfDvNum">—</output></div>
        <div class="lab-row" id="mfLinhaDvAn" hidden><span class="lab-key">Δv = v_e·ln(m₀/m_f)</span><output id="mfDvAn">—</output></div>
        <div class="lab-row">
          <span class="lab-key">erro</span>
          <span class="fis-par"><output id="mfErro">—</output><span class="ds-pill is-ok" id="mfPill">Confere</span></span>
        </div>
      </section>

    </aside>
    <footer class="lab-status">
      <span id="mfEstado">Configurando</span><i></i>
      <span class="lab-spacer"></span>
      <span class="fis-teclas">
        <span class="lab-kbd">Enter</span> ação
        <span class="lab-kbd">Espaço</span> pausa
        <span class="lab-kbd">R</span> reinicia
      </span>
    </footer>
  `;

  // Layout responsivo (mesma receita de forcas.js/projetil-circular.js):
  // sem isto o painel de controles transborda por baixo do palco e fica
  // cortado pelo overflow:hidden do #palcoGenerico. Nenhum call site deste
  // arquivo usava container.style antes (confirmado por grep).
  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const painelLayout = container.querySelector('.lab-panel');
  function ajustarLayoutMf() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;';
    painelLayout.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  const tela = container.querySelector('#mfTela');
  const ctx = tela.getContext('2d');
  const palco = container.querySelector('#mfPalco');
  const dica = container.querySelector('#mfDica');
  const estadoEl = container.querySelector('#mfEstado');

  const abas = container.querySelectorAll('[data-sub]');
  const cardRecuo = container.querySelector('#mfCardRecuo');
  const cardFoguete = container.querySelector('#mfCardFoguete');
  const linhaP = container.querySelector('#mfLinhaP');
  const linhaP2 = container.querySelector('#mfLinhaP2');
  const linhaDv = container.querySelector('#mfLinhaDv');
  const linhaDvAn = container.querySelector('#mfLinhaDvAn');

  const m1r = container.querySelector('#mfM1'), oM1 = container.querySelector('#mfOM1');
  const m2r = container.querySelector('#mfM2'), oM2 = container.querySelector('#mfOM2');
  const v1r = container.querySelector('#mfV1'), oV1 = container.querySelector('#mfOV1');
  const bExplodir = container.querySelector('#mfExplodir');

  const m0r = container.querySelector('#mfM0'), oM0 = container.querySelector('#mfOM0');
  const razaor = container.querySelector('#mfRazao'), oRazao = container.querySelector('#mfORazao');
  const ver = container.querySelector('#mfVe'), oVe = container.querySelector('#mfOVe');
  const gravSw = container.querySelector('#mfGrav');
  const bIgnicao = container.querySelector('#mfIgnicao');

  const oPAntes = container.querySelector('#mfPAntes');
  const oPDepois = container.querySelector('#mfPDepois');
  const oDvNum = container.querySelector('#mfDvNum');
  const oDvAn = container.querySelector('#mfDvAn');
  const oErro = container.querySelector('#mfErro');
  const pill = container.querySelector('#mfPill');

  let sub = 'recuo';     // 'recuo' | 'foguete'
  let estado = 'Configurando'; // Configurando | Rodando | Pausado | Terminado
  let pausado = false;

  // ----- separação inicial arrastável (só posição, nunca velocidade) -----
  const worldMin = -8, worldMax = 8;
  let x1Pos = -2, x2Pos = 2; // m, separação antes da explosão
  let arrastando = null; // 'c1' | 'c2' | null

  // ----- estado da explosão/recuo em andamento -----
  let recuo = null; // { x1,x2, v1, v2, t, terminado, pAntes, pDepois }

  // ----- estado do foguete em andamento -----
  let fog = null; // { s:{m,v,vEmpuxo,t}, mf, ve, vazao, gravidade, altura, terminado, tTermino }

  function pxPerMetro() { return (tela.clientWidth - 56) / (worldMax - worldMin); }
  function metroParaPx(x) { return 28 + (x - worldMin) * pxPerMetro(); }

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
    cardRecuo.hidden = sub !== 'recuo';
    cardFoguete.hidden = sub !== 'foguete';
    linhaP.hidden = linhaP2.hidden = sub !== 'recuo';
    linhaDv.hidden = linhaDvAn.hidden = sub !== 'foguete';
    reiniciar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarSub(b.dataset.sub)));

  // --------------------------------------------------------
  // CAPÍTULO 06: CONTROLES (recuo)
  // --------------------------------------------------------
  function leRecuoControles() {
    return { m1: parseFloat(m1r.value), m2: parseFloat(m2r.value), v1: parseFloat(v1r.value) };
  }
  m1r.addEventListener('input', () => { oM1.textContent = fmt(parseFloat(m1r.value), 1) + ' kg'; desenhar(); });
  m2r.addEventListener('input', () => { oM2.textContent = fmt(parseFloat(m2r.value), 1) + ' kg'; desenhar(); });
  v1r.addEventListener('input', () => { oV1.textContent = fmt(parseFloat(v1r.value), 1) + ' m/s'; desenhar(); });

  function explodir() {
    const { m1, m2, v1 } = leRecuoControles();
    const v2 = recuoExplosao(m1, m2, v1, 0);
    const pAntes = 0;
    const pDepois = m1 * v1 + m2 * v2;
    recuo = { x1: x1Pos, x2: x2Pos, v1, v2, t: 0, terminado: false, pAntes, pDepois, m1, m2 };
    estado = 'Rodando'; pausado = false;
    estadoEl.textContent = 'Rodando';
    dica.textContent = 'Em recuo — Espaço pausa, R reinicia';
    m1r.disabled = m2r.disabled = v1r.disabled = bExplodir.disabled = true;
  }
  bExplodir.addEventListener('click', explodir);

  // --------------------------------------------------------
  // CAPÍTULO 07: CONTROLES (foguete)
  // --------------------------------------------------------
  // s, só pacing da animação — não afeta o invariante. passoFoguete integra
  // com o dt bruto do frame (sem substep, ao contrário de plano-atrito-mola
  // e Linha); o erro fica <1e-3 porque 6s de queima é longo o bastante —
  // encurtar isto sem adicionar substep pode reabrir o mesmo tipo de bug
  // já corrigido em Linha/Montanha-russa.
  const DURACAO_QUEIMA = 6;
  function leFogueteControles() {
    const m0 = parseFloat(m0r.value);
    const mf = m0 / parseFloat(razaor.value);
    return { m0, mf, ve: parseFloat(ver.value), gravidade: gravSw.checked };
  }
  m0r.addEventListener('input', () => { oM0.textContent = Math.round(parseFloat(m0r.value)) + ' kg'; desenhar(); });
  razaor.addEventListener('input', () => { oRazao.textContent = fmt(parseFloat(razaor.value), 1); desenhar(); });
  ver.addEventListener('input', () => { oVe.textContent = Math.round(parseFloat(ver.value)) + ' m/s'; desenhar(); });

  function ignicao() {
    const { m0, mf, ve, gravidade } = leFogueteControles();
    const vazao = (m0 - mf) / DURACAO_QUEIMA;
    fog = {
      s: { m: m0, v: 0, vEmpuxo: 0, t: 0 },
      m0, mf, ve, vazao, gravidade,
      altura: 0, terminado: false, tTermino: 0,
      dvAnalitico: tsiolkovskyDeltaV(m0, mf, ve),
    };
    estado = 'Rodando'; pausado = false;
    estadoEl.textContent = 'Rodando';
    dica.textContent = 'Em queima — Espaço pausa, R reinicia';
    m0r.disabled = razaor.disabled = ver.disabled = gravSw.disabled = bIgnicao.disabled = true;
  }
  bIgnicao.addEventListener('click', ignicao);

  // --------------------------------------------------------
  // CAPÍTULO 08: ARRASTAR CORPOS (só posição, antes de explodir)
  // --------------------------------------------------------
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function pxParaMetro(px) { return worldMin + (px - 28) / pxPerMetro(); }

  tela.addEventListener('pointerdown', (e) => {
    if (sub !== 'recuo' || recuo) return;
    const p = posPointer(e);
    const bx1 = metroParaPx(x1Pos), bx2 = metroParaPx(x2Pos), meio = tela.clientHeight / 2;
    if (Math.hypot(p.x - bx1, p.y - meio) < 18) arrastando = 'c1';
    else if (Math.hypot(p.x - bx2, p.y - meio) < 18) arrastando = 'c2';
    if (arrastando) tela.setPointerCapture(e.pointerId);
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastando) return;
    const m = clamp(pxParaMetro(posPointer(e).x), worldMin + 0.5, worldMax - 0.5);
    if (arrastando === 'c1') x1Pos = Math.min(m, x2Pos - 0.3);
    else x2Pos = Math.max(m, x1Pos + 0.3);
  });
  function soltar() { arrastando = null; }
  tela.addEventListener('pointerup', soltar);
  tela.addEventListener('pointercancel', soltar);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') arrastando = null; });

  // --------------------------------------------------------
  // CAPÍTULO 09: TECLADO (padrão comum)
  // --------------------------------------------------------
  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
  }
  function reiniciar() {
    recuo = null; fog = null; arrastando = null; pausado = false;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = sub === 'recuo' ? 'Arraste os corpos para a separação inicial' : 'Ajuste os parâmetros e dispare a ignição';
    x1Pos = -2; x2Pos = 2;
    m1r.disabled = m2r.disabled = v1r.disabled = bExplodir.disabled = false;
    m0r.disabled = razaor.disabled = ver.disabled = gravSw.disabled = bIgnicao.disabled = false;
    atualizarLeituras();
  }
  function acaoPrincipal() {
    if (sub === 'recuo' && !recuo) explodir();
    else if (sub === 'foguete' && !fog) ignicao();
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
    if (sub === 'recuo') {
      if (recuo) {
        oPAntes.textContent = fmt(recuo.pAntes, 2) + ' kg·m/s';
        oPDepois.textContent = fmt(recuo.pDepois, 2) + ' kg·m/s';
        const erro = Math.abs(recuo.pAntes - recuo.pDepois);
        oErro.textContent = erro.toExponential(2);
        const ok = erro < 1e-6;
        pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
        pill.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        oPAntes.textContent = '0,00 kg·m/s'; oPDepois.textContent = '—'; oErro.textContent = '—';
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      }
    } else {
      if (fog) {
        oDvNum.textContent = fmt(fog.s.vEmpuxo, 1) + ' m/s';
        oDvAn.textContent = fmt(fog.dvAnalitico, 1) + ' m/s';
        const erro = Math.abs(fog.s.vEmpuxo - fog.dvAnalitico);
        oErro.textContent = erro.toExponential(2) + ' m/s';
        const ok = erro < Math.max(1e-3, fog.dvAnalitico * 1e-3);
        pill.className = 'ds-pill ' + (ok || fog.s.m > fog.mf ? 'is-ok' : 'is-error');
        pill.textContent = (fog.s.m > fog.mf) ? 'Em queima' : (ok ? 'Confere' : 'Divergindo');
      } else {
        oDvNum.textContent = '—'; oDvAn.textContent = '—'; oErro.textContent = '—';
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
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

  function desenharRecuo() {
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    // em recuo, usa as massas travadas no instante da explosão — nunca as do
    // slider ao vivo (senão a cena dessincroniza das velocidades já calculadas).
    const { m1, m2 } = recuo ? recuo : leRecuoControles();
    const x1 = recuo ? recuo.x1 + recuo.v1 * recuo.t : x1Pos;
    const x2 = recuo ? recuo.x2 + recuo.v2 * recuo.t : x2Pos;
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(28, meio); ctx.lineTo(w - 28, meio); ctx.stroke();

    const bx1 = clamp(metroParaPx(x1), 10, w - 10), bx2 = clamp(metroParaPx(x2), 10, w - 10);
    const r1 = clamp(6 + Math.cbrt(m1) * 2, 8, 26), r2 = clamp(6 + Math.cbrt(m2) * 2, 8, 26);

    [[bx1, r1, m1], [bx2, r2, m2]].forEach(([bx, r]) => {
      const grad = ctx.createRadialGradient(bx - 3, meio - 3, 1, bx, meio, r);
      grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5e5ce6');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(bx, meio, r, 0, Math.PI * 2); ctx.fill();
    });

    // vetores de momento p = m*v (verde-água), tracejado antes de explodir
    const v1 = recuo ? recuo.v1 : parseFloat(v1r.value);
    const v2 = recuo ? recuo.v2 : 0;
    const ref = 20; // kg·m/s típico pra escala
    const dir1 = v1 >= 0 ? 1 : -1, dir2 = v2 >= 0 ? 1 : -1;
    const len1 = escalaVetor(m1 * v1, ref, 26), len2 = escalaVetor(m2 * v2, ref, 26);
    if (len1 > 0) {
      seta(ctx, bx1, meio - 30, bx1 + dir1 * len1, meio - 30, COR_P, 1.6, !recuo);
      rotuloVetor(ctx, 'p₁ = ' + fmt(m1 * v1, 1) + ' kg·m/s', bx1, meio - 30, bx1 + dir1 * len1, meio - 30, -8);
    }
    if (recuo && len2 > 0) {
      seta(ctx, bx2, meio - 30, bx2 + dir2 * len2, meio - 30, COR_P, 1.6, false);
      rotuloVetor(ctx, 'p₂ = ' + fmt(m2 * v2, 1) + ' kg·m/s', bx2, meio - 30, bx2 + dir2 * len2, meio - 30, -8);
    }
  }

  function desenharFoguete() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const baseY = h - 24, baseX = w / 2;
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, baseY); ctx.lineTo(w - 24, baseY); ctx.stroke();

    const alturaPx = fog ? clamp(fog.altura * 0.6, 0, h - 60) : 0;
    const y = baseY - alturaPx;
    ctx.fillStyle = '#5e5ce6';
    ctx.beginPath(); ctx.moveTo(baseX, y - 22); ctx.lineTo(baseX - 9, y + 6); ctx.lineTo(baseX + 9, y + 6); ctx.closePath(); ctx.fill();

    if (fog && fog.s.m > fog.mf) {
      // chama de empuxo quando ainda há combustível
      ctx.fillStyle = 'rgba(255,159,10,0.75)';
      ctx.beginPath(); ctx.moveTo(baseX - 5, y + 6); ctx.lineTo(baseX, y + 16); ctx.lineTo(baseX + 5, y + 6); ctx.closePath(); ctx.fill();
    }

    if (fog) {
      const ref = 2000;
      const lenV = escalaVetor(fog.s.v, ref, 24);
      if (lenV > 0) {
        seta(ctx, baseX + 26, y, baseX + 26, y - lenV, COR_V, 1.8, false);
        rotuloVetor(ctx, 'v = ' + fmt(fog.s.v, 1) + ' m/s', baseX + 26, y, baseX + 26, y - lenV, 8);
      }
      const aAtual = fog.s.m > fog.mf ? (fog.ve * fog.vazao) / fog.s.m - (fog.gravidade ? 9.8 : 0) : (fog.gravidade ? -9.8 : 0);
      const lenA = escalaVetor(aAtual, 20, 20);
      if (lenA > 0) {
        const dirA = aAtual >= 0 ? -1 : 1;
        seta(ctx, baseX - 26, y, baseX - 26, y + dirA * lenA, COR_A, 1.4, false);
        rotuloVetor(ctx, 'a = ' + fmt(aAtual, 1) + ' m/s²', baseX - 26, y, baseX - 26, y + dirA * lenA, -8);
      }
    }
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (sub === 'recuo') desenharRecuo(); else desenharFoguete();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 12: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (estado === 'Rodando' && !pausado) {
      if (sub === 'recuo' && recuo && !recuo.terminado) {
        recuo.t += dt;
        const x1 = recuo.x1 + recuo.v1 * recuo.t, x2 = recuo.x2 + recuo.v2 * recuo.t;
        if (x1 < worldMin || x1 > worldMax || x2 < worldMin || x2 > worldMax) {
          recuo.terminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado';
          dica.textContent = 'Terminado — R reinicia';
        }
      } else if (sub === 'foguete' && fog && !fog.terminado) {
        fog.s = passoFoguete(fog.s, fog.ve, fog.vazao, fog.mf, fog.gravidade, dt);
        fog.altura = Math.max(0, fog.altura + fog.s.v * dt);
        if (fog.s.m <= fog.mf) {
          fog.tTermino = (fog.tTermino || 0) + dt;
          if (fog.tTermino > 0.4) {
            fog.terminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado';
            dica.textContent = 'Queima completa — R reinicia';
          }
        }
        if (fog.altura < -1) { fog.terminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado'; }
      }
    }

    atualizarLeituras();
    desenhar();
  }

  const ro = new ResizeObserver(() => { ajustarLayoutMf(); desenhar(); });
  ro.observe(container);
  ajustarLayoutMf();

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
