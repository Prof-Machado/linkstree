'use strict';

/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO                                   */
/* geometry.js — Poliedros dos dados: d4, d6, d8, d10, d12, d20 */
/* e o par de d10 do d100 (dezenas e unidades)                  */
/* ============================================================ */
/*
 * Unidade: centímetro. Eixo y para cima. Cada dado é um poliedro
 * convexo centrado na origem, com raio circunscrito = size.
 *
 * Convenções de numeração (as dos dados reais):
 *   d6, d8, d12, d20 → faces opostas somam n + 1.
 *   d10              → faces 0–9, opostas somam 9; o 0 vale 10.
 *   d100             → d10 das dezenas (00–90) + d10 das unidades
 *                      (0–9); 00 + 0 vale 100.
 *   d4               → convenção de VÉRTICE: cada face traz três
 *                      números, um em cada canto; o resultado é o
 *                      número do vértice que aponta para cima (o
 *                      mesmo número aparece nos três cantos que
 *                      tocam esse vértice, então todo lado lê igual).
 */


/* ============================================================ */
/* CAPÍTULO 01: VETORES E QUATÉRNIOS                             */
/* ============================================================ */

export const add   = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub   = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul   = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot   = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len   = a => Math.hypot(a[0], a[1], a[2]);
export const norm  = a => mul(a, 1 / (len(a) || 1));

// Quatérnio [w, x, y, z]: orientação sem trava de gimbal
export const qmul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
export const qnorm = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const qaxis = (axis, ang) => {
  const n = norm(axis), s = Math.sin(ang / 2);
  return [Math.cos(ang / 2), n[0] * s, n[1] * s, n[2] * s];
};

// Menor rotação que leva o unitário a no unitário b
export function qfromto(a, b) {
  const d = dot(a, b);
  if (d < -0.999999) return qaxis(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), Math.PI);
  const c = cross(a, b);
  return qnorm([1 + d, c[0], c[1], c[2]]);
}

// Matriz de rotação 3 × 3 (linha a linha): local → mundo
export function qmat(q) {
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z),     2 * (x * z + w * y),
    2 * (x * y + w * z),     1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y),     2 * (y * z + w * x),     1 - 2 * (x * x + y * y),
  ];
}
export const mv = (m, v) => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];


/* ============================================================ */
/* CAPÍTULO 02: FACES                                            */
/* ============================================================ */

// Face a partir de índices em ordem cíclica; garante normal para fora
function face(verts, idx) {
  const P = idx.map(i => verts[i]);
  const c = mul(P.reduce(add), 1 / P.length);
  let n = [0, 0, 0];                                    // fórmula de Newell
  for (let i = 0; i < P.length; i++) n = add(n, cross(P[i], P[(i + 1) % P.length]));
  n = norm(n);
  if (dot(n, c) < 0) { n = mul(n, -1); idx = idx.slice().reverse(); }
  return { idx, n, c };
}

// Sólido dual: cada normal escolhe os vértices mais distantes nela
function byNormals(verts, normals) {
  return normals.map(n0 => {
    const n = norm(n0);
    const top = Math.max(...verts.map(v => dot(v, n)));
    const idx = verts.map((_, i) => i).filter(i => dot(verts[i], n) > top - 1e-6);
    const c = mul(idx.map(i => verts[i]).reduce(add), 1 / idx.length);
    const a = norm(sub(verts[idx[0]], c)), b = cross(n, a);
    const ang = i => { const d = sub(verts[i], c); return Math.atan2(dot(d, b), dot(d, a)); };
    return face(verts, idx.sort((i, j) => ang(i) - ang(j)));
  });
}

// Numera casando cada face com a oposta: valor + oposta = soma
function pairUp(faces, first, sum) {
  let k = first;
  for (const f of faces) {
    if (f.value != null) continue;
    const o = faces.reduce((m, g) => (dot(g.n, f.n) < dot(m.n, f.n) ? g : m));
    f.value = k++;
    o.value = sum - f.value;
  }
}

