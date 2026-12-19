/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* portfolio.js — Vitrine de projetos do Modo 2 (Portfolio)      */
/* Setas ‹ › e teclado destacam um card por vez; cada card tem   */
/* uma miniatura viva desenhada em canvas, só a paleta da marca  */
/* ============================================================ */

'use strict';


/* ============================================================ */
/* CAPÍTULO 01: REFERÊNCIAS AO DOM                               */
/* ============================================================ */

const pfCardList   = Array.from(document.querySelectorAll('#pf-cards .pf-card'));
const pfPrev       = document.getElementById('pf-prev');
const pfNext       = document.getElementById('pf-next');
const pfCurrentEl  = document.getElementById('pf-slide-current');
const pfTotalEl    = document.getElementById('pf-slide-total');
const pfMode       = document.getElementById('mode-portfolio');

let pfIndex = 0;

const pfVisible = () => pfMode && pfMode.classList.contains('mode-active');


/* ============================================================ */
/* CAPÍTULO 02: SELEÇÃO DO CARD ATUAL                            */
/* ============================================================ */

const pad2 = (n) => String(n).padStart(2, '0');

function selectCard(i, scroll = true) {
  if (!pfCardList.length) return;
  pfIndex = (i + pfCardList.length) % pfCardList.length;   /* volta ao início no fim */

  pfCardList.forEach((card, k) => card.classList.toggle('is-current', k === pfIndex));
  pfCurrentEl.textContent = pad2(pfIndex + 1);

  /* A faixa rola na horizontal: traz o atual ao centro. No layout por física
     (CAPÍTULO 04) os 6 cards já estão todos visíveis e soltos — não é mais um
     slider —, então rolar a página atrás do card current não faz sentido. */
  if (scroll && !(pfStage && pfStage.classList.contains('pf-physics'))) {
    pfCardList[pfIndex].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }
}


/* ============================================================ */
/* CAPÍTULO 03: EVENTOS (SETAS, TECLADO E HOVER)                 */
/* ============================================================ */

if (pfCardList.length) {
  pfTotalEl.textContent = pad2(pfCardList.length);

  pfPrev.addEventListener('click', () => selectCard(pfIndex - 1));
  pfNext.addEventListener('click', () => selectCard(pfIndex + 1));

  /* Setas escolhem (foco itinerante: o foco de teclado segue o card atual,
     senão o Enter nativo do link ativava o card que ficou focado antes,
     não o que a seta tinha escolhido). Só com o Modo Portfolio visível,
     e só quando o foco já está num card. */
  document.addEventListener('keydown', (e) => {
    if (!pfVisible() || !e.target.closest('.pf-card')) return;
    let moved = true;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') selectCard(pfIndex + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') selectCard(pfIndex - 1);
    else if (e.key === 'Home') selectCard(0);
    else if (e.key === 'End') selectCard(pfCardList.length - 1);
    else moved = false;
    if (moved) { e.preventDefault(); pfCardList[pfIndex].focus({ preventScroll: true }); }
  });

  /* Passar o mouse ou focar um card também atualiza o contador */
  pfCardList.forEach((card, k) => {
    card.addEventListener('mouseenter', () => selectCard(k, false));
    card.addEventListener('focus',      () => selectCard(k, false));
  });

  selectCard(0, false);
}


/* ============================================================ */
/* CAPÍTULO 04: LAYOUT POR FÍSICA (reaproveita o Sistema de N     */
/* corpos de projects/orbitas/js/physics.js)                     */
/* ============================================================ */
/*
 * Os 6 cards viram partículas: repulsão mútua real (mesmo integrador
 * Verlet do laboratório de ÓRBITAS, com G invertido) + uma mola leve
 * de volta à posição de grade original. OEFCI fica ancorado (regra
 * do LAB-PADRAO: é sempre o último). Arrastar um card é cinemático —
 * empurra os vizinhos pela mesma repulsão, sem física de drag à parte.
 * Sem o módulo (erro de rede/sintaxe) ou com movimento reduzido, os
 * cards ficam na faixa CSS de sempre: a simulação nunca é obrigatória.
 */

const pfReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const pfStage = document.getElementById('pf-cards');
const PF_K = 14, PF_DAMP = 6;          // mola (1/s²) e amortecimento (1/s) da âncora de grade
let pfSim = null, pfPhysicsStarted = false;

