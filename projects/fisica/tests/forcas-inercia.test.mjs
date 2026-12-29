/* ============================================================ */
/* forcas-inercia.test.mjs — Autotestes do módulo Forças de Inércia */
/* Rodar: node tests/forcas-inercia.test.mjs                      */
/* ============================================================ */

import {
  normalElevador, xEqMolaCarrinho, deslizaCaixote, aRelCaixote, aMinCunha, anguloPendulo,
  rotacionar, pontoChaoParaDisco, velocidadeDisco, forcaCentrifuga, forcaCoriolis,
  alturaBalde, deflexaoPrumo, forcaCoriolisTerra, raioCoriolisTerra, OMEGA_TERRA, R_TERRA,
} from '../js/modulos/forcas-inercia.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

const G = 9.8;
const grau = (d) => d * Math.PI / 180;

// ================================================================
// CAPÍTULO 01: ELEVADOR — N=m(g+a)
// ================================================================
{
  const m = 70, a = 2;
  const n = normalElevador(m, a);
  verifica('N=m(g+a), m=70,a=2 → 826N', Math.abs(n - 826) < 1e-9, `N=${n}`);

  // queda livre: a=-g → N=0 ("quase sem peso")
  const nQueda = normalElevador(80, -G);
  verifica('queda livre (a=-g) → N≈0', Math.abs(nQueda) < 1e-9, `N=${nQueda}`);

  // subindo acelerando (a>0) pesa mais; descendo acelerando (a<0, |a|<g) pesa menos
  verifica('a>0 → N>mg; a<0 (|a|<g) → N<mg',
    normalElevador(m, 3) > m * G && normalElevador(m, -3) < m * G, 'ok por construção algébrica');
}

// ================================================================
// CAPÍTULO 02: CARRINHO — mola, caixote, cunha
// ================================================================
{
  const xEq = xEqMolaCarrinho(2, 4, 50);
  verifica('x_eq = mA/k', Math.abs(xEq - 2 * 4 / 50) < 1e-12, `x_eq=${xEq}`);

  verifica('caixote desliza se A>μs·g', deslizaCaixote(5, 0.3) === true && deslizaCaixote(2, 0.5) === false,
    `A=5,μs=0.3→desliza; A=2,μs=0.5→parado`);
  const aRel = aRelCaixote(5, 0.2);
  verifica('a_rel = A-μk·g', Math.abs(aRel - (5 - 0.2 * G)) < 1e-12, `a_rel=${aRel}`);

  const amin = aMinCunha(grau(30), 0.2);
  // fórmula fechada: A_min=g(tanθ+μ)/(1-μtanθ)
  const esperado = G * (Math.tan(grau(30)) + 0.2) / (1 - 0.2 * Math.tan(grau(30)));
  verifica('A_min cunha bate com a fórmula fechada', Math.abs(amin - esperado) < 1e-9, `A_min=${amin.toFixed(4)}`);

  verifica('β=arctan(A/g) cresce com A', anguloPendulo(5) > anguloPendulo(2) && anguloPendulo(0) === 0, 'ok');
}

// ================================================================
// CAPÍTULO 03: DISCO — trajetória reconstruída × rotação direta
// ================================================================
{
  const p0 = { x: 1, y: 0.5 };
  const v0 = { x: 0.8, y: -0.3 };
  const omega = 1.7;

  // reconstrói a trajetória no disco ponto a ponto e compara com a
  // rotação direta de cada ponto no chão — devem ser idênticas (mesma
  // fórmula usada duas vezes, mas aqui provamos a invariância física:
  // a norma ρ (distância ao centro) é preservada pela rotação)
  let erroMax = 0;
  for (let i = 0; i <= 50; i++) {
    const t = i * 0.05;
    const pChao = { x: p0.x + v0.x * t, y: p0.y + v0.y * t };
    const rhoChao = Math.hypot(pChao.x, pChao.y);
    const pDisco = pontoChaoParaDisco(pChao, omega, t);
    const rhoDisco = Math.hypot(pDisco.x, pDisco.y);
    erroMax = Math.max(erroMax, Math.abs(rhoChao - rhoDisco));

    // rotação direta equivalente via rotacionar(p,-ωt) deve bater exatamente
    const direto = rotacionar(pChao, -omega * t);
    erroMax = Math.max(erroMax, Math.abs(direto.x - pDisco.x), Math.abs(direto.y - pDisco.y));
  }
  verifica('trajetória no disco = rotação direta da trajetória no chão, erro<1e-9', erroMax < 1e-9, `erro=${erroMax.toExponential(2)}`);

  // ω=0: disco e chão coincidem sempre
  const pIgual = pontoChaoParaDisco({ x: 3, y: -2 }, 0, 5);
  verifica('ω=0 → disco coincide com o chão', Math.abs(pIgual.x - 3) < 1e-12 && Math.abs(pIgual.y + 2) < 1e-12, `p=${JSON.stringify(pIgual)}`);

  // centrífuga e Coriolis têm fórmulas corretas
  verifica('F_centrífuga = mω²ρ', Math.abs(forcaCentrifuga(2, 3, 1.5) - 2 * 9 * 1.5) < 1e-12, 'ok');
  const vDisco = { x: 1, y: 2 };
  const fCor = forcaCoriolis(1, 2, vDisco); // m=1,ω=2 → Fx=2mωvy=8, Fy=-2mωvx=-4
  verifica('F_coriolis=(2mωvy,-2mωvx)', Math.abs(fCor.x - 8) < 1e-12 && Math.abs(fCor.y - (-4)) < 1e-12, `F=${JSON.stringify(fCor)}`);

  // consistência de velocidadeDisco: com ω=0, v' = v (sem termo de transporte)
  const vZero = velocidadeDisco({ x: 1, y: 1 }, { x: 2, y: -1 }, 0, 1);
  verifica('ω=0 → v_disco = v_chão', Math.abs(vZero.x - 2) < 1e-12 && Math.abs(vZero.y + 1) < 1e-12, `v=${JSON.stringify(vZero)}`);
}

// ================================================================
// CAPÍTULO 04: BALDE E TERRA — z(ρ) e δ máximo em λ=45°
// ================================================================
{
  const z = alturaBalde(2, 1);
  verifica('z(ρ)=ω²ρ²/2g', Math.abs(z - (4 * 1) / (2 * G)) < 1e-12, `z=${z}`);

  // δ(λ)=ω²R sen2λ/2g — varre λ de 1° a 89° e confirma o pico em 45°
  let melhorLat = 0, melhorDelta = -1;
  for (let lat = 1; lat <= 89; lat++) {
    const d = deflexaoPrumo(OMEGA_TERRA, R_TERRA, grau(lat));
    if (d > melhorDelta) { melhorDelta = d; melhorLat = lat; }
  }
  verifica('δ máximo em λ=45°', melhorLat === 45, `λ_max=${melhorLat}°`);

  const fcor = forcaCoriolisTerra(1, OMEGA_TERRA, 10, grau(45));
  verifica('F_coriolis/m = 2ωv·senλ > 0', fcor > 0 && Math.abs(fcor - 2 * OMEGA_TERRA * 10 * Math.sin(grau(45))) < 1e-15, `F/m=${fcor}`);
  const r = raioCoriolisTerra(10, OMEGA_TERRA, grau(45));
  verifica('r = v/(2ωsenλ) > 0 e finito', r > 0 && isFinite(r), `r=${r.toExponential(2)}m`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
