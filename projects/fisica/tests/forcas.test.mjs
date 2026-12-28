/* ============================================================ */
/* forcas.test.mjs — Autotestes do módulo Forças                */
/* (FISICA-ESPEC.md §3). Rodar:                                 */
/* node tests/forcas.test.mjs                                   */
/* ============================================================ */

import { fisica } from '../js/modulos/forcas.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: DCL — 3 forças a 120°, módulos iguais → ΣF=(0,0)
// exato (1e-12).
// ================================================================
{
  const forcas = [0, 120, 240].map((angulo) => ({ modulo: 10, angulo, ativa: true }));
  const s = fisica.somaForcas(forcas);
  verifica(
    '3 forças a 120°, módulos iguais → ΣF=(0,0)',
    Math.abs(s.fx) < 1e-12 && Math.abs(s.fy) < 1e-12,
    `ΣF = (${s.fx.toExponential(2)}, ${s.fy.toExponential(2)})`,
  );
}

// ================================================================
// CAPÍTULO 02: DCL — duas forças colineares opostas, módulos iguais
// → ΣF=0.
// ================================================================
{
  const forcas = [
    { modulo: 25, angulo: 40, ativa: true },
    { modulo: 25, angulo: 220, ativa: true },
  ];
  const s = fisica.somaForcas(forcas);
  verifica(
    'duas colineares opostas, módulos iguais → ΣF=0',
    Math.abs(s.fx) < 1e-9 && Math.abs(s.fy) < 1e-9,
    `ΣF = (${s.fx.toExponential(2)}, ${s.fy.toExponential(2)})`,
  );
}

// ================================================================
// CAPÍTULO 03: plano inclinado 30°, m=2kg → N=mgcos30°,
// tangencial=mgsen30°, erro<1e-9.
// ================================================================
{
  const m = 2, theta = 30;
  const dec = fisica.planoDecompor(m, theta);
  const nEsperado = m * fisica.G * Math.cos((theta * Math.PI) / 180);
  const tEsperado = m * fisica.G * Math.sin((theta * Math.PI) / 180);
  verifica(
    'plano 30°, m=2kg → N=mgcos30°',
    Math.abs(dec.normal - nEsperado) < 1e-9,
    `N = ${dec.normal.toFixed(6)} N (esperado ${nEsperado.toFixed(6)})`,
  );
  verifica(
    'plano 30°, m=2kg → tangencial=mgsen30°',
    Math.abs(dec.tangencial - tEsperado) < 1e-9,
    `tangencial = ${dec.tangencial.toFixed(6)} N (esperado ${tEsperado.toFixed(6)})`,
  );
}

// ================================================================
// CAPÍTULO 04: Atwood — cruzamento entre as duas fórmulas fechadas
// (T e a) prova ΣF=ma sem integrar F=ma ingenuamente.
// ================================================================
{
  const m1 = 3, m2 = 5;
  const a = fisica.atwoodA(m1, m2);
  const T = fisica.atwoodT(m1, m2);
  const aSinal = fisica.atwoodASinal(m1, m2);
  verifica('Atwood a = g|m1-m2|/(m1+m2) > 0', a > 0, `a = ${a.toFixed(4)} m/s²`);
  const esquerda = m1 * fisica.G - T; // ΣF em m1 (tomando "m1 desce" como positivo)
  const direita = m1 * aSinal;
  verifica(
    'Atwood: m1·g - T = m1·a (duas fórmulas independentes)',
    Math.abs(esquerda - direita) < 1e-9,
    `m1·g-T = ${esquerda.toFixed(6)} N, m1·a = ${direita.toFixed(6)} N`,
  );
}

// ================================================================
// CAPÍTULO 05: casos-limite nunca geram NaN (m1+m2=0 travado em 0).
// ================================================================
{
  const a = fisica.atwoodA(0, 0);
  const T = fisica.atwoodT(0, 0);
  verifica('Atwood m1=m2=0: a=0 sem NaN', a === 0, `a = ${a}`);
  verifica('Atwood m1=m2=0: T=0 sem NaN', T === 0, `T = ${T}`);
}

// ================================================================
// CAPÍTULO 06: biblioteca interna — autoteste do próprio módulo
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', typeof r === 'object', JSON.stringify({
    s3: r.s3, s2: r.s2, dec: r.dec,
  }));
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