/* Tópico: desfaz a simulação e devolve ao fallback estático (CSS) */
function pfFallbackToCss() {
  if (pfSim && pfSim.raf) cancelAnimationFrame(pfSim.raf);
  pfSim = null;
  if (!pfStage) return;
  pfStage.classList.remove('pf-physics');
  pfStage.style.height = '';
  pfCardList.forEach(c => {
    c.style.left = ''; c.style.top = ''; c.style.width = ''; c.style.height = '';
    c.classList.remove('pf-dragging');
  });
}

/* Tópico: mede a grade CSS atual (âncoras) e arma os 6 corpos */
function pfMeasureAndRun(Sistema) {
  if (pfSim && pfSim.raf) cancelAnimationFrame(pfSim.raf);
  pfCardList.forEach(c => { c.style.left = ''; c.style.top = ''; c.style.width = ''; c.style.height = ''; });   // tira a rodada anterior antes de medir
  pfStage.classList.remove('pf-physics');                 // devolve à grade p/ medir de novo
  pfStage.style.height = '';
  void pfStage.offsetHeight;
  const stageBox = pfStage.getBoundingClientRect();
  const cards = pfCardList.map(el => {
    const r = el.getBoundingClientRect();
    return { el, ax: r.left - stageBox.left, ay: r.top - stageBox.top, w: r.width, h: r.height, px: 0, py: 0 };
  });
  pfStage.style.height = stageBox.height + 'px';
  // trava a largura/altura que a grade CSS (flex, breakpoints) tinha calculado:
  // position:absolute troca `width:auto` por shrink-to-fit, que não é o mesmo card
  cards.forEach(c => { c.el.style.width = c.w + 'px'; c.el.style.height = c.h + 'px'; });
  pfStage.classList.add('pf-physics');

  const sistema = new Sistema({ G: -3e7, eps: 15, dt: 1 / 60, adaptativo: false, fusao: false });
  cards.forEach(c => {
    const oefci = c.el.dataset.preview === 'oefci';
    const jitter = oefci ? 0 : 36;                          // o OEFCI já nasce ancorado
    sistema.adicionar({
      m: oefci ? 3 : 1, R: Math.max(c.w, c.h) * 0.42,
      x: [c.ax + (Math.random() * 2 - 1) * jitter, c.ay + (Math.random() * 2 - 1) * jitter, 0],
      v: [0, 0, 0],
    });
  });
  pfSim = { sistema, cards, raf: 0, last: 0, elapsed: 0, drag: -1, oefciI: cards.findIndex(c => c.el.dataset.preview === 'oefci') };
  pfPlace();
  pfSim.raf = requestAnimationFrame(pfLoop);
}

/* Tópico: um quadro — mola de ancoragem + passo real do integrador (repulsão) */
function pfLoop(now) {
  try {
    const sim = pfSim;
    if (!sim) return;
    if (!pfVisible() || document.hidden) { sim.raf = requestAnimationFrame(pfLoop); return; }
    const dt = Math.min(Math.max((now - (sim.last || now)) / 1000, 0), 1 / 30) || 1 / 60;
    sim.last = now;
    sim.elapsed += dt;
    const { sistema, cards, drag, oefciI } = sim;
    cards.forEach((c, i) => {
      if (i === drag) return;                               // arrastado: posição vem do ponteiro
      sistema.v[3 * i]     += (c.ax - sistema.x[3 * i])     * PF_K * dt - sistema.v[3 * i]     * PF_DAMP * dt;
      sistema.v[3 * i + 1] += (c.ay - sistema.x[3 * i + 1]) * PF_K * dt - sistema.v[3 * i + 1] * PF_DAMP * dt;
    });
    sistema.dt = dt;
    sistema.passo();                                        // integrador real (Verlet): repulsão entre os 6
    if (drag >= 0) {                                         // arrastado: cinemático, não segue a mola
      sistema.x[3 * drag] = cards[drag].px; sistema.x[3 * drag + 1] = cards[drag].py;
      sistema.v[3 * drag] = sistema.v[3 * drag + 1] = 0;
    }
    if (oefciI >= 0 && drag !== oefciI) {                    // ancorado: nunca sai do lugar sozinho
      sistema.x[3 * oefciI] = cards[oefciI].ax; sistema.x[3 * oefciI + 1] = cards[oefciI].ay;
      sistema.v[3 * oefciI] = sistema.v[3 * oefciI + 1] = 0;
    }
    pfPlace();

    let moving = drag >= 0;
    // limiar 8 px/s: um sistema não-linear amortecido raramente chega a v = 0 exato;
    // abaixo disso o resíduo já é imperceptível (< 0,15 px por quadro a 60 fps)
    for (let i = 0; i < cards.length && !moving; i++) moving = Math.hypot(sistema.v[3 * i], sistema.v[3 * i + 1]) > 8;
    if (sim.elapsed > 6) moving = drag >= 0;                 // trava de segurança: nunca roda para sempre
    sim.raf = moving ? requestAnimationFrame(pfLoop) : 0;
  } catch {
    pfFallbackToCss();                                       // nunca quebra a página por causa da simulação
  }
}

