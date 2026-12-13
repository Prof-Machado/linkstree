/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* entity.js — Cubo Mágico flutuante (Modo 1)                   */
/* v4: cubo 3×3 real, giros de camada e solução pelos inversos  */
/* ============================================================ */


/* ============================================================ */
/* CAPÍTULO 01: REFERÊNCIAS AO DOM                               */
/* ============================================================ */

const entityEl    = document.getElementById('floating-entity');
const speechEl    = document.getElementById('entity-speech');
const shadowEl    = document.getElementById('entity-shadow');
const floatLayer  = document.getElementById('floating-layer');
const containerEl = document.querySelector('.lt-container');


/* ============================================================ */
/* CAPÍTULO 02: CUBO MÁGICO 3×3 REAL (27 PEÇAS)                  */
/* ============================================================ */
/*
 * Cada peça (cubie) tem posição (x, y, z) ∈ {-1, 0, 1} e uma orientação
 * (matriz 3×3 de inteiros). As cores ficam presas às peças: um giro de
 * camada move as peças junto com as cores, como num cubo físico.
 * Coordenadas no sistema do CSS: x → direita, y → baixo, z → frente.
 */

/* Tópico: Cores das faces (paleta pastel da identidade visual) */
const CUBE_COLORS = {
  right:  'rgba(255,179,186,0.95)',   /* x = +1 */
  left:   'rgba(255,223,186,0.95)',   /* x = -1 */
  down:   'rgba(255,255,186,0.95)',   /* y = +1 */
  up:     'rgba(250,250,250,0.95)',   /* y = -1 */
  front:  'rgba(186,225,255,0.95)',   /* z = +1 */
  back:   'rgba(186,255,201,0.95)',   /* z = -1 */
};

const CUBIE_PX = 18;                   /* lado de cada peça; o cubo tem 54px */

/* Tópico: Faces de uma peça: direção da normal e transformação CSS */
const CUBIE_FACES = [
  { n: [ 1, 0, 0], color: 'right', css: `rotateY( 90deg) translateZ(${CUBIE_PX / 2}px)` },
  { n: [-1, 0, 0], color: 'left',  css: `rotateY(-90deg) translateZ(${CUBIE_PX / 2}px)` },
  { n: [ 0, 1, 0], color: 'down',  css: `rotateX(-90deg) translateZ(${CUBIE_PX / 2}px)` },
  { n: [ 0,-1, 0], color: 'up',    css: `rotateX( 90deg) translateZ(${CUBIE_PX / 2}px)` },
  { n: [ 0, 0, 1], color: 'front', css: `translateZ(${CUBIE_PX / 2}px)` },
  { n: [ 0, 0,-1], color: 'back',  css: `rotateY(180deg) translateZ(${CUBIE_PX / 2}px)` },
];

/* Subseção: Montagem do DOM */
const cubeScene = document.createElement('div');
cubeScene.className = 'cube-scene';

const cubeBody = document.createElement('div');
cubeBody.className = 'cube-body';
cubeScene.appendChild(cubeBody);

const IDENTITY = [[1,0,0],[0,1,0],[0,0,1]];
const cubies = [];

for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++) {
      const el = document.createElement('div');
      el.className = 'cubie';
      CUBIE_FACES.forEach(({ n, color, css }) => {
        const f = document.createElement('div');
        f.className = 'cubie-face';
        f.style.transform = css;
        /* Só as faces externas recebem cor; as internas ficam escuras */
        const outer = (n[0] && n[0] === x) || (n[1] && n[1] === y) || (n[2] && n[2] === z);
        if (outer) f.style.background = CUBE_COLORS[color];
        el.appendChild(f);
      });
      cubeBody.appendChild(el);
      cubies.push({ el, pos: [x, y, z], rot: IDENTITY.map(r => r.slice()) });
    }

/* O cubo é um botão: clicar, tocar ou Enter abre o convite */
cubeScene.setAttribute('role', 'button');
cubeScene.setAttribute('tabindex', '0');
cubeScene.setAttribute('aria-label', 'Show the invitation to the portfolio');
entityEl.insertBefore(cubeScene, entityEl.firstChild);


