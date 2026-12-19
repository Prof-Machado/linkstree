/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* entity.js — Cubo Mágico flutuante (Modo 1)                   */
/* v7: vagueia pela área livre, contornando o cartão de links       */
/* ============================================================ */


/* ============================================================ */
/* CAPÍTULO 01: REFERÊNCIAS AO DOM                               */
/* ============================================================ */

const entityEl    = document.getElementById('floating-entity');
const speechEl    = document.getElementById('entity-speech');
const shadowEl    = document.getElementById('entity-shadow');
const floatLayer  = document.getElementById('floating-layer');
const containerEl = document.querySelector('.lt-container');
const reducedMotionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');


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
  right:  'rgba(169,211,255,0.95)',   /* x = +1 — var(--steel-2) */
  left:   'rgba(216,233,251,0.95)',   /* x = -1 */
  down:   'rgba(90,168,245,0.95)',    /* y = +1 — var(--steel) */
  up:     'rgba(243,247,252,0.95)',   /* y = -1 — var(--label) */
  front:  'rgba(199,222,247,0.95)',   /* z = +1 */
  back:   'rgba(61,126,196,0.95)',    /* z = -1 — var(--steel-3) */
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
  if (!reducedMotionMQ.matches) cubeLifeCycle();
}

if (!reducedMotionMQ.matches) cubeLifeCycle();


/* ============================================================ */
/* CAPÍTULO 04: FÍSICA, COMPORTAMENTOS E DESVIO DO CARTÃO        */
/* ============================================================ */
/*
 * Volta a física de verdade (velocidade + atrito) e os comportamentos
 * que o cubo sempre teve — visita zonas da tela, vagueia livremente e
 * foge quando o mouse chega perto — depois de uma rodada anterior que
 * trocou isso por um passeio reto ponto-a-ponto (perdeu a fluidez e a
 * fuga do mouse). A correção desta rodada continua valendo: além da
 * repulsão suave de longe (física), uma correção rígida empurra o
 * cubo pra fora do retângulo do cartão (com folga) caso a física o
 * leve até lá mesmo assim — ele nunca fica de fato sobre o cartão.
 * Em telas estreitas e com movimento reduzido, fica parado e ancorado.
 */

const dockedMQ = window.matchMedia('(max-width: 760px)');
let entityRafActive = true;

const ENTITY_SIZE  = 60;   /* lado da caixa da entidade (#floating-entity) */
const EDGE_MARGIN  = 20;   /* folga das bordas da tela */
const AVOID_MARGIN = 46;   /* folga ao redor do cartão de links */

let entityX  = window.innerWidth  * 0.10;
let entityY  = window.innerHeight * 0.50;
let entityVX = 1.2;
let entityVY = 0.8;
let targetX  = entityX;
let targetY  = entityY;
let mouseX   = window.innerWidth  / 2;
let mouseY   = window.innerHeight / 2;
let entityIdle = false;

let cubeRotX  = 15;
let cubeRotY  = 25;
let cubeRotVX = 0;
let cubeRotVY = 0.45;

document.addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

/* Tópico: ponto ancorado (telas estreitas / movimento reduzido) */
function dockedPoint() {
  const r = containerEl ? containerEl.getBoundingClientRect() : null;
  if (!r) return { x: window.innerWidth / 2 - ENTITY_SIZE / 2, y: window.innerHeight / 2 - ENTITY_SIZE / 2 };
  if (dockedMQ.matches) return { x: r.right - ENTITY_SIZE, y: r.top + 30 - ENTITY_SIZE / 2 };
  return { x: r.right + 36, y: r.top + r.height / 2 - ENTITY_SIZE / 2 };
}

/* Tópico: retângulo do cartão de links, com a folga de desvio, e seu
   centro/meias-larguras (para a repulsão suave) */
function avoidRect() {
  const r = containerEl ? containerEl.getBoundingClientRect() : null;
  if (!r) return null;
  const left = r.left - AVOID_MARGIN, right = r.right + AVOID_MARGIN;
  const top  = r.top  - AVOID_MARGIN, bottom = r.bottom + AVOID_MARGIN;
  return { left, right, top, bottom, cx: (left + right) / 2, cy: (top + bottom) / 2, hw: (right - left) / 2, hh: (bottom - top) / 2 };
}

function insideRect(x, y, rect) { return rect && x > rect.left && x < rect.right && y > rect.top && y < rect.bottom; }

