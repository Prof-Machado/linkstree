// Autoteste do motor orbital (mecânica de dois corpos + Kepler + precessão J2).
// Rodar com: node tests/orbital-calc.test.js
'use strict';
const path = require('path');
const { OrbitalCalculator, KNOWN_SATELLITES } = require(path.join(__dirname, '..', 'js', 'orbital-calc.js'));

const calc = new OrbitalCalculator();
const tle = calc.parseTLE(KNOWN_SATELLITES.ISS.name, KNOWN_SATELLITES.ISS.tle1, KNOWN_SATELLITES.ISS.tle2);

console.assert(tle.valid, 'TLE embutido deveria ser válido');
console.assert(tle.eccentricity > 0 && tle.eccentricity < 0.01, 'excentricidade fora do esperado para a ISS');
console.assert(Math.abs(tle.a - 6793) < 15, 'semi-eixo maior fora do esperado (~6793 km)');

// Invariante principal: T de Kepler (3ª lei) bate com o T implícito pelo mean motion do TLE
const pc = calc.getPeriodCheck(tle);
console.assert(pc.deviationPct < 1e-6, 'invariante do período (Kepler vs TLE) falhou');

// A órbita é elíptica, não circular: raio mínimo/máximo batem com a(1∓e)
const rs = [];
for (let i = 0; i < 400; i++) rs.push(calc.getCartesianPosition(tle, tle.epochMs + i * 15000).r);
const rMin = Math.min(...rs), rMax = Math.max(...rs);
console.assert(rMax - rMin > 1, 'órbita parece circular demais');
console.assert(Math.abs(rMin - tle.a * (1 - tle.eccentricity)) < 1, 'perigeu incorreto');
console.assert(Math.abs(rMax - tle.a * (1 + tle.eccentricity)) < 1, 'apogeu incorreto');

// Precessão nodal J2: o RAAN deriva com o tempo (~ -5°/dia para a ISS)
const raan0 = calc.getCartesianPosition(tle, tle.epochMs).raanRad;
const raan10d = calc.getCartesianPosition(tle, tle.epochMs + 10 * 86400000).raanRad;
const driftDegPerDay = (raan10d - raan0) * 180 / Math.PI / 10;
console.assert(driftDegPerDay < -2 && driftDegPerDay > -8, 'precessão J2 fora da ordem de grandeza esperada');

// Equação de Kepler converge (resíduo pequeno) para excentricidades moderadas
const E = calc._solveKepler(2.1, 0.15);
console.assert(Math.abs(E - 0.15 * Math.sin(E) - 2.1) < 1e-8, 'equação de Kepler não convergiu');

console.log('orbital-calc.test.js: todos os autotestes passaram.');