// Distância do centro à aresta mais próxima (raio inscrito da face)
function inradius(verts, f) {
  let r = Infinity;
  for (let i = 0; i < f.idx.length; i++) {
    const a = verts[f.idx[i]], b = verts[f.idx[(i + 1) % f.idx.length]];
    const ab = sub(b, a);
    r = Math.min(r, len(cross(ab, sub(f.c, a))) / len(ab));
  }
  return r;
}

const PHI = (1 + Math.sqrt(5)) / 2;
const signs = v => {
  const out = [];
  for (const sx of v[0] ? [1, -1] : [1])
    for (const sy of v[1] ? [1, -1] : [1])
      for (const sz of v[2] ? [1, -1] : [1]) out.push([v[0] * sx, v[1] * sy, v[2] * sz]);
  return out;
};
const cyc  = v => [v, [v[1], v[2], v[0]], [v[2], v[0], v[1]]];
const AXES = cyc([1, 0, 0]).flatMap(signs);                                  // 6
const CUBE = signs([1, 1, 1]);                                              // 8
const ICO  = cyc([0, 1, PHI]).flatMap(signs);                               // 12
const DODE = [...CUBE, ...cyc([0, PHI, 1 / PHI]).flatMap(signs)];           // 20


/* ============================================================ */
/* CAPÍTULO 03: TRAPEZOEDRO PENTAGONAL (d10)                     */
/* ============================================================ */
/*
 * Ápices em ±H no eixo y; anel de 10 vértices de raio 1, alternando
 * alturas +z0 e −z0. A pipa (ápice, alto, baixo, alto) só é plana se
 *   H = z0 (1 + cos 36°) / (1 − cos 36°)
 * Com H = 1, z0 ≈ 0,1056: a silhueta clássica do d10.
 */
function trapezohedron() {
  const c36 = Math.cos(Math.PI / 5), H = 1, z0 = H * (1 - c36) / (1 + c36);
  const ring = k => { const a = k * Math.PI / 5; return [Math.cos(a), k % 2 ? -z0 : z0, Math.sin(a)]; };
  const verts = [[0, H, 0], [0, -H, 0], ...Array.from({ length: 10 }, (_, k) => ring(k))];
  const R = k => 2 + ((k % 10) + 10) % 10;
  const faces = [];
  for (let j = 0; j < 5; j++) faces.push([0, R(2 * j), R(2 * j + 1), R(2 * j + 2)]);   // pipas de cima
  for (let j = 0; j < 5; j++) faces.push([1, R(2 * j - 1), R(2 * j), R(2 * j + 1)]);   // pipas de baixo
  return { verts, faceIdx: faces };
}


/* ============================================================ */
/* CAPÍTULO 04: CATÁLOGO DOS DADOS                               */
/* ============================================================ */
/*
 * Momento de inércia: todo sólido platônico homogêneo tem tensor
 * ISOTRÓPICO (I·identidade). Escrevemos I = (2/5) m r² × fator, com
 * r = raio circunscrito; o fator vem da fórmula exata do sólido:
 *   tetraedro   I = m a²/20             → fator 0,333
 *   cubo        I = m a²/6              → fator 0,556
 *   octaedro    I = m a²/10             → fator 0,500
 *   dodecaedro  I = m a²(95+39√5)/300   → fator 0,773
 *   icosaedro   I = m a² φ²/10          → fator 0,724
 *   d10         ≈ 0,63 (média do traço; anisotropia de 16% ignorada)
 */
const SPEC = {
  d4:  { size: 1.55, inertia: 0.333 },
  d6:  { size: 1.25, inertia: 0.556 },
  d8:  { size: 1.35, inertia: 0.500 },
  d10: { size: 1.30, inertia: 0.630 },
  d12: { size: 1.35, inertia: 0.773 },
  d20: { size: 1.40, inertia: 0.724 },
};

