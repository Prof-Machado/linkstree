/* ============================================================ */
/* projetil-circular.test.mjs — Autotestes do módulo Projétil/   */
/* Circular (FISICA-ESPEC.md §2). Rodar:                        */
/* node tests/projetil-circular.test.mjs                        */
/* ============================================================ */

import { fisica } from '../js/modulos/projetil-circular.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: PROJÉTIL — alcance de referência v0=20, θ=45°
// ================================================================
{
  const R = fisica.projAlcance(0, 0, 20, Math.PI / 4);
  verifica('Projétil R(v0=20,θ=45°)=40,77m', Math.abs(R - 40.77) < 0.05, `R = ${R.toFixed(3)} m`);
}

// ================================================================
// CAPÍTULO 02: PROJÉTIL — vx=0 o tempo todo em θ=90°
// ================================================================
{
  const thetaRad = Math.PI / 2;
  let pior = 0;
  for (let t = 0; t <= 3; t += 0.1) {
    const p = fisica.projPos(0, 0, 20, thetaRad, t);
    pior = Math.max(pior, Math.abs(p.vx));
  }
  verifica('Projétil vx=0 em θ=90° (todo t)', pior < 1e-9, `max|vx| = ${pior.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 03: CIRCULAR — período medido por cruzamento de ângulo
// ================================================================
{
  const r0 = 5, omega = 2;
  const Tesperado = fisica.circPeriodo(omega); // 2π/ω = 3,1416s
  verifica('Circular T(ω=2) fórmula = 3,1416s', Math.abs(Tesperado - 3.1416) < 0.0005, `T = ${Tesperado.toFixed(4)} s`);

  // mede o período simulando o cruzamento de θ=2π (dt pequeno, sem integrar — só amostra a posição fechada)
  const dt = 0.001;
  let t = 0, thetaAnterior = 0, Tmedido = NaN;
  while (t < Tesperado * 1.5 && Number.isNaN(Tmedido)) {
    t += dt;
    const p = fisica.circPos(r0, omega, 0, t);
    const thetaAtual = ((p.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (thetaAtual < thetaAnterior) Tmedido = t; // cruzou 2π → voltou a 0
    thetaAnterior = thetaAtual;
  }
  const erroRel = Math.abs(Tmedido - Tesperado) / Tesperado;
  verifica('Circular T medido por cruzamento de ângulo', erroRel < 0.005, `T medido = ${Tmedido.toFixed(4)} s (erro ${(erroRel * 100).toFixed(2)}%)`);
}

// ================================================================
// CAPÍTULO 04: CIRCULAR — ω=0 nunca gera NaN
// ================================================================
{
  const p = fisica.circPos(5, 0, 0, 10);
  const T = fisica.circPeriodo(0);
  const ac = fisica.circAcCentripeta(0, 5);
  verifica('Circular ω=0: posição sem NaN', !Number.isNaN(p.x) && !Number.isNaN(p.y) && !Number.isNaN(p.v), `x=${p.x}, y=${p.y}, v=${p.v}`);
  verifica('Circular ω=0: período = ∞ (não NaN)', T === Infinity, `T = ${T}`);
  verifica('Circular ω=0: a_c = 0', ac === 0, `a_c = ${ac}`);
}

// ================================================================
// CAPÍTULO 05: biblioteca interna — autoteste do próprio módulo
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', typeof r === 'object', JSON.stringify({
    r1: r.r1.toFixed(2), vx90: r.vx90.toExponential(1), Tc: r.Tc.toFixed(4),
  }));
}

// ================================================================
// CAPÍTULO 06: energia conservada no projétil (invariante da tela)
// ================================================================
{
  const v0 = 15, y0 = 3, thetaRad = 0.6;
  const E0 = fisica.projEnergiaEspecifica(v0, y0);
  const tQueda = fisica.projTempoQueda(y0, v0, thetaRad);
  let piorErroRel = 0;
  for (let i = 0; i <= 10; i++) {
    const t = (tQueda * i) / 10;
    const p = fisica.projPos(0, y0, v0, thetaRad, t);
    const E = 0.5 * (p.vx * p.vx + p.vy * p.vy) + fisica.G * p.y;
    piorErroRel = Math.max(piorErroRel, Math.abs(E - E0) / Math.abs(E0));
  }
  verifica('Projétil: energia constante ao longo do voo', piorErroRel < 1e-3, `erro relativo = ${piorErroRel.toExponential(2)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
