/**
 * ORBITAL CALCULATION MODULE
 * Módulo de cálculos orbitais e constantes físicas
 * Simulação orbital preditiva para satélites em órbita terrestre
 */

// ========== CONSTANTES ORBITAIS FUNDAMENTAIS ==========

const ORBITAL_CONSTANTS = {
    // ISS / Estação Espacial Internacional
    ISS: {
        name: 'ISS (ZARYA)',
        orbitalPeriodMin: 92.68,              // Período orbital em minutos
        altitudeKm: 420,                      // Altitude média em km
        inclinationDeg: 51.6,                 // Inclinação orbital em graus
        eccentricity: 0.0001,                 // Excentricidade (≈ circular)
        semiMajorAxisKm: 6791,                // Semi-eixo maior em km
        velocityKmh: 27600,                   // Velocidade orbital média
        country: 'International',
        type: 'Space Station',
        color: '#00d4ff'
    },
    
    // Terra
    EARTH: {
        radiusKm: 6371,                       // Raio equatorial
        rotationPeriodH: 23.934,              // Período de rotação sideral
        angularSpeedDegMin: 0.25,             // ~360° / (23.934 * 60)
        axialTilt: 23.44,                     // Inclinação axial em graus
    },
    
    // Sol
    SUN: {
        distanceKm: 149597870.7,              // 1 UA em km
        radius: 696340,                       // Raio solar em km
        tempK: 5778,                          // Temperatura superficial
    }
};

// ========== CLASSE DE CÁLCULOS ORBITAIS ==========

class OrbitalCalculator {
    constructor() {
        this.constants = ORBITAL_CONSTANTS;
    }

    /**
     * Calcula a velocidade angular orbital (graus por minuto)
     * ω = 360° / T_período
     */
    getAngularVelocity(periodMin) {
        return 360 / periodMin;
    }

    /**
     * Calcula posição no plano orbital
     * usando aproximação de órbita circular
     */
    getOrbitalPosition(angleRad) {
        const radius = this.constants.ISS.semiMajorAxisKm;
        return {
            x: radius * Math.cos(angleRad),
            y: radius * Math.sin(angleRad),
            r: radius
        };
    }

    /**
     * Converte ângulo orbital para coordenadas 3D
     * considerando inclinação orbital
     * 
     * Formula:
     * x = r * cos(θ)
     * y = r * sin(θ) * sin(i)
     * z = r * sin(θ) * cos(i)
     * 
     * Onde:
     * r = raio orbital
     * θ = ângulo na órbita
     * i = inclinação orbital
     */
    getCartesianPosition(angleRad, inclinationRad) {
        const r = this.constants.ISS.semiMajorAxisKm;
        const theta = angleRad;
        const inc = inclinationRad;

        return {
            x: r * Math.cos(theta),
            y: r * Math.sin(theta) * Math.sin(inc),
            z: r * Math.sin(theta) * Math.cos(inc),
        };
    }

    /**
     * Converte coordenadas cartesianas para lat/lon/alt
     * (aproximação geocêntrica)
     */
    cartesianToGeographic(x, y, z) {
        const earthRadius = this.constants.EARTH.radiusKm;
        const distance = Math.sqrt(x * x + y * y + z * z);
        
        // Latitude (aproximação)
        const lat = Math.asin(y / distance) * 180 / Math.PI;
        
        // Longitude
        const lon = Math.atan2(x, z) * 180 / Math.PI;
        
        // Altitude
        const alt = distance - earthRadius;

        return {
            latitude: lat,
            longitude: lon,
            altitude: alt,
            distance: distance
        };
    }

    /**
     * Converte lat/lon para ângulo orbital (aproximado)
     * Útil para sincronizar com dados reais da API
     */
    geographicToOrbitalAngle(lat, lon) {
        // Simplificado: lon ≈ ângulo orbital (com offset)
        // Em um modelo real, seria necessário considerar a hora do nó ascendente
        return (lon + 180) % 360;
    }

    /**
     * Calcula anomalia verdadeira dado tempo (órbita circular)
     * θ(t) = θ₀ + ω*t
     */
    getAnomalyAtTime(initialAngleDeg, elapsedMinutes, periodMin) {
        const angularVelocity = this.getAngularVelocity(periodMin);
        const currentAngle = (initialAngleDeg + angularVelocity * elapsedMinutes) % 360;
        return currentAngle;
    }

    /**
     * Calcula rotação da Terra no tempo
     */
    getEarthRotationAtTime(initialRotationDeg, elapsedMinutes) {
        const earthAngularVelocity = 360 / (this.constants.EARTH.rotationPeriodH * 60);
        const currentRotation = (initialRotationDeg + earthAngularVelocity * elapsedMinutes) % 360;
        return currentRotation;
    }

