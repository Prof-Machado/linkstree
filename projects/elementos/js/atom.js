/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* atom.js — Modelo de Bohr animado em canvas                    */
/* ============================================================ */
/*
 * Núcleo com Z prótons e camadas K, L, M … com os elétrons da
 * configuração. É um desenho didático: Bohr não descreve órbitas
 * reais, mas mostra bem a contagem por camada (2, 8, 18 …).
 */

'use strict';

// ================================================================
// CAPÍTULO 01: MODELO
// ================================================================
const LETRAS = 'KLMNOPQ';

export class Bohr {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    this.camadas = [];
    this.Z = 0;
    this.t = 0;
    this.anterior = 0;
    this.rodando = false;
    this.quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.raf = 0;
    this.quadro = this.quadro.bind(this);
    new ResizeObserver(() => this.medir()).observe(canvas);
    // aba oculta: nenhum quadro agendado; ao voltar, retoma sem salto de tempo
    document.addEventListener('visibilitychange', () => {
      cancelAnimationFrame(this.raf);
      if (!document.hidden && this.rodando) this.retomar();
    });
  }

  /** Troca o elemento mostrado. */
  mostrar(Z, camadas) {
    this.Z = Z;
    this.camadas = camadas;
    this.medir();
    if (!this.quieto && !this.rodando) {
      this.rodando = true;
      this.retomar();
    }
  }

  retomar() {
    this.anterior = performance.now();
    this.raf = requestAnimationFrame(this.quadro);
  }

  parar() { this.rodando = false; cancelAnimationFrame(this.raf); }

  medir() {
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height;
    this.cv.width = Math.round(r.width * dpr);
    this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.desenhar();
  }

  quadro(agora) {
    if (!this.rodando || document.hidden) return;
    const dt = Math.min(0.05, (agora - this.anterior) / 1000);
    this.anterior = agora;
    if (this.cv.offsetParent !== null) {
      this.t += dt;
      this.desenhar();
    }
    this.raf = requestAnimationFrame(this.quadro);
  }


  // ================================================================
  // CAPÍTULO 02: DESENHO
  // ================================================================
  desenhar() {
    const { ctx, w, h, camadas } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    const nC = camadas.length;
    const rN = 15;                                    // raio do núcleo
    const rMax = Math.min(w, h) / 2 - 8;
    const passo = nC ? (rMax - rN - 6) / nC : 0;

    // Camadas: anel fino, rótulo K L M …
    ctx.lineWidth = 1;
    ctx.font = '600 9px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < nC; i++) {
      const r = rN + 6 + passo * (i + 1);
      ctx.strokeStyle = 'rgba(169, 198, 212, 0.22)';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(235, 240, 245, 0.42)';
      ctx.fillText(LETRAS[i], cx + r + 0.5, cy - 7);
    }

    // Elétrons: igualmente espaçados; camadas externas giram mais devagar
    for (let i = 0; i < nC; i++) {
      const r = rN + 6 + passo * (i + 1);
      const n = camadas[i];
      const fase = this.t * (1.1 / (i + 1)) * (i % 2 ? -1 : 1) + i * 0.7;
      ctx.fillStyle = '#e6f0f5';
      for (let k = 0; k < n; k++) {
        const a = fase + (k / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), n > 18 ? 1.8 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Núcleo: Z prótons
    const g = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, rN);
    g.addColorStop(0, '#a9c6d4');
    g.addColorStop(1, '#5f8597');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rN, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b131b';
    ctx.font = '700 10px -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(this.Z + 'p⁺', cx, cy + 0.5);
  }
}

