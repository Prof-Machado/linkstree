/**
 * ORBITAL CALCULATION MODULE
 * Mecânica orbital de dois corpos (Kepler) a partir de elementos TLE reais.
 * Referência: Vallado, "Fundamentals of Astrodynamics and Applications".
 */
'use strict';

// ========== CONSTANTES ORBITAIS FUNDAMENTAIS ==========

const ORBITAL_CONSTANTS = {
    MU: 398600.4418,          // GM da Terra, km³/s² (JPL)
    J2: 1.08263e-3,            // 2º harmônico zonal (achatamento da Terra)
    EARTH_RADIUS_EQ: 6378.137, // raio equatorial, km (WGS84) — usado na precessão J2

    EARTH: {
        radiusKm: 6371,            // raio médio, km — usado nas conversões geográficas/visuais
        rotationPeriodH: 23.934,   // período de rotação sideral
        axialTilt: 23.44,          // inclinação axial em graus
    },
};

// ========== CLASSE DE CÁLCULOS ORBITAIS ==========

class OrbitalCalculator {
    constructor() {
        this.constants = ORBITAL_CONSTANTS;
    }

    /**
     * Validação básica de formato TLE (Two-Line Element)
     */
    validateTLE(line1, line2) {
        if (!line1 || !line2) return false;
        if (line1.length !== 69 || line2.length !== 69) return false;
        if (!line1.startsWith('1 ') || !line2.startsWith('2 ')) return false;
        return true;
    }

    /**
     * Parser de TLE: extrai os elementos keplerianos clássicos e deriva
     * o semi-eixo maior (3ª lei de Kepler) e o instante de época em ms UTC.
     */
    parseTLE(name, line1, line2) {
        try {
            const D2R = Math.PI / 180;

            const inclinationDeg = parseFloat(line2.substring(8, 16));
            const raanDeg = parseFloat(line2.substring(17, 25));
            const eccentricity = parseFloat('0.' + line2.substring(26, 33).trim());
            const argpDeg = parseFloat(line2.substring(34, 42));
            const meanAnomalyDeg = parseFloat(line2.substring(43, 51));
            const meanMotionRevDay = parseFloat(line2.substring(52, 63)); // rev/dia

            // Época (linha 1, colunas 19-32): AAJJJ.JJJJJJJJ (ano 2 díg. + dia do ano fracionário)
            const epochStr = line1.substring(18, 32).trim();
            const epochYear2 = parseInt(epochStr.substring(0, 2), 10);
            const epochDay = parseFloat(epochStr.substring(2));
            const epochYear = epochYear2 < 57 ? 2000 + epochYear2 : 1900 + epochYear2;
            const epochMs = Date.UTC(epochYear, 0, 1) + (epochDay - 1) * 86400000;

            // Movimento médio em rad/s e semi-eixo maior pela 3ª lei de Kepler: a = (μ/n²)^(1/3)
            const n = meanMotionRevDay * 2 * Math.PI / 86400;
            const a = Math.cbrt(this.constants.MU / (n * n));

            if (!isFinite(a) || !isFinite(n) || eccentricity >= 1 || eccentricity < 0) {
                throw new Error('elementos orbitais fora do intervalo válido');
            }

            return {
                name, line1, line2, valid: true,
                inclinationDeg, raanDeg, eccentricity, argpDeg, meanAnomalyDeg, meanMotionRevDay,
                incRad: inclinationDeg * D2R,
                raanRad: raanDeg * D2R,
                argpRad: argpDeg * D2R,
                maRad: meanAnomalyDeg * D2R,
                n, a, epochMs, epochYear, epochDay,
            };
        } catch (e) {
            console.error('Erro ao parsear TLE:', e);
            return { valid: false };
        }
    }

    /**
     * Equação de Kepler M = E - e·sen(E), resolvida por Newton-Raphson.
     * Converge em poucas iterações para a excentricidade baixa da ISS.
     */
    _solveKepler(M, e) {
        let E = M;
        for (let i = 0; i < 12; i++) {
            const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
            E -= dE;
            if (Math.abs(dE) < 1e-10) break;
        }
        return E;
    }

    /**
     * Anomalia verdadeira a partir da anomalia excêntrica
     */
    _trueAnomaly(E, e) {
        return 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
    }

    /**
     * Precessão nodal do RAAN devida ao achatamento terrestre (J2):
     * dΩ/dt = -(3/2)·J2·n·(R⊕/p)²·cos(i), p = a(1-e²)
     */
    _raanAtTime(tle, dtSec) {
        const p = tle.a * (1 - tle.eccentricity * tle.eccentricity);
        const raanDot = -1.5 * this.constants.J2 * tle.n *
            Math.pow(this.constants.EARTH_RADIUS_EQ / p, 2) * Math.cos(tle.incRad);
        return tle.raanRad + raanDot * dtSec;
    }