/* Tópico: um ponto livre qualquer da tela, fora do cartão */
function randomFreePoint() {
  const rect = avoidRect();
  let p, tries = 0;
  do {
    p = {
      x: EDGE_MARGIN + Math.random() * Math.max(10, window.innerWidth  - ENTITY_SIZE - EDGE_MARGIN * 2),
      y: EDGE_MARGIN + Math.random() * Math.max(10, window.innerHeight - ENTITY_SIZE - EDGE_MARGIN * 2),
    };
    tries++;
  } while (rect && insideRect(p.x + ENTITY_SIZE / 2, p.y + ENTITY_SIZE / 2, rect) && tries < 20);
  return p;
}

/* Tópico: zonas favoritas (cantos, bordas, topo/fundo) — dão variedade
   sem depender só de sorteio puro */
const ZONES = [
  () => ({ x: window.innerWidth * 0.06, y: window.innerHeight * 0.12 }),
  () => ({ x: window.innerWidth * 0.90, y: window.innerHeight * 0.12 }),
  () => ({ x: window.innerWidth * 0.06, y: window.innerHeight * 0.85 }),
  () => ({ x: window.innerWidth * 0.90, y: window.innerHeight * 0.85 }),
  () => ({ x: window.innerWidth * 0.48, y: window.innerHeight * 0.08 }),
  () => ({ x: window.innerWidth * 0.48, y: window.innerHeight * 0.90 }),
  () => ({ x: window.innerWidth * 0.03, y: window.innerHeight * 0.50 }),
  () => ({ x: window.innerWidth * 0.93, y: window.innerHeight * 0.50 }),
];

function behaviorZone()  { const z = ZONES[Math.floor(Math.random() * ZONES.length)](); targetX = z.x; targetY = z.y; }
function behaviorWander() { const p = randomFreePoint(); targetX = p.x; targetY = p.y; }

/* Tópico: foge quando o mouse chega perto — a "curiosidade" de sempre */
function behaviorCuriosity() {
  const cx = entityX + ENTITY_SIZE / 2, cy = entityY + ENTITY_SIZE / 2;
  const dx = mouseX - cx, dy = mouseY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 220) {
    const fx = clamp(entityX - dx * 2.2, EDGE_MARGIN, window.innerWidth  - ENTITY_SIZE - EDGE_MARGIN);
    const fy = clamp(entityY - dy * 2.2, EDGE_MARGIN, window.innerHeight - ENTITY_SIZE - EDGE_MARGIN);
    const rect = avoidRect();
    if (!insideRect(fx + ENTITY_SIZE / 2, fy + ENTITY_SIZE / 2, rect)) { targetX = fx; targetY = fy; }
    else behaviorZone();
  }
}

function chooseBehavior() {
  if (entityIdle || dockedMQ.matches) return;
  const r = Math.random();
  if      (r < 0.55) behaviorZone();
  else if (r < 0.85) behaviorWander();
  behaviorCuriosity();
}

/* Tópico: repulsão suave de longe — dá a curva fluida ao se afastar
   do cartão antes mesmo de chegar perto dele */
function applyContainerRepulsion() {
  const rect = avoidRect();
  if (!rect) return;
  const cx = entityX + ENTITY_SIZE / 2, cy = entityY + ENTITY_SIZE / 2;
  const dx = cx - rect.cx, dy = cy - rect.cy;
  const nx = dx / rect.hw, ny = dy / rect.hh;
  const dist = Math.hypot(nx, ny);
  if (dist < 1.0) {
    const force = 1.0 - dist;
    const mag   = dist > 0.001 ? dist : 0.001;
    const boost = dist < 0.55 ? 8 : 3;
    entityVX += (dx / mag / rect.hw) * force * boost;
    entityVY += (dy / mag / rect.hh) * force * boost;
  }
}

/* Tópico: correção rígida — garante que a caixa do cubo nunca fique
   de fato sobre o retângulo, empurrando-o pra fora pelo eixo de menor
   invasão (perto do que a física mandaria, só que sem atravessar) */
function resolveContainerOverlap(x, y, rect) {
  if (!rect) return { x, y };
  const right = x + ENTITY_SIZE, bottom = y + ENTITY_SIZE;
  const overlapX = Math.min(right, rect.right) - Math.max(x, rect.left);
  const overlapY = Math.min(bottom, rect.bottom) - Math.max(y, rect.top);
  if (overlapX <= 0 || overlapY <= 0) return { x, y };
  const cx = x + ENTITY_SIZE / 2, cy = y + ENTITY_SIZE / 2;
  if (overlapX < overlapY) x += (cx < rect.cx) ? -overlapX : overlapX;
  else                     y += (cy < rect.cy) ? -overlapY : overlapY;
  return { x, y };
}

