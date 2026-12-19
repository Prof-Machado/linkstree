/* ============================================================ */
/* OEFCI — script.js                                             */
/* Menu, abas (controle segmentado), entradas ao rolar,         */
/* contadores, barras de resultado, progresso de leitura,       */
/* fluxograma e downloads opcionais                             */
/* ============================================================ */
/* Nota: este projeto é de divulgação de pesquisa, não um        */
/* laboratório interativo com invariante físico/matemático.      */
/* Por isso foge do padrão dos outros 5 (LAB-PADRAO.md) e não    */
/* precisa de uma prova de correção na tela — critério que não   */
/* se aplica aqui.                                               */
/* ============================================================ */

(() => {
  'use strict';

  const doc = document;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canObserve = 'IntersectionObserver' in window && !reduced;

  /* Executa `fn` uma vez quando o elemento entra na tela */
  function onceVisible(elements, fn, threshold = 0.2) {
    if (!canObserve) { elements.forEach(fn); return; }
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        fn(entry.target);
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold });
    elements.forEach((el) => io.observe(el));
  }


  /* ---------- Ano no rodapé ---------- */
  const yearEl = doc.getElementById('currentYear');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());


  /* ---------- Menu de seções (tela estreita) ---------- */
  const menuToggle = doc.getElementById('menuToggle');
  const mainNav = doc.getElementById('mainNav');
  if (menuToggle && mainNav) {
    const setOpen = (open) => {
      menuToggle.setAttribute('aria-expanded', String(open));
      mainNav.classList.toggle('is-open', open);
    };
    menuToggle.addEventListener('click', () => setOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
    mainNav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    doc.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
  }


  /* ---------- Seção atual marcada na barra local ---------- */
  if (mainNav && canObserve) {
    const links = Array.from(mainNav.querySelectorAll('a'));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    links.forEach((a) => { const s = doc.querySelector(a.getAttribute('href')); if (s) io.observe(s); });
  }


  /* ---------- Barras de resultado: crescem até o valor ---------- */
  function fillBars(root) {
    root.querySelectorAll('.metric-bar > span').forEach((bar) => {
      bar.style.width = bar.style.getPropertyValue('--value') || '0%';
    });
  }


  /* ---------- Abas de resultados (controle segmentado) ---------- */
  const tabs = Array.from(doc.querySelectorAll('.tab-btn'));
  const panels = Array.from(doc.querySelectorAll('.tab-panel'));

  function activate(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach((p) => { p.hidden = p.id !== tab.dataset.tabTarget; });
    const panel = doc.getElementById(tab.dataset.tabTarget);
    if (panel) fillBars(panel);
    if (focus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (e) => {
      const n = tabs.length;
      const map = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 };
      if (!(e.key in map)) return;
      e.preventDefault();
      activate(tabs[map[e.key]], true);
    });
  });

  onceVisible(Array.from(doc.querySelectorAll('.tab-panel:not([hidden])')), fillBars, 0.3);


  /* ---------- Entradas ao rolar ---------- */
  onceVisible(Array.from(doc.querySelectorAll('.reveal')), (el) => el.classList.add('is-visible'), 0.12);


  /* ---------- Contadores: sobem até o valor ---------- */
  function count(el) {
    const target = Number(el.dataset.counter) || 0;
    if (reduced || !target) { el.textContent = String(target); return; }
    const start = performance.now();
    el.textContent = '0';
    const tick = (now) => {
      const p = Math.min((now - start) / 1000, 1);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  onceVisible(Array.from(doc.querySelectorAll('[data-counter]')), count, 0.4);


  /* ---------- Progresso de leitura ---------- */
  const scrollBar = doc.getElementById('scrollProgressBar');
  if (scrollBar) {
    const update = () => {
      const max = doc.documentElement.scrollHeight - window.innerHeight;
      scrollBar.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  }


  /* ---------- Fluxograma: a seção só aparece se o arquivo existir ---------- */
  const fluxo = doc.getElementById('fluxograma-container');
  if (fluxo) {
    fetch('fluxograma.html')
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((html) => {
        fluxo.innerHTML = `<a href="fluxograma.html" class="fluxo-link"><div class="fluxo-mini">${html}</div><span class="ds-more">Ampliar fluxograma</span></a>`;
        doc.getElementById('resultados-2').hidden = false;
      })
      .catch(() => { /* sem arquivo: a seção continua oculta */ });
  }


  /* ---------- Downloads opcionais: sem o PDF, o tile vira "Em breve" ---------- */
  doc.querySelectorAll('a[data-optional]').forEach((link) => {
    fetch(link.getAttribute('href'), { method: 'HEAD' })
      .then((r) => { if (!r.ok) throw new Error(r.status); })
      .catch(() => {
        link.removeAttribute('href');
        link.removeAttribute('download');
        link.setAttribute('aria-disabled', 'true');
        link.classList.add('is-unavailable');
        const label = link.querySelector('[data-label]');
        if (label) label.textContent = 'Em breve';
      });
  });
})();

