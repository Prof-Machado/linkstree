/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* shapes.js — Pyraminx e Skewb: estado dos adesivos e giros      */
/* Depende de: quaternion.js, cube.js (reaproveita FC, gcd, lcm)  */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 08: UTILITÁRIOS GENÉRICOS DE CICLOS (reaproveitados)
// ================================================================
// Mesma técnica de cube.js: cada cor aparece sempre o mesmo número
// de vezes (perColor) em qualquer estado alcançável, então dá para
// montar uma permutação só contando ocorrências — sem depender da
// geometria exata da peça.
function _buildCountPerm(s, sz, perColor) {
  const counts = {};
  const perm = new Int32Array(sz);
  for (let i = 0; i < sz; i++) {
    const c = s[i];
    counts[c] = counts[c] || 0;
    perm[i] = c * perColor + counts[c]++;
  }
  return perm;
}
function cycleNotationGeneric(s, sz, perColor) {
  const perm = _buildCountPerm(s, sz, perColor);
  const vis = new Uint8Array(sz), cycs = [];
  for (let st = 0; st < sz; st++) {
    if (vis[st] || perm[st] === st) { vis[st] = 1; continue; }
    const c = [st]; vis[st] = 1; let cur = perm[st];
    while (cur !== st && c.length <= sz) { c.push(cur); vis[cur] = 1; cur = perm[cur]; }
    if (c.length > 1) cycs.push(c);
  }
  if (cycs.length === 0) return 'e (identidade)';
  const shown = cycs.slice(0, 5).map(c => '(' + c.length + ')').join('');
  const rest = cycs.length > 5 ? ` …+${cycs.length - 5}` : '';
  return shown + rest + ` [${cycs.length} ciclos]`;
}
function cycleOrderGeneric(s, sz, perColor) {
  const perm = _buildCountPerm(s, sz, perColor);
  const vis = new Uint8Array(sz), lens = [];
  for (let st = 0; st < sz; st++) {
    if (vis[st]) continue; vis[st] = 1; let len = 1, cur = perm[st];
    while (cur !== st && len <= sz) { vis[cur] = 1; cur = perm[cur]; len++; }
    if (len > 1) lens.push(len);
  }
  return lens.length === 0 ? 1 : lens.reduce(lcm, 1);
}

// ================================================================
// CAPÍTULO 09: PYRAMINX — 4 PONTAS + 6 ARESTAS + 4 CENTROS (REAL)
// ================================================================
// Pyraminx real (conferido em onlinecube.com/pyraminx): 4 pontas e 4
// centros giram soltos (nunca trocam de lugar); só as 6 arestas viajam
// pelo quebra-cabeça. Por face: 3 adesivos de canto (ponta) + 3 de
// aresta (um por lado) + 3 de centro (sempre a cor da própria face,
// nunca mudam — por isso nem entram no estado). 4×9=36 adesivos reais;
// os 3 de centro de cada face são fixos, então o estado guarda só
// 4×6=24 (12 cantos + 12 arestas).
// Giro "grande" (U/L/R/B) = as 2 camadas perto do vértice: gira a ponta
// E as 2 arestas vizinhas dela. Giro de ponta (u/l/r/b, minúsculo) =
// só a pontinha, como no Pyraminx real. A permutação dos dois é
// derivada da rotação 3D de 120° em torno do vértice (ver PYR_VERT_MAP),
// não de uma regra inventada à mão — garante que cantos e arestas giram
// de forma geometricamente consistente.

// Tetraedro regular = 4 vértices alternados do cubo
const PYR_RAW_V = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
const PYR_VNORM = 1 / Math.sqrt(3);
const PYR_VERTS = PYR_RAW_V.map(v => v.map(c => c * PYR_VNORM));
// face i = oposta ao vértice i, formada pelos outros 3 (em ordem crescente)
const PYR_FACE_VERTS = [0, 1, 2, 3].map(i => [0, 1, 2, 3].filter(v => v !== i));
const PYR_VLABEL = ['U', 'L', 'R', 'B']; // rótulo arbitrário dos 4 vértices
const PYR_FC = [FC[0], FC[1], FC[2], FC[3]]; // 4 cores, reaproveita a paleta do cubo

