/* ============================================================ */
/* data.test.mjs — Conferência dos 118 elementos                 */
/* Rodar: node tests/data.test.mjs                               */
/* ============================================================ */

import assert from 'node:assert/strict';
import { ELEMENTOS, configuracao, ocupacao, estado } from '../js/data.js';
import { orbitais } from '../js/orbitais.js';

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.equal(a, b, msg); n++; };

// ================================================================
// CAPÍTULO 01: ESTRUTURA
// ================================================================
eq(ELEMENTOS.length, 118, '118 entradas');
ELEMENTOS.forEach((e, i) => eq(e.Z, i + 1, 'Z sequencial'));
eq(new Set(ELEMENTOS.map((e) => e.simbolo)).size, 118, 'símbolos únicos');
eq(new Set(ELEMENTOS.map((e) => e.col + '|' + e.lin)).size, 118, 'célula única na tabela');
eq(new Set(ELEMENTOS.filter((e) => e.grupo !== null).map((e) => e.grupo + '|' + e.periodo)).size,
  ELEMENTOS.filter((e) => e.grupo !== null).length, '(grupo, período) único');

// ================================================================
// CAPÍTULO 02: ELÉTRONS
// ================================================================
for (const e of ELEMENTOS) {
  eq(e.camadas.reduce((a, b) => a + b, 0), e.Z, `camadas de ${e.simbolo} somam Z`);
  eq(Object.values(ocupacao(e.Z)).reduce((a, b) => a + b, 0), e.Z, `configuração de ${e.simbolo} tem Z elétrons`);
  // a configuração abreviada, expandida com o cerne, devolve Z
  const m = e.config.match(/^\[(\w+)\]/);
  const cerne = m ? ELEMENTOS.find((x) => x.simbolo === m[1]).Z : 0;
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const val = [...e.config.matchAll(/\d[spdf]([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g)]
    .reduce((s, x) => s + +[...x[1]].map((c) => SUP.indexOf(c)).join(''), 0);
  eq(cerne + val, e.Z, `texto da configuração de ${e.simbolo}`);
}
const CONF = {
  1: '1s¹', 2: '1s²', 6: '[He] 2s² 2p²', 24: '[Ar] 3d⁵ 4s¹', 26: '[Ar] 3d⁶ 4s²',
  29: '[Ar] 3d¹⁰ 4s¹', 35: '[Ar] 3d¹⁰ 4s² 4p⁵', 46: '[Kr] 4d¹⁰', 57: '[Xe] 5d¹ 6s²',
  64: '[Xe] 4f⁷ 5d¹ 6s²', 71: '[Xe] 4f¹⁴ 5d¹ 6s²', 79: '[Xe] 4f¹⁴ 5d¹⁰ 6s¹',
  92: '[Rn] 5f³ 6d¹ 7s²', 103: '[Rn] 5f¹⁴ 7s² 7p¹', 118: '[Rn] 5f¹⁴ 6d¹⁰ 7s² 7p⁶',
};
for (const [Z, c] of Object.entries(CONF)) eq(configuracao(+Z), c, `configuração Z=${Z}`);
eq(ELEMENTOS[25].camadas.join(','), '2,8,14,2', 'camadas do Fe');
eq(ELEMENTOS[45].camadas.join(','), '2,8,18,18', 'camadas do Pd');

// ================================================================
// CAPÍTULO 03: FAIXAS FÍSICAS
// ================================================================
for (const e of ELEMENTOS) {
  if (e.en !== null) ok(e.en >= 0.7 && e.en <= 4.0, `Pauling de ${e.simbolo} em 0,7–4,0`);
  if (e.fusao !== null && e.ebulicao !== null) ok(e.fusao < e.ebulicao, `fusão < ebulição em ${e.simbolo}`);
  if (e.densidade !== null) ok(e.densidade > 0 && e.densidade < 23, `densidade de ${e.simbolo}`);
  ok(['s', 'p', 'd', 'f'].includes(e.bloco), `bloco de ${e.simbolo}`);
}
// Bloco f = La–Yb e Ac–No (28); Lu e Lr no grupo 3
eq(ELEMENTOS.filter((e) => e.bloco === 'f').length, 28, '28 no bloco f');
eq(ELEMENTOS[70].grupo, 3, 'Lu no grupo 3');
eq(ELEMENTOS[102].grupo, 3, 'Lr no grupo 3');
eq(ELEMENTOS[1].grupo, 18, 'He no grupo 18');
eq(ELEMENTOS[1].bloco, 's', 'He é bloco s');
eq(ELEMENTOS[25].grupo + '|' + ELEMENTOS[25].periodo, '8|4', 'Fe grupo 8 período 4');
eq(ELEMENTOS[81].grupo + '|' + ELEMENTOS[81].periodo, '14|6', 'Pb grupo 14 período 6');

// ================================================================
// CAPÍTULO 04: VALORES DE REFERÊNCIA (25)
// ================================================================
const el = (s) => ELEMENTOS.find((e) => e.simbolo === s);
const REF = [
  ['H', 'massa', '1.008'], ['C', 'massa', '12.011'], ['O', 'massa', '15.999'],
  ['Fe', 'massa', '55.845'], ['Au', 'massa', '196.97'], ['Na', 'massa', '22.990'],
  ['Cl', 'massa', '35.45'], ['U', 'massa', '238.03'], ['Tc', 'massa', '[98]'],
  ['Fe', 'fusao', 1811], ['Hg', 'fusao', 234.32], ['Ga', 'fusao', 302.91],
  ['W', 'fusao', 3695], ['Cs', 'fusao', 301.7], ['N', 'ebulicao', 77.355],
  ['He', 'ebulicao', 4.222], ['Br', 'ebulicao', 332.0], ['Au', 'fusao', 1337.33],
  ['F', 'en', 3.98], ['O', 'en', 3.44], ['Cs', 'en', 0.79], ['Cl', 'en', 3.16],
  ['C', 'en', 2.55], ['Os', 'densidade', 22.59], ['Fe', 'densidade', 7.874],
];
eq(REF.length, 25, '25 referências');
for (const [s, k, v] of REF) eq(el(s)[k], v, `${s}.${k}`);
eq(el('He').fusao, null, 'He sem fusão a 1 atm');

// ================================================================
// CAPÍTULO 03B: DADOS EXTRAS (energia de ionização, raio, afinidade)
// ================================================================
eq(el('Fe').ie1, 762.5, 'energia de ionização do Fe');
eq(el('O').ea, 141.0, 'afinidade eletrônica do O');
eq(el('He').ea, null, 'He sem afinidade eletrônica confiável');
for (const e of ELEMENTOS) {
  if (e.ie1 !== null) ok(e.ie1 > 300 && e.ie1 < 2500, `1ª ionização de ${e.simbolo} em faixa plausível`);
  if (e.rcov !== null) ok(e.rcov > 20 && e.rcov < 260, `raio covalente de ${e.simbolo} em faixa plausível`);
}

// ================================================================
// CAPÍTULO 05: ESTADO FÍSICO A 298 K
// ================================================================
const a298 = (s) => estado(el(s), 298);
eq(a298('Hg'), 'liquido', 'Hg líquido');
eq(a298('Br'), 'liquido', 'Br líquido');
eq(a298('Ga'), 'solido', 'Ga sólido a 298 K');
eq(estado(el('Ga'), 310), 'liquido', 'Ga funde na mão');
eq(a298('Fe'), 'solido', 'Fe sólido');
eq(a298('O'), 'gasoso', 'O gasoso');
eq(estado(el('He'), 1), 'liquido', 'He líquido a 1 K e 1 atm');
eq(estado(el('C'), 4000), 'gasoso', 'C sublima');
eq(a298('Og'), 'desconhecido', 'Og desconhecido');
const cont = {};
for (const e of ELEMENTOS) cont[a298(e.simbolo)] = (cont[a298(e.simbolo)] || 0) + 1;
eq(cont.liquido, 2, 'só Hg e Br líquidos a 298 K');
eq(cont.gasoso, 11, '11 gases a 298 K');

// ================================================================
// CAPÍTULO 06: MEIA-VIDA DOS INSTÁVEIS
// ================================================================
for (const e of ELEMENTOS) {
  if (!e.instavel) eq(e.meiaVida, null, `estável sem meia-vida em ${e.simbolo}`);
  else ok(/^\d.*[a-zãéô]/i.test(e.meiaVida), `meia-vida de ${e.simbolo} tem número e unidade`);
}
eq(el('U').meiaVida, null, 'U não usa [massa]: sem entrada de meia-vida aqui');
eq(el('Tc').meiaVida, '4,2 × 10⁶ anos', 'meia-vida do Tc');
eq(el('Po').meiaVida, '125,2 anos', 'meia-vida do Po');

// ================================================================
// CAPÍTULO 07: DIAGRAMA DE ORBITAIS (REGRA DE HUND)
// ================================================================
for (const e of ELEMENTOS) {
  const { soma, ok: certo } = orbitais(e.Z);
  eq(soma, e.Z, `orbitais de ${e.simbolo} somam Z`);
  ok(certo, `invariante de orbitais de ${e.simbolo}`);
}
// Fe (Z=26): 3d⁶ -> 5 caixas, regra de Hund dá 4 caixas com 2 e 1 caixa com 1 (máxima multiplicidade antes de parear)
const fe3d = orbitais(26).grupos.find((g) => g.sub === '3d').caixas;
eq(fe3d.join(','), '2,1,1,1,1', '3d⁶ do Fe pela regra de Hund');
// N (Z=7): 2p³ -> 3 caixas, cada uma com 1 elétron (máxima multiplicidade, nenhum par)
const n2p = orbitais(7).grupos.find((g) => g.sub === '2p').caixas;
eq(n2p.join(','), '1,1,1', '2p³ do N totalmente desemparelhado');

console.log(`ok · ${n} verificações · gases ${cont.gasoso} · líquidos ${cont.liquido} · sólidos ${cont.solido} · desconhecidos ${cont.desconhecido}`);
