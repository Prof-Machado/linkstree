/**
 * CONFIGURATION FILE
 * Arquivo de configuração para personalizar o Centro de Monitoramento Orbital
 * 
 * ⚠️ NOTA: Este arquivo é OPCIONAL. As configurações padrão já funcionam bem.
 * Modifique aqui para personalizar comportamento, cores, e parâmetros.
 */

// ========== CONFIGURAÇÕES GERAIS ==========

const CONFIG = {
    // Modo de Simulação
    simulation: {
        // Período orbital da ISS em minutos (padrão: 92.68)
        issPeriodMin: 92.68,
        
        // Inclinação orbital em graus (padrão: 51.6)
        orbitalInclinationDeg: 51.6,
        
        // Altitude média da ISS em km (padrão: 420)
        issAltitudeKm: 420,
        
        // Período de rotação da Terra em horas (padrão: 23.934)
        earthRotationPeriodH: 23.934,
        
        // Intervalo de sincronização com API em milissegundos (padrão: 3600000 = 1 hora)
        syncIntervalMs: 3600000,
        
        // Usar simulação offline (sem API)
        offlineMode: false,
        
        // Debug mode (loga eventos no console)
        debugMode: true
    },

    // Câmera
    camera: {
        // Distância inicial da câmera em km (padrão: 16000)
        initialDistance: 16000,
        
        // Distância mínima de zoom em km (padrão: 8000)
        minDistance: 8000,
        
        // Distância máxima de zoom em km (padrão: 50000)
        maxDistance: 50000,
        
        // Velocidade de interpolação de zoom (0-1, padrão: 0.1)
        zoomSmoothness: 0.1,
        
        // Modo de câmera padrão ('follow' ou 'free')
        defaultMode: 'follow'
    },

    // Renderização
    rendering: {
        // Ativar sombras (impacto em performance)
        shadowsEnabled: true,
        
        // Qualidade de sombras (128, 256, 512, 1024, 2048, 4096)
        shadowMapSize: 2048,
        
        // Exposição do tom mapping (padrão: 0.8)
        exposureToneMapping: 0.8,
        
        // Número de estrelas no sky field (padrão: 10000)
        starCount: 10000,
        
        // Resolução de textura da Terra (256, 512, 1024, 2048, 4096)
        earthTextureResolution: 2048,
        
        // Atualizar em todos os frames (true) ou otimizar (false)
        continuousRender: true
    },

    // Visibilidade Padrão
    visibility: {
        orbit: true,
        stars: true,
        atmosphere: true,
        trajectory: false,
        hud: true,
        crosshair: true
    },

    // API Configuration
    api: {
        // URL da API da ISS
        issApiUrl: 'https://api.wheretheiss.at/v1/satellites/25544',
        
        // URL alternativa de TLE (Celestrak)
        tleApiUrl: 'https://celestrak.com/NORAD/elements/stations.txt',
        
        // Timeout de requisição em ms (padrão: 5000)
        requestTimeout: 5000,
        
        // Retries em caso de falha (padrão: 3)
        maxRetries: 3
    },

    // UI Configuration
    ui: {
        // Atualizar telemetria a cada X ms (padrão: 100)
        telemetryUpdateRate: 100,
        
        // Mostrar painel de controle por padrão
        showControlPanel: true,
        
        // Mostrar FPS counter
        showFPS: true,
        
        // Mostrar loading screen
        showLoadingScreen: true,
        
        // Duração do loading screen em ms (padrão: 2500)
        loadingScreenDuration: 2500,
        
        // Tema padrão ('dark', 'light')
        theme: 'dark'
    },

    // Cores Personalizadas (pode sobrescrever CSS)
    colors: {
        primary: '#00d4ff',      // Cyan
        secondary: '#00ff88',    // Verde neon
        accent: '#ff6b35',       // Laranja
        highlight: '#b537f2',    // Purple
        background: '#0a0e27',   // Preto profundo
        text: '#ffffff',         // Branco
        textSecondary: '#a8b5c8' // Cinza azulado
    },

    // Satélites Customizados
    satellites: [
        {
            name: 'ISS (ZARYA)',
            noradId: 25544,
            color: '#00d4ff',
            size: 1.0,
            icon: '🛰️',
            showTrajectory: true
        },
        {
            name: 'HUBBLE SPACE TELESCOPE',
            noradId: 20580,
            color: '#ff9500',
            size: 0.8,
            icon: '🔭',
            showTrajectory: false
        },
        {
            name: 'STARLINK-1130',
            noradId: 44713,
            color: '#ff6b35',
            size: 0.6,
            icon: '📡',
            showTrajectory: false
        },
        {
            name: 'NOAA-18',
            noradId: 28654,
            color: '#00ff88',
            size: 0.7,
            icon: '🌤️',
            showTrajectory: false
        },
        {
            name: 'GPS-IIF SV 01',
            noradId: 37753,
            color: '#ffd700',
            size: 0.6,
            icon: '🧭',
            showTrajectory: false
        }
    ],

    // Presets de câmera
    cameraPresets: {
        north: {
            rotation: { x: Math.PI / 2, y: 0 },
            distance: 12000,
            name: 'North Pole'
        },
        south: {
            rotation: { x: -Math.PI / 2, y: 0 },
            distance: 12000,
            name: 'South Pole'
        },
        equator: {
            rotation: { x: 0, y: 0 },
            distance: 12000,
            name: 'Equator'
        },
        space: {
            rotation: { x: 0.3, y: 0.5 },
            distance: 30000,
            name: 'Deep Space'
        },
        issFollow: {
            rotation: { x: 0.3, y: 0 },
            distance: 16000,
            name: 'Follow ISS'
        }
    },

    // Localizações especiais para rápido acesso
    locations: [
        { name: 'São Paulo, Brasil', lat: -23.5505, lon: -46.6333 },
        { name: 'Rio de Janeiro, Brasil', lat: -22.9068, lon: -43.1729 },
        { name: 'New York, USA', lat: 40.7128, lon: -74.0060 },
        { name: 'London, UK', lat: 51.5074, lon: -0.1278 },
        { name: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503 },
        { name: 'Sydney, Australia', lat: -33.8688, lon: 151.2093 },
        { name: 'NASA Kennedy', lat: 28.5921, lon: -80.6039 },
        { name: 'ESA Kourou', lat: 5.2387, lon: -52.8000 }
    ]
};

