// ============================================================
// Autoteste do módulo Energia Potencial (node --check ok): roda com
// `node tests/energia-potencial.test.mjs`. Casos da seção "Diagrama de
// Energia Potencial" de CAPITULO-07.md + invariante de energia.
// ============================================================
'use strict';

import {
  potencialMola, dUdxMola,
  potencialInclinado, dUdxInclinado,
  potencialDuplo, dUdxDuplo,
  potencialPontos,
  derivadaCentral, segundaDerivada,
  raizesPorVarredura,
  classificarEquilibrio,
  encontrarEquilibrios,
  regioesAcessiveis, regiaoContendo,
  passoEuler, energiaTotal,
  autoteste,
} from '../js/modulos/energia-potencial.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  if (ok) { console.log('OK  ' + nome); }
  else { falhas++; console.log('FALHOU  ' + nome + ' — ' + detalhe); }
}

// --------------------------------------------------------
// CAPÍTULO 01: potenciais fechados — valor e derivada em pontos conhecidos
// --------------------------------------------------------
{
  verifica('poço (mola) U(x0)=0', potencialMola(10, 2, 2) === 0, 'deu ' + potencialMola(10, 2, 2));
  verifica('poço (mola) dU/dx(x0)=0 (mínimo)', dUdxMola(10, 2, 2) === 0, 'deu ' + dUdxMola(10, 2, 2));
  verifica('poço (mola) U(3), k=10,x0=2 → 5', Math.abs(potencialMola(10, 2, 3) - 5) < 1e-9, 'deu ' + potencialMola(10, 2, 3));

  // inclinado: equilíbrio desloca pra x0+A/k
  const k = 10, x0 = 0, A = 5;
  const xEq = x0 + A / k;
  verifica('poço inclinado: equilíbrio em x0+A/k', Math.abs(dUdxInclinado(k, x0, A, xEq)) < 1e-9, 'dU/dx=' + dUdxInclinado(k, x0, A, xEq));

  // duplo simétrico (c=0): máximo instável em x=0, dU/dx=0
  verifica('poço duplo simétrico: dU/dx(0)=0', dUdxDuplo(0.1, 1, 0, 0) === 0, 'deu ' + dUdxDuplo(0.1, 1, 0, 0));
}

// --------------------------------------------------------
// CAPÍTULO 02: desenho livre (Catmull-Rom) — passa exatamente pelos pontos
// --------------------------------------------------------
{
  const pontos = [{ x: -6, u: 4 }, { x: -3, u: 1 }, { x: 0, u: 3 }, { x: 3, u: 0.5 }, { x: 6, u: 3.5 }];
  let okPassaPontos = true;
  pontos.forEach((p) => { if (Math.abs(potencialPontos(pontos, p.x) - p.u) > 1e-9) okPassaPontos = false; });
  verifica('curva por pontos passa exatamente pelos pontos de controle', okPassaPontos, 'falhou em algum ponto');
}

// --------------------------------------------------------
// CAPÍTULO 03/04: derivadas numéricas e busca de raízes
// --------------------------------------------------------
{
  const f = (x) => x * x - 4; // raízes em ±2
  const raizes = raizesPorVarredura(f, -6, 6, 400).sort((a, b) => a - b);
  verifica('raízesPorVarredura encontra ±2 de x²-4', raizes.length === 2 && Math.abs(raizes[0] + 2) < 1e-6 && Math.abs(raizes[1] - 2) < 1e-6, JSON.stringify(raizes));

  verifica('derivadaCentral de x² em x=3 ≈ 6', Math.abs(derivadaCentral((x) => x * x, 3) - 6) < 1e-3, 'deu ' + derivadaCentral((x) => x * x, 3));
  verifica('segundaDerivada de x² ≈ 2 (constante)', Math.abs(segundaDerivada((x) => x * x, 3) - 2) < 1e-3, 'deu ' + segundaDerivada((x) => x * x, 3));

  verifica('classificarEquilibrio: concavidade>0 é estável', classificarEquilibrio(5) === 'estavel', '');
  verifica('classificarEquilibrio: concavidade<0 é instável', classificarEquilibrio(-5) === 'instavel', '');
}

