/**
 * CONFIGURAÇÃO
 * Fontes de dados (TLE) usadas pelo laboratório. Constantes físicas ficam
 * em orbital-calc.js (ORBITAL_CONSTANTS), por serem parte do motor de cálculo.
 */
'use strict';

// Fontes do TLE (Two-Line Element) ao vivo da ISS, em ordem de tentativa.
// 1) Celestrak por CATNR (só a ISS) · 2) Celestrak stations.txt (fallback) ·
// 3) TLE embutido em orbital-calc.js, usado só se as duas acima falharem.
const TLE_SOURCES = {
    celestrakCatnr: 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE',
    celestrakStations: 'https://celestrak.com/NORAD/elements/stations.txt',
    requestTimeoutMs: 5000,
    syncIntervalMs: 3600000, // reconsulta a cada 1h
};

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TLE_SOURCES };
}
