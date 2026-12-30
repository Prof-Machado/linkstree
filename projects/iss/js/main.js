/**
 * ISS ORBITAL COMMAND v4.0
 * Sistema de simulação e rastreamento orbital - Edição Completa
 *
 * Novidades v4.0:
 * - Textura realista da Terra via tile map ESRI/NASA
 * - Modelo ISS NASA GLB carregável + modelo simples
 * - Controle de velocidade da Terra e da simulação
 * - Cálculo de passagens visíveis
 * - Terminator solar (linha dia/noite)
 * - Grade geográfica
 * - Live Stream NASA integrado
 * - HUD completo com mais dados
 * - Painel de simulação avançado
 */

// =====================================================
//  ESTADO GLOBAL
// =====================================================
const STATE = {
    simOffset: 0,           // ms offset da simulação
    simSpeed: 1,            // multiplicador de velocidade
    earthSpeedMult: 1,      // mult rotação Terra (efeito visual, não afeta a física orbital)
    paused: false,
    issModel: 'simple',     // 'simple' | 'detailed'
    userLat: -1.455,
    userLon: -48.5044,
    userLocName: 'Belém, Brasil',
    altHistory: [],
    issData: {
        tle: null,                       // elementos orbitais (parseTLE), fonte da verdade
        tleSource: null,                 // 'celestrak' | 'fallback-url' | 'embedded'
        tleFetchedAt: null,
        syncInterval: TLE_SOURCES.syncIntervalMs,
        selectedKey: 'ISS',              // satélite ativo (chave em KNOWN_SATELLITES); só a ISS sincroniza ao vivo
    },
    earthData: {
        extraSpinDeg: 0,   // giro cosmético acumulado (slider earthSpeedMult)
        _lastRealMs: null,
    },
    visibility: {
        orbit: true, stars: true, atmosphere: true,
        trajectory: false, clouds: true, nightLights: true,
        grid: false, terminator: true,
    },
};

// =====================================================
//  UTILITÁRIOS
// =====================================================
function simNow() {
    if (STATE.paused) return STATE._pausedAt || Date.now() + STATE.simOffset;
    const base = Date.now() + STATE.simOffset;
    // speed > 1 — aceleração a partir do momento de última sinc
    if (STATE.simSpeed !== 1) {
        const elapsed = Date.now() - (STATE._speedBase || Date.now());
        return (STATE._speedBaseTime || base) + elapsed * STATE.simSpeed;
    }
    return base;
}

function formatTime(date) {
    return date.toLocaleTimeString('en-US', { hour12:false, timeZone:'UTC' }) + ' UTC';
}
function formatDate(date) {
    return date.toLocaleDateString('pt-BR', { timeZone:'UTC' });
}

