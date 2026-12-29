/* ============================================================ */
/* queda-arrasto.test.mjs — Autotestes do módulo Queda com Arrasto */
/* Rodar: node tests/queda-arrasto.test.mjs                      */
/* ============================================================ */

import {
  vLinear, xLinear, tSubidaLinear, vTerminalLinear, tDescidaLinear,
  vTerminalQuad, tSubidaQuad, alturaMaximaQuad, tDescidaQuad, vQuad,
  derivadaAnalitica, derivadaNumerica,
} from '../js/modulos/queda-arrasto.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

const G = 9.8;

// ================================================================
// CAPÍTULO 01: (a) t_subida bate com o enunciado 5.5 — v0=20,b/m=0,5
// ================================================================
{
  const v0 = 20, k = 0.5;
  const tSub = tSubidaLinear(v0, k);
  verifica('t_subida linear (v0=20,b/m=0,5) = 1,407s',
    Math.abs(tSub - 1.407) < 0.001, `t_subida=${tSub.toFixed(4)}s`);
}

// ================================================================
// CAPÍTULO 02: (b) b/m→0 degenera no caso clássico sem arrasto
// ================================================================
{
  const v0 = 20, k = 1e-12;
  const tSub = tSubidaLinear(v0, k);
  const tSubClassico = v0 / G;
  verifica('b/m→0 degenera em t_subida = v0/g (caso clássico)',
    Math.abs(tSub - tSubClassico) < 1e-3, `tSub=${tSub.toFixed(4)}s classico=${tSubClassico.toFixed(4)}s`);

  const t = 0.8;
  const vNum = vLinear(t, v0, k);
  const vClassico = v0 - G * t;
  verifica('b/m→0 degenera em v(t) = v0-gt (caso clássico)',
    Math.abs(vNum - vClassico) < 1e-3, `v=${vNum.toFixed(4)} classico=${vClassico.toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 03: (c) Δt (descida-subida) > 0 sempre — resposta do 5.5:
// com arrasto, descer demora mais que subir
// ================================================================
{
  const casos = [
    { v0: 20, k: 0.5, linear: true },
    { v0: 10, k: 1.2, linear: true },
    { v0: 25, k: 0.1, linear: false },
    { v0: 15, k: 0.4, linear: false },
  ];
  casos.forEach(({ v0, k, linear }) => {
    const tSub = linear ? tSubidaLinear(v0, k) : tSubidaQuad(v0, k);
    const tDesc = linear ? tDescidaLinear(v0, k) : tDescidaQuad(v0, k);
    const deltaT = tDesc - tSub;
    verifica(`Δt>0 sempre (${linear ? 'linear' : 'quadrático'} v0=${v0},k=${k})`,
      deltaT > 0, `tSub=${tSub.toFixed(4)} tDesc=${tDesc.toFixed(4)} Δt=${deltaT.toFixed(4)}`);
  });
}

// ================================================================
// CAPÍTULO 04: (d) quadrático converge à velocidade terminal
// ================================================================
{
  const v0 = 0, k = 0.2; // soltando do repouso, cai até v_t
  const vt = vTerminalQuad(k);
  const vLongo = vQuad(60, v0, k); // tempo grande, deve aproximar -v_t
  verifica('quadrático converge a v_terminal (t grande)',
    Math.abs(vLongo - (-vt)) < 1e-3, `v(60s)=${vLongo.toFixed(5)} v_t=${(-vt).toFixed(5)}`);

  // também subindo primeiro, depois caindo por muito tempo
  const vLongo2 = vQuad(60, 25, k);
  verifica('quadrático converge a v_terminal mesmo partindo subindo',
    Math.abs(vLongo2 - (-vt)) < 1e-3, `v(60s)=${vLongo2.toFixed(5)} v_t=${(-vt).toFixed(5)}`);
}

// ================================================================
// CAPÍTULO 05: (e) nunca NaN, em toda a faixa de controles
// ================================================================
{
  let nan = false, detalhe = '';
  const v0s = [-30, -10, 0, 0.5, 10, 20, 30];
  const ksLin = [0.1, 0.5, 1, 2];
  const ksQuad = [0.01, 0.1, 0.3, 0.5];
  const ts = [0, 0.01, 0.5, 1, 5, 20, 100];
  for (const v0 of v0s) {
    for (const k of ksLin) {
      for (const t of ts) {
        if (!Number.isFinite(vLinear(t, v0, k)) || !Number.isFinite(xLinear(t, v0, k))) { nan = true; detalhe = `linear v0=${v0} k=${k} t=${t}`; }
      }
      if (!Number.isFinite(tSubidaLinear(v0, k)) || !Number.isFinite(tDescidaLinear(v0, k))) { nan = true; detalhe = `linear medidas v0=${v0} k=${k}`; }
    }
    for (const k of ksQuad) {
      for (const t of ts) {
        if (!Number.isFinite(vQuad(t, v0, k))) { nan = true; detalhe = `quad v0=${v0} k=${k} t=${t}`; }
      }
      if (!Number.isFinite(tSubidaQuad(v0, k)) || !Number.isFinite(alturaMaximaQuad(v0, k)) || !Number.isFinite(tDescidaQuad(v0, k))) {
        nan = true; detalhe = `quad medidas v0=${v0} k=${k}`;
      }
    }
  }
  verifica('nunca NaN/Infinity em toda a faixa de v0,k,t', !nan, nan ? detalhe : 'ok');
}

// ================================================================
// CAPÍTULO 06: invariante — dv/dt analítico × derivada numérica central
// ================================================================
{
  const h = 1e-4;
  const casosLin = [{ v0: 20, k: 0.5, t: 0.3 }, { v0: -10, k: 1.5, t: 1.2 }];
  casosLin.forEach(({ v0, k, t }) => {
    const v = vLinear(t, v0, k);
    const dAn = derivadaAnalitica(v, k, false);
    const dNum = derivadaNumerica((tt) => vLinear(tt, v0, k), t, h);
    const erro = Math.abs(dAn - dNum);
    verifica(`invariante linear (v0=${v0},k=${k},t=${t}): erro<1e-6`,
      erro < 1e-6, `analitico=${dAn.toFixed(8)} numerico=${dNum.toFixed(8)} erro=${erro.toExponential(2)}`);
  });

  const casosQuad = [{ v0: 25, k: 0.1, t: 0.5 }, { v0: 25, k: 0.1, t: 3 }, { v0: -5, k: 0.2, t: 0.8 }];
  casosQuad.forEach(({ v0, k, t }) => {
    const v = vQuad(t, v0, k);
    const dAn = derivadaAnalitica(v, k, true);
    const dNum = derivadaNumerica((tt) => vQuad(tt, v0, k), t, h);
    const erro = Math.abs(dAn - dNum);
    verifica(`invariante quadrático (v0=${v0},k=${k},t=${t}): erro<1e-6`,
      erro < 1e-6, `analitico=${dAn.toFixed(8)} numerico=${dNum.toFixed(8)} erro=${erro.toExponential(2)}`);
  });
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
