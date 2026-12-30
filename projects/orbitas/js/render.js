/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* render.js — Câmera 3D própria e desenho em Canvas 2D         */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 01: CÂMERA
// ================================================================
/*
 * Órbita em torno da origem do referencial: guinada (yaw) em torno de z,
 * inclinação (pitch) a partir da vista de topo, distância em escala log.
 */

const FOV = 40 * Math.PI / 180, TANF = Math.tan(FOV / 2);
const PITCH_MAX = 88 * Math.PI / 180;

export class Camera {
  constructor() {
    this.yaw = -0.55; this.pitch = 55 * Math.PI / 180;
    this.dist = this.distAlvo = 30;
    this.w = this.h = 1; this._trig();
  }

  /* Tópico: tamanho do palco em px CSS */
  ajustar(w, h) { this.w = w; this.h = h; this.cx = w / 2; this.cy = h / 2; this.f = 0.5 * Math.min(w, h) / TANF; }

  /* Tópico: zoom pelo raio visível [UA] */
  definirRaio(R, imediato) { this.distAlvo = R / TANF; if (imediato) this.dist = this.distAlvo; }
  raioVisivel() { return this.dist * TANF; }
  zoom(fator) { this.distAlvo = Math.min(4000, Math.max(1e-5, this.distAlvo * fator)); }
  girar(dyaw, dpitch) {
    this.yaw += dyaw;
    this.pitch = Math.min(PITCH_MAX, Math.max(0, this.pitch + dpitch));
    this._trig();
  }

  /* Tópico: aproxima a distância do alvo (suave em log) */
  atualizar(dt, reduzido) {
    const k = reduzido ? 1 : 1 - Math.exp(-dt * 9);
    this.dist = Math.exp(Math.log(this.dist) + (Math.log(this.distAlvo) - Math.log(this.dist)) * k);
  }

  _trig() { this.cY = Math.cos(this.yaw); this.sY = Math.sin(this.yaw); this.cP = Math.cos(this.pitch); this.sP = Math.sin(this.pitch); }

  /* Tópico: mundo (referencial) → tela. Devolve false atrás da câmera. */
  projetar(x, y, z, o) {
    const x1 = x * this.cY + y * this.sY, y1 = -x * this.sY + y * this.cY;
    const Y = y1 * this.cP + z * this.sP, Z = -y1 * this.sP + z * this.cP;
    const d = this.dist - Z;
    if (d < this.dist * 0.03) return false;
    const s = this.f / d;
    o.x = this.cx + x1 * s; o.y = this.cy - Y * s; o.s = s; o.d = d;
    return true;
  }

  /* Tópico: tela → ponto no plano da eclíptica (z = 0), ou null */
  noPlano(px, py) {
    const inv = (X, Y, Z) => {
      const y1 = Y * this.cP - Z * this.sP, z = Y * this.sP + Z * this.cP;
      return [X * this.cY - y1 * this.sY, X * this.sY + y1 * this.cY, z];
    };
    const C = inv(0, 0, this.dist), D = inv((px - this.cx) / this.f, -(py - this.cy) / this.f, -1);
    if (Math.abs(D[2]) < 1e-9) return null;
    const t = -C[2] / D[2];
    if (t <= 0) return null;
    return [C[0] + t * D[0], C[1] + t * D[1], 0];
  }
}


// ================================================================
// CAPÍTULO 02: RASTROS (BUFFERS CIRCULARES)
// ================================================================
/*
 * Todos os corpos são amostrados nos mesmos instantes, num contador
 * global. Assim dá para desenhar o rastro de um corpo visto de outro
 * (seguir a Terra) ou num referencial que gira com Júpiter.
 */

export class Rastros {
  constructor(cap = 4096) { this.cap = cap; this.limpar(); }
  limpar() { this.total = 0; this.mapa = new Map(); }

  /* Tópico: grava a posição atual de todos */
  amostrar(sim) {
    const k = (this.total % this.cap) * 3;
    for (let i = 0; i < sim.n; i++) {
      const id = sim.corpos[i].id;
      let r = this.mapa.get(id);
      if (!r) { r = { buf: new Float32Array(this.cap * 3), nasc: this.total }; this.mapa.set(id, r); }
      r.buf[k] = sim.x[3 * i]; r.buf[k + 1] = sim.x[3 * i + 1]; r.buf[k + 2] = sim.x[3 * i + 2];
      r.ultimo = this.total;
    }
    this.total++;
    if (this.total % 256 === 0) for (const [id, r] of this.mapa) if (r.ultimo < this.total - 1) this.mapa.delete(id);
  }