// Rotação 3D de ±120° em torno do vértice `a`: para onde cada outro
// vértice vai. Calculado por geometria (Rodrigues), não por tentativa.
function pyrRotAxisAngle(axis, angle) {
  const [x, y, z] = axis, c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [[t*x*x+c, t*x*y-s*z, t*x*z+s*y], [t*x*y+s*z, t*y*y+c, t*y*z-s*x], [t*x*z-s*y, t*y*z+s*x, t*z*z+c]];
}
function pyrApplyM(m, v) { return [m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2], m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2], m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]]; }
function pyrClosestVertex(v) {
  let best = -1, bd = -Infinity;
  for (let i = 0; i < 4; i++) { const d = v[0]*PYR_VERTS[i][0]+v[1]*PYR_VERTS[i][1]+v[2]*PYR_VERTS[i][2]; if (d > bd) { bd = d; best = i; } }
  return best;
}
const PYR_VERT_MAP = {};
for (let a = 0; a < 4; a++) {
  PYR_VERT_MAP[a] = {};
  for (const sign of [1, -1]) {
    const M = pyrRotAxisAngle(PYR_VERTS[a], sign * 2 * Math.PI / 3);
    const map = {};
    for (let x = 0; x < 4; x++) map[x] = x === a ? a : pyrClosestVertex(pyrApplyM(M, PYR_VERTS[x]));
    PYR_VERT_MAP[a][sign] = map;
  }
}

// Permutação completa (24 slots: 0-11 cantos f*3+k, 12-23 arestas 12+f*3+i,
// onde a aresta de índice i numa face é a oposta ao canto i) do giro
// "grande" no vértice `a`. O giro de ponta usa só a metade dos cantos.
function pyrBuildBigPerm(a, sign) {
  const vm = PYR_VERT_MAP[a][sign];
  const perm = new Array(24).fill(0).map((_, i) => i);
  const touching = [0, 1, 2, 3].filter(f => f !== a);
  for (const f of touching) {
    const g = vm[f];
    const j = PYR_FACE_VERTS[f].indexOf(a), jg = PYR_FACE_VERTS[g].indexOf(a);
    perm[f * 3 + j] = g * 3 + jg; // canto
    for (const i of [0, 1, 2].filter(x => x !== j)) {
      const otherCornerIdx = 3 - i - j, otherVertex = PYR_FACE_VERTS[f][otherCornerIdx];
      const newOtherVertex = vm[otherVertex], newOtherIdx = PYR_FACE_VERTS[g].indexOf(newOtherVertex);
      const destSlot = 3 - jg - newOtherIdx;
      perm[12 + f * 3 + i] = 12 + g * 3 + destSlot; // aresta
    }
  }
  return perm;
}
const _pyrBigCache = {};
function pyrBigPerm(a, sign) {
  const k = a + ':' + sign;
  return _pyrBigCache[k] || (_pyrBigCache[k] = pyrBuildBigPerm(a, sign));
}

class Pyraminx {
  constructor() { this.kind = 'pyraminx'; this.reset(); }
  reset() {
    this.s = new Uint8Array(24);
    for (let f = 0; f < 4; f++) for (let k = 0; k < 3; k++) { this.s[f * 3 + k] = f; this.s[12 + f * 3 + k] = f; }
    this.hist = []; this.mc = 0;
  }
  clone() { const c = new Pyraminx(); c.s = new Uint8Array(this.s); c.hist = [...this.hist]; c.mc = this.mc; return c; }
  solved() { for (let i = 0; i < 24; i++) if (this.s[i] !== Math.floor((i % 12) / 3)) return false; return true; }
  applyMove(mv) {
    const m = mv.trim();
    const label = m.replace("'", '');
    const a = PYR_VLABEL.indexOf(label.toUpperCase());
    if (a < 0) return;
    const big = label === label.toUpperCase(); // maiúscula = giro grande (ponta+arestas); minúscula = só a ponta
    const sign = m.includes("'") ? -1 : 1;
    const perm = pyrBigPerm(a, sign);
    const o = this.s, nx = new Uint8Array(o);
    for (let i = 0; i < 24; i++) nx[i] = o[i];
    for (let i = 0; i < (big ? 24 : 12); i++) nx[perm[i]] = o[i];
    this.s = nx;
    this.hist.push(mv); this.mc++;
  }
  invMove(m) { return m.includes("'") ? m.replace("'", '') : m + "'"; }
  scramble(k) {
    const moves = PYR_VLABEL.flatMap(v => [v, v + "'"]);
    const seq = []; let last = '';
    for (let i = 0; i < k; i++) {
      let m; do { m = moves[Math.floor(Math.random() * moves.length)]; } while (m[0] === last);
      last = m[0]; seq.push(m); this.applyMove(m);
    }
    // cada ponta recebe 0, 1 ou 2 giros soltos, igual ao embaralhamento WCA real
    for (const v of PYR_VLABEL) {
      const n = Math.floor(Math.random() * 3);
      for (let t = 0; t < n; t++) { const m = v.toLowerCase(); seq.push(m); this.applyMove(m); }
    }
    return seq;
  }
  mismatch() { let m = 0; for (let i = 0; i < 24; i++) if (this.s[i] !== Math.floor((i % 12) / 3)) m++; return m; }
  cycleNotation() { return cycleNotationGeneric(this.s, 24, 6); }
  cycleOrder() { return cycleOrderGeneric(this.s, 24, 6); }
}
Pyraminx.VERTS = PYR_VERTS;
Pyraminx.FACE_VERTS = PYR_FACE_VERTS;
Pyraminx.FC = PYR_FC;
Pyraminx.VLABEL = PYR_VLABEL;

