/* ============================================================ */
/* momento-foguete.test.mjs — Autotestes do módulo Momento/Foguete */
/* Rodar: node tests/momento-foguete.test.mjs                    */
/* ============================================================ */

import { recuoExplosao, tsiolkovskyDeltaV, integrarFoguete } from '../js/modulos/momento-foguete.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: EXPLOSÃO/RECUO — CONSERVAÇÃO DE MOMENTO
// ================================================================
{
  const v2 = recuoExplosao(3, 1, 2, 0);
  verifica('explosão m1=3,v1\'=2,m2=1 → v2\'=-6', Math.abs(v2 - (-6)) < 1e-9, `v2' = ${v2}`);
  const pAntes = 0, pDepois = 3 * 2 + 1 * v2;
  verifica('|Δp| < 1e-9 na explosão', Math.abs(pAntes - pDepois) < 1e-9, `Δp = ${pAntes - pDepois}`);
}

// ================================================================
// CAPÍTULO 02: FOGUETE — TSIOLKOVSKY FECHADO × INTEGRAÇÃO NUMÉRICA
// ================================================================
{
  const m0 = 100, mf = 20, ve = 2500;
  const dvAn = tsiolkovskyDeltaV(m0, mf, ve);
  verifica('Tsiolkovsky m0=100,mf=20,ve=2500 → Δv=4023,6 m/s', Math.abs(dvAn - 4023.6) < 0.1, `Δv analítico = ${dvAn.toFixed(2)}`);

  const vazao = (m0 - mf) / 6; // queima em 6s, dt bem fino
  const final = integrarFoguete(m0, mf, ve, vazao, 1e-4, false);
  const erro = Math.abs(final.vEmpuxo - dvAn);
  verifica('Δv numérico × Tsiolkovsky, erro<1e-3', erro < 1e-3, `numérico=${final.vEmpuxo.toFixed(6)} analítico=${dvAn.toFixed(6)} erro=${erro.toExponential(2)}`);

  let erroTipo = '';
  try { tsiolkovskyDeltaV(100, 0, ve); } catch (x) { erroTipo = x.name; }
  verifica('m_f=0 → RangeError (nunca v=Infinito)', erroTipo === 'RangeError', erroTipo || 'sem erro');

  erroTipo = '';
  try { tsiolkovskyDeltaV(100, 150, ve); } catch (x) { erroTipo = x.name; }
  verifica('m_f>m0 → RangeError', erroTipo === 'RangeError', erroTipo || 'sem erro');

  const dvIgual = tsiolkovskyDeltaV(100, 100, ve);
  verifica('m_f=m0 → Δv=0 exato', dvIgual === 0, `Δv = ${dvIgual}`);
}

// ================================================================
// CAPÍTULO 03: BORDAS — MASSA NUNCA CRUZA m_f, MASSAS NÃO-POSITIVAS
// ================================================================
{
  const m0 = 100, mf = 20, ve = 2500;
  const vazao = (m0 - mf) / 6;
  const final = integrarFoguete(m0, mf, ve, vazao, 1e-3, false);
  verifica('massa final nunca fica abaixo de m_f', final.m >= mf - 1e-9, `m final = ${final.m}`);

  let erroTipo = '';
  try { recuoExplosao(0, 1, 2, 0); } catch (x) { erroTipo = x.name; }
  verifica('massa não-positiva na explosão → RangeError', erroTipo === 'RangeError', erroTipo || 'sem erro');

  // com gravidade ligada, Δv do empuxo (vEmpuxo) continua batendo com Tsiolkovsky
  // — a gravidade entra só na velocidade real (s.v), nunca contamina o invariante.
  const comG = integrarFoguete(m0, mf, ve, vazao, 1e-4, true);
  verifica('vEmpuxo ignora gravidade (invariante isolado)', Math.abs(comG.vEmpuxo - tsiolkovskyDeltaV(m0, mf, ve)) < 1e-3, `vEmpuxo=${comG.vEmpuxo.toFixed(3)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