  /* Tópico: primeira amostra ainda guardada do corpo */
  inicio(id) { const r = this.mapa.get(id); return r ? Math.max(r.nasc, this.total - this.cap) : this.total; }
}


// ================================================================
// CAPÍTULO 03: CORES E TAMANHOS
// ================================================================

const AÇO = '90,168,245', LARANJA = '255,159,10', VERDE = '48,209,88';

const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mistura = (a, b, t) => a.map((c, i) => Math.round(c + (b[i] - c) * t));
const css = (c, al = 1) => `rgba(${c[0]},${c[1]},${c[2]},${al})`;
const TINTA = rgb('#0b131b');

/* Tópico: raio na tela em escala log da massa (legível de asteroide a buraco negro).
   Modo 'real': raio físico do corpo (UA) projetado por s = cam.f/d, sem piso visual —
   shortcut: sub-pixel vira menos de 1 px; ainda clicável pelo raio mínimo de corpoEm(). */
export function raioPx(m, tipo, real, R, s) {
  if (real && R > 0) return Math.max(0.4, R * s);
  if (tipo === 'asteroide') return 1.7;
  return Math.min(11, Math.max(1.8, 1.5 + 0.62 * (Math.log10(m) + 12)));
}


// ================================================================
// CAPÍTULO 04: O DESENHISTA
// ================================================================

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
    this.p = { x: 0, y: 0, s: 0, d: 0 }; this.q = { x: 0, y: 0, s: 0, d: 0 };
    this.tela = [];                           // posições na tela, para clicar nos corpos
    this.cap = 0;
    this.fonte = getComputedStyle(document.body).fontFamily;
  }

  /* Tópico: buffers do referencial por amostra */
  _reservar(n) {
    if (n <= this.cap) return;
    this.cap = n;
    this.Ox = new Float64Array(n); this.Oy = new Float64Array(n); this.Oz = new Float64Array(n);
    this.Rc = new Float64Array(n); this.Rs = new Float64Array(n);
  }

  /* Tópico: desenha um quadro inteiro */
  desenhar(e) {
    const { ctx } = this, { sim, cam, op } = e;
    this.cam = cam;
    ctx.clearRect(0, 0, cam.w, cam.h);

    // referencial atual: origem no corpo seguido, giro com o corpo de referência
    const iO = e.seguir, iG = e.girante;
    const O = iO >= 0 ? [sim.x[3 * iO], sim.x[3 * iO + 1], sim.x[3 * iO + 2]] : [0, 0, 0];
    const VO = iO >= 0 ? [sim.v[3 * iO], sim.v[3 * iO + 1], sim.v[3 * iO + 2]] : [0, 0, 0];
    const AO = iO >= 0 ? [sim.a[3 * iO], sim.a[3 * iO + 1], sim.a[3 * iO + 2]] : [0, 0, 0];
    let th = 0, w = 0;
    if (iG >= 0 && iG !== iO) {
      const rx = sim.x[3 * iG] - O[0], ry = sim.x[3 * iG + 1] - O[1];
      const ux = sim.v[3 * iG] - VO[0], uy = sim.v[3 * iG + 1] - VO[1];
      th = Math.atan2(ry, rx); w = (rx * uy - ry * ux) / (rx * rx + ry * ry || 1);
    }
    const c = Math.cos(-th), s = Math.sin(-th);
    this.quadro = (x, y, z) => { const a = x - O[0], b = y - O[1]; return [a * c - b * s, a * s + b * c, z - O[2]]; };
    this.gira = (x, y, z) => [x * c - y * s, x * s + y * c, z];

    if (op.grade) this._grade(cam, e.unidade, iG >= 0);
    if (op.rastros) this._rastros(e);
    if (e.lanc) this._previa(e);
    this._corpos(e, O, VO, AO, w);
    if (op.grade) this._rotulosGrade();
  }

  // ---------------------------------------------------------------
  // 04.1 Grade da eclíptica: anéis 1-2-5 com rótulo e eixo ♈︎
  // ---------------------------------------------------------------
  _grade(cam, unidade, girante) {
    const { ctx, p } = this, Rv = cam.raioVisivel();
    ctx.lineWidth = 1;
    ctx.font = '500 10px ' + this.fonte;
    let maior = 0;
    this._rotGrade = [];                                           // desenhados depois dos corpos, sem cobri-los
    for (let k = -5; k <= 3; k++) for (const mant of [1, 2, 5]) {
      const r = mant * 10 ** k;
      const rel = r / Rv;
      if (rel < 0.04 || rel > 2.2) continue;
      const al = 0.1 * Math.min(1, (rel - 0.04) / 0.08) * Math.min(1, (2.2 - rel) / 0.8);
      ctx.strokeStyle = `rgba(${AÇO},${al})`;
      ctx.beginPath();
      let aberto = false;
      for (let j = 0; j <= 128; j++) {
        const f = j / 128 * 2 * Math.PI;
        if (rel > 0.14 && cam.projetar(r * Math.cos(f), r * Math.sin(f), 0, p)) { aberto ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); aberto = true; } else aberto = false;
      }
      ctx.stroke();
      // rótulo no lado de baixo-direita do anel (voltado para quem olha)
      const f = -cam.yaw - Math.PI / 2 + 0.38;
      if (rel > 0.14 && cam.projetar(r * Math.cos(f), r * Math.sin(f), 0, p)) {
        this._rotGrade.push({ txt: fmtCurto(r) + (unidade ? ' ' + unidade : ''), x: p.x + 4, y: p.y - 3, al: Math.min(0.42, al * 4) });
      }
      if (rel < 1.6) maior = r;
    }
    // eixo de referência: ponto vernal ♈︎ (+x da eclíptica J2000)
    if (!girante && maior && cam.projetar(0, 0, 0, p) && cam.projetar(maior, 0, 0, this.q)) {
      ctx.setLineDash([2, 5]); ctx.strokeStyle = `rgba(${AÇO},0.22)`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(this.q.x, this.q.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(235,240,245,0.38)'; ctx.font = '500 12px ' + this.fonte;
      ctx.fillText('♈︎', this.q.x + 5, this.q.y + 4);
    }
  }

  // ---------------------------------------------------------------
  // 04.2 Rastros com desvanecimento, no referencial escolhido
  // ---------------------------------------------------------------
  _rastros(e) {
    const { ctx, p } = this, { sim, cam, rastros } = e, R = rastros, cap = R.cap, fim = R.total;
    if (fim < 2) return;
    const idO = e.seguir >= 0 ? sim.corpos[e.seguir].id : 0;
    const idG = e.girante >= 0 && e.girante !== e.seguir ? sim.corpos[e.girante].id : 0;
    let ini = fim - cap;
    if (idO) ini = Math.max(ini, R.inicio(idO));
    if (idG) ini = Math.max(ini, R.inicio(idG));
    const n = fim - ini;
    if (n < 2) return;
    this._reservar(cap);
    // referencial por amostra
    const bO = idO && R.mapa.get(idO).buf, bG = idG && R.mapa.get(idG).buf;
    for (let s = ini; s < fim; s++) {
      const k = (s % cap) * 3, j = s - ini;
      const ox = bO ? bO[k] : 0, oy = bO ? bO[k + 1] : 0;
      this.Ox[j] = ox; this.Oy[j] = oy; this.Oz[j] = bO ? bO[k + 2] : 0;
      if (bG) { const a = Math.atan2(bG[k + 1] - oy, bG[k] - ox); this.Rc[j] = Math.cos(-a); this.Rs[j] = Math.sin(-a); }
      else { this.Rc[j] = 1; this.Rs[j] = 0; }
    }
    const TRECHOS = 14;
    ctx.lineWidth = 1.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < sim.n; i++) {
      const corpo = sim.corpos[i], r = R.mapa.get(corpo.id);
      if (!r || corpo.tipo === 'buraco') continue;
      const L = Math.min(e.comprimento(i), fim - Math.max(ini, r.nasc));
      if (L < 2) continue;
      const s0 = fim - L, cor = rgb(corpo.cor), base = corpo.tipo === 'asteroide' ? 0.32 : 0.55;
      const passo = Math.max(1, Math.floor(L / (corpo.tipo === 'asteroide' ? 300 : 700)));             // rastros longos: menos vértices
      for (let t = 0; t < TRECHOS; t++) {
        const a0 = s0 + Math.floor(L * t / TRECHOS), a1 = Math.min(fim - 1, s0 + Math.floor(L * (t + 1) / TRECHOS));
        ctx.strokeStyle = css(cor, base * ((t + 1) / TRECHOS) ** 1.6);
        ctx.beginPath();
        let aberto = false;
        for (let s = a0; ; s = Math.min(s + passo, a1)) {
          const k = (s % cap) * 3, j = s - ini;
          const x = r.buf[k] - this.Ox[j], y = r.buf[k + 1] - this.Oy[j];
          const X = x * this.Rc[j] - y * this.Rs[j], Y = x * this.Rs[j] + y * this.Rc[j];
          if (cam.projetar(X, Y, r.buf[k + 2] - this.Oz[j], p)) { aberto ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); aberto = true; } else aberto = false;
          if (s >= a1) break;
        }
        // emenda com a posição atual no último trecho
        if (t === TRECHOS - 1 && aberto) {
          const q = this.quadro(sim.x[3 * i], sim.x[3 * i + 1], sim.x[3 * i + 2]);
          if (cam.projetar(q[0], q[1], q[2], p)) ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
    }
  }

  // ---------------------------------------------------------------
  // 04.3 Estilingue: vetor de lançamento e trajetória prevista
  // ---------------------------------------------------------------
  _previa(e) {
    const { ctx, p, q } = this, { cam, lanc } = e;
    if (lanc.pontos && lanc.pontos.length > 1) {
      ctx.setLineDash([3, 5]); ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(${AÇO},0.75)`;
      ctx.beginPath();
      let aberto = false;
      for (const pt of lanc.pontos) {
        if (cam.projetar(pt[0], pt[1], pt[2], p)) { aberto ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); aberto = true; } else aberto = false;
      }
      ctx.stroke(); ctx.setLineDash([]);
      if (lanc.fundiu && aberto) { ctx.strokeStyle = `rgba(${LARANJA},0.8)`; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.stroke(); }
    }
    if (!cam.projetar(...lanc.p0, p)) return;
    const r = raioPx(lanc.m, lanc.tipo);
    ctx.fillStyle = lanc.tipo === 'buraco' ? '#000' : lanc.cor; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    if (lanc.tipo === 'buraco') { ctx.strokeStyle = `rgba(${AÇO},0.8)`; ctx.lineWidth = 1; ctx.stroke(); }
    if (lanc.p1 && cam.projetar(...lanc.p1, q)) {
      seta(ctx, p.x, p.y, q.x, q.y, 'rgba(255,255,255,0.85)', 1.4, 7);
      ctx.font = '600 11px ' + this.fonte;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(lanc.rotulo, q.x + 8, q.y - 6);
    }
  }

  // ---------------------------------------------------------------
  // 04.4 Corpos, vetores, rótulos
  // ---------------------------------------------------------------
  _corpos(e, O, VO, AO, w) {
    const { ctx, p } = this, { sim, cam, op } = e, n = sim.n, fonte = this.fonte;
    const lista = [];
    for (let i = 0; i < n; i++) {
      const f = this.quadro(sim.x[3 * i], sim.x[3 * i + 1], sim.x[3 * i + 2]);
      if (!cam.projetar(f[0], f[1], f[2], p)) continue;
      const real = op.escala === 'real';
      lista.push({ i, x: p.x, y: p.y, d: p.d, f, r: raioPx(sim.m[i], sim.corpos[i].tipo, real, sim.R[i], p.s) });
    }
    lista.sort((a, b) => b.d - a.d);
    this.tela = lista;

    // luz: a estrela mais massiva na tela
    let luz = null, mluz = 0;
    for (const o of lista) { const c = sim.corpos[o.i]; if (c.tipo === 'estrela' && sim.m[o.i] > mluz) { mluz = sim.m[o.i]; luz = o; } }

    // vetores v (aço), a (laranja) e F (verde): direção projetada, módulo comprimido
    if (op.vetV || op.vetA || op.vetF) {
      const vs = [], as = [], fs = [];
      const vrel = i => {
        const px = sim.x[3 * i] - O[0], py = sim.x[3 * i + 1] - O[1];
        return [sim.v[3 * i] - VO[0] + w * py, sim.v[3 * i + 1] - VO[1] - w * px, sim.v[3 * i + 2] - VO[2]];
      };
      const arel = i => [sim.a[3 * i] - AO[0], sim.a[3 * i + 1] - AO[1], sim.a[3 * i + 2] - AO[2]];
      // força resultante (cap. 03 de physics.js): F = m·a, no mesmo referencial que o vetor a
      const F = op.vetF ? sim.forcas() : null;
      const frel = i => [F[3 * i] - sim.m[i] * AO[0], F[3 * i + 1] - sim.m[i] * AO[1], F[3 * i + 2] - sim.m[i] * AO[2]];
      for (const o of lista) {
        o.v = this.gira(...vrel(o.i)); o.a = this.gira(...arel(o.i)); vs.push(Math.hypot(...o.v)); as.push(Math.hypot(...o.a));
        if (F) { o.F = this.gira(...frel(o.i)); fs.push(Math.hypot(...o.F)); }
      }
      const vref = mediana(vs), aref = mediana(as), fref = mediana(fs);
      for (const o of lista) {
        if (sim.corpos[o.i].tipo === 'asteroide') continue;          // nuvem de asteroides: só rastros
        if (op.vetV) this._vetor(o, o.v, vref, 22, 0.5, `rgba(${AÇO},0.8)`);
        if (op.vetA) this._vetor(o, o.a, aref, 18, 1 / 3, `rgba(${LARANJA},0.6)`);
        if (op.vetF) this._vetor(o, o.F, fref, 18, 1 / 3, `rgba(${VERDE},0.6)`);
      }
    }

    const agora = performance.now() / 1000;
    for (const o of lista) {
      const corpo = sim.corpos[o.i], cor = rgb(corpo.cor), r = o.r;
      if (corpo.tipo === 'estrela') {
        // brilho radial
        const g = ctx.createRadialGradient(o.x, o.y, r * 0.6, o.x, o.y, r * 7);
        g.addColorStop(0, css(cor, 0.32)); g.addColorStop(0.35, css(cor, 0.08)); g.addColorStop(1, css(cor, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r * 7, 0, 7); ctx.fill();
        const g2 = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, r);
        g2.addColorStop(0, '#fff'); g2.addColorStop(0.55, css(mistura(cor, [255, 255, 255], 0.5))); g2.addColorStop(1, css(cor));
        ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 7); ctx.fill();
      } else if (corpo.tipo === 'buraco') {
        const g = ctx.createRadialGradient(o.x, o.y, r, o.x, o.y, r * 3.2);
        g.addColorStop(0, `rgba(${AÇO},0.35)`); g.addColorStop(0.25, `rgba(${AÇO},0.08)`); g.addColorStop(1, `rgba(${AÇO},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r * 3.2, 0, 7); ctx.fill();
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(169,198,212,0.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(o.x, o.y, r + 1.2, 0, 7); ctx.stroke();
      } else {
        // halo suave + disco iluminado do lado da estrela
        if (corpo.tipo !== 'asteroide') {
          const h = ctx.createRadialGradient(o.x, o.y, r, o.x, o.y, r * 2.8);
          h.addColorStop(0, css(cor, 0.16)); h.addColorStop(1, css(cor, 0));
          ctx.fillStyle = h; ctx.beginPath(); ctx.arc(o.x, o.y, r * 2.8, 0, 7); ctx.fill();
        }
        let lx = 0, ly = 0;
        if (luz && luz !== o) { const dx = luz.x - o.x, dy = luz.y - o.y, dn = Math.hypot(dx, dy) || 1; lx = dx / dn * r * 0.45; ly = dy / dn * r * 0.45; }
        const g = ctx.createRadialGradient(o.x + lx, o.y + ly, r * 0.1, o.x, o.y, r);
        g.addColorStop(0, css(mistura(cor, [255, 255, 255], 0.35))); g.addColorStop(0.6, css(cor)); g.addColorStop(1, css(mistura(cor, TINTA, 0.55)));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(o.x, o.y, r, 0, 7); ctx.fill();
      }
      if (o.i === e.selecionado) {
        const pulso = e.reduzido ? 0 : Math.sin(agora * 3) * 0.8;
        ctx.strokeStyle = 'rgba(169,198,212,0.9)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(o.x, o.y, r + 5 + pulso, 0, 7); ctx.stroke();
      }
    }

    // rótulos curtos, sem sobreposição (os mais massivos primeiro).
    // Caixas: discos dos corpos (obstáculo) e rótulos já postos (com folga de 14 px).
    const FOLGA = 14, bate = (a, b, f) => a[0] < b[2] + f && a[2] > b[0] - f && a[1] < b[3] + f && a[3] > b[1] - f;
    const discos = lista.map(o => [o.x - o.r - 2, o.y - o.r - 2, o.x + o.r + 2, o.y + o.r + 2, o.i]);
    const ocupado = [];
    this._ocupado = ocupado; this._discos = discos; this._bate = bate;
    if (op.rotulos) {
      ctx.font = '500 11px ' + fonte; ctx.textBaseline = 'middle';
      const ordem = lista.filter(o => sim.corpos[o.i].nome).sort((a, b) => (b.i === e.selecionado) - (a.i === e.selecionado) || sim.m[b.i] - sim.m[a.i]);
      for (const o of ordem) {
        const nome = sim.corpos[o.i].nome, lw = ctx.measureText(nome).width;
        const x = o.x + o.r + 6, y = o.y, cx = [x - 2, y - 8, x + lw + 2, y + 8];
        if (x > cam.w || y < 0 || y > cam.h) continue;
        if (ocupado.some(b => bate(cx, b, FOLGA)) || discos.some(b => b[4] !== o.i && bate(cx, b, 0))) continue;
        ocupado.push(cx);
        ctx.fillStyle = o.i === e.selecionado ? 'rgba(255,255,255,0.95)' : 'rgba(235,240,245,0.62)';
        ctx.fillText(nome, x, y);
      }
      ctx.textBaseline = 'alphabetic';
    }
  }

  /* Tópico: rótulos dos anéis (UA): junto ao anel, omitidos se cobririam um corpo ou um nome */
  _rotulosGrade() {
    const { ctx } = this, bate = this._bate;
    ctx.font = '500 10px ' + this.fonte;
    for (const g of this._rotGrade) {
      const cx = [g.x - 1, g.y - 9, g.x + ctx.measureText(g.txt).width + 1, g.y + 2];
      if (this._discos.some(b => bate(cx, b, 0)) || this._ocupado.some(b => bate(cx, b, 0))) continue;
      ctx.fillStyle = `rgba(235,240,245,${g.al})`;
      ctx.fillText(g.txt, g.x, g.y);
    }
  }

  /* Tópico: um vetor na tela, com ponta fina */
  _vetor(o, vec, ref, base, expo, cor) {
    const m = Math.hypot(...vec);
    if (!ref || m < ref * 1e-3) return;
    const { p, q, cam } = this;
    const L = Math.min(60, Math.max(6, base * (m / ref) ** expo));
    // direção na tela: projeta o ponto um pouco adiante
    const eps = 1e-4 * cam.dist / m;
    if (!cam.projetar(o.f[0], o.f[1], o.f[2], p) || !cam.projetar(o.f[0] + vec[0] * eps, o.f[1] + vec[1] * eps, o.f[2] + vec[2] * eps, q)) return;
    const dx = q.x - p.x, dy = q.y - p.y, dn = Math.hypot(dx, dy);
    if (dn < 1e-9) return;
    const x0 = o.x + dx / dn * (o.r + 1), y0 = o.y + dy / dn * (o.r + 1);
    seta(this.ctx, x0, y0, x0 + dx / dn * L, y0 + dy / dn * L, cor, 1.15, 5);
  }
}


// ================================================================
// CAPÍTULO 05: AUXILIARES
// ================================================================

/* Tópico: seta com ponta de dois traços finos */
function seta(ctx, x0, y0, x1, y1, cor, lw, ponta) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
  ctx.moveTo(x1 - ponta * Math.cos(a - 0.42), y1 - ponta * Math.sin(a - 0.42)); ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - ponta * Math.cos(a + 0.42), y1 - ponta * Math.sin(a + 0.42));
  ctx.stroke();
}

function mediana(v) {
  const a = v.filter(x => x > 0).sort((p, q) => p - q);
  return a.length ? a[a.length >> 1] : 0;
}

/* Tópico: número curto para rótulos da grade (0,05 · 1 · 20) */
export function fmtCurto(r) {
  return r >= 1 ? String(r) : r.toLocaleString('pt-BR', { maximumSignificantDigits: 1 });
}


