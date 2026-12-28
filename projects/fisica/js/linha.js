// ============================================================
// FÍSICA — Mecânica · Linha
// Física pura do MRUV / queda livre: fórmula analítica e o passo
// numérico (Euler semi-implícito) usado para animar o objeto.
// Sem DOM aqui — só para poder testar com `node --check` e o
// autoteste em tests/invariante.test.js.
// ============================================================
'use strict';

(function (global) {

  // --------------------------------------------------------
  // CAPÍTULO 01: FÓRMULA ANALÍTICA (fonte da verdade)
  // --------------------------------------------------------
  // x(t) = x0 + v0*t + a*t²/2  — cinemática de aceleração constante.
  function analyticX(x0, v0, a, t) {
    return x0 + v0 * t + 0.5 * a * t * t;
  }

  // v(t) = v0 + a*t
  function analyticV(v0, a, t) {
    return v0 + a * t;
  }

  // --------------------------------------------------------
  // CAPÍTULO 02: PASSO NUMÉRICO (Euler semi-implícito)
  // --------------------------------------------------------
  // Atualiza v primeiro, depois x com o v já novo. Para a
  // constante isso é exato em v, mas introduz um pequeno erro em
  // x proporcional a dt — é esse erro que o painel mostra como
  // invariante (prova de que o integrador converge ao diminuir dt).
  function step(state, a, dt) {
    const v = state.v + a * dt;
    const x = state.x + v * dt;
    return { x: x, v: v };
  }

  // --------------------------------------------------------
  // CAPÍTULO 03: AUTOTESTE (invariante numérico × analítico)
  // --------------------------------------------------------
  // Integra com dt pequeno e compara com a fórmula fechada: o erro
  // tem de ser pequeno e cair quando dt cai (ordem 1, Euler).
  function autoteste() {
    const x0 = 0, v0 = 10, a = -9.8, alvo = 2; // queda livre típica
    function erroFinal(dt) {
      let s = { x: x0, v: v0 }, t = 0;
      while (t < alvo) { s = step(s, a, dt); t += dt; }
      return Math.abs(s.x - analyticX(x0, v0, a, alvo));
    }
    const eGrande = erroFinal(0.05);
    const ePequeno = erroFinal(0.001);
    console.assert(ePequeno < eGrande, 'Linha: erro deveria cair com dt menor');
    console.assert(ePequeno < 0.05, 'Linha: erro com dt pequeno deveria ser muito pequeno');
    return { eGrande: eGrande, ePequeno: ePequeno };
  }

  const Linha = { analyticX: analyticX, analyticV: analyticV, step: step, autoteste: autoteste };

  if (typeof module !== 'undefined' && module.exports) module.exports = Linha;
  else global.Linha = Linha;

})(typeof window !== 'undefined' ? window : globalThis);