    /**
     * Valida dados orbitais (TLE)
     */
    validateTLE(line1, line2) {
        // Verificação básica de formato TLE
        if (line1.length !== 69 || line2.length !== 69) {
            return false;
        }
        if (!line1.startsWith('1 ') || !line2.startsWith('2 ')) {
            return false;
        }
        return true;
    }

    /**
     * Parser simplificado de TLE
     * Retorna elementos orbitais básicos
     */
    parseTLE(name, line1, line2) {
        try {
            // Inclination
            const inc = parseFloat(line2.substring(8, 16));
            
            // Longitude do nó ascendente
            const raan = parseFloat(line2.substring(17, 25));
            
            // Eccentricity
            const ecc = parseFloat('0.' + line2.substring(26, 33));
            
            // Argumento do perigeu
            const argp = parseFloat(line2.substring(34, 42));
            
            // Anomalia média
            const meanAnomaly = parseFloat(line2.substring(43, 51));
            
            // Movimento médio (revoluções por dia)
            const meanMotion = parseFloat(line2.substring(52, 63));
            const periodMin = 1440 / meanMotion; // Converter para minutos
            
            return {
                name: name,
                line1: line1,
                line2: line2,
                inclination: inc,
                raan: raan,
                eccentricity: ecc,
                argp: argp,
                meanAnomaly: meanAnomaly,
                meanMotion: meanMotion,
                periodMin: periodMin,
                valid: true
            };
        } catch (e) {
            console.error('Erro ao parsear TLE:', e);
            return { valid: false };
        }
    }

    /**
     * Simula posição de múltiplos satélites
     */
    simulateConstellation(satellites, timeMs) {
        const results = [];
        
        satellites.forEach(sat => {
            const elapsedMin = timeMs / 60000;
            const angle = this.getAnomalyAtTime(
                sat.initialAngle || 0,
                elapsedMin,
                sat.period || 92.68
            );
            
            const position = this.getCartesianPosition(
                angle * Math.PI / 180,
                (sat.inclination || 51.6) * Math.PI / 180
            );
            
            const geo = this.cartesianToGeographic(position.x, position.y, position.z);
            
            results.push({
                name: sat.name,
                position: position,
                geographic: geo,
                angle: angle,
                period: sat.period || 92.68
            });
        });
        
        return results;
    }

    /**
     * Calcula distância entre dois pontos na Terra (Haversine)
     */
    haversineDistance(lat1, lon1, lat2, lon2) {
        const R = this.constants.EARTH.radiusKm;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distance = R * c;
        
        return distance;
    }

    /**
     * Calcula elevação (ângulo acima do horizonte)
     * de um satélite visto de um ponto na Terra
     */
    getElevationAngle(satLat, satLon, satAlt, userLat, userLon) {
        const satDist = this.haversineDistance(userLat, userLon, satLat, satLon);
        const earthRadius = this.constants.EARTH.radiusKm;
        
        // Altura da linha de visada do satélite acima do horizonte
        const elevation = Math.atan2(satAlt, satDist) * 180 / Math.PI;
        
        return elevation;
    }
}

// ========== DADOS DE SATÉLITES CONHECIDOS ==========

const KNOWN_SATELLITES = {
    ISS: {
        name: 'ISS (ZARYA)',
        tle1: '1 25544U 98067A   24001.00000000  .00016717  00000-0  29828-3 0  9001',
        tle2: '2 25544  51.6420  23.2927 0006701 130.5360 325.0288 15.54405134428652',
        noradId: 25544,
        country: 'International',
        type: 'Space Station',
        color: '#00d4ff',
        icon: '🛰️'
    },
    
    HUBBLE: {
        name: 'HUBBLE SPACE TELESCOPE',
        noradId: 20580,
        country: 'USA',
        type: 'Observatory',
        color: '#ff9500',
        icon: '🔭'
    },
    
    STARLINK_1130: {
        name: 'STARLINK-1130',
        noradId: 44713,
        country: 'USA',
        type: 'Communication',
        color: '#ff6b35',
        icon: '📡'
    },
    
    NOAA_18: {
        name: 'NOAA-18',
        noradId: 28654,
        country: 'USA',
        type: 'Weather',
        color: '#00ff88',
        icon: '🌤️'
    },
    
    GPS_IIF_SV_01: {
        name: 'GPS-IIF SV 01',
        noradId: 37753,
        country: 'USA',
        type: 'Navigation',
        color: '#ffd700',
        icon: '🧭'
    }
};

// Exportar para uso em main.js
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        OrbitalCalculator,
        ORBITAL_CONSTANTS,
        KNOWN_SATELLITES
    };
}

