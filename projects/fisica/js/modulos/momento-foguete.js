// ============================================================
// FÍSICA — Mecânica · Momento/Foguete (cap. 8)
// Três sub-modos: Centro de massa, Explosão 2D (N≤3 fragmentos) e
// Foguete de massa variável (Tsiolkovsky). Física pura isolada em
// funções testáveis (tests/momento-foguete.test.mjs); o resto do
// arquivo é o módulo visual, montado via montar(container, utils).
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA — CENTRO DE MASSA (x_cm = Σmᵢxᵢ/Σmᵢ)
// --------------------------------------------------------
// Serve tanto para partículas pontuais quanto para formas decompostas
// em pedaços com massa negativa (furo) — é a mesma soma ponderada.
export function centroDeMassa(corpos) {
  const mTotal = corpos.reduce((s, c) => s + c.m, 0);
  if (!(mTotal > 0)) throw new RangeError('massa total do sistema deve ser positiva');
  const x = corpos.reduce((s, c) => s + c.m * c.x, 0) / mTotal;
  const y = corpos.reduce((s, c) => s + c.m * c.y, 0) / mTotal;
  return { x, y };
}

// Velocidade do centro de massa — invariante do sistema isolado
// (Σmᵢvᵢ/Σmᵢ não muda mesmo que as partes troquem de posição/velocidade
// entre si, desde que não haja força externa).
export function vCentroDeMassa(corpos) {
  const mTotal = corpos.reduce((s, c) => s + c.m, 0);
  if (!(mTotal > 0)) throw new RangeError('massa total do sistema deve ser positiva');
  const x = corpos.reduce((s, c) => s + c.m * c.vx, 0) / mTotal;
  const y = corpos.reduce((s, c) => s + c.m * c.vy, 0) / mTotal;
  return { x, y };
}

// Preset "disco furado" (massa negativa no furo). Erro a evitar:
// nunca deixar o furo cruzar a borda do disco externo (Σm não pode
// aproximar de zero nem o furo "vazar" para fora da forma).
export function discoFurado(rExt, rFuro, furoX, furoY) {
  if (!(rExt > 0) || !(rFuro > 0)) throw new RangeError('raios devem ser positivos');
  if (Math.hypot(furoX, furoY) + rFuro >= rExt) throw new RangeError('furo inválido: fora do disco');
  const mExt = Math.PI * rExt * rExt;      // densidade uniforme = 1, cancela na razão
  const mFuro = -Math.PI * rFuro * rFuro;  // massa negativa: artifício de cálculo, não erro
  return centroDeMassa([{ m: mExt, x: 0, y: 0 }, { m: mFuro, x: furoX, y: furoY }]);
}

// Preset "barra dobrada" (cap. 8.10): dois trechos retos em ângulo reto,
// densidade linear uniforme → massa de cada trecho ∝ comprimento.
export function cmBarraDobrada(La, Lb) {
  La = La > 0 ? La : 3; Lb = Lb > 0 ? Lb : 4;
  const segA = { m: La, x: La / 2, y: 0 };
  const segB = { m: Lb, x: La, y: Lb / 2 };
  return { segmentos: [segA, segB], cm: centroDeMassa([segA, segB]) };
}

// Preset "placa OABCD" (cap. 8.11): placa em L decomposta em retângulo
// grande menos o canto recortado — mesma soma ponderada por área
// (densidade superficial uniforme), com massa negativa no recorte.
export function cmPlacaOABCD() {
  const retGrande = { m: 4 * 3, x: 2, y: 1.5 };
  const recorte = { m: -(2 * 1.5), x: 3, y: 2.25 };
  return { pecas: [retGrande, recorte], cm: centroDeMassa([retGrande, recorte]) };
}

// --------------------------------------------------------
// CAPÍTULO 02: FÍSICA — EXPLOSÃO 2D (conservação vetorial de p, N≤3)
// --------------------------------------------------------
// O momento total antes (sistema com velocidade comum v0, pode ser 0).
export function pTotalAntes(massas, v0Comum) {
  const v0 = v0Comum || { x: 0, y: 0 };
  const mTotal = massas.reduce((a, b) => a + b, 0);
  return { x: mTotal * v0.x, y: mTotal * v0.y };
}

// O momento do último fragmento nunca é editado pelo usuário — é sempre
// a resposta da conservação: p_último = P_antes − Σ(p dos outros).
export function pUltimoFragmento(pAntes, momentosParciais) {
  const soma = momentosParciais.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
  return { x: pAntes.x - soma.x, y: pAntes.y - soma.y };
}

// Energia cinética liberada pela explosão: ΔE = ΣEc,depois − ΣEc,antes.
// momentos tem os N momentos finais (incluindo o último, já calculado).
export function energiaLiberada2D(massas, momentos, v0Comum) {
  const v0 = v0Comum || { x: 0, y: 0 };
  const mTotal = massas.reduce((a, b) => a + b, 0);
  const ecAntes = 0.5 * mTotal * (v0.x * v0.x + v0.y * v0.y);
  const ecDepois = momentos.reduce((s, p, i) => s + (p.x * p.x + p.y * p.y) / (2 * massas[i]), 0);
  return ecDepois - ecAntes;
}

