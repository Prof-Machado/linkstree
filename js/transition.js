/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* transition.js — Transição morfológica entre Modo 1 e Modo 2  */
/* v4 — FLIP nos próprios elementos (sem clones):               */
/*   nome → título · cargo → descrição · UFPA → logo ·           */
/*   ícones → menu; o vidro do cartão se dissolve e o resto      */
/*   entra em cascata                                            */
/* ============================================================ */

'use strict';


/* ============================================================ */
/* CAPÍTULO 01: REFERÊNCIAS AO DOM E ESTADO                      */
/* ============================================================ */

const modeLinktree   = document.getElementById('mode-linktree');
const modePortfolio  = document.getElementById('mode-portfolio');
const btnToPortfolio = document.getElementById('btn-to-portfolio');
const btnToLinktree  = document.getElementById('btn-to-linktree');

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

let currentMode     = 'linktree';
let isTransitioning = false;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Curvas e durações (ms) */
const EASE_TRAVEL = 'cubic-bezier(0.65, 0, 0.25, 1)';   /* viagem dos elementos compartilhados */
const EASE_OUT    = 'cubic-bezier(0.2, 0.8, 0.2, 1)';   /* entradas em cascata */
const T_TRAVEL    = 540;
const T_FADE      = 220;
const T_SWAP      = 120;                                 /* troca final origem → destino */


/* ============================================================ */
/* CAPÍTULO 02: PARES DE ELEMENTOS COMPARTILHADOS                */
/* ============================================================ */
/*
 * Tópico: Cada par liga um elemento do LinkTree ao seu equivalente
 * no Portfolio. Em textos, o que viaja é a caixa do texto (não o
 * bloco inteiro), para a letra pousar exatamente sobre a outra.
 */
function sharedPairs() {
  const profileP = $$('.lt-profile p');
  const pairs = [
    { lt: $('.lt-profile h1'), pf: $('.pf-title'),       text: true },
    { lt: profileP[0],         pf: $('.pf-description'), text: true },
    { lt: profileP[1],         pf: $('.pf-logo'),        text: true },
  ];
  const ltIcons = $$('.lt-links a');
  const pfIcons = $$('.pf-links a');
  ltIcons.forEach((a, i) => { if (pfIcons[i]) pairs.push({ lt: a, pf: pfIcons[i], text: false, i }); });
  return pairs.filter(p => p.lt && p.pf);
}

/* Elementos que não têm par: saem ou entram sozinhos */
const LT_SOLO = () => [$('.lt-profile-img'), $('.lt-divider'), $('.lt-labs'), $('.lt-contact'), ...$$('#mode-linktree br')];
const PF_SOLO = () => [
  $('.pf-user'), $('.pf-subtitle'), $('.pf-button'), $('.pf-mini'),
  ...$$('.pf-about'), ...$$('.pf-card'), $('.pf-slider-ctrl'),
];


/* ============================================================ */
/* CAPÍTULO 03: MEDIDAS E ANIMAÇÃO FLIP                          */
/* ============================================================ */

/*
 * Tópico: Caixa visível de um elemento.
 * Para texto, usa um Range: mede só as letras, não a largura do bloco.
 */
function boxOf(el, text) {
  const block = el.getBoundingClientRect();
  if (!text) return { block, box: block };
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  return { block, box: r.width ? r : block };
}

/*
 * Tópico: Leva o elemento `el` (medido em `from`) até a caixa `to`
 * usando só transform. A origem da escala fica no canto superior
 * esquerdo do texto, então ele pousa alinhado com o destino.
 */
function flip(el, from, to, { delay = 0, duration = T_TRAVEL } = {}) {
  const ox = from.box.left - from.block.left;
  const oy = from.box.top  - from.block.top;
  const dx = to.box.left - from.box.left;
  const dy = to.box.top  - from.box.top;
  const s  = to.box.height / from.box.height;

  el.style.transformOrigin = `${ox}px ${oy}px`;
  return el.animate(
    [
      { transform: 'translate(0, 0) scale(1)' },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
    ],
    { duration, delay, easing: EASE_TRAVEL, fill: 'forwards' }
  );
}