/* ============================================================ */
/* SESSÃO 02.1: ÁLGEBRA DAS ROTAÇÕES                              */
/* ============================================================ */

/* Tópico: Matriz de um quarto de volta em torno de um eixo (s = ±1) */
function quarterTurn(axis, s) {
  if (axis === 0) return [[1,0,0],[0,0,-s],[0,s,0]];   /* rotateX(s·90°) */
  if (axis === 1) return [[0,0,s],[0,1,0],[-s,0,0]];   /* rotateY(s·90°) */
  return [[0,-s,0],[s,0,0],[0,0,1]];                   /* rotateZ(s·90°) */
}

const mulMV = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const mulMM = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));

/* Tópico: Transformação CSS de uma peça (rotação extra opcional da camada) */
function cubieTransform(c, extra = '') {
  const R = c.rot;
  const m = `matrix3d(${R[0][0]},${R[1][0]},${R[2][0]},0,${R[0][1]},${R[1][1]},${R[2][1]},0,${R[0][2]},${R[1][2]},${R[2][2]},0,0,0,0,1)`;
  const t = c.pos.map(v => v * CUBIE_PX);
  return `${extra} translate3d(${t[0]}px,${t[1]}px,${t[2]}px) ${m}`;
}

cubies.forEach(c => { c.el.style.transform = cubieTransform(c); });


/* ============================================================ */
/* CAPÍTULO 03: GIROS DE CAMADA, EMBARALHAMENTO E SOLUÇÃO         */
/* ============================================================ */

const AXIS_CSS = ['rotateX', 'rotateY', 'rotateZ'];

let cubePhase  = 'solved';     /* solved → scrambling → solving → solved */
let scrambleTO = null;         /* temporizador do próximo passo do ciclo */
let moveRAF    = null;         /* animação do giro em andamento */
let cubeHistory    = [];           /* giros do embaralhamento, para resolver */

/*
 * Tópico: Gira uma camada externa com animação
 * move = { axis: 0|1|2, layer: ±1, dir: ±1 }
 */
function turnLayer(move, duration, onDone) {
  const { axis, layer, dir } = move;
  const group = cubies.filter(c => c.pos[axis] === layer);
  const start = performance.now();

  const step = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;   /* easeInOutQuad */
    const angle = dir * 90 * e;
    group.forEach(c => { c.el.style.transform = cubieTransform(c, `${AXIS_CSS[axis]}(${angle}deg)`); });

    if (t < 1) { moveRAF = requestAnimationFrame(step); return; }

    /* Fim do giro: grava a nova posição e orientação de cada peça */
    const Q = quarterTurn(axis, dir);
    group.forEach(c => {
      c.pos = mulMV(Q, c.pos);
      c.rot = mulMM(Q, c.rot);
      c.el.style.transform = cubieTransform(c);
    });
    moveRAF = null;
    onDone();
  };
  moveRAF = requestAnimationFrame(step);
}

/* Tópico: Giro aleatório que não desfaz nem repete o eixo do anterior */
function randomMove(prev) {
  let axis;
  do { axis = Math.floor(Math.random() * 3); } while (prev && axis === prev.axis);
  return { axis, layer: Math.random() < 0.5 ? -1 : 1, dir: Math.random() < 0.5 ? -1 : 1 };
}

const SCRAMBLE_N   = 14;     /* giros do embaralhamento */
const SCRAMBLE_MS  = 170;    /* duração de cada giro ao embaralhar */
const SOLVE_MS     = 300;    /* duração de cada giro ao resolver */

/*
 * Subseção: Ciclo de vida: embaralha com giros rápidos e resolve
 * aplicando os giros inversos na ordem contrária (cada peça volta
 * exatamente ao seu lugar), descansa resolvido e recomeça.
 */