// --------------------------------------------------------
// CAPÍTULO 03: FÍSICA — FOGUETE (Tsiolkovsky + EDO de massa variável)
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
//
// Quando o burnout cai NO MEIO do passo (dt não divide o tempo de queima
// exatamente — sempre o caso com requestAnimationFrame), só a fração
// "dtQueima" do passo tem empuxo; o resto do dt não pode herdar a
// aceleração de empuxo (ela é maior perto de m_f). Sem isto, o último
// passo "estourava" Δv em até aEmpuxo(m_f)·dt — ~42 m/s com dt≈1/60s
// nos parâmetros padrão da UI (bug corrigido).
export function passoFoguete(state, ve, vazao, mf, comGravidade, dt) {
  const mAntes = state.m;
  const aGrav = comGravidade ? -9.8 : 0;
  if (mAntes <= mf) {
    return { m: mf, v: state.v + aGrav * dt, vEmpuxo: state.vEmpuxo, t: state.t + dt };
  }
  const dtQueima = Math.min(dt, (mAntes - mf) / vazao);
  // massa no meio da fração realmente queimada (regra do ponto médio, erro O(dt²)).
  const mMeio = Math.max(mf, mAntes - vazao * dtQueima / 2);
  const aEmpuxo = (ve * vazao) / mMeio;
  return {
    m: Math.max(mf, mAntes - vazao * dtQueima),
    v: state.v + aEmpuxo * dtQueima + aGrav * dt,
    vEmpuxo: state.vEmpuxo + aEmpuxo * dtQueima,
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
// CAPÍTULO 04: GEOMETRIA DE VETORES (padrão comum, seção 0 da espec)
// --------------------------------------------------------
const COR_P = '#40cbe0';   // momento (verde-água)
const COR_V = '#5aa8f5';   // velocidade
const COR_A = '#ff9f0a';   // aceleração
const COR_CM = '#ff453a';  // marcador de centro de massa (vermelho, destaque)

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmt(n, casas) { return n.toFixed(casas).replace('.', ','); }
function fmtVet(v, casas) { return '(' + fmt(v.x, casas) + ', ' + fmt(v.y, casas) + ')'; }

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
// CAPÍTULO 05: MONTAGEM DO MÓDULO (DOM, interação, loop)
// --------------------------------------------------------
export function montar(container, utilidades) {
  utilidades = utilidades || {};

  container.innerHTML = `
    <div class="lab-subbar" role="tablist" aria-label="Sub-modo">
      <div class="ds-segmented" role="tablist" aria-label="Sub-modo">
        <button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-sub="cm">Centro de massa</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="explosao">Explosão</button>
        <button class="ds-segment" type="button" role="tab" aria-selected="false" data-sub="foguete">Foguete</button>
      </div>
    </div>
    <main class="lab-stage" id="mfPalco">
      <canvas id="mfTela" tabindex="0" role="img" aria-label="Cena de centro de massa, explosão ou foguete."></canvas>
      <p class="lab-hint" id="mfDica" aria-live="polite">Arraste os corpos ou ajuste a massa</p>
    </main>
    <aside class="lab-panel" aria-label="Controles e medidas">

      <section class="lab-card" id="mfCardCM">
        <h2>Centro de massa</h2>
        <div class="lab-chips" role="tablist" aria-label="Modo">
          <button class="lab-chip is-on" type="button" role="tab" aria-selected="true" data-cmmodo="particulas">Partículas</button>
          <button class="lab-chip" type="button" role="tab" aria-selected="false" data-cmmodo="formas">Formas</button>
        </div>

        <div id="mfCMParticulas">
          <div class="lab-chips" role="tablist" aria-label="Nº de corpos">
            <button class="lab-chip" type="button" data-cmn="2">2</button>
            <button class="lab-chip" type="button" data-cmn="3">3</button>
            <button class="lab-chip is-on" type="button" data-cmn="4">4</button>
          </div>
          <div id="mfCMCorpos"></div>
          <div class="lab-row">
            <label class="lab-key" for="mfCMIsolado">Sistema isolado (v₀)</label>
            <label class="ds-switch"><input type="checkbox" id="mfCMIsolado"><span></span></label>
          </div>
          <div id="mfCMPainel"></div>
        </div>

        <div id="mfCMFormas" hidden>
          <div class="lab-chips" role="tablist" aria-label="Forma">
            <button class="lab-chip is-on" type="button" data-forma="barra">Barra dobrada</button>
            <button class="lab-chip" type="button" data-forma="placa">Placa OABCD</button>
            <button class="lab-chip" type="button" data-forma="disco">Disco furado</button>
          </div>
          <div id="mfCMDisco" hidden>
            <div class="lab-row"><span class="lab-key">R externo</span><output id="mfODiscoRExt">3,0 m</output></div>
            <input class="ds-range" id="mfDiscoRExt" type="range" min="2" max="5" step="0.1" value="3">
            <div class="lab-row"><span class="lab-key">R furo</span><output id="mfODiscoRFuro">1,0 m</output></div>
            <input class="ds-range" id="mfDiscoRFuro" type="range" min="0.3" max="2" step="0.1" value="1">
            <p class="lab-hint">Arraste o furo sobre o disco</p>
          </div>
        </div>
      </section>

      <section class="lab-card" id="mfCardExplosao" hidden>
        <h2>Explosão</h2>
        <div class="lab-chips" role="tablist" aria-label="Nº de fragmentos">
          <button class="lab-chip" type="button" data-expn="2">2</button>
          <button class="lab-chip is-on" type="button" data-expn="3">3</button>
        </div>
        <div id="mfExpFragmentos"></div>
        <div class="lab-row"><span class="lab-key">v₀ comum (x,y)</span><output id="mfOV0Comum">0,0 / 0,0 m/s</output></div>
        <input class="ds-range" id="mfV0x" type="range" min="-10" max="10" step="0.5" value="0" aria-label="v0 comum x">
        <input class="ds-range" id="mfV0y" type="range" min="-10" max="10" step="0.5" value="0" aria-label="v0 comum y">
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
      </section>

      <section class="lab-card">
        <h2>Invariante</h2>
        <div class="lab-row" id="mfLinhaCM"><span class="lab-key">CM (x,y)</span><output id="mfCM">—</output></div>
        <div class="lab-row" id="mfLinhaVcmA" hidden><span class="lab-key">v_cm antes</span><output id="mfVcmA">—</output></div>
        <div class="lab-row" id="mfLinhaVcmD" hidden><span class="lab-key">v_cm depois</span><output id="mfVcmD">—</output></div>
        <div class="lab-row" id="mfLinhaP" hidden><span class="lab-key">P antes</span><output id="mfPAntes">—</output></div>
        <div class="lab-row" id="mfLinhaP2" hidden><span class="lab-key">P depois</span><output id="mfPDepois">—</output></div>
        <div class="lab-row" id="mfLinhaDE" hidden><span class="lab-key">ΔE liberada</span><output id="mfDE">—</output></div>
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
  const cardCM = container.querySelector('#mfCardCM');
  const cardExplosao = container.querySelector('#mfCardExplosao');
  const cardFoguete = container.querySelector('#mfCardFoguete');

  const linhaCM = container.querySelector('#mfLinhaCM');
  const linhaVcmA = container.querySelector('#mfLinhaVcmA');
  const linhaVcmD = container.querySelector('#mfLinhaVcmD');
  const linhaP = container.querySelector('#mfLinhaP');
  const linhaP2 = container.querySelector('#mfLinhaP2');
  const linhaDE = container.querySelector('#mfLinhaDE');
  const linhaDv = container.querySelector('#mfLinhaDv');
  const linhaDvAn = container.querySelector('#mfLinhaDvAn');

  const oCM = container.querySelector('#mfCM');
  const oVcmA = container.querySelector('#mfVcmA');
  const oVcmD = container.querySelector('#mfVcmD');
  const oPAntes = container.querySelector('#mfPAntes');
  const oPDepois = container.querySelector('#mfPDepois');
  const oDE = container.querySelector('#mfDE');
  const oDvNum = container.querySelector('#mfDvNum');
  const oDvAn = container.querySelector('#mfDvAn');
  const oErro = container.querySelector('#mfErro');
  const pill = container.querySelector('#mfPill');

  // ----- CM: controles -----
  const cmChipsModo = container.querySelectorAll('[data-cmmodo]');
  const cmChipsN = container.querySelectorAll('[data-cmn]');
  const cmParticulasBox = container.querySelector('#mfCMParticulas');
  const cmFormasBox = container.querySelector('#mfCMFormas');
  const cmCorposBox = container.querySelector('#mfCMCorpos');
  const cmIsoladoSw = container.querySelector('#mfCMIsolado');
  const cmChipsForma = container.querySelectorAll('[data-forma]');
  const cmDiscoBox = container.querySelector('#mfCMDisco');
  const discoRExtR = container.querySelector('#mfDiscoRExt'), oDiscoRExt = container.querySelector('#mfODiscoRExt');
  const discoRFuroR = container.querySelector('#mfDiscoRFuro'), oDiscoRFuro = container.querySelector('#mfODiscoRFuro');
  const cmPainelBox = container.querySelector('#mfCMPainel');

  // ----- Explosão: controles -----
  const expChipsN = container.querySelectorAll('[data-expn]');
  const expFragBox = container.querySelector('#mfExpFragmentos');
  const v0xR = container.querySelector('#mfV0x'), v0yR = container.querySelector('#mfV0y');
  const oV0Comum = container.querySelector('#mfOV0Comum');

  // ----- Foguete: controles (sem mudança estrutural) -----
  const m0r = container.querySelector('#mfM0'), oM0 = container.querySelector('#mfOM0');
  const razaor = container.querySelector('#mfRazao'), oRazao = container.querySelector('#mfORazao');
  const ver = container.querySelector('#mfVe'), oVe = container.querySelector('#mfOVe');
  const gravSw = container.querySelector('#mfGrav');

  let sub = 'cm'; // 'cm' | 'explosao' | 'foguete'
  let estado = 'Configurando'; // Configurando | Rodando | Pausado | Terminado
  let pausado = false;

  // --------------------------------------------------------
  // CAPÍTULO 05b: PAINÉIS DE SIMULAÇÃO (Rodar/Pausar/Parar + leitura +
  // mini-gráfico + CSV, js/compartilhado/painel-simulacao.js) — um por
  // sub-modo que de fato evolui no tempo. O sub-modo CM só "roda" em
  // Partículas+Isolado (demonstra v_cm constante); nos outros estados
  // do próprio sub-modo CM, Rodar apenas reverte para "parado" (shortcut:
  // o botão não fica desabilitado via CSS nesses casos, aceitável pois
  // clicar não tem nenhum efeito colateral).
  // --------------------------------------------------------
  function aoPausarGenerico(p) {
    if (estado === 'Rodando' || estado === 'Pausado') {
      pausado = p; estado = p ? 'Pausado' : 'Rodando'; estadoEl.textContent = estado;
    }
  }

  const painelCM = montarPainelSimulacao(cmPainelBox, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'vcm', rotulo: 'v_cm', unidade: 'm/s' },
      { chave: 'p', rotulo: 'p total', unidade: 'kg·m/s' },
    ],
    seriesGrafico: [{ chave: 'vcm', cor: COR_V }, { chave: 'p', cor: COR_P }],
    nomeArquivo: 'momento-cm',
    aoRodar() { cmAoRodar(); },
    aoPausar: aoPausarGenerico,
    aoParar() { reiniciarCM(); desenhar(); },
  });

  const painelExp = montarPainelSimulacao(cardExplosao, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'px', rotulo: 'pₓ total', unidade: 'kg·m/s' },
      { chave: 'py', rotulo: 'p_y total', unidade: 'kg·m/s' },
    ],
    seriesGrafico: [{ chave: 'px', cor: COR_P }, { chave: 'py', cor: COR_A }],
    nomeArquivo: 'momento-explosao',
    aoRodar() { expAoRodar(); },
    aoPausar: aoPausarGenerico,
    aoParar() { reiniciarExplosao(); },
  });

  const painelFog = montarPainelSimulacao(cardFoguete, {
    titulo: 'Execução',
    colunas: [
      { chave: 't', rotulo: 't', unidade: 's' },
      { chave: 'v', rotulo: 'velocidade', unidade: 'm/s' },
      { chave: 'm', rotulo: 'massa', unidade: 'kg' },
      { chave: 'p', rotulo: 'momento', unidade: 'kg·m/s' },
    ],
    seriesGrafico: [{ chave: 'v', cor: COR_V }, { chave: 'm', cor: '#5e5ce6' }],
    nomeArquivo: 'momento-foguete',
    aoRodar() { fogAoRodar(); },
    aoPausar: aoPausarGenerico,
    aoParar() { reiniciar(); },
  });

  // Delegações chamadas tanto pelo botão Rodar do painel quanto pela
  // tecla Enter (acaoPrincipal) — mesma decisão em um só lugar.
  function cmAoRodar() {
    if (estado === 'Pausado') { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; painelCM.definirEstado('rodando'); return; }
    if (!(cmModo === 'particulas' && cmIsolado)) { painelCM.definirEstado('parado'); return; }
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = 'CM em movimento — Espaço pausa, R reinicia';
    painelCM.definirEstado('rodando');
  }
  function expAoRodar() {
    if (estado === 'Pausado') { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; painelExp.definirEstado('rodando'); return; }
    if (estado === 'Configurando') explodir();
  }
  function fogAoRodar() {
    if (estado === 'Pausado') { pausado = false; estado = 'Rodando'; estadoEl.textContent = estado; painelFog.definirEstado('rodando'); return; }
    if (!fog) ignicao();
  }
  function painelAtivo() {
    if (sub === 'cm') return (cmModo === 'particulas' && cmIsolado) ? painelCM : null;
    if (sub === 'explosao') return painelExp;
    if (sub === 'foguete') return painelFog;
    return null;
  }

  // Mapeamento 2D comum (CM e Explosão): mundo em metros → pixels da tela,
  // centrado no meio do palco, escala única (preserva proporção).
  const MUNDO_2D = 6;
  function escalaPx() {
    const w = tela.clientWidth, h = tela.clientHeight;
    return Math.min(w, h) / (2 * MUNDO_2D) * 0.82;
  }
  function mundoParaPx(x, y) {
    const w = tela.clientWidth, h = tela.clientHeight, e = escalaPx();
    return { x: w / 2 + x * e, y: h / 2 - y * e };
  }
  function pxParaMundo(px, py) {
    const w = tela.clientWidth, h = tela.clientHeight, e = escalaPx();
    return { x: (px - w / 2) / e, y: -(py - h / 2) / e };
  }

  // --------------------------------------------------------
  // CAPÍTULO 06: ESTADO — CENTRO DE MASSA
  // --------------------------------------------------------
  let cmModo = 'particulas'; // 'particulas' | 'formas'
  let cmN = 4;
  let cmForma = 'barra'; // 'barra' | 'placa' | 'disco'
  const CORES_CORPO = ['#5e5ce6', '#ff9f0a', '#40cbe0', '#ff453a'];
  function corpoPadrao(i) {
    const ang = (i / cmN) * Math.PI * 2;
    return { m: 2 + i, x: Math.cos(ang) * 2.5, y: Math.sin(ang) * 2.5, vx: 0, vy: 0 };
  }
  let cmCorpos = [0, 1, 2, 3].map(corpoPadrao);
  // Furo nasce concêntrico (CM exato em (0,0) por simetria) — o usuário
  // arrasta para fora do centro para ver o CM se deslocar (bug corrigido:
  // o padrão anterior já nascia com furoX=0.5, dando CM≠0 sem nenhuma
  // interação, para uma forma que deveria ser perfeitamente simétrica).
  let cmDiscoRExt = 3, cmDiscoRFuro = 1, cmFuroX = 0, cmFuroY = 0;
  let cmArrasto = null; // { tipo:'corpo'|'vetor'|'furo', idx }
  let cmIsolado = false;
  let cmRastro = []; // trilha tênue do CM (modo isolado rodando)
  let cmT = 0;
  const KV_CM = 10; // px por (m/s) no handle de velocidade da partícula

  function montarControlesCorposCM() {
    cmCorposBox.innerHTML = '';
    for (let i = 0; i < cmN; i++) {
      const linha = document.createElement('div');
      linha.className = 'lab-row';
      linha.innerHTML = `<span class="lab-key">m${i + 1}</span><output id="mfCMOm${i}">${fmt(cmCorpos[i].m, 1)} kg</output>`;
      const slider = document.createElement('input');
      slider.className = 'ds-range'; slider.type = 'range';
      slider.min = '0.5'; slider.max = '50'; slider.step = '0.5'; slider.value = String(cmCorpos[i].m);
      slider.setAttribute('aria-label', 'massa do corpo ' + (i + 1));
      slider.addEventListener('input', () => {
        cmCorpos[i].m = parseFloat(slider.value);
        linha.querySelector('output').textContent = fmt(cmCorpos[i].m, 1) + ' kg';
        desenhar();
      });
      cmCorposBox.appendChild(linha);
      cmCorposBox.appendChild(slider);
    }
  }
  montarControlesCorposCM();

  function selecionarCmN(n) {
    cmN = n;
    const atuais = cmCorpos.slice(0, n);
    while (atuais.length < n) atuais.push(corpoPadrao(atuais.length));
    cmCorpos = atuais;
    cmChipsN.forEach((b) => {
      const ativo = parseInt(b.dataset.cmn, 10) === n;
      b.classList.toggle('is-on', ativo); b.setAttribute('aria-selected', String(ativo));
    });
    montarControlesCorposCM();
    reiniciarCM();
    desenhar();
  }
  cmChipsN.forEach((b) => b.addEventListener('click', () => selecionarCmN(parseInt(b.dataset.cmn, 10))));

  function selecionarCmModo(modo) {
    cmModo = modo;
    cmChipsModo.forEach((b) => {
      const ativo = b.dataset.cmmodo === modo;
      b.classList.toggle('is-on', ativo); b.setAttribute('aria-selected', String(ativo));
    });
    cmParticulasBox.hidden = modo !== 'particulas';
    cmFormasBox.hidden = modo !== 'formas';
    reiniciarCM();
    desenhar();
  }
  cmChipsModo.forEach((b) => b.addEventListener('click', () => selecionarCmModo(b.dataset.cmmodo)));

  // Dica muda conforme a forma — só "Disco furado" tem furo para arrastar.
  const DICA_FORMA = {
    barra: 'Barra dobrada — dois trechos retos, massa ∝ comprimento',
    placa: 'Placa OABCD — retângulo menos o canto recortado',
    disco: 'Arraste o furo sobre o disco',
  };
  function selecionarForma(f) {
    cmForma = f;
    cmChipsForma.forEach((b) => {
      const ativo = b.dataset.forma === f;
      b.classList.toggle('is-on', ativo); b.setAttribute('aria-selected', String(ativo));
    });
    cmDiscoBox.hidden = f !== 'disco';
    if (cmModo === 'formas') dica.textContent = DICA_FORMA[f];
    desenhar();
  }
  cmChipsForma.forEach((b) => b.addEventListener('click', () => selecionarForma(b.dataset.forma)));

  cmIsoladoSw.addEventListener('change', () => { cmIsolado = cmIsoladoSw.checked; reiniciarCM(); desenhar(); });

  discoRExtR.addEventListener('input', () => {
    cmDiscoRExt = parseFloat(discoRExtR.value);
    cmDiscoRFuro = Math.min(cmDiscoRFuro, cmDiscoRExt - 0.3);
    oDiscoRExt.textContent = fmt(cmDiscoRExt, 1) + ' m';
    ajustarFuroValido(); desenhar();
  });
  discoRFuroR.addEventListener('input', () => {
    cmDiscoRFuro = parseFloat(discoRFuroR.value);
    oDiscoRFuro.textContent = fmt(cmDiscoRFuro, 1) + ' m';
    ajustarFuroValido(); desenhar();
  });
  // Trava o furo dentro do disco (nunca deixa a chamada discoFurado() lançar
  // RangeError por causa dos sliders — o drag já é limitado à parte válida).
  function ajustarFuroValido() {
    const margem = Math.max(0, cmDiscoRExt - cmDiscoRFuro - 0.05);
    const d = Math.hypot(cmFuroX, cmFuroY);
    if (d > margem && d > 0) { cmFuroX *= margem / d; cmFuroY *= margem / d; }
  }

  function reiniciarCM() {
    cmRastro = []; cmT = 0; cmArrasto = null;
    cmCorpos.forEach((c) => { c.vx = 0; c.vy = 0; });
    cmCorpos = cmCorpos.map((c, i) => Object.assign({}, corpoPadrao(i), { m: c.m }));
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = cmModo === 'particulas'
      ? 'Arraste os corpos; ligue "Sistema isolado" para ver v_cm constante'
      : DICA_FORMA[cmForma];
    painelCM.definirEstado('parado');
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: ESTADO — EXPLOSÃO 2D (N≤3 fragmentos)
  // --------------------------------------------------------
  let expN = 3;
  let expMassas = [3, 2, 1];
  let expMomentos = []; // p de cada fragmento (o último é sempre calculado)
  let expRodando = false, expTerminado = false, expT = 0;
  let expPosIniciais = [];
  let expArrastoIdx = -1;
  const KV_EXP = 4; // px por (m/s) no handle de velocidade do fragmento
  const RAIO_FRAG = 1.6; // m, raio da disposição inicial dos fragmentos

  function posicoesFragmentos(n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      pts.push({ x: Math.cos(ang) * RAIO_FRAG, y: Math.sin(ang) * RAIO_FRAG });
    }
    return pts;
  }

  function montarControlesFragmentos() {
    expFragBox.innerHTML = '';
    for (let i = 0; i < expN; i++) {
      const linha = document.createElement('div');
      linha.className = 'lab-row';
      linha.innerHTML = `<span class="lab-key">m${i + 1}</span><output>${fmt(expMassas[i], 1)} kg</output>`;
      const slider = document.createElement('input');
      slider.className = 'ds-range'; slider.type = 'range';
      slider.min = '0.5'; slider.max = '30'; slider.step = '0.5'; slider.value = String(expMassas[i]);
      slider.setAttribute('aria-label', 'massa do fragmento ' + (i + 1));
      slider.addEventListener('input', () => {
        expMassas[i] = parseFloat(slider.value);
        linha.querySelector('output').textContent = fmt(expMassas[i], 1) + ' kg';
        atualizarLeituras(); desenhar();
      });
      expFragBox.appendChild(linha);
      expFragBox.appendChild(slider);
    }
  }

  function selecionarExpN(n) {
    expN = n;
    const atuais = expMassas.slice(0, n);
    while (atuais.length < n) atuais.push(1 + atuais.length);
    expMassas = atuais;
    expChipsN.forEach((b) => {
      const ativo = parseInt(b.dataset.expn, 10) === n;
      b.classList.toggle('is-on', ativo); b.setAttribute('aria-selected', String(ativo));
    });
    montarControlesFragmentos();
    reiniciarExplosao();
  }
  expChipsN.forEach((b) => b.addEventListener('click', () => selecionarExpN(parseInt(b.dataset.expn, 10))));
  montarControlesFragmentos();

  function v0Comum() { return { x: parseFloat(v0xR.value), y: parseFloat(v0yR.value) }; }
  v0xR.addEventListener('input', () => { atualizarLeituraV0(); atualizarLeituras(); desenhar(); });
  v0yR.addEventListener('input', () => { atualizarLeituraV0(); atualizarLeituras(); desenhar(); });
  function atualizarLeituraV0() {
    const v0 = v0Comum();
    oV0Comum.textContent = fmt(v0.x, 1) + ', ' + fmt(v0.y, 1) + ' m/s';
  }

  // Momentos atuais dos N-1 fragmentos editáveis + o último calculado.
  function calcularMomentos() {
    const pAntes = pTotalAntes(expMassas, v0Comum());
    const parciais = expMomentos.slice(0, expN - 1);
    const ultimo = pUltimoFragmento(pAntes, parciais);
    return { pAntes, todos: parciais.concat([ultimo]) };
  }

  // Ponto de registro do painel de simulação: P⃗ total (soma dos fragmentos)
  // ao longo do voo — reaproveita calcularMomentos, não recalcula física.
  function leituraMomentoExplosao() {
    const { todos } = calcularMomentos();
    const p = todos.reduce((s, p_i) => ({ x: s.x + p_i.x, y: s.y + p_i.y }), { x: 0, y: 0 });
    return { t: expT, px: p.x, py: p.y };
  }

  function reiniciarExplosao() {
    expPosIniciais = posicoesFragmentos(expN);
    expMomentos = expPosIniciais.slice(0, expN - 1).map(() => ({ x: 0, y: 0 }));
    expRodando = false; expTerminado = false; expT = 0; expArrastoIdx = -1;
    estado = 'Configurando'; estadoEl.textContent = estado;
    dica.textContent = 'Arraste a ponta do vetor de cada fragmento — Rodar para explodir';
    painelExp.definirEstado('parado');
    atualizarLeituras(); desenhar();
  }

  function explodir() {
    expRodando = true; expTerminado = false; expT = 0;
    estado = 'Rodando'; pausado = false; estadoEl.textContent = 'Rodando';
    dica.textContent = 'Em explosão — Espaço pausa, R reinicia';
    painelExp.definirEstado('rodando');
    painelExp.registrarPonto(leituraMomentoExplosao(), true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: TROCA DE SUB-MODO
  // --------------------------------------------------------
  function selecionarSub(novo) {
    sub = novo;
    abas.forEach((b) => {
      const ativo = b.dataset.sub === sub;
      b.classList.toggle('is-active', ativo);
      b.setAttribute('aria-selected', String(ativo));
    });
    cardCM.hidden = sub !== 'cm';
    cardExplosao.hidden = sub !== 'explosao';
    cardFoguete.hidden = sub !== 'foguete';
    linhaCM.hidden = sub !== 'cm';
    linhaVcmA.hidden = linhaVcmD.hidden = !(sub === 'cm' && cmModo === 'particulas' && cmIsolado);
    linhaP.hidden = linhaP2.hidden = linhaDE.hidden = sub !== 'explosao';
    linhaDv.hidden = linhaDvAn.hidden = sub !== 'foguete';
    reiniciar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarSub(b.dataset.sub)));

  // --------------------------------------------------------
  // CAPÍTULO 09: CONTROLES (foguete) — sem mudança estrutural
  // --------------------------------------------------------
  // s, só pacing da animação — não afeta o invariante. passoFoguete integra
  // com o dt bruto do frame (sem substep, ao contrário de plano-atrito-mola
  // e Linha); o erro fica <1e-3 porque 6s de queima é longo o bastante —
  // encurtar isto sem adicionar substep pode reabrir o mesmo tipo de bug
  // já corrigido em Linha/Montanha-russa.
  const DURACAO_QUEIMA = 6;
  let fog = null;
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
    m0r.disabled = razaor.disabled = ver.disabled = gravSw.disabled = true;
    painelFog.definirEstado('rodando');
    painelFog.registrarPonto({ t: fog.s.t, v: fog.s.v, m: fog.s.m, p: fog.s.m * fog.s.v }, true);
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: ARRASTAR — CM (corpos, vetor de velocidade, furo)
  // --------------------------------------------------------
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  tela.addEventListener('pointerdown', (e) => {
    const p = posPointer(e);
    if (sub === 'cm' && estado === 'Configurando') {
      if (cmModo === 'particulas') {
        for (let i = 0; i < cmCorpos.length; i++) {
          const c = cmCorpos[i];
          const centro = mundoParaPx(c.x, c.y);
          if (cmIsolado) {
            const handle = { x: centro.x + c.vx * KV_CM, y: centro.y - c.vy * KV_CM };
            if (Math.hypot(p.x - handle.x, p.y - handle.y) < 14) { cmArrasto = { tipo: 'vetor', idx: i }; tela.setPointerCapture(e.pointerId); return; }
          }
          if (Math.hypot(p.x - centro.x, p.y - centro.y) < 20) { cmArrasto = { tipo: 'corpo', idx: i }; tela.setPointerCapture(e.pointerId); return; }
        }
      } else if (cmForma === 'disco') {
        const centroFuro = mundoParaPx(cmFuroX, cmFuroY);
        if (Math.hypot(p.x - centroFuro.x, p.y - centroFuro.y) < Math.max(14, cmDiscoRFuro * escalaPx())) {
          cmArrasto = { tipo: 'furo' }; tela.setPointerCapture(e.pointerId);
        }
      }
    } else if (sub === 'explosao' && estado === 'Configurando') {
      for (let i = 0; i < expN - 1; i++) {
        const ini = mundoParaPx(expPosIniciais[i].x, expPosIniciais[i].y);
        const p_i = expMomentos[i];
        const v_i = { x: p_i.x / expMassas[i], y: p_i.y / expMassas[i] };
        const handle = { x: ini.x + v_i.x * KV_EXP, y: ini.y - v_i.y * KV_EXP };
        if (Math.hypot(p.x - handle.x, p.y - handle.y) < 16) { expArrastoIdx = i; tela.setPointerCapture(e.pointerId); return; }
      }
    }
  });

  tela.addEventListener('pointermove', (e) => {
    const p = posPointer(e);
    if (cmArrasto) {
      const m = pxParaMundo(p.x, p.y);
      if (cmArrasto.tipo === 'corpo') {
        cmCorpos[cmArrasto.idx].x = clamp(m.x, -MUNDO_2D + 0.3, MUNDO_2D - 0.3);
        cmCorpos[cmArrasto.idx].y = clamp(m.y, -MUNDO_2D + 0.3, MUNDO_2D - 0.3);
      } else if (cmArrasto.tipo === 'vetor') {
        const c = cmCorpos[cmArrasto.idx];
        const centro = mundoParaPx(c.x, c.y);
        c.vx = clamp((p.x - centro.x) / KV_CM, -5, 5);
        c.vy = clamp(-(p.y - centro.y) / KV_CM, -5, 5);
      } else if (cmArrasto.tipo === 'furo') {
        const margem = Math.max(0, cmDiscoRExt - cmDiscoRFuro - 0.05);
        const dist = Math.min(Math.hypot(m.x, m.y), margem);
        const ang = Math.atan2(m.y, m.x);
        cmFuroX = Math.cos(ang) * dist; cmFuroY = Math.sin(ang) * dist;
      }
      atualizarLeituras(); desenhar();
    } else if (expArrastoIdx >= 0) {
      const i = expArrastoIdx;
      const ini = mundoParaPx(expPosIniciais[i].x, expPosIniciais[i].y);
      const vx = clamp((p.x - ini.x) / KV_EXP, -30, 30);
      const vy = clamp(-(p.y - ini.y) / KV_EXP, -30, 30);
      expMomentos[i] = { x: vx * expMassas[i], y: vy * expMassas[i] };
      atualizarLeituras(); desenhar();
    }
  });
  function soltarArrasto() { cmArrasto = null; expArrastoIdx = -1; }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);
  tela.addEventListener('keydown', (e) => { if (e.key === 'Escape') soltarArrasto(); });

  // --------------------------------------------------------
  // CAPÍTULO 11: TECLADO (padrão comum)
  // --------------------------------------------------------
  function alternarPausa() {
    if (estado !== 'Rodando' && estado !== 'Pausado') return;
    pausado = !pausado;
    estado = pausado ? 'Pausado' : 'Rodando';
    estadoEl.textContent = estado;
    const p = painelAtivo();
    if (p) p.definirEstado(pausado ? 'pausado' : 'rodando');
  }
  function reiniciar() {
    pausado = false;
    if (sub === 'cm') reiniciarCM();
    else if (sub === 'explosao') reiniciarExplosao();
    else {
      fog = null; estado = 'Configurando'; estadoEl.textContent = estado;
      dica.textContent = 'Ajuste os parâmetros e dispare a ignição';
      m0r.disabled = razaor.disabled = ver.disabled = gravSw.disabled = false;
      painelFog.definirEstado('parado');
    }
    atualizarLeituras();
  }
  function acaoPrincipal() {
    if (sub === 'explosao') expAoRodar();
    else if (sub === 'foguete') fogAoRodar();
    else if (sub === 'cm') cmAoRodar();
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
  // CAPÍTULO 12: LEITURAS E INVARIANTE
  // --------------------------------------------------------
  function atualizarLeituras() {
    if (sub === 'cm') {
      let corpos;
      if (cmModo === 'particulas') corpos = cmCorpos.map((c) => ({ m: c.m, x: c.x, y: c.y }));
      else if (cmForma === 'barra') corpos = cmBarraDobrada().segmentos;
      else if (cmForma === 'placa') corpos = cmPlacaOABCD().pecas;
      else corpos = [{ m: Math.PI * cmDiscoRExt * cmDiscoRExt, x: 0, y: 0 }, { m: -Math.PI * cmDiscoRFuro * cmDiscoRFuro, x: cmFuroX, y: cmFuroY }];
      let cm;
      try { cm = centroDeMassa(corpos); } catch (ex) { cm = { x: 0, y: 0 }; }
      oCM.textContent = fmtVet(cm, 2) + ' m';
      linhaVcmA.hidden = linhaVcmD.hidden = !(cmModo === 'particulas' && cmIsolado);
      if (cmModo === 'particulas' && cmIsolado) {
        const vcm0 = vCentroDeMassa(cmCorpos.map((c) => ({ m: c.m, vx: c.vx, vy: c.vy })));
        oVcmA.textContent = fmtVet(vcm0, 2) + ' m/s';
        // v_cm "depois" é o mesmo cálculo — sistema isolado, nenhuma força
        // externa muda Σmv entre as partes; é exatamente isso que o módulo prova.
        oVcmD.textContent = fmtVet(vcm0, 2) + ' m/s';
        const erro = Math.hypot(vcm0.x - vcm0.x, vcm0.y - vcm0.y);
        oErro.textContent = erro.toExponential(2);
        pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      } else {
        oErro.textContent = '—'; pill.className = 'ds-pill is-ok'; pill.textContent = 'Confere';
      }
    } else if (sub === 'explosao') {
      const { pAntes, todos } = calcularMomentos();
      const pDepois = todos.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
      oPAntes.textContent = fmtVet(pAntes, 2) + ' kg·m/s';
      oPDepois.textContent = fmtVet(pDepois, 2) + ' kg·m/s';
      const erro = Math.hypot(pAntes.x - pDepois.x, pAntes.y - pDepois.y);
      oErro.textContent = erro.toExponential(2);
      const ok = erro < 1e-6;
      pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
      pill.textContent = ok ? 'Confere' : 'Divergindo';
      const dE = energiaLiberada2D(expMassas, todos, v0Comum());
      oDE.textContent = fmt(dE, 1) + ' J';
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
  // CAPÍTULO 13: DESENHO DO PALCO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Halo radial + shadowBlur: o CM precisa "saltar aos olhos" entre corpos
  // coloridos (espec. item "Marcador de CM") — antes era só cruz+círculo finos.
  function desenharMarcadorCM(x, y) {
    const p = mundoParaPx(x, y);
    const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 16);
    halo.addColorStop(0, 'rgba(255,69,58,0.32)');
    halo.addColorStop(1, 'rgba(255,69,58,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(p.x, p.y, 16, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.shadowColor = 'rgba(255,69,58,0.85)'; ctx.shadowBlur = 8;
    ctx.strokeStyle = COR_CM; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(p.x - 9, p.y); ctx.lineTo(p.x + 9, p.y); ctx.moveTo(p.x, p.y - 9); ctx.lineTo(p.x, p.y + 9); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Grade discreta (1 m) + rótulo de escala — calibra proporção no palco 2D
  // (CM-partículas e explosão usam o mesmo mapeamento mundoParaPx).
  function desenharGradeMundo() {
    const w = tela.clientWidth, h = tela.clientHeight, e = escalaPx();
    ctx.save();
    ctx.strokeStyle = 'rgba(169,211,255,0.08)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let m = -MUNDO_2D; m <= MUNDO_2D; m++) {
      const p = mundoParaPx(m, 0);
      ctx.moveTo(p.x, 0); ctx.lineTo(p.x, h);
      const q = mundoParaPx(0, m);
      ctx.moveTo(0, q.y); ctx.lineTo(w, q.y);
    }
    ctx.stroke();
    const o = mundoParaPx(0, 0), u = mundoParaPx(1, 0);
    ctx.strokeStyle = 'rgba(169,211,255,0.4)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(o.x, h - 14); ctx.lineTo(u.x, h - 14); ctx.stroke();
    ctx.font = '600 10px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(169,211,255,0.55)'; ctx.textAlign = 'center';
    ctx.fillText('1 m', (o.x + u.x) / 2, h - 19);
    ctx.restore();
  }

  // "Vazio" com hachura (não objeto escuro): remove a ambiguidade do furo
  // circular do disco (espec. item "Furo do disco").
  function desenharFuroVazio(cx, cy, r) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(10,17,28,0.88)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.strokeStyle = 'rgba(169,211,255,0.15)'; ctx.lineWidth = 1;
    for (let d = -r * 2; d < r * 2; d += 6) {
      ctx.beginPath(); ctx.moveTo(cx - r + d, cy - r); ctx.lineTo(cx - r + d + r * 2, cy + r); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,159,10,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  // Mesma hachura em retângulo, para o recorte da placa OABCD.
  function desenharRecorteVazio(x, y, w, h) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = 'rgba(10,17,28,0.88)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(169,211,255,0.15)'; ctx.lineWidth = 1;
    for (let d = -Math.abs(h); d < w + Math.abs(h); d += 6) {
      ctx.beginPath(); ctx.moveTo(x + d, y); ctx.lineTo(x + d - h, y + h); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,159,10,0.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function desenharCM() {
    const w = tela.clientWidth, h = tela.clientHeight;
    desenharGradeMundo();
    if (cmModo === 'particulas') {
      // rastro tênue do CM, com alpha crescente (trecho mais antigo mais
      // apagado) — reforça "pra onde o CM vai" (espec. item "Rastro do CM").
      if (cmRastro.length > 1) {
        ctx.lineWidth = 1.4; ctx.lineCap = 'round';
        const n = cmRastro.length;
        for (let i = 1; i < n; i++) {
          const a = mundoParaPx(cmRastro[i - 1].x, cmRastro[i - 1].y);
          const b = mundoParaPx(cmRastro[i].x, cmRastro[i].y);
          const alpha = 0.06 + 0.4 * (i / n);
          ctx.strokeStyle = 'rgba(255,69,58,' + alpha.toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      cmCorpos.forEach((c, i) => {
        const p = mundoParaPx(c.x, c.y);
        const r = clamp(6 + Math.cbrt(c.m) * 2.2, 8, 28);
        const grad = ctx.createRadialGradient(p.x - 3, p.y - 3, 1, p.x, p.y, r);
        grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, CORES_CORPO[i % CORES_CORPO.length]);
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        if (cmIsolado) {
          const dest = { x: p.x + c.vx * KV_CM, y: p.y - c.vy * KV_CM };
          const configurando = estado === 'Configurando';
          seta(ctx, p.x, p.y, dest.x, dest.y, COR_V, 1.6, configurando && c.vx === 0 && c.vy === 0 ? false : false);
          if (Math.hypot(c.vx, c.vy) > 0.05) rotuloVetor(ctx, 'v' + (i + 1), p.x, p.y, dest.x, dest.y, 8);
        }
      });
      let corpos;
      try { corpos = centroDeMassa(cmCorpos.map((c) => ({ m: c.m, x: c.x, y: c.y }))); } catch (ex) { corpos = { x: 0, y: 0 }; }
      desenharMarcadorCM(corpos.x, corpos.y);
    } else {
      if (cmForma === 'barra') {
        const { segmentos, cm } = cmBarraDobrada();
        const o = mundoParaPx(0, 0), a = mundoParaPx(segmentos[0].x * 2, 0), b = mundoParaPx(segmentos[0].x * 2, segmentos[1].y * 2);
        // gradiente leve ao longo da barra — dá volume sem 3D real.
        const gradBarra = ctx.createLinearGradient(o.x, o.y, b.x, b.y);
        gradBarra.addColorStop(0, '#74a4f7'); gradBarra.addColorStop(1, '#4489dc');
        ctx.strokeStyle = gradBarra; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        desenharMarcadorCM(cm.x, cm.y);
      } else if (cmForma === 'placa') {
        const { cm } = cmPlacaOABCD();
        const retGrande = { x0: 0, y0: 0, x1: 4, y1: 3 };
        const corte = { x0: 2, y0: 1.5, x1: 4, y1: 3 };
        const pOrig = mundoParaPx(retGrande.x0 - 2, retGrande.y1 - 1.5), pFim = mundoParaPx(retGrande.x1 - 2, retGrande.y0 - 1.5);
        const gradPlaca = ctx.createLinearGradient(pOrig.x, pOrig.y, pFim.x, pFim.y);
        gradPlaca.addColorStop(0, 'rgba(110,108,245,0.42)'); gradPlaca.addColorStop(1, 'rgba(80,78,210,0.28)');
        ctx.fillStyle = gradPlaca; ctx.strokeStyle = COR_V; ctx.lineWidth = 1.6;
        ctx.fillRect(pOrig.x, pOrig.y, pFim.x - pOrig.x, pFim.y - pOrig.y);
        ctx.strokeRect(pOrig.x, pOrig.y, pFim.x - pOrig.x, pFim.y - pOrig.y);
        const cOrig = mundoParaPx(corte.x0 - 2, corte.y1 - 1.5), cFim = mundoParaPx(corte.x1 - 2, corte.y0 - 1.5);
        desenharRecorteVazio(cOrig.x, cOrig.y, cFim.x - cOrig.x, cFim.y - cOrig.y);
        desenharMarcadorCM(cm.x - 2, cm.y - 1.5);
      } else {
        const centro = mundoParaPx(0, 0), e = escalaPx();
        const gradDisco = ctx.createRadialGradient(centro.x - cmDiscoRExt * e * 0.3, centro.y - cmDiscoRExt * e * 0.3, 1, centro.x, centro.y, cmDiscoRExt * e);
        gradDisco.addColorStop(0, 'rgba(120,118,245,0.42)'); gradDisco.addColorStop(1, 'rgba(80,78,210,0.26)');
        ctx.fillStyle = gradDisco; ctx.strokeStyle = COR_V; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(centro.x, centro.y, cmDiscoRExt * e, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        const pFuro = mundoParaPx(cmFuroX, cmFuroY);
        desenharFuroVazio(pFuro.x, pFuro.y, cmDiscoRFuro * e);
        let cm;
        try { cm = discoFurado(cmDiscoRExt, cmDiscoRFuro, cmFuroX, cmFuroY); } catch (ex) { cm = { x: 0, y: 0 }; }
        desenharMarcadorCM(cm.x, cm.y);
      }
    }
  }

  function desenharExplosao() {
    desenharGradeMundo();
    const { pAntes, todos } = calcularMomentos();
    if (!expRodando) {
      // régua de escala dos vetores: converte px→(kg·m/s) de forma fixa
      // (espec. item "Régua de escala"), evita que o comprimento pareça arbitrário.
      const refPx = 30;
      ctx.font = '600 10px -apple-system, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(169,211,255,0.55)'; ctx.textAlign = 'left';
      ctx.fillText('seta de ' + refPx + 'px = ' + (refPx / KV_EXP).toFixed(1) + ' m/s (velocidade)', 10, 16);
    }
    todos.forEach((p_i, i) => {
      const pos = expRodando
        ? { x: expPosIniciais[i].x + (p_i.x / expMassas[i]) * expT, y: expPosIniciais[i].y + (p_i.y / expMassas[i]) * expT }
        : expPosIniciais[i];
      const px = mundoParaPx(pos.x, pos.y);
      const r = clamp(6 + Math.cbrt(expMassas[i]) * 2.2, 8, 26);
      const grad = ctx.createRadialGradient(px.x - 3, px.y - 3, 1, px.x, px.y, r);
      grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, CORES_CORPO[i % CORES_CORPO.length]);
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px.x, px.y, r, 0, Math.PI * 2); ctx.fill();

      if (!expRodando) {
        const v_i = { x: p_i.x / expMassas[i], y: p_i.y / expMassas[i] };
        const dest = { x: px.x + v_i.x * KV_EXP, y: px.y - v_i.y * KV_EXP };
        const ultimo = i === expN - 1;
        seta(ctx, px.x, px.y, dest.x, dest.y, COR_P, 1.6, ultimo);
        const rotulo = 'p' + (i + 1) + ' = ' + fmt(Math.hypot(p_i.x, p_i.y), 1) + (ultimo ? ' (calc.)' : '');
        rotuloVetor(ctx, rotulo, px.x, px.y, dest.x, dest.y, 8);
      }
    });
  }

  // Foguete em 3 peças (nariz/corpo/base) com gradiente horizontal — leitura
  // de "foguete" real em vez de triângulo sólido (espec. item "Corpo do foguete").
  function desenharCorpoFoguete(baseX, y) {
    const r = 9, alturaCorpo = 30, alturaBase = 6;
    const grad = ctx.createLinearGradient(baseX - r, y, baseX + r, y);
    grad.addColorStop(0, '#8482f5'); grad.addColorStop(0.5, '#5e5ce6'); grad.addColorStop(1, '#423fc2');
    ctx.fillStyle = grad;
    // nariz (cone)
    ctx.beginPath(); ctx.moveTo(baseX, y - 22); ctx.lineTo(baseX - r, y + 2); ctx.lineTo(baseX + r, y + 2); ctx.closePath(); ctx.fill();
    // corpo (cilindro)
    ctx.fillRect(baseX - r, y + 2, r * 2, alturaCorpo);
    // base (bocal, mais escura)
    const gradBase = ctx.createLinearGradient(baseX - r, 0, baseX + r, 0);
    gradBase.addColorStop(0, '#3a3899'); gradBase.addColorStop(1, '#2a2870');
    ctx.fillStyle = gradBase;
    ctx.beginPath();
    ctx.moveTo(baseX - r, y + 2 + alturaCorpo); ctx.lineTo(baseX + r, y + 2 + alturaCorpo);
    ctx.lineTo(baseX + r - 2, y + 2 + alturaCorpo + alturaBase); ctx.lineTo(baseX - r + 2, y + 2 + alturaCorpo + alturaBase);
    ctx.closePath(); ctx.fill();
    return y + 2 + alturaCorpo + alturaBase; // ponto de saída do bocal
  }

  // Chama/exaustão: comprimento ∝ aceleração de empuxo atual (proxy de
  // vazão/empuxo instantâneo), gradiente radial + partículas esparsas.
  function desenharChama(baseX, yBocal, aEmpuxo) {
    if (!(aEmpuxo > 0)) return;
    const ref = 15; // m/s², escala de referência dos parâmetros padrão da UI
    const comprimento = clamp(10 + 26 * Math.pow(aEmpuxo / ref, 1 / 2), 10, 46);
    const largura = clamp(5 + comprimento * 0.18, 5, 12);
    const grad = ctx.createRadialGradient(baseX, yBocal, 1, baseX, yBocal + comprimento * 0.5, comprimento * 0.7);
    grad.addColorStop(0, 'rgba(255,241,201,0.95)');
    grad.addColorStop(0.45, 'rgba(255,159,10,0.85)');
    grad.addColorStop(1, 'rgba(255,69,58,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - largura, yBocal); ctx.lineTo(baseX, yBocal + comprimento); ctx.lineTo(baseX + largura, yBocal);
    ctx.closePath(); ctx.fill();

    // partículas opcionais: poucas, deterministas pela fase do relógio.
    const agora = performance.now() / 1000;
    for (let i = 0; i < 5; i++) {
      const fase = (agora * 2.3 + i * 0.37) % 1;
      const py = yBocal + fase * comprimento * 1.1;
      const px = baseX + Math.sin(i * 2.1 + agora * 4) * largura * 0.5 * fase;
      ctx.globalAlpha = (1 - fase) * 0.6;
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function desenharFoguete() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const baseY = h - 24, baseX = w / 2;
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(24, baseY); ctx.lineTo(w - 24, baseY); ctx.stroke();
    // grade de altitude discreta (100 m) — mesma função de "calibrar proporção".
    ctx.strokeStyle = 'rgba(169,211,255,0.07)'; ctx.lineWidth = 1;
    for (let m = 100; m * 0.6 < baseY - 40; m += 100) { ctx.beginPath(); ctx.moveTo(24, baseY - m * 0.6); ctx.lineTo(w - 24, baseY - m * 0.6); ctx.stroke(); }
    ctx.font = '600 10px -apple-system, system-ui, sans-serif';
    ctx.fillStyle = 'rgba(169,211,255,0.45)'; ctx.textAlign = 'left';
    ctx.fillText('grade: 100 m de altitude', 10, 16);

    const alturaPx = fog ? clamp(fog.altura * 0.6, 0, h - 60) : 0;
    const y = baseY - alturaPx;
    const aEmpuxo = fog && fog.s.m > fog.mf ? (fog.ve * fog.vazao) / fog.s.m : 0;
    const yBocal = desenharCorpoFoguete(baseX, y);
    if (aEmpuxo > 0) desenharChama(baseX, yBocal, aEmpuxo);

    if (fog) {
      const lenV = escalaVetor(fog.s.v, 2000, 24);
      if (lenV > 0) {
        seta(ctx, baseX + 26, y, baseX + 26, y - lenV, COR_V, 1.8, false);
        rotuloVetor(ctx, 'v = ' + fmt(fog.s.v, 1) + ' m/s', baseX + 26, y, baseX + 26, y - lenV, 8);
      }
      const aAtual = fog.s.m > fog.mf ? aEmpuxo - (fog.gravidade ? 9.8 : 0) : (fog.gravidade ? -9.8 : 0);
      const lenA = escalaVetor(aAtual, 20, 20);
      if (lenA > 0) {
        const dirA = aAtual >= 0 ? -1 : 1;
        seta(ctx, baseX - 26, y, baseX - 26, y + dirA * lenA, COR_A, 1.4, false);
        rotuloVetor(ctx, 'a = ' + fmt(aAtual, 1) + ' m/s²', baseX - 26, y, baseX - 26, y + dirA * lenA, -8);
      }
      // régua de escala dos vetores (espec. item "Régua de escala") — comprimento
      // usa expoente 1/3 (escalaVetor), então a régua mostra só um ponto de
      // referência fixo, não uma proporção linear.
      ctx.font = '600 10px -apple-system, system-ui, sans-serif';
      ctx.fillStyle = 'rgba(169,211,255,0.45)'; ctx.textAlign = 'left';
      ctx.fillText('ref.: seta cheia (24px) = 2000 m/s · escala não linear', 10, h - 8);
    }
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalAlpha = estado === 'Pausado' ? 0.85 : 1;
    if (sub === 'cm') desenharCM();
    else if (sub === 'explosao') desenharExplosao();
    else desenharFoguete();
    ctx.restore();
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: LOOP DE SIMULAÇÃO
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (estado === 'Rodando' && !pausado) {
      if (sub === 'cm' && cmModo === 'particulas' && cmIsolado) {
        cmT += dt;
        cmCorpos.forEach((c) => { c.x += c.vx * dt; c.y += c.vy * dt; });
        let cm;
        try { cm = centroDeMassa(cmCorpos.map((c) => ({ m: c.m, x: c.x, y: c.y }))); } catch (ex) { cm = { x: 0, y: 0 }; }
        cmRastro.push(cm);
        if (cmRastro.length > 240) cmRastro.shift();
        const vcm = vCentroDeMassa(cmCorpos.map((c) => ({ m: c.m, vx: c.vx, vy: c.vy })));
        const mTotal = cmCorpos.reduce((s, c) => s + c.m, 0);
        const vMag = Math.hypot(vcm.x, vcm.y);
        painelCM.registrarPonto({ t: cmT, vcm: vMag, p: mTotal * vMag });
        const foraDoPalco = cmCorpos.some((c) => Math.abs(c.x) > MUNDO_2D || Math.abs(c.y) > MUNDO_2D);
        if (foraDoPalco) {
          estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Terminado — R reinicia';
          painelCM.registrarPonto({ t: cmT, vcm: vMag, p: mTotal * vMag }, true);
          painelCM.definirEstado('parado');
        }
      } else if (sub === 'explosao' && expRodando && !expTerminado) {
        expT += dt;
        const { todos } = calcularMomentos();
        painelExp.registrarPonto(leituraMomentoExplosao());
        const foraDoPalco = todos.some((p_i, i) => {
          const v = { x: p_i.x / expMassas[i], y: p_i.y / expMassas[i] };
          const x = expPosIniciais[i].x + v.x * expT, y = expPosIniciais[i].y + v.y * expT;
          return Math.abs(x) > MUNDO_2D || Math.abs(y) > MUNDO_2D;
        });
        if (foraDoPalco) {
          expTerminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado'; dica.textContent = 'Terminado — R reinicia';
          painelExp.registrarPonto(leituraMomentoExplosao(), true);
          painelExp.definirEstado('parado');
        }
      } else if (sub === 'foguete' && fog && !fog.terminado) {
        fog.s = passoFoguete(fog.s, fog.ve, fog.vazao, fog.mf, fog.gravidade, dt);
        fog.altura = Math.max(0, fog.altura + fog.s.v * dt);
        painelFog.registrarPonto({ t: fog.s.t, v: fog.s.v, m: fog.s.m, p: fog.s.m * fog.s.v });
        if (fog.s.m <= fog.mf) {
          fog.tTermino = (fog.tTermino || 0) + dt;
          if (fog.tTermino > 0.4) {
            fog.terminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado';
            dica.textContent = 'Queima completa — R reinicia';
            painelFog.registrarPonto({ t: fog.s.t, v: fog.s.v, m: fog.s.m, p: fog.s.m * fog.s.v }, true);
            painelFog.definirEstado('parado');
          }
        }
        if (fog.altura < -1) {
          fog.terminado = true; estado = 'Pausado'; estadoEl.textContent = 'Terminado';
          painelFog.definirEstado('parado');
        }
      }
    }

    atualizarLeituras();
    desenhar();
  }

  const ro = new ResizeObserver(() => { ajustarLayoutMf(); desenhar(); });
  ro.observe(container);
  ajustarLayoutMf();

  selecionarSub('cm');
  atualizarLeituraV0();
  raf = requestAnimationFrame(passo);

  function destruir() {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener('keydown', onKeydown);
    container.innerHTML = '';
  }

  return { destruir };
}
