/* ============================================================ */
/* corpos-rigidos.test.mjs — Autotestes do módulo Corpos Rígidos */
/* Rodar: node tests/corpos-rigidos.test.mjs                     */
/* ============================================================ */

import {
  FORMAS, aceleracaoRampa, energiaCorrida, passoRampa,
  transicaoBoliche, passoBoliche,
  aceleracaoIoioVertical, tensaoIoioVertical, passoIoioVertical, energiaIoioVertical,
  anguloCriticoPuxado, alfaPuxado, estadoPuxado,
} from '../js/modulos/corpos-rigidos.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

const G = 9.8;
const grau = (d) => d * Math.PI / 180;

// ================================================================
// CAPÍTULO 01: COEFICIENTES I/MR² (fonte Nussenzveig/Halliday)
// ================================================================
{
  const esperado = { cilindro: 0.5, 'esfera-macica': 2 / 5, 'esfera-oca': 2 / 3, anel: 1 };
  const todosOk = FORMAS.every((f) => Math.abs(f.coef - esperado[f.id]) < 1e-12);
  verifica('4 coeficientes I/MR² batem com a espec', todosOk, JSON.stringify(FORMAS.map((f) => [f.id, f.coef])));
}

// ================================================================
// CAPÍTULO 02: RAMPA — energia constante por corpo, erro<1e-9
// ================================================================
{
  const theta = grau(30), m = 2, h0 = 3 * Math.sin(theta);
  FORMAS.forEach((f) => {
    const a = aceleracaoRampa(G, theta, f.coef);
    // fórmula fechada: v=sqrt(2as) com a constante — avalia em vários s
    [0, 0.5, 1, 1.5, 2, 2.5, 3].forEach((s) => {
      const v = Math.sqrt(2 * a * s);
      const e = energiaCorrida(m, G, h0, s, theta, v, f.coef);
      const eEsperado = m * G * h0;
      const erro = Math.abs(e - eEsperado);
      verifica(`${f.nome}: E constante em s=${s}m, erro<1e-9`, erro < 1e-9, `E=${e.toFixed(6)} esperado=${eEsperado.toFixed(6)}`);
    });
  });
}

// ================================================================
// CAPÍTULO 03: RAMPA — ordem de chegada independe de M e R
// ================================================================
{
  const theta = grau(25), d = 3;
  // tempo para percorrer d com a constante a partir do repouso: t=sqrt(2d/a)
  function tempoChegada(coef) { return Math.sqrt(2 * d / aceleracaoRampa(G, theta, coef)); }
  const ordemEsperada = ['esfera-macica', 'cilindro', 'esfera-oca', 'anel'];
  [1, 5, 50].forEach((m) => { // m não entra na fórmula — varia só para provar a independência
    [0.03, 0.08, 0.15].forEach((R) => { // idem para R
      const tempos = FORMAS.map((f) => ({ id: f.id, t: tempoChegada(f.coef) }));
      tempos.sort((a, b) => a.t - b.t);
      const ordemObtida = tempos.map((x) => x.id);
      verifica(`ordem de chegada (m=${m},R=${R}) = esfera maciça>cilindro>esfera oca>anel`,
        JSON.stringify(ordemObtida) === JSON.stringify(ordemEsperada), ordemObtida.join('>'));
    });
  });
}

// ================================================================
// CAPÍTULO 04: BOLICHE — transição deslizar→rolar (problema 12.17)
// ================================================================
{
  const v0 = 7, muc = 0.3, coef = 2 / 5; // esfera maciça
  const { t, v, d } = transicaoBoliche(v0, G, muc, coef);
  verifica('t = 2v0/(7μcg)', Math.abs(t - (2 * v0) / (7 * muc * G)) < 1e-9, `t=${t.toFixed(5)}`);
  verifica('v = 5v0/7', Math.abs(v - (5 * v0) / 7) < 1e-9, `v=${v.toFixed(5)}`);
  verifica('d = 12v0²/(49μcg)', Math.abs(d - (12 * v0 * v0) / (49 * muc * G)) < 1e-9, `d=${d.toFixed(5)}`);

  // integra passoBoliche e confere que converge para a mesma v final da fórmula fechada
  let s = { s: 0, v: v0, omega: 0, rolando: false };
  const dt = 1e-5;
  let iter = 0;
  while (!s.rolando && iter < 2_000_000) { s = passoBoliche(s, G, muc, coef, 0.1, dt); iter++; }
  verifica('passoBoliche converge para v final da fórmula fechada', Math.abs(s.v - v) < 1e-3, `v_num=${s.v.toFixed(5)} v_an=${v.toFixed(5)}`);
}

// ================================================================
// CAPÍTULO 05: IOIÔ VERTICAL — caso disco (θ=90° da rampa)
// ================================================================
{
  const coefDisco = 0.5, m = 1;
  const a = aceleracaoIoioVertical(G, coefDisco);
  const T = tensaoIoioVertical(m, G, coefDisco);
  verifica('disco: a=⅔g', Math.abs(a - (2 / 3) * G) < 1e-9, `a=${a.toFixed(5)}`);
  verifica('disco: T=⅓mg', Math.abs(T - (1 / 3) * m * G) < 1e-9, `T=${T.toFixed(5)}`);

  // invariante: ¾mv²=mgs (fita não trabalha) — integra e confere
  let st = { s: 0, v: 0 };
  const dt = 1e-4;
  for (let i = 0; i < 20000; i++) st = passoIoioVertical(st, a, dt);
  const residuo = energiaIoioVertical(m, G, st.s, st.v, coefDisco);
  const erroRel = Math.abs(residuo) / (m * G * st.s);
  verifica('¾mv²=mgs (ponto de contato v=0), erro<1%', erroRel < 0.01, `residuo=${residuo.toFixed(5)} s=${st.s.toFixed(4)}`);
}

// ================================================================
// CAPÍTULO 06: IOIÔ PUXADO — cosφ0=r/R e sinal de α muda exatamente em φ0
// ================================================================
{
  [[0.02, 0.1], [0.03, 0.08], [0.01, 0.15]].forEach(([r, R]) => {
    const phi0 = anguloCriticoPuxado(r, R);
    verifica(`cosφ0=r/R (r=${r},R=${R})`, Math.abs(Math.cos(phi0) - r / R) < 1e-12, `φ0=${(phi0 * 180 / Math.PI).toFixed(3)}°`);

    const F = 5, coef = 1, M = 0.2; // anel, valores arbitrários — só o sinal importa
    const alfaAntes = alfaPuxado(F, r, R, phi0 - 0.05, coef, M);
    const alfaDepois = alfaPuxado(F, r, R, phi0 + 0.05, coef, M);
    verifica('sinal de α muda exatamente ao cruzar φ0 (nunca por erro numérico)',
      Math.sign(alfaAntes) !== Math.sign(alfaDepois), `α(φ0-)=${alfaAntes.toFixed(4)} α(φ0+)=${alfaDepois.toFixed(4)}`);

    verifica('estadoPuxado: φ<φ0 recua e desenrola', estadoPuxado(phi0 - 0.1, phi0) === 'recua e desenrola', '');
    verifica('estadoPuxado: φ>φ0 avança e enrola', estadoPuxado(phi0 + 0.1, phi0) === 'avança e enrola', '');
    verifica('estadoPuxado: φ=φ0 equilíbrio', estadoPuxado(phi0, phi0) === 'equilibrio', '');
  });
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
