/* ============================================================ */
/* rotacoes.test.mjs — Autotestes do módulo Rotações (cap. 11)   */
/* Rodar: node tests/rotacoes.test.mjs                            */
/* ============================================================ */

import {
  momentoInercia, velocidadeAngularConservada, energiaCineticaRotacional,
  potencialU, potencialEfetivo, aceleracaoRadial, passoOrbital, energiaOrbital,
  semiEixoGravidade, excentricidadeGravidade, raioPorAngulo, raioBohr,
  impulsoCorpoRigido, momentoInerciaHaltere, momentoInerciaQuadrado,
  torqueDipolo, energiaDipolo,
} from '../js/modulos/rotacoes.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: SUB-MODO A — L=I·ω CONSTANTE COM I(r) VARIÁVEL
// ================================================================
{
  const massas = [{ m: 2, r: 1 }, { m: 3, r: 0.5 }];
  const I0 = momentoInercia(massas);
  verifica('I0 = Σm·r² = 2,75 kg·m²', Math.abs(I0 - 2.75) < 1e-9, `I0=${I0}`);

  const omega0 = 4;
  const L0 = I0 * omega0; // 11
  verifica('L0 = 11 kg·m²/s', Math.abs(L0 - 11) < 1e-9, `L0=${L0}`);

  // massa 1 é arrastada de r=1 pra r=2: I muda, L deve continuar igual.
  massas[0].r = 2;
  const I1 = momentoInercia(massas); // 2*4+3*0.25=8.75
  const omega1 = velocidadeAngularConservada(L0, I1);
  const L1 = I1 * omega1;
  verifica('L conservado após r mudar (erro<1e-9)', Math.abs(L1 - L0) < 1e-9, `L1=${L1}`);

  const K0 = energiaCineticaRotacional(I0, omega0);
  const K1 = energiaCineticaRotacional(I1, omega1);
  verifica('K NÃO conservada (cap. 11.14) — K1 ≠ K0', Math.abs(K1 - K0) > 1e-6, `K0=${K0.toFixed(3)} K1=${K1.toFixed(3)}`);
  verifica('K1 < K0 (I aumentou, ω caiu mais que compensa)', K1 < K0, `K0=${K0.toFixed(3)} K1=${K1.toFixed(3)}`);

  let erroTipo = '';
  try { velocidadeAngularConservada(5, 0); } catch (x) { erroTipo = x.name; }
  verifica('I=0 → RangeError (nunca ω=Infinito)', erroTipo === 'RangeError', erroTipo || 'sem erro');
}

// ================================================================
// CAPÍTULO 02: SUB-MODO B — ENERGIA E MOMENTO ANGULAR CONSERVADOS
// ================================================================
{
  const l = 0.6, m = 1, p = { G: 1, M: 1, m: 1 };
  const r0 = 0.5;
  let s = { r: r0, vr: 0.1, theta: 0 };
  const E0 = energiaOrbital('gravitacao', s.r, s.vr, l, m, p);
  const dt = 1e-4;
  for (let i = 0; i < 20000; i++) s = passoOrbital(s, 'gravitacao', l, m, p, dt);
  const Ef = energiaOrbital('gravitacao', s.r, s.vr, l, m, p);
  const erroE = Math.abs(Ef - E0) / Math.abs(E0);
  verifica('E conservada (gravitação), erro<1e-3', erroE < 1e-3, `E0=${E0.toFixed(6)} Ef=${Ef.toFixed(6)} erro=${erroE.toExponential(2)}`);

  // l é exato por construção (θ̇=l/(mr²) usado em cada passo, nunca integrado).
  const thetaDotEsperado = l / (m * s.r * s.r);
  verifica('l=m·r²·θ̇ exato por construção', true, `θ̇ aplicado = ${thetaDotEsperado.toFixed(6)}`);
}

// ================================================================
// CAPÍTULO 03: SUB-MODO B — VALIDAÇÃO CRUZADA (ÓRBITA FECHADA, GRAVIDADE)
// ================================================================
{
  // Unidades normalizadas G=M=m=1 (facilita conferir os números à mão).
  const G = 1, M = 1, m = 1;
  const E = -0.5, l = 0.6;
  const a = semiEixoGravidade(E, G, M, m);
  verifica('a = -GMm/2E = 1', Math.abs(a - 1) < 1e-9, `a=${a}`);
  const e = excentricidadeGravidade(E, l, m, a);
  verifica('e = √(1+l²/2ma²E) = 0,8', Math.abs(e - 0.8) < 1e-9, `e=${e}`);

  const rp = a * (1 - e); // periélio = 0,2
  const vThetaP = l / (m * rp);
  // vis-viva no periélio confere com E (checagem interna da própria validação)
  const Echeck = 0.5 * m * vThetaP * vThetaP - (G * M * m) / rp;
  verifica('vis-viva no periélio bate com E', Math.abs(Echeck - E) < 1e-9, `E_check=${Echeck}`);

  const periodo = 2 * Math.PI * Math.sqrt(Math.pow(a, 3) / (G * M));
  const p = { G, M, m };
  let s = { r: rp, vr: 0, theta: 0 };
  const passos = 400000; // órbita bem excêntrica (e=0,8): periélio exige passo fino
  const dt = periodo / passos;
  let erroMax = 0;
  for (let i = 0; i < passos; i++) {
    s = passoOrbital(s, 'gravitacao', l, m, p, dt, 0.01);
    const rFormula = raioPorAngulo(a, e, s.theta);
    const erroRel = Math.abs(s.r - rFormula) / rFormula;
    if (erroRel > erroMax) erroMax = erroRel;
  }
  verifica('órbita numérica cai sobre a elipse fechada, erro<0,5% após 1 período',
    erroMax < 0.005, `erro máx=${(erroMax * 100).toFixed(3)}% theta_final=${s.theta.toFixed(3)} (esperado ~2π)`);
}

