/* ============================================================ */
/* portfolio-layout.test.mjs — Autoteste da física do layout do   */
/* Portfolio (js/portfolio.js, CAPÍTULO 04): mesma lógica da      */
/* mola de ancoragem + passo real do Sistema de N corpos, fora do */
/* navegador para poder rodar com `node`.                         */
/* Rodar: node tests/portfolio-layout.test.mjs                    */
/* ============================================================ */

import { Sistema } from '../projects/orbitas/js/physics.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

const PF_K = 14, PF_DAMP = 6, dt = 1 / 60;

/* Mesmo laço de CAPÍTULO 04: mola até a âncora, depois sistema.passo() (Verlet real) */
function passoLayout(sistema, anchors) {
  for (let i = 0; i < sistema.n; i++) {
    sistema.v[3 * i]     += (anchors[i][0] - sistema.x[3 * i])     * PF_K * dt - sistema.v[3 * i]     * PF_DAMP * dt;
    sistema.v[3 * i + 1] += (anchors[i][1] - sistema.x[3 * i + 1]) * PF_K * dt - sistema.v[3 * i + 1] * PF_DAMP * dt;
  }
  sistema.dt = dt;
  sistema.passo();
}

// ================================================================
// CAPÍTULO 01: G invertido repele dois cards que nascem sobrepostos
// ================================================================
{
  const s = new Sistema({ G: -3e7, eps: 15, dt, adaptativo: false, fusao: false });
  const anchors = [[100, 100], [112, 100]];               // âncoras de grade quase coincidentes
  anchors.forEach(([x, y]) => s.adicionar({ m: 1, R: 90, x: [x, y, 0], v: [0, 0, 0] }));
  const d0 = Math.hypot(s.x[3] - s.x[0], s.x[4] - s.x[1]);
  for (let k = 0; k < 90; k++) passoLayout(s, anchors);
  const d1 = Math.hypot(s.x[3] - s.x[0], s.x[4] - s.x[1]);
  verifica('repulsão afasta cards próximos', d1 > d0, `d0=${d0.toFixed(1)} → d1=${d1.toFixed(1)} px`);
}

// ================================================================
// CAPÍTULO 02: sem vizinhos por perto, a mola sozinha leva à âncora
// ================================================================
{
  const s = new Sistema({ G: -3e7, eps: 15, dt, adaptativo: false, fusao: false });
  const anchors = [[300, 300], [-3000, -3000]];            // o 2º corpo fica longe: não interfere
  s.adicionar({ m: 1, R: 90, x: [260, 260, 0], v: [0, 0, 0] });
  s.adicionar({ m: 1, R: 90, x: [...anchors[1], 0], v: [0, 0, 0] });
  for (let k = 0; k < 600; k++) passoLayout(s, anchors);   // 10 s: dá tempo de assentar
  const err = Math.hypot(s.x[0] - anchors[0][0], s.x[1] - anchors[0][1]);
  verifica('mola assenta na âncora de grade', err < 1, `erro final = ${err.toFixed(3)} px`);
}

// ================================================================
// CAPÍTULO 03: nunca produz posição não finita (trava de segurança da UI)
// ================================================================
{
  const s = new Sistema({ G: -3e7, eps: 15, dt, adaptativo: false, fusao: false });
  const anchors = [[0, 0], [1, 1], [2, 2]];
  anchors.forEach(([x, y]) => s.adicionar({ m: 1, R: 90, x: [x, y, 0], v: [0, 0, 0] }));
  for (let k = 0; k < 300; k++) passoLayout(s, anchors);
  const ok = Array.from(s.x.subarray(0, 3 * s.n)).every(Number.isFinite);
  verifica('posições finitas mesmo com âncoras quase coincidentes', ok, `n=${s.n}`);
}

console.log(falhas ? `\n${falhas} falha(s)` : '\nok — tudo passou');
process.exit(falhas ? 1 : 0);
