'use strict';

/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO                                   */
/* render.js — Renderizador 3D próprio em Canvas 2D             */
/* ============================================================ */
/*
 * Câmera em perspectiva inclinada sobre a bandeja. Por dado:
 * remoção de faces de costas, sombreamento plano (luz direcional +
 * ambiente + um brilho especular discreto) e contorno fino. Entre
 * dados: pintor (o mais distante primeiro). Os números são pintados
 * no plano da face com uma transformação afim do canvas montada a
 * partir de dois eixos da face projetados na tela.
 */

import { add, sub, mul, dot, cross, norm, len, mv } from './geometry.js';

const FONT  = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI Variable Text", "Segoe UI", Manrope, "Helvetica Neue", Arial, sans-serif';
const TILT  = 50 * Math.PI / 180;      // inclinação da câmera
const DIST  = 64;                      // cm até o centro da bandeja
const LIGHT = norm([-0.45, 1, 0.6]);   // de cima, à esquerda, da frente
export const WALL = 2.2;               // altura da borda da bandeja (cm)

// Corpo por tipo de dado: cor no escuro → cor na luz (r, g, b). Matiz anda ~25° por tipo.
const BODY_BY_KIND = {
  d4:   { dark: [23, 51, 50],  lit: [79, 143, 140] },
  d6:   { dark: [22, 43, 58],  lit: [90, 135, 168] },
  d8:   { dark: [33, 31, 56],  lit: [118, 114, 168] },
  d10:  { dark: [20, 34, 58],  lit: [77, 115, 173] },
  d10u: { dark: [29, 42, 53],  lit: [112, 140, 160] },   // d100 unidades
  d12:  { dark: [23, 48, 40],  lit: [94, 143, 124] },
  d20:  { dark: [23, 41, 52],  lit: [100, 134, 154] },
  d10t: { dark: [38, 44, 51],  lit: [137, 148, 160] },   // d100 dezenas
};
const BODY = BODY_BY_KIND.d20;
const BODY_T = BODY_BY_KIND.d10t;

const SURF = {
  madeira: { a: '#1c2b36', b: '#0f1922', grid: 'rgba(169, 198, 212, 0.055)', planks: true },
  feltro:  { a: '#15323b', b: '#0c1d24', grid: 'rgba(169, 198, 212, 0.04)' },
  vidro:   { a: '#152430', b: '#0b141c', grid: 'rgba(169, 198, 212, 0.08)', gloss: true },
};

const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const rgb = (c, s = 0) => `rgb(${c.map(x => Math.min(255, Math.round(x + s * 255))).join(',')})`;