/* left/top, não transform: transition.js (PF_SOLO) anima `transform` em cada
   .pf-card na entrada/saída do modo; as duas propriedades brigariam pelo
   mesmo `transform` e a física perderia a disputa */
function pfPlace() {
  const { sistema, cards } = pfSim;
  cards.forEach((c, i) => {
    const x = sistema.x[3 * i], y = sistema.x[3 * i + 1];
    console.assert(Number.isFinite(x) && Number.isFinite(y), 'pfSim: posição não finita');
    c.el.style.left = `${x}px`;
    c.el.style.top  = `${y}px`;
  });
}

/* Tópico: arrastar (mouse ou toque) — vira cinemático só depois de um limiar,
   senão o Enter/clique do link vira um "arrasto" de zero pixel */
function pfOnPointerDown(e, i) {
  if (!pfSim) return;
  const card = pfCardList[i];
  const startX = e.clientX, startY = e.clientY;
  let dragging = false;
  const onMove = (ev) => {
    if (!pfSim) return;
    const dx = ev.clientX - startX, dy = ev.clientY - startY;
    if (!dragging && Math.hypot(dx, dy) < 6) return;
    const stageBox = pfStage.getBoundingClientRect();
    if (!dragging) { dragging = true; pfSim.drag = i; pfSim.elapsed = 0; card.classList.add('pf-dragging'); }
    pfSim.cards[i].px = ev.clientX - stageBox.left;
    pfSim.cards[i].py = ev.clientY - stageBox.top;
    if (!pfSim.raf) pfSim.raf = requestAnimationFrame(pfLoop);
  };
  const onUp = (ev) => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    if (dragging) {
      card.classList.remove('pf-dragging');
      if (pfSim) { pfSim.drag = -1; pfSim.elapsed = 0; }
      if (pfSim && !pfSim.raf) pfSim.raf = requestAnimationFrame(pfLoop);
      const cancelClick = (ev2) => ev2.preventDefault();     // foi um arrasto, não um clique no link
      card.addEventListener('click', cancelClick, { once: true });
    }
  };
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
}

if (pfStage) pfCardList.forEach((card, i) => card.addEventListener('pointerdown', (e) => pfOnPointerDown(e, i)));

/* Tópico: entra em cena só quando o Portfolio aparece de verdade (senão os
   cards ainda estão com display:none e a medida da grade sairia zerada) */
async function pfStartPhysics() {
  if (!pfStage || pfCardList.length < 2 || pfReduce.matches) return;
  try {
    const { Sistema } = await import('projects/orbitas/js/physics.js');
    pfMeasureAndRun(Sistema);
    window.addEventListener('resize', pfDebounce(() => pfSim && pfMeasureAndRun(Sistema), 200));
  } catch {
    pfFallbackToCss();                                       // import falhou: segue na grade CSS
  }
}

function pfDebounce(fn, ms) {
  let h;
  return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); };
}

function pfMaybeStartPhysics() {
  if (pfVisible() && !pfPhysicsStarted) { pfPhysicsStarted = true; pfStartPhysics(); }
}
if (pfStage && pfMode) {
  new MutationObserver(pfMaybeStartPhysics).observe(pfMode, { attributes: true, attributeFilter: ['class'] });
  pfMaybeStartPhysics();                                     // cobre o link direto index.html#projects
}
pfReduce.addEventListener('change', () => { if (pfReduce.matches) pfFallbackToCss(); });


/* ============================================================ */
/* CAPÍTULO 05: MINIATURAS VIVAS                                 */
/* ============================================================ */
/*
 * Cada função desenha um quadro no tempo t (segundos) numa área
 * w × h já em pixels CSS. Só as cores da marca: aço, ardósia e
 * branco com transparência.
 */

const STEEL  = (a) => `rgba(90, 168, 245, ${a})`;
const STEEL2 = (a) => `rgba(169, 211, 255, ${a})`;
const WHITE  = (a) => `rgba(255, 255, 255, ${a})`;
const TAU    = Math.PI * 2;

