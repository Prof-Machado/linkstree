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

console.log('OK invariante.test.js —', JSON.stringify(r));
