// ============================================================
// FÍSICA — Mecânica · Linha (cap. 2, movimento unidimensional)
// 3 sub-modos (abas internas), mesma engine (Euler semi-implícito +
// fórmula fechada): A) Um corpo — editor de fases, marca de alvo
// arrastável, clone defasado ("malabarismo"); B) Dois corpos — duas
// pistas paralelas, Δx(t), instante de encontro numérico×fechado;
// C) Leia o gráfico — pontos de quebra em v(t)/a(t), distância
// percorrida vs deslocamento, integral numérica×analítica.
// Exporta `montar(container, utilidades)` → { destruir() }.
// ============================================================
'use strict';

import { montarPainelSimulacao } from '../compartilhado/painel-simulacao.js';

const G = 9.8; // m/s², queda livre (convenção didática, igual ao módulo antigo)

// --------------------------------------------------------
// CAPÍTULO 01: FÍSICA PURA — um trecho de aceleração constante
// --------------------------------------------------------
function analyticX(x0, v0, a, t) { return x0 + v0 * t + 0.5 * a * t * t; }
function analyticV(v0, a, t) { return v0 + a * t; }

// Euler semi-implícito: v antes de x — simplético, nunca diverge.
function step(state, a, dt) {
  const v = state.v + a * dt;
  const x = state.x + v * dt;
  return { x, v };
}

// Pára quando v(t)=v+a·t cruza 0 em t≥0, ou seja v e a com sinais opostos.
// Mesmo sinal (ou v=0 sem nunca ter parado) ⇒ nunca pára, t=-v/a dá negativo.
function tempoAteParar(v, a) {
  if (a === 0) return Infinity;
  const t = -v / a;
  return t >= 0 ? t : Infinity;
}

// Distância percorrida (sempre ≥0) ≠ deslocamento — soma ida+volta
// se a velocidade muda de sinal dentro de [0,t].
function distanciaPercorrida(v0, a, t) {
  if (t <= 0) return 0;
  if (a === 0) return Math.abs(v0) * t;
  const tParada = -v0 / a;
  if (tParada <= 0 || tParada >= t) return Math.abs(v0 * t + 0.5 * a * t * t);
  const xVirada = v0 * tParada + 0.5 * a * tParada * tParada;
  const xFinal = v0 * t + 0.5 * a * t * t;
  return Math.abs(xVirada) + Math.abs(xFinal - xVirada);
}

// --------------------------------------------------------
// CAPÍTULO 02: SUB-MODO A — EDITOR DE FASES (1-3 trechos)
// --------------------------------------------------------
// fases: [{ dur, a }, ...] — a última fase nunca termina (dur
// ignorada), cobre o "lançar e deixar correr" sem precisar de uma
// 4ª fase fictícia. dur das fases 1 e 2 (quando existem) é finita.
function estadoEmFases(x0, v0, fases, t) {
  if (!fases || !fases.length) return { x: x0, v: v0, a: 0, fase: -1 };
  let x = x0, v = v0, tAcum = 0, faseIdx = 0, aAtual = fases[0].a;
  for (let i = 0; i < fases.length; i++) {
    const f = fases[i];
    const ultima = i === fases.length - 1;
    if (!ultima && t <= tAcum + f.dur) {
      const dt = Math.max(0, t - tAcum);
      return { x: x + v * dt + 0.5 * f.a * dt * dt, v: v + f.a * dt, a: f.a, fase: i };
    }
    const dtUse = ultima ? Math.max(0, t - tAcum) : f.dur;
    x = x + v * dtUse + 0.5 * f.a * dtUse * dtUse;
    v = v + f.a * dtUse;
    tAcum += dtUse;
    faseIdx = i; aAtual = f.a;
  }
  return { x, v, a: aAtual, fase: faseIdx };
}

// Distância percorrida acumulando cada trecho com seu próprio v0 local.
function distanciaFases(x0, v0, fases, t) {
  if (!fases || !fases.length || t <= 0) return 0;
  let dist = 0, v = v0, tAcum = 0;
  for (let i = 0; i < fases.length; i++) {
    const f = fases[i];
    const ultima = i === fases.length - 1;
    const disponivel = Math.max(0, t - tAcum);
    const dtUse = ultima ? disponivel : Math.min(f.dur, disponivel);
    if (dtUse <= 0) break;
    dist += distanciaPercorrida(v, f.a, dtUse);
    v = v + f.a * dtUse;
    tAcum += dtUse;
    if (!ultima && tAcum >= t) break;
  }
  return dist;
}

// Cruzamentos de x(t)=alvo em [0,tMax] por varredura de sinal +
// bisseção (a trajetória por fases não tem uma fórmula fechada
// única — bisseção é a única forma genérica de achar a raiz).
function cruzamentosAlvo(x0, v0, fases, alvo, tMax, passos) {
  passos = passos || 400;
  const raizes = [];
  const f = (t) => estadoEmFases(x0, v0, fases, t).x - alvo;
  const dt = tMax / passos;
  let anterior = f(0);
  for (let i = 1; i <= passos; i++) {
    const t = i * dt;
    const atual = f(t);
    if (anterior === 0) raizes.push(t - dt);
    else if (anterior * atual < 0) {
      let lo = t - dt, hi = t, flo = anterior;
      for (let k = 0; k < 40; k++) {
        const meio = (lo + hi) / 2, fm = f(meio);
        if ((flo < 0) === (fm < 0)) { lo = meio; flo = fm; } else hi = meio;
      }
      raizes.push((lo + hi) / 2);
    }
    anterior = atual;
  }
  return raizes;
}

// Tempo de voo (malabarismo): menor t>0 em que x(t) volta ao x0 —
// período do lançamento, usado pra sincronizar o clone defasado.
function tempoVoo(x0, v0, fases, tMax) {
  const raizes = cruzamentosAlvo(x0, v0, fases, x0, tMax || 10, 500).filter((t) => t > 1e-3);
  return raizes.length ? raizes[0] : Infinity;
}

// --------------------------------------------------------
// CAPÍTULO 03: SUB-MODO B — DOIS CORPOS (retas independentes)
// --------------------------------------------------------
function estadoCorpo(corpo, t) { return { x: analyticX(corpo.x0, corpo.v0, corpo.a, t), v: analyticV(corpo.v0, corpo.a, t) }; }
function deltaX(corpoA, corpoB, t) { return estadoCorpo(corpoA, t).x - estadoCorpo(corpoB, t).x; }

// Bisseção genérica em Δx(t) — serve pra qualquer par de retas,
// inclusive quando viram paralelas (nesse caso simplesmente não
// encontra raiz, igual à física: nunca se encontram).
function instanteEncontroBissecao(corpoA, corpoB, tMax, passos) {
  passos = passos || 800;
  const f = (t) => deltaX(corpoA, corpoB, t);
  const dt = tMax / passos;
  let anterior = f(0);
  if (Math.abs(anterior) < 1e-9) return 0;
  for (let i = 1; i <= passos; i++) {
    const t = i * dt, atual = f(t);
    if (anterior * atual < 0) {
      let lo = t - dt, hi = t, flo = anterior;
      for (let k = 0; k < 50; k++) {
        const meio = (lo + hi) / 2, fm = f(meio);
        if ((flo < 0) === (fm < 0)) { lo = meio; flo = fm; } else hi = meio;
      }
      return (lo + hi) / 2;
    }
    anterior = atual;
  }
  return null; // não se encontram no horizonte simulado
}

// Raiz fechada da quadrática (x0a-x0b)+(v0a-v0b)t+½(aa-ab)t²=0 —
// fonte da verdade pra cruzar com a bisseção.
function instanteEncontroFechado(corpoA, corpoB) {
  const dx0 = corpoA.x0 - corpoB.x0, dv0 = corpoA.v0 - corpoB.v0, da = corpoA.a - corpoB.a;
  if (Math.abs(da) < 1e-12) {
    if (Math.abs(dv0) < 1e-12) return Math.abs(dx0) < 1e-9 ? 0 : null; // paralelas
    const t = -dx0 / dv0;
    return t >= 0 ? t : null;
  }
  const A = 0.5 * da, B = dv0, C = dx0;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const r = Math.sqrt(disc);
  const t1 = (-B - r) / (2 * A), t2 = (-B + r) / (2 * A);
  const candidatos = [t1, t2].filter((t) => t >= -1e-9).sort((p, q) => p - q);
  return candidatos.length ? Math.max(0, candidatos[0]) : null;
}

