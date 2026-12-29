/* ============================================================ */
/* impacto.test.mjs — Autotestes do módulo Impacto              */
/* (FISICA-ESPEC.md / CAPITULO-04.md §"Módulo novo Impacto").   */
/* Rodar: node tests/impacto.test.mjs                            */
/* ============================================================ */

import { fisica } from '../js/modulos/impacto.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: invariante F̄=mv²/2d ≡ F̄=ma (a=v²/2d), dois caminhos
// independentes, mesmo número, erro<1e-9 — para os 3 cenários.
// ================================================================
Object.entries(fisica.CENARIOS).forEach(([chave, c]) => {
  const f1 = fisica.forcaMediaPorEnergia(c.m, c.v, c.d);
  const f2 = fisica.forcaMediaPorNewton(c.m, c.v, c.d);
  verifica(
    `${chave}: F̄=mv²/2d ≡ F̄=ma`,
    Math.abs(f1 - f2) < 1e-9,
    `F̄(energia) = ${f1.toExponential(4)} N, F̄(Newton) = ${f2.toExponential(4)} N`,
  );
});

// ================================================================
// CAPÍTULO 02: valor fechado conferido à mão — m=0,01kg, v=400m/s,
// d=0,1m → F̄ = 0,01·160000/0,2 = 8000 N.
// ================================================================
{
  const f = fisica.forcaMediaPorEnergia(0.01, 400, 0.1);
  verifica('bala: F̄ = 8000 N (conferido à mão)', Math.abs(f - 8000) < 1e-6, `F̄ = ${f} N`);
}

// ================================================================
// CAPÍTULO 03: d→0 nunca gera Infinity (trava no piso D_MIN).
// ================================================================
{
  const f = fisica.forcaMediaPorEnergia(1, 10, 0);
  verifica('d=0 trava, nunca Infinity', isFinite(f), `F̄ = ${f}`);
  const fNeg = fisica.forcaMediaPorEnergia(1, 10, -0.001);
  verifica('d negativo usa |d|, nunca Infinity/NaN', isFinite(fNeg) && fNeg > 0, `F̄ = ${fNeg}`);
}

// ================================================================
// CAPÍTULO 04: m<0 nunca gera força negativa (clamp em 0).
// ================================================================
{
  const f = fisica.forcaMediaPorEnergia(-5, 10, 1);
  verifica('m negativo → F̄=0 (clamp), nunca negativo', f === 0, `F̄ = ${f}`);
}

// ================================================================
// CAPÍTULO 05: autoteste interno do próprio módulo roda sem lançar.
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', r && r.ok === true, JSON.stringify(r));
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