/* --- 04.1 Projeção 3D mínima (giro em y, inclinação em x) --- */
function project(p, yaw, pitch, cx, cy, s) {
  pitch = -pitch;   /* câmera olhava de baixo: KUBRIK/ELEMENTOS viam-se por baixo, D20 desenhava as faces de trás */
  const cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const x1 = p[0] * cyw + p[2] * syw;
  const z1 = -p[0] * syw + p[2] * cyw;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y2 = p[1] * cp - z1 * sp;
  const z2 = p[1] * sp + z1 * cp;
  const k  = 3.2 / (3.2 + z2);                      /* perspectiva suave */
  return [cx + x1 * s * k, cy - y2 * s * k, z2];
}

/* --- 04.2 Icosaedro (para o D20) --- */
const ICO = (() => {
  const g = (1 + Math.sqrt(5)) / 2, n = Math.hypot(1, g);
  const v = [
    [-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0],
    [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g],
    [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1],
  ].map(p => p.map(c => c / n));
  const f = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  return { v, f };
})();

/* --- 04.3 Forma da tabela periódica: [grupo, período] --- */
const PT_CELLS = (() => {
  const cells = [];
  const rows = [[1, 18], [1, 2, 13, 14, 15, 16, 17, 18], [1, 2, 13, 14, 15, 16, 17, 18]];
  rows.forEach((gs, r) => gs.forEach(g => cells.push([g, r + 1])));
  for (let p = 4; p <= 7; p++) for (let g = 1; g <= 18; g++) cells.push([g, p]);
  return cells;
})();