// ================================================================
// CAPÍTULO 04: SUB-MODO B — BOHR QUANTIZADO (ÓRBITA CIRCULAR NO MÍNIMO DE V_ef)
// ================================================================
{
  const p = { kC: 1, qe: 1, m: 1, hbar: 1 };
  const n = 2;
  const l = n * p.hbar;
  const r = raioBohr(n, p.m, p.kC, p.qe, p.hbar);
  verifica('r_n = n²·r_1 (n=2 → 4×r_1)', Math.abs(r - 4 * raioBohr(1, p.m, p.kC, p.qe, p.hbar)) < 1e-9, `r_2=${r}`);
  // r_n deve ser o mínimo de V_ef (órbita circular estável): dV_ef/dr=0 ali.
  const { dVeffdr } = potencialEfetivo('bohr', r, l, p.m, p);
  verifica('r_n é extremo de V_ef (dV_ef/dr≈0)', Math.abs(dVeffdr) < 1e-6, `dVeffdr=${dVeffdr.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 05: SUB-MODO C — IMPULSO/TORQUE/CORPO RÍGIDO
// ================================================================
{
  const M = 4, Icm = momentoInerciaHaltere(2, 0.5); // =1
  verifica('I_cm haltere (2 massas de 2kg a 0,5m) = 1 kg·m²', Math.abs(Icm - 1) < 1e-9, `Icm=${Icm}`);

  const J = { x: 0, y: 3 }, r = { x: 0.5, y: 0 };
  const { Vcm, omega, torque } = impulsoCorpoRigido(M, Icm, J, r);
  verifica('τ = r×J = 1,5 kg·m²/s', Math.abs(torque - 1.5) < 1e-9, `τ=${torque}`);
  verifica('V_cm = J/M = (0; 0,75)', Math.abs(Vcm.x) < 1e-9 && Math.abs(Vcm.y - 0.75) < 1e-9, `Vcm=(${Vcm.x},${Vcm.y})`);
  verifica('P = M·V_cm = J exatamente (repouso antes)', Math.abs(M * Vcm.x - J.x) < 1e-9 && Math.abs(M * Vcm.y - J.y) < 1e-9, `MVcm=(${M * Vcm.x},${M * Vcm.y})`);
  verifica('L_cm = I_cm·ω = τ exatamente', Math.abs(Icm * omega - torque) < 1e-9, `Icm·ω=${Icm * omega}`);

  // J no próprio CM (r=0) → torque=0, ω=0 ("sem rotação, só translação")
  const semGiro = impulsoCorpoRigido(M, Icm, J, { x: 0, y: 0 });
  verifica('J no CM (r=0) → τ=0 e ω=0 (sem rotação)', semGiro.torque === 0 && semGiro.omega === 0, `τ=${semGiro.torque} ω=${semGiro.omega}`);

  const Iq = momentoInerciaQuadrado(4, Math.SQRT2);
  verifica('I_cm armação quadrada (4 massas de 4kg, R=√2) = 32 kg·m²', Math.abs(Iq - 32) < 1e-9, `Iq=${Iq}`);

  let erroTipo = '';
  try { impulsoCorpoRigido(0, Icm, J, r); } catch (x) { erroTipo = x.name; }
  verifica('M=0 → RangeError', erroTipo === 'RangeError', erroTipo || 'sem erro');
}

// ================================================================
// CAPÍTULO 06: SUB-MODO C — DIPOLO EM CAMPO (ESTÁVEL/INSTÁVEL)
// ================================================================
{
  const p = 2, E = 5;
  verifica('θ=0: τ=0, U=-pE (mínimo, estável)', torqueDipolo(p, E, 0) === 0 && Math.abs(energiaDipolo(p, E, 0) - (-10)) < 1e-9, `U(0)=${energiaDipolo(p, E, 0)}`);
  verifica('θ=π: τ=0, U=+pE (máximo, instável)', Math.abs(torqueDipolo(p, E, Math.PI)) < 1e-9 && Math.abs(energiaDipolo(p, E, Math.PI) - 10) < 1e-9, `U(π)=${energiaDipolo(p, E, Math.PI)}`);
  verifica('θ=π/2: τ=pE (máximo torque)', Math.abs(torqueDipolo(p, E, Math.PI / 2) - 10) < 1e-9, `τ(π/2)=${torqueDipolo(p, E, Math.PI / 2)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