// Tempo sideral médio de Greenwich (graus), usado para converter a posição
// inercial (ECI) do satélite em longitude geográfica real (ECEF).
function gmstDeg(ms) {
    const JD = ms / 86400000 + 2440587.5;
    const T = (JD - 2451545.0) / 36525;
    let g = 280.46061837 + 360.98564736629 * (JD - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
    g = ((g % 360) + 360) % 360;
    return g;
}
console.assert(Math.abs(gmstDeg(Date.UTC(2000,0,1,12,0,0)) - 280.4606) < 0.01, 'gmstDeg: referência J2000 incorreta');

// =====================================================
//  PAINEL DE CONTROLES GLOBAIS (fora da classe)
// =====================================================
function toggleLiveVideo() {
    const panel = document.getElementById('livePanel');
    const iframe = document.getElementById('liveIframe');
    if (panel.classList.contains('visible')) {
        panel.classList.remove('visible');
        iframe.src = '';
    } else {
        panel.classList.add('visible');
        iframe.src = 'https://www.youtube.com/embed/sWasdbDVNvc?autoplay=1&mute=1&controls=1&rel=0';
    }
}

function switchISSModel(type) {
    STATE.issModel = type;
    document.getElementById('btnModelSimple').classList.toggle('active', type === 'simple');
    document.getElementById('btnModelNASA').classList.toggle('active', type === 'detailed');
    if (window.orbitSim) window.orbitSim.rebuildISS();
}

function updateSimSpeed(val) {
    STATE.simSpeed = parseFloat(val);
    STATE._speedBase = Date.now();
    STATE._speedBaseTime = Date.now() + STATE.simOffset;
    document.getElementById('simSpeedVal').textContent = parseFloat(val).toFixed(1) + 'x';
}

function updateEarthSpeed(val) {
    STATE.earthSpeedMult = parseFloat(val);
    document.getElementById('earthSpeedVal').textContent = parseFloat(val).toFixed(1) + 'x';
}

function togglePause() {
    STATE.paused = !STATE.paused;
    STATE._pausedAt = Date.now() + STATE.simOffset;
    document.getElementById('btnPause').textContent = STATE.paused ? 'Retomar' : 'Pausar';
}

function stepForward() {
    STATE.simOffset += 90 * 60 * 1000; // +90 min
    STATE._speedBaseTime = Date.now() + STATE.simOffset;
}

function resetToNow() {
    STATE.simOffset = 0;
    STATE.simSpeed = 1;
    STATE._speedBase = null;
    document.getElementById('simSpeed').value = 1;
    document.getElementById('simSpeedVal').textContent = '1x';
}

function setSimDateTime() {
    const val = document.getElementById('simDateTime').value;
    if (!val) return;
    const target = new Date(val);
    STATE.simOffset = target.getTime() - Date.now();
    STATE._speedBaseTime = target.getTime();
    STATE._speedBase = Date.now();
}

function getMyLocation() {
    if (!navigator.geolocation) { alert('Geolocalização não suportada.'); return; }
    navigator.geolocation.getCurrentPosition(pos => {
        STATE.userLat = pos.coords.latitude;
        STATE.userLon = pos.coords.longitude;
        STATE.userLocName = 'Minha Localização';
        document.getElementById('userLat').value = STATE.userLat.toFixed(4);
        document.getElementById('userLon').value = STATE.userLon.toFixed(4);
        updatePassesLocation();
    });
}

function applyLocation() {
    STATE.userLat = parseFloat(document.getElementById('userLat').value) || -1.455;
    STATE.userLon = parseFloat(document.getElementById('userLon').value) || -48.5044;
    updatePassesLocation();
}

function setLocation(name, country, lat, lon) {
    STATE.userLat = lat;
    STATE.userLon = lon;
    STATE.userLocName = name + ', ' + country;
    document.getElementById('userLat').value = lat;
    document.getElementById('userLon').value = lon;
    updatePassesLocation();
}

function updatePassesLocation() {
    document.getElementById('observerName').textContent = STATE.userLocName;
    document.getElementById('passLocationName').textContent = STATE.userLocName;
    document.getElementById('passLocationCoords').textContent =
        STATE.userLat.toFixed(3) + ' / ' + STATE.userLon.toFixed(3);
}

function toggleHUD() {
    const huds = document.querySelectorAll('.hud, .crosshair, .tracking-badge');
    const show = document.getElementById('showHUD').checked;
    huds.forEach(h => h.style.opacity = show ? '' : '0');
}

// Troca o satélite ativo (STATE.issData.tle): a lógica de propagação não muda,
// só os elementos orbitais usados — todos os outros cálculos (posição, órbita,
// passagens, rastro de solo, Doppler) passam a usar o satélite escolhido.
function selectSat(key) {
    document.querySelectorAll('.sat-item').forEach(el => el.classList.remove('selected'));
    if (typeof event !== 'undefined' && event.currentTarget) event.currentTarget.classList.add('selected');

    const sat = KNOWN_SATELLITES[key];
    if (!sat || !window.orbitSim) return;
    const tle = window.orbitSim.orbitalCalc.parseTLE(sat.name, sat.tle1, sat.tle2);
    if (!tle.valid) return;

    STATE.issData.selectedKey = key;
    STATE.issData.tle = tle;
    const label = document.getElementById('trackingBadgeLabel');
    if (label) label.textContent = `Rastreando ${key === 'ISS' ? 'a ISS' : 'o ' + sat.name.split(' ')[0]}`;
    STATE.issData.tleSource = 'embedded';
    STATE.issData.tleFetchedAt = null;
    window.orbitSim._updateOrbitLine(simNow());
    window.orbitSim._updateTLEStatus();
}

// Monta a lista de satélites na aba "Dados" a partir de KNOWN_SATELLITES —
// um só ponto de verdade para os dados, a UI só reflete o que já existe lá.
function renderSatList() {
    const list = document.getElementById('satList');
    if (!list) return;
    const selected = STATE.issData.selectedKey || 'ISS';
    list.innerHTML = Object.keys(KNOWN_SATELLITES).map(key => {
        const s = KNOWN_SATELLITES[key];
        return `
            <div class="sat-item${key === selected ? ' selected' : ''}" onclick="selectSat('${key}')">
                <div class="sat-dot" style="background:${s.color}"></div>
                <div><div class="sat-name">${s.name}</div><div class="sat-meta">${s.type} · ${s.country} · TLE real</div></div>
            </div>`;
    }).join('');
}

function changeTextureQuality(quality) {
    if (window.orbitSim) window.orbitSim.updateTextureQuality(quality);
}

function calculatePasses() {
    if (!window.orbitSim) return;
    const passes = window.orbitSim.computeNextPasses(STATE.userLat, STATE.userLon, 24);
    const container = document.getElementById('passResults');
    if (!passes.length) {
        container.innerHTML = '<div class="pass-empty">Nenhuma passagem prevista nas próximas 24h com elevação > 10°.</div>';
        return;
    }
    const orb = window.orbitSim;
    container.innerHTML = passes.map(p => `
        <div class="pass-item">
            <div class="pass-time">${p.timeStr}</div>
            <div class="pass-detail">AOS ${p.azIn}° ${orb._azToCompass(p.azIn)} → máx ${p.maxElev.toFixed(1)}° → LOS ${p.azOut}° ${orb._azToCompass(p.azOut)}</div>
            <div class="pass-detail">Duração: ~${p.duration}min</div>
            <div class="ds-pill ${p.quality === 'excellent' ? 'is-ok' : p.quality === 'good' ? 'is-info' : 'is-wait'}">${p.qualityLabel}${p.visible ? ' · Visível a olho nu' : ''}</div>
        </div>
    `).join('');
}

// =====================================================
//  CLASSE PRINCIPAL
// =====================================================
class OrbitalSimulation {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 2000000);

        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, precision: 'highp' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this._onResize(); // câmera e renderer com a proporção real da área 3D
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputEncoding = THREE.sRGBEncoding;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;

        this.orbitalCalc = new OrbitalCalculator();

        // TLE embutido disponível na hora (último recurso); a busca ao vivo
        // em fetchLiveTLE() substitui por um mais novo quando a rede permite.
        const embedded = KNOWN_SATELLITES.ISS;
        STATE.issData.tle = this.orbitalCalc.parseTLE(embedded.name, embedded.tle1, embedded.tle2);
        STATE.issData.tleSource = 'embedded';

        this.cameraMode = 'follow';
        this.cameraDistance = 900;             // entra com zoom na ISS, não na Terra inteira
        this.cameraRotation = { x: 0.4, y: 0 };
        this.cameraTargetDistance = this.cameraDistance;
        this.zoomMin = 650; this.zoomMax = 80000;  // o usuário controla o afastamento até ver a Terra inteira
        this.mouseDown = false;
        this.mouseX = 0; this.mouseY = 0;

        this.objects = {
            earth: null, iss: null, starfield: null,
            orbitLine: null, atmosphere: null, trajectoryLine: null,
            clouds: null, nightLights: null, gridHelper: null,
            terminator: null, sunMarker: null,
        };

        this.fpsCounter = { value: 60, time: Date.now(), frames: 0 };
        this.altHistory = [];
        this.altChartCtx = document.getElementById('altChart').getContext('2d');
        const gtCanvas = document.getElementById('groundTrackChart');
        this.groundTrackCtx = gtCanvas ? gtCanvas.getContext('2d') : null;

        this._initScene();
        this._setupControls();
        this._updateTLEStatus();
        this._loadInitialData();
        this._animate();
        this._setupSync();
        this._startLoadingProgress();

        window.orbitSim = this;
        updatePassesLocation();
        renderSatList();

        // Inicializar datetime input
        const now = new Date();
        const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
        document.getElementById('simDateTime').value = local.toISOString().slice(0, 16);
    }

    // =====================================================
    //  LOADING PROGRESS
    // =====================================================
    _startLoadingProgress() {
        const steps = [
            [300, 15, 'Motor 3D'],
            [700, 35, 'Terra'],
            [1100, 55, 'Estrelas e atmosfera'],
            [1500, 72, 'Estação'],
            [1900, 88, 'API'],
            [2400, 98, 'Órbita'],
        ];
        const prog = document.getElementById('loadingProgress');
        const pct  = document.getElementById('loadingPct');
        const log  = document.getElementById('loadingLog');

        steps.forEach(([delay, p, msg]) => {
            setTimeout(() => {
                prog.style.width = p + '%';
                pct.textContent = p + '%';
                const line = document.createElement('div');
                line.textContent = msg;
                log.appendChild(line);
                log.scrollTop = 9999;
            }, delay);
        });

        setTimeout(() => {
            prog.style.width = '100%';
            pct.textContent = '100%';
            setTimeout(() => {
                document.getElementById('loadingScreen').classList.add('hidden');
            }, 400);
        }, 2800);
    }

    // =====================================================
    //  INIT SCENE
    // =====================================================
    _initScene() {
        this.scene.background = new THREE.Color(0x000005);
        this._createStars();
        this._createLighting();
        this._createEarth();
        this._createISS();
        this._createOrbitLine();
        this._createAtmosphere();
        this._createTerminator();
    }

    // =====================================================
    //  ESTRELAS
    // =====================================================
    _createStars() {
        const geo = new THREE.BufferGeometry();
        const verts = [], cols = [], sizes = [];
        const N = 12000;
        for (let i = 0; i < N; i++) {
            const r = 300000 + Math.random() * 200000;
            const theta = Math.acos(2 * Math.random() - 1);
            const phi = Math.random() * Math.PI * 2;
            verts.push(r * Math.sin(theta) * Math.cos(phi), r * Math.cos(theta), r * Math.sin(theta) * Math.sin(phi));
            const t = Math.random();
            if (t < .6)       cols.push(1, 1, 1);         // brancas
            else if (t < .75) cols.push(.85, .92, 1);     // azuladas
            else if (t < .88) cols.push(1, .95, .7);      // amarelas
            else              cols.push(1, .75, .75);     // avermelhadas
            sizes.push(50 + Math.random() * 150);
        }
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
        geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cols), 3));

        const mat = new THREE.PointsMaterial({ size: 120, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: .9 });
        this.objects.starfield = new THREE.Points(geo, mat);
        this.scene.add(this.objects.starfield);
    }

    // =====================================================
    //  ILUMINAÇÃO SOLAR
    // =====================================================
    _createLighting() {
        // Sol (DirectionalLight)
        const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
        sun.position.set(80000, 20000, 50000);
        sun.castShadow = true;
        sun.shadow.mapSize.width = 4096;
        sun.shadow.mapSize.height = 4096;
        sun.shadow.camera.far = 200000;
        sun.shadow.camera.left = -20000;
        sun.shadow.camera.right = 20000;
        sun.shadow.camera.top = 20000;
        sun.shadow.camera.bottom = -20000;
        sun.shadow.bias = -0.0001;
        this.scene.add(sun);
        this.sunLight = sun;

        // Luz ambiente mínima — espaço profundo
        this.scene.add(new THREE.AmbientLight(0x080820, 0.5));

        // Hemi light para suavizar o lado escuro
        this.scene.add(new THREE.HemisphereLight(0x1a3060, 0x000000, 0.3));

        // Esfera do Sol (visual)
        const sunGeo = new THREE.SphereGeometry(2000, 16, 16);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff4a0 });
        const sunMesh = new THREE.Mesh(sunGeo, sunMat);
        sunMesh.position.copy(sun.position);
        this.scene.add(sunMesh);
    }

    // =====================================================
    //  TERRA — textura procedural HD
    // =====================================================
    _createEarth() {
    const geo = new THREE.SphereGeometry(6371, 128, 128);

    const loaderTex = new THREE.TextureLoader();

    const onFail = () => {
        const tex = this._generateEarthTexture();
        this._buildEarthMesh(geo, tex, null, null);
    };

    // Blue Marble / Black Marble da NASA (visibleearth.nasa.gov), locais
    let loaded = 0;
    let dayTex = null, nightTex = null;

    const tryBuild = () => {
        loaded++;
        if (loaded >= 2) {
            if (dayTex) {
                this._buildEarthMesh(geo, dayTex, null, null, nightTex);
            } else {
                onFail();
            }
        }
    };

    loaderTex.load('assets/dia.jpg', t => {
        t.colorSpace = THREE.SRGBColorSpace || t.colorSpace;
        dayTex = t; tryBuild();
    }, undefined, () => tryBuild());

    loaderTex.load('assets/noite.jpg', t => {
        t.colorSpace = THREE.SRGBColorSpace || t.colorSpace;
        nightTex = t; tryBuild();
    }, undefined, () => tryBuild());
    }


    _loadEarthGLB() {
    /* chamado por três caminhos (texturas, falha e temporizador): carrega uma vez só */
    if (this._glbRequested) return;
    this._glbRequested = true;
    if (!THREE.GLTFLoader) {
        console.warn("GLTFLoader não carregado. Usando Terra procedural.");
        return;
    }

    const loader = new THREE.GLTFLoader();

    loader.load(
        'assets/terra.glb',                    // caminho do seu arquivo
        (gltf) => {
            const model = gltf.scene;

            // Ajustes importantes
            // o terra.glb tem 1000 unidades de diâmetro: escala = raio da Terra (6371 km) / 500
            const s = 6371 / 500;
            model.scale.set(s, s, s);
            model.position.set(0, 0, 0);

            // Rotação inicial (opcional)
            model.rotation.z = 23.44 * Math.PI / 180; // inclinação axial da Terra

            // Guarda referência
            this.objects.earthGLB = model;

            // Adiciona na cena
            this.scene.add(model);

            // Esconde a terra procedural (se existir)
            if (this.objects.earth) {
                this.objects.earth.visible = false;
            }

            console.log("Terra 3D GLB carregada com sucesso.");
        },
        (progress) => {
            console.log(`Carregando Terra: ${(progress.loaded / progress.total * 100).toFixed(1)}%`);
        },
        (error) => {
            console.error("Erro ao carregar Terra GLB:", error);
            // Fallback automático
            if (this.objects.earth) this.objects.earth.visible = true;
        }
    );
    }

    _buildEarthMesh(geo, dayTex, specTex, normTex, nightTex) {
        const mat = new THREE.MeshPhongMaterial({
            map: dayTex,
            specularMap: specTex || undefined,
            normalMap: normTex || undefined,
            normalScale: normTex ? new THREE.Vector2(0.85, 0.85) : undefined,
            specular: new THREE.Color(0x336699),
            shininess: specTex ? 25 : 5,
            emissive: nightTex ? 0xffffff : 0x000000,
            emissiveMap: nightTex || undefined,
            emissiveIntensity: nightTex ? 1.1 : 0,
        });

        if (this.objects.earth) {
            this.objects.earth.material = mat;
            this.objects.earth.material.needsUpdate = true;
        } else {
            const mesh = new THREE.Mesh(geo, mat);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.rotation.z = 23.44 * Math.PI / 180;
            this.objects.earth = mesh;
            this.scene.add(mesh);
            if (!nightTex) this._addNightLights();
            this._addClouds();
        }
    }

    // Textura procedural de fallback — muito melhorada
    _generateEarthTexture() {
        const W = 2048, H = 1024;
        const c = document.createElement('canvas');
        c.width = W; c.height = H;
        const ctx = c.getContext('2d');

        // Oceano com gradiente realista
        const og = ctx.createLinearGradient(0, 0, 0, H);
        og.addColorStop(0,   '#001a4d');
        og.addColorStop(0.2, '#002080');
        og.addColorStop(0.5, '#003399');
        og.addColorStop(0.8, '#002080');
        og.addColorStop(1,   '#001a4d');
        ctx.fillStyle = og; ctx.fillRect(0, 0, W, H);

        // Continentes com cores realistas
        const land = (path, color, detail) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            path(ctx);
            ctx.fill();
            if (detail) { detail(ctx); }
        };

        // América do Norte
        ctx.fillStyle = '#2d6a1e';
        ctx.beginPath();
        ctx.moveTo(320,280); ctx.lineTo(500,220); ctx.lineTo(620,240);
        ctx.lineTo(700,320); ctx.lineTo(680,450); ctx.lineTo(620,520);
        ctx.lineTo(560,580); ctx.lineTo(480,600); ctx.lineTo(400,560);
        ctx.lineTo(340,480); ctx.lineTo(300,400); ctx.closePath();
        ctx.fill();

        // América Central/México
        ctx.fillStyle = '#3a7a28';
        ctx.beginPath();
        ctx.ellipse(560, 640, 60, 80, 0.3, 0, Math.PI*2); ctx.fill();

        // América do Sul
        ctx.fillStyle = '#2a7a18';
        ctx.beginPath();
        ctx.moveTo(500,640); ctx.lineTo(600,600); ctx.lineTo(660,650);
        ctx.lineTo(680,750); ctx.lineTo(650,900); ctx.lineTo(580,970);
        ctx.lineTo(520,950); ctx.lineTo(480,850); ctx.lineTo(460,720);
        ctx.closePath(); ctx.fill();

        // Andes
        ctx.fillStyle = '#8b7355';
        ctx.fillRect(470, 640, 15, 320);

        // Groenlandia
        ctx.fillStyle = '#e8e8f0';
        ctx.beginPath();
        ctx.ellipse(560, 160, 70, 90, -0.3, 0, Math.PI*2); ctx.fill();

        // Europa
        ctx.fillStyle = '#3a7530';
        ctx.beginPath();
        ctx.moveTo(960,260); ctx.lineTo(1060,220); ctx.lineTo(1140,240);
        ctx.lineTo(1160,320); ctx.lineTo(1120,400); ctx.lineTo(1040,440);
        ctx.lineTo(980,420); ctx.lineTo(940,360); ctx.closePath();
        ctx.fill();
        // Península ibérica
        ctx.beginPath(); ctx.ellipse(970, 420, 45, 55, 0, 0, Math.PI*2); ctx.fill();
        // Itália
        ctx.fillStyle = '#3a7530';
        ctx.fillRect(1050, 360, 18, 90);
        // Escandinávia
        ctx.beginPath(); ctx.ellipse(1060, 170, 40, 80, 0.2, 0, Math.PI*2); ctx.fill();

        // África
        ctx.fillStyle = '#4a8a25';
        ctx.beginPath();
        ctx.moveTo(1000,440); ctx.lineTo(1120,420); ctx.lineTo(1220,440);
        ctx.lineTo(1280,520); ctx.lineTo(1300,650); ctx.lineTo(1260,800);
        ctx.lineTo(1180,900); ctx.lineTo(1100,920); ctx.lineTo(1020,870);
        ctx.lineTo(960,760); ctx.lineTo(940,640); ctx.lineTo(960,520);
        ctx.closePath(); ctx.fill();
        // Sahara
        ctx.fillStyle = '#c4a862';
        ctx.beginPath(); ctx.ellipse(1130, 530, 170, 70, 0, 0, Math.PI*2); ctx.fill();
        // Kalahari
        ctx.fillStyle = '#b09050';
        ctx.beginPath(); ctx.ellipse(1130, 830, 80, 50, 0, 0, Math.PI*2); ctx.fill();

        // Ásia
        ctx.fillStyle = '#3d7a28';
        ctx.beginPath();
        ctx.moveTo(1200,200); ctx.lineTo(1500,160); ctx.lineTo(1800,180);
        ctx.lineTo(1950,240); ctx.lineTo(1980,320); ctx.lineTo(1900,400);
        ctx.lineTo(1760,450); ctx.lineTo(1600,480); ctx.lineTo(1400,500);
        ctx.lineTo(1240,480); ctx.lineTo(1160,400); ctx.lineTo(1160,300);
        ctx.closePath(); ctx.fill();

        // Himalaias / Tibet
        ctx.fillStyle = '#8a7060';
        ctx.beginPath(); ctx.ellipse(1560, 380, 200, 40, 0, 0, Math.PI*2); ctx.fill();

        // Deserto Gobi
        ctx.fillStyle = '#c8b870';
        ctx.beginPath(); ctx.ellipse(1700, 280, 130, 60, 0, 0, Math.PI*2); ctx.fill();

        // Índia
        ctx.fillStyle = '#4a8a25';
        ctx.beginPath();
        ctx.moveTo(1440,480); ctx.lineTo(1560,460); ctx.lineTo(1580,600);
        ctx.lineTo(1520,700); ctx.lineTo(1460,700); ctx.lineTo(1400,620);
        ctx.closePath(); ctx.fill();

        // Japão
        ctx.fillStyle = '#3d7a28';
        ctx.beginPath(); ctx.ellipse(1920, 290, 18, 60, 0.3, 0, Math.PI*2); ctx.fill();

        // Austrália
        ctx.fillStyle = '#7a6030';
        ctx.beginPath();
        ctx.moveTo(1700,680); ctx.lineTo(1850,660); ctx.lineTo(1940,700);
        ctx.lineTo(1970,780); ctx.lineTo(1940,870); ctx.lineTo(1840,920);
        ctx.lineTo(1720,900); ctx.lineTo(1660,830); ctx.lineTo(1660,750);
        ctx.closePath(); ctx.fill();
        // Costa leste mais verde
        ctx.fillStyle = '#4a8025';
        ctx.fillRect(1920, 680, 30, 200);

        // Nova Zelândia
        ctx.fillStyle = '#3d7a28';
        ctx.beginPath(); ctx.ellipse(2000, 880, 15, 50, 0.2, 0, Math.PI*2); ctx.fill();

        // Ártico
        ctx.fillStyle = '#d0d8e8';
        ctx.beginPath(); ctx.arc(W/2, 0, 200, 0, Math.PI); ctx.fill();

        // Antártida
        ctx.fillStyle = '#dde8f0';
        ctx.fillRect(0, H-130, W, 130);

        // Ruído suave para texturizar
        const imgData = ctx.getImageData(0, 0, W, H);
        const d = imgData.data;
        for (let i = 0; i < d.length; i+=4) {
            const noise = (Math.random()-0.5)*18;
            if (d[i]>10) { d[i]+=noise; d[i+1]+=noise*0.9; d[i+2]+=noise*0.7; }
        }
        ctx.putImageData(imgData, 0, 0);

        return new THREE.CanvasTexture(c);
    }

    _addNightLights() {
        const W = 2048, H = 1024;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, W, H);

        const cities = [
            // Américas
            {x:340,y:380,r:22}, {x:420,y:440,r:18}, {x:370,y:460,r:15},
            {x:380,y:490,r:20}, {x:310,y:430,r:14}, {x:460,y:510,r:12},
            {x:500,y:380,r:12}, {x:280,y:370,r:10}, {x:550,y:760,r:16},
            {x:580,y:820,r:14}, {x:520,y:790,r:12},
            // Europa
            {x:1020,y:310,r:20}, {x:1050,y:320,r:18}, {x:990,y:300,r:15},
            {x:1070,y:290,r:14}, {x:1040,y:360,r:12}, {x:1120,y:280,r:16},
            {x:1030,y:280,r:18}, {x:1080,y:300,r:14},
            // Médio Oriente / Índia
            {x:1300,y:430,r:18}, {x:1320,y:460,r:14}, {x:1500,y:560,r:16},
            {x:1460,y:580,r:12}, {x:1520,y:520,r:14},
            // Ásia Oriental
            {x:1620,y:360,r:20}, {x:1680,y:350,r:22}, {x:1720,y:380,r:18},
            {x:1820,y:310,r:24}, {x:1870,y:330,r:20}, {x:1900,y:280,r:18},
            {x:1920,y:300,r:22}, {x:1780,y:420,r:15},
            // Austrália
            {x:1820,y:780,r:18}, {x:1870,y:760,r:15}, {x:1930,y:740,r:14},
            // África
            {x:1040,y:680,r:16}, {x:1050,y:720,r:14}, {x:1100,y:540,r:12},
        ];

        cities.forEach(city => {
            const g = ctx.createRadialGradient(city.x, city.y, 0, city.x, city.y, city.r * 2.5);
            g.addColorStop(0,   'rgba(255,220,120,0.9)');
            g.addColorStop(0.3, 'rgba(255,180,80,0.5)');
            g.addColorStop(1,   'rgba(255,150,50,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(city.x, city.y, city.r*2.5, 0, Math.PI*2); ctx.fill();
        });

        const tex = new THREE.CanvasTexture(c);
        const geo = new THREE.SphereGeometry(6372, 64, 64);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
        this.objects.nightLights = new THREE.Mesh(geo, mat);
        this.objects.earth.add(this.objects.nightLights);
    }

    _addClouds() {
        const W = 2048, H = 1024;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, W, H);

        // Frentes climatológicas principais
        const patches = [
            // ITCZ (equador)
            ...Array.from({length:30}, (_, i) => ({x: i * 70 + Math.random()*60, y: 480 + (Math.random()-0.5)*60, rx: 80+Math.random()*120, ry: 25+Math.random()*40, a: 0.25+Math.random()*0.2})),
            // Tempestades midlat Norte
            ...Array.from({length:15}, (_,i) => ({x: i * 140, y: 300+Math.random()*80, rx: 100+Math.random()*160, ry: 40+Math.random()*60, a: 0.2+Math.random()*0.25})),
            // Tempestades midlat Sul
            ...Array.from({length:15}, (_,i) => ({x: i * 140 + 70, y: 720+Math.random()*60, rx: 110+Math.random()*150, ry: 40+Math.random()*55, a: 0.2+Math.random()*0.25})),
            // Cobertura polar
            ...Array.from({length:8}, (_,i) => ({x: i * 260, y: 100+Math.random()*80, rx: 200+Math.random()*200, ry: 60+Math.random()*80, a: 0.3+Math.random()*0.3})),
            ...Array.from({length:8}, (_,i) => ({x: i * 260, y: 920+Math.random()*60, rx: 200+Math.random()*200, ry: 60+Math.random()*70, a: 0.3+Math.random()*0.3})),
        ];

        patches.forEach(p => {
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(p.rx, p.ry));
            g.addColorStop(0,   `rgba(255,255,255,${p.a})`);
            g.addColorStop(0.5, `rgba(255,255,255,${p.a*0.5})`);
            g.addColorStop(1,   'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.save();
            ctx.scale(p.rx / Math.max(p.rx, p.ry), p.ry / Math.max(p.rx, p.ry));
            ctx.beginPath();
            ctx.arc(p.x / (p.rx/Math.max(p.rx,p.ry)), p.y / (p.ry/Math.max(p.rx,p.ry)), Math.max(p.rx,p.ry), 0, Math.PI*2);
            ctx.fill();
            ctx.restore();
        });

        const tex = new THREE.CanvasTexture(c);
        const geo = new THREE.SphereGeometry(6373, 64, 64);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.55, depthWrite: false });
        this.objects.clouds = new THREE.Mesh(geo, mat);
        this.objects.earth.add(this.objects.clouds);
    }

    // =====================================================
    //  ISS MODEL
    // =====================================================
    _createISS() {
        this.objects.iss = new THREE.Group();
        this.scene.add(this.objects.iss);
        this._loadISSModel();
    }

    // Modelo real da NASA (ISS_stationary.glb, comprimido Draco+WebP). Cai para o
    // modelo procedural se o GLTFLoader ou o arquivo falharem.
    _loadISSModel() {
        if (!THREE.GLTFLoader) { this._buildSimpleISS(); return; }
        const loader = new THREE.GLTFLoader();
        if (THREE.DRACOLoader) {
            const draco = new THREE.DRACOLoader();
            draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
            loader.setDRACOLoader(draco);
        }
        loader.load(
            'assets/iss.glb',
            (gltf) => {
                const g = this.objects.iss;
                while (g.children.length) g.remove(g.children[0]);
                const model = gltf.scene;
                model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
                // Normaliza a escala: o modelo da NASA vem em metros reais (~109m de envergadura)
                const box = new THREE.Box3().setFromObject(model);
                const size = box.getSize(new THREE.Vector3());
                const span = Math.max(size.x, size.y, size.z) || 1;
                const scale = 440 / span;   // mesma escala visual usada pelo modelo procedural (envergadura ≈ 440 un.)
                model.scale.setScalar(scale);
                const center = box.getCenter(new THREE.Vector3()).multiplyScalar(scale);
                model.position.sub(center);
                g.add(model);
                this._issModelReal = true;
            },
            undefined,
            () => { console.warn('ISS GLB indisponível, usando modelo procedural.'); this._buildSimpleISS(); }
        );
    }

    _buildSimpleISS() {
        const g = this.objects.iss;
        while(g.children.length) g.remove(g.children[0]);

        const metalMat = new THREE.MeshPhongMaterial({ color: 0xdddddd, shininess: 120 });
        const panelMat = new THREE.MeshPhongMaterial({ color: 0x2255aa, shininess: 60, emissive: 0x0a1a44 });
        const radMat   = new THREE.MeshPhongMaterial({ color: 0xee8855, shininess: 40 });
        const goldMat  = new THREE.MeshPhongMaterial({ color: 0xccaa44, shininess: 80 });

        // Truss central
        const truss = new THREE.Mesh(new THREE.BoxGeometry(120, 8, 8), metalMat);
        g.add(truss);

        // Módulos habitáveis
        const modGeo = new THREE.CylinderGeometry(9, 9, 40, 16);
        const modPositions = [
            [0,0,0], [42,0,0], [-42,0,0], [0,0,14], [0,0,-14]
        ];
        modPositions.forEach(([x,y,z]) => {
            const m = new THREE.Mesh(modGeo, metalMat);
            m.rotation.z = Math.PI/2;
            m.position.set(x, y, z);
            m.castShadow = true;
            g.add(m);
        });

        // Painéis solares (8 pares)
        const solarGeo = new THREE.BoxGeometry(55, 1.5, 18);
        const positions = [
            [50, 0, 0], [50, 0, 0], [-50, 0, 0], [-50, 0, 0],
        ];
        [[-58,2,0],[58,2,0],[-82,2,0],[82,2,0],[-58,-2,0],[58,-2,0],[-82,-2,0],[82,-2,0]].forEach(([x,y,z]) => {
            const p = new THREE.Mesh(solarGeo, panelMat);
            p.position.set(x, y, z);
            p.castShadow = true;
            g.add(p);
        });

        // Painéis solares transversais (ROSA)
        const solarGeo2 = new THREE.BoxGeometry(18, 1.5, 55);
        [[0,2,50],[0,2,-50],[0,-2,50],[0,-2,-50]].forEach(([x,y,z]) => {
            const p = new THREE.Mesh(solarGeo2, panelMat);
            p.position.set(x, y, z);
            g.add(p);
        });

        // Radiadores
        const radGeo = new THREE.BoxGeometry(8, 22, 2);
        [[-30,14,3],[30,14,3],[-30,-14,3],[30,-14,3]].forEach(([x,y,z]) => {
            const r = new THREE.Mesh(radGeo, radMat);
            r.position.set(x, y, z);
            g.add(r);
        });

        // Cápsula Soyuz
        const soyuzGeo = new THREE.CylinderGeometry(5, 7, 28, 12);
        const soyuz = new THREE.Mesh(soyuzGeo, goldMat);
        soyuz.position.set(0, -14, 0);
        g.add(soyuz);

        g.scale.set(4, 4, 4);
    }

    rebuildISS() {
        if (STATE.issModel === 'detailed') this._buildDetailedISS();
        else this._buildSimpleISS();
    }

    // Modelo detalhado, montado em código (sem download): treliça integrada,
    // 8 asas solares com células, radiadores, segmento americano e russo,
    // e as naves acopladas. Proporções aproximadas da ISS real (≈ 109 × 73 m).
    _buildDetailedISS() {
        const g = this.objects.iss;
        while (g.children.length) g.remove(g.children[0]);

        // Textura das asas: grade de células fotovoltaicas desenhada num canvas
        const cv = document.createElement('canvas');
        cv.width = 64; cv.height = 256;
        const cx = cv.getContext('2d');
        cx.fillStyle = '#1a2f66'; cx.fillRect(0, 0, 64, 256);
        cx.strokeStyle = '#c9a54a'; cx.lineWidth = 1;
        for (let y = 0; y <= 256; y += 8) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(64, y); cx.stroke(); }
        cx.beginPath(); cx.moveTo(32, 0); cx.lineTo(32, 256); cx.stroke();
        const cellTex = new THREE.CanvasTexture(cv);

        const M = {
            truss: new THREE.MeshPhongMaterial({ color: 0xbfc4c9, shininess: 90 }),
            module: new THREE.MeshPhongMaterial({ color: 0xeeeeee, shininess: 70 }),
            russian: new THREE.MeshPhongMaterial({ color: 0xd9d2c0, shininess: 50 }),
            solar: new THREE.MeshPhongMaterial({ map: cellTex, shininess: 100, specular: 0x6688cc, side: THREE.DoubleSide }),
            radiator: new THREE.MeshPhongMaterial({ color: 0xf4f4f4, shininess: 20, side: THREE.DoubleSide }),
            gold: new THREE.MeshPhongMaterial({ color: 0xc9a24a, shininess: 80 }),
            dark: new THREE.MeshPhongMaterial({ color: 0x333840, shininess: 30 }),
        };
        const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
            m.castShadow = true; g.add(m); return m;
        };
        const tube = (r, len, mat, x, y, z, axis) => add(
            new THREE.CylinderGeometry(r, r, len, 20), mat, x, y, z,
            axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);

        // Treliça integrada (eixo X) com as juntas rotativas
        add(new THREE.BoxGeometry(110, 3.2, 3.2), M.truss, 0, 6, 0);
        [-34, 34].forEach(x => tube(2.4, 3, M.dark, x, 6, 0, 'x'));

        // 8 asas solares: 4 em cada ponta, abertas acima e abaixo da treliça
        [-48, -40, 40, 48].forEach(x => {
            [1, -1].forEach(side => {
                add(new THREE.BoxGeometry(5.5, 0.25, 34), M.solar, x, 6, side * 19);
                tube(0.25, 34, M.truss, x, 6.3, side * 19, 'z');
            });
        });

        // Radiadores (brancos) perpendiculares à treliça
        [-20, -14, 14, 20].forEach(x => add(new THREE.BoxGeometry(3.2, 0.2, 18), M.radiator, x, 6, -12, 0, 0, Math.PI / 2));

        // Segmento americano (eixo Z): Destiny, Harmony, Unity, Columbus, Kibo
        tube(2.2, 8.5, M.module, 0, 0, 2, 'z');       // Destiny
        tube(2.2, 7, M.module, 0, 0, 10, 'z');        // Harmony
        tube(2.2, 5.5, M.module, 0, 0, -4.5, 'z');    // Unity
        tube(2.2, 7, M.module, -5, 0, 10, 'x');       // Columbus
        tube(2.2, 11, M.module, 7, 0, 10, 'x');       // Kibo
        tube(1.6, 4, M.gold, 0, 0, 15.5, 'z');        // Dragon acoplada

        // Segmento russo: Zarya, Zvezda e Soyuz
        tube(2.0, 12, M.russian, 0, 0, -13, 'z');     // Zarya
        tube(2.1, 13, M.russian, 0, 0, -25.5, 'z');   // Zvezda
        tube(1.3, 6, M.gold, 0, -3.5, -21, 'y');      // Soyuz
        [-1, 1].forEach(s => add(new THREE.BoxGeometry(10, 0.2, 3), M.solar, s * 8, 0, -27));   // asas do Zvezda

        g.scale.set(4.2, 4.2, 4.2);
    }

    // =====================================================
    //  ÓRBITA
    // =====================================================
    _createOrbitLine() {
        const mat = new THREE.LineBasicMaterial({ color: 0x5aa8f5, transparent: true, opacity: 0.6 });
        this.objects.orbitLine = new THREE.Line(new THREE.BufferGeometry(), mat);
        this.scene.add(this.objects.orbitLine);
        this._updateOrbitLine(simNow());
    }

    // Reconstrói a elipse orbital real (excêntrica, com o plano já precessado
    // por J2 no instante t), para que a linha acompanhe a deriva do RAAN.
    _updateOrbitLine(nowMs) {
        if (!STATE.issData.tle || !this.objects.orbitLine) return;
        const pts = this.orbitalCalc.getOrbitShapePoints(STATE.issData.tle, nowMs, 180)
            .map(p => new THREE.Vector3(p.x, p.y, p.z));
        this.objects.orbitLine.geometry.dispose();
        this.objects.orbitLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    }

    // =====================================================
    //  ATMOSFERA
    // =====================================================
    _createAtmosphere() {
        const geo = new THREE.SphereGeometry(6480, 64, 64);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x4499ff, transparent: true, opacity: 0.12,
            side: THREE.BackSide, depthWrite: false,
        });
        this.objects.atmosphere = new THREE.Mesh(geo, mat);
        this.scene.add(this.objects.atmosphere);

        // Glow adicional
        const geoGlow = new THREE.SphereGeometry(6600, 32, 32);
        const matGlow = new THREE.MeshBasicMaterial({
            color: 0x2266cc, transparent: true, opacity: 0.05,
            side: THREE.BackSide, depthWrite: false,
        });
        const glow = new THREE.Mesh(geoGlow, matGlow);
        this.scene.add(glow);
    }

    // =====================================================
    //  TERMINATOR (linha dia/noite)
    // =====================================================
    _createTerminator() {
        // Esfera semi-transparente no lado noturno
        const geo = new THREE.SphereGeometry(6372, 64, 64);
        const mat = new THREE.MeshBasicMaterial({
            color: 0x000020, transparent: true, opacity: 0.5,
            side: THREE.BackSide, depthWrite: false,
        });
        this.objects.terminator = new THREE.Mesh(geo, mat);
        this.scene.add(this.objects.terminator);
    }

    // =====================================================
    //  CONTROLES
    // =====================================================
    _setupControls() {
        let lastTouchDist = null;

        this.canvas.addEventListener('mousedown', e => {
            this.mouseDown = true;
            this.mouseX = e.clientX; this.mouseY = e.clientY;
        });
        document.addEventListener('mousemove', e => {
            if (!this.mouseDown || this.cameraMode === 'follow' || this.cameraMode === 'iss') return;
            const dx = e.clientX - this.mouseX, dy = e.clientY - this.mouseY;
            this.cameraRotation.y += dx * 0.005;
            this.cameraRotation.x -= dy * 0.005;
            this.cameraRotation.x = Math.max(-Math.PI/2, Math.min(Math.PI/2, this.cameraRotation.x));
            this.mouseX = e.clientX; this.mouseY = e.clientY;
        });
        document.addEventListener('mouseup', () => { this.mouseDown = false; });

        this.canvas.addEventListener('wheel', e => {
            e.preventDefault();
            this.cameraTargetDistance += e.deltaY * 1.5;
            this.cameraTargetDistance = Math.max(this.zoomMin, Math.min(this.zoomMax, this.cameraTargetDistance));
        }, { passive: false });

        // Touch zoom
        this.canvas.addEventListener('touchmove', e => {
            if (e.touches.length === 2) {
                const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                if (lastTouchDist) this.cameraTargetDistance -= (d - lastTouchDist) * 30;
                lastTouchDist = d;
                this.cameraTargetDistance = Math.max(this.zoomMin, Math.min(this.zoomMax, this.cameraTargetDistance));
            }
        });
        this.canvas.addEventListener('touchend', () => { lastTouchDist = null; });

        document.addEventListener('keydown', e => {
            if (e.key === 'ArrowUp')   this.cameraTargetDistance -= 800;
            if (e.key === 'ArrowDown') this.cameraTargetDistance += 800;
            if (e.key === 'f') this.setCameraMode(this.cameraMode === 'follow' ? 'free' : 'follow');
            this.cameraTargetDistance = Math.max(this.zoomMin, Math.min(this.zoomMax, this.cameraTargetDistance));
        });

        window.addEventListener('resize', () => this._onResize());

        document.querySelectorAll('.tab').forEach(btn => {
            btn.addEventListener('click', e => {
                const tab = e.currentTarget.dataset.tab;
                document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                e.currentTarget.classList.add('active');
                document.getElementById('tab-' + tab).classList.add('active');
            });
        });
    }

    // =====================================================
    //  CÂMERA
    // =====================================================
    setCameraMode(mode) {
        this.cameraMode = mode;
        ['camFollow','camFree','camEarth','camISS'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.remove('btn-active','active');
        });
        const map = { follow:'camFollow', free:'camFree', earth:'camEarth', iss:'camISS' };
        const el = document.getElementById(map[mode]);
        if (el) el.classList.add('btn-active');
    }

    cameraPreset(preset) {
        const presets = {
            north:  { x: Math.PI/2, y:0, d:14000 },
            south:  { x:-Math.PI/2, y:0, d:14000 },
            equator:{ x:0, y:0, d:14000 },
            space:  { x:0.4, y:0.6, d:40000 },
            brazil: { x:-0.2, y:-0.85, d:14000 },
            nasa:   { x:0.5, y:1.37, d:14000 },
        };
        const p = presets[preset];
        if (!p) return;
        this.cameraMode = 'free';
        this.cameraRotation = { x: p.x, y: p.y };
        this.cameraTargetDistance = p.d;
    }

    _updateCamera() {
        this.cameraDistance += (this.cameraTargetDistance - this.cameraDistance) * 0.08;

        if (this.cameraMode === 'follow') {
            // Câmera ancorada na ISS: fica no prolongamento radial (afastando da Terra),
            // sempre olhando para a estação. cameraDistance pequeno = zoom na ISS;
            // ao aumentar (zoom-out do usuário), a Terra aparece inteira ao fundo.
            const issPos = this.objects.iss.position;
            const outDir = new THREE.Vector3().copy(issPos).normalize();
            const camPos = new THREE.Vector3().copy(issPos)
                .add(outDir.multiplyScalar(this.cameraDistance))
                .add(new THREE.Vector3(0, this.cameraDistance * 0.15, 0));
            this.camera.position.copy(camPos);
            this.camera.lookAt(issPos);
        } else if (this.cameraMode === 'iss') {
            // Camera centrada na ISS olhando para a Terra
            this.camera.position.copy(this.objects.iss.position).multiplyScalar(1.05);
            this.camera.lookAt(0, 0, 0);
        } else if (this.cameraMode === 'earth') {
            const dist = Math.max(this.cameraDistance, 9000);
            const x = dist * Math.sin(this.cameraRotation.y) * Math.cos(this.cameraRotation.x);
            const y = dist * Math.sin(this.cameraRotation.x);
            const z = dist * Math.cos(this.cameraRotation.y) * Math.cos(this.cameraRotation.x);
            this.camera.position.set(x, y, z);
            this.camera.lookAt(0, 0, 0);
        } else {
            const x = this.cameraDistance * Math.sin(this.cameraRotation.y) * Math.cos(this.cameraRotation.x);
            const y = this.cameraDistance * Math.sin(this.cameraRotation.x);
            const z = this.cameraDistance * Math.cos(this.cameraRotation.y) * Math.cos(this.cameraRotation.x);
            this.camera.position.set(x, y, z);
            this.camera.lookAt(0, 0, 0);
        }
    }

    // =====================================================
    //  TLE AO VIVO
    // =====================================================
    _loadInitialData() { this.fetchLiveTLE(); }

    // Busca um TLE atual (Celestrak); a resposta é tratada só como texto TLE,
    // nunca executada. Em falha de rede/CORS (esperado ao abrir local), cai
    // graciosamente para a URL alternativa e depois para o TLE embutido.
    async _fetchTleFrom(url, extract) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), TLE_SOURCES.requestTimeoutMs);
        try {
            const res = await fetch(url, { signal: ctrl.signal });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const text = await res.text();
            return extract(text);
        } catch (e) {
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    async fetchLiveTLE() {
        // A sincronização ao vivo só existe para a ISS (fonte Celestrak por CATNR);
        // os demais satélites usam só o TLE embutido (ver KNOWN_SATELLITES).
        if (STATE.issData.selectedKey && STATE.issData.selectedKey !== 'ISS') return;
        let lines = await this._fetchTleFrom(TLE_SOURCES.celestrakCatnr, text => {
            const l = text.trim().split('\n').map(s => s.trim()).filter(Boolean);
            if (l.length >= 3) return [l[0], l[1], l[2]];
            if (l.length === 2) return ['ISS (ZARYA)', l[0], l[1]];
            return null;
        });
        let source = 'celestrak';

        if (!lines) {
            lines = await this._fetchTleFrom(TLE_SOURCES.celestrakStations, text => {
                const all = text.split('\n').map(s => s.trim());
                const idx = all.findIndex(l => l.toUpperCase().includes('ISS (ZARYA)'));
                if (idx < 0 || !all[idx + 1] || !all[idx + 2]) return null;
                return [all[idx], all[idx + 1], all[idx + 2]];
            });
            source = 'fallback-url';
        }

        if (lines && this.orbitalCalc.validateTLE(lines[1], lines[2])) {
            const tle = this.orbitalCalc.parseTLE(lines[0], lines[1], lines[2]);
            if (tle.valid) {
                STATE.issData.tle = tle;
                STATE.issData.tleSource = source;
                STATE.issData.tleFetchedAt = new Date();
                this._updateOrbitLine(simNow());
            }
        }
        this._updateTLEStatus();
    }

    _setupSync() {
        setInterval(() => this.fetchLiveTLE(), STATE.issData.syncInterval);
    }

    _updateTLEStatus() {
        const el = document.getElementById('apiStatus');
        const tle = STATE.issData.tle;
        if (!el || !tle) return;
        const epochStr = new Date(tle.epochMs).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
        if (STATE.issData.tleSource === 'embedded') {
            el.textContent = `TLE de ${epochStr}, offline`;
            el.className = 'val-yellow';
        } else {
            el.textContent = 'TLE ao vivo';
            el.className = 'val-green';
        }
        const syncStatus = document.getElementById('syncStatus');
        if (syncStatus) syncStatus.textContent = el.textContent;

        const lastSync = document.getElementById('lastSync');
        if (lastSync) lastSync.textContent = (STATE.issData.tleFetchedAt || new Date(tle.epochMs)).toLocaleTimeString('en-US', { hour12: false });

        const nextSync = document.getElementById('nextSync');
        if (nextSync) {
            const base = STATE.issData.tleFetchedAt ? STATE.issData.tleFetchedAt.getTime() : Date.now();
            const min = Math.max(0, Math.round((base + STATE.issData.syncInterval - Date.now()) / 60000));
            nextSync.textContent = `em ${min}m`;
        }
    }

    // =====================================================
    //  POSIÇÃO ORBITAL (mecânica de dois corpos a partir do TLE)
    // =====================================================

    // Geografia ECEF (lat/lon real, corrigida pela rotação da Terra) do
    // satélite ativo num instante t — usada por passagens, rastro de solo e Doppler.
    _satGeoAt(t) {
        const tle = STATE.issData.tle;
        const pos = this.orbitalCalc.getCartesianPosition(tle, t);
        const geoEci = this.orbitalCalc.cartesianToGeographic(pos.x, pos.y, pos.z);
        const lonEcef = ((geoEci.longitude - gmstDeg(t)) % 360 + 540) % 360 - 180;
        return { latitude: geoEci.latitude, longitude: lonEcef, altitude: geoEci.altitude, distance: geoEci.distance };
    }

    _updateOrbitalPosition() {
        if (STATE.paused) return this._lastOrbital;
        if (!STATE.issData.tle) return this._lastOrbital;

        const now = simNow();
        const position = this.orbitalCalc.getCartesianPosition(STATE.issData.tle, now);
        this.objects.iss.position.set(position.x, position.y, position.z);

        // Orientar ISS para a Terra
        this.objects.iss.lookAt(0, 0, 0);

        // Rotação real da Terra (GMST) + giro cosmético opcional do slider
        const realMs = Date.now();
        if (STATE.earthData._lastRealMs != null) {
            const dtMs = realMs - STATE.earthData._lastRealMs;
            STATE.earthData.extraSpinDeg += (STATE.earthSpeedMult - 1) * (360 / (23.934 * 3600 * 1000)) * dtMs;
        }
        STATE.earthData._lastRealMs = realMs;
        const gmst = gmstDeg(now);
        if (this.objects.earth) {
            this.objects.earth.rotation.y = (gmst + STATE.earthData.extraSpinDeg) * Math.PI / 180;
        }

        // Terminator: posicionar lado noturno oposto ao sol
        if (this.objects.terminator) {
            const sunDir = new THREE.Vector3().copy(this.sunLight.position).normalize();
            this.objects.terminator.position.set(
                -sunDir.x * 100,
                -sunDir.y * 100,
                -sunDir.z * 100
            );
        }

        // Nuvens giram mais devagar
        if (this.objects.clouds) {
            this.objects.clouds.rotation.y += 0.000003 * STATE.earthSpeedMult;
        }

        // Converter ECI -> longitude geográfica real (ECEF), subtraindo o GMST
        const geo = this._satGeoAt(now);

        this._updateOrbitLine(now);

        this._lastOrbital = { position, geo };
        return this._lastOrbital;
    }

    _updateTrajectory() {
        if (this.objects.trajectoryLine) { this.scene.remove(this.objects.trajectoryLine); this.objects.trajectoryLine = null; }
        if (!STATE.visibility.trajectory || !STATE.issData.tle) return;

        const tle = STATE.issData.tle;
        const now = simNow();
        const periodMin = (2 * Math.PI / tle.n) / 60;
        const points = [];
        for (let min = 0; min <= periodMin; min++) {
            const p = this.orbitalCalc.getCartesianPosition(tle, now + min * 60000);
            points.push(new THREE.Vector3(p.x, p.y, p.z));
        }
        const geo = new THREE.BufferGeometry().setFromPoints(points);
        const mat = new THREE.LineBasicMaterial({ color: 0xa9c6d4, transparent: true, opacity: 0.85 });
        this.objects.trajectoryLine = new THREE.Line(geo, mat);
        this.scene.add(this.objects.trajectoryLine);
    }

    // =====================================================
    //  ATUALIZAR UI
    // =====================================================
    _updateUI() {
        const orb = this._updateOrbitalPosition();
        if (!orb) return;
        const { geo } = orb;

        // Telemetria
        const br = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
        const lat = br(geo.latitude, 4) + '°';
        const lon = br(geo.longitude, 4) + '°';
        const alt = Math.round(geo.altitude) + ' km';

        document.getElementById('issLat').textContent = lat;
        document.getElementById('issLon').textContent = lon;
        document.getElementById('issAlt').textContent = alt;
        document.getElementById('hudLat').textContent = lat;
        document.getElementById('hudLon').textContent = lon;
        document.getElementById('hudAlt').textContent = alt;

        const locName = this._getLocationName(geo.latitude, geo.longitude);
        document.getElementById('issLocation').textContent = locName;
        document.getElementById('issCountry').textContent = this._getCountry(geo.latitude, geo.longitude);
        document.getElementById('hudRegion').textContent = locName;

        // Hora UTC
        const now = new Date(Date.now() + STATE.simOffset);
        const timeStr = formatTime(now);
        const dateStr = formatDate(now);
        ['timeDisplay','timeUTC'].forEach(id => { const el = document.getElementById(id); if(el) el.textContent = timeStr; });
        document.getElementById('dateDisplay').textContent = dateStr;

        // Dia/noite no ponto sub-satélite (informativo, não é o critério de visibilidade)
        const isDay = this._isDay(geo.latitude, geo.longitude);
        document.getElementById('issDayNight').textContent = isDay ? 'Dia' : 'Noite';

        // Observer
        const dist = this.orbitalCalc.haversineDistance(STATE.userLat, STATE.userLon, geo.latitude, geo.longitude);
        const elev = this.orbitalCalc.getElevationAngle(geo.latitude, geo.longitude, geo.altitude, STATE.userLat, STATE.userLon);
        const visibleNow = this._isVisibleToObserver(elev, geo, now);
        document.getElementById('observerDist').textContent = Math.round(dist) + ' km';
        document.getElementById('observerElev').textContent = elev.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '°';
        document.getElementById('observerVisible').textContent = visibleNow ? 'Sim' : 'Não';
        document.getElementById('issVisibility').textContent = visibleNow ? 'Visível agora' : 'Não visível';
        document.getElementById('hudNextPass').textContent = elev > 10 ? 'AGORA!' : this._nextPassLabel();
        this._updateDopplerLive(elev, geo);

        // Rastro de solo (recalculado só a cada poucos segundos — é caro demais para 60fps)
        if (!this._lastGroundTrackAt || Date.now() - this._lastGroundTrackAt > 4000) {
            this._lastGroundTrackAt = Date.now();
            this._drawGroundTrack();
        }

        // Invariante: período pela 3ª lei de Kepler vs período implícito pelo TLE
        const tle = STATE.issData.tle;
        if (tle) {
            const pc = this.orbitalCalc.getPeriodCheck(tle);
            const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
            setTxt('hudPeriod', br(pc.tKeplerMin, 2) + ' min');
            setTxt('hudPeriodCheck', 'Δ ' + pc.deviationPct.toExponential(2) + '%');
            setTxt('hudIncl', br(tle.inclinationDeg, 2) + '°');
            setTxt('issPeriod', br(pc.tKeplerMin, 2) + ' min');
            setTxt('issInc', br(tle.inclinationDeg, 2) + '°');
            setTxt('issOrbits', br(tle.meanMotionRevDay, 2));
            setTxt('issRadius', Math.round(tle.a).toLocaleString('pt-BR') + ' km');
        }

        // FPS
        this._updateFPS();

        // Alt history
        this.altHistory.push(geo.altitude);
        if (this.altHistory.length > 100) this.altHistory.shift();
        this._drawAltChart();
    }

    _drawAltChart() {
        const canvas = document.getElementById('altChart');
        const ctx = this.altChartCtx;
        const W = canvas.offsetWidth || 300, H = 80;
        canvas.width = W; canvas.height = H;
        ctx.clearRect(0, 0, W, H);

        if (this.altHistory.length < 2) return;

        const min = 400, max = 450;
        ctx.strokeStyle = '#83a8ba';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        this.altHistory.forEach((v, i) => {
            const x = (i / (this.altHistory.length - 1)) * W;
            const y = H - ((v - min) / (max - min)) * (H - 10) - 5;
            i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Fill
        ctx.lineTo(W, H); ctx.lineTo(0, H);
        ctx.fillStyle = 'rgba(90,168,245,0.14)'; ctx.fill();

        // Label atual
        const cur = this.altHistory[this.altHistory.length - 1];
        ctx.fillStyle = '#a9c6d4'; ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
        ctx.fillText(cur.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' km', 4, 12);
    }

    // Doppler ao vivo (aba Passagens): só faz sentido durante uma passagem visível
    // (elevação > 10°). Usa a frequência real de voz/APRS da ISS (ARISS/NASA).
    _updateDopplerLive(elev, geoNow) {
        const el = document.getElementById('dopplerLive');
        if (!el) return;
        if (elev <= 10) { el.textContent = '— (satélite fora de alcance)'; return; }
        const geoNext = this._satGeoAt(simNow() + 1000);
        const d = this.orbitalCalc.getDopplerShift(geoNow, geoNext, 1, STATE.userLat, STATE.userLon, ARISS_VOICE_FREQ_HZ);
        const sign = d.dopplerHz >= 0 ? '+' : '';
        el.textContent = `${(d.observedFreqHz / 1e6).toFixed(4)} MHz (${sign}${Math.round(d.dopplerHz)} Hz)`;
    }

    // Rastro de solo: mapa equirretangular simples (lat/lon) com a trilha da
    // órbita atual + próxima, amostrada em cartesianToGeographic já existente.
    _drawGroundTrack() {
        const ctx = this.groundTrackCtx;
        const canvas = document.getElementById('groundTrackChart');
        if (!ctx || !canvas || !STATE.issData.tle) return;

        const W = canvas.offsetWidth || 300, H = Math.round(W / 2);
        canvas.width = W; canvas.height = H;
        ctx.clearRect(0, 0, W, H);

        ctx.fillStyle = '#0a1830'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
        for (let i = 1; i < 4; i++) { const x = i * W / 4; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

        const toXY = (lat, lon) => [(lon + 180) / 360 * W, (90 - lat) / 180 * H];

        const tle = STATE.issData.tle;
        const now = simNow();
        const periodSec = 2 * Math.PI / tle.n;
        const totalSec = periodSec * 2; // órbita atual + próxima
        const steps = 220;

        ctx.strokeStyle = '#5aa8f5'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        let prevX = null;
        for (let i = 0; i <= steps; i++) {
            const t = now + (i / steps) * totalSec * 1000;
            const geo = this._satGeoAt(t);
            const [x, y] = toXY(geo.latitude, geo.longitude);
            // novo traço sempre que a longitude "dá a volta" (evita risco horizontal falso)
            if (prevX !== null && Math.abs(x - prevX) < W * 0.5) ctx.lineTo(x, y); else ctx.moveTo(x, y);
            prevX = x;
        }
        ctx.stroke();

        // Posição atual do satélite
        const geoNow = this._satGeoAt(now);
        const [cx, cy] = toXY(geoNow.latitude, geoNow.longitude);
        ctx.fillStyle = '#ffd24a';
        ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();

        // Observador
        const [ox, oy] = toXY(STATE.userLat, STATE.userLon);
        ctx.fillStyle = '#5ee383';
        ctx.beginPath(); ctx.moveTo(ox, oy - 5); ctx.lineTo(ox - 4, oy + 4); ctx.lineTo(ox + 4, oy + 4); ctx.closePath(); ctx.fill();
    }

    _updateFPS() {
        this.fpsCounter.frames++;
        const now = Date.now();
        if (now - this.fpsCounter.time >= 1000) {
            this.fpsCounter.value = this.fpsCounter.frames;
            this.fpsCounter.frames = 0;
            this.fpsCounter.time = now;
            document.getElementById('fpsCounter').textContent = this.fpsCounter.value;
        }
    }

    // =====================================================
    //  TOGGLES DE VISIBILIDADE
    // =====================================================
    toggleOrbit()       { STATE.visibility.orbit       = !STATE.visibility.orbit;       this.objects.orbitLine.visible    = STATE.visibility.orbit; }
    toggleStars()       { STATE.visibility.stars       = !STATE.visibility.stars;       this.objects.starfield.visible    = STATE.visibility.stars; }
    toggleAtmosphere()  { STATE.visibility.atmosphere  = !STATE.visibility.atmosphere;  this.objects.atmosphere.visible   = STATE.visibility.atmosphere; }
    toggleTrajectory()  { STATE.visibility.trajectory  = !STATE.visibility.trajectory; }
    toggleClouds()      { STATE.visibility.clouds      = !STATE.visibility.clouds;      if (this.objects.clouds)      this.objects.clouds.visible      = STATE.visibility.clouds; }
    toggleNightLights() { STATE.visibility.nightLights = !STATE.visibility.nightLights; if (this.objects.nightLights) this.objects.nightLights.visible = STATE.visibility.nightLights; }
    toggleTerminator()  { STATE.visibility.terminator  = !STATE.visibility.terminator;  if (this.objects.terminator)  this.objects.terminator.visible  = STATE.visibility.terminator; }
    toggleGrid() {
        STATE.visibility.grid = !STATE.visibility.grid;
        if (STATE.visibility.grid) {
            if (!this.objects.gridHelper) {
                this.objects.gridHelper = new THREE.LineSegments(
                    this._buildGeoGrid(), new THREE.LineBasicMaterial({ color: 0x224466, transparent: true, opacity: 0.5 })
                );
                this.scene.add(this.objects.gridHelper);
            }
            this.objects.gridHelper.visible = true;
        } else if (this.objects.gridHelper) {
            this.objects.gridHelper.visible = false;
        }
    }

    _buildGeoGrid() {
        const geo = new THREE.BufferGeometry();
        const verts = [];
        const R = 6374;
        // Linhas de latitude
        for (let lat = -80; lat <= 80; lat += 20) {
            const y = R * Math.sin(lat * Math.PI / 180);
            const r = R * Math.cos(lat * Math.PI / 180);
            for (let i = 0; i < 64; i++) {
                const a1 = (i / 64) * Math.PI * 2;
                const a2 = ((i+1) / 64) * Math.PI * 2;
                verts.push(r*Math.cos(a1), y, r*Math.sin(a1), r*Math.cos(a2), y, r*Math.sin(a2));
            }
        }
        // Linhas de longitude
        for (let lon = 0; lon < 360; lon += 20) {
            const phi = lon * Math.PI / 180;
            for (let i = 0; i < 64; i++) {
                const lat1 = (i/64 - 0.5) * Math.PI;
                const lat2 = ((i+1)/64 - 0.5) * Math.PI;
                verts.push(R*Math.cos(lat1)*Math.cos(phi), R*Math.sin(lat1), R*Math.cos(lat1)*Math.sin(phi),
                           R*Math.cos(lat2)*Math.cos(phi), R*Math.sin(lat2), R*Math.cos(lat2)*Math.sin(phi));
            }
        }
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
        return geo;
    }

    updateTextureQuality(q) {
        // Re-gera a textura procedural com mais detalhe
        if (this.objects.earth) {
            const tex = this._generateEarthTexture();
            this.objects.earth.material.map = tex;
            this.objects.earth.material.needsUpdate = true;
        }
    }

    // =====================================================
    //  CÁLCULO DE PASSAGENS
    // =====================================================
    computeNextPasses(userLat, userLon, hoursAhead = 24) {
        if (!STATE.issData.tle) return [];
        const tle = STATE.issData.tle;
        const passes = [];
        const stepMin = 1;
        const totalMin = hoursAhead * 60;
        const baseNow = simNow();
        let inPass = false;
        let passStart = null, maxElev = 0, azIn = 0, azOut = 0, maxElevGeo = null, maxElevMs = null;

        for (let minOffset = 0; minOffset <= totalMin; minOffset += stepMin) {
            const t = baseNow + minOffset * 60000;
            const geo = this._satGeoAt(t);

            const elev = this.orbitalCalc.getElevationAngle(geo.latitude, geo.longitude, geo.altitude, userLat, userLon);
            const az = this._getAzimuth(geo.latitude, geo.longitude, userLat, userLon);

            if (elev > 10) {
                if (!inPass) {
                    inPass = true;
                    passStart = minOffset;
                    azIn = Math.round(az);
                    maxElev = elev;
                    maxElevGeo = geo; maxElevMs = t;
                }
                if (elev > maxElev) { maxElev = elev; maxElevGeo = geo; maxElevMs = t; }
                azOut = Math.round(az);
            } else if (inPass) {
                inPass = false;
                const passTime = new Date(baseNow + passStart * 60000);
                const dur = minOffset - passStart;
                const q = maxElev > 60 ? 'excellent' : maxElev > 30 ? 'good' : 'poor';
                // visibilidade a olho nu avaliada no ponto de máxima elevação da passagem
                const visible = this._isVisibleToObserver(maxElev, maxElevGeo, new Date(maxElevMs), userLat, userLon);
                passes.push({
                    startMs: passTime.getTime(),
                    timeStr: passTime.toLocaleString('pt-BR'),
                    maxElev, duration: dur, azIn, azOut, visible,
                    quality: q,
                    qualityLabel: q === 'excellent' ? 'Excelente - visibilidade máxima' : q === 'good' ? 'Boa passagem' : 'Baixa no horizonte',
                });
                if (passes.length >= 6) break;
            }
        }
        return passes;
    }

    // Contagem regressiva até a próxima passagem real sobre o observador.
    // A previsão é refeita a cada minuto ou quando o observador/tempo mudam.
    _nextPassLabel() {
        const now = simNow();
        const key = `${STATE.userLat},${STATE.userLon},${STATE.issData.tle && STATE.issData.tle.epochMs}`;
        const c = this._passCache;
        if (!c || c.key !== key || now - c.at > 60000 || now < c.at || (c.startMs && c.startMs < now)) {
            const next = this.computeNextPasses(STATE.userLat, STATE.userLon, 24)[0];
            this._passCache = { key, at: now, startMs: next ? next.startMs : null };
        }
        const start = this._passCache.startMs;
        if (!start) return '> 24h';
        const min = Math.max(0, Math.round((start - now) / 60000));
        return `em ${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`;
    }

    _getAzimuth(satLat, satLon, obsLat, obsLon) {
        const dLon = (satLon - obsLon) * Math.PI / 180;
        const lat1 = obsLat * Math.PI / 180;
        const lat2 = satLat * Math.PI / 180;
        const y = Math.sin(dLon) * Math.cos(lat2);
        const x = Math.cos(lat1)*Math.sin(lat2) - Math.sin(lat1)*Math.cos(lat2)*Math.cos(dLon);
        return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
    }

    // =====================================================
    //  UTILITÁRIOS
    // =====================================================
    _getLocationName(lat, lon) {
        const regions = [
            { n: 'Oceano Pacífico Norte', lat: [0,70], lon: [120,180] },
            { n: 'Oceano Pacífico Norte', lat: [0,70], lon: [-180,-100] },
            { n: 'Oceano Pacífico Sul', lat: [-70,0], lon: [120,180] },
            { n: 'Oceano Pacífico Sul', lat: [-70,0], lon: [-180,-70] },
            { n: 'Oceano Atlântico Norte', lat: [0,70], lon: [-80,0] },
            { n: 'Oceano Atlântico Sul', lat: [-70,0], lon: [-55,15] },
            { n: 'Oceano Índico', lat: [-70,30], lon: [20,100] },
            { n: 'Mar Mediterrâneo', lat: [30,46], lon: [-6,37] },
            { n: 'Mar do Caribe', lat: [10,25], lon: [-88,-60] },
            { n: 'América do Norte', lat: [15,72], lon: [-168,-52] },
            { n: 'América Central', lat: [7,22], lon: [-92,-75] },
            { n: 'América do Sul', lat: [-57,12], lon: [-82,-34] },
            { n: 'Europa Ocidental', lat: [36,72], lon: [-11,15] },
            { n: 'Europa Oriental', lat: [44,72], lon: [15,32] },
            { n: 'Rússia', lat: [50,72], lon: [32,180] },
            { n: 'Norte da África', lat: [15,37], lon: [-17,40] },
            { n: 'África Subsaariana', lat: [-37,15], lon: [-18,52] },
            { n: 'Oriente Médio', lat: [10,42], lon: [25,60] },
            { n: 'Ásia Central', lat: [35,55], lon: [55,90] },
            { n: 'Sul da Ásia', lat: [5,37], lon: [62,100] },
            { n: 'Sudeste Asiático', lat: [-11,25], lon: [93,145] },
            { n: 'Leste Asiático', lat: [18,55], lon: [100,145] },
            { n: 'Japão e Coreia', lat: [24,46], lon: [125,148] },
            { n: 'Austrália', lat: [-44,-10], lon: [113,154] },
            { n: 'Oceania', lat: [-55,0], lon: [154,180] },
            { n: 'Ártico', lat: [72,90], lon: [-180,180] },
            { n: 'Antártida', lat: [-90,-62], lon: [-180,180] },
        ];
        for (const r of regions) {
            const lonOk = (r.lon[0] < r.lon[1])
                ? (lon >= r.lon[0] && lon <= r.lon[1])
                : (lon >= r.lon[0] || lon <= r.lon[1]);
            if (lat >= r.lat[0] && lat <= r.lat[1] && lonOk) return r.n;
        }
        return `${Math.abs(lat).toFixed(1)}°${lat>=0?'N':'S'} / ${Math.abs(lon).toFixed(1)}°${lon>=0?'E':'W'}`;
    }

    _getCountry(lat, lon) {
        const countries = [
            { n: 'Brasil', lat:[-34,5], lon:[-75,-35] },
            { n: 'EUA', lat:[24,50], lon:[-125,-65] },
            { n: 'Rússia', lat:[50,72], lon:[30,180] },
            { n: 'China', lat:[18,53], lon:[73,135] },
            { n: 'Austrália', lat:[-44,-10], lon:[113,154] },
            { n: 'Canadá', lat:[48,72], lon:[-141,-53] },
            { n: 'Índia', lat:[8,37], lon:[68,97] },
            { n: 'Argentina', lat:[-55,-22], lon:[-74,-53] },
        ];
        for (const c of countries) {
            if (lat >= c.lat[0] && lat <= c.lat[1] && lon >= c.lon[0] && lon <= c.lon[1]) return c.n;
        }
        return 'Águas Internacionais';
    }

    _isDay(lat, lon) {
        // Estimativa simples baseada na posição do sol
        const now = Date.now() + STATE.simOffset;
        const d = new Date(now);
        const utcH = d.getUTCHours() + d.getUTCMinutes()/60;
        const solarNoon = 12 - lon/15;
        const hour = ((utcH - solarNoon + 24) % 24);
        return hour >= 6 && hour <= 18;
    }

    // =====================================================
    //  CRITÉRIO REAL DE VISIBILIDADE (regra documentada pelo Heavens-Above/N2YO):
    //  só é "visível a olho nu" quando o céu do observador já escureceu
    //  (sol abaixo do crepúsculo civil), o satélite não está na sombra da Terra
    //  e sua elevação está acima do horizonte útil (10°).
    // =====================================================

    // Declinação solar e equação do tempo pelo algoritmo NOAA de baixa precisão
    // (fórmula pública, sem rede/API). Erro típico < 0,2° — suficiente para
    // decidir crepúsculo e sombra, não para efemérides de precisão.
    _solarDeclEqTime(dateUtc) {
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

    // Elevação solar aparente (graus) vista de um ponto da Terra num instante UTC.
    // Negativo = sol abaixo do horizonte; < -6° = fim do crepúsculo civil.
    _solarElevation(lat, lon, dateUtc) {
        const { declDeg, eqTimeMin, hourUtc } = this._solarDeclEqTime(dateUtc);
        const haDeg = (hourUtc * 60 + eqTimeMin + 4 * lon) / 4 - 180;
        const latR = lat * Math.PI / 180, decR = declDeg * Math.PI / 180, haR = haDeg * Math.PI / 180;
        const cosZenith = Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(haR);
        return 90 - Math.acos(Math.max(-1, Math.min(1, cosZenith))) * 180 / Math.PI;
    }

    // Vetor ECEF (Terra fixa) a partir de lat/lon geográficas (graus) e raio (km).
    _geoToVec(latDeg, lonDeg, rKm) {
        const latR = latDeg * Math.PI / 180, lonR = lonDeg * Math.PI / 180;
        return {
            x: rKm * Math.cos(latR) * Math.cos(lonR),
            y: rKm * Math.cos(latR) * Math.sin(lonR),
            z: rKm * Math.sin(latR),
        };
    }

    // O satélite está na sombra da Terra? Modelo cilíndrico simples: projeta a
    // posição do satélite sobre o eixo Terra-Sol; se cai do lado noturno e a
    // distância perpendicular a esse eixo é menor que o raio terrestre, está eclipsado.
    _satInEarthShadow(satGeo, dateUtc) {
        const { declDeg, eqTimeMin, hourUtc } = this._solarDeclEqTime(dateUtc);
        const subLon = (((720 - hourUtc * 60 - eqTimeMin) / 4) % 360 + 540) % 360 - 180;
        const earthR = this.orbitalCalc.constants.EARTH.radiusKm;
        const sat = this._geoToVec(satGeo.latitude, satGeo.longitude, earthR + satGeo.altitude);
        const sunDir = this._geoToVec(declDeg, subLon, 1); // vetor unitário Terra -> Sol
        const dot = sat.x * sunDir.x + sat.y * sunDir.y + sat.z * sunDir.z;
        if (dot > 0) return false; // lado diurno do eixo Terra-Sol: não pode estar na sombra
        const perp = Math.hypot(sat.x - dot * sunDir.x, sat.y - dot * sunDir.y, sat.z - dot * sunDir.z);
        return perp < earthR;
    }

    // As 3 condições simultâneas que definem "visível agora" (Heavens-Above/N2YO):
    // céu escuro do observador + satélite iluminado (fora da sombra) + acima de 10°.
    _isVisibleToObserver(satElevDeg, satGeo, dateUtc, obsLat = STATE.userLat, obsLon = STATE.userLon) {
        const observerDark = this._solarElevation(obsLat, obsLon, dateUtc) < -6;
        const satLit = !this._satInEarthShadow(satGeo, dateUtc);
        return observerDark && satLit && satElevDeg > 10;
    }

    // Azimute (0-360°) -> rótulo de bússola de 8 pontos.
    _azToCompass(deg) {
        const pts = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
        return pts[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
    }

    // =====================================================
    //  RESIZE
    // =====================================================
    _onResize() {
        const vp = this.canvas.parentElement;
        const W = vp.clientWidth  || window.innerWidth - 380;
        const H = vp.clientHeight || window.innerHeight;
        this.camera.aspect = W / H;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(W, H);
    }

    // =====================================================
    //  LOOP DE ANIMAÇÃO
    // =====================================================
    _animate() {
        requestAnimationFrame(() => this._animate());
        if (STATE.paused) {
            this.renderer.render(this.scene, this.camera);
            return;
        }
        this._updateOrbitalPosition();
        this._updateTrajectory();
        this._updateCamera();
        this._updateUI();
        this.renderer.render(this.scene, this.camera);
    }
}

// =====================================================
//  INICIALIZAÇÃO
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
    console.log('ISS ORBITAL COMMAND v4.0 — Iniciando...');
    const sim = new OrbitalSimulation();
    console.log('Sistema pronto.');
});