// ================================================================
// CAPÍTULO 09B: PYRAMINX DUO — BIPIRÂMIDE TRIANGULAR, 2 PONTAS
// ================================================================
// Pyraminx Duo real: um Pyraminx "cortado ao meio", só com as 2 pontas
// (topo e base) livres para girar; a faixa do equador nunca se move.
// 6 faces (3 em cima do topo + 3 embaixo da base) × 2 adesivos (canto
// que gira + resto da face que fica fixo) = 12 adesivos.
const PYD_APEX = [[0, 1, 0], [0, -1, 0]]; // vértice 0=topo, 1=base
const PYD_VLABEL = ['T', 'D']; // Topo / Down(base)
const PYD_FC = [FC[0], FC[1], FC[2], FC[3], FC[4], FC[5]]; // 6 cores, uma por face
// face f (0..2 = topo, 3..5 = base) pertence ao vértice Math.floor(f/3)

function pydMovePerm(a, sign) {
  const faces = [a * 3, a * 3 + 1, a * 3 + 2];
  const slots = faces.map(f => f * 2); // slot 0 de cada face = o canto que gira
  const perm = new Array(12).fill(0).map((_, i) => i);
  for (let i = 0; i < 3; i++) {
    const from = slots[i];
    const to = sign > 0 ? slots[(i + 1) % 3] : slots[(i + 2) % 3];
    perm[from] = to;
  }
  return perm;
}
const _pydCache = {};
function pydPerm(a, sign) {
  const k = a + ':' + sign;
  return _pydCache[k] || (_pydCache[k] = pydMovePerm(a, sign));
}

class PyraminxDuo {
  constructor() { this.kind = 'pyraminxduo'; this.reset(); }
  reset() {
    this.s = new Uint8Array(12);
    for (let f = 0; f < 6; f++) for (let k = 0; k < 2; k++) this.s[f * 2 + k] = f;
    this.hist = []; this.mc = 0;
  }
  clone() { const c = new PyraminxDuo(); c.s = new Uint8Array(this.s); c.hist = [...this.hist]; c.mc = this.mc; return c; }
  solved() { for (let i = 0; i < 12; i++) if (this.s[i] !== (i >> 1)) return false; return true; }
  applyMove(mv) {
    const m = mv.trim();
    const label = m.replace("'", '');
    const a = PYD_VLABEL.indexOf(label);
    if (a < 0) return;
    const sign = m.includes("'") ? -1 : 1;
    const perm = pydPerm(a, sign);
    const o = this.s, nx = new Uint8Array(o);
    for (let i = 0; i < 12; i++) nx[perm[i]] = o[i];
    this.s = nx;
    this.hist.push(mv); this.mc++;
  }
  invMove(m) { return m.includes("'") ? m.replace("'", '') : m + "'"; }
  scramble(k) {
    const moves = PYD_VLABEL.flatMap(v => [v, v + "'"]);
    const seq = []; let last = '';
    for (let i = 0; i < k; i++) {
      let m; do { m = moves[Math.floor(Math.random() * moves.length)]; } while (m[0] === last);
      last = m[0]; seq.push(m); this.applyMove(m);
    }
    return seq;
  }
  mismatch() { let m = 0; for (let i = 0; i < 12; i++) if (this.s[i] !== (i >> 1)) m++; return m; }
  cycleNotation() { return cycleNotationGeneric(this.s, 12, 2); }
  cycleOrder() { return cycleOrderGeneric(this.s, 12, 2); }
}
PyraminxDuo.APEX = PYD_APEX;
PyraminxDuo.FC = PYD_FC;
PyraminxDuo.VLABEL = PYD_VLABEL;

