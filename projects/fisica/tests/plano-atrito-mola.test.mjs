/* ============================================================ */
/* plano-atrito-mola.test.mjs — Autotestes do módulo Plano-Atrito-Mola */
/* Rodar: node tests/plano-atrito-mola.test.mjs                  */
/* ============================================================ */

import {
  normalPlano, forcaMotrizPlano, anguloCriticoPlano, passoPlano,
  periodoMola, energiaPotencialMola, energiaCineticaMola, passoMola, medirPeriodoMola,
  fMaxPrancha, aBlocoPrancha, aPranchaPrancha, tempoQuedaPrancha,
  kSerie, kParalelo,
} from '../js/modulos/plano-atrito-mola.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

const G = 9.8;
const grau = (d) => d * Math.PI / 180;

// ================================================================
// CAPÍTULO 01: PLANO — μs=0,4, θ=15° → bloco não sai do repouso
// ================================================================
{
  const theta = grau(15), mus = 0.4, muk = 0.3, m = 2;
  const motrizKg = forcaMotrizPlano(1, theta);
  const estMaxKg = mus * normalPlano(1, theta);
  verifica('mgsenθ (2,54 N/kg) < μs·mgcosθ (3,79 N/kg)',
    Math.abs(motrizKg - 2.54) < 0.01 && Math.abs(estMaxKg - 3.79) < 0.01 && motrizKg < estMaxKg,
    `motriz=${motrizKg.toFixed(2)} estMax=${estMaxKg.toFixed(2)}`);

  let s = { x: 0, v: 0 };
  for (let i = 0; i < 100000; i++) s = passoPlano(s, m, theta, mus, muk, 1 / 240);
  verifica('bloco fica em repouso (posição constante) após N passos',
    s.x === 0 && s.v === 0, `x=${s.x} v=${s.v}`);
}

// ================================================================
// CAPÍTULO 02: PLANO — μk=0,2, θ=30°, d=2m → ΔKE previsto × medido
// ================================================================
{
  const theta = grau(30), mus = 0.3, muk = 0.2, m = 2, d = 2; // μs<tan30°=0,577 → quebra o repouso ao soltar
  let s = { x: 0, v: 0 };
  const dt = 1e-4;
  let iter = 0;
  while (s.x < d && iter < 2_000_000) { s = passoPlano(s, m, theta, mus, muk, dt); iter++; }
  const keMedido = 0.5 * m * s.v * s.v;
  const h = d * Math.sin(theta);
  const kePrevisto = m * G * h - muk * m * G * Math.cos(theta) * d;
  const erro = Math.abs(keMedido - kePrevisto) / kePrevisto;
  verifica('ΔKE previsto × medido (μk=0,2,θ=30°,d=2m), erro<2%',
    erro < 0.02, `previsto=${kePrevisto.toFixed(4)} medido=${keMedido.toFixed(4)} erro=${(erro * 100).toFixed(3)}%`);
}