// --------------------------------------------------------
// CAPÍTULO 04: SUB-MODO C — LEIA O GRÁFICO (v(t) por trechos)
// --------------------------------------------------------
// breakpoints: [{ t, v }, ...] ordenados por t, v piecewise-linear.
function interpolarV(breakpoints, t) {
  const n = breakpoints.length;
  if (t <= breakpoints[0].t) return breakpoints[0].v;
  if (t >= breakpoints[n - 1].t) return breakpoints[n - 1].v;
  for (let i = 0; i < n - 1; i++) {
    const a = breakpoints[i], b = breakpoints[i + 1];
    if (t >= a.t && t <= b.t) {
      const frac = (t - a.t) / Math.max(1e-9, b.t - a.t);
      return a.v + frac * (b.v - a.v);
    }
  }
  return 0;
}

// a(t) por trecho = inclinação local (step) — v linear ⇒ a constante
// dentro de cada trecho, muda só na quebra.
function aDoTrecho(breakpoints, t) {
  const n = breakpoints.length;
  for (let i = 0; i < n - 1; i++) {
    const a = breakpoints[i], b = breakpoints[i + 1];
    if (t >= a.t && t <= b.t) return (b.v - a.v) / Math.max(1e-9, b.t - a.t);
  }
  return 0;
}

// Deslocamento exato (v linear ⇒ trapézio por trecho é exato,
// fonte da verdade analítica).
function deslocamentoExato(breakpoints, t) {
  let x = 0, acumulado = 0;
  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i], b = breakpoints[i + 1];
    if (t <= a.t) break;
    const tFim = Math.min(t, b.t);
    const vFim = interpolarV(breakpoints, tFim);
    const dt = tFim - a.t;
    x += (a.v + vFim) * 0.5 * dt;
    acumulado = tFim;
    if (tFim >= t) break;
  }
  return x;
}

// Integral numérica por grade uniforme (não alinhada às quebras) —
// converge ao reduzir dt, isto é, ao crescer n; serve pra provar o
// método, mesmo a fonte da verdade já sendo o trapézio exato acima.
function integralTrapezoidalUniforme(breakpoints, t0, t1, n) {
  const dt = (t1 - t0) / n;
  let soma = 0, vAnt = interpolarV(breakpoints, t0);
  for (let i = 1; i <= n; i++) {
    const t = t0 + i * dt, vAtual = interpolarV(breakpoints, t);
    soma += (vAnt + vAtual) * 0.5 * dt;
    vAnt = vAtual;
  }
  return soma;
}

// Distância percorrida (∫|v|dt) vs deslocamento líquido (∫v dt) —
// corta no zero dentro do trecho quando v muda de sinal, senão a
// área do trapézio "cancelaria" ida com volta como no deslocamento.
function distanciaEDeslocamento(breakpoints, t) {
  let distancia = 0, deslocamento = 0;
  for (let i = 0; i < breakpoints.length - 1; i++) {
    const a = breakpoints[i], b = breakpoints[i + 1];
    if (t <= a.t) break;
    const tFim = Math.min(t, b.t);
    const vFimReal = interpolarV(breakpoints, tFim);
    const dt = tFim - a.t;
    deslocamento += (a.v + vFimReal) * 0.5 * dt;
    if ((a.v >= 0) === (vFimReal >= 0) || a.v === 0 || vFimReal === 0) {
      distancia += Math.abs((a.v + vFimReal) * 0.5 * dt);
    } else {
      const tz = a.v / (a.v - vFimReal); // fração do trecho até v=0
      const dt1 = tz * dt, dt2 = dt - dt1;
      distancia += Math.abs(0.5 * a.v * dt1) + Math.abs(0.5 * vFimReal * dt2);
    }
    if (tFim >= t) break;
  }
  return { distancia, deslocamento };
}

// --------------------------------------------------------
// CAPÍTULO 05: AUTOTESTE DE BIBLIOTECA (node --check + console.assert)
// --------------------------------------------------------
function autoteste() {
  // Sub-modo A: fases — continuidade na quebra + distância subida/descida.
  const fasesSubidaDescida = [{ dur: tempoAteParar(10, -G), a: -G }, { dur: 0, a: -G }];
  const noTopo = estadoEmFases(0, 10, fasesSubidaDescida, tempoAteParar(10, -G));
  console.assert(Math.abs(noTopo.v) < 1e-9, 'Linha: velocidade no topo deveria ser ~0, deu ' + noTopo.v);
  const tVolta = 2 * tempoAteParar(10, -G);
  const final = estadoEmFases(0, 10, fasesSubidaDescida, tVolta);
  console.assert(Math.abs(final.x) < 1e-6, 'Linha: deveria voltar a x≈0, deu ' + final.x);
  const dist = distanciaFases(0, 10, fasesSubidaDescida, tVolta);
  const alturaMax = (10 * 10) / (2 * G);
  console.assert(Math.abs(dist - 2 * alturaMax) < 1e-4, 'Linha: distância subida+descida por fases errada, deu ' + dist);

  // fases multi-trecho: MRU, depois freia — x contínuo na quebra.
  const fasesFreio = [{ dur: 2, a: 0 }, { dur: 3, a: -4 }];
  const antes = estadoEmFases(0, 10, fasesFreio, 2 - 1e-9);
  const depois = estadoEmFases(0, 10, fasesFreio, 2 + 1e-9);
  console.assert(Math.abs(antes.x - depois.x) < 1e-6, 'Linha: x deveria ser contínuo na troca de fase');
  console.assert(Math.abs(antes.v - 10) < 1e-6 && Math.abs(depois.v - 10) < 1e-6, 'Linha: v na quebra deveria ser 10');

  // malabarismo: T/2 bate com a metade do tempo de voo em queda livre.
  const T = tempoVoo(0, 15, [{ dur: 0, a: -G }], 10);
  const tVoltaEsperado = 2 * 15 / G;
  console.assert(Math.abs(T - tVoltaEsperado) < 1e-2, 'Linha: tempo de voo (malabarismo) errado, deu ' + T + ' esperado ' + tVoltaEsperado);

  // tempoAteParar: v e a com sinais opostos param em t finito; mesmo
  // sinal (ex. queda livre com v0 negativo) nunca pára.
  console.assert(Math.abs(tempoAteParar(10, -G) - 10 / G) < 1e-9, 'Linha: tempoAteParar com sinais opostos deveria ser finito');
  console.assert(tempoAteParar(-16, -G) === Infinity, 'Linha: tempoAteParar com v0 e a de mesmo sinal deveria ser ∞, deu ' + tempoAteParar(-16, -G));
  console.assert(tempoAteParar(0, -G) === 0, 'Linha: tempoAteParar com v0=0 deveria ser 0 (já parado)');

  // cruzamentosAlvo: alvo a meio caminho tem exatamente 2 cruzamentos (subida e descida).
  const cruz = cruzamentosAlvo(0, 15, [{ dur: 0, a: -G }], 8, 6, 600);
  console.assert(cruz.length === 2, 'Linha: alvo intermediário deveria ter 2 cruzamentos, deu ' + cruz.length);

  // Sub-modo B: bisseção × fórmula fechada.
  const corpoA = { x0: 0, v0: 8, a: 0 };
  const corpoB = { x0: 20, v0: -2, a: -1 };
  const tBis = instanteEncontroBissecao(corpoA, corpoB, 20);
  const tFechado = instanteEncontroFechado(corpoA, corpoB);
  console.assert(tBis !== null && tFechado !== null, 'Linha: encontro deveria existir nesse par');
  console.assert(Math.abs(tBis - tFechado) < 1e-3, 'Linha: bisseção×fechado divergiram, ' + tBis + ' vs ' + tFechado);

  // retas paralelas (mesma velocidade, posições diferentes) nunca se encontram.
  const paralela1 = { x0: 0, v0: 5, a: 0 }, paralela2 = { x0: 10, v0: 5, a: 0 };
  console.assert(instanteEncontroFechado(paralela1, paralela2) === null, 'Linha: paralelas não deveriam se encontrar');
  console.assert(instanteEncontroBissecao(paralela1, paralela2, 20) === null, 'Linha: bisseção não deveria achar raiz em paralelas');

  // Sub-modo C: trapézio exato × integração em grade fina, erro cai com n maior;
  // distância > deslocamento quando v muda de sinal.
  const bps = [{ t: 0, v: 6 }, { t: 2, v: 6 }, { t: 4, v: -4 }, { t: 6, v: -4 }];
  const alvoT = 5;
  const analitico = deslocamentoExato(bps, alvoT);
  const erroGrosso = Math.abs(integralTrapezoidalUniforme(bps, 0, alvoT, 3) - analitico);
  const erroFino = Math.abs(integralTrapezoidalUniforme(bps, 0, alvoT, 300) - analitico);
  console.assert(erroFino < erroGrosso, 'Linha: integral numérica deveria convergir com grade mais fina');
  console.assert(erroFino < 1e-3, 'Linha: integral numérica fina deveria quase bater com o analítico');
  const dd = distanciaEDeslocamento(bps, alvoT);
  console.assert(dd.distancia > Math.abs(dd.deslocamento) + 1, 'Linha: distância deveria superar o deslocamento quando v muda de sinal, deu ' + JSON.stringify(dd));

  return { dist, T, tBis, tFechado, erroGrosso, erroFino, dd };
}