// --------------------------------------------------------
// CAPÍTULO 05: equilíbrios do poço duplo simétrico — 2 mínimos
// estáveis em ±√(b/2a) e 1 máximo instável em x=0 (c=0)
// --------------------------------------------------------
{
  const a = 0.1, b = 1;
  const eqs = encontrarEquilibrios((x) => potencialDuplo(a, b, 0, x), (x) => dUdxDuplo(a, b, 0, x), -6, 6, 600);
  const xEq = Math.sqrt(b / (2 * a));
  const estaveis = eqs.filter((e) => e.tipo === 'estavel');
  const instaveis = eqs.filter((e) => e.tipo === 'instavel');
  verifica('poço duplo simétrico: 2 mínimos estáveis, 1 máximo instável', estaveis.length === 2 && instaveis.length === 1, JSON.stringify(eqs));
  verifica('mínimos em ±√(b/2a)', estaveis.every((e) => Math.abs(Math.abs(e.x) - xEq) < 0.02), JSON.stringify(estaveis));
  verifica('máximo instável em x=0', Math.abs(instaveis[0].x) < 0.02, JSON.stringify(instaveis));
}

// --------------------------------------------------------
// CAPÍTULO 06: regiões acessíveis — poço (mola) com E=5, k=10 →
// região fechada [-1,1] (U(x)=E em x=±√(2E/k))
// --------------------------------------------------------
{
  const k = 10, E = 5;
  const regs = regioesAcessiveis((x) => potencialMola(k, 0, x), -6, 6, E, 600);
  const raizEsperada = Math.sqrt(2 * E / k);
  verifica('poço (mola): uma única região fechada', regs.length === 1 && !regs[0].aberta && !regs[0].abertaDir, JSON.stringify(regs));
  verifica('região = [-√(2E/k), √(2E/k)]', Math.abs(regs[0].a + raizEsperada) < 0.02 && Math.abs(regs[0].b - raizEsperada) < 0.02, JSON.stringify(regs));

  const dentro = regiaoContendo(regs, 0.5);
  const fora = regiaoContendo(regs, 3);
  verifica('regiaoContendo: x=0,5 dentro, x=3 fora', dentro !== null && fora === null, 'dentro=' + JSON.stringify(dentro) + ' fora=' + JSON.stringify(fora));

  // U(x0)>E não deve aparecer em nenhuma região acessível (trava o arrasto na tela)
  verifica('x0 fora do alcance não pertence a nenhuma região', regiaoContendo(regs, 4) === null, '');
}

// --------------------------------------------------------
// CAPÍTULO 07: Euler semi-implícito — energia conservada no poço
// (mola), erro relativo decrescendo com dt menor (convergência)
// --------------------------------------------------------
{
  const k = 10, m = 1;
  function erro(dt, nPassos) {
    let x = 2, v = 0;
    const E0 = energiaTotal(m, v, potencialMola(k, 0, x));
    let maior = 0;
    for (let i = 0; i < nPassos; i++) {
      const r = passoEuler(x, v, m, (xx) => dUdxMola(k, 0, xx), dt);
      x = r.x; v = r.v;
      const e = Math.abs(energiaTotal(m, v, potencialMola(k, 0, x)) - E0);
      if (e > maior) maior = e;
    }
    return maior;
  }
  const e1 = erro(1e-4, 20000);
  const e2 = erro(1e-5, 200000);
  verifica('erro de energia cai com dt menor (convergência do método)', e2 < e1, 'e(1e-4)=' + e1 + ' e(1e-5)=' + e2);
}

// --------------------------------------------------------
// CAPÍTULO 08: autoteste interno do módulo — invariante <1e-6 nos
// presets fechados (mola e poço duplo), consistente com a espec
// --------------------------------------------------------
{
  const r = autoteste();
  verifica('autoteste(): erro do poço (mola) <1e-6', r.errMola < 1e-6, 'deu ' + r.errMola);
  verifica('autoteste(): erro do poço duplo <1e-6', r.errDuplo < 1e-6, 'deu ' + r.errDuplo);
}

if (falhas > 0) {
  console.log('\n' + falhas + ' teste(s) falharam.');
  process.exit(1);
} else {
  console.log('\nOK energia-potencial.test.mjs — todos os casos passaram.');
}
