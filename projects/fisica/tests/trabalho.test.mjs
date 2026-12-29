// ============================================================
// Autoteste do módulo Trabalho (node --check ok): roda com
// `node tests/trabalho.test.mjs`. Casos exatos dos trapézios do
// preset "do gráfico" (6.7) + invariante W_área=ΔEc medido por Euler.
// ============================================================
'use strict';

import {
  avaliarF,
  cruzamentosDeSinal,
  trabalho,
  passoEuler,
  energiaCinetica,
  potencia,
  presetConstante,
  presetElastica,
  presetGrafico,
  autoteste,
} from '../js/modulos/trabalho.js';

let falhas = 0;

function verifica(nome, ok, detalhe) {
  if (ok) {
    console.log('OK  ' + nome);
  } else {
    falhas++;
    console.log('FALHOU  ' + nome + ' — ' + detalhe);
  }
}

// --------------------------------------------------------
// CAPÍTULO 01: F(x) nos pontos e nos trechos lineares do preset 6.7
// --------------------------------------------------------
{
  const g = presetGrafico();
  verifica('F(1)=-2 (patamar inicial)', Math.abs(avaliarF(g, 1) - -2) < 1e-9, 'deu ' + avaliarF(g, 1));
  verifica('F(3)=0 (meio da rampa 2→4)', Math.abs(avaliarF(g, 3) - 0) < 1e-9, 'deu ' + avaliarF(g, 3));
  verifica('F(5)=2 (patamar 4-6)', Math.abs(avaliarF(g, 5) - 2) < 1e-9, 'deu ' + avaliarF(g, 5));
  verifica('F(6.5)=1 (meio da rampa 6→7)', Math.abs(avaliarF(g, 6.5) - 1) < 1e-9, 'deu ' + avaliarF(g, 6.5));
  verifica('F fora do domínio satura na extremidade', avaliarF(g, -5) === -2 && avaliarF(g, 50) === 0, 'extremos');
}

// --------------------------------------------------------
// CAPÍTULO 02: trabalho exato por trapézios nos marcos de 6.7
// --------------------------------------------------------
{
  const g = presetGrafico();
  verifica('W(0→2)=-4J (patamar -2N × 2m)', Math.abs(trabalho(g, 0, 2) - -4) < 1e-9, 'deu ' + trabalho(g, 0, 2));
  verifica('W(2→4)=0J (rampa simétrica -2→+2)', Math.abs(trabalho(g, 2, 4) - 0) < 1e-9, 'deu ' + trabalho(g, 2, 4));
  verifica('W(4→6)=4J (patamar +2N × 2m)', Math.abs(trabalho(g, 4, 6) - 4) < 1e-9, 'deu ' + trabalho(g, 4, 6));
  verifica('W(6→7)=1J (rampa +2→0, trapézio)', Math.abs(trabalho(g, 6, 7) - 1) < 1e-9, 'deu ' + trabalho(g, 6, 7));
  verifica('W(0→7)=1J (soma dos trechos)', Math.abs(trabalho(g, 0, 7) - 1) < 1e-9, 'deu ' + trabalho(g, 0, 7));
  verifica('W(x→x)=0 sempre', trabalho(g, 3, 3) === 0, 'deu ' + trabalho(g, 3, 3));
  verifica('W(2→0)=-W(0→2) (sentido inverte o sinal)', Math.abs(trabalho(g, 2, 0) + trabalho(g, 0, 2)) < 1e-9, 'deu ' + trabalho(g, 2, 0));
}

