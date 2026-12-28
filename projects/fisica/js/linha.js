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
  // CAPÍTULO 03: TEMPO ATÉ PARAR E DISTÂNCIA PERCORRIDA
  // --------------------------------------------------------
  // Tempo até v=0: |v/a|. Sem aceleração o objeto nunca muda de
  // velocidade — nunca "para" sozinho (v0=0 e a=0 também cai aqui,
  // já parado, sem precisar dividir 0/0) — por isso retorna
  // Infinity, que a tela mostra como "∞".
  function tempoAteParar(v, a) {
    if (a === 0) return Infinity;
    return Math.abs(v / a);
  }

  // Distância percorrida (soma dos trechos, sempre ≥0) ≠ deslocamento
  // (x(t)-x0, que pode voltar a 0 na subida e descida). Se a
  // velocidade muda de sinal dentro do intervalo [0,t] — o instante
  // é tParada = -v0/a — soma a ida até lá com a volta a partir dali;
  // senão é só o deslocamento em módulo.
  function distanciaPercorrida(v0, a, t) {
    if (t <= 0) return 0;
    if (a === 0) return Math.abs(v0) * t;
    const tParada = -v0 / a;
    if (tParada <= 0 || tParada >= t) {
      return Math.abs(v0 * t + 0.5 * a * t * t);
    }
    const xVirada = v0 * tParada + 0.5 * a * tParada * tParada;
    const xFinal = v0 * t + 0.5 * a * t * t;
    return Math.abs(xVirada) + Math.abs(xFinal - xVirada);
  }

  // --------------------------------------------------------
  // CAPÍTULO 04: AUTOTESTE (invariante numérico × analítico)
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

    // tempo até parar: casos-limite nunca viram NaN/divisão por zero.
    console.assert(tempoAteParar(0, 0) === Infinity, 'Linha: v0=0,a=0 deveria ser ∞');
    console.assert(tempoAteParar(10, 0) === Infinity, 'Linha: a=0 nunca para sozinho');
    console.assert(tempoAteParar(0, -9.8) === 0, 'Linha: v0=0 já está parado (t=0)');
    console.assert(Math.abs(tempoAteParar(10, -9.8) - 10 / 9.8) < 1e-9, 'Linha: tempo até parar errado');

    // subida e descida: v0=10 m/s, a=-9,8 — sobe e volta exatamente ao
    // ponto de partida; distância percorrida é o dobro da altura máxima,
    // bem diferente do deslocamento (que é 0 nesse instante).
    const tVolta = 2 * tempoAteParar(10, -9.8);
    const alturaMax = (10 * 10) / (2 * 9.8);
    const dist = distanciaPercorrida(10, -9.8, tVolta);
    const deslocamento = Math.abs(analyticX(0, 10, -9.8, tVolta));
    console.assert(Math.abs(dist - 2 * alturaMax) < 1e-6, 'Linha: distância da subida+descida errada');
    console.assert(deslocamento < 1e-6, 'Linha: deslocamento na volta deveria ser ~0');
    console.assert(dist - deslocamento > 1, 'Linha: distância precisa ser bem maior que o deslocamento aqui');

    return { eGrande: eGrande, ePequeno: ePequeno, distSubidaDescida: dist };
  }

  const Linha = {
    analyticX: analyticX,
    analyticV: analyticV,
    step: step,
    tempoAteParar: tempoAteParar,
    distanciaPercorrida: distanciaPercorrida,
    autoteste: autoteste,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Linha;
  else global.Linha = Linha;

})(typeof window !== 'undefined' ? window : globalThis);