/* Tópico: rastro — reaparece atrás do cubo em movimento */
const activeTrails = new Set();
function createTrail(cx, cy) {
  const t = document.createElement('div');
  t.className = 'entity-trail';
  t.style.left = cx + 'px';
  t.style.top  = cy + 'px';
  document.body.appendChild(t);
  activeTrails.add(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transform = 'translate(-50%,-50%) scale(0.2)'; }, 10);
  setTimeout(() => { t.remove(); activeTrails.delete(t); }, 650);
}

let lifeIntervalId = setInterval(() => { if (!entityIdle && !dockedMQ.matches) chooseBehavior(); }, 2200);

const roamsFree = () => !dockedMQ.matches && !reducedMotionMQ.matches;

function animateEntity(now) {
  if (!entityRafActive) return;
  now = now || performance.now();

  if (!roamsFree()) {
    const p = dockedPoint();
    entityX = p.x; entityY = p.y;
    entityVX = 0; entityVY = 0;
  } else {
    if (entityIdle) { targetX = entityX; targetY = entityY; }

    entityVX += (targetX - entityX) * 0.003;
    entityVY += (targetY - entityY) * 0.003;

    applyContainerRepulsion();

    const speed = Math.hypot(entityVX, entityVY);
    const maxSpeed = 11;
    if (speed > maxSpeed) { entityVX = (entityVX / speed) * maxSpeed; entityVY = (entityVY / speed) * maxSpeed; }

    entityVX *= 0.915;
    entityVY *= 0.915;

    entityX += entityVX;
    entityY += entityVY;

    entityX = clamp(entityX, EDGE_MARGIN, window.innerWidth  - ENTITY_SIZE - EDGE_MARGIN);
    entityY = clamp(entityY, EDGE_MARGIN, window.innerHeight - ENTITY_SIZE - EDGE_MARGIN);

    const rect = avoidRect();
    const fixed = resolveContainerOverlap(entityX, entityY, rect);
    if (fixed.x !== entityX) entityVX = 0;
    if (fixed.y !== entityY) entityVY = 0;
    entityX = fixed.x; entityY = fixed.y;

    cubeRotVX += entityVY * 0.015 - cubeRotVX * 0.04;
    cubeRotVY += entityVX * 0.015 - cubeRotVY * 0.04;
    cubeRotVX  = clamp(cubeRotVX, -1.8, 1.8);
    cubeRotVY  = clamp(cubeRotVY, -1.8, 1.8);
    cubeRotX  += 0.28 + cubeRotVX;
    cubeRotY  += 0.42 + cubeRotVY;

    if (Math.random() < 0.22) createTrail(entityX + ENTITY_SIZE / 2, entityY + ENTITY_SIZE / 2 + 44);
  }

  entityEl.style.transform = `translate(${entityX}px, ${entityY}px)`;
  shadowEl.style.left    = (entityX + ENTITY_SIZE / 2) + 'px';
  shadowEl.style.top     = (entityY + ENTITY_SIZE / 2 + 44) + 'px';
  shadowEl.style.opacity = String(clamp(0.12 + Math.hypot(entityVX, entityVY) * 0.025, 0.05, 0.45));

  if (!reducedMotionMQ.matches) {
    cubeBody.style.transform = `rotateX(${cubeRotX}deg) rotateY(${cubeRotY}deg)`;
  }

  requestAnimationFrame(animateEntity);
}

animateEntity();


/* ============================================================ */
/* CAPÍTULO 05: BALÃO DE FALA E CICLO DE VIDA                    */
/* ============================================================ */
/* Aparece uma vez, 600ms depois da abertura, por 5s; depois só com
   clique ou Enter no cubo. Sem movimento reduzido: não abre sozinho. */

let talkTimer = null;

function entityHush(delay) {
  clearTimeout(talkTimer);
  talkTimer = setTimeout(() => {
    speechEl.classList.remove('show');
    entityIdle = false;
    chooseBehavior();
  }, delay);
}

function entityTalk(delay = 5000) {
  entityIdle = true;
  entityVX = 0;
  entityVY = 0;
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

if (!reducedMotionMQ.matches) setTimeout(() => entityTalk(5000), 600);


/* ============================================================ */
/* CAPÍTULO 06: API PÚBLICA (EXPORTAÇÕES GLOBAIS)                */
/* ============================================================ */

window.entityModule = {

  /*
   * Tópico: Esconder entidade (usado na transição para Portfolio)
   */
  hide: () => {
    entityRafActive = false;
    cubePause();
    clearTimeout(talkTimer);
    speechEl.classList.remove('show');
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
  },
};
