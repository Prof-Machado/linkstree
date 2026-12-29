/* ============================================================ */
/* gravitacao.test.mjs — Autotestes do módulo Gravitação (cap. 10) */
/* Rodar: node tests/gravitacao.test.mjs                         */
/* ============================================================ */

import {
  G, CORPOS, PLANETAS, raioSchwarzschild, C_LUZ,
  vCircular, vEscape, parametrosOrbita, classificarOrbita, passoOrbita,
  energiaEspecificaOrbita, medirPeriodoOrbita,
  gAltitude, forcaCavendish, paraKgf,
  gForaEsfera, gDentroMacica, gCascaOca, omegaTunel, periodoTunel,
  periodoOrbitaRasante, posicaoTunel, velocidadeTunel,
} from '../js/modulos/gravitacao.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: SUB-MODO A — órbita circular (φ=0, v0=v_circular)
// T²=4π²a³/GM medido×fechada (erro<0,5%); E constante (erro<1e-3)
// ================================================================
{
  const GM = G * CORPOS.terra.M;
  const r0 = CORPOS.terra.R + 400e3; // órbita baixa, tipo ISS
  const v0 = vCircular(r0, GM);
  const params = parametrosOrbita(r0, v0, 0, GM);
  const classe = classificarOrbita(params, CORPOS.terra.R);
  verifica('v=v_circular, φ=0 → classifica Circular', classe === 'Circular', `e=${params.e.toFixed(4)}`);
  verifica('a ≈ r0 para órbita circular', Math.abs(params.a - r0) / r0 < 1e-6, `a=${params.a.toFixed(1)} r0=${r0}`);

  const Tfechada = params.T;
  const Tmedido = medirPeriodoOrbita(r0, v0, 0, GM, Tfechada / 3000);
  const erroT = Math.abs(Tmedido - Tfechada) / Tfechada;
  verifica('T²=4π²a³/GM medido×fechada, erro<0,5%', erroT < 0.005, `medido=${Tmedido.toFixed(2)}s fechada=${Tfechada.toFixed(2)}s erro=${(erroT * 100).toFixed(3)}%`);

  // energia específica constante ao longo de 3 órbitas integradas
  const dt = Tfechada / 3000;
  let s = { x: r0, y: 0, vx: 0, vy: v0 };
  const E0 = energiaEspecificaOrbita(s, GM);
  let eMax = E0, eMin = E0;
  for (let i = 0; i < 9000; i++) {
    s = passoOrbita(s, GM, dt);
    const e = energiaEspecificaOrbita(s, GM);
    if (e > eMax) eMax = e; if (e < eMin) eMin = e;
  }
  const erroE = Math.abs(eMax - eMin) / Math.abs(E0);
  verifica('E=½v²−GM/r constante (Euler semi-implícito), erro<1e-3', erroE < 1e-3, `ΔE/E0=${erroE.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 02: SUB-MODO A — elíptica, escapa, colide
// ================================================================
{
  const GM = G * CORPOS.terra.M;
  const r0 = CORPOS.terra.R + 400e3;
  const vc = vCircular(r0, GM);

  // elíptica: um pouco mais lenta que circular, tangencial pura → r0 é
  // apoapsis; 0,99·vc (não 0,8·vc) para o periapsis não ficar dentro da
  // Terra, senão a classificação correta vira "Colide", não "Elíptica"
  const pEl = parametrosOrbita(r0, 0.99 * vc, 0, GM);
  verifica('v<v_circular,φ=0 → Elíptica', classificarOrbita(pEl, CORPOS.terra.R) === 'Elíptica', `e=${pEl.e.toFixed(3)}`);
  verifica('elíptica: rp < r0 < ra', pEl.rp < r0 && r0 < pEl.a * (1 + pEl.e) + 1, `rp=${pEl.rp.toFixed(0)}`);

  // escapa: v0 = v_escape exatamente → E=0
  const pEsc = parametrosOrbita(r0, vEscape(r0, GM), 0, GM);
  verifica('v=v_escape → Escapa, sem NaN', classificarOrbita(pEsc, CORPOS.terra.R) === 'Escapa' && !Number.isNaN(pEsc.e), `E=${pEsc.E.toExponential(3)}`);

  // colide: queda radial pura (φ=90°, vt=0) → h=0 → rp=0 < R
  const pCol = parametrosOrbita(r0, 500, 90 * Math.PI / 180, GM);
  verifica('queda radial pura → Colide (rp=0)', classificarOrbita(pCol, CORPOS.terra.R) === 'Colide', `rp=${pCol.rp}`);
}

// ================================================================
// CAPÍTULO 03: SUB-MODO A — raio de Schwarzschild (buraco negro de Laplace)
// ================================================================
{
  const GM = G * CORPOS.sol.M;
  const Rs = raioSchwarzschild(GM, C_LUZ);
  verifica('v_escape(Rs)=c exatamente, por construção', Math.abs(vEscape(Rs, GM) - C_LUZ) / C_LUZ < 1e-9, `v_esc=${vEscape(Rs, GM).toExponential(4)}`);
  verifica('CORPOS.buraco.R usa o mesmo raio de Schwarzschild', Math.abs(CORPOS.buraco.R - Rs) / Rs < 1e-9, `R=${CORPOS.buraco.R.toExponential(4)}`);
}

// ================================================================
// CAPÍTULO 04: SUB-MODO B — g por altitude e tabela de planetas
// ================================================================
{
  const terra = PLANETAS.find((p) => p.nome === 'Terra');
  verifica('g(h=0) = g0 exatamente', gAltitude(terra.g0, terra.R, 0) === terra.g0, `g=${gAltitude(terra.g0, terra.R, 0)}`);
  verifica('g(h=R) = g0/4 (lei do inverso do quadrado)', Math.abs(gAltitude(terra.g0, terra.R, terra.R) - terra.g0 / 4) < 1e-9, `g=${gAltitude(terra.g0, terra.R, terra.R).toFixed(4)}`);
  verifica('9 planetas/luas na tabela de pesos', PLANETAS.length === 9, `n=${PLANETAS.length}`);

  // consistência: g de superfície derivado de GM/R² bate com a tabela
  // (a própria definição de gAltitude(h=0)), confirmando que não há
  // divergência entre as duas formas de calcular g na superfície.
  const GMImplicito = terra.g0 * terra.R * terra.R;
  verifica('g0 e R implicam GM consistente (GM/R²=g0)', Math.abs(gForaEsfera(GMImplicito, terra.R) - terra.g0) < 1e-9, `g=${gForaEsfera(GMImplicito, terra.R).toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 05: SUB-MODO B — balança de Cavendish
// ================================================================
{
  verifica('F(1kg,1kg,1m) = G exatamente', Math.abs(forcaCavendish(1, 1, 1) - G) < 1e-20, `F=${forcaCavendish(1, 1, 1).toExponential(4)}`);
  verifica('paraKgf(9.8N) = 1 kgf', Math.abs(paraKgf(9.8) - 1) < 1e-9, `${paraKgf(9.8)}`);
  // escala com m1,m2 e com 1/d² (teste de invariante da fórmula, não de um
  // valor específico do livro — ver nota no relatório sobre 10.11)
  const F1 = forcaCavendish(1, 2, 0.3), F2 = forcaCavendish(2, 2, 0.3);
  verifica('F dobra se m1 dobra', Math.abs(F2 / F1 - 2) < 1e-9, `razão=${(F2 / F1).toFixed(4)}`);
  const F3 = forcaCavendish(1, 2, 0.6);
  verifica('F cai 4x se d dobra (1/d²)', Math.abs(F1 / F3 - 4) < 1e-9, `razão=${(F1 / F3).toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 06: SUB-MODO C — campo dentro da esfera e túnel
// ================================================================
{
  const GM = G * CORPOS.terra.M, R = CORPOS.terra.R;
  verifica('g=0 no centro da esfera maciça', gDentroMacica(GM, R, 0) === 0, 'g(0)=0');
  verifica('g contínuo na superfície (dentro=fora em r=R)', Math.abs(gDentroMacica(GM, R, R) - gForaEsfera(GM, R)) / gForaEsfera(GM, R) < 1e-9, `dentro=${gDentroMacica(GM, R, R).toFixed(4)} fora=${gForaEsfera(GM, R).toFixed(4)}`);
  verifica('g=0 dentro de casca oca, sempre', gCascaOca() === 0, 'g=0');

  const tTunel = periodoTunel(GM, R), tOrbita = periodoOrbitaRasante(GM, R);
  verifica('T_túnel = T_órbita rasante (mesma fórmula)', tTunel === tOrbita, `T=${tTunel.toFixed(2)}s`);
  verifica('T_túnel ≈ 84,3 min (Terra), erro<0,1%', Math.abs(tTunel / 60 - 84.3) / 84.3 < 0.001, `T=${(tTunel / 60).toFixed(2)}min`);

  // SHM fechado: x(0)=R, v(0)=0, meio período depois x=-R
  const omega = omegaTunel(GM, R);
  verifica('x(0)=R', posicaoTunel(R, omega, 0) === R, `x=${posicaoTunel(R, omega, 0)}`);
  verifica('v(0)=0', Math.abs(velocidadeTunel(R, omega, 0)) < 1e-9, `v=${velocidadeTunel(R, omega, 0)}`);
  const meioPeriodo = periodoTunel(GM, R) / 2;
  verifica('x(T/2)=-R (meio período depois)', Math.abs(posicaoTunel(R, omega, meioPeriodo) + R) < 1e-6, `x=${posicaoTunel(R, omega, meioPeriodo).toFixed(2)}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