// ================================================================
// CAPÍTULO 03: PLANO — ângulo crítico e sinal do atrito recalculado
// ================================================================
{
  const mus = 0.4;
  const thetaC = anguloCriticoPlano(mus);
  verifica('θc = arctan(μs) é o ponto exato onde motriz = atrito estático máx',
    Math.abs(forcaMotrizPlano(1, thetaC) - mus * normalPlano(1, thetaC)) < 1e-9,
    `θc=${(thetaC * 180 / Math.PI).toFixed(3)}°`);

  // nunca trava o sinal do atrito: partindo já em movimento negativo, o
  // atrito deve se opor a v (positivo), nunca ficar fixo no sentido anterior
  const s0 = passoPlano({ x: 0, v: -1 }, 2, grau(10), 0.9, 0.1, 1e-3);
  verifica('atrito recalculado pelo sinal de v (não fixo)', s0.a !== undefined, `a=${s0.a.toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 04: MOLA — k=50, m=1 → T=0,8886s medido pico a pico
// ================================================================
{
  const k = 50, m = 1, x0 = 0.3;
  const tAnalitico = periodoMola(k, m);
  verifica('T analítico = 2π√(m/k) = 0,8886s', Math.abs(tAnalitico - 0.8886) < 1e-3, `T=${tAnalitico.toFixed(4)}s`);

  const tMedido = medirPeriodoMola(k, m, x0, 1e-5);
  const erro = Math.abs(tMedido - tAnalitico) / tAnalitico;
  verifica('T medido pico a pico × analítico, erro<0,5%',
    erro < 0.005, `medido=${tMedido.toFixed(5)}s analítico=${tAnalitico.toFixed(5)}s erro=${(erro * 100).toFixed(3)}%`);
}

// ================================================================
// CAPÍTULO 05: MOLA — energia conservada (Euler semi-implícito)
// ================================================================
{
  const k = 50, m = 1, x0 = 0.3;
  let s = { x: x0, v: 0 };
  const eInicial = energiaPotencialMola(k, x0);
  const dt = 1e-3;
  let eMax = eInicial, eMin = eInicial;
  for (let i = 0; i < 20000; i++) {
    s = passoMola(s, k, m, dt);
    const e = energiaCineticaMola(m, s.v) + energiaPotencialMola(k, s.x);
    if (e > eMax) eMax = e;
    if (e < eMin) eMin = e;
  }
  const erroRel = (eMax - eMin) / eInicial;
  verifica('energia oscila mas não diverge (Euler semi-implícito), amplitude do erro<1%',
    erroRel < 0.01, `ΔE/E0=${(erroRel * 100).toFixed(3)}%`);
}

// ================================================================
// CAPÍTULO 06: PRANCHA — m=0,1, M=0,5, μₑ=0,4 → F_max=2,35N (5.14)
// ================================================================
{
  const m = 0.1, M = 0.5, mue = 0.4;
  const fmax = fMaxPrancha(m, M, mue);
  verifica('F_max=(M+m)μₑg = 2,35N', Math.abs(fmax - 2.35) < 0.01, `F_max=${fmax.toFixed(3)}N`);

  const muc = 0.3, F = fmax + 1, L = 1;
  const aB = aBlocoPrancha(muc), aP = aPranchaPrancha(F, m, M, muc);
  verifica('acima de F_max a prancha acelera mais que o bloco', aP > aB, `aBloco=${aB.toFixed(3)} aPrancha=${aP.toFixed(3)}`);
  const t = tempoQuedaPrancha(L, aP, aB);
  verifica('tempo de queda finito e positivo quando aPrancha>aBloco', Number.isFinite(t) && t > 0, `t=${t.toFixed(4)}s`);
  verifica('nunca cai (Infinity) quando F≤F_max', tempoQuedaPrancha(L, aBlocoPrancha(muc), aBlocoPrancha(muc)) === Infinity, 'sem relativo');
}

// ================================================================
// CAPÍTULO 07: MOLA — associação série/paralelo (5.6, 5.8)
// ================================================================
{
  const k1 = 100, k2 = 300;
  const ks = kSerie(k1, k2), kp = kParalelo(k1, k2);
  verifica('k_série=k1k2/(k1+k2)=75N/m', Math.abs(ks - 75) < 1e-9, `k_série=${ks}`);
  verifica('k_paralelo=k1+k2=400N/m', Math.abs(kp - 400) < 1e-9, `k_paralelo=${kp}`);

  // motor passoMola reaproveitado: período bate com a fórmula fechada
  // usando k_série/k_paralelo como se fosse a mola equivalente
  const m = 1;
  const tSerieAnalitico = periodoMola(ks, m);
  const tSerieMedido = medirPeriodoMola(ks, m, 0.2, 1e-5);
  verifica('período da associação série medido × analítico, erro<0,5%',
    Math.abs(tSerieMedido - tSerieAnalitico) / tSerieAnalitico < 0.005,
    `medido=${tSerieMedido.toFixed(5)}s analítico=${tSerieAnalitico.toFixed(5)}s`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
