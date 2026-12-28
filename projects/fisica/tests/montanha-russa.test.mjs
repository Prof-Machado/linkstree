// ============================================================
// Autoteste do módulo Montanha-russa (node --check ok): roda com
// `node tests/montanha-russa.test.mjs`. Casos exatos da seção 5 de
// FISICA-ESPEC.md + o invariante de energia sem atrito.
// ============================================================
'use strict';

import {
  alturaMinimaLoop,
  velocidadeTopoLoopQuadrado,
  avaliarLoop,
  normalTopoLoop,
  alturaPerfil,
  velocidadeEnergia,
  energiaMecanica,
  passoAtritoColina,
  autoteste,
} from '../js/modulos/montanha-russa.js';

const G = 9.8;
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
// CAPÍTULO 01: h_min do loop — R=5m, h_topo(base)=10m → h_min=22,5m
// --------------------------------------------------------
{
  const hMin = alturaMinimaLoop(10, 5);
  verifica('loop R=5,h_topo=10 → h_min=22,5m', Math.abs(hMin - 22.5) < 1e-9, 'deu ' + hMin);
}

// --------------------------------------------------------
// CAPÍTULO 02: h0=h_min → v_topo²=gR exato
// --------------------------------------------------------
{
  const v2 = velocidadeTopoLoopQuadrado(G, 22.5, 10, 5);
  verifica('h0=22,5m → v_topo²=gR exato', Math.abs(v2 - G * 5) < 1e-9, 'deu ' + v2 + ', esperado ' + (G * 5));
}

// --------------------------------------------------------
// CAPÍTULO 03: h0=20m → insuficiente, sem NaN
// --------------------------------------------------------
{
  const relato = avaliarLoop(G, 2, 20, 10, 5);
  const semNaN = !Number.isNaN(relato.v2Topo) && (relato.n === null || !Number.isNaN(relato.n));
  verifica('h0=20m → insuficiente sem NaN', relato.estado !== 'completa' && semNaN, JSON.stringify(relato));
}

// Caso extra: N<0 no topo deve mesmo ser reportado por normalTopoLoop (não oculto)
{
  const v2 = velocidadeTopoLoopQuadrado(G, 20, 10, 5); // = 0
  const n = normalTopoLoop(2, G, v2, 5);
  verifica('h0=20m dá v_topo²=0 e N=-mg (descolaria)', v2 === 0 && Math.abs(n - (-2 * G)) < 1e-9, 'v2=' + v2 + ' n=' + n);
}

// --------------------------------------------------------
// CAPÍTULO 04: sem atrito, energia na volta ao ponto inicial = E0 exato
// --------------------------------------------------------
{
  const m = 3, g = G, h0 = 12;
  const pontos = [{ x: 0, h: h0 }, { x: 8, h: 3 }, { x: 16, h: 0 }];
  const E0 = m * g * h0;
  // "ida": desce até x=16; "volta": sobe de novo até x=0 (mesma h0) —
  // com v=0 lá, energia mecânica tem de bater exatamente com E0.
  const hVolta = alturaPerfil(pontos, 0);
  const vVolta = velocidadeEnergia(g, h0, hVolta); // v=0 esperado (h0=h(0))
  const Efinal = energiaMecanica(m, g, hVolta, vVolta.v);
  verifica('sem atrito, energia ao voltar ao ponto inicial = E0 exato', Math.abs(Efinal - E0) < 1e-9, 'E0=' + E0 + ' Efinal=' + Efinal);

  // e ao longo de todo o percurso de descida (amostragem), E(x) = E0 sempre
  let okPercurso = true, maiorErro = 0;
  for (let x = 0; x <= 16; x += 0.4) {
    const hx = alturaPerfil(pontos, x);
    const r = velocidadeEnergia(g, h0, hx);
    if (!r.ok) continue;
    const E = energiaMecanica(m, g, hx, r.v);
    maiorErro = Math.max(maiorErro, Math.abs(E - E0));
    if (Math.abs(E - E0) > 1e-9) okPercurso = false;
  }
  verifica('energia constante ao longo do percurso (sem atrito)', okPercurso, 'maior erro=' + maiorErro);
}

// --------------------------------------------------------
// CAPÍTULO 04.1: COM ATRITO — carrinho sai do repouso (bug crítico
// corrigido: passoFisica usava KE=Etot-mgh(x), que em x=0 dá KE≡0 pra
// sempre) e a perda de energia bate com μmgΔx (trabalho do atrito numa
// rampa reta, independente do ângulo: F_atrito·ds = μmg·cosθ·(Δx/cosθ)).
// --------------------------------------------------------
{
  const m = 2, g = G, mu = 0.1; // tanθ=0,3 ≫ μ=0,1: bem acima do limiar de atrito estático
  const pontos = [{ x: 0, h: 30 }, { x: 100, h: 0 }];
  let estado = { x: 0, v: 0 };
  const dt = 0.001;
  for (let i = 0; i < 4000; i++) estado = passoAtritoColina(pontos, estado, g, mu, dt);
  verifica('com atrito, carrinho sai do repouso', estado.x > 1, 'x final=' + estado.x);

  const hIni = alturaPerfil(pontos, 0), hFim = alturaPerfil(pontos, estado.x);
  const E0 = energiaMecanica(m, g, hIni, 0);
  const Efim = energiaMecanica(m, g, hFim, estado.v);
  const perdaEsperada = mu * m * g * estado.x;
  const perdaReal = E0 - Efim;
  const erroRel = Math.abs(perdaReal - perdaEsperada) / perdaEsperada;
  verifica('perda de energia por atrito = μmgΔx (±1%)', erroRel < 0.01, 'esperado=' + perdaEsperada + ' real=' + perdaReal);
}

// --------------------------------------------------------
// CAPÍTULO 05: autoteste interno do módulo (console.assert agregando os casos acima)
// --------------------------------------------------------
{
  const r = autoteste();
  verifica('autoteste() interno do módulo', r.okEnergia && Math.abs(r.hMin - 22.5) < 1e-9, JSON.stringify(r));
}

if (falhas > 0) {
  console.log('\n' + falhas + ' teste(s) falharam.');
  process.exit(1);
} else {
  console.log('\nOK montanha-russa.test.mjs — todos os casos passaram.');
}