/* ============================================================ */
/* CAPÍTULO 01: CÂMERA                                           */
/* ============================================================ */

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.widths = new Map();
  }

  resize(w, h, dpr, W, D) {
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    Object.assign(this, { w, h, dpr, W, D });
    this.fit();
  }

  // Enquadra a bandeja (com folga para os dados no ar) no palco
  fit() {
    this.eye = [0, DIST * Math.sin(TILT), DIST * Math.cos(TILT)];
    this.f = norm(mul(this.eye, -1));
    this.r = norm(cross(this.f, [0, 1, 0]));
    this.u = cross(this.r, this.f);
    Object.assign(this, { F: 1, cx: 0, cy: 0 });
    const pts = [[0, 6, -this.D / 2]];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, WALL]) pts.push([sx * this.W / 2, y, sz * this.D / 2]);
    const P = pts.map(p => this.project(p));
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]);
    const m = Math.max(12, Math.min(this.w, this.h) * 0.04), bottom = 44;   // espaço da dica
    this.F = Math.min((this.w - 2 * m) / (Math.max(...xs) - Math.min(...xs)),
                      (this.h - m - bottom) / (Math.max(...ys) - Math.min(...ys)));
    this.cx = this.w / 2 - this.F * (Math.min(...xs) + Math.max(...xs)) / 2;
    this.cy = (this.h - bottom + m) / 2 - this.F * (Math.min(...ys) + Math.max(...ys)) / 2;
  }

  project(P) {
    const d = sub(P, this.eye), z = dot(d, this.f);
    return [this.cx + this.F * dot(d, this.r) / z, this.cy - this.F * dot(d, this.u) / z, z];
  }

  // Ponto da tela → ponto do mundo na altura y
  unproject(sx, sy, y) {
    const d = norm(add(this.f, add(mul(this.r, (sx - this.cx) / this.F), mul(this.u, -(sy - this.cy) / this.F))));
    return add(this.eye, mul(d, (y - this.eye[1]) / d[1]));
  }


  /* ======================================================== */
  /* CAPÍTULO 02: QUADRO                                       */
  /* ======================================================== */

  draw(scene) {
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.drawTray(scene.surface);
    for (const b of scene.bodies) b.refresh();
    for (const b of scene.bodies) this.drawShadow(b);
    if (scene.hand) this.drawHand(scene.hand);
    for (const b of scene.bodies) this.drawTrail(b, scene.vectors);
    const order = scene.bodies.map(b => [b, dot(sub(b.p, this.eye), this.f)]).sort((a, b) => b[1] - a[1]);
    for (const [b] of order) this.drawDie(b);
    this.drawFrontRim();
    if (scene.vectors) for (const b of scene.bodies) this.drawVelocity(b);
    for (const fl of scene.floats) this.drawFloat(fl, scene.now, scene.reduced);
  }

  path(pts) {
    const { ctx } = this;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
  }


  /* ======================================================== */
  /* CAPÍTULO 03: BANDEJA                                      */
  /* ======================================================== */

  drawTray(kind) {
    const { ctx } = this, S = SURF[kind] || SURF.madeira;
    const W2 = this.W / 2, D2 = this.D / 2;
    const corner = (x, y, z) => this.project([x, y, z]);

    // Paredes internas do fundo e dos lados (vidro escuro)
    const walls = [
      [[-W2, 0, -D2], [W2, 0, -D2], [W2, WALL, -D2], [-W2, WALL, -D2]],
      [[-W2, 0, D2], [-W2, 0, -D2], [-W2, WALL, -D2], [-W2, WALL, D2]],
      [[W2, 0, -D2], [W2, 0, D2], [W2, WALL, D2], [W2, WALL, -D2]],
    ];
    walls.forEach((w, i) => {
      this.path(w.map(p => this.project(p)));
      ctx.fillStyle = i ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.06)';
      ctx.fill();
    });

    // Chão com vinheta radial
    const fl = [corner(-W2, 0, -D2), corner(W2, 0, -D2), corner(W2, 0, D2), corner(-W2, 0, D2)];
    const c0 = this.project([0, 0, 0]);
    const g = ctx.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], Math.hypot(fl[2][0] - c0[0], fl[2][1] - c0[1]));
    g.addColorStop(0, S.a); g.addColorStop(1, S.b);
    this.path(fl); ctx.fillStyle = g; ctx.fill();

    // Grade de referência (2 cm); na madeira, só as tábuas
    ctx.save();
    this.path(fl); ctx.clip();
    ctx.strokeStyle = S.grid; ctx.lineWidth = 1;
    ctx.beginPath();
    const step = 2;
    if (!S.planks) {
      for (let x = -Math.floor(W2 / step) * step; x <= W2; x += step) {
        const a = corner(x, 0, -D2), b = corner(x, 0, D2); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
    }
    for (let z = -Math.floor(D2 / step) * step; z <= D2; z += S.planks ? step * 2 : step) {
      const a = corner(-W2, 0, z), b = corner(W2, 0, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
    if (S.gloss) {
      const a = corner(-W2, 0, -D2), b = corner(W2, 0, D2);
      const gl = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      gl.addColorStop(0.35, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.05)'); gl.addColorStop(0.65, 'rgba(255,255,255,0)');
      ctx.fillStyle = gl; ctx.fillRect(0, 0, this.w, this.h);
    }
    ctx.restore();

    // Borda superior das paredes do fundo
    ctx.strokeStyle = 'rgba(169, 198, 212, 0.28)'; ctx.lineWidth = 1;
    this.path([corner(-W2, WALL, D2), corner(-W2, WALL, -D2), corner(W2, WALL, -D2), corner(W2, WALL, D2)]);
    ctx.stroke();
  }

  drawFrontRim() {
    const { ctx } = this, W2 = this.W / 2, D2 = this.D / 2;
    const q = [[-W2, 0, D2], [W2, 0, D2], [W2, WALL, D2], [-W2, WALL, D2]].map(p => this.project(p));
    this.path(q);
    ctx.fillStyle = 'rgba(90, 168, 245, 0.05)'; ctx.fill();
    ctx.strokeStyle = 'rgba(169, 198, 212, 0.3)';
    ctx.beginPath(); ctx.moveTo(q[3][0], q[3][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.stroke();
  }


  /* ======================================================== */
  /* CAPÍTULO 04: SOMBRA                                       */
  /* ======================================================== */
  /*
   * Sombra da luz direcional: o centro cai em (x, z) − (L.x, L.z)·h/L.y.
   * Quanto mais alto o dado, maior e mais fraca a mancha.
   */

  drawShadow(b) {
    const { ctx } = this, h = Math.max(0, b.p[1] - b.die.size * 0.5);
    const c = [b.p[0] - LIGHT[0] / LIGHT[1] * h, 0, b.p[2] - LIGHT[2] / LIGHT[1] * h];
    const rad = b.die.size * (1.05 + h * 0.07);
    const P = this.project(c), X = this.project(add(c, [rad, 0, 0])), Z = this.project(add(c, [0, 0, rad]));
    const rx = Math.hypot(X[0] - P[0], X[1] - P[1]), ry = Math.hypot(Z[0] - P[0], Z[1] - P[1]);
    const a = 0.5 * Math.exp(-h / 9);
    ctx.save();
    ctx.translate(P[0], P[1]); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(3, 8, 12, ${a})`); g.addColorStop(0.55, `rgba(3, 8, 12, ${a * 0.55})`); g.addColorStop(1, 'rgba(3, 8, 12, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  drawHand(p) {
    const { ctx } = this, c = [p[0], 0, p[2]];
    const P = this.project(c), X = this.project(add(c, [2.6, 0, 0])), Z = this.project(add(c, [0, 0, 2.6]));
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = 'rgba(169, 198, 212, 0.45)';
    ctx.beginPath();
    ctx.ellipse(P[0], P[1], Math.hypot(X[0] - P[0], X[1] - P[1]), Math.hypot(Z[0] - P[0], Z[1] - P[1]), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }


  /* ======================================================== */
  /* CAPÍTULO 05: DADO                                         */
  /* ======================================================== */

  drawDie(b) {
    const { ctx } = this, die = b.die, M = b.M;
    const P = b.wv.map(r => this.project(add(b.p, r)));
    const col = BODY_BY_KIND[die.kind] || BODY;
    const glow = b.glow || 0;

    // Face de cima (a que brilha quando o dado para)
    let top = null, ty = -2;
    for (const f of die.faces) { const y = mv(M, f.n)[1]; if (y > ty) { ty = y; top = f; } }

    ctx.save();
    ctx.globalAlpha = b.dim ? 0.42 : 1;
    ctx.lineJoin = 'round';
    for (const f of die.faces) {
      const n = mv(M, f.n), c = add(b.p, mv(M, f.c));
      const view = norm(sub(this.eye, c)), facing = dot(n, view);
      if (facing <= 0.002) continue;
      const diff = Math.max(0, dot(n, LIGHT));
      const I = 0.22 + 0.18 * (n[1] * 0.5 + 0.5) + 0.60 * diff;   // ambiente de hemisfério + difusa
      const fres = 0.04 + 0.96 * Math.pow(Math.max(0, 1 - facing), 5);
      const spec = Math.pow(Math.max(0, dot(n, norm(add(LIGHT, view)))), 48) * 0.35;
      const lit = f === top && glow ? glow : 0;
      this.path(f.idx.map(i => P[i]));
      const base = mix(col.dark, col.lit, Math.min(1, 0.2 + 0.8 * I));
      const rimmed = mix(base, [207, 227, 238], fres * 0.35);
      ctx.fillStyle = rgb(rimmed, spec + lit * 0.12);
      ctx.fill();
      ctx.strokeStyle = lit ? `rgba(169, 198, 212, ${0.3 + 0.6 * lit})` : 'rgba(200, 222, 234, 0.26)';
      ctx.lineWidth = lit ? 1.5 : 1;
      if (lit) { ctx.shadowColor = 'rgba(90, 168, 245, 0.9)'; ctx.shadowBlur = 14 * lit; }
      ctx.stroke();
      ctx.shadowBlur = 0;
      this.drawMarks(b, f, Math.min(1, facing * 2.2), lit);
    }
    ctx.restore();
  }

  // Número no plano da face: x → eixo "direita", y (para baixo) → −"cima"
  drawMarks(b, f, alpha, lit) {
    const { ctx, dpr } = this, M = b.M;
    for (const m of f.marks) {
      const c = add(b.p, mv(M, m.c));
      const P0 = this.project(c);
      const Px = this.project(add(c, mul(mv(M, m.right), m.s)));
      const Py = this.project(add(c, mul(mv(M, m.up), m.s)));
      const k = dpr / 100;    // 100 unidades locais = altura s no mundo
      ctx.setTransform((Px[0] - P0[0]) * k, (Px[1] - P0[1]) * k, (P0[0] - Py[0]) * k, (P0[1] - Py[1]) * k, P0[0] * dpr, P0[1] * dpr);
      ctx.font = `700 100px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(244, 249, 252, ${alpha * (0.82 + 0.18 * lit)})`;
      ctx.fillText(m.text, 0, 4);
      if (m.text === '6' || m.text === '9') {     // sublinhado: 6 não vira 9
        let w = this.widths.get(m.text);
        if (w == null) { w = ctx.measureText(m.text).width; this.widths.set(m.text, w); }
        ctx.fillRect(-w * 0.42, 44, w * 0.84, 8);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }


  /* ======================================================== */
  /* CAPÍTULO 06: VETORES, RASTRO E NÚMERO FLUTUANTE           */
  /* ======================================================== */

  // Com vetores: rastro no chão; sem eles: voo curto no ar, bem esmaecido
  drawTrail(b, ground) {
    if (!b.trail || b.trail.length < 2) return;
    const { ctx } = this;
    const P = b.trail.map(p => this.project(ground ? [p[0], 0.02, p[2]] : p));
    const a0 = ground ? 0.35 : 0.16;
    ctx.lineWidth = ground ? 1.2 : 2;
    ctx.lineCap = 'round';
    for (let i = 1; i < P.length; i++) {
      ctx.strokeStyle = `rgba(90, 168, 245, ${a0 * i / P.length})`;
      ctx.beginPath(); ctx.moveTo(P[i - 1][0], P[i - 1][1]); ctx.lineTo(P[i][0], P[i][1]); ctx.stroke();
    }
  }

  // v em cm/s desenhada como o deslocamento em 0,06 s
  drawVelocity(b) {
    const sp = len(b.v);
    if (b.asleep || b.held || sp < 8) return;
    const { ctx } = this;
    const a = this.project(b.p), e = this.project(add(b.p, mul(b.v, 0.06)));
    const ang = Math.atan2(e[1] - a[1], e[0] - a[0]), L = Math.hypot(e[0] - a[0], e[1] - a[1]);
    if (L < 6) return;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = 'rgba(169, 198, 212, 0.85)';
    ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(e[0], e[1]); ctx.stroke();
    ctx.translate(e[0], e[1]); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-7, -3.5); ctx.lineTo(-7, 3.5); ctx.closePath(); ctx.fill();
    ctx.rotate(-ang);
    ctx.font = `500 11px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(169, 198, 212, 0.7)';
    ctx.fillText(`${Math.round(sp)} cm/s`, 8, -8);
    ctx.restore();
  }

  drawFloat(fl, now, reduced) {
    const t = (now - fl.t0) / 1000;
    if (t < 0) return;
    const { ctx } = this;
    const P = this.project(fl.p);
    const rise = reduced ? 0 : 34 * (1 - Math.pow(1 - Math.min(1, t / 1.1), 3));
    const alpha = Math.min(1, t / 0.15) * (t > 1.3 ? Math.max(0, 1 - (t - 1.3) / 0.5) : 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `700 ${fl.big ? 30 : 20}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'; ctx.shadowBlur = 8;
    ctx.fillStyle = fl.dim ? 'rgba(235, 240, 245, 0.42)' : '#ffffff';
    ctx.fillText(fl.text, P[0], P[1] - 10 - rise);
    ctx.restore();
  }
}