// ================================================================
// CAPÍTULO 10: SKEWB — CORTES DIAGONAIS, SEM CAMADA DO MEIO
// ================================================================
// 8 vértices do cubo = 8 cantos de rotação (4 eixos, 2 sentidos
// cada). Um giro roda 120° em torno do eixo vértice↔origem, levando
// junto o próprio canto (ele só gira no lugar) + os 3 cantos vizinhos
// por aresta + os 3 centros das faces que tocam esse vértice.
// Os 6 centros nunca trocam de face — só giram no lugar (sem efeito
// visual, adesivo de cor única) — por isso ficam de fora da permutação.
// Fórmula fechada (sem casar pontos 3D por aproximação): rotação de
// 120° em torno da diagonal d = R = D·P·D, onde D=diag(d) e P é a
// permutação cíclica (x,y,z)→(z,x,y). Ver matemática no README.
function skSignVec(idx) { return [(idx & 1) ? 1 : -1, (idx & 2) ? 1 : -1, (idx & 4) ? 1 : -1]; }
function skEncode(p) { return (p[0] > 0 ? 1 : 0) | (p[1] > 0 ? 2 : 0) | (p[2] > 0 ? 4 : 0); }
function skR(d, sign, v) {
  const [x, y, z] = v;
  return sign > 0
    ? [d[0] * d[2] * z, d[0] * d[1] * x, d[1] * d[2] * y]
    : [d[0] * d[1] * y, d[1] * d[2] * z, d[2] * d[0] * x];
}
// eixo 0=X(R/L) 1=Y(U/D) 2=Z(F/B); face = FN index (0..5)
const SK_AXIS_FACE = [[5, 4], [1, 0], [3, 2]]; // [negativo, positivo] por eixo
function skFaceForAxis(axis, sgn) { return SK_AXIS_FACE[axis][sgn > 0 ? 1 : 0]; }
function skHomeFace(slot) {
  if (slot >= 24) return slot - 24; // centro: slot 24+fi
  const c = Math.floor(slot / 3), axis = slot % 3;
  const p = skSignVec(c);
  return skFaceForAxis(axis, p[axis]);
}
function skMovePerm(cIdx, sign) {
  const d = skSignVec(cIdx);
  const moving = [cIdx, cIdx ^ 1, cIdx ^ 2, cIdx ^ 4];
  const perm = new Array(30).fill(0).map((_, i) => i);
  for (const idx of moving) {
    const p = skSignVec(idx);
    const p2 = skR(d, sign, p);
    const newIdx = skEncode(p2);
    for (let a = 0; a < 3; a++) {
      const newAxis = sign > 0 ? (a + 1) % 3 : (a + 2) % 3;
      perm[idx * 3 + a] = newIdx * 3 + newAxis;
    }
  }
  return perm;
}
const _skCache = {};
function skPerm(cIdx, sign) {
  const k = cIdx + ':' + sign;
  return _skCache[k] || (_skCache[k] = skMovePerm(cIdx, sign));
}
// Rótulo dos 8 vértices: U/D (eixo Y) + F/B (eixo Z) + R/L (eixo X)
const SK_VLABEL = Array.from({ length: 8 }, (_, idx) => {
  const [x, y, z] = skSignVec(idx);
  return (y > 0 ? 'U' : 'D') + (z > 0 ? 'F' : 'B') + (x > 0 ? 'R' : 'L');
});

