/* ============================================================ */
/* linha.test.mjs — Autotestes do módulo Linha (3 sub-modos)     */
/* (FISICA-ESPEC.md §1, espec/CAPITULO-02.md). Rodar:            */
/* node tests/linha.test.mjs                                     */
/* ============================================================ */

import { fisica } from '../js/modulos/linha.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: Sub-modo A — editor de fases, continuidade na quebra
// ================================================================
{
  // MRU 2s, depois freia 3s a -4 m/s² — x e v contínuos na fronteira.
  const fases = [{ dur: 2, a: 0 }, { dur: 3, a: -4 }];
  const antes = fisica.estadoEmFases(0, 10, fases, 2 - 1e-9);
  const depois = fisica.estadoEmFases(0, 10, fases, 2 + 1e-9);
  verifica(
    'troca de fase nunca produz salto de posição',
    Math.abs(antes.x - depois.x) < 1e-6,
    `x antes=${antes.x.toFixed(6)} m, x depois=${depois.x.toFixed(6)} m`,
  );
  verifica('v contínuo na quebra (10 m/s)', Math.abs(antes.v - 10) < 1e-6 && Math.abs(depois.v - 10) < 1e-6, `v=${antes.v}, ${depois.v}`);
}

// ================================================================
// CAPÍTULO 02: Sub-modo A — subida e descida com fases (queda livre),
// distância percorrida = 2×altura máxima, bem maior que o deslocamento.
// ================================================================
{
  const v0 = 10, g = 9.8;
  const tSubida = fisica.tempoAteParar(v0, -g);
  const fases = [{ dur: tSubida, a: -g }, { dur: 0, a: -g }];
  const tVolta = 2 * tSubida;
  const final = fisica.estadoEmFases(0, v0, fases, tVolta);
  const dist = fisica.distanciaFases(0, v0, fases, tVolta);
  const alturaMax = (v0 * v0) / (2 * g);
  verifica('volta a x≈0 na descida', Math.abs(final.x) < 1e-6, `x=${final.x.toExponential(2)} m`);
  verifica('distância subida+descida = 2×altura máxima', Math.abs(dist - 2 * alturaMax) < 1e-4, `dist=${dist.toFixed(3)} m, esperado=${(2 * alturaMax).toFixed(3)} m`);
  verifica('distância bem maior que o deslocamento na volta', dist - Math.abs(final.x) > 1, `dist=${dist.toFixed(2)} m, deslocamento≈${final.x.toExponential(2)} m`);
}

// ================================================================
// CAPÍTULO 03: Sub-modo A — marca de alvo: cruzamentos (2.12/2.13);
// alvo fora do alcance não trava em NaN, retorna lista vazia.
// ================================================================
{
  const cruz = fisica.cruzamentosAlvo(0, 15, [{ dur: 0, a: -9.8 }], 8, 6, 600);
  verifica('alvo intermediário tem 2 cruzamentos (subida e descida)', cruz.length === 2, `cruzamentos=[${cruz.map((t) => t.toFixed(2)).join(', ')}]`);
  const foraDoAlcance = fisica.cruzamentosAlvo(0, 5, [{ dur: 0, a: -9.8 }], 1000, 6, 600);
  verifica('alvo fora do alcance → sem NaN, lista vazia', foraDoAlcance.length === 0 && foraDoAlcance.every((v) => !Number.isNaN(v)), `cruzamentos=${JSON.stringify(foraDoAlcance)}`);
}

// ================================================================
// CAPÍTULO 04: Sub-modo A — malabarismo: clone defasado "sincronizado"
// quando Δt=T/2 (T = tempo de voo até voltar ao ponto de partida).
// ================================================================
{
  const v0 = 15, g = 9.8;
  const T = fisica.tempoVoo(0, v0, [{ dur: 0, a: -g }], 10);
  const esperado = (2 * v0) / g;
  verifica('tempo de voo (malabarismo) = 2v0/g', Math.abs(T - esperado) < 1e-2, `T=${T.toFixed(3)} s, esperado=${esperado.toFixed(3)} s`);
}

// ================================================================
// CAPÍTULO 05: Sub-modo B — bisseção numérica × raiz fechada do
// instante de encontro, erro<1e-3s.
// ================================================================
{
  const corpoA = { x0: 0, v0: 8, a: 0 };
  const corpoB = { x0: 20, v0: -2, a: -1 };
  const tNum = fisica.instanteEncontroBissecao(corpoA, corpoB, 20);
  const tAn = fisica.instanteEncontroFechado(corpoA, corpoB);
  verifica('encontro existe (numérico e fechado)', tNum !== null && tAn !== null, `tNum=${tNum}, tAn=${tAn}`);
  verifica('instante de encontro: bisseção × fechado, erro<1e-3s', Math.abs(tNum - tAn) < 1e-3, `|Δt|=${Math.abs(tNum - tAn).toExponential(2)} s`);
}

// ================================================================
// CAPÍTULO 06: Sub-modo B — retas paralelas (mesma velocidade) nunca
// se encontram, nem no numérico nem no fechado.
// ================================================================
{
  const paralelaA = { x0: 0, v0: 5, a: 0 };
  const paralelaB = { x0: 10, v0: 5, a: 0 };
  verifica('paralelas: raiz fechada é null', fisica.instanteEncontroFechado(paralelaA, paralelaB) === null, 'sem solução');
  verifica('paralelas: bisseção também não acha raiz', fisica.instanteEncontroBissecao(paralelaA, paralelaB, 20) === null, 'sem solução');
}

// ================================================================
// CAPÍTULO 07: Sub-modo C — integral trapezoidal numérica × fechada
// por trecho (v linear): erro cai com grade mais fina.
// ================================================================
{
  const bps = [{ t: 0, v: 6 }, { t: 2, v: 6 }, { t: 4, v: -4 }, { t: 6, v: -4 }];
  const t = 5;
  const analitico = fisica.deslocamentoExato(bps, t);
  const erroGrosso = Math.abs(fisica.integralTrapezoidalUniforme(bps, 0, t, 3) - analitico);
  const erroFino = Math.abs(fisica.integralTrapezoidalUniforme(bps, 0, t, 300) - analitico);
  verifica('integral numérica converge com grade mais fina', erroFino < erroGrosso, `erro grosso=${erroGrosso.toExponential(2)}, erro fino=${erroFino.toExponential(2)}`);
  verifica('integral numérica fina ≈ analítica', erroFino < 1e-3, `erro=${erroFino.toExponential(2)} m`);
}

// ================================================================
// CAPÍTULO 08: Sub-modo C — distância percorrida vs deslocamento
// líquido quando v muda de sinal dentro de um trecho.
// ================================================================
{
  const bps = [{ t: 0, v: 6 }, { t: 2, v: 6 }, { t: 4, v: -4 }, { t: 6, v: -4 }];
  const dd = fisica.distanciaEDeslocamento(bps, 5);
  verifica('distância > |deslocamento| quando v troca de sinal', dd.distancia > Math.abs(dd.deslocamento) + 1, `distancia=${dd.distancia.toFixed(2)} m, deslocamento=${dd.deslocamento.toFixed(2)} m`);
}

// ================================================================
// CAPÍTULO 09: biblioteca interna — autoteste do próprio módulo
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', typeof r === 'object', JSON.stringify({ tBis: r.tBis, tFechado: r.tFechado }));
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
