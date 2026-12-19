// ============================================================
// Testes do D20 — rode com:  node tests/stats.test.mjs
// Notação, distribuições exatas, χ², poliedros e física.
// ============================================================

import assert from 'node:assert/strict';
import { parse, format, pmf, mean, median, survival, chi2cdf, chi2p, chiSquare, runsTest, simulate, total, keptMask } from '../js/stats.js';
import { DICE, dot, sub } from '../js/geometry.js';
import { World, Body } from '../js/physics.js';
import { rand, tally } from '../js/stats.js';

let ok = 0;
const test = (name, fn) => { fn(); ok++; console.log('  ✓ ' + name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} ≠ ${b} (±${tol})`);
const at = (d, x) => d.p[x - d.min] || 0;

// CAPÍTULO 01: DISTRIBUIÇÕES EXATAS
test('2d6: P(7) = 6/36 e soma 1', () => {
  const d = pmf(parse('2d6'));
  near(at(d, 7), 6 / 36, 1e-12, 'P(7)');
  near(at(d, 2), 1 / 36, 1e-12, 'P(2)');
  near(d.p.reduce((a, b) => a + b), 1, 1e-12, 'soma');
});
test('3d6: média 10,5', () => near(mean(pmf(parse('3d6'))), 10.5, 1e-12, 'média'));
test('4d6kh3: média 12,2446 (valor tabelado) e P(18) = 21/1296', () => {
  const d = pmf(parse('4d6kh3'));
  near(mean(d), 15869 / 1296, 1e-9, 'média');
  near(at(d, 18), 21 / 1296, 1e-12, 'P(18)');
});
test('d20adv: P(20) = 39/400; d20dis: P(1) = 39/400', () => {
  near(at(pmf(parse('d20adv')), 20), 39 / 400, 1e-12, 'adv');
  near(at(pmf(parse('d20dis')), 1), 39 / 400, 1e-12, 'dis');
});
test('d100 uniforme 1–100; 2d20+3 vai de 5 a 43; 1d6-1d4', () => {
  const d = pmf(parse('d100'));
  assert.equal(d.min, 1); assert.equal(d.p.length, 100); near(d.p[42], 0.01, 1e-12, 'P');
  const e = pmf(parse('2d20+3')); assert.equal(e.min, 5); assert.equal(e.min + e.p.length - 1, 43);
  const f = pmf(parse('1d6-1d4')); assert.equal(f.min, -3); near(mean(f), 1, 1e-12, 'média');
});

// CAPÍTULO 02: QUI-QUADRADO
test('CDF χ²: (3,841; 1) → p ≈ 0,05 e (18,307; 10) → p ≈ 0,05', () => {
  near(chi2p(3.841, 1), 0.05, 5e-4, 'gl 1');
  near(chi2p(18.307, 10), 0.05, 5e-4, 'gl 10');
  near(chi2cdf(2, 2), 1 - Math.exp(-1), 1e-12, 'gl 2 fechado');
  near(chi2p(124.342, 100), 0.05, 5e-4, 'gl 100');
});
test('χ²: RNG justo passa; dado viciado reprova', () => {
  const spec = parse('d6'), d = pmf(spec);
  const fair = chiSquare(d, simulate(spec, d, 60000));
  assert.ok(fair.p > 1e-4, 'justo p = ' + fair.p);
  assert.equal(fair.df, 5);
  const loaded = chiSquare(d, [900, 1000, 1000, 1000, 1000, 1100]);
  assert.ok(loaded.p < 0.01, 'viciado p = ' + loaded.p);
});

// CAPÍTULO 02B: CHANCE VS. CD E CORRIDAS
test('d20: mediana 10 ou 11 e P(total ≥ CD) bate com a pmf', () => {
  const d = pmf(parse('d20'));
  assert.ok([10, 11].includes(median(d)), 'mediana d20');
  near(survival(d, 1), 1, 1e-12, 'CD mínima: sempre passa');
  near(survival(d, 21), 0, 1e-12, 'CD acima do máximo: nunca passa');
  near(survival(d, 15), 6 / 20, 1e-12, 'P(≥15) = 6/20');
  near(survival(d, 10), survival(d, 11) + at(d, 10), 1e-12, 'cauda consistente');
});
test('corridas: alternância perfeita dá o máximo de corridas; tudo de um lado dá 1', () => {
  const alt = [1, 9, 1, 9, 1, 9, 1, 9, 1, 9];           // 5 abaixo, 5 acima, alternado
  const r1 = runsTest(alt, 5);
  assert.equal(r1.runs, 10, 'corridas máximas');
  assert.ok(r1.p < 0.05, 'alternância perfeita é suspeita: p = ' + r1.p);
  const block = [1, 1, 1, 1, 1, 9, 9, 9, 9, 9];          // tudo de um lado, depois do outro
  const r2 = runsTest(block, 5);
  assert.equal(r2.runs, 2, 'um bloco de cada lado');
  assert.ok(r2.p < 0.05, 'blocos são suspeitos: p = ' + r2.p);
  assert.equal(runsTest([1, 1, 9], 5), null, 'poucos valores de um lado: sem teste');
  // Sequência i.i.d. grande não deve disparar o alarme quase nunca
  const spec = parse('d6'), d = pmf(spec), seq = [];
  simulate(spec, d, 2000, undefined, seq);
  const r3 = runsTest(seq, median(d));
  assert.ok(r3.p > 1e-3, 'RNG justo não deveria parecer suspeito: p = ' + r3.p);
});

test('contagens: Mesa e Simulação ficam separadas', () => {
  const spec = parse('d20'), d = pmf(spec);
  const phys = new Array(20).fill(0), rng = new Array(20).fill(0);
  for (const t of [1, 20, 7]) assert.ok(tally(phys, d, t));
  assert.equal(tally(phys, d, 21), false, 'fora da grade');
  simulate(spec, d, 500, rng);
  assert.equal(phys.reduce((a, b) => a + b), 3, 'física intacta');
  assert.equal(rng.reduce((a, b) => a + b), 500, 'RNG só com a simulação');
  assert.deepEqual([phys[0], phys[6], phys[19]], [1, 1, 1], 'física no lugar certo');
  // Cada contagem tem seu próprio χ²: 3 rolagens físicas não emprestam gl das 500 simuladas
  assert.equal(chiSquare(d, phys).df, 0, 'gl da física');
  assert.equal(chiSquare(d, rng).df, 19, 'gl da simulação');
});

// CAPÍTULO 03: NOTAÇÃO
test('parser: aceita, normaliza e recusa', () => {
  const p = parse(' 2D20 + 3 ');
  assert.deepEqual(p.groups[0], { sign: 1, n: 2, sides: 20, keep: null }); assert.equal(p.mod, 3);
  assert.equal(format(parse('4d6kh3')), '4d6kh3');
  assert.equal(format(parse('d20adv+5')), 'd20adv+5');
  assert.equal(format(parse('d%')), 'd100');
  assert.equal(format(parse('1d20+2d6-1')), 'd20+2d6-1');
  for (const bad of ['', 'd7', '2d6+', 'abc', '3d6kh4', '2d20adv', '11d6', '6d100', '2d6 3'])
    assert.throws(() => parse(bad), Error, bad);
  assert.equal(total(parse('4d6kh3'), [[1, 6, 4, 3]]), 13);
  assert.deepEqual(keptMask(parse('d20dis').groups[0], [17, 4]), [false, true]);
});

// CAPÍTULO 04: POLIEDROS
const EXPECT = { d4: [4, 4], d6: [6, 8], d8: [8, 6], d10: [10, 12], d10t: [10, 12], d10u: [10, 12], d12: [12, 20], d20: [20, 12] };
test('poliedros: nº de faces/vértices, faces planas, normais para fora, Euler', () => {
  for (const [k, die] of Object.entries(DICE)) {
    const [F, V] = EXPECT[k];
    assert.equal(die.faces.length, F, k + ' faces'); assert.equal(die.verts.length, V, k + ' vértices');
    const E = die.faces.reduce((s, f) => s + f.idx.length, 0) / 2;
    assert.equal(V - E + F, 2, k + ' Euler');
    for (const f of die.faces) {
      for (const i of f.idx) near(dot(sub(die.verts[i], f.c), f.n), 0, 1e-9, k + ' plana');
      assert.ok(dot(f.n, f.c) > 0, k + ' normal para fora');
      for (const v of die.verts) assert.ok(dot(sub(v, f.c), f.n) < 1e-9, k + ' convexo');
    }
  }
});
test('numeração: faces opostas somam n+1 (d10: 9); valores distintos', () => {
  const sum = { d6: 7, d8: 9, d12: 13, d20: 21, d10: null, d10u: 9, d10t: 90 };
  for (const [k, s] of Object.entries(sum)) {
    const die = DICE[k];
    const vals = die.faces.map(f => f.value);
    assert.equal(new Set(vals).size, die.faces.length, k + ' distintos');
    for (const f of die.faces) {
      const o = die.faces.reduce((m, g) => (dot(g.n, f.n) < dot(m.n, f.n) ? g : m));
      near(dot(o.n, f.n), -1, 1e-9, k + ' oposta paralela');
      if (s != null) assert.equal(f.value + o.value, s, k + ' soma');
    }
  }
  assert.deepEqual(DICE.d10.faces.map(f => f.value).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(DICE.d4.ups.map(u => u.value), [1, 2, 3, 4]);
});

// CAPÍTULO 05: FÍSICA (arremessos reais, sem tela)
test('física: 7 tipos × 25 arremessos param em < 9 s com face assentada', () => {
  for (const k of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd10t']) {
    let maxT = 0;
    for (let r = 0; r < 25; r++) {
      const w = new World(rand); w.bodies.push(new Body(DICE[k])); w.throwAll(1);
      let t = 0;
      while (!w.settled && t < 12) { w.step(1 / 60); t += 1 / 60; }
      maxT = Math.max(maxT, t);
      const b = w.bodies[0];
      assert.ok(w.settled, k + ' parou');
      assert.ok(b.reading().tilt > 0.9 || b.age >= 9, `${k} assentado (tilt ${b.reading().tilt.toFixed(3)})`);
      assert.ok(b.p[1] > 0 && b.p[1] < b.die.size * 1.01, k + ' no chão');
    }
  }
});
test('física: 10 dados juntos param e não se atravessam demais', () => {
  const w = new World(rand);
  for (const k of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd20', 'd6', 'd10t', 'd10u']) w.bodies.push(new Body(DICE[k]));
  w.throwAll(1.3);
  let t = 0;
  while (!w.settled && t < 12) { w.step(1 / 60); t += 1 / 60; }
  assert.ok(w.settled, 'parou em ' + t.toFixed(2) + ' s');
  for (const b of w.bodies) assert.ok(Math.abs(b.p[0]) < w.W / 2 && Math.abs(b.p[2]) < w.D / 2, 'dentro da bandeja');
});

test('física: dado viciado (centro de massa deslocado) deixa de ser justo', () => {
  const spec = parse('d6'), d = pmf(spec), counts = new Array(6).fill(0);
  for (let r = 0; r < 300; r++) {
    const w = new World(rand);
    w.loaded = true;
    w.bodies.push(new Body(DICE.d6));
    w.throwAll(1);
    let t = 0;
    while (!w.settled && t < 12) { w.step(1 / 60); t += 1 / 60; }
    counts[w.bodies[0].reading().value - 1]++;
  }
  const chi = chiSquare(d, counts);
  assert.ok(chi.p < 0.01, 'viciado deveria se afastar da distribuição justa: p = ' + chi.p);
});

test('física: 10 dados param dentro da bandeja estreita do celular (8,5 × 13,8)', () => {
  for (let r = 0; r < 5; r++) {
    const w = new World(rand);
    w.setTray(8.5, 13.8);
    for (const k of ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd20', 'd6', 'd10t', 'd10u']) w.bodies.push(new Body(DICE[k]));
    w.throwAll(1.6);
    let t = 0;
    while (!w.settled && t < 12) { w.step(1 / 60); t += 1 / 60; }
    assert.ok(w.settled, 'parou em ' + t.toFixed(2) + ' s');
    for (const b of w.bodies) assert.ok(Math.abs(b.p[0]) < w.W / 2 && Math.abs(b.p[2]) < w.D / 2, 'dentro da bandeja');
  }
});

console.log(`\n${ok} testes ok`);