// --------------------------------------------------------
// CAPÍTULO 06: GEOMETRIA DE VETOR (padrão comum §0 do FISICA-ESPEC)
// --------------------------------------------------------
function comprimentoVetor(mag, ref) {
  return Math.max(12, Math.min(70, 40 * Math.pow(Math.abs(mag) / ref, 1 / 3)));
}
function seta(ctx, x0, y0, x1, y1, cor, lw, tracejado) {
  const ang = Math.atan2(y1 - y0, x1 - x0), ponta = 7;
  ctx.save();
  ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.setLineDash(tracejado ? [5, 4] : []);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1 - ponta * Math.cos(ang - 0.42), y1 - ponta * Math.sin(ang - 0.42)); ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - ponta * Math.cos(ang + 0.42), y1 - ponta * Math.sin(ang + 0.42));
  ctx.stroke();
  ctx.restore();
}
function rotuloVetor(ctx, x, y, texto, cor) {
  ctx.save();
  ctx.font = '600 11px -apple-system, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,17,28,0.75)';
  ctx.strokeText(texto, x, y);
  ctx.fillStyle = cor;
  ctx.fillText(texto, x, y);
  ctx.restore();
}
function fmt(n, casas) {
  if (n === Infinity) return '∞';
  if (n === -Infinity) return '-∞';
  if (!isFinite(n)) return '—';
  return n.toFixed(casas).replace('.', ',');
}

export const fisica = {
  analyticX, analyticV, step, tempoAteParar, distanciaPercorrida,
  estadoEmFases, distanciaFases, cruzamentosAlvo, tempoVoo,
  estadoCorpo, deltaX, instanteEncontroBissecao, instanteEncontroFechado,
  interpolarV, aDoTrecho, deslocamentoExato, integralTrapezoidalUniforme, distanciaEDeslocamento,
  autoteste,
};

