'use strict';

/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO                                   */
/* physics.js — Corpo rígido com impulsos nos vértices          */
/* ============================================================ */
/*
 * Unidades: cm, s, massa 1. Cada dado é um corpo rígido convexo:
 * posição p, orientação q (quatérnio), velocidade v e velocidade
 * angular w (no mundo). Inércia isotrópica I = (2/5)·m·r²·fator
 * (ver geometry.js), então I⁻¹ é um escalar.
 *
 * Contato: cada vértice abaixo do chão ou além de uma parede recebe
 * um impulso normal (restituição e) e um de atrito de Coulomb
 * (|Jt| ≤ μ·Jn), com impulsos acumulados, 8 iterações por subpasso de 1/240 s.
 * Entre dados: esferas de raio collR, choque elástico parcial.
 */

import { add, sub, mul, dot, cross, len, norm, qmul, qnorm, qaxis, qfromto, qmat, mv } from './geometry.js';

export const G = 981;                 // cm/s²
export const HZ = 240;                // subpassos por segundo
export const SURFACES = {
  madeira: { e: 0.35, mu: 0.45, label: 'Madeira' },
  feltro:  { e: 0.22, mu: 0.70, label: 'Feltro' },
  vidro:   { e: 0.50, mu: 0.20, label: 'Vidro' },
};

// Dado viciado: deslocamento fixo (fração do raio) do centro de massa no
// referencial do próprio dado. É uma escolha de design para testar o χ²
// e o teste de corridas, não a medida física de um dado viciado real —
// ver README. A inércia continua isotrópica (mesma aproximação do resto
// do arquivo); só a gravidade passa a gerar torque τ = r × F sobre esse
// deslocamento, como esperado de uma massa fora do centro geométrico.
const LOADED_COM = [0, -0.3, 0];

const BOUNCE  = 25;    // cm/s: abaixo disso o choque não quica (evita tremor)
const SLEEP_D = 0.08;  // cm: deslocamento máximo na janela
const SLEEP_Q = 5e-4;  // 1 − |q·q₀| ≈ θ²/8 → θ ≈ 0,06 rad
const SLEEP_T = 0.3;   // s parado para dormir
const MAX_AGE = 9;     // s: rede de segurança
const SKIN    = 0.04;  // cm: vértice a menos disso do plano entra no contato


/* ============================================================ */
/* CAPÍTULO 01: CORPO                                            */
/* ============================================================ */

export class Body {
  constructor(die) {
    this.die = die;
    this.invI = 1 / (0.4 * die.size * die.size * die.inertia);
    this.p = [0, die.size, 0]; this.q = [1, 0, 0, 0];
    this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.asleep = true; this.held = false;
    this.still = 0; this.age = 0; this.kicks = 0; this.touch = false;
    this.refresh();
  }

  refresh() {
    this.M = qmat(this.q);
    this.wv = this.die.verts.map(v => mv(this.M, v));
  }

  // Leitura: a direção marcada (normal da face; vértice no d4) mais alta
  reading() {
    let best = null, by = -2;
    for (const u of this.die.ups) {
      const y = this.M[3] * u.dir[0] + this.M[4] * u.dir[1] + this.M[5] * u.dir[2];
      if (y > by) { by = y; best = u; }
    }
    return { value: best.value, tilt: by, dir: mv(this.M, best.dir) };
  }

  wake() { this.asleep = false; this.still = 0; }

  // J aplicado no ponto r (relativo ao centro)
  impulse(J, r) {
    this.v = add(this.v, J);
    this.w = add(this.w, mul(cross(r, J), this.invI));
  }
}

// Quatérnio uniforme (Shoemake), a partir de três sorteios em [0, 1)
export function randomQuat(rng) {
  const u1 = rng(), u2 = rng() * 2 * Math.PI, u3 = rng() * 2 * Math.PI;
  const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
  return [a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3)];
}

const randomDir = rng => {
  const z = rng() * 2 - 1, t = rng() * 2 * Math.PI, r = Math.sqrt(1 - z * z);
  return [r * Math.cos(t), z, r * Math.sin(t)];
};


/* ============================================================ */
/* CAPÍTULO 02: MUNDO (bandeja)                                  */
/* ============================================================ */

export class World {
  constructor(rng) {
    this.rng = rng;
    this.bodies = [];
    this.surface = SURFACES.madeira;
    this.loaded = false;        // dado viciado (ver LOADED_COM)
    this.acc = 0;
    this.setTray(30, 22);
  }

  setTray(W, D) {
    this.W = W; this.D = D;
    // Restrição n·P ≥ d; paredes infinitas (vidro invisível acima da borda)
    this.planes = [
      { n: [0, 1, 0],  d: 0,      floor: true },
      { n: [1, 0, 0],  d: -W / 2 },
      { n: [-1, 0, 0], d: -W / 2 },
      { n: [0, 0, 1],  d: -D / 2 },
      { n: [0, 0, -1], d: -D / 2 },
    ];
    for (const b of this.bodies) {
      const m = b.die.size;
      b.p[0] = Math.max(-W / 2 + m, Math.min(W / 2 - m, b.p[0]));
      b.p[2] = Math.max(-D / 2 + m, Math.min(D / 2 - m, b.p[2]));
    }
  }