class Skewb {
  constructor() { this.kind = 'skewb'; this.reset(); }
  reset() {
    this.s = new Uint8Array(30);
    for (let i = 0; i < 30; i++) this.s[i] = skHomeFace(i);
    this.hist = []; this.mc = 0;
  }
  clone() { const c = new Skewb(); c.s = new Uint8Array(this.s); c.hist = [...this.hist]; c.mc = this.mc; return c; }
  solved() { for (let i = 0; i < 30; i++) if (this.s[i] !== skHomeFace(i)) return false; return true; }
  applyMove(mv) {
    const m = mv.trim();
    const label = m.replace("'", '');
    const cIdx = SK_VLABEL.indexOf(label);
    if (cIdx < 0) return;
    const sign = m.includes("'") ? -1 : 1;
    const perm = skPerm(cIdx, sign);
    const o = this.s, nx = new Uint8Array(o);
    for (let i = 0; i < 30; i++) nx[perm[i]] = o[i];
    this.s = nx;
    this.hist.push(mv); this.mc++;
  }
  invMove(m) { return m.includes("'") ? m.replace("'", '') : m + "'"; }
  scramble(k) {
    const moves = SK_VLABEL.flatMap(v => [v, v + "'"]);
    const seq = []; let last = '';
    for (let i = 0; i < k; i++) {
      let m; do { m = moves[Math.floor(Math.random() * moves.length)]; } while (m.replace("'", '') === last);
      last = m.replace("'", ''); seq.push(m); this.applyMove(m);
    }
    return seq;
  }
  mismatch() { let m = 0; for (let i = 0; i < 30; i++) if (this.s[i] !== skHomeFace(i)) m++; return m; }
  cycleNotation() { return cycleNotationGeneric(this.s, 30, 5); }
  cycleOrder() { return cycleOrderGeneric(this.s, 30, 5); }
}
Skewb.VLABEL = SK_VLABEL;
Skewb.AXIS_FACE = SK_AXIS_FACE;

// ================================================================
// CAPÍTULO 11: AUTOTESTE (roda uma vez ao carregar a página)
// ================================================================
// Invariante de qualquer giro de quebra-cabeça rígido: aplicar o
// mesmo giro 3 vezes (120°×3=360°) ou giro+inverso tem que devolver
// o estado original. Também checa que cada permutação é bijetora.
(function selfTestShapes() {
  const base = new Pyraminx().s.slice();
  for (const vlbl of PYR_VLABEL) {
    for (const lbl of [vlbl, vlbl.toLowerCase()]) {
      const big = lbl === lbl.toUpperCase();
      const p = new Pyraminx();
      p.applyMove(lbl); p.applyMove(lbl); p.applyMove(lbl);
      console.assert(p.s.every((v, i) => v === base[i]), 'pyraminx: 3x giro ' + lbl + ' deveria voltar à identidade');
      const p2 = new Pyraminx();
      p2.applyMove(lbl); p2.applyMove(p2.invMove(lbl));
      console.assert(p2.s.every((v, i) => v === base[i]), 'pyraminx: giro+inverso deveriam cancelar (' + lbl + ')');
      const p3 = new Pyraminx(); p3.applyMove(lbl);
      const diff = p3.s.reduce((n, v, i) => n + (v !== base[i] ? 1 : 0), 0);
      console.assert(diff === (big ? 9 : 3), 'pyraminx: giro ' + lbl + ' deveria trocar ' + (big ? 9 : 3) + ' adesivos, trocou ' + diff);
    }
  }
  const baseDuo = new PyraminxDuo().s.slice();
  for (const lbl of PYD_VLABEL) {
    const p = new PyraminxDuo();
    p.applyMove(lbl); p.applyMove(lbl); p.applyMove(lbl);
    console.assert(p.s.every((v, i) => v === baseDuo[i]), 'pyraminx duo: 3x giro ' + lbl + ' deveria voltar à identidade');
    const p2 = new PyraminxDuo();
    p2.applyMove(lbl); p2.applyMove(lbl + "'");
    console.assert(p2.s.every((v, i) => v === baseDuo[i]), 'pyraminx duo: giro+inverso deveriam cancelar (' + lbl + ')');
  }
  const baseSk = new Skewb().s.slice();
  for (const lbl of SK_VLABEL) {
    for (const sg of [1, -1]) {
      const perm = skPerm(SK_VLABEL.indexOf(lbl), sg);
      console.assert(new Set(perm).size === 30, 'skewb: permutação não é bijeção em ' + lbl + sg);
    }
    const sk = new Skewb();
    sk.applyMove(lbl); sk.applyMove(lbl); sk.applyMove(lbl);
    console.assert(sk.s.every((v, i) => v === baseSk[i]), 'skewb: 3x giro ' + lbl + ' deveria voltar à identidade');
    const sk2 = new Skewb();
    sk2.applyMove(lbl); sk2.applyMove(lbl + "'");
    console.assert(sk2.s.every((v, i) => v === baseSk[i]), 'skewb: giro+inverso deveriam cancelar (' + lbl + ')');
  }
})();