const PREVIEWS = {

  /* ÓRBITAS: Sol com brilho, três órbitas elípticas e rastros */
  orbitas(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, tilt = 0.42;
    const sun = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
    sun.addColorStop(0, WHITE(0.95)); sun.addColorStop(0.25, STEEL2(0.7)); sun.addColorStop(1, STEEL(0));
    ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill();

    [[30, 0.1, 1.6, 2.2], [52, 0.2, 0.9, 3], [78, 0.08, 0.5, 3.6]].forEach(([a, e, n, r], k) => {
      const b = a * Math.sqrt(1 - e * e), c = a * e;
      ctx.strokeStyle = STEEL(0.22); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx - c, cy, a, b * tilt, 0, 0, TAU); ctx.stroke();
      /* anomalia média → excêntrica (2 iterações bastam numa miniatura) */
      const M = t * n + k * 2.1;
      let E = M; E = M + e * Math.sin(E); E = M + e * Math.sin(E);
      for (let j = 14; j >= 0; j--) {                        /* rastro */
        const Ej = E - j * 0.05;
        ctx.fillStyle = STEEL2(0.5 * (1 - j / 14));
        ctx.beginPath(); ctx.arc(cx - c + a * Math.cos(Ej), cy + b * tilt * Math.sin(Ej), r * (1 - j / 20), 0, TAU); ctx.fill();
      }
    });
  },

  /* ELEMENTOS: a forma da tabela em relevo, com uma onda periódica */
  elementos(ctx, w, h, t) {
    const yaw = -0.5 + Math.sin(t * 0.4) * 0.25, pitch = 0.62;
    const pts = PT_CELLS.map(([g, p], i) => {
      const x = (g - 9.5) / 9.5, z = (p - 4) / 4.2;
      const hgt = 0.08 + 0.32 * (0.5 + 0.5 * Math.sin(i * 0.37 + t * 1.6)) * (g / 18);
      const base = project([x, 0, z], yaw, pitch, w / 2, h * 0.62, w * 0.42);
      const top  = project([x, hgt, z], yaw, pitch, w / 2, h * 0.62, w * 0.42);
      return { base, top, hgt, z: base[2] };
    }).sort((a, b) => b.z - a.z);
    ctx.lineCap = 'round';
    pts.forEach(({ base, top, hgt }) => {
      ctx.strokeStyle = STEEL2(0.25 + hgt * 1.6); ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
      ctx.fillStyle = WHITE(0.35 + hgt * 1.4);
      ctx.beginPath(); ctx.arc(top[0], top[1], 1.6, 0, TAU); ctx.fill();
    });
  },

  /* D20: icosaedro girando com sombreamento plano */
  d20(ctx, w, h, t) {
    const yaw = t * 0.7, pitch = 0.5 + Math.sin(t * 0.5) * 0.25;
    const s = Math.min(w, h) * 0.36, bob = Math.sin(t * 1.8) * 3;
    const P = ICO.v.map(v => project(v, yaw, pitch, w / 2, h / 2 + bob - 4, s));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2 + s + 8, s * 0.8 - bob, 5, 0, 0, TAU); ctx.fill();
    const faces = ICO.f.map(f => {
      const [a, b, c] = f.map(i => P[i]);
      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      return { a, b, c, cross, z: (a[2] + b[2] + c[2]) / 3 };
    }).filter(f => f.cross < 0).sort((p, q) => q.z - p.z);
    faces.forEach(({ a, b, c, z }) => {
      const light = 0.35 + 0.5 * (1 - (z + 1) / 2);
      ctx.fillStyle = `rgba(${Math.round(70 + 110 * light)}, ${Math.round(95 + 110 * light)}, ${Math.round(110 + 105 * light)}, 0.92)`;
      ctx.strokeStyle = WHITE(0.35); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    const front = faces[faces.length - 1];
    if (front) {
      ctx.fillStyle = 'rgba(15, 26, 36, 0.85)'; ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('20', (front.a[0] + front.b[0] + front.c[0]) / 3, (front.a[1] + front.b[1] + front.c[1]) / 3);
    }
  },

  /* ISS: Terra em grade, órbita inclinada de 51,6° e a estação */
  iss(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = h * 0.34, yaw = t * 0.25;
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, 'rgba(60, 90, 110, 0.9)'); g.addColorStop(1, 'rgba(15, 26, 36, 0.95)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = STEEL(0.18); ctx.lineWidth = 0.8;
    for (let k = 0; k < 6; k++) {                            /* meridianos */
      const a = yaw + k * Math.PI / 6;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(Math.cos(a)) * R, R, 0, 0, TAU); ctx.stroke();
    }
    for (let k = -2; k <= 2; k++) {                          /* paralelos */
      const y = cy + k * R / 3, rr = Math.sqrt(R * R - (k * R / 3) ** 2);
      ctx.beginPath(); ctx.ellipse(cx, y, rr, rr * 0.18, 0, 0, TAU); ctx.stroke();
    }
    const inc = 51.6 * Math.PI / 180, ro = R * 1.32;
    const orbit = (u) => {
      const x = Math.cos(u), y = Math.sin(u) * Math.sin(inc), z = Math.sin(u) * Math.cos(inc);
      return project([x, y, z], 0.6, 0.35, cx, cy, ro);
    };
    for (let k = 0; k < 64; k++) {
      const p = orbit(k / 64 * TAU), q = orbit((k + 1) / 64 * TAU);
      const behind = p[2] > 0 && Math.hypot(p[0] - cx, p[1] - cy) < R;
      ctx.strokeStyle = STEEL2(behind ? 0.08 : 0.45);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    const s = orbit(t * 0.9);
    const hidden = s[2] > 0 && Math.hypot(s[0] - cx, s[1] - cy) < R;
    if (!hidden) {
      ctx.fillStyle = WHITE(0.95); ctx.beginPath(); ctx.arc(s[0], s[1], 2.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = STEEL2(0.5); ctx.beginPath(); ctx.arc(s[0], s[1], 6 + 2 * Math.sin(t * 4), 0, TAU); ctx.stroke();
    }
  },

  /* KUBRIK: cubo 3×3 com a camada de cima girando de tempos em tempos */
  kubrik(ctx, w, h, t) {
    const yaw = 0.7 + t * 0.15, pitch = 0.55, s = Math.min(w, h) * 0.3, k = 1 / 1.6;   /* k: cubo cabe na esfera unitária */
    const cycle = t % 3, turn = cycle < 1 ? (1 - Math.cos(cycle * Math.PI)) / 2 * Math.PI / 2 : 0;
    const quads = [];
    const shade = [0.95, 0.7, 0.55, 0.8, 0.62, 0.5];         /* +x −x +y −y +z −z */
    const o = project([0, 0, 0], yaw, pitch, 0, 0, 1)[2];
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      const ang = y === 1 ? turn : 0, ca = Math.cos(ang), sa = Math.sin(ang);
      const rot = ([px, py, pz]) => [px * ca + pz * sa, py, -px * sa + pz * ca];
      [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].forEach((n, fi) => {
        if ((n[0] && n[0] !== x) || (n[1] && n[1] !== y) || (n[2] && n[2] !== z)) return;
        const u = n[0] ? [0, 1, 0] : [1, 0, 0], v = n[2] ? [0, 1, 0] : [0, 0, 1];
        const c = [x + n[0] * 0.5, y + n[1] * 0.5, z + n[2] * 0.5];
        const corner = (a, b) => rot([c[0] + (u[0] * a + v[0] * b) * 0.44, c[1] + (u[1] * a + v[1] * b) * 0.44, c[2] + (u[2] * a + v[2] * b) * 0.44]);
        const pts = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].map(p => project(p.map(q => q * k), yaw, pitch, w / 2, h / 2, s));
        if (project(rot(n), yaw, pitch, 0, 0, 1)[2] - o > 0.02) return;   /* face de costas */
        quads.push({ pts, z: pts.reduce((m, p) => m + p[2], 0) / 4, l: shade[fi] });
      });
    }
    quads.sort((a, b) => b.z - a.z).forEach(({ pts, l }) => {
      ctx.fillStyle = `rgba(${Math.round(90 + 140 * l)}, ${Math.round(115 + 120 * l)}, ${Math.round(130 + 110 * l)}, 0.95)`;
      ctx.strokeStyle = 'rgba(10, 17, 28, 0.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  },

  /* OEFCI: dados reais da pesquisa (projects/oefci/index.html) — acertos e erros, sem tendência inventada */
  oefci(ctx, w, h, t) {
    const n = 9, pad = 16, bw = (w - pad * 2) / n, base = h - 16;
    const grow = Math.min(1, (t % 6) / 1.2), ease = 1 - (1 - grow) ** 3;
    ctx.strokeStyle = WHITE(0.12); ctx.lineWidth = 1;
    for (let k = 1; k <= 3; k++) { const y = base - k * (h - 32) / 3; ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke(); }
    const acertos = [87.85, 80.06, 68.52, 82.72, 77.78];
    const erros   = [57.63, 92.59, 81.48, 96.30];
    acertos.forEach((v, i) => {
      const x = pad + i * bw + bw * 0.18, hh = (v / 100) * (h - 32) * ease;
      ctx.fillStyle = STEEL(0.35 + (v / 100) * 0.5);
      ctx.beginPath(); ctx.roundRect(x, base - hh, bw * 0.64, hh, 3); ctx.fill();
    });
    erros.forEach((v, i) => {
      const x = pad + (acertos.length + i) * bw + bw * 0.18, hh = (v / 100) * (h - 32) * ease;
      ctx.strokeStyle = 'rgba(214, 90, 70, 0.6)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(x, base - hh, bw * 0.64, hh, 3); ctx.stroke();
    });
    const yMeio = base - 0.5 * (h - 32);                       /* linha de 50%, fixa — não é tendência */
    ctx.strokeStyle = WHITE(0.3); ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(pad, yMeio); ctx.lineTo(w - pad, yMeio); ctx.stroke();
    ctx.setLineDash([]);
  },
};


/* ============================================================ */
/* CAPÍTULO 06: LAÇO DE DESENHO                                  */
/* ============================================================ */
/*
 * Um único requestAnimationFrame para todas as miniaturas.
 * Para quando o Portfolio não está visível ou a aba está oculta;
 * com movimento reduzido, desenha só um quadro parado.
 */

const pfArts = pfCardList.map(card => ({
  canvas: card.querySelector('.pf-card-art'),
  draw:   PREVIEWS[card.dataset.preview],
})).filter(a => a.canvas && a.draw);

let pfRaf = 0;

function drawArts(t) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  pfArts.forEach(({ canvas, draw }) => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    draw(ctx, r.width, r.height, t);
  });
}

