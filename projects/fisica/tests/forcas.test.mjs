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

// ================================================================
// CAPÍTULO 07: Bloco-Peso — 4.11 (corda com massa) e 4.12 (polia de
// canto), cruzando a fórmula fechada com ΣF=ma por corpo.
// ================================================================
{
  const M = 2, m = 1, F = 30;
  const r = fisica.blocoPesoCorda(M, m, F, 1);
  verifica('Bloco-Peso 4.11: a = F/(M+m)', Math.abs(r.a - F / (M + m)) < 1e-9, `a = ${r.a.toFixed(6)}`);
  verifica('Bloco-Peso 4.11: T(0)=M·a (ponta no bloco)', Math.abs(r.tBloco - M * r.a) < 1e-9, `T(0) = ${r.tBloco.toFixed(6)}`);
  verifica('Bloco-Peso 4.11: T(L)=F (ponta na mão)', Math.abs(r.tMao - F) < 1e-9, `T(L) = ${r.tMao.toFixed(6)}`);
}
{
  const m = 2, mLinha = 3;
  const r = fisica.blocoPesoSuspenso(m, mLinha);
  const Tcruzado = mLinha * (fisica.G - r.a);
  verifica('Bloco-Peso 4.12: a = m\'g/(m+m\')', Math.abs(r.a - (mLinha * fisica.G) / (m + mLinha)) < 1e-9, `a = ${r.a.toFixed(6)}`);
  verifica('Bloco-Peso 4.12: T=m·a cruza com T=m\'(g-a)', Math.abs(r.T - Tcruzado) < 1e-9, `m·a=${r.T.toFixed(6)}, m'(g-a)=${Tcruzado.toFixed(6)}`);
}

// ================================================================
// CAPÍTULO 08: Pêndulo cônico — Tsenθ=mω²(d+lsenθ) e Tcosθ=mg lado a
// lado; ω=0 trava θ=0 sem NaN.
// ================================================================
{
  const omega = 4, d = 0.3, l = 1, m = 1.5;
  const r = fisica.penduloConico(omega, d, l, m);
  const ladoCentripeto = r.T * Math.sin(r.theta);
  const ladoCentripetoEsperado = m * omega * omega * r.r;
  verifica('Pêndulo cônico: T senθ = mω²(d+l senθ)', Math.abs(ladoCentripeto - ladoCentripetoEsperado) < 1e-6,
    `T senθ=${ladoCentripeto.toFixed(4)}, mω²r=${ladoCentripetoEsperado.toFixed(4)}`);
  verifica('Pêndulo cônico: T cosθ = mg', Math.abs(r.T * Math.cos(r.theta) - m * fisica.G) < 1e-6,
    `T cosθ=${(r.T * Math.cos(r.theta)).toFixed(4)}, mg=${(m * fisica.G).toFixed(4)}`);
  const r0 = fisica.penduloConico(0, d, l, m);
  verifica('Pêndulo cônico: ω=0 trava θ=0 sem NaN', r0.theta === 0, `θ=${r0.theta}`);
}

// ================================================================
// CAPÍTULO 09: Curva com atrito/centrífuga — v_max=√(μgR) (5.17) e
// ω_min=√(g/(μR)) (5.16).
// ================================================================
{
  const vmax = fisica.curvaVmax(0.6, 30);
  verifica('Curva (5.17): R=30,μ=0,6 → v_max≈13,3 m/s', Math.abs(vmax - 13.3) < 0.05, `v_max = ${vmax.toFixed(3)} m/s`);
}
{
  const omegaMin = fisica.curvaOmegaMin(0.5, 2);
  verifica('Centrífuga (5.16): R=2,μ=0,5 → ω_min≈3,13 rad/s', Math.abs(omegaMin - 3.13) < 0.01, `ω_min = ${omegaMin.toFixed(4)} rad/s`);
}

// ================================================================
// CAPÍTULO 10: Atwood generalizado Plano+Plano — degenera exatamente
// no Atwood comum (θ1=θ2=90°,μ=0) e resolve o modo Equilíbrio (5.15).
// ================================================================
{
  const m1 = 3, m2 = 5;
  const aGeral = fisica.atwoodGeralA(m1, m2, 90, 90, 0);
  const aClassico = fisica.atwoodA(m1, m2);
  verifica('Atwood geral: θ1=θ2=90°,μ=0 → |a| bate com atwoodA (1e-9)',
    Math.abs(Math.abs(aGeral) - aClassico) < 1e-9, `|a_geral|=${Math.abs(aGeral).toFixed(9)}, atwoodA=${aClassico.toFixed(9)}`);
  const tGeral = fisica.atwoodGeralT(m1, m2, 90, 90, 0);
  const tClassico = fisica.atwoodT(m1, m2);
  verifica('Atwood geral: θ1=θ2=90°,μ=0 → T bate com atwoodT (1e-9)',
    Math.abs(tGeral - tClassico) < 1e-9, `T_geral=${tGeral.toFixed(9)}, atwoodT=${tClassico.toFixed(9)}`);
}
{
  // (c) Equilíbrio: M=10,θ=45°,μ=0,5 → m_min=3,5, m_max=10,6 (5.15).
  const faixa = fisica.atwoodGeralEquilibrio(10, 45, 90, 0.5);
  verifica('Atwood geral Equilíbrio (5.15): m_min≈3,5 kg', Math.abs(faixa.m2Min - 3.5) < 0.05, `m_min = ${faixa.m2Min.toFixed(3)} kg`);
  verifica('Atwood geral Equilíbrio (5.15): m_max≈10,6 kg', Math.abs(faixa.m2Max - 10.6) < 0.05, `m_max = ${faixa.m2Max.toFixed(3)} kg`);
}
{
  // ΣF=ma por corpo, cruzado com a fórmula fechada de a (dois caminhos).
  const m1 = 20, m2 = 40, t1 = 30, t2 = 60, mu = 0;
  const a = fisica.atwoodGeralA(m1, m2, t1, t2, mu);
  const T = fisica.atwoodGeralT(m1, m2, t1, t2, mu);
  const t1r = (t1 * Math.PI) / 180;
  const esperado = a >= 0 ? T - m1 * fisica.G * Math.sin(t1r) : m1 * fisica.G * Math.sin(t1r) - T;
  verifica('Atwood geral: ΣF=ma do corpo 1 cruza com a fórmula fechada',
    Math.abs(esperado - m1 * Math.abs(a)) < 1e-9, `ΣF=${esperado.toFixed(6)}, m1·a=${(m1 * Math.abs(a)).toFixed(6)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