// Texto: posição, eixos no plano da face e altura do algarismo
const mark = (c, up, n, s, text) => ({ c, up, right: cross(up, n), s, text });
const inPlane = (v, n) => norm(sub(v, mul(n, dot(v, n))));

function build(kind) {
  const base = kind.startsWith('d10') ? 'd10' : kind;
  const { size, inertia } = SPEC[base];
  let verts, faces;

  if (kind === 'd4') {
    verts = CUBE.filter(v => v[0] * v[1] * v[2] > 0);         // 4 vértices alternados
    faces = verts.map(v => byNormals(verts, [mul(v, -1)])[0]); // face i é oposta ao vértice i
  } else if (kind === 'd6') {
    verts = CUBE;  faces = byNormals(verts, AXES);
  } else if (kind === 'd8') {
    verts = AXES;  faces = byNormals(verts, CUBE);
  } else if (kind === 'd12') {
    verts = DODE;  faces = byNormals(verts, ICO);
  } else if (kind === 'd20') {
    verts = ICO;   faces = byNormals(verts, DODE);
  } else {
    const t = trapezohedron();
    verts = t.verts; faces = t.faceIdx.map(idx => face(verts, idx));
  }

  // Raio circunscrito = size; refaz as faces já na escala certa
  const k = size / Math.max(...verts.map(len));
  verts = verts.map(v => mul(v, k));
  faces = faces.map(f => face(verts, f.idx));

  const sides = { d4: 4, d6: 6, d8: 8, d12: 12, d20: 20 }[kind] || 10;
  let ups;

  if (kind === 'd4') {
    // Vértice i vale i + 1; cada face mostra os três vértices que toca
    const vval = verts.map((_, i) => i + 1);
    faces.forEach(f => {
      const s = inradius(verts, f) * 0.78;
      f.marks = f.idx.map(i => {
        const up = inPlane(sub(verts[i], f.c), f.n);
        return mark(add(f.c, mul(sub(verts[i], f.c), 0.5)), up, f.n, s, String(vval[i]));
      });
    });
    ups = verts.map((v, i) => ({ dir: norm(v), value: vval[i] }));
  } else {
    if (base === 'd10') pairUp(faces, 0, 9); else pairUp(faces, 1, sides + 1);
    faces.forEach(f => {
      let up;
      if (base === 'd10') up = inPlane(sub(verts[f.idx[0]], f.c), f.n);   // aponta para o ápice
      else if (f.idx.length === 4) up = norm(sub(mul(add(verts[f.idx[0]], verts[f.idx[1]]), 0.5), f.c));
      else up = norm(sub(verts[f.idx[0]], f.c));
      const d = f.value;
      let text = String(d), scale = { 3: 1.15, 4: 0.95, 5: 0.92 }[f.idx.length] || 1;
      if (base === 'd10') {
        scale = 1.25;
        if (kind === 'd10t') { text = d + '0'; scale = 0.95; f.value = d * 10; }  // 00–90
        else if (kind === 'd10') f.value = d || 10;                              // 0 vale 10
      }
      if (text.length === 2 && kind !== 'd10t') scale *= 0.85;
      // d10: o algarismo fica um pouco abaixo do centro, na parte larga da pipa
      const c = base === 'd10' ? sub(f.c, mul(up, size * 0.12)) : f.c;
      f.marks = [mark(c, up, f.n, inradius(verts, f) * scale, text)];
    });
    ups = faces.map(f => ({ dir: f.n, value: f.value }));
  }

  return {
    kind, sides, size, verts, faces, ups,
    inertia,                       // fator do momento de inércia (ver acima)
    collR: size * 0.72,            // raio de colisão entre dados (esfera)
  };
}

export const DICE = Object.fromEntries(['d4', 'd6', 'd8', 'd10', 'd10t', 'd10u', 'd12', 'd20'].map(k => [k, build(k)]));

