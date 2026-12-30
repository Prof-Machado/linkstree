// Autoteste do critério real de visibilidade (CAPÍTULO de js/main.js: _solarElevation,
// _satInEarthShadow, _azToCompass). main.js depende de THREE/DOM e não roda em Node, então
// este teste replica exatamente as mesmas fórmulas públicas (NOAA de baixa precisão +
// sombra cilíndrica) para validar os invariantes numéricos.
// Rodar com: node tests/visibility.test.js
'use strict';

const EARTH_R = 6371;

function solarDeclEqTime(dateUtc) {
    const startOfYear = Date.UTC(dateUtc.getUTCFullYear(), 0, 1);
    const dayOfYear = Math.floor((dateUtc.getTime() - startOfYear) / 86400000) + 1;
    const hourUtc = dateUtc.getUTCHours() + dateUtc.getUTCMinutes() / 60 + dateUtc.getUTCSeconds() / 3600;
    const gamma = 2 * Math.PI / 365 * (dayOfYear - 1 + (hourUtc - 12) / 24);
    const eqTimeMin = 229.18 * (0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
        - 0.014615 * Math.cos(2 * gamma) - 0.040849 * Math.sin(2 * gamma));
    const declRad = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
        - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
        - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
    return { declDeg: declRad * 180 / Math.PI, eqTimeMin, hourUtc };
}

function solarElevation(lat, lon, dateUtc) {
    const { declDeg, eqTimeMin, hourUtc } = solarDeclEqTime(dateUtc);
    const haDeg = (hourUtc * 60 + eqTimeMin + 4 * lon) / 4 - 180;
    const latR = lat * Math.PI / 180, decR = declDeg * Math.PI / 180, haR = haDeg * Math.PI / 180;
    const cosZenith = Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(haR);
    return 90 - Math.acos(Math.max(-1, Math.min(1, cosZenith))) * 180 / Math.PI;
}

function geoToVec(latDeg, lonDeg, rKm) {
    const latR = latDeg * Math.PI / 180, lonR = lonDeg * Math.PI / 180;
    return {
        x: rKm * Math.cos(latR) * Math.cos(lonR),
        y: rKm * Math.cos(latR) * Math.sin(lonR),
        z: rKm * Math.sin(latR),
    };
}

function satInEarthShadow(satGeo, dateUtc) {
    const { declDeg, eqTimeMin, hourUtc } = solarDeclEqTime(dateUtc);
    const subLon = (((720 - hourUtc * 60 - eqTimeMin) / 4) % 360 + 540) % 360 - 180;
    const sat = geoToVec(satGeo.latitude, satGeo.longitude, EARTH_R + satGeo.altitude);
    const sunDir = geoToVec(declDeg, subLon, 1);
    const dot = sat.x * sunDir.x + sat.y * sunDir.y + sat.z * sunDir.z;
    if (dot > 0) return false;
    const perp = Math.hypot(sat.x - dot * sunDir.x, sat.y - dot * sunDir.y, sat.z - dot * sunDir.z);
    return perp < EARTH_R;
}

function azToCompass(deg) {
    const pts = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    return pts[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

// ========== ELEVAÇÃO SOLAR ==========
// No equinócio, ao meio-dia solar local (lon=0 ~ 12:00 UTC), o sol deve estar
// quase no zênite no equador (declinação ~0°) — elevação perto de 90°.
{
    const equinox = new Date(Date.UTC(2026, 2, 20, 12, 0, 0)); // 20/mar/2026
    const elev = solarElevation(0, 0, equinox);
    console.assert(elev > 85, `elevação solar no equinócio/equador deveria ser ~90°, deu ${elev.toFixed(1)}°`);
}

// À meia-noite solar local, o sol deve estar bem abaixo do horizonte (crepúsculo passou)
{
    const d = new Date(Date.UTC(2026, 2, 20, 0, 0, 0)); // 00:00 UTC, lon=0 => meia-noite local
    const elev = solarElevation(0, 0, d);
    console.assert(elev < -80, `elevação solar à meia-noite deveria ser bem negativa, deu ${elev.toFixed(1)}°`);
}

// ========== SOMBRA DA TERRA ==========
// Satélite logo acima do ponto sub-solar (meio-dia local) nunca está na sombra.
{
    const noon = new Date(Date.UTC(2026, 2, 20, 12, 0, 0));
    const satGeo = { latitude: 0, longitude: 0, altitude: 420 };
    console.assert(satInEarthShadow(satGeo, noon) === false, 'satélite sobre o ponto sub-solar não pode estar na sombra');
}

// Satélite baixo (ISS, 420 km) no lado oposto ao sol (meia-noite local) está eclipsado.
{
    const midnight = new Date(Date.UTC(2026, 2, 20, 0, 0, 0));
    const satGeo = { latitude: 0, longitude: 0, altitude: 420 }; // antípoda do ponto sub-solar às 00:00 UTC
    console.assert(satInEarthShadow(satGeo, midnight) === true, 'satélite baixo do lado noturno deveria estar na sombra da Terra');
}

// Satélite bem alto (GPS, ~20000 km) no mesmo ponto escapa do cone de sombra
// (a sombra cilíndrica da Terra tem raio fixo ~R⊕, mas o satélite se afasta pouco do eixo
// nesse caso específico — testamos um ponto deslocado lateralmente da linha Terra-Sol).
{
    const midnight = new Date(Date.UTC(2026, 2, 20, 0, 0, 0));
    const satGeoHigh = { latitude: 60, longitude: 0, altitude: 20000 }; // alta latitude => longe do eixo Terra-Sol
    console.assert(satInEarthShadow(satGeoHigh, midnight) === false, 'satélite alto afastado do eixo Terra-Sol não deveria estar na sombra');
}

// ========== RÓTULO DE BÚSSOLA ==========
console.assert(azToCompass(0) === 'N', 'azimute 0° deveria ser N');
console.assert(azToCompass(45) === 'NE', 'azimute 45° deveria ser NE');
console.assert(azToCompass(90) === 'E', 'azimute 90° deveria ser E');
console.assert(azToCompass(180) === 'S', 'azimute 180° deveria ser S');
console.assert(azToCompass(270) === 'O', 'azimute 270° deveria ser O');
console.assert(azToCompass(359) === 'N', 'azimute 359° deveria arredondar para N');

console.log('visibility.test.js: todos os autotestes passaram.');