function loop(now) {
  drawArts(now / 1000);
  pfRaf = requestAnimationFrame(loop);
}

function syncLoop() {
  const run = pfVisible() && !document.hidden && !pfReduce.matches;
  if (run && !pfRaf) pfRaf = requestAnimationFrame(loop);
  if (!run && pfRaf) { cancelAnimationFrame(pfRaf); pfRaf = 0; }
  if (!run && pfVisible()) drawArts(2.4);                    /* quadro parado */
}

if (pfArts.length && pfMode) {
  new MutationObserver(syncLoop).observe(pfMode, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', syncLoop);
  pfReduce.addEventListener('change', syncLoop);
  syncLoop();
}


/* ============================================================ */
/* CAPÍTULO 07: WIDGET "CÓDIGO EM AÇÃO" NA COLUNA LATERAL        */
/* ============================================================ */
/*
 * Assinatura visual do hero (fora de pfCardList, que é só os 6 cards
 * do carrossel): os mesmos 6 laboratórios, em órbitas achatadas ao
 * redor de um nó central. Dado real é só a identidade/técnica de cada
 * um — nenhuma métrica de atividade é inventada aqui.
 */

const LABS = [
  { id: 'orbitas',   name: 'Astronomy Lab',          tag: 'N-body · Verlet' },
  { id: 'elementos', name: 'Chemical Lab',           tag: 'Tabela periódica · IUPAC' },
  { id: 'd20',       name: 'Statistical Lab',        tag: 'Probabilidade' },
  { id: 'iss',       name: 'Orbital Mechanics Lab',  tag: 'Mecânica orbital' },
  { id: 'kubrik',    name: 'Combinatorics Lab',      tag: 'Combinatória' },
  { id: 'oefci',     name: 'OEFCI',                  tag: 'Projeto mais recente' },
];

const pfOrbitCanvas  = document.getElementById('pf-orbit-canvas');
const pfOrbitCaption = document.getElementById('pf-orbit-caption');
let pfOrbitHoverId = null;
let pfOrbitPositions = [];   // [{x, y, lab}] em px CSS, recalculado a cada quadro, p/ o hit-test do mouse

function pfOrbitSetCaption(text) {
  if (pfOrbitCaption && pfOrbitCaption.textContent !== text) pfOrbitCaption.textContent = text;
}

function orbitSide(ctx, w, h, t) {
  const cx = w / 2, cy = h / 2, maxR = Math.min(w, h) / 2 - 10, n = LABS.length;
  const ringR = (i) => 14 + i * (maxR - 14) / (n - 1);

  ctx.strokeStyle = WHITE(0.05);
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, ringR(i), ringR(i) * 0.52, 0, 0, TAU); ctx.stroke(); }

  ctx.fillStyle = STEEL(0.9);
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, TAU); ctx.fill();

  pfOrbitPositions = LABS.map((lab, i) => {
    const dir = i % 2 ? -1 : 1, hovered = pfOrbitHoverId === lab.id;
    const speed = hovered ? 0 : 0.12 + i * 0.015;             /* hover trava o nó p/ dar tempo de ler a legenda */
    const angle = t * speed * dir + i * (TAU / n);
    const r = ringR(i);
    return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) * 0.52, lab };
  });

  pfOrbitPositions.forEach(({ x, y, lab }) => {
    const hovered = pfOrbitHoverId === lab.id;
    ctx.fillStyle = STEEL2(hovered ? 1 : 0.75);
    ctx.beginPath(); ctx.arc(x, y, hovered ? 4.4 : 2.6, 0, TAU); ctx.fill();
  });
}