// --------------------------------------------------------
// CAPÍTULO 03: elástica F=-kx — trabalho exato de ida e volta
// --------------------------------------------------------
{
  const k = 2, e = presetElastica(k);
  verifica('elástica: F(x)=-kx em x=2', Math.abs(avaliarF(e, 2) - -2 * k) < 1e-9, 'deu ' + avaliarF(e, 2));
  // W(0→a) de uma mola = -½k a² (integral exata de -kx)
  const a = 3;
  const wEsperado = -0.5 * k * a * a;
  verifica('elástica: W(0→3)=-½k·3²', Math.abs(trabalho(e, 0, a) - wEsperado) < 1e-6, 'esperado ' + wEsperado + ' deu ' + trabalho(e, 0, a));
  verifica('elástica: W(-a→a)=0 (simétrico em torno da origem)', Math.abs(trabalho(e, -a, a)) < 1e-9, 'deu ' + trabalho(e, -a, a));
}

// --------------------------------------------------------
// CAPÍTULO 04: cruzamento de sinal (marcador do eixo) do preset 6.7
// --------------------------------------------------------
{
  const g = presetGrafico();
  const cruz = cruzamentosDeSinal(g);
  verifica('preset "do gráfico" cruza zero só em x=3', cruz.length === 1 && Math.abs(cruz[0] - 3) < 1e-9, JSON.stringify(cruz));
}

// --------------------------------------------------------
// CAPÍTULO 05: Euler semi-implícito — F constante dá ΔEc≈W (dt pequeno)
// --------------------------------------------------------
{
  const c = presetConstante(); // F=3N constante, 0 a 8m
  const m = 2, dt = 0.0005;
  let estado = { x: 0, v: 0 };
  for (let i = 0; i < 20000 && estado.x < 6; i++) estado = passoEuler(estado, c, m, dt);
  const W = trabalho(c, 0, estado.x);
  const dEc = energiaCinetica(m, estado.v) - energiaCinetica(m, 0);
  const erroRel = Math.abs(W - dEc) / Math.abs(dEc);
  verifica('F constante: W_área=ΔEc medido (erro<1%)', erroRel < 0.01, 'W=' + W + ' ΔEc=' + dEc + ' erro=' + erroRel);
}

// --------------------------------------------------------
// CAPÍTULO 06: invariante completo com preset "do gráfico" (caso real da tela)
// --------------------------------------------------------
{
  const g = presetGrafico();
  const m = 1, v0 = 1.5, dt = 0.0005;
  let estado = { x: 0, v: v0 };
  let piorErro = 0;
  for (let i = 0; i < 10000 && estado.x >= 0 && estado.x <= 7; i++) {
    estado = passoEuler(estado, g, m, dt);
    if (estado.x < 0 || estado.x > 7) break;
    const W = trabalho(g, 0, estado.x);
    const dEc = energiaCinetica(m, estado.v) - energiaCinetica(m, v0);
    const erroRel = Math.abs(W - dEc) / Math.max(1e-6, Math.abs(dEc), energiaCinetica(m, v0));
    piorErro = Math.max(piorErro, erroRel);
  }
  verifica('preset "do gráfico": invariante W_área=ΔEc (erro<1%) ao longo do percurso', piorErro < 0.01, 'pior erro=' + piorErro);
}

// --------------------------------------------------------
// CAPÍTULO 07: potência P=F·v
// --------------------------------------------------------
{
  verifica('P=F·v', Math.abs(potencia(4, 2.5) - 10) < 1e-9, 'deu ' + potencia(4, 2.5));
  verifica('P=0 quando v=0 (parado)', potencia(100, 0) === 0, 'deu ' + potencia(100, 0));
}

// --------------------------------------------------------
// CAPÍTULO 08: autoteste interno do módulo
// --------------------------------------------------------
{
  const r = autoteste();
  verifica('autoteste() interno do módulo', r.okTrechos && r.okInvariante && r.piorErro < 0.01, JSON.stringify({ okTrechos: r.okTrechos, okInvariante: r.okInvariante, piorErro: r.piorErro }));
}

if (falhas > 0) {
  console.log('\n' + falhas + ' teste(s) falharam.');
  process.exit(1);
} else {
  console.log('\nOK trabalho.test.mjs — todos os casos passaram.');
}
