// Autoteste de linha (node --check ok): roda `node invariante.test.js`.
// Verifica que o erro do passo numérico contra a fórmula fechada
// é pequeno e cai quando dt cai — o mesmo invariante mostrado na tela.
'use strict';
const Linha = require('../js/linha.js');

const r = Linha.autoteste();
if (!(r.ePequeno < r.eGrande)) throw new Error('erro não caiu com dt menor: ' + JSON.stringify(r));
if (!(r.ePequeno < 0.05)) throw new Error('erro com dt pequeno grande demais: ' + JSON.stringify(r));

// Caso de referência: queda livre de 10 m/s pra cima, g=9,8, em t=2s
const x = Linha.analyticX(0, 10, -9.8, 2);
if (Math.abs(x - 0.4) > 1e-9) throw new Error('fórmula analítica errada: x=' + x);

// Tempo até parar: nunca NaN/divisão por zero nos casos-limite.
if (Linha.tempoAteParar(0, 0) !== Infinity) throw new Error('v0=0,a=0 deveria ser ∞');
if (Linha.tempoAteParar(10, 0) !== Infinity) throw new Error('a=0 nunca para sozinho, deveria ser ∞');
if (Math.abs(Linha.tempoAteParar(10, -9.8) - 10 / 9.8) > 1e-9) throw new Error('tempo até parar errado');

// Distância percorrida na subida e descida: v0=10, a=-9,8 — ao voltar
// à origem, deslocamento≈0 mas a distância percorrida é 2x a altura máxima.
const tVolta = 2 * Linha.tempoAteParar(10, -9.8);
const alturaMax = (10 * 10) / (2 * 9.8);
const dist = Linha.distanciaPercorrida(10, -9.8, tVolta);
if (Math.abs(dist - 2 * alturaMax) > 1e-6) throw new Error('distância percorrida errada: ' + dist);

console.log('OK invariante.test.js —', JSON.stringify(r));
