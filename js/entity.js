/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* entity.js — Cubo Mágico flutuante (Modo 1)                   */
/* v6: ponto fixo ao lado do cartão (não vagueia mais pela tela) */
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
/* CAPÍTULO 04: POSIÇÃO FIXA AO LADO DO CARTÃO                   */
/* ============================================================ */
/*
 * O cubo não vagueia mais: fica ancorado junto do cartão, recalculado
 * a cada quadro a partir do retângulo real do cartão. Com largura
 * suficiente, fica à direita dele; em telas estreitas, dentro do seu
 * canto superior direito (o cartão ocupa a tela toda ali).
 */

const dockedMQ = window.matchMedia('(max-width: 760px)');
let entityRafActive = true;
let floatPhase = 0;   /* para a flutuação vertical de ±4px, período 3s */

function anchorPoint() {
  const r = containerEl ? containerEl.getBoundingClientRect() : null;
  if (!r) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  if (dockedMQ.matches) return { x: r.right - 54, y: r.top + 30 };
  return { x: r.right + 36, y: r.top + r.height / 2 };
}

function animateEntity(now) {
  if (!entityRafActive) return;

  const p = anchorPoint();
  const bob = reducedMotionMQ.matches ? 0 : Math.sin((now || 0) / 1000 * (Math.PI * 2 / 3)) * 4;

  entityEl.style.transform = `translate(${p.x - 30}px, ${p.y + bob - 30}px)`;   /* -30: centraliza o cubo de 60px no ponto de ancoragem */
  shadowEl.style.left    = p.x + 'px';
  shadowEl.style.top     = (p.y + bob + 44) + 'px';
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