if (pfOrbitCanvas) {
  pfArts.push({ canvas: pfOrbitCanvas, draw: orbitSide });

  let pfOrbitIdleTimer = 0, pfOrbitCycleI = 0;
  const pfOrbitCycleNext = () => {
    if (pfOrbitHoverId) return;                                /* em hover, a legenda é do nó sob o mouse */
    pfOrbitCycleI = (pfOrbitCycleI + 1) % LABS.length;
    const lab = LABS[pfOrbitCycleI];
    pfOrbitSetCaption(`${lab.name} — ${lab.tag}`);
  };
  pfOrbitIdleTimer = setInterval(pfOrbitCycleNext, 3000);        /* legenda nunca fica muda, mesmo sem mouse */

  pfOrbitCanvas.addEventListener('mousemove', (e) => {
    const r = pfOrbitCanvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let hit = null, bestD = 10;
    pfOrbitPositions.forEach(p => { const d = Math.hypot(p.x - mx, p.y - my); if (d < bestD) { bestD = d; hit = p.lab; } });
    pfOrbitHoverId = hit ? hit.id : null;
    if (hit) pfOrbitSetCaption(`${hit.name} — ${hit.tag}`);
  });
  pfOrbitCanvas.addEventListener('mouseleave', () => { pfOrbitHoverId = null; });
}


/* ============================================================ */
/* CAPÍTULO 07.1: WIDGET "ASSINATURA ASCII" (DISCO DE ACREÇÃO)   */
/* ============================================================ */
/*
 * Disco em caracteres sobre uma rampa de luminância; o "buraco" central
 * e o anel brilhante vêm só de distância normalizada, sem imagem nenhuma.
 */

const RAMP = ' .:-=+*#%@';
const pfAsciiCanvas  = document.getElementById('pf-ascii-canvas');
const pfAsciiCaption = document.getElementById('pf-ascii-caption');
const pfAsciiIdleText = 'Arte em caracteres · gravidade simulada';
let pfAsciiStartTime = null;  // ms (mesmo relógio do rAF) de quando o disco começou a abrir
let pfAsciiHoverT = null;     // t travado durante o hover, igual ao truque de orbitSide