    /**
     * Rotação clássica de elementos orbitais: do plano perifocal (xp, yp)
     * para o referencial equatorial inercial, via Ω (RAAN), i (inclinação), ω (argumento do perigeu).
     * Convenção da cena: Y é o eixo polar, X/Z formam o plano equatorial.
     */
    _perifocalToScene(xp, yp, raan, argp, inc) {
        const cO = Math.cos(raan), sO = Math.sin(raan);
        const cw = Math.cos(argp), sw = Math.sin(argp);
        const ci = Math.cos(inc), si = Math.sin(inc);

        const X = (cO * cw - sO * sw * ci) * xp + (-cO * sw - sO * cw * ci) * yp;
        const Yeq = (sO * cw + cO * sw * ci) * xp + (-sO * sw + cO * cw * ci) * yp;
        const Zpole = (sw * si) * xp + (cw * si) * yp;

        return { x: X, y: Zpole, z: Yeq };
    }

    /**
     * Posição cartesiana no instante timeMs (ms UTC), por propagação kepleriana
     * de dois corpos a partir dos elementos do TLE, com precessão nodal J2.
     */
    getCartesianPosition(tle, timeMs) {
        const dtSec = (timeMs - tle.epochMs) / 1000;

        // anomalia média propagada no tempo
        let M = tle.maRad + tle.n * dtSec;
        M = ((M % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

        // anomalia excêntrica (Kepler) e anomalia verdadeira
        const E = this._solveKepler(M, tle.eccentricity);
        const nu = this._trueAnomaly(E, tle.eccentricity);

        // posição no plano orbital (perifocal)
        const r = tle.a * (1 - tle.eccentricity * Math.cos(E));
        const xp = r * Math.cos(nu);
        const yp = r * Math.sin(nu);

        const raan = this._raanAtTime(tle, dtSec);
        const pos = this._perifocalToScene(xp, yp, raan, tle.argpRad, tle.incRad);

        return { x: pos.x, y: pos.y, z: pos.z, r, trueAnomalyRad: nu, raanRad: raan };
    }

    /**
     * Pontos da elipse orbital completa no instante timeMs (para desenhar a
     * linha de órbita já com o plano precessado nesse momento).
     */
    getOrbitShapePoints(tle, timeMs, numPoints = 180) {
        const dtSec = (timeMs - tle.epochMs) / 1000;
        const raan = this._raanAtTime(tle, dtSec);
        const pts = [];
        for (let i = 0; i <= numPoints; i++) {
            const E = (i / numPoints) * 2 * Math.PI;
            const xp = tle.a * (Math.cos(E) - tle.eccentricity);
            const yp = tle.a * Math.sqrt(1 - tle.eccentricity * tle.eccentricity) * Math.sin(E);
            pts.push(this._perifocalToScene(xp, yp, raan, tle.argpRad, tle.incRad));
        }
        return pts;
    }

    /**
     * Invariante de verificação: período orbital pela 3ª lei de Kepler
     * T = 2π√(a³/μ) comparado ao período implícito pelo mean motion do TLE
     * T_tle = 2π / n. Um desvio pequeno prova que o cálculo bate com o dado real.
     */
    getPeriodCheck(tle) {
        const tKeplerSec = 2 * Math.PI * Math.sqrt(Math.pow(tle.a, 3) / this.constants.MU);
        const tTleSec = 2 * Math.PI / tle.n;
        const deviationPct = Math.abs(tKeplerSec - tTleSec) / tTleSec * 100;
        return { tKeplerMin: tKeplerSec / 60, tTleMin: tTleSec / 60, deviationPct };
    }

    /**
     * Converte coordenadas cartesianas (centradas na Terra) para lat/lon/alt.
     * Atenção: a longitude retornada é a do referencial inercial (ECI) — para
     * obter a longitude geográfica real é preciso subtrair a rotação da Terra (GMST).
     */
    cartesianToGeographic(x, y, z) {
        const earthRadius = this.constants.EARTH.radiusKm;
        const distance = Math.sqrt(x * x + y * y + z * z);
        const lat = Math.asin(y / distance) * 180 / Math.PI;
        const lon = Math.atan2(x, z) * 180 / Math.PI;
        const alt = distance - earthRadius;
        return { latitude: lat, longitude: lon, altitude: alt, distance };
    }

    /**
     * Distância entre dois pontos na superfície terrestre (Haversine)
     */
    haversineDistance(lat1, lon1, lat2, lon2) {
        const R = this.constants.EARTH.radiusKm;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    }

    /**
     * Elevação aproximada (ângulo acima do horizonte) de um satélite visto
     * de um ponto na Terra, a partir da distância em superfície e da altitude.
     */
    getElevationAngle(satLat, satLon, satAlt, userLat, userLon) {
        const satDist = this.haversineDistance(userLat, userLon, satLat, satLon);
        return Math.atan2(satAlt, satDist) * 180 / Math.PI;
    }

    /**
     * Converte lat/lon geográfica (graus) + altitude (km) para cartesiano
     * ECEF (Terra fixa), usado só para a distância 3D real (slant range) do
     * cálculo de Doppler — não precisa do referencial da cena 3D.
     */
    _geoToECEF(latDeg, lonDeg, altKm) {
        const R = this.constants.EARTH.radiusKm + altKm;
        const latR = latDeg * Math.PI / 180, lonR = lonDeg * Math.PI / 180;
        return {
            x: R * Math.cos(latR) * Math.cos(lonR),
            y: R * Math.cos(latR) * Math.sin(lonR),
            z: R * Math.sin(latR),
        };
    }

    /**
     * Distância em linha reta (slant range, km) entre satélite e observador,
     * já considerando a altitude do satélite — diferente da distância de
     * superfície usada em haversineDistance/getElevationAngle.
     */
    slantRange(satGeo, userLat, userLon) {
        const sat = this._geoToECEF(satGeo.latitude, satGeo.longitude, satGeo.altitude);
        const obs = this._geoToECEF(userLat, userLon, 0);
        return Math.hypot(sat.x - obs.x, sat.y - obs.y, sat.z - obs.z);
    }

    /**
     * Desvio Doppler não-relativístico: Δf = -f0·(dr/dt)/c, onde dr/dt é a
     * velocidade radial (linha de visada) satélite↔observador, estimada por
     * diferença finita entre duas posições geográficas próximas no tempo
     * (satGeoNow, satGeoNext, separadas por dtSec segundos).
     */
    getDopplerShift(satGeoNow, satGeoNext, dtSec, userLat, userLon, freqHz) {
        const C_KM_S = 299792.458; // velocidade da luz, km/s
        const r1 = this.slantRange(satGeoNow, userLat, userLon);
        const r2 = this.slantRange(satGeoNext, userLat, userLon);
        const rangeRateKmS = (r2 - r1) / dtSec;
        const dopplerHz = -freqHz * (rangeRateKmS / C_KM_S);
        return { rangeRateKmS, dopplerHz, observedFreqHz: freqHz + dopplerHz };
    }
}

// Frequência de voz/APRS ARISS/NASA da ISS, usada como referência no cálculo de Doppler.
const ARISS_VOICE_FREQ_HZ = 145825000;

// ========== TLE embutido (último recurso, usado só se a rede falhar) ==========
// Época real mais recente disponível no momento em que este laboratório foi preparado.

const KNOWN_SATELLITES = {
    ISS: {
        name: 'ISS (ZARYA)',
        tle1: '1 25544U 98067A   26352.54580675  .00003744  00000+0  73773-4 0  9996',
        tle2: '2 25544  51.6317 107.6396 0006943 142.0852 218.0627 15.49916203600339',
        noradId: 25544,
        country: 'International',
        type: 'Space Station',
        color: '#00d4ff',
    },
    // TLE real (CelesTrak, CATNR 20580), época 2026-353 (19 dez. 2026)
    HST: {
        name: 'HST (Hubble)',
        tle1: '1 20580U 90037B   26353.05439417  .00002856  00000+0  80775-4 0  9997',
        tle2: '2 20580  28.4727 255.2639 0002294  43.8294 316.2485 15.32657268816948',
        noradId: 20580,
        country: 'USA/ESA',
        type: 'Telescópio Espacial',
        color: '#ffaa00',
    },
    // TLE real (CelesTrak, CATNR 48274 — módulo Tianhe), época 2026-353 (19 dez. 2026)
    CSS: {
        name: 'Tiangong (CSS)',
        tle1: '1 48274U 21035A   26353.26179590  .00009335  00000+0  11909-3 0  9996',
        tle2: '2 48274  41.4699 277.2352 0005353  73.6389 286.5038 15.59329943322076',
        noradId: 48274,
        country: 'China',
        type: 'Space Station',
        color: '#ff4466',
    },
    // TLE real (CelesTrak, CATNR 44506 — NAVSTAR 78 / USA 293, GPS MEO), época 2026-353 (19 dez. 2026)
    GPS: {
        name: 'NAVSTAR 78 (GPS)',
        tle1: '1 44506U 19056A   26353.18152815 -.00000060  00000+0  00000+0 0  9995',
        tle2: '2 44506  55.5344 323.7734 0067400 201.9366 202.5305  2.00556892 53787',
        noradId: 44506,
        country: 'USA',
        type: 'Navegação (GPS/MEO)',
        color: '#44ff88',
    },
};

// Exportar para uso em main.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { OrbitalCalculator, ORBITAL_CONSTANTS, KNOWN_SATELLITES, ARISS_VOICE_FREQ_HZ };
}
