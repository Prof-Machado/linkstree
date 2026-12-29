/* ============================================================ */
/* projetil-circular.test.mjs — Autotestes do módulo Projétil/   */
/* Circular (FISICA-ESPEC.md §2). Rodar:                        */
/* node tests/projetil-circular.test.mjs                        */
/* ============================================================ */

import { fisica } from '../js/modulos/projetil-circular.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: PROJÉTIL — alcance de referência v0=20, θ=45°
// ================================================================
{
  const R = fisica.projAlcance(0, 0, 20, Math.PI / 4);
  verifica('Projétil R(v0=20,θ=45°)=40,77m', Math.abs(R - 40.77) < 0.05, `R = ${R.toFixed(3)} m`);
}

// ================================================================
// CAPÍTULO 02: PROJÉTIL — vx=0 o tempo todo em θ=90°
// ================================================================
{
  const thetaRad = Math.PI / 2;
  let pior = 0;
  for (let t = 0; t <= 3; t += 0.1) {
    const p = fisica.projPos(0, 0, 20, thetaRad, t);
    pior = Math.max(pior, Math.abs(p.vx));
  }
  verifica('Projétil vx=0 em θ=90° (todo t)', pior < 1e-9, `max|vx| = ${pior.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 03: CIRCULAR — período medido por cruzamento de ângulo
// ================================================================
{
  const r0 = 5, omega = 2;
  const Tesperado = fisica.circPeriodo(omega); // 2π/ω = 3,1416s
  verifica('Circular T(ω=2) fórmula = 3,1416s', Math.abs(Tesperado - 3.1416) < 0.0005, `T = ${Tesperado.toFixed(4)} s`);

  // mede o período simulando o cruzamento de θ=2π (dt pequeno, sem integrar — só amostra a posição fechada)
  const dt = 0.001;
  let t = 0, thetaAnterior = 0, Tmedido = NaN;
  while (t < Tesperado * 1.5 && Number.isNaN(Tmedido)) {
    t += dt;
    const p = fisica.circPos(r0, omega, 0, t);
    const thetaAtual = ((p.theta % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    if (thetaAtual < thetaAnterior) Tmedido = t; // cruzou 2π → voltou a 0
    thetaAnterior = thetaAtual;
  }
  const erroRel = Math.abs(Tmedido - Tesperado) / Tesperado;
  verifica('Circular T medido por cruzamento de ângulo', erroRel < 0.005, `T medido = ${Tmedido.toFixed(4)} s (erro ${(erroRel * 100).toFixed(2)}%)`);
}

// ================================================================
// CAPÍTULO 04: CIRCULAR — ω=0 nunca gera NaN
// ================================================================
{
  const p = fisica.circPos(5, 0, 0, 10);
  const T = fisica.circPeriodo(0);
  const ac = fisica.circAcCentripeta(0, 5);
  verifica('Circular ω=0: posição sem NaN', !Number.isNaN(p.x) && !Number.isNaN(p.y) && !Number.isNaN(p.v), `x=${p.x}, y=${p.y}, v=${p.v}`);
  verifica('Circular ω=0: período = ∞ (não NaN)', T === Infinity, `T = ${T}`);
  verifica('Circular ω=0: a_c = 0', ac === 0, `a_c = ${ac}`);
}

// ================================================================
// CAPÍTULO 05: biblioteca interna — autoteste do próprio módulo
// ================================================================
{
  const r = fisica.autoteste();
  verifica('autoteste() do módulo roda sem lançar', typeof r === 'object', JSON.stringify({
    r1: r.r1.toFixed(2), vx90: r.vx90.toExponential(1), Tc: r.Tc.toFixed(4),
  }));
}

// ================================================================
// CAPÍTULO 06: energia conservada no projétil (invariante da tela)
// ================================================================
{
  const v0 = 15, y0 = 3, thetaRad = 0.6;
  const E0 = fisica.projEnergiaEspecifica(v0, y0);
  const tQueda = fisica.projTempoQueda(y0, v0, thetaRad);
  let piorErroRel = 0;
  for (let i = 0; i <= 10; i++) {
    const t = (tQueda * i) / 10;
    const p = fisica.projPos(0, y0, v0, thetaRad, t);
    const E = 0.5 * (p.vx * p.vx + p.vy * p.vy) + fisica.G * p.y;
    piorErroRel = Math.max(piorErroRel, Math.abs(E - E0) / Math.abs(E0));
  }
  verifica('Projétil: energia constante ao longo do voo', piorErroRel < 1e-3, `erro relativo = ${piorErroRel.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 07: ALVO MÓVEL — encontro exato pra qualquer v0 (caçador/macaco)
// ================================================================
{
  let pior = 0;
  for (const v0 of [3, 8, 15, 20, 39]) {
    pior = Math.max(pior, fisica.alvoMovelErro(18, 9, v0));
  }
  verifica('Alvo móvel: encontro exato p/ qualquer v0', pior < 1e-9, `pior |erro| = ${pior.toExponential(2)} m`);
}

// ================================================================
// CAPÍTULO 08: DOIS ÂNGULOS — discriminante>0 ⟺ ambos ângulos acertam
// ================================================================
{
  const v0 = 25, xt = 20, yt = 5;
  const sol = fisica.doisAngulosResolve(v0, xt, yt);
  verifica('Dois ângulos: discriminante>0 nesse alvo alcançável', sol.disc > 0, `disc = ${sol.disc.toFixed(3)}`);
  let piorErro = 0;
  sol.thetas.forEach((theta) => {
    piorErro = Math.max(piorErro, fisica.doisAngulosErroAcerto(v0, xt, yt, theta));
  });
  verifica('Dois ângulos: ambos acertam o alvo exatamente', piorErro < 1e-6, `pior |erro| = ${piorErro.toExponential(2)} m`);

  const semSolucao = fisica.doisAngulosResolve(5, 40, 5); // alvo fora de alcance p/ v0 baixo
  verifica('Dois ângulos: alvo fora de alcance → discriminante<0', semSolucao.disc < 0, `disc = ${semSolucao.disc.toFixed(3)}`);
}

// ================================================================
// CAPÍTULO 09: PARÁBOLA DE SEGURANÇA — sanidade da envoltória e do OP
// ================================================================
{
  const v0 = 20, Am = fisica.paraboladeSegurancaAm(v0);
  verifica('Parábola de segurança: Am=v0²/g', Math.abs(Am - v0 * v0 / fisica.G) < 1e-9, `Am = ${Am.toFixed(3)} m`);
  verifica('Parábola de segurança: topo em x=0 é Am/2', Math.abs(fisica.paraboladeSeguranca(0, v0) - Am / 2) < 1e-9, `y(0) = ${fisica.paraboladeSeguranca(0, v0).toFixed(3)} m`);
  verifica('Parábola de segurança: toca 0 em x=Am (borda do alcance máximo)', Math.abs(fisica.paraboladeSeguranca(Am, v0)) < 1e-9, `y(Am) = ${fisica.paraboladeSeguranca(Am, v0).toExponential(2)} m`);
  const R = 10;
  verifica('OP (3.16): d=h → OP=R(1+√2)', Math.abs(fisica.paraboladeSegurancaOP(R, 5, 5) - R * (1 + Math.SQRT2)) < 1e-9, `OP = ${fisica.paraboladeSegurancaOP(R, 5, 5).toFixed(4)} m`);
  verifica('OP (3.16): sempre ≥ R (declive só aumenta o alcance)', fisica.paraboladeSegurancaOP(R, 3, 7) >= R, `OP = ${fisica.paraboladeSegurancaOP(R, 3, 7).toFixed(3)} m`);
}

// ================================================================
// CAPÍTULO 10: CIRCULAR → MCUV — Pitágoras exato e arco integrado × fechado
// ================================================================
{
  const r = 2, omega0 = 1, alpha = 1.5, t = 2;
  const omega = fisica.circOmega(omega0, alpha, t);
  const acc = fisica.mcuvAceleracoes(omega, alpha, r);
  verifica('MCUV: |a|=√(a_c²+a_t²) exato', Math.abs(acc.modulo - Math.hypot(acc.ac, acc.at)) < 1e-12, `|a| = ${acc.modulo.toFixed(4)}`);

  const theta0 = 0.3;
  const sInt = fisica.mcuvArco(r, omega0, alpha, t, 2000);
  const sFechado = r * (fisica.circTheta(theta0, omega0, alpha, t) - theta0);
  verifica('MCUV: arco integrado × r·Δθ fechado', Math.abs(sInt - sFechado) < 1e-6, `s_int=${sInt.toFixed(6)} s_fechado=${sFechado.toFixed(6)}`);

  const accVec = fisica.circAceleracaoVec(r, omega, alpha, fisica.circTheta(theta0, omega0, alpha, t));
  const magVec = Math.hypot(accVec.ax, accVec.ay);
  verifica('MCUV: vetor Cartesiano exato bate com Pitágoras', Math.abs(magVec - acc.modulo) < 1e-9, `|a_vec|=${magVec.toFixed(4)} |a|=${acc.modulo.toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 11: CIRCULAR → CORREIA — v=ω1r1=ω2r2 sempre
// ================================================================
{
  let pior = 0;
  for (const [omega1, r1, r2] of [[3, 0.5, 1], [10, 2, 4.5], [1, 5, 0.5]]) {
    const omega2 = fisica.correiaOmega2(omega1, r1, r2);
    pior = Math.max(pior, Math.abs(omega1 * r1 - omega2 * r2));
  }
  verifica('Correia: ω1r1=ω2r2 sempre', pior < 1e-9, `pior |erro| = ${pior.toExponential(2)} m/s`);
}

// ================================================================
// CAPÍTULO 12: CIRCULAR → RELÓGIO — ponteiros reais e alinhamento
// ================================================================
{
  const a0 = fisica.relogioAngulos(0);
  verifica('Relógio: meia-noite/meio-dia com os 3 ponteiros em 0°', a0.h === 0 && a0.m === 0 && a0.s === 0, `h=${a0.h} m=${a0.m} s=${a0.s}`);
  verifica('Relógio: alinhado (h×m) em t=0', fisica.relogioAlinhado(0, 1), `Δ = ${fisica.relogioDiferencaGraus(0).toFixed(3)}°`);
  verifica('Relógio: às 06:00 ponteiros opostos (Δ≈180°, não alinhado)', !fisica.relogioAlinhado(6 * 3600, 1), `Δ = ${fisica.relogioDiferencaGraus(6 * 3600).toFixed(2)}°`);
  verifica('Relógio: formata HH:MM:SS', fisica.relogioFormatoHMS(0) === '12:00:00', `fmt = ${fisica.relogioFormatoHMS(0)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