function pfAsciiMarkStart() {
  if (pfVisible() && pfAsciiStartTime === null) pfAsciiStartTime = performance.now();
  if (!pfVisible()) pfAsciiStartTime = null;    /* reseta p/ o disco sempre reabrir fechado */
}

function asciiDisk(ctx, w, h, t) {
  pfAsciiMarkStart();
  const tt = pfAsciiHoverT !== null ? pfAsciiHoverT : t;
  const cellW = 6, cellH = 10;
  const cols = Math.ceil(w / cellW), rows = Math.ceil(h / cellH);
  const cx = w / 2, cy = h / 2;
  const Rx = w / 2 - 4, Ry = h / 2 - 4;
  const rh = 0.16, ri = 0.24;
  const elapsed = pfAsciiStartTime === null ? 0 : (performance.now() - pfAsciiStartTime) / 1000;
  const openT = Math.min(1, elapsed / 1.4);
  const ro = 0.98 * (1 - (1 - openT) ** 3);

  ctx.font = '9px monospace';
  ctx.textBaseline = 'top';

  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const px = i * cellW + cellW / 2, py = j * cellH + cellH / 2;
      const dx = (px - cx) / Rx, dy = (py - cy) / Ry;
      const r = Math.hypot(dx, dy);
      let L;
      if (r < rh) continue;
      if (r <= ro) {
        const theta = Math.atan2(dy, dx);
        const rr = Math.max(r, ri);
        const spiral = Math.sin(theta * 3 - (tt * 0.6) / rr ** 1.5);
        const falloff = 1 - (r - rh) / (ro - rh);
        L = Math.min(1, Math.max(0, falloff * (0.5 + 0.5 * spiral)));
        if (r < ri + 0.03) L = Math.max(L, 0.85);
      } else {
        const hash = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
        L = hash > 0.985 ? 0.4 : 0;
        if (L === 0) continue;
      }
      if (L < 0.1) continue;
      const glyph = RAMP[Math.floor(L * 9)];
      ctx.fillStyle = L > 0.78 ? WHITE(L) : L > 0.42 ? STEEL2(L) : STEEL(L);
      ctx.fillText(glyph, px - cellW / 2, py - cellH / 2);
    }
  }
}

if (pfAsciiCanvas) {
  pfArts.push({ canvas: pfAsciiCanvas, draw: asciiDisk });

  pfAsciiCanvas.addEventListener('mousemove', () => {
    if (pfAsciiHoverT === null) pfAsciiHoverT = performance.now() / 1000;
    if (pfAsciiCaption && pfAsciiCaption.textContent !== `${LABS[0].name} — ${LABS[0].tag}`) {
      pfAsciiCaption.textContent = `${LABS[0].name} — ${LABS[0].tag}`;
    }
  });
  pfAsciiCanvas.addEventListener('mouseleave', () => {
    pfAsciiHoverT = null;
    if (pfAsciiCaption) pfAsciiCaption.textContent = pfAsciiIdleText;
  });
}


/* ============================================================ */
/* CAPÍTULO 08: CONTAGEM DO CARTÃO "ATIVIDADE"                   */
/* ============================================================ */
/* Conta de 0 até o valor real toda vez que o Portfolio fica visível —
   mesma curva de aceleração (cúbica, ease-out) do crescimento das
   barras do OEFCI no Capítulo 05. */

const pfActivityCard = document.getElementById('pf-activity-card');
const pfActivityVals = pfActivityCard ? Array.from(pfActivityCard.querySelectorAll('[data-count]')) : [];

function pfCountUp(dur = 800) {
  const t0 = performance.now();
  function frame(now) {
    const x = Math.min(1, (now - t0) / dur), ease = 1 - (1 - x) ** 3;
    pfActivityVals.forEach(el => { el.textContent = Math.round(ease * Number(el.dataset.count)).toLocaleString('pt-BR'); });
    if (x < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (pfActivityVals.length && pfMode) {
  if (pfReduce.matches) pfActivityVals.forEach(el => { el.textContent = Number(el.dataset.count).toLocaleString('pt-BR'); });
  else {
    new MutationObserver(() => { if (pfVisible()) pfCountUp(); }).observe(pfMode, { attributes: true, attributeFilter: ['class'] });
    if (pfVisible()) pfCountUp();
  }
}

