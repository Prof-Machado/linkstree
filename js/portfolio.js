/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* portfolio.js — Slider de projetos do Modo 2 (Portfolio)       */
/* Setas ‹ › e teclado destacam um card por vez e atualizam o    */
/* contador 01 / 04                                              */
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

let pfIndex = 0;


/* ============================================================ */
/* CAPÍTULO 02: SELEÇÃO DO CARD ATUAL                            */
/* ============================================================ */

const pad2 = (n) => String(n).padStart(2, '0');

function selectCard(i, scroll = true) {
  if (!pfCardList.length) return;
  pfIndex = (i + pfCardList.length) % pfCardList.length;   /* volta ao início no fim */

  pfCardList.forEach((card, k) => card.classList.toggle('is-current', k === pfIndex));
  pfCurrentEl.textContent = pad2(pfIndex + 1);

  /* Em telas estreitas os cards rolam na horizontal: traz o atual ao centro */
  if (scroll) {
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

  /* Setas do teclado só funcionam com o Modo Portfolio visível */
  document.addEventListener('keydown', (e) => {
    const portfolio = document.getElementById('mode-portfolio');
    if (!portfolio || !portfolio.classList.contains('mode-active')) return;
    if (e.key === 'ArrowRight') selectCard(pfIndex + 1);
    if (e.key === 'ArrowLeft')  selectCard(pfIndex - 1);
  });

  /* Passar o mouse sobre um card também atualiza o contador */
  pfCardList.forEach((card, k) => card.addEventListener('mouseenter', () => selectCard(k, false)));

  selectCard(0, false);
}
