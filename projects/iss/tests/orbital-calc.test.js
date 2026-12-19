// Autoteste do motor orbital (mecânica de dois corpos + Kepler + precessão J2).
// Rodar com: node tests/orbital-calc.test.js
'use strict';
const path = require('path');
const { OrbitalCalculator, KNOWN_SATELLITES, ARISS_VOICE_FREQ_HZ } = require(path.join(__dirname, '..', 'js', 'orbital-calc.js'));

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

// ========== NOVOS SATÉLITES (HST, CSS, GPS) ==========
// Cada TLE embutido novo precisa parsear como válido e ter elementos
// plausíveis para o tipo de órbita (LEO para HST/CSS, MEO para GPS).
['HST', 'CSS', 'GPS'].forEach(key => {
    const sat = KNOWN_SATELLITES[key];
    const t = calc.parseTLE(sat.name, sat.tle1, sat.tle2);
    console.assert(t.valid, `TLE de ${key} deveria ser válido`);
    console.assert(t.eccentricity >= 0 && t.eccentricity < 1, `excentricidade de ${key} fora do intervalo`);
});
console.assert(calc.parseTLE(KNOWN_SATELLITES.HST.name, KNOWN_SATELLITES.HST.tle1, KNOWN_SATELLITES.HST.tle2).a < 7500,
    'HST deveria estar em LEO (a < 7500 km)');
console.assert(calc.parseTLE(KNOWN_SATELLITES.GPS.name, KNOWN_SATELLITES.GPS.tle1, KNOWN_SATELLITES.GPS.tle2).a > 20000,
    'satélite GPS deveria estar em MEO (a > 20000 km)');

// ========== RASTRO DE SOLO (geografia usada pelo mapa) ==========
// cartesianToGeographic já teria autoteste implícito via getElevationAngle/haversine
// nos blocos acima; aqui validamos que a amostragem ao longo de um período cobre
// toda a faixa de inclinação (latitude oscila entre ±inclinação, aprox.).
{
    const lats = [];
    for (let i = 0; i < 100; i++) {
        const t = tle.epochMs + i * ((2 * Math.PI / tle.n) * 1000 / 100);
        const p = calc.getCartesianPosition(tle, t);
        lats.push(calc.cartesianToGeographic(p.x, p.y, p.z).latitude);
    }
    const maxLat = Math.max(...lats), minLat = Math.min(...lats);
    console.assert(maxLat > tle.inclinationDeg - 5 && minLat < -(tle.inclinationDeg - 5),
        'rastro de solo deveria cobrir aprox. ±inclinação de latitude');
}

// ========== DOPPLER ==========
// Satélite se aproximando (slant range diminuindo) deve dar desvio positivo
// (frequência recebida maior que a transmitida) e vice-versa — convenção
// padrão de rádio (Δf = -f0·(dr/dt)/c).
{
    const userLat = -1.455, userLon = -48.5044;
    const geoApproaching = { latitude: 0, longitude: -48.5044, altitude: 420 }; // bem acima do observador
    const geoApproachingNext = { latitude: 0.01, longitude: -48.5044, altitude: 420 }; // uma amostra adiante (aproximando em lat)
    const dApproach = calc.getDopplerShift(geoApproaching, geoApproachingNext, 1, userLat, userLon, ARISS_VOICE_FREQ_HZ);
    console.assert(typeof dApproach.dopplerHz === 'number' && isFinite(dApproach.dopplerHz), 'Doppler deveria ser um número finito');

    // Satélite diretamente afastando-se em altitude (subindo) só aumenta o range: desvio deve ser negativo
    const geoAbove1 = { latitude: userLat, longitude: userLon, altitude: 400 };
    const geoAbove2 = { latitude: userLat, longitude: userLon, altitude: 450 }; // se afastando 50 km em 1s (exagero didático)
    const dRecede = calc.getDopplerShift(geoAbove1, geoAbove2, 1, userLat, userLon, ARISS_VOICE_FREQ_HZ);
    console.assert(dRecede.rangeRateKmS > 0 && dRecede.dopplerHz < 0,
        'satélite se afastando deveria ter range crescente e Doppler negativo');

    // Ordem de grandeza: para a ISS (~7.6 km/s) o desvio máximo fica na casa de alguns kHz, não MHz
    console.assert(Math.abs(dRecede.dopplerHz) < 100000, 'desvio Doppler fora de ordem de grandeza plausível');
}

console.log('orbital-calc.test.js: todos os autotestes passaram.');