// ========== FUNÇÃO DE APLICAR CONFIGURAÇÕES ==========

/**
 * Aplica configurações customizadas
 * Chame isso antes de inicializar OrbitalSimulation se quiser customizações
 */
function applyConfiguration(customConfig) {
    // Merge com configurações padrão
    for (let key in customConfig) {
        if (key in CONFIG) {
            if (typeof CONFIG[key] === 'object' && typeof customConfig[key] === 'object') {
                Object.assign(CONFIG[key], customConfig[key]);
            } else {
                CONFIG[key] = customConfig[key];
            }
        }
    }
    
    console.log('⚙️ Configurações aplicadas:', CONFIG);
    return CONFIG;
}

// ========== PRESETS RÁPIDOS ==========

// Preset: Modo Performance
const PRESET_PERFORMANCE = {
    rendering: {
        shadowsEnabled: false,
        starCount: 5000,
        earthTextureResolution: 512,
        continuousRender: false
    }
};

// Preset: Modo Máxima Qualidade
const PRESET_QUALITY = {
    rendering: {
        shadowsEnabled: true,
        shadowMapSize: 4096,
        starCount: 15000,
        earthTextureResolution: 4096,
        continuousRender: true
    }
};

// Preset: Modo Offline
const PRESET_OFFLINE = {
    simulation: {
        offlineMode: true
    },
    api: {
        useCorsProxy: false
    }
};

// Preset: Modo Educacional
const PRESET_EDUCATIONAL = {
    ui: {
        showFPS: true,
        telemetryUpdateRate: 50
    },
    simulation: {
        debugMode: true
    },
    visibility: {
        trajectory: true,
        hud: true,
        crosshair: true
    }
};

// ========== EXEMPLOS DE USO ==========

/*

// EXEMPLO 1: Usar preset de performance
applyConfiguration(PRESET_PERFORMANCE);

// EXEMPLO 2: Customização parcial
applyConfiguration({
    camera: {
        initialDistance: 20000,
        minDistance: 5000
    },
    ui: {
        theme: 'light'
    }
});

// EXEMPLO 3: Adicionar satélites customizados
CONFIG.satellites.push({
    name: 'CUSTOM SATELLITE',
    noradId: 99999,
    color: '#ff00ff',
    size: 0.5,
    icon: '🔴',
    showTrajectory: false
});

// EXEMPLO 4: Usar modo offline
applyConfiguration(PRESET_OFFLINE);

*/

// ========== HELPERS ==========

/**
 * Resetar para configurações padrão
 */
function resetConfiguration() {
    location.reload();
}

/**
 * Exportar configuração atual para JSON
 */
function exportConfiguration() {
    return JSON.stringify(CONFIG, null, 2);
}

/**
 * Importar configuração de JSON
 */
function importConfiguration(jsonString) {
    try {
        const customConfig = JSON.parse(jsonString);
        applyConfiguration(customConfig);
        return true;
    } catch (e) {
        console.error('Erro ao importar configuração:', e);
        return false;
    }
}

/**
 * Salvar configuração no localStorage
 */
function saveConfigurationLocal() {
    localStorage.setItem('orbitSimConfig', JSON.stringify(CONFIG));
    console.log('✅ Configuração salva no localStorage');
}

/**
 * Carregar configuração do localStorage
 */
function loadConfigurationLocal() {
    const saved = localStorage.getItem('orbitSimConfig');
    if (saved) {
        try {
            const config = JSON.parse(saved);
            applyConfiguration(config);
            console.log('✅ Configuração carregada do localStorage');
            return true;
        } catch (e) {
            console.error('Erro ao carregar configuração:', e);
            return false;
        }
    }
    return false;
}

// Carregar configuração ao iniciar (se existir no localStorage)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => loadConfigurationLocal());
} else {
    loadConfigurationLocal();
}

// Exportar para uso
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CONFIG,
        applyConfiguration,
        PRESET_PERFORMANCE,
        PRESET_QUALITY,
        PRESET_OFFLINE,
        PRESET_EDUCATIONAL,
        exportConfiguration,
        importConfiguration,
        saveConfigurationLocal,
        loadConfigurationLocal,
        resetConfiguration
    };
}