/* Tópico: Entrada e saída simples (opacidade + leve deslocamento) */
const fadeIn = (el, delay = 0, y = 10) => el.animate(
  [{ opacity: 0, transform: `translateY(${y}px) scale(0.98)` }, { opacity: 1, transform: 'none' }],
  { duration: 360, delay, easing: EASE_OUT, fill: 'both' }
);
const fadeOut = (el, delay = 0, y = 8) => el.animate(
  [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${y}px) scale(0.98)` }],
  { duration: T_FADE, delay, easing: 'ease-in', fill: 'forwards' }
);
const opacityTo = (el, from, to, delay, duration = T_SWAP) => el.animate(
  [{ opacity: from }, { opacity: to }], { duration, delay, easing: 'linear', fill: 'forwards' }
);

/* Tópico: Termina a transição: cancela animações e limpa estilos */
function settle(elements) {
  const live = elements.filter(Boolean);
  /* Sem transição CSS durante a limpeza: evita a piscada 0 → 1 dos ícones */
  live.forEach(el => {
    el.style.transition = 'none';
    el.getAnimations().forEach(a => a.cancel());
    el.style.transformOrigin = '';
    el.style.opacity = '';
  });
  void document.body.offsetHeight;
  live.forEach(el => { el.style.transition = ''; });
}

/* Rede de segurança: o que deve ficar visível no modo de chegada não pode
   terminar com opacidade 0 (visto de forma intermitente nos cards do Portfolio) */
function revive(elements) {
  requestAnimationFrame(() => elements.filter(Boolean).forEach(el => {
    if (el.getAnimations().length || getComputedStyle(el).opacity !== '0') return;
    el.style.transition = 'none';
    el.style.opacity = '1';
    void el.offsetHeight;
    el.style.opacity = '';
    void el.offsetHeight;
    el.style.transition = '';
  }));
}

const allEls = () => [
  ...sharedPairs().flatMap(p => [p.lt, p.pf]), ...LT_SOLO(), ...PF_SOLO(),
  $('.lt-container'), $('.pf-menu-container'),
];


/* ============================================================ */
/* CAPÍTULO 04: MOSTRAR E ESCONDER OS MODOS                      */
/* ============================================================ */

function showMode(el, display) {
  el.style.display = display;
  el.classList.remove('mode-hidden');
  el.classList.add('mode-active');
}

function hideMode(el) {
  el.style.display = 'none';
  el.classList.remove('mode-active');
  el.classList.add('mode-hidden');
}

/* Desliga as animações de abertura do cartão (CSS) para o JS assumir */
const freezeIntro = () => modeLinktree.classList.add('lt-ready');


/* ============================================================ */
/* CAPÍTULO 05: LINKTREE → PORTFOLIO                             */
/* ============================================================ */

function animateLTtoPF(done) {
  freezeIntro();
  const pairs = sharedPairs();
  const from  = pairs.map(p => boxOf(p.lt, p.text));

  /* Portfolio aparece por baixo, já no layout final, para medir */
  showMode(modePortfolio, 'block');
  modeLinktree.style.zIndex  = '20';
  modePortfolio.style.zIndex = '10';
  [modeLinktree, modePortfolio].forEach(m => { m.style.pointerEvents = 'none'; });

  pairs.forEach(p => { p.pf.style.opacity = '0'; });
  PF_SOLO().forEach(el => el && (el.style.opacity = '0'));
  $('.pf-menu-container').classList.add('pf-dissolve');

  const to = pairs.map(p => boxOf(p.pf, p.text));

  /* 1. O vidro do cartão se dissolve e o que não tem par sai */
  $('.lt-container').classList.add('lt-dissolve');
  LT_SOLO().forEach((el, i) => el && fadeOut(el, i * 18));

  /* 2. Nome, cargo, UFPA e ícones viajam até o Portfolio */
  let last = 0;
  pairs.forEach((p, k) => {
    const delay = p.text ? 40 * k : 90 + 26 * p.i;
    flip(p.lt, from[k], to[k], { delay });
    const swapAt = delay + T_TRAVEL - T_SWAP;
    opacityTo(p.lt, 1, 0, swapAt);
    opacityTo(p.pf, 0, 1, swapAt);
    last = Math.max(last, delay + T_TRAVEL);
  });

  /* 3. O vidro do menu volta e o resto do Portfolio entra em cascata */
  setTimeout(() => $('.pf-menu-container').classList.remove('pf-dissolve'), 300);
  PF_SOLO().forEach((el, i) => el && fadeIn(el, 260 + i * 36));

  setTimeout(() => {
    hideMode(modeLinktree);
    $('.lt-container').classList.remove('lt-dissolve');
    settle(allEls());
    revive([...PF_SOLO(), ...sharedPairs().map(p => p.pf)]);
    [modeLinktree, modePortfolio].forEach(m => { m.style.zIndex = ''; m.style.pointerEvents = ''; });
    done();
  }, Math.max(last, 260 + PF_SOLO().length * 36 + 360) + 40);
}


/* ============================================================ */
/* CAPÍTULO 06: PORTFOLIO → LINKTREE                             */
/* ============================================================ */

function animatePFtoLT(done) {
  freezeIntro();
  const pairs = sharedPairs();
  const from  = pairs.map(p => boxOf(p.pf, p.text));

  /* LinkTree aparece por baixo, sem o vidro e sem os elementos */
  showMode(modeLinktree, 'flex');
  modePortfolio.style.zIndex = '20';
  modeLinktree.style.zIndex  = '10';
  [modeLinktree, modePortfolio].forEach(m => { m.style.pointerEvents = 'none'; });

  $('.lt-container').classList.add('lt-dissolve');
  pairs.forEach(p => { p.lt.style.opacity = '0'; });
  LT_SOLO().forEach(el => el && (el.style.opacity = '0'));

  const to = pairs.map(p => boxOf(p.lt, p.text));

  /* 1. O que é só do Portfolio sai; o vidro do menu se dissolve */
  $('.pf-menu-container').classList.add('pf-dissolve');
  PF_SOLO().slice().reverse().forEach((el, i) => el && fadeOut(el, i * 16, 16));

  /* 2. Título, descrição, logo e ícones voltam para o cartão */
  let last = 0;
  pairs.forEach((p, k) => {
    const delay = p.text ? 80 + 40 * k : 40 + 24 * p.i;
    flip(p.pf, from[k], to[k], { delay });
    const swapAt = delay + T_TRAVEL - T_SWAP;
    opacityTo(p.pf, 1, 0, swapAt);
    opacityTo(p.lt, 0, 1, swapAt);
    last = Math.max(last, delay + T_TRAVEL);
  });

  /* 3. O cartão de vidro se recompõe e o resto entra em cascata */
  setTimeout(() => $('.lt-container').classList.remove('lt-dissolve'), 260);
  LT_SOLO().forEach((el, i) => el && fadeIn(el, 280 + i * 45));

  setTimeout(() => {
    hideMode(modePortfolio);
    $('.pf-menu-container').classList.remove('pf-dissolve');
    settle(allEls());
    revive([...LT_SOLO(), ...sharedPairs().map(p => p.lt)]);
    [modeLinktree, modePortfolio].forEach(m => { m.style.zIndex = ''; m.style.pointerEvents = ''; });
    done();
  }, Math.max(last, 280 + LT_SOLO().length * 45 + 360) + 40);
}


/* ============================================================ */
/* CAPÍTULO 07: TROCA SIMPLES (MOVIMENTO REDUZIDO)               */
/* ============================================================ */
/* Quem pede menos movimento no sistema recebe só um cross-fade */

function crossFade(fromEl, toEl, display, done) {
  freezeIntro();
  fromEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'forwards' }).onfinish = () => {
    hideMode(fromEl);
    fromEl.getAnimations().forEach(a => a.cancel());
    showMode(toEl, display);
    toEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }).onfinish = done;
  };
}


/* ============================================================ */
/* CAPÍTULO 08: FUNÇÕES PÚBLICAS DE TRANSIÇÃO                    */
/* ============================================================ */

function goToPortfolio() {
  if (isTransitioning || currentMode === 'portfolio') return;
  isTransitioning = true;
  currentMode     = 'portfolio';

  if (window.entityModule) window.entityModule.hide();

  const finish = () => {
    isTransitioning = false;
    modePortfolio.scrollTop = 0;
    const current = modePortfolio.querySelector('.pf-card.is-current');  /* não "Let's talk": Enter lá devolvia ao LinkTree */
    if (current) current.focus({ preventScroll: true });
    else if (btnToLinktree) btnToLinktree.focus({ preventScroll: true });
  };
  if (reducedMotion.matches) crossFade(modeLinktree, modePortfolio, 'block', finish);
  else animateLTtoPF(finish);
}

function goToLinktree() {
  if (isTransitioning || currentMode === 'linktree') return;
  isTransitioning = true;
  currentMode     = 'linktree';
  if (location.hash === '#projects') history.replaceState(null, '', location.pathname + location.search);

  const finish = () => {
    isTransitioning = false;
    if (window.entityModule) window.entityModule.show();
  };
  if (reducedMotion.matches) crossFade(modePortfolio, modeLinktree, 'flex', finish);
  else animatePFtoLT(finish);
}


/* ============================================================ */
/* CAPÍTULO 09: EVENTOS DOS BOTÕES                               */
/* ============================================================ */

if (btnToPortfolio) {
  btnToPortfolio.addEventListener('click', (e) => {
    e.stopPropagation();
    goToPortfolio();
  });
}

if (btnToLinktree) {
  btnToLinktree.addEventListener('click', goToLinktree);
}

/* Atalho "Projects" do cartão: mesmo caminho do balão da entidade */
const btnLabs = document.getElementById('btn-labs');
if (btnLabs) btnLabs.addEventListener('click', goToPortfolio);


/* Tecla Esc no Portfolio volta para o LinkTree */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && currentMode === 'portfolio') goToLinktree();
});


/* ============================================================ */
/* CAPÍTULO 10: INICIALIZAÇÃO                                    */
/* ============================================================ */

/* index.html#projects (voltar de um projeto) abre direto no Portfolio, sem animação */
if (location.hash === '#projects') {
  currentMode = 'portfolio';
  showMode(modePortfolio, 'block');
  hideMode(modeLinktree);
  if (window.entityModule) window.entityModule.hide();
} else {
  showMode(modeLinktree, 'flex');
  hideMode(modePortfolio);
}

/* Depois da abertura do cartão (≈ 4 s), o CSS deixa o JS no controle */
setTimeout(freezeIntro, 700);   /* a abertura do cartão (lt-in) dura 0,42s + cascata; 700ms cobre isso */