function cubeLifeCycle() {
  if (cubePhase === 'solved') {
    cubePhase = 'scrambling';
    cubeHistory = [];
    scrambleTO = setTimeout(cubeLifeCycle, 200);
    return;
  }

  if (cubePhase === 'scrambling') {
    if (cubeHistory.length < SCRAMBLE_N) {
      const m = randomMove(cubeHistory[cubeHistory.length - 1]);
      cubeHistory.push(m);
      turnLayer(m, SCRAMBLE_MS, () => { scrambleTO = setTimeout(cubeLifeCycle, 20); });
    } else {
      cubePhase = 'solving';
      scrambleTO = setTimeout(cubeLifeCycle, 900);
    }
    return;
  }

  /* solving */
  const m = cubeHistory.pop();
  if (m) {
    turnLayer({ ...m, dir: -m.dir }, SOLVE_MS, () => { scrambleTO = setTimeout(cubeLifeCycle, 60); });
  } else {
    cubePhase = 'solved';
    scrambleTO = setTimeout(cubeLifeCycle, 2200);   /* pausa para admirar o cubo resolvido */
  }
}

/* Tópico: Pausa e retomada (usado ao trocar de modo) */
function cubePause() {
  clearTimeout(scrambleTO);
  if (moveRAF) { cancelAnimationFrame(moveRAF); moveRAF = null; }
  /* um giro interrompido volta para a posição gravada da peça */
  cubies.forEach(c => { c.el.style.transform = cubieTransform(c); });
}

function cubeResume() {
  cubePause();
  cubeLifeCycle();
}

cubeLifeCycle();


/* ============================================================ */
/* CAPÍTULO 04: ESTADO DE POSIÇÃO, VELOCIDADE E FÍSICA          */
/* ============================================================ */

let entityX  = window.innerWidth  * 0.10;
let entityY  = window.innerHeight * 0.50;
let entityVX = 1.2;
let entityVY = 0.8;
let targetX  = entityX;
let targetY  = entityY;
let mouseX   = window.innerWidth  / 2;
let mouseY   = window.innerHeight / 2;

let cubeRotX  = 15;
let cubeRotY  = 25;
let cubeRotVX = 0.3;
let cubeRotVY = 0.45;

let entityIdle      = false;

/* Em telas estreitas o cartão ocupa a largura toda: a entidade fica
   ancorada no canto superior direito em vez de passear sobre o conteúdo */
const dockedMQ = window.matchMedia('(max-width: 600px)');
const isDocked = () => dockedMQ.matches;
let entityRafActive = true;  /* flag para pausar o RAF ao esconder */

/* Lista de trails ativos (para limpeza) */
const activeTrails = new Set();


/* ============================================================ */
/* SESSÃO 04.1: RASTREAMENTO DO MOUSE                            */
/* ============================================================ */

document.addEventListener('mousemove', (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
});


/* ============================================================ */
/* CAPÍTULO 05: FUNÇÕES UTILITÁRIAS                             */
/* ============================================================ */

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function getContainerRect() {
  if (!containerEl) return null;
  const r = containerEl.getBoundingClientRect();
  const m = 70;
  return {
    left:  r.left   - m,  top:  r.top    - m,
    right: r.right  + m,  bottom: r.bottom + m,
    cx:    r.left + r.width  / 2,
    cy:    r.top  + r.height / 2,
    hw:    r.width  / 2 + m,
    hh:    r.height / 2 + m,
  };
}

function insideContainer(x, y) {
  const cr = getContainerRect();
  return cr && x > cr.left && x < cr.right && y > cr.top && y < cr.bottom;
}

function randomFreePoint() {
  const m = 70;
  let x, y, tries = 0;
  do {
    x = Math.random() * (window.innerWidth  - m * 2) + m;
    y = Math.random() * (window.innerHeight - m * 2) + m;
    tries++;
  } while (insideContainer(x, y) && tries < 30);
  return { x, y };
}


/* ============================================================ */
/* CAPÍTULO 06: ZONAS FAVORITAS E COMPORTAMENTOS                */
/* ============================================================ */

