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
/* CAPÍTULO 04: VAGUEIA PELA ÁREA LIVRE, CONTORNANDO O CARTÃO     */
/* ============================================================ */
/*
 * O cubo passeia por toda a área livre da tela, mas nunca sobre o
 * cartão de links: ao escolher um destino cujo caminho reto cruzaria
 * o retângulo do cartão (com folga), o trajeto é desviado por um dos
 * cantos desse retângulo — como se o contornasse para ir ao outro
 * lado. Em telas estreitas (o cartão ocupa a tela toda) e com
 * movimento reduzido, ele fica parado, ancorado junto do cartão.
 */

const dockedMQ = window.matchMedia('(max-width: 760px)');
let entityRafActive = true;

const ENTITY_SIZE  = 60;   /* lado da caixa da entidade (#floating-entity) */
const ROAM_MARGIN  = 40;   /* folga das bordas da tela ao sortear destino */
const AVOID_MARGIN = 46;   /* folga ao contornar o cartão (metade do cubo + respiro) */
const ROAM_SPEED   = 70;   /* px/s do passeio */

let roamPos   = null;   /* posição atual (topo-esquerda da caixa de 60px) */
let roamPath  = [];      /* fila de pontos-alvo até o próximo destino */
let roamPauseUntil = 0;
let lastTs = null;

/* Tópico: ponto ancorado (telas estreitas / movimento reduzido) */
function dockedPoint() {
  const r = containerEl ? containerEl.getBoundingClientRect() : null;
  if (!r) return { x: window.innerWidth / 2 - ENTITY_SIZE / 2, y: window.innerHeight / 2 - ENTITY_SIZE / 2 };
  if (dockedMQ.matches) return { x: r.right - ENTITY_SIZE, y: r.top + 30 - ENTITY_SIZE / 2 };
  return { x: r.right + 36, y: r.top + r.height / 2 - ENTITY_SIZE / 2 };
}

/* Tópico: retângulo do cartão de links, já com a folga de desvio */
function avoidRect() {
  const r = containerEl ? containerEl.getBoundingClientRect() : null;
  if (!r) return null;
  return {
    left: r.left - AVOID_MARGIN, right: r.right + AVOID_MARGIN,
    top: r.top - AVOID_MARGIN, bottom: r.bottom + AVOID_MARGIN,
  };
}

/* Tópico: o segmento a→b cruza o retângulo? (interseção segmento × AABB) */
function segmentHitsRect(a, b, rect) {
  let t0 = 0, t1 = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - rect.left, rect.right - a.x, a.y - rect.top, rect.bottom - a.y];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return false; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else         { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return true;
}

/*
 * Tópico: caminho de a até b — reto, ou contornando o retângulo por um
 * "canal" que fica inteiramente de um dos quatro lados dele (por cima,
 * por baixo, pela esquerda ou pela direita). Um ponto está a salvo de
 * um canal quando ele mesmo já está fora da faixa do eixo perpendicular
 * (então nunca cruza o retângulo ao entrar no canal) ou já está do lado
 * certo desse canal. O canal só serve quando os dois pontos — a e b —
 * estão a salvo nele; senão tenta o próximo lado.
 */
function planPath(a, b, rect) {
  if (!rect || !segmentHitsRect(a, b, rect)) return [b];

  const outX = (p) => p.x < rect.left || p.x > rect.right;
  const outY = (p) => p.y < rect.top  || p.y > rect.bottom;
  const safeAt = (p, side) => {
    if (side === 'top')    return outX(p) || p.y <= rect.top;
    if (side === 'bottom') return outX(p) || p.y >= rect.bottom;
    if (side === 'left')   return outY(p) || p.x <= rect.left;
    return                   outY(p) || p.x >= rect.right;   /* 'right' */
  };

  if (safeAt(a, 'top')    && safeAt(b, 'top'))
    return [{ x: a.x, y: rect.top }, { x: b.x, y: rect.top }, b];
  if (safeAt(a, 'bottom') && safeAt(b, 'bottom'))
    return [{ x: a.x, y: rect.bottom }, { x: b.x, y: rect.bottom }, b];
  if (safeAt(a, 'left')   && safeAt(b, 'left'))
    return [{ x: rect.left, y: a.y }, { x: rect.left, y: b.y }, b];
  if (safeAt(a, 'right')  && safeAt(b, 'right'))
    return [{ x: rect.right, y: a.y }, { x: rect.right, y: b.y }, b];

  return [{ x: rect.left, y: rect.top }, b];   /* caso raro: via o canto superior esquerdo */
}

