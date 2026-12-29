// Autoteste de Introdução/Fermi (cap. 1) — estilo ÓRBITAS: verifica(nome,
// ok, detalhe), falha visível, process.exit(1) se houver qualquer erro.
// Roda com: node tests/introducao-fermi.test.mjs
'use strict';

import { CASOS, ordemGrandeza, compararOrdem, compararDireto, compararResultado }
  from '../js/modulos/introducao-fermi.js';

let falhou = false;
function verifica(nome, ok, detalhe) {
  console.log((ok ? 'OK   ' : 'FALHA') + ' — ' + nome + (detalhe ? ' (' + detalhe + ')' : ''));
  if (!ok) falhou = true;
}

function valoresPadrao(caso) {
  const v = {};
  caso.premissas.forEach((p) => { v[p.chave] = (p.transformar || ((x) => x))(p.padrao); });
  return v;
}

// --------------------------------------------------------
// CAPÍTULO 01: utilitários de ordem de grandeza — sanidade
// --------------------------------------------------------
{
  verifica('ordemGrandeza(1e5) = 5', ordemGrandeza(1e5) === 5);
  verifica('ordemGrandeza(0) travado em -Infinity (nunca NaN)', ordemGrandeza(0) === -Infinity);
  verifica('ordemGrandeza(-3) travado em -Infinity (nunca NaN)', ordemGrandeza(-3) === -Infinity);
  const cmp = compararOrdem(3e5, 1e5);
  verifica('compararOrdem(3e5,1e5): mesma década de ordem, Δ=0, confere', cmp.deltaDecadas === 0 && cmp.confere);
  const cmp2 = compararOrdem(1e7, 1e5);
  verifica('compararOrdem(1e7,1e5): Δ=2 décadas, diverge', cmp2.deltaDecadas === 2 && !cmp2.confere);
  const cmpD = compararDireto(1.0, 1.7, 0.15);
  verifica('compararDireto(1,1.7,15%): erro ~41% > tolerância, diverge', !cmpD.confere);
}

// --------------------------------------------------------
// CAPÍTULO 02: os 8 casos — premissas-padrão devem conferir com o
// livro (±1 década, ou erro relativo ≤15% para os "diretos")
// --------------------------------------------------------
const esperados = {
  '1.1': 5, '1.3': [6, 4], '1.4': 12, '1.5': [16, 19], '1.8': [52, 79], '1.9': 16, '1.16': 50,
};

verifica('8 casos cobertos: 1.1,1.3,1.4,1.5,1.8,1.9,1.10,1.16',
  CASOS.length === 8 && ['1.1', '1.3', '1.4', '1.5', '1.8', '1.9', '1.10', '1.16'].every((id) => CASOS.some((c) => c.id === id)));

CASOS.forEach((caso) => {
  const v = valoresPadrao(caso);
  const resultados = caso.calcular(v);
  verifica('caso ' + caso.id + ': calcular() nunca retorna NaN/Infinity/≤0',
    resultados.every((r) => Number.isFinite(r.valor) && r.valor > 0 || (r.tipo === 'direto' && Number.isFinite(r.valor))),
    resultados.map((r) => r.chave + '=' + r.valor).join(', '));

  resultados.forEach((r) => {
    const cmp = compararResultado(r);
    verifica('caso ' + caso.id + ' (' + r.chave + '): premissas-padrão conferem com o livro',
      cmp.confere,
      r.tipo === 'direto' ? 'erro=' + (cmp.erroRelativo * 100).toFixed(1) + '%' : 'Δ=' + cmp.deltaDecadas + ' décadas, ordemCalc=' + cmp.ordemCalc + ' ordemLivro=' + cmp.ordemLivro);
  });
});

// --------------------------------------------------------
// CAPÍTULO 03: ordens de grandeza específicas da tabela da
// especificação (CAPITULO-01.md), batidas nos valores-padrão —
// tolerância de ±1 década (é o próprio invariante do capítulo,
// não igualdade exata: Fermi não promete o dígito, só a década).
// --------------------------------------------------------
function dentroDeUmaDecada(valor, ordemLivro) {
  return Math.abs(ordemGrandeza(valor) - ordemLivro) <= 1;
}
{
  const c11 = CASOS.find((c) => c.id === '1.1');
  const r11 = c11.calcular(valoresPadrao(c11))[0];
  verifica('1.1 Fios de cabelo: N ~ 10⁵ (±1 década)', dentroDeUmaDecada(r11.valor, esperados['1.1']), 'N=' + r11.valor.toExponential(2));

  const c13 = CASOS.find((c) => c.id === '1.3');
  const r13 = c13.calcular(valoresPadrao(c13));
  verifica('1.3 Dívida em notas: V ~ 10⁶ m³ (±1 década)', dentroDeUmaDecada(r13[0].valor, esperados['1.3'][0]), 'V=' + r13[0].valor.toExponential(2));

  const c14 = CASOS.find((c) => c.id === '1.4');
  const r14 = c14.calcular(valoresPadrao(c14))[0];
  verifica('1.4 Gotas de chuva: N ~ 10¹² (±1 década)', dentroDeUmaDecada(r14.valor, esperados['1.4']), 'N=' + r14.valor.toExponential(2));

  const c15 = CASOS.find((c) => c.id === '1.5');
  const r15 = c15.calcular(valoresPadrao(c15));
  verifica('1.5 Grãos de areia: N_g ~ 10¹⁶ (±1 década)', dentroDeUmaDecada(r15[0].valor, esperados['1.5'][0]), 'Ng=' + r15[0].valor.toExponential(2));

  const c18 = CASOS.find((c) => c.id === '1.8');
  const r18 = c18.calcular(valoresPadrao(c18));
  verifica('1.8 Matéria no universo: M ~ 10⁵² kg (±1 década)', dentroDeUmaDecada(r18[0].valor, esperados['1.8'][0]), 'M=' + r18[0].valor.toExponential(2));
  verifica('1.8 Matéria no universo: N ~ 10⁷⁹ (±1 década)', dentroDeUmaDecada(r18[1].valor, esperados['1.8'][1]), 'N=' + r18[1].valor.toExponential(2));

  const c19 = CASOS.find((c) => c.id === '1.9');
  const r19 = c19.calcular(valoresPadrao(c19))[0];
  verifica('1.9 População em 3000: P ~ 10¹⁶ (±1 década)', dentroDeUmaDecada(r19.valor, esperados['1.9']), 'P=' + r19.valor.toExponential(2));

  const c110 = CASOS.find((c) => c.id === '1.10');
  const r110 = c110.calcular(valoresPadrao(c110));
  const k = r110.find((r) => r.chave === 'k').valor, P = r110.find((r) => r.chave === 'P').valor;
  verifica('1.10 Último suspiro de César: ⟨k⟩ ≈ 1,7 (±15%)', Math.abs(k - 1.7) / 1.7 < 0.15, 'k=' + k.toFixed(3));
  verifica('1.10 Último suspiro de César: P ≈ 0,82 (±15%)', Math.abs(P - 0.82) / 0.82 < 0.15, 'P=' + P.toFixed(3));

  const c116 = CASOS.find((c) => c.id === '1.16');
  const r116 = c116.calcular(valoresPadrao(c116))[0];
  verifica('1.16 Areia de Arquimedes: N < 10⁵¹', r116.valor < 1e51, 'N=' + r116.valor.toExponential(2));
}

console.log(falhou ? '\nFALHOU' : '\nOK introducao-fermi.test.mjs — todos os 8 casos conferem');
if (falhou) process.exit(1);