const ZONES = [
  () => ({ x: window.innerWidth * 0.07,  y: window.innerHeight * 0.10 }),
  () => ({ x: window.innerWidth * 0.93,  y: window.innerHeight * 0.10 }),
  () => ({ x: window.innerWidth * 0.07,  y: window.innerHeight * 0.90 }),
  () => ({ x: window.innerWidth * 0.93,  y: window.innerHeight * 0.90 }),
  () => ({ x: window.innerWidth * 0.50,  y: window.innerHeight * 0.05 }),
  () => ({ x: window.innerWidth * 0.50,  y: window.innerHeight * 0.95 }),
  () => ({ x: window.innerWidth * 0.04,  y: window.innerHeight * 0.50 }),
  () => ({ x: window.innerWidth * 0.96,  y: window.innerHeight * 0.50 }),
  () => ({ x: window.innerWidth * 0.15,  y: window.innerHeight * 0.20 }),
  () => ({ x: window.innerWidth * 0.85,  y: window.innerHeight * 0.20 }),
  () => ({ x: window.innerWidth * 0.15,  y: window.innerHeight * 0.80 }),
  () => ({ x: window.innerWidth * 0.85,  y: window.innerHeight * 0.80 }),
];

function behaviorZone() {
  const z = ZONES[Math.floor(Math.random() * ZONES.length)]();
  targetX = z.x;  targetY = z.y;
}

function behaviorWander() {
  const p = randomFreePoint();
  targetX = p.x;  targetY = p.y;
}

function behaviorCuriosity() {
  const dx = mouseX - entityX, dy = mouseY - entityY;
  const dist = Math.hypot(dx, dy);
  if (dist < 200) {
    const fx = clamp(entityX - dx * 2.2, 50, window.innerWidth  - 50);
    const fy = clamp(entityY - dy * 2.2, 50, window.innerHeight - 50);
    if (!insideContainer(fx, fy)) { targetX = fx; targetY = fy; }
    else behaviorZone();
  }
}

function chooseBehavior() {
  if (entityIdle || isDocked()) return;
  const r = Math.random();
  if      (r < 0.55) behaviorZone();
  else if (r < 0.85) behaviorWander();
  behaviorCuriosity();
}


/* ============================================================ */
/* CAPÍTULO 07: REPULSÃO DO CONTAINER (LinkTree)                */
/* ============================================================ */

function applyContainerRepulsion() {
  const cr = getContainerRect();
  if (!cr) return;
  const dx = entityX - cr.cx, dy = entityY - cr.cy;
  const nx = dx / cr.hw, ny = dy / cr.hh;
  const dist = Math.hypot(nx, ny);
  if (dist < 1.0) {
    const force = 1.0 - dist;
    const mag   = dist > 0.001 ? dist : 0.001;
    const boost = dist < 0.55 ? 8 : 3;
    entityVX += (dx / mag / cr.hw) * force * boost;
    entityVY += (dy / mag / cr.hh) * force * boost;
  }
}


/* ============================================================ */
/* CAPÍTULO 08: SISTEMA DE RASTRO (TRAILS)                      */
/* ============================================================ */

function createTrail() {
  const t = document.createElement('div');
  t.className = 'entity-trail';
  t.style.left = entityX + 'px';
  t.style.top  = entityY + 'px';
  document.body.appendChild(t);
  activeTrails.add(t);

  setTimeout(() => {
    t.style.opacity   = '0';
    t.style.transform = 'translate(-50%,-50%) scale(0.2)';
  }, 10);

  setTimeout(() => {
    t.remove();
    activeTrails.delete(t);
  }, 650);
}

/* Item: Limpeza completa de todos os trails */
function clearAllTrails() {
  activeTrails.forEach(t => {
    t.style.opacity = '0';
    setTimeout(() => { t.remove(); activeTrails.delete(t); }, 200);
  });
}


/* ============================================================ */
/* CAPÍTULO 09: LOOP PRINCIPAL DE ANIMAÇÃO (RAF)                */
/* ============================================================ */