  get settled() { return this.bodies.every(b => b.asleep && !b.held); }

  step(dt) {
    const h = 1 / HZ;
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= h) { this.substep(h); this.acc -= h; }
  }

  substep(h) {
    const live = this.bodies.filter(b => !b.asleep && !b.held);
    for (const b of live) {
      b.v[1] -= G * h;
      if (this.loaded) {
        const r = mul(mv(b.M, LOADED_COM), b.die.size);
        b.w = add(b.w, mul(cross(r, [0, -G, 0]), b.invI * h));
      }
    }
    this.collidePairs();
    for (const b of live) this.contacts(b);
    for (const b of live) this.integrate(b, h);
  }


  /* ======================================================== */
  /* CAPÍTULO 03: CONTATO VÉRTICE × PLANO                      */
  /* ======================================================== */

  contacts(b) {
    b.refresh();
    const { e, mu } = this.surface;
    b.touch = false;
    // Impulsos sequenciais com ACUMULADORES (como no Box2D): cada contato
    // guarda o impulso normal total (≥ 0) e o de atrito (|Jt| ≤ μ·Jn total).
    // Assim as iterações podem corrigir excessos, o atrito enxerga a força
    // normal inteira e o dado parado não "anda". A ordem alterna a cada volta.
    const cs = [];
    for (const pl of this.planes) {
      const base = dot(pl.n, b.p);
      for (const r of b.wv) {
        const gap = base + dot(pl.n, r) - pl.d;
        if (pl.floor && gap < SKIN) b.touch = true;    // "encostado" conta como contato
        if (gap >= 0) continue;
        const rn = cross(r, pl.n);
        const vn = dot(add(b.v, cross(b.w, r)), pl.n);
        cs.push({ n: pl.n, r, kn: 1 + dot(rn, rn) * b.invI, target: vn < -BOUNCE ? -e * vn : 0, jn: 0, jt: [0, 0, 0] });
      }
    }
    for (let it = 0; it < 8; it++) {
      for (let q = 0; q < cs.length; q++) {
        const c = cs[it % 2 ? cs.length - 1 - q : q];
        let vp = add(b.v, cross(b.w, c.r));
        const old = c.jn;
        c.jn = Math.max(0, old + (c.target - dot(vp, c.n)) / c.kn);
        b.impulse(mul(c.n, c.jn - old), c.r);

        // Atrito de Coulomb: anula o deslizamento até o limite μ·Jn
        vp = add(b.v, cross(b.w, c.r));
        const vt = sub(vp, mul(c.n, dot(vp, c.n))), st = len(vt);
        if (st < 1e-9) continue;
        const t = mul(vt, 1 / st), rt = cross(c.r, t);
        let jt = add(c.jt, mul(t, -st / (1 + dot(rt, rt) * b.invI)));
        const lim = mu * c.jn, l = len(jt);
        if (l > lim) jt = mul(jt, lim / l);
        b.impulse(sub(jt, c.jt), c.r);
        c.jt = jt;
      }
    }
    // Correção de posição: tira a penetração restante (com folga de 0,005 cm)
    for (const pl of this.planes) {
      const base = dot(pl.n, b.p);
      let pen = 0;
      for (const r of b.wv) pen = Math.max(pen, pl.d - base - dot(pl.n, r));
      if (pen > 0.005) b.p = add(b.p, mul(pl.n, (pen - 0.005) * 0.8));
    }
  }


  /* ======================================================== */
  /* CAPÍTULO 04: DADO × DADO (esferas)                        */
  /* ======================================================== */

  collidePairs() {
    const B = this.bodies, e = this.surface.e;
    for (let i = 0; i < B.length; i++) {
      for (let j = i + 1; j < B.length; j++) {
        const a = B[i], b = B[j];
        if ((a.asleep && b.asleep) || a.held || b.held) continue;
        const d = sub(b.p, a.p), dist = len(d), R = a.die.collR + b.die.collR;
        if (dist >= R || dist < 1e-6) continue;
        const n = mul(d, 1 / dist);
        a.wake(); b.wake();
        const vn = dot(sub(b.v, a.v), n);
        if (vn < 0) {
          const J = mul(n, -(1 + e) * vn / 2);
          a.v = sub(a.v, J); b.v = add(b.v, J);
          // Um pouco de giro no choque: dados reais raspam um no outro
          const t = cross(n, [0, 1, 0]);
          a.w = add(a.w, mul(t, vn * 0.05)); b.w = sub(b.w, mul(t, vn * 0.05));
        }
        // Separa; se um está em cima do outro, empurra para o lado
        const corr = mul(n, (R - dist) / 2);
        a.p = sub(a.p, corr); b.p = add(b.p, corr);
        if (Math.abs(n[1]) > 0.6) {
          const side = norm([n[0] || 0.3, 0, n[2] || 0.3]);
          a.v = sub(a.v, mul(side, 8)); b.v = add(b.v, mul(side, 8));
        }
      }
    }
  }


  /* ======================================================== */
  /* CAPÍTULO 05: INTEGRAÇÃO E REPOUSO                         */
  /* ======================================================== */

  integrate(b, h) {
    b.p = add(b.p, mul(b.v, h));
    const wl = len(b.w);
    if (wl > 1e-9) b.q = qnorm(qmul(qaxis(b.w, wl * h), b.q));

    // Amortecimento angular leve no ar; no chão, mais forte, e também
    // freia o deslizamento (velocidade horizontal), não só o rolamento
    b.w = mul(b.w, Math.exp(-(b.touch ? 0.8 : 0.1) * h));
    if (b.touch) { const k = Math.exp(-0.5 * h); b.v[0] *= k; b.v[2] *= k; }

    // Repouso pelo deslocamento líquido numa janela (o tremor residual
    // oscila, então a velocidade instantânea não serve de critério)
    b.age += h;
    const a = b.anchor;
    const moved = !a || len(sub(b.p, a.p)) > SLEEP_D ||
      1 - Math.abs(b.q[0] * a.q[0] + b.q[1] * a.q[1] + b.q[2] * a.q[2] + b.q[3] * a.q[3]) > SLEEP_Q;
    if (!b.touch || moved) { b.anchor = { p: b.p, q: b.q }; b.still = 0; }
    else b.still += h;
    if (b.still < SLEEP_T && b.age < MAX_AGE) return;

    // Dado "encostado" (inclinado na parede ou noutro dado): um peteleco
    if (b.reading().tilt < 0.94 && b.kicks < 3 && b.age < MAX_AGE) {
      b.kicks++; b.still = 0;
      b.v = [(this.rng() - 0.5) * 40, 70, (this.rng() - 0.5) * 40];
      b.w = mul(randomDir(this.rng), 6);
      return;
    }
    b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0];
    // Assenta: a face de cima fica exatamente horizontal e o dado toca o chão
    const rd = b.reading();
    if (rd.tilt > 0.985) {
      b.q = qnorm(qmul(qfromto(norm(rd.dir), [0, 1, 0]), b.q));
      b.refresh();
      b.p[1] = -Math.min(...b.wv.map(r => r[1]));
    }
  }


  /* ======================================================== */
  /* CAPÍTULO 06: ARREMESSO, MÃO E REPOUSO INSTANTÂNEO         */
  /* ======================================================== */

  reset(b) { b.held = false; b.wake(); b.age = 0; b.kicks = 0; }

  // Arremesso pela direita, em grade sem sobreposição, força ∈ [0,5; 1,6]
  throwAll(force = 1) {
    const rng = this.rng, n = this.bodies.length;
    this.bodies.forEach((b, k) => {
      this.reset(b);
      const col = k % 2, row = Math.floor(k / 2) % 3, layer = Math.floor(k / 6);
      b.p = [this.W / 2 - 2.4 - col * 3.1, 4.5 + layer * 3.1 + rng(), (row - 1) * 3.1 * (n > 1 ? 1 : 0) + (rng() - 0.5) * 3];
      b.v = [-(150 + 130 * rng()) * force, 30 + 50 * rng(), (rng() - 0.5) * 140 * force];
      b.w = mul(randomDir(rng), (12 + 18 * rng()) * force);
      b.q = randomQuat(rng);
    });
  }

  // Solta da mão com a velocidade do gesto (cm/s)
  release(vel) {
    const rng = this.rng, spin = 8 + len(vel) * 0.06;
    for (const b of this.bodies) {
      this.reset(b);
      b.v = add(vel, [(rng() - 0.5) * 30, 0, (rng() - 0.5) * 30]);
      b.w = mul(randomDir(rng), spin * (0.7 + 0.6 * rng()));
    }
  }

  // Cai de cima num ponto livre da bandeja (dado recém-adicionado)
  drop(b) {
    const rng = this.rng;
    this.reset(b);
    b.p = [(rng() - 0.5) * (this.W - 6), 7 + rng() * 2, (rng() - 0.5) * (this.D - 6)];
    b.v = [(rng() - 0.5) * 60, 0, (rng() - 0.5) * 60];
    b.w = mul(randomDir(rng), 10);
    b.q = randomQuat(rng);
  }

  // Repouso imediato com a face pedida para cima (movimento reduzido)
  placeAtRest(b, value, x, z) {
    const u = b.die.ups.find(u => u.value === value) || b.die.ups[0];
    b.q = qnorm(qmul(qaxis([0, 1, 0], this.rng() * 2 * Math.PI), qfromto(u.dir, [0, 1, 0])));
    b.refresh();
    b.p = [x, -Math.min(...b.wv.map(r => r[1])), z];
    b.v = [0, 0, 0]; b.w = [0, 0, 0];
    b.held = false; b.asleep = true; b.still = 0; b.age = 0;
  }
}

