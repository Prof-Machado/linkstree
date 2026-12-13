/* ============================================================ */
/* logo.js — Marca animada: dois tesseratos girando em 4D        */
/* Baseada na imagem original (dois hipercubos com núcleo).      */
/* Desenha em <canvas data-logo>; para quando sai da tela e      */
/* respeita prefers-reduced-motion (fica num quadro fixo).       */
/* ============================================================ */

(function () {
  'use strict';

  /* 16 vértices (±1)^4 e 32 arestas (vértices que diferem em 1 coordenada) */
  const V = [];
  for (let i = 0; i < 16; i++) V.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
  const E = [];
  for (let i = 0; i < 16; i++) for (let b = 0; b < 4; b++) { const j = i ^ (1 << b); if (i < j) E.push([i, j]); }

  /* Gira em dois planos 4D (XW e YZ), projeta 4D→3D em perspectiva e 3D→2D em vista oblíqua */
  function project(t) {
    const a = t, b = t * 0.5;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const ry = 0.62, rx = -0.5;                 // vista oblíqua, como no desenho original
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    return V.map(([x, y, z, w]) => {
      const x1 = x * ca - w * sa, w1 = x * sa + w * ca;   // plano XW
      const y1 = y * cb - z * sb, z1 = y * sb + z * cb;   // plano YZ
      const k = 2.4 / (3.4 - w1);                         // perspectiva 4D
      const X = x1 * k, Y = y1 * k, Z = z1 * k;
      const X2 = X * cy + Z * sy, Z2 = -X * sy + Z * cy;  // giro 3D em Y
      const Y3 = Y * cx - Z2 * sx, Z3 = Y * sx + Z2 * cx; // giro 3D em X
      return [X2, -Y3, Z3, w1];
    });
  }

  /* Desenha um tesseracto centrado em (ox, oy) com escala s */
  function drawTesseract(ctx, t, ox, oy, s, ink, width) {
    const P = project(t);
    for (const [i, j] of E) {
      const p = P[i], q = P[j];
      const depth = (p[2] + q[2] + p[3] * 0.5 + q[3] * 0.5) / 4;   // -1 (longe) … 1 (perto)
      ctx.globalAlpha = 0.42 + 0.5 * (depth + 1) / 2;
      ctx.lineWidth = width * (0.75 + 0.45 * (depth + 1) / 2);
      ctx.beginPath();
      ctx.moveTo(ox + p[0] * s, oy + p[1] * s);
      ctx.lineTo(ox + q[0] * s, oy + q[1] * s);
      ctx.strokeStyle = ink;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* Núcleo: três pontos girando (o "átomo" do centro do desenho) */
  function drawNucleus(ctx, t, ox, oy, r, ink) {
    for (let k = 0; k < 3; k++) {
      const a = t * 1.6 + k * 2.0944;
      ctx.beginPath();
      ctx.arc(ox + Math.cos(a) * r, oy + Math.sin(a) * r, r * 0.62, 0, 6.2832);
      ctx.fillStyle = ink; ctx.fill();
    }
  }

  /* Marca completa: disco claro + dois tesseratos em fases opostas */
  function drawMark(ctx, size, t, opts) {
    const o = Object.assign({ twin: true, disc: true }, opts);
    const c = size / 2;
    ctx.clearRect(0, 0, size, size);
    if (o.disc) {
      const g = ctx.createRadialGradient(c * 0.7, c * 0.55, size * 0.05, c, c, c);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#eef4f7'); g.addColorStop(1, '#cfdee6');
      ctx.beginPath(); ctx.arc(c, c, c, 0, 6.2832); ctx.fillStyle = g; ctx.fill();
    }
    const ink = o.ink || '#0f1a24';
    ctx.lineCap = 'round';
    if (o.twin) {
      const s = size * 0.135, off = size * 0.215;
      drawTesseract(ctx, t, c - off, c + size * 0.01, s, ink, Math.max(1, size / 260));
      drawTesseract(ctx, -t + 1.3, c + off, c + size * 0.01, s, ink, Math.max(1, size / 260));
      drawNucleus(ctx, t, c - off, c + size * 0.01, size * 0.012, '#5f8597');
      drawNucleus(ctx, -t, c + off, c + size * 0.01, size * 0.012, '#5f8597');
    } else {
      drawTesseract(ctx, t, c, c, size * 0.27, ink, Math.max(1, size / 34));
    }
  }

  window.MachadoLogo = { drawMark };

  /* Animação nos <canvas data-logo> da página */
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('canvas[data-logo]').forEach((cv) => {
    const ctx = cv.getContext('2d');
    let size = 0, raf = 0, visible = true, t0 = performance.now();
    const mode = cv.closest('[id^="mode-"]');   // para enquanto o modo está oculto
    function fit() {
      const css = cv.clientWidth || 128, dpr = Math.min(2, window.devicePixelRatio || 1);
      size = Math.round(css * dpr);
      cv.width = cv.height = size;
    }
    function frame(now) {
      const t = 0.9 + ((now - t0) / 1000) * 0.32;          // giro lento: ~20 s por volta
      drawMark(ctx, size, t);
      const off = mode && mode.classList.contains('mode-hidden');
      raf = visible && !off && !reduce && !document.hidden ? requestAnimationFrame(frame) : 0;
    }
    function start() { if (!raf) raf = requestAnimationFrame(frame); }
    fit(); drawMark(ctx, size, 0.9);
    window.addEventListener('resize', () => { fit(); drawMark(ctx, size, 0.9); start(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting && e.intersectionRatio > 0; if (visible) start(); }).observe(cv);
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
    if (mode) new MutationObserver(start).observe(mode, { attributes: true, attributeFilter: ['class'] });
    if (!reduce) start();
  });
})();