/* Tópico: a caixa da entidade em (x,y) invade o retângulo a evitar? */
function boxHitsRect(x, y, rect) {
  if (!rect) return false;
  return x < rect.right && x + ENTITY_SIZE > rect.left && y < rect.bottom && y + ENTITY_SIZE > rect.top;
}

function randomDestination() {
  const w = window.innerWidth, h = window.innerHeight;
  const rect = avoidRect();
  for (let tries = 0; tries < 20; tries++) {
    const p = {
      x: ROAM_MARGIN + Math.random() * Math.max(10, w - ENTITY_SIZE - ROAM_MARGIN * 2),
      y: ROAM_MARGIN + Math.random() * Math.max(10, h - ENTITY_SIZE - ROAM_MARGIN * 2),
    };
    if (!boxHitsRect(p.x, p.y, rect)) return p;
  }
  return { x: ROAM_MARGIN, y: ROAM_MARGIN };   /* canto livre, se as tentativas falharem */
}

function stepRoam(dt) {
  if (!roamPos) roamPos = randomDestination();

  if (!roamPath.length) {
    if (performance.now() < roamPauseUntil) return;
    const half = ENTITY_SIZE / 2;
    const dest = randomDestination();
    roamPath = planPath(
      { x: roamPos.x + half, y: roamPos.y + half },
      { x: dest.x + half, y: dest.y + half },
      avoidRect()
    ).map(p => ({ x: p.x - half, y: p.y - half }));
    return;
  }

  const target = roamPath[0];
  const dx = target.x - roamPos.x, dy = target.y - roamPos.y;
  const d = Math.hypot(dx, dy);
  const step = ROAM_SPEED * dt;
  if (d <= step || d === 0) {
    roamPos = { ...target };
    roamPath.shift();
    if (!roamPath.length) roamPauseUntil = performance.now() + 1200 + Math.random() * 1800;
  } else {
    roamPos = { x: roamPos.x + (dx / d) * step, y: roamPos.y + (dy / d) * step };
  }
}

const roamsFree = () => !dockedMQ.matches && !reducedMotionMQ.matches;

function animateEntity(now) {
  if (!entityRafActive) return;
  now = now || performance.now();
  const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 0;
  lastTs = now;

  const bob = reducedMotionMQ.matches ? 0 : Math.sin(now / 1000 * (Math.PI * 2 / 3)) * 4;

  let p;
  if (roamsFree()) {
    stepRoam(dt);
    p = roamPos;
  } else {
    p = dockedPoint();
    roamPath = []; roamPos = null;   /* ao voltar a vaguear, recomeça do zero */
  }

  entityEl.style.transform = `translate(${p.x}px, ${p.y + bob}px)`;
  shadowEl.style.left    = (p.x + ENTITY_SIZE / 2) + 'px';
  shadowEl.style.top     = (p.y + ENTITY_SIZE / 2 + bob + 44) + 'px';
  shadowEl.style.opacity = '0.2';

  if (!reducedMotionMQ.matches) {
    cubeBody.style.transform = `rotateX(${15 + bob}deg) rotateY(${25 + bob * 1.5}deg)`;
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
  talkTimer = setTimeout(() => speechEl.classList.remove('show'), delay);
}

function entityTalk(delay = 5000) {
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
