/* ============================================================ */
/* vetores-referenciais.test.mjs — Autotestes do módulo Vetores &*/
/* Referenciais (FISICA-ESPEC.md / CAPITULO-03.md "Novo módulo"). */
/* Rodar: node tests/vetores-referenciais.test.mjs               */
/* ============================================================ */

import { fisica } from '../js/modulos/vetores-referenciais.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: FECHAMENTO VETORIAL — a+(b-a)=b, sempre (1e-9)
// ================================================================
{
  const casos = [
    [{ x: 3, y: -2 }, { x: -5, y: 4 }],
    [{ x: 0, y: 0 }, { x: 7, y: 7 }],
    [{ x: 10, y: 10 }, { x: 10, y: 10 }],
    [{ x: -4, y: 6 }, { x: 0, y: 0 }],
  ];
  let pior = 0;
  for (const [a, b] of casos) pior = Math.max(pior, fisica.fechamentoErro(a, b));
  verifica('Fechamento a+(b-a)=b em vários casos', pior < 1e-9, `pior erro = ${pior.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 02: LIMITES DO TRIÂNGULO — ||a|-|b||≤|a+b|≤|a|+|b|
// ================================================================
{
  const amostras = [];
  for (let ang = 0; ang <= 360; ang += 15) {
    const a = fisica.vDeAngMod(0, 10);
    const b = fisica.vDeAngMod((ang * Math.PI) / 180, 6);
    amostras.push(fisica.limitesTriangulo(a, b));
  }
  const todasDentro = amostras.every((t) => t.dentro);
  verifica('Limites do triângulo satisfeitos em 0..360°', todasDentro, `${amostras.length} amostras, todas dentro = ${todasDentro}`);

  // caso paralelo: |a+b| deve bater exatamente no limite máximo
  const aPar = { x: 10, y: 0 }, bPar = { x: 6, y: 0 };
  const triPar = fisica.limitesTriangulo(aPar, bPar);
  verifica('Paralelo: |a+b| = |a|+|b| (limite máximo)', Math.abs(triPar.somaMod - triPar.max) < 1e-9, `|a+b|=${triPar.somaMod}, max=${triPar.max}`);

  // caso antiparalelo: |a+b| deve bater exatamente no limite mínimo
  const aAnti = { x: 10, y: 0 }, bAnti = { x: -6, y: 0 };
  const triAnti = fisica.limitesTriangulo(aAnti, bAnti);
  verifica('Antiparalelo: |a+b| = ||a|-|b|| (limite mínimo)', Math.abs(triAnti.somaMod - triAnti.min) < 1e-9, `|a+b|=${triAnti.somaMod}, min=${triAnti.min}`);
}

// ================================================================
// CAPÍTULO 03: VELOCIDADE RELATIVA — v_rel = vA - vB
// ================================================================
{
  const vA = { x: 10, y: 0 }, vB = { x: 0, y: 10 };
  const rel = fisica.velocidadeRelativa(vA, vB);
  verifica('v_rel = vA - vB', Math.abs(rel.x - 10) < 1e-9 && Math.abs(rel.y + 10) < 1e-9, `v_rel = (${rel.x}, ${rel.y})`);
}

// ================================================================
// CAPÍTULO 04: PROJEÇÃO GEOGRÁFICA LOCAL (presets de cidades IBGE)
// ================================================================
{
  for (const preset of fisica.PRESETS_REL) {
    const o = fisica.CIDADES[preset.origem];
    const dA = fisica.CIDADES[preset.destinoA];
    const dB = fisica.CIDADES[preset.destinoB];
    const pA = fisica.projecaoLocal(o.lat, o.lon, dA.lat, dA.lon);
    const pB = fisica.projecaoLocal(o.lat, o.lon, dB.lat, dB.lon);
    const semNaN = !Number.isNaN(pA.x) && !Number.isNaN(pA.y) && !Number.isNaN(pB.x) && !Number.isNaN(pB.y);
    verifica(`Preset ${preset.nome}: projeção sem NaN e com distância plausível`,
      semNaN && fisica.vMod(pA) > 50 && fisica.vMod(pB) > 50,
      `|pA|=${fisica.vMod(pA).toFixed(0)}km, |pB|=${fisica.vMod(pB).toFixed(0)}km`);
  }
  // origem==destino → projeção deve dar (0,0), nunca NaN.
  const bsb = fisica.CIDADES.brasilia;
  const zero = fisica.projecaoLocal(bsb.lat, bsb.lon, bsb.lat, bsb.lon);
  verifica('Projeção da cidade com ela mesma = (0,0)', Math.abs(zero.x) < 1e-9 && Math.abs(zero.y) < 1e-9, `(${zero.x}, ${zero.y})`);
}

// ================================================================
// CAPÍTULO 05: biblioteca interna — autoteste do próprio módulo
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', typeof r === 'object', JSON.stringify({
    erroFechamento: r.erroFechamento.toExponential(1), dentro: r.tri.dentro,
  }));
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