function animateEntity() {
  if (!entityRafActive) return;  /* pausa quando escondido */

  if (isDocked()) {
    targetX = window.innerWidth - 40;
    targetY = 40;
  } else if (entityIdle) {
    /* Falando: o cubo para onde está, para o botão do balão não fugir do clique */
    targetX = entityX;
    targetY = entityY;
  }

  entityVX += (targetX - entityX) * 0.003;
  entityVY += (targetY - entityY) * 0.003;

  if (!isDocked() && !entityIdle) applyContainerRepulsion();

  const speed    = Math.hypot(entityVX, entityVY);
  const maxSpeed = insideContainer(entityX, entityY) ? 18 : 11;
  if (speed > maxSpeed) {
    entityVX = (entityVX / speed) * maxSpeed;
    entityVY = (entityVY / speed) * maxSpeed;
  }

  entityVX *= 0.915;
  entityVY *= 0.915;

  entityX += entityVX;
  entityY += entityVY;

  entityX = clamp(entityX, 50, window.innerWidth  - 50);
  entityY = clamp(entityY, 50, window.innerHeight - 50);

  /* Rotação autônoma do cubo */
  cubeRotVX += entityVY * 0.015 - cubeRotVX * 0.04;
  cubeRotVY += entityVX * 0.015 - cubeRotVY * 0.04;
  cubeRotVX  = clamp(cubeRotVX, -1.8, 1.8);
  cubeRotVY  = clamp(cubeRotVY, -1.8, 1.8);
  cubeRotX  += 0.28 + cubeRotVX;
  cubeRotY  += 0.42 + cubeRotVY;

  entityEl.style.transform = `translate(${entityX}px, ${entityY}px)`;
  cubeBody.style.transform = `rotateX(${cubeRotX}deg) rotateY(${cubeRotY}deg)`;

  shadowEl.style.left    = entityX + 'px';
  shadowEl.style.top     = (entityY + 48) + 'px';
  shadowEl.style.opacity = String(clamp(0.12 + speed * 0.025, 0.05, 0.45));

  if (!isDocked() && Math.random() < 0.22) createTrail();

  requestAnimationFrame(animateEntity);
}

animateEntity();


/* ============================================================ */
/* CAPÍTULO 10: BALÃO DE FALA E CICLO DE VIDA                   */
/* ============================================================ */

let talkTimer = null;

function entityHush(delay) {
  clearTimeout(talkTimer);
  talkTimer = setTimeout(() => {
    speechEl.classList.remove('show');
    entityIdle = false;
    chooseBehavior();
  }, delay);
}

function entityTalk(delay = 3600) {
  entityIdle = true;
  entityVX   = 0;
  entityVY   = 0;
  speechEl.classList.add('show');
  entityHush(delay);
}

/* O balão fica aberto enquanto o mouse está sobre ele */
speechEl.addEventListener('pointerenter', () => clearTimeout(talkTimer));
speechEl.addEventListener('pointerleave', () => { if (speechEl.classList.contains('show')) entityHush(1500); });

cubeScene.addEventListener('click', () => entityTalk(6000));
cubeScene.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    entityTalk(6000);
    document.getElementById('btn-to-portfolio').focus({ preventScroll: true });
  }
});

let lifeIntervalId = null;

function startLifeCycle() {
  lifeIntervalId = setInterval(() => {
    if (entityIdle) return;
    if (Math.random() < 0.42) entityTalk();
    else chooseBehavior();
  }, 2200);

  /* Primeira aparição rápida do balão */
  setTimeout(() => {
    if (!entityIdle) entityTalk();
  }, 800);
}

function stopLifeCycle() {
  if (lifeIntervalId) {
    clearInterval(lifeIntervalId);
    lifeIntervalId = null;
  }
}

startLifeCycle();


/* ============================================================ */
/* CAPÍTULO 11: API PÚBLICA (EXPORTAÇÕES GLOBAIS)               */
/* ============================================================ */

window.entityModule = {

  /*
   * Tópico: Esconder entidade (usado na transição para Portfolio)
   */
  hide: () => {
    entityRafActive = false;
    stopLifeCycle();
    cubePause();
    clearTimeout(talkTimer);
    speechEl.classList.remove('show');
    entityIdle = false;

    clearAllTrails();
    shadowEl.style.opacity = '0';

    floatLayer.classList.add('entity-hidden');
  },

  /*
   * Tópico: Mostrar entidade novamente (retorno ao LinkTree)
   */
  show: () => {
    floatLayer.classList.remove('entity-hidden');
    shadowEl.style.opacity = '';

    entityRafActive = true;
    animateEntity();

    cubeResume();

    startLifeCycle();
  },
};