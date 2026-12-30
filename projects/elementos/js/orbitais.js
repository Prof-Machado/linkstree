/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* orbitais.js — Diagrama de orbitais por subnível (regra de Hund) */
/* ============================================================ */
/*
 * Cada subnível vira uma fileira de caixas (s=1, p=3, d=5, f=7).
 * A regra de Hund preenche uma seta ↑ em cada caixa antes de
 * começar a parear com ↓: máxima multiplicidade antes do emparelhamento.
 */

'use strict';

import { ocupacao } from './data.js';

// ================================================================
// CAPÍTULO 01: PREENCHIMENTO POR HUND
// ================================================================
const CAIXAS = { s: 1, p: 3, d: 5, f: 7 };
const L = { s: 0, p: 1, d: 2, f: 3 };
const ordemNL = (a, b) => (+a[0] - +b[0]) || (L[a[1]] - L[b[1]]);

/** Distribui n elétrons em m orbitais: 1ª volta desemparelhada, 2ª volta pareia. */
function preencher(n, m) {
  const caixas = new Array(m).fill(0);
  for (let i = 0; i < m && i < n; i++) caixas[i] = 1;
  for (let i = 0; i < n - m; i++) caixas[i] += 1;
  return caixas;
}

/** Subníveis ocupados do elemento Z, em caixas já preenchidas pela regra de Hund. */
export function orbitais(Z) {
  const occ = ocupacao(Z);
  let soma = 0;
  const grupos = Object.keys(occ).sort(ordemNL).map((sub) => {
    soma += occ[sub];
    return { sub, caixas: preencher(occ[sub], CAIXAS[sub[1]]) };
  });
  return { grupos, soma, ok: soma === Z };
}


// ================================================================
// CAPÍTULO 02: DESENHO NO DOM
// ================================================================
/** Preenche o contêiner com o diagrama; devolve {soma, ok} para o invariante na tela. */
export function desenharOrbitais(el, Z) {
  const { grupos, soma, ok } = orbitais(Z);
  el.innerHTML = grupos.map(({ sub, caixas }) =>
    `<span class="orb-sub"><b>${sub}</b><span class="orb-caixas">` +
    caixas.map((n) => `<span class="orb-caixa">${n === 2 ? '↑↓' : n === 1 ? '↑' : ''}</span>`).join('') +
    `</span></span>`
  ).join('');
  return { soma, ok };
}