// --------------------------------------------------------
// CAPÍTULO 07: MONTAGEM DO MÓDULO (DOM + interação + loop)
// --------------------------------------------------------
export function montar(container /*, utilidades */) {
  container.innerHTML =
    '<div class="lab-stage" id="lnPalco">' +
      '<canvas id="lnTela" tabindex="0" role="img" style="position:absolute;inset:0;width:100%;height:100%;" ' +
        'aria-label="Linha. Arraste a bola, a marca de alvo ou os pontos do gráfico; Espaço pausa; R reinicia; Enter lança; 1, 2, 3 trocam sub-modo."></canvas>' +
      '<span class="ds-pill is-info" id="lnLegenda" style="position:absolute;left:10px;bottom:10px;background:rgba(10,17,28,0.55);"></span>' +
      '<p class="lab-hint" id="lnDica" aria-live="polite">Arraste a bola ou use o slider v₀</p>' +
    '</div>' +
    '<aside class="lab-panel" id="lnPainel">' +
      '<section class="lab-card">' +
        '<h2>Sub-modo</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Sub-modo" id="lnAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-modo="a">Um corpo</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="b">Dois corpos</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-modo="c">Leia o gráfico</button>' +
        '</div>' +
      '</section>' +

      '<section class="lab-card" id="lnCardA">' +
        '<h2>Lançamento</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnV0">v₀</label><output id="lnOV0">15,0 m/s</output></div>' +
        '<input class="ds-range" id="lnV0" type="range" min="-30" max="30" step="0.5" value="15">' +
        '<div class="lab-row"><label class="lab-key" for="lnQueda">Queda livre</label><label class="ds-switch"><input id="lnQueda" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnSubida">Subida e descida</label><label class="ds-switch"><input id="lnSubida" type="checkbox"><span></span></label></div>' +
        '<h2 style="margin-top:var(--s-3)">Fases (1-3 trechos)</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase2On">Fase 2</label><label class="ds-switch"><input id="lnFase2On" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase2Dur">duração</label><output id="lnOFase2Dur">1,0 s</output></div>' +
        '<input class="ds-range" id="lnFase2Dur" type="range" min="0.2" max="5" step="0.1" value="1" disabled>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase2Acel">a₂</label><output id="lnOFase2Acel">0,0 m/s²</output></div>' +
        '<input class="ds-range" id="lnFase2Acel" type="range" min="-20" max="20" step="0.5" value="0" disabled>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase3On">Fase 3</label><label class="ds-switch"><input id="lnFase3On" type="checkbox" disabled><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase3Dur">duração</label><output id="lnOFase3Dur">1,0 s</output></div>' +
        '<input class="ds-range" id="lnFase3Dur" type="range" min="0.2" max="5" step="0.1" value="1" disabled>' +
        '<div class="lab-row"><label class="lab-key" for="lnFase3Acel">a₃</label><output id="lnOFase3Acel">0,0 m/s²</output></div>' +
        '<input class="ds-range" id="lnFase3Acel" type="range" min="-20" max="20" step="0.5" value="0" disabled>' +
        '<h2 style="margin-top:var(--s-3)">Alvo e malabarismo</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnAlvoOn">Marca de alvo</label><label class="ds-switch"><input id="lnAlvoOn" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnAlvo">x alvo</label><output id="lnOAlvo">25,0 m</output></div>' +
        '<input class="ds-range" id="lnAlvo" type="range" min="-10" max="50" step="0.5" value="25" disabled>' +
        '<div class="lab-row"><span class="lab-key">Cruzamentos</span><output id="lnOCruz">—</output></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnMalaOn">Malabarismo</label><label class="ds-switch"><input id="lnMalaOn" type="checkbox"><span></span></label></div>' +
        '<div class="lab-row"><label class="lab-key" for="lnMalaDt">Δt do clone</label><output id="lnOMalaDt">0,5 s</output></div>' +
        '<input class="ds-range" id="lnMalaDt" type="range" min="0.1" max="5" step="0.05" value="0.5" disabled>' +
        '<div class="lab-row"><span class="lab-key">Sincronismo</span><span class="ds-pill is-wait" id="lnPSincro">—</span></div>' +
        '<h2 style="margin-top:var(--s-3)">Leituras</h2>' +
        '<div class="lab-row"><span class="lab-key">t até parar</span><output id="lnOTParar">∞</output></div>' +
        '<div class="lab-row"><span class="lab-key">distância</span><output id="lnODist">0,0 m</output></div>' +
      '</section>' +

      '<section class="lab-card" id="lnCardB" hidden>' +
        '<h2>Corpo 1 (traço)</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnB1X0">x₀</label><output id="lnOB1X0">0,0 m</output></div>' +
        '<input class="ds-range" id="lnB1X0" type="range" min="-10" max="50" step="0.5" value="0">' +
        '<div class="lab-row"><label class="lab-key" for="lnB1V0">v₀</label><output id="lnOB1V0">8,0 m/s</output></div>' +
        '<input class="ds-range" id="lnB1V0" type="range" min="-20" max="20" step="0.5" value="8">' +
        '<div class="lab-row"><label class="lab-key" for="lnB1A">a</label><output id="lnOB1A">0,0 m/s²</output></div>' +
        '<input class="ds-range" id="lnB1A" type="range" min="-10" max="10" step="0.1" value="0">' +
        '<h2 style="margin-top:var(--s-3)">Corpo 2 (pontilhado)</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnB2X0">x₀</label><output id="lnOB2X0">20,0 m</output></div>' +
        '<input class="ds-range" id="lnB2X0" type="range" min="-10" max="50" step="0.5" value="20">' +
        '<div class="lab-row"><label class="lab-key" for="lnB2V0">v₀</label><output id="lnOB2V0">-2,0 m/s</output></div>' +
        '<input class="ds-range" id="lnB2V0" type="range" min="-20" max="20" step="0.5" value="-2">' +
        '<div class="lab-row"><label class="lab-key" for="lnB2A">a</label><output id="lnOB2A">-1,0 m/s²</output></div>' +
        '<input class="ds-range" id="lnB2A" type="range" min="-10" max="10" step="0.1" value="-1">' +
        '<h2 style="margin-top:var(--s-3)">Encontro</h2>' +
        '<div class="lab-row"><span class="lab-key">Δx</span><output id="lnOBDeltaX">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">t (numérico)</span><output id="lnOBTNum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">t (fechado)</span><output id="lnOBTAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|Δt|</span><span class="fis-par"><output id="lnOBErro">—</output><span class="ds-pill is-ok" id="lnPBErro">Confere</span></span></div>' +
      '</section>' +

      '<section class="lab-card" id="lnCardC" hidden>' +
        '<h2>Visualização</h2>' +
        '<div class="ds-segmented" role="tablist" aria-label="Curva" id="lnCAbas">' +
          '<button class="ds-segment is-active" type="button" role="tab" aria-selected="true" data-curva="v">v(t)</button>' +
          '<button class="ds-segment" type="button" role="tab" aria-selected="false" data-curva="a">a(t)</button>' +
        '</div>' +
        '<p class="lab-hint">Arraste os pontos de quebra (cima/baixo muda v)</p>' +
        '<h2 style="margin-top:var(--s-3)">Leitura em t</h2>' +
        '<div class="lab-row"><label class="lab-key" for="lnCT">t</label><output id="lnOCT">5,0 s</output></div>' +
        '<input class="ds-range" id="lnCT" type="range" min="0" max="6" step="0.05" value="5">' +
        '<div class="lab-row"><span class="lab-key">distância</span><output id="lnOCDist">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">deslocamento</span><output id="lnOCDesloc">—</output></div>' +
        '<h2 style="margin-top:var(--s-3)">Invariante: ∫v dt</h2>' +
        '<div class="lab-row"><span class="lab-key">numérico (trapézio, n=300)</span><output id="lnOCNum">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">analítico (fechado)</span><output id="lnOCAn">—</output></div>' +
        '<div class="lab-row"><span class="lab-key">|erro|</span><span class="fis-par"><output id="lnOCErro">—</output><span class="ds-pill is-ok" id="lnPCErro">Confere</span></span></div>' +
      '</section>' +

      '<section class="lab-card">' +
        '<h2>Teclado</h2>' +
        '<span class="fis-teclas">' +
          '<span id="lnKbdPausaReinicia"><span class="lab-kbd">Espaço</span> pausa<span class="lab-kbd">R</span> reinicia</span>' +
          '<span class="lab-kbd">Enter</span> ação' +
          '<span class="lab-kbd">Esc</span> cancela' +
          '<span class="lab-kbd">1</span>/<span class="lab-kbd">2</span>/<span class="lab-kbd">3</span> sub-modo' +
        '</span>' +
      '</section>' +
    '</aside>';

  container.style.cssText = 'display:flex;width:100%;height:100%;min-height:0;';
  const palco = container.querySelector('#lnPalco');
  const painel = container.querySelector('#lnPainel');
  function ajustarLayout() {
    const estreito = container.clientWidth < 860;
    container.style.flexDirection = estreito ? 'column' : 'row';
    // height:100% (em vez de só flex:1 1 auto) trava a altura no valor do
    // container: sem isto, o único filho em fluxo do palco é o canvas, e
    // o auto-size do flex podia realimentar a própria altura do canvas,
    // inflando o palco a milhares de px ao trocar de sub-modo em Linha.
    palco.style.cssText = estreito
      ? 'position:relative;min-height:56vh;flex:1 1 auto;min-width:0;'
      : 'position:relative;flex:1 1 auto;min-width:0;min-height:300px;height:100%;';
    painel.style.cssText = estreito ? 'width:100%;' : 'width:320px;flex:0 0 320px;';
  }

  // --------------------------------------------------------
  // referências de DOM
  // --------------------------------------------------------
  const tela = container.querySelector('#lnTela');
  const ctx = tela.getContext('2d');
  const dica = container.querySelector('#lnDica');
  const legenda = container.querySelector('#lnLegenda');
  const kbdPausaReinicia = container.querySelector('#lnKbdPausaReinicia');
  const abas = container.querySelectorAll('#lnAbas .ds-segment');
  const cardA = container.querySelector('#lnCardA');
  const cardB = container.querySelector('#lnCardB');
  const cardC = container.querySelector('#lnCardC');

  // A
  const rV0 = container.querySelector('#lnV0'), oV0 = container.querySelector('#lnOV0');
  const swQueda = container.querySelector('#lnQueda');
  const swSubida = container.querySelector('#lnSubida');
  const swFase2 = container.querySelector('#lnFase2On');
  const rFase2Dur = container.querySelector('#lnFase2Dur'), oFase2Dur = container.querySelector('#lnOFase2Dur');
  const rFase2Acel = container.querySelector('#lnFase2Acel'), oFase2Acel = container.querySelector('#lnOFase2Acel');
  const swFase3 = container.querySelector('#lnFase3On');
  const rFase3Dur = container.querySelector('#lnFase3Dur'), oFase3Dur = container.querySelector('#lnOFase3Dur');
  const rFase3Acel = container.querySelector('#lnFase3Acel'), oFase3Acel = container.querySelector('#lnOFase3Acel');
  const swAlvo = container.querySelector('#lnAlvoOn');
  const rAlvo = container.querySelector('#lnAlvo'), oAlvo = container.querySelector('#lnOAlvo');
  const oCruz = container.querySelector('#lnOCruz');
  const swMala = container.querySelector('#lnMalaOn');
  const rMalaDt = container.querySelector('#lnMalaDt'), oMalaDt = container.querySelector('#lnOMalaDt');
  const pSincro = container.querySelector('#lnPSincro');
  const oTParar = container.querySelector('#lnOTParar');
  const oDist = container.querySelector('#lnODist');

  // B
  const rB1X0 = container.querySelector('#lnB1X0'), oB1X0 = container.querySelector('#lnOB1X0');
  const rB1V0 = container.querySelector('#lnB1V0'), oB1V0 = container.querySelector('#lnOB1V0');
  const rB1A = container.querySelector('#lnB1A'), oB1A = container.querySelector('#lnOB1A');
  const rB2X0 = container.querySelector('#lnB2X0'), oB2X0 = container.querySelector('#lnOB2X0');
  const rB2V0 = container.querySelector('#lnB2V0'), oB2V0 = container.querySelector('#lnOB2V0');
  const rB2A = container.querySelector('#lnB2A'), oB2A = container.querySelector('#lnOB2A');
  const oBDeltaX = container.querySelector('#lnOBDeltaX');
  const oBTNum = container.querySelector('#lnOBTNum');
  const oBTAn = container.querySelector('#lnOBTAn');
  const oBErro = container.querySelector('#lnOBErro');
  const pBErro = container.querySelector('#lnPBErro');

  // C
  const abasC = container.querySelectorAll('#lnCAbas .ds-segment');
  const rCT = container.querySelector('#lnCT'), oCT = container.querySelector('#lnOCT');
  const oCDist = container.querySelector('#lnOCDist');
  const oCDesloc = container.querySelector('#lnOCDesloc');
  const oCNum = container.querySelector('#lnOCNum');
  const oCAn = container.querySelector('#lnOCAn');
  const oCErro = container.querySelector('#lnOCErro');
  const pCErro = container.querySelector('#lnPCErro');

  // --------------------------------------------------------
  // CAPÍTULO 08: ESTADO
  // --------------------------------------------------------
  let modo = 'a';
  const worldMin = -10, worldMax = 50, margemPx = 28;

  // sub-modo A
  let aRodando = false, aPausado = false, aTerminando = 0;
  let aEstadoSim = { x: 0, v: 0 }, aTSim = 0, aV0Lancado = 0, aFasesLancadas = [], aXParada = 0;
  let aTrilha = []; // melhoria 1: rastro de posição — {x} por frame em voo, mais recente no fim

  // sub-modo B
  let bTrilha1 = [], bTrilha2 = []; // melhoria 1: rastro de posição, um por corpo

  // Fase 1 (a0) é 0 (MRU) a menos que "Queda livre" esteja ligado — cobre
  // os enunciados do capítulo com MRU puro + fases extras, sem reintroduzir
  // o slider de aceleração livre do módulo antigo (fora do pedido).

  // sub-modo B
  let bRodando = false, bPausado = false, bTSim = 0;
  function corpoB1() { return { x0: parseFloat(rB1X0.value), v0: parseFloat(rB1V0.value), a: parseFloat(rB1A.value) }; }
  function corpoB2() { return { x0: parseFloat(rB2X0.value), v0: parseFloat(rB2V0.value), a: parseFloat(rB2A.value) }; }

  // sub-modo C
  let breakpoints = [{ t: 0, v: 6 }, { t: 2, v: 6 }, { t: 4, v: -4 }, { t: 6, v: -4 }];
  let curvaC = 'v';
  let arrastandoBp = -1;

  // --------------------------------------------------------
  // CAPÍTULO 09: TROCA DE SUB-MODO
  // --------------------------------------------------------
  function selecionarModo(novo) {
    if (novo === modo) return;
    modo = novo;
    cardA.hidden = modo !== 'a';
    cardB.hidden = modo !== 'b';
    cardC.hidden = modo !== 'c';
    kbdPausaReinicia.hidden = modo === 'c'; // sub-modo C é estático, nada pra pausar/reiniciar
    abas.forEach((b) => { const on = b.dataset.modo === modo; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
    if (modo === 'a') dica.textContent = 'Arraste a bola ou use o slider v₀';
    else if (modo === 'b') dica.textContent = 'Arraste os pontos x₀ nas pistas';
    else dica.textContent = 'Arraste os pontos de quebra do gráfico';
    legenda.textContent = modo === 'a' ? '● v  ● a' : modo === 'b' ? '— corpo 1  ┄ corpo 2' : '● v  ● a';
    atualizar();
    desenhar();
  }
  abas.forEach((b) => b.addEventListener('click', () => selecionarModo(b.dataset.modo)));
  abasC.forEach((b) => b.addEventListener('click', () => {
    curvaC = b.dataset.curva;
    abasC.forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', String(on)); });
    desenhar();
  }));

  // --------------------------------------------------------
  // CAPÍTULO 10: SUB-MODO A — CONTROLES
  // --------------------------------------------------------
  function fmtLocal(n, c) { return fmt(n, c); }
  rV0.dataset.aAtual = '0';
  rV0.addEventListener('input', () => { oV0.textContent = fmtLocal(parseFloat(rV0.value), 1) + ' m/s'; if (!aRodando) desenhar(); atualizar(); });
  swQueda.addEventListener('change', () => { atualizar(); desenhar(); });
  swSubida.addEventListener('change', () => {
    if (swSubida.checked) { swQueda.checked = true; if (parseFloat(rV0.value) <= 0) rV0.value = '15'; rV0.min = '0.5'; }
    else { rV0.min = '-30'; }
    oV0.textContent = fmtLocal(parseFloat(rV0.value), 1) + ' m/s';
    atualizar(); desenhar();
  });
  swFase2.addEventListener('change', () => {
    rFase2Dur.disabled = rFase2Acel.disabled = !swFase2.checked;
    swFase3.disabled = !swFase2.checked;
    if (!swFase2.checked) { swFase3.checked = false; rFase3Dur.disabled = rFase3Acel.disabled = true; }
    atualizar(); desenhar();
  });
  swFase3.addEventListener('change', () => { rFase3Dur.disabled = rFase3Acel.disabled = !swFase3.checked; atualizar(); desenhar(); });
  [rFase2Dur, rFase2Acel, rFase3Dur, rFase3Acel].forEach((r) => r.addEventListener('input', () => {
    oFase2Dur.textContent = fmtLocal(parseFloat(rFase2Dur.value), 1) + ' s';
    oFase2Acel.textContent = fmtLocal(parseFloat(rFase2Acel.value), 1) + ' m/s²';
    oFase3Dur.textContent = fmtLocal(parseFloat(rFase3Dur.value), 1) + ' s';
    oFase3Acel.textContent = fmtLocal(parseFloat(rFase3Acel.value), 1) + ' m/s²';
    if (!aRodando) desenhar();
    atualizar();
  }));
  swAlvo.addEventListener('change', () => { rAlvo.disabled = !swAlvo.checked; atualizar(); desenhar(); });
  rAlvo.addEventListener('input', () => { oAlvo.textContent = fmtLocal(parseFloat(rAlvo.value), 1) + ' m'; atualizar(); desenhar(); });
  swMala.addEventListener('change', () => { rMalaDt.disabled = !swMala.checked; atualizar(); desenhar(); });
  rMalaDt.addEventListener('input', () => { oMalaDt.textContent = fmtLocal(parseFloat(rMalaDt.value), 2) + ' s'; atualizar(); });

  function acelFase1() { return swQueda.checked ? -G : 0; }
  function fasesConfiguradas() {
    const fases = [{ dur: swFase2.checked ? parseFloat(rFase2Dur.value) : 0, a: acelFase1() }];
    if (swFase2.checked) {
      fases.push({ dur: swFase3.checked ? parseFloat(rFase3Dur.value) : 0, a: parseFloat(rFase2Acel.value) });
      if (swFase3.checked) fases.push({ dur: 0, a: parseFloat(rFase3Acel.value) });
    }
    return fases;
  }

  const painelA = montarPainelSimulacao(cardA, {
    titulo: 'Execução',
    colunas: [{ chave: 't', rotulo: 't', unidade: 's' }, { chave: 'x', rotulo: 'x', unidade: 'm' }, { chave: 'v', rotulo: 'v', unidade: 'm/s' }],
    seriesGrafico: [{ chave: 'x', cor: '#5aa8f5' }, { chave: 'v', cor: '#ff9f0a' }],
    nomeArquivo: 'linha-um-corpo',
    aoRodar() { if (aPausado) { aPausado = false; return; } if (!aRodando) aLancar(); },
    aoPausar(pausado) { if (aRodando) aPausado = pausado; },
    aoParar() { aReiniciar(); },
  });

  function aLancar() {
    aV0Lancado = parseFloat(rV0.value);
    aFasesLancadas = fasesConfiguradas();
    aEstadoSim = { x: 0, v: aV0Lancado };
    aTSim = 0; aTerminando = 0; aRodando = true; aPausado = false; aTrilha = [];
    painelA.definirEstado('rodando');
    painelA.registrarPonto({ t: 0, x: aEstadoSim.x, v: aEstadoSim.v }, true);
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    rV0.disabled = swQueda.disabled = swSubida.disabled = swFase2.disabled = true;
  }
  function aPararVoo(motivo) {
    aXParada = aEstadoSim.x; // guarda a última posição — bolaX() não deve "saltar" pra 0
    aRodando = false; aTerminando = 0.4;
    painelA.registrarPonto({ t: aTSim, x: aEstadoSim.x, v: aEstadoSim.v }, true);
    painelA.definirEstado('parado');
    dica.textContent = (motivo || 'Fim do voo') + ' — Arraste a bola ou use o slider v₀ para outra tentativa';
    rV0.disabled = swSubida.disabled = swFase2.disabled = false;
    swQueda.disabled = swSubida.checked;
  }
  function aAlternarPausa() { if (!aRodando) return; aPausado = !aPausado; painelA.definirEstado(aPausado ? 'pausado' : 'rodando'); }
  function aReiniciar() {
    aRodando = false; aPausado = false; aTerminando = 0; aTSim = 0; aEstadoSim = { x: 0, v: 0 }; aXParada = 0; aTrilha = [];
    painelA.definirEstado('parado');
    dica.textContent = 'Arraste a bola ou use o slider v₀ — Lançar para soltar';
    rV0.disabled = swQueda.disabled = swSubida.disabled = swFase2.disabled = false;
    atualizar(); desenhar();
  }

  // --------------------------------------------------------
  // CAPÍTULO 11: SUB-MODO B — CONTROLES
  // --------------------------------------------------------
  function bLigarRange(r, o, casas, unidade) { r.addEventListener('input', () => { o.textContent = fmtLocal(parseFloat(r.value), casas) + unidade; if (!bRodando) desenhar(); atualizar(); }); }
  bLigarRange(rB1X0, oB1X0, 1, ' m'); bLigarRange(rB1V0, oB1V0, 1, ' m/s'); bLigarRange(rB1A, oB1A, 1, ' m/s²');
  bLigarRange(rB2X0, oB2X0, 1, ' m'); bLigarRange(rB2V0, oB2V0, 1, ' m/s'); bLigarRange(rB2A, oB2A, 1, ' m/s²');

  const painelB = montarPainelSimulacao(cardB, {
    titulo: 'Execução',
    colunas: [{ chave: 't', rotulo: 't', unidade: 's' }, { chave: 'x1', rotulo: 'x₁', unidade: 'm' }, { chave: 'x2', rotulo: 'x₂', unidade: 'm' }],
    seriesGrafico: [{ chave: 'x1', cor: '#5aa8f5' }, { chave: 'x2', cor: '#6fe0c4' }],
    nomeArquivo: 'linha-dois-corpos',
    aoRodar() { if (bPausado) { bPausado = false; return; } if (!bRodando) bLancarCorpos(); },
    aoPausar(pausado) { if (bRodando) bPausado = pausado; },
    aoParar() { bReiniciar(); },
  });

  function bLancarCorpos() {
    bCorpo1Lancado = corpoB1(); bCorpo2Lancado = corpoB2();
    bTSim = 0; bRodando = true; bPausado = false; bTrilha1 = []; bTrilha2 = [];
    painelB.definirEstado('rodando');
    painelB.registrarPonto({ t: 0, x1: bCorpo1Lancado.x0, x2: bCorpo2Lancado.x0 }, true);
    dica.textContent = 'Correndo — Espaço pausa, R reinicia';
    [rB1X0, rB1V0, rB1A, rB2X0, rB2V0, rB2A].forEach((r) => { r.disabled = true; });
  }
  function bPararCorpos() {
    bRodando = false;
    painelB.definirEstado('parado');
    dica.textContent = 'Arraste x₀ nas pistas — Lançar para rodar';
    [rB1X0, rB1V0, rB1A, rB2X0, rB2V0, rB2A].forEach((r) => { r.disabled = false; });
  }
  function bAlternarPausa() { if (!bRodando) return; bPausado = !bPausado; painelB.definirEstado(bPausado ? 'pausado' : 'rodando'); }
  function bReiniciar() { bRodando = false; bPausado = false; bTSim = 0; bTrilha1 = []; bTrilha2 = []; bPararCorpos(); atualizar(); desenhar(); }

  // --------------------------------------------------------
  // CAPÍTULO 12: SUB-MODO C — CONTROLES + ARRASTO DOS PONTOS
  // --------------------------------------------------------
  rCT.addEventListener('input', () => { oCT.textContent = fmtLocal(parseFloat(rCT.value), 2) + ' s'; atualizar(); desenhar(); });

  // Mapeamento mundo↔pixel do gráfico C (eixo t horizontal, v/a vertical).
  function geometriaC() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const tMax = breakpoints[breakpoints.length - 1].t;
    const vals = curvaC === 'v' ? breakpoints.map((b) => b.v) : breakpoints.map((b, i) => (i < breakpoints.length - 1 ? aDoTrecho(breakpoints, (b.t + breakpoints[i + 1].t) / 2) : 0));
    const vMax = Math.max(1, ...vals.map(Math.abs));
    const px = (t) => margemPx + (t / tMax) * (w - 2 * margemPx);
    const py = (v) => h / 2 - (v / (vMax * 1.3)) * (h / 2 - 20);
    return { w, h, tMax, vMax, px, py };
  }
  function posPointer(e) { const r = tela.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

  tela.addEventListener('pointerdown', (e) => {
    if (modo !== 'c' || curvaC !== 'v') return;
    const { px, py } = geometriaC();
    const p = posPointer(e);
    for (let i = 0; i < breakpoints.length; i++) {
      const bx = px(breakpoints[i].t), by = py(breakpoints[i].v);
      if (Math.hypot(p.x - bx, p.y - by) <= 16) { arrastandoBp = i; tela.setPointerCapture(e.pointerId); break; }
    }
  });
  tela.addEventListener('pointermove', (e) => {
    if (modo === 'c' && arrastandoBp >= 0) {
      const { py, vMax } = geometriaC();
      const p = posPointer(e);
      // inverte py(v) pra achar v a partir do y arrastado (shortcut: só v
      // é arrastável, t fica fixo nas posições padrão — upgrade: liberar
      // t também exigiria manter a ordenação crescente na UI).
      const h = tela.clientHeight;
      const v = ((h / 2 - p.y) / (h / 2 - 20)) * (vMax * 1.3);
      breakpoints[arrastandoBp].v = Math.max(-20, Math.min(20, v));
      atualizar(); desenhar();
      return;
    }
    if (modo === 'a' && aArrastandoBola) { aArrastarMove(e); return; }
    if (modo === 'a' && aArrastandoAlvo) { aArrastarAlvoMove(e); return; }
    if (modo === 'b' && bArrastando >= 0) { bArrastarMove(e); return; }
  });
  function soltarArrastoGeral() { arrastandoBp = -1; aArrastandoBola = false; aArrastandoAlvo = false; bArrastando = -1; desenhar(); }
  tela.addEventListener('pointerup', soltarArrastoGeral);
  tela.addEventListener('pointercancel', soltarArrastoGeral);

  // --------------------------------------------------------
  // CAPÍTULO 13: SUB-MODO A — ARRASTO DA BOLA E DA MARCA DE ALVO
  // --------------------------------------------------------
  const pxPerMetro = () => (tela.clientWidth - 2 * margemPx) / (worldMax - worldMin);
  const metroParaPx = (x) => margemPx + (x - worldMin) * pxPerMetro();
  const pxParaMetro = (px) => worldMin + (px - margemPx) / pxPerMetro();
  let aArrastandoBola = false, aInicioPx = 0;
  let aArrastandoAlvo = false;
  const metrosPorPxArrasto = 0.22;

  function raioBola() { return 10; }
  function bolaX() { return aRodando ? aEstadoSim.x : aXParada; }
  function dentroDaBola(px, py) {
    const bx = metroParaPx(bolaX()), by = tela.clientHeight / 2;
    return Math.hypot(px - bx, py - by) <= raioBola() + 14;
  }
  function dentroDoAlvo(px, py) {
    if (!swAlvo.checked) return false;
    const ax = metroParaPx(parseFloat(rAlvo.value)), ay = tela.clientHeight / 2 - 44;
    return Math.hypot(px - ax, py - ay) <= 14;
  }
  tela.addEventListener('pointerdown', (e) => {
    if (modo !== 'a' || aRodando) return;
    const p = posPointer(e);
    if (dentroDoAlvo(p.x, p.y)) { aArrastandoAlvo = true; tela.setPointerCapture(e.pointerId); return; }
    if (dentroDaBola(p.x, p.y)) { aArrastandoBola = true; aInicioPx = p.x; tela.setPointerCapture(e.pointerId); dica.textContent = 'Solte para ajustar v₀'; }
  });
  function aArrastarMove(e) {
    const p = posPointer(e);
    const offsetPx = Math.max(-140, Math.min(140, p.x - aInicioPx));
    const vMin = parseFloat(rV0.min);
    const v0 = Math.max(vMin, Math.min(30, -offsetPx * metrosPorPxArrasto));
    rV0.value = String(v0);
    rV0.dispatchEvent(new Event('input'));
  }
  function aArrastarAlvoMove(e) {
    const p = posPointer(e);
    const x = Math.max(worldMin, Math.min(worldMax, pxParaMetro(p.x)));
    rAlvo.value = String(Math.round(x * 2) / 2);
    rAlvo.dispatchEvent(new Event('input'));
  }

  // --------------------------------------------------------
  // CAPÍTULO 14: SUB-MODO B — ARRASTO DE x0 NAS PISTAS
  // --------------------------------------------------------
  let bArrastando = -1;
  function bTrilhaY(i) { const h = tela.clientHeight; return i === 0 ? h / 2 - 22 : h / 2 + 22; }
  tela.addEventListener('pointerdown', (e) => {
    if (modo !== 'b' || bRodando) return;
    const p = posPointer(e);
    [corpoB1(), corpoB2()].forEach((c, i) => {
      const bx = metroParaPx(c.x0), by = bTrilhaY(i);
      if (bArrastando < 0 && Math.hypot(p.x - bx, p.y - by) <= 18) { bArrastando = i; tela.setPointerCapture(e.pointerId); }
    });
  });
  function bArrastarMove(e) {
    const p = posPointer(e);
    const x = Math.max(worldMin, Math.min(worldMax, pxParaMetro(p.x)));
    const alvo = bArrastando === 0 ? rB1X0 : rB2X0;
    alvo.value = String(Math.round(x * 2) / 2);
    alvo.dispatchEvent(new Event('input'));
  }

  // --------------------------------------------------------
  // CAPÍTULO 15: TECLADO
  // --------------------------------------------------------
  function emControle() {
    const alvoFoco = document.activeElement;
    return alvoFoco && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvoFoco.tagName);
  }
  function onKeydown(e) {
    if (e.key === 'Escape') { soltarArrastoGeral(); e.preventDefault(); return; }
    if (['1', '2', '3'].includes(e.key) && !emControle()) {
      selecionarModo(e.key === '1' ? 'a' : e.key === '2' ? 'b' : 'c'); e.preventDefault(); return;
    }
    if (e.key === ' ' && !emControle()) {
      if (modo === 'a') aAlternarPausa(); else if (modo === 'b') bAlternarPausa();
      e.preventDefault(); return;
    }
    if (e.key.toLowerCase() === 'r' && !emControle()) {
      if (modo === 'a') aReiniciar(); else if (modo === 'b') bReiniciar();
      e.preventDefault(); return;
    }
    if (e.key === 'Enter' && !emControle()) {
      if (modo === 'a' && !aRodando) aLancar(); else if (modo === 'b' && !bRodando) bLancarCorpos();
      e.preventDefault(); return;
    }
  }
  window.addEventListener('keydown', onKeydown);

  // --------------------------------------------------------
  // CAPÍTULO 16: LEITURAS + INVARIANTES
  // --------------------------------------------------------
  function atualizar() {
    if (modo === 'a') {
      const fases = aRodando ? aFasesLancadas : fasesConfiguradas();
      const v0Ref = aRodando ? aV0Lancado : parseFloat(rV0.value);
      const vAtual = aRodando ? aEstadoSim.v : v0Ref;
      const aAtual = aRodando ? estadoEmFases(0, v0Ref, fases, aTSim).a : fases[0].a;
      oTParar.textContent = fmtLocal(tempoAteParar(vAtual, aAtual), 1) + (tempoAteParar(vAtual, aAtual) === Infinity ? '' : ' s');
      oDist.textContent = fmtLocal(aRodando ? distanciaFases(0, aV0Lancado, aFasesLancadas, aTSim) : 0, 1) + ' m';
      if (swAlvo.checked) {
        const cruz = cruzamentosAlvo(0, v0Ref, fases, parseFloat(rAlvo.value), 8, 400);
        oCruz.textContent = cruz.length ? cruz.map((t) => fmtLocal(t, 2)).join(' s, ') + ' s' : 'não alcança';
      } else oCruz.textContent = '—';
      if (swMala.checked) {
        const T = tempoVoo(0, v0Ref, fases, 10);
        const dt = parseFloat(rMalaDt.value);
        const sincronizado = isFinite(T) && Math.abs(dt - T / 2) < 0.05;
        pSincro.className = 'ds-pill ' + (sincronizado ? 'is-ok' : 'is-wait');
        pSincro.textContent = sincronizado ? 'Sincronizado (T/2=' + fmtLocal(T / 2, 2) + 's)' : 'T/2=' + fmtLocal(T / 2, 2) + 's';
      } else { pSincro.className = 'ds-pill is-wait'; pSincro.textContent = '—'; }
    } else if (modo === 'b') {
      const c1 = bRodando ? bCorpo1Lancado : corpoB1(), c2 = bRodando ? bCorpo2Lancado : corpoB2();
      const dx = deltaX(c1, c2, bRodando ? bTSim : 0);
      oBDeltaX.textContent = fmtLocal(dx, 2) + ' m';
      const tNum = instanteEncontroBissecao(c1, c2, 20);
      const tAn = instanteEncontroFechado(c1, c2);
      oBTNum.textContent = tNum === null ? 'não se encontram' : fmtLocal(tNum, 3) + ' s';
      oBTAn.textContent = tAn === null ? 'não se encontram' : fmtLocal(tAn, 3) + ' s';
      if (tNum !== null && tAn !== null) {
        const erro = Math.abs(tNum - tAn);
        oBErro.textContent = fmtLocal(erro, 4) + ' s';
        const ok = erro < 1e-3;
        pBErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
        pBErro.textContent = ok ? 'Confere' : 'Divergindo';
      } else {
        oBErro.textContent = '—'; pBErro.className = 'ds-pill is-ok'; pBErro.textContent = 'Confere';
      }
    } else {
      const t = parseFloat(rCT.value);
      const dd = distanciaEDeslocamento(breakpoints, t);
      oCDist.textContent = fmtLocal(dd.distancia, 2) + ' m';
      oCDesloc.textContent = fmtLocal(dd.deslocamento, 2) + ' m';
      const analitico = deslocamentoExato(breakpoints, t);
      const numerico = integralTrapezoidalUniforme(breakpoints, 0, t, 300);
      oCNum.textContent = fmtLocal(numerico, 3) + ' m';
      oCAn.textContent = fmtLocal(analitico, 3) + ' m';
      const erro = Math.abs(numerico - analitico);
      oCErro.textContent = fmtLocal(erro, 4) + ' m';
      const ok = erro < Math.max(0.01, 0.01 * Math.abs(analitico));
      pCErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pCErro.textContent = ok ? 'Confere' : 'Divergindo';
    }
  }

  let bCorpo1Lancado = corpoB1(), bCorpo2Lancado = corpoB2();

  // --------------------------------------------------------
  // CAPÍTULO 17: DESENHO
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    // Canvas é position:absolute;inset:0 (ver template): seu tamanho CSS
    // vem do próprio posicionamento, não de w/h aqui — só o buffer interno
    // usa esses valores. Setar style.width/height explícito, combinado com
    // o canvas sendo o único filho em fluxo do palco, criava um ciclo de
    // realimentação (auto-size do flex ecoando o próprio canvas) que
    // inflava o palco a milhares de px ao trocar de sub-modo em Linha.
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // melhoria 3: régua numerada — tiques a cada 5 m com números, ao longo da pista.
  function desenharRegua(y) {
    ctx.save();
    ctx.strokeStyle = 'rgba(169,211,255,0.35)'; ctx.lineWidth = 1;
    ctx.font = '500 9px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(169,211,255,0.55)';
    const passo = 5;
    for (let m = Math.ceil(worldMin / passo) * passo; m <= worldMax; m += passo) {
      const px = metroParaPx(m);
      ctx.beginPath(); ctx.moveTo(px, y - 5); ctx.lineTo(px, y + 5); ctx.stroke();
      ctx.fillText(String(m), px, y + 7);
    }
    ctx.restore();
  }

  // melhoria 1: rastro de posição — pontos com alpha decrescente por idade.
  function desenharRastro(trilha, y, cor) {
    if (!trilha.length) return;
    ctx.save();
    const n = trilha.length;
    for (let i = 0; i < n; i++) {
      const px = metroParaPx(trilha[i]);
      ctx.globalAlpha = 0.5 * ((i + 1) / n);
      ctx.fillStyle = cor;
      ctx.beginPath(); ctx.arc(px, y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // melhoria 2: sombra de contato + squash/stretch proporcional a |v| — comunica
  // velocidade e dá apoio visual no "chão" da pista, sem custo de motion blur real.
  function desenharSombraEsquat(bx, y, raio, vAbs) {
    const alongamento = Math.min(1.8, 1 + vAbs * 0.03);
    const rx = raio * alongamento, ry = raio / Math.sqrt(alongamento);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000814';
    ctx.beginPath(); ctx.ellipse(bx, y + raio * 0.9, rx * 0.9, raio * 0.35, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return { rx, ry };
  }

  function desenharA() {
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    ctx.globalAlpha = aPausado ? 0.85 : 1;
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, meio); ctx.lineTo(w - margemPx, meio); ctx.stroke();
    ctx.fillStyle = 'rgba(169,211,255,0.5)'; ctx.fillRect(metroParaPx(0) - 0.5, meio - 10, 1, 20);
    desenharRegua(meio + 30); // melhoria 3

    // melhoria 4: marcadores de transição de fase — linha vertical fina +
    // rótulo "fase N" na posição em que a trajetória muda de trecho.
    if (aRodando && aFasesLancadas.length > 1) {
      let tAcum = 0;
      for (let i = 0; i < aFasesLancadas.length - 1; i++) {
        tAcum += aFasesLancadas[i].dur;
        const est = estadoEmFases(0, aV0Lancado, aFasesLancadas, tAcum);
        const mx = metroParaPx(est.x);
        if (mx >= margemPx && mx <= w - margemPx) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(mx, meio - 60); ctx.lineTo(mx, meio + 60); ctx.stroke();
          ctx.restore();
          rotuloVetor(ctx, mx, meio - 64, 'fase ' + (i + 2), 'rgba(255,255,255,0.75)');
        }
      }
    }

    desenharRastro(aTrilha, meio, 'rgba(169,211,255,0.9)'); // melhoria 1

    let bx = Math.max(margemPx, Math.min(w - margemPx, metroParaPx(bolaX())));
    const vAtual = aRodando ? aEstadoSim.v : parseFloat(rV0.value);
    const aAtual = aRodando ? estadoEmFases(0, aV0Lancado, aFasesLancadas, aTSim).a : fasesConfiguradas()[0].a;
    const solido = aRodando;

    if (Math.abs(vAtual) > 0.01) {
      const dir = vAtual > 0 ? 1 : -1, comp = comprimentoVetor(vAtual, 10);
      seta(ctx, bx, meio - 20, bx + dir * comp, meio - 20, '#5aa8f5', 1.8, !solido);
      rotuloVetor(ctx, bx + dir * (comp + 6), meio - 20, 'v = ' + fmt(vAtual, 1) + ' m/s', '#5aa8f5');
    } else rotuloVetor(ctx, bx + 6, meio - 20, 'v = 0', '#5aa8f5');

    if (Math.abs(aAtual) > 0.01) {
      const dir = aAtual > 0 ? 1 : -1, comp = comprimentoVetor(aAtual, G);
      seta(ctx, bx, meio + 20, bx + dir * comp, meio + 20, '#ff9f0a', 1.4, !solido);
      rotuloVetor(ctx, bx + dir * (comp + 6), meio + 20, 'a = ' + fmt(aAtual, 1) + ' m/s²', '#ff9f0a');
    } else rotuloVetor(ctx, bx + 6, meio + 20, 'a = 0', '#ff9f0a');

    const { rx, ry } = desenharSombraEsquat(bx, meio, raioBola(), Math.abs(vAtual)); // melhoria 2
    const grad = ctx.createRadialGradient(bx - 3, meio - 3, 1, bx, meio, raioBola());
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.ellipse(bx, meio, rx, ry, 0, 0, Math.PI * 2); ctx.fill();

    // clone defasado (malabarismo) — mesma trajetória, atraso Δt. Contorno
    // tracejado (não preenchido) pra nunca ser lido como "segunda bola real".
    if (swMala.checked) {
      const dt = parseFloat(rMalaDt.value);
      const tClone = (aRodando ? aTSim : 0) - dt;
      if (tClone >= 0) {
        const estClone = estadoEmFases(0, aV0Lancado || parseFloat(rV0.value), aFasesLancadas.length ? aFasesLancadas : fasesConfiguradas(), tClone);
        const cx = Math.max(margemPx, Math.min(w - margemPx, metroParaPx(estClone.x)));
        ctx.save();
        ctx.globalAlpha = 0.75;
        ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(cx, meio, raioBola() * 0.8, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = aPausado ? 0.85 : 1;
      }
    }

    // marca de alvo arrastável
    if (swAlvo.checked) {
      const ax = metroParaPx(parseFloat(rAlvo.value)), ay = meio - 44;
      ctx.fillStyle = '#ff453a';
      ctx.beginPath(); ctx.moveTo(ax, ay - 10); ctx.lineTo(ax - 7, ay + 4); ctx.lineTo(ax + 7, ay + 4); ctx.closePath(); ctx.fill();
      rotuloVetor(ctx, ax + 10, ay - 2, 'alvo', '#ff453a');
    }

    ctx.globalAlpha = 1;
    const ly = h - 14;
    ctx.fillStyle = 'rgba(10,17,28,0.55)'; ctx.fillRect(8, ly - 10, 108, 20);
    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5aa8f5'; ctx.fillText('● v', 14, ly);
    ctx.fillStyle = '#ff9f0a'; ctx.fillText('● a', 64, ly);
    ctx.globalAlpha = aPausado ? 0.85 : 1;
  }

  function desenharB() {
    const w = tela.clientWidth, h = tela.clientHeight;
    const c1 = bRodando ? bCorpo1Lancado : corpoB1(), c2 = bRodando ? bCorpo2Lancado : corpoB2();
    [0, 1].forEach((i) => {
      const y = bTrilhaY(i);
      // pista do corpo "parado" (v=a=0) usa metade da opacidade.
      const corpo = i === 0 ? c1 : c2;
      const parado = corpo.v0 === 0 && corpo.a === 0;
      ctx.globalAlpha = parado ? 0.5 : 1;
      ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
      ctx.setLineDash(i === 1 ? [6, 4] : []);
      ctx.beginPath(); ctx.moveTo(margemPx, y); ctx.lineTo(w - margemPx, y); ctx.stroke();
      ctx.setLineDash([]);
    });
    ctx.globalAlpha = 1;
    desenharRegua(bTrilhaY(1) + 16); // melhoria 3 — uma régua serve às duas pistas paralelas
    desenharRastro(bTrilha1, bTrilhaY(0), 'rgba(90,168,245,0.9)'); // melhoria 1
    desenharRastro(bTrilha2, bTrilhaY(1), 'rgba(111,224,196,0.9)');
    [c1, c2].forEach((c, i) => {
      const t = bRodando ? bTSim : 0;
      const est = estadoCorpo(c, t);
      const bx = Math.max(margemPx, Math.min(w - margemPx, metroParaPx(est.x)));
      const by = bTrilhaY(i);
      desenharSombraEsquat(bx, by, 9, Math.abs(est.v)); // melhoria 2
      ctx.fillStyle = i === 0 ? '#5aa8f5' : '#6fe0c4';
      ctx.beginPath(); ctx.arc(bx, by, 9, 0, Math.PI * 2); ctx.fill();
      rotuloVetor(ctx, bx, by - 16, 'corpo ' + (i + 1), i === 0 ? '#5aa8f5' : '#6fe0c4');
    });
    // flash sutil no instante de encontro simulado.
    const tEnc = instanteEncontroBissecao(c1, c2, 20);
    if (bRodando && tEnc !== null && Math.abs(bTSim - tEnc) < 0.12) {
      const bx = metroParaPx(estadoCorpo(c1, tEnc).x);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(bx, h / 2, 20, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function desenharC() {
    const { w, h, px, py, vMax } = geometriaC();
    ctx.strokeStyle = 'rgba(169,211,255,0.2)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(margemPx, h / 2); ctx.lineTo(w - margemPx, h / 2); ctx.stroke();

    if (curvaC === 'v') {
      // preenchimento de área sob a curva (duas tonalidades: +/-)
      for (let i = 0; i < breakpoints.length - 1; i++) {
        const a = breakpoints[i], b = breakpoints[i + 1];
        ctx.beginPath();
        ctx.moveTo(px(a.t), h / 2); ctx.lineTo(px(a.t), py(a.v)); ctx.lineTo(px(b.t), py(b.v)); ctx.lineTo(px(b.t), h / 2);
        ctx.closePath();
        ctx.fillStyle = (a.v + b.v) >= 0 ? 'rgba(90,168,245,0.18)' : 'rgba(255,69,58,0.18)';
        ctx.fill();
      }
      ctx.strokeStyle = '#5aa8f5'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      breakpoints.forEach((b, i) => { const x = px(b.t), y = py(b.v); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.stroke();
      breakpoints.forEach((b) => {
        ctx.fillStyle = '#eaf4ff'; ctx.strokeStyle = '#5aa8f5'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px(b.t), py(b.v), 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
      rotuloVetor(ctx, w - margemPx - 20, 16, 'v(t)', '#5aa8f5');
    } else {
      ctx.strokeStyle = '#ff9f0a'; ctx.lineWidth = 1.4;
      for (let i = 0; i < breakpoints.length - 1; i++) {
        const a = breakpoints[i].t, b = breakpoints[i + 1].t;
        const av = aDoTrecho(breakpoints, (a + b) / 2);
        ctx.beginPath(); ctx.moveTo(px(a), py(av)); ctx.lineTo(px(b), py(av)); ctx.stroke();
      }
      rotuloVetor(ctx, w - margemPx - 20, 16, 'a(t)', '#ff9f0a');
    }
    // marcador do t de leitura
    const t = parseFloat(rCT.value);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px(Math.min(t, breakpoints[breakpoints.length - 1].t)), 10); ctx.lineTo(px(Math.min(t, breakpoints[breakpoints.length - 1].t)), h - 10); ctx.stroke();
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight;
    ctx.clearRect(0, 0, w, h);
    if (modo === 'a') desenharA(); else if (modo === 'b') desenharB(); else desenharC();
  }

  // --------------------------------------------------------
  // CAPÍTULO 18: LOOP (RAF, pausa quando a aba some)
  // --------------------------------------------------------
  let ultimo = 0, raf = 0;
  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = Math.min((agora - ultimo) / 1000, 0.05);
    ultimo = agora;

    if (modo === 'a' && aRodando && !aPausado) {
      const PASSO_MAX = 0.01;
      let restante = dt;
      while (restante > 1e-9) {
        const h2 = Math.min(PASSO_MAX, restante);
        const aLocal = estadoEmFases(0, aV0Lancado, aFasesLancadas, aTSim).a;
        aEstadoSim = step(aEstadoSim, aLocal, h2);
        restante -= h2;
      }
      aTSim += dt;
      aTrilha.push(aEstadoSim.x); if (aTrilha.length > 120) aTrilha.shift(); // melhoria 1: rastro, últimos ~120 frames
      painelA.registrarPonto({ t: aTSim, x: aEstadoSim.x, v: aEstadoSim.v });
      // Sem "parar real" (v e a mesmo sinal, nunca cruza v=0): a bola sai da
      // tela ou atinge o limite de tempo — mensagem explícita em cada caso,
      // nunca um reset silencioso (bug: corpo acelerando indefinidamente).
      if (aEstadoSim.x < worldMin || aEstadoSim.x > worldMax) aPararVoo('Saiu da área visível');
      else if (aTSim > 20) aPararVoo('Tempo limite (20 s) — esta configuração nunca pára');
    } else if (aTerminando > 0) {
      aTerminando = Math.max(0, aTerminando - dt);
    }

    if (modo === 'b' && bRodando && !bPausado) {
      bTSim += dt;
      const c1 = bCorpo1Lancado, c2 = bCorpo2Lancado;
      const x1 = estadoCorpo(c1, bTSim).x, x2 = estadoCorpo(c2, bTSim).x;
      bTrilha1.push(x1); bTrilha2.push(x2); // melhoria 1: rastro, um por corpo
      if (bTrilha1.length > 120) { bTrilha1.shift(); bTrilha2.shift(); }
      painelB.registrarPonto({ t: bTSim, x1, x2 });
      if (bTSim > 20 || Math.max(Math.abs(x1), Math.abs(x2)) > 1000) bPararCorpos();
    }

    atualizar();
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
  // CAPÍTULO 19: INÍCIO E DESMONTAGEM
  // --------------------------------------------------------
  ajustarLayout();
  aReiniciar();
  bReiniciar();
  atualizar();
  desenhar();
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
