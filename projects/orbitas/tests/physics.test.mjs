/* ============================================================ */
/* physics.test.mjs — Autotestes do motor de ÓRBITAS            */
/* Rodar: node projects/orbitas/tests/physics.test.mjs          */
/* ============================================================ */

import { resolverKepler, Sistema, elementosParaEstado, areaSobreposicaoCirculos, fluxoTransito, hohmann, G_GAUSS, KMS_POR_UA_D } from '../js/physics.js';
import { PRESETS, criarSistema } from '../js/presets.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}
const preset = id => PRESETS.find(p => p.id === id);

// ================================================================
// CAPÍTULO 01: EQUAÇÃO DE KEPLER
// ================================================================
{
  let pior = 0;
  for (const e of [0, 0.0167, 0.2, 0.5, 0.9, 0.99]) {
    for (let M = -10; M <= 10; M += 0.137) {
      const E = resolverKepler(M, e);
      pior = Math.max(pior, Math.abs(E - e * Math.sin(E) - M));
    }
  }
  verifica('Kepler por Newton', pior < 1e-12, `max |E − e·sen E − M| = ${pior.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 02: PERÍODO DA TERRA (1 ano simulado)
// ================================================================
{
  const s = criarSistema(preset('solar'));
  const iS = s.corpos.findIndex(c => c.nome === 'Sol'), iT = s.corpos.findIndex(c => c.nome === 'Terra');
  const ang = () => Math.atan2(s.x[3 * iT + 1] - s.x[3 * iS + 1], s.x[3 * iT] - s.x[3 * iS]);
  let total = 0, antes = ang(), tAnt = 0, T = NaN;
  while (s.t < 400) {
    s.passo();
    const agora = ang();
    let d = agora - antes; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    if (total < 2 * Math.PI && total + d >= 2 * Math.PI) T = tAnt + (s.t - tAnt) * (2 * Math.PI - total) / d;
    total += d; antes = agora; tAnt = s.t;
  }
  verifica('Período da Terra', Math.abs(T / 365.25 - 1) < 0.005, `T = ${T.toFixed(2)} d (365,25 ± 0,5 %)`);
}

// ================================================================
// CAPÍTULO 03: ENERGIA DO SISTEMA SOLAR EM 100 ANOS (VERLET)
// ================================================================
{
  const s = criarSistema(preset('solar'));
  const E0 = s.energia(), P0 = s.momentoLinear();
  let pior = 0;
  const t0 = performance.now();
  while (s.t < 36525) {
    s.passo(36525 - s.t);
    if (s.n !== 10) break;
    pior = Math.max(pior, Math.abs((s.energia() - E0) / E0));
  }
  const ms = performance.now() - t0;
  verifica('Deriva de energia (100 anos)', pior < 1e-6 && s.n === 10, `max |ΔE/E₀| = ${pior.toExponential(2)} (${(ms / 1000).toFixed(1)} s)`);

  // ============================================================
  // CAPÍTULO 04: MOMENTO LINEAR
  // ============================================================
  const P = s.momentoLinear();
  const escala = Math.sqrt(s.corpos.reduce((acc, _, i) => acc + s.m[i] * (s.v[3 * i] ** 2 + s.v[3 * i + 1] ** 2), 0));
  const dP = Math.hypot(P[0] - P0[0], P[1] - P0[1], P[2] - P0[2]);
  verifica('Momento linear', dP < 1e-14 * Math.max(escala, 1), `|ΔP| = ${dP.toExponential(2)} M☉·UA/d`);
}

// ================================================================
// CAPÍTULO 05: FUSÃO CONSERVA MASSA E MOMENTO
// ================================================================
{
  const s = new Sistema({ dt: 0.01, fusao: true });
  s.adicionar({ m: 1, x: [-0.01, 0, 0], v: [0.3, 0, 0], R: 0.005 });
  s.adicionar({ m: 0.5, x: [0.01, 0, 0], v: [-0.2, 0.1, 0], R: 0.005 });
  const P0 = s.momentoLinear();
  for (let k = 0; k < 20 && s.n > 1; k++) s.passo();
  const P = s.momentoLinear();
  verifica('Fusão inelástica', s.n === 1 && Math.abs(s.m[0] - 1.5) < 1e-15 && Math.hypot(P[0] - P0[0], P[1] - P0[1]) < 1e-14,
    `n = ${s.n}, m = ${s.m[0]}, ΔP = ${Math.hypot(P[0] - P0[0], P[1] - P0[1]).toExponential(1)}`);
}

// ================================================================
// CAPÍTULO 06: FIGURA-8 VOLTA APÓS UM PERÍODO
// ================================================================
{
  const T = 6.32591398;
  const s = criarSistema(preset('figura8'), { adaptativo: false });
  const x0 = Array.from(s.x.subarray(0, 9));
  const n = Math.round(T / 0.0005); s.dt = T / n;
  for (let k = 0; k < n; k++) s.passo();
  const erro = Math.max(...x0.map((c, k) => Math.abs(s.x[k] - c)));
  verifica('Figura-8 periódica', erro < 1e-3, `max |x(T) − x(0)| = ${erro.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 07: 3ª LEI DE KEPLER: PERÍODO MEDIDO × TEÓRICO
// ================================================================
/* O período vem da contagem de voltas na simulação, não de a: o teste
   compara duas grandezas independentes. Mercúrio a Marte, 2 anos. */
{
  const s = criarSistema(preset('solar'));
  let o = s.orbitas();
  const antes = o.every(r => !isFinite(r.Tmed));
  while (s.t < 730) s.passo(730 - s.t);
  o = s.orbitas();
  const nomes = ['Mercúrio', 'Vênus', 'Terra', 'Marte'];
  const desv = nomes.map(nm => { const r = o[s.corpos.findIndex(c => c.nome === nm)]; return Math.abs(r.Tmed / r.T - 1); });
  const pior = Math.max(...desv);
  verifica('T medido = 2π√(a³/μ)', antes && pior < 3e-3,
    `antes da 1ª volta: '—'; desvios ${nomes.map((nm, k) => `${nm} ${(100 * desv[k]).toFixed(3)} %`).join(', ')}`);
  const iJ = s.corpos.findIndex(c => c.nome === 'Júpiter');
  verifica('Sem volta completa = NaN', !isFinite(o[iJ].Tmed), `Júpiter após 2 anos: Tmed = ${o[iJ].Tmed}`);

  const b = criarSistema(preset('binaria'));
  let ob = b.orbitas();
  verifica('Primário circumbinário', ob[2].M > 0.89, `massa central do planeta = ${ob[2].M.toFixed(4)} M☉`);
  while (b.t < 1000) { b.passo(1000 - b.t); if (b.t % 50 < b.dt) b.orbitas(); }
  ob = b.orbitas();
  verifica('Kepler-16b: P ≈ 229 d', Math.abs(ob[2].Tmed - 228.8) < 2, `T medido = ${ob[2].Tmed.toFixed(1)} d (Doyle et al.: 228,8 d)`);

  const t = criarSistema(preset('terra-lua')).orbitas();
  verifica('Lua orbita a Terra', t[2].prim === 1 && Math.abs(t[2].T - 27.3) < 1, `T(Lua) = ${t[2].T.toFixed(2)} d`);
}

// ================================================================
// CAPÍTULO 08: FERRADURAS PERTO DE L3 NÃO ESCAPAM (300 ANOS)
// ================================================================
{
  /* Ferradura: o ângulo a partir de Júpiter (visto do Sol) fica em (0, 2π),
     sem nunca cruzar a longitude de Júpiter; e r não foge da órbita dele. */
  const s = criarSistema(preset('troianos'));
  const iS = s.corpos.findIndex(c => c.nome === 'Sol'), iJ = s.corpos.findIndex(c => c.nome === 'Júpiter');
  const ferr = [s.n - 4, s.n - 3, s.n - 2, s.n - 1];
  const ang = i => Math.atan2(s.x[3 * i + 1] - s.x[3 * iS + 1], s.x[3 * i] - s.x[3 * iS]);
  const fase = ferr.map(i => { let f = ang(i) - ang(iJ); while (f < 0) f += 2 * Math.PI; return f; });
  const prev = ferr.map(i => ang(i) - ang(iJ));
  let rMin = Infinity, rMax = 0, fMin = Infinity, fMax = -Infinity;
  while (s.t < 300 * 365.25) {
    s.passo(300 * 365.25 - s.t);
    ferr.forEach((i, k) => {
      const r = Math.sqrt(s.dist2(i, iS)); rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
      const a = ang(i) - ang(iJ); let d = a - prev[k]; d -= 2 * Math.PI * Math.round(d / (2 * Math.PI));
      fase[k] += d; prev[k] = a; fMin = Math.min(fMin, fase[k]); fMax = Math.max(fMax, fase[k]);
    });
  }
  const g = x => (x * 180 / Math.PI).toFixed(1);
  verifica('Ferraduras presas (300 anos)', s.n === 30 && fMin > 0 && fMax < 2 * Math.PI && rMin > 0.9 * 5.2026 && rMax < 1.1 * 5.2026,
    `ângulo a partir de Júpiter em [${g(fMin)}°, ${g(fMax)}°]; r ao Sol em [${rMin.toFixed(3)}, ${rMax.toFixed(3)}] UA`);
}

// ================================================================
// CAPÍTULO 09: CASOS DE BORDA
// ================================================================
{
  const z = new Sistema({ dt: 0.01 });
  z.adicionar({ m: 0, x: [0, 0, 0], v: [0, 0, 0], R: 0.01 }); z.adicionar({ m: 0, x: [0.005, 0, 0], v: [0, 0, 0], R: 0.01 });
  z.passo();
  verifica('Fusão de massas nulas', z.n === 1 && Array.from(z.x.subarray(0, 3)).every(isFinite), `x = ${Array.from(z.x.subarray(0, 3))}`);
  const p = new Sistema({ dt: 0.1 });
  p.adicionar({ m: 1, x: [0, 0, 0], v: [0, 0, 0] });
  p.adicionar({ m: 0, x: [1, 0, 0], v: [0, 0.0172, 0] }); p.adicionar({ m: 0, x: [1.001, 0, 0], v: [0, 0.0172, 0] });
  verifica('Par sem massa não encurta o passo', p.proximoPasso() === 0.1, `h = ${p.proximoPasso()}`);
  let erro = '';
  try { elementosParaEstado({ a: 1, e: 1, i: 0, Omega: 0, varpi: 0, L: 10 }, 1); } catch (x) { erro = x.name; }
  verifica('e ≥ 1 recusado', erro === 'RangeError', erro || 'sem erro');
}

// ================================================================
// CAPÍTULO 10: TRÂNSITO — SOBREPOSIÇÃO DE CÍRCULOS E CURVA DE LUZ
// ================================================================
{
  // dois círculos unitários a 1 de distância: área clássica = 2π/3 − √3/2
  const esperado = 2 * Math.PI / 3 - Math.sqrt(3) / 2;
  const area = areaSobreposicaoCirculos(1, 1, 1);
  verifica('Sobreposição de círculos (caso clássico)', Math.abs(area - esperado) < 1e-12, `área = ${area.toFixed(6)} (esperado ${esperado.toFixed(6)})`);
  verifica('Sem sobreposição: área nula', areaSobreposicaoCirculos(5, 1, 1) === 0, 'd ≥ r1+r2');
  verifica('Um dentro do outro: área = π·r_menor²', Math.abs(areaSobreposicaoCirculos(0, 2, 0.5) - Math.PI * 0.25) < 1e-12, 'd = 0, r2 < r1');

  const fluxo = fluxoTransito(0, 1, 0.1);
  verifica('Fluxo no trânsito central', Math.abs(fluxo - (1 - 0.01)) < 1e-12, `fluxo = ${fluxo} (esperado 0,99)`);
  verifica('Sem estrela (raio 0): fluxo = 1', fluxoTransito(0, 0, 0.1) === 1, 'Restrela = 0');
}

// ================================================================
// CAPÍTULO 11: TRANSFERÊNCIA DE HOHMANN TERRA → MARTE
// ================================================================
/* Valores de referência (Terra–Marte, órbitas circulares aproximadas):
   Δv ≈ 2,95 + 2,64 km/s, tempo de viagem ≈ 258,8 dias. */
{
  const h = hohmann(G_GAUSS, 1, 1.52371034);
  const dv1 = h.dv1 * KMS_POR_UA_D, dv2 = h.dv2 * KMS_POR_UA_D, Tdias = h.T;
  verifica('Hohmann Terra→Marte: Δv de partida', Math.abs(dv1 - 2.95) < 0.05, `Δv1 = ${dv1.toFixed(3)} km/s`);
  verifica('Hohmann Terra→Marte: Δv de chegada', Math.abs(dv2 - 2.64) < 0.05, `Δv2 = ${dv2.toFixed(3)} km/s`);
  verifica('Hohmann Terra→Marte: tempo de viagem', Math.abs(Tdias - 258.8) < 1, `T = ${Tdias.toFixed(1)} d`);
  // simetria: ida e volta têm o mesmo Δv total e tempo (troca r1 ↔ r2)
  const volta = hohmann(G_GAUSS, 1.52371034, 1);
  verifica('Hohmann simétrico (ida = volta)', Math.abs(volta.dvTotal - h.dvTotal) < 1e-12 && Math.abs(volta.T - h.T) < 1e-9, 'dvTotal e T iguais trocando r1 ↔ r2');
  let erro = '';
  try { hohmann(0, 1, 2); } catch (x) { erro = x.name; }
  verifica('mu ≤ 0 recusado', erro === 'RangeError', erro || 'sem erro');
}

// ================================================================
// CAPÍTULO 12: VETOR DE FORÇA — Sistema.forcas()
// ================================================================
/* F = m·a corpo a corpo, e Σ F = 0 (3ª lei de Newton, já testada via
   momentoLinear noutro bloco — aqui confere o vetor por corpo). */
{
  const s = criarSistema(preset('solar'));
  s.acel(s.x, s.a);
  const F = s.forcas();
  let piorRazao = 0, soma = [0, 0, 0];
  for (let i = 0; i < s.n; i++) {
    for (let k = 0; k < 3; k++) {
      const esperado = s.m[i] * s.a[3 * i + k];
      piorRazao = Math.max(piorRazao, Math.abs(F[3 * i + k] - esperado));
      soma[k] += F[3 * i + k];
    }
  }
  verifica('forcas(): F = m·a por corpo', piorRazao < 1e-300, `max |F − m·a| = ${piorRazao}`);
  verifica('forcas(): soma nula (3ª lei)', Math.hypot(...soma) < 1e-18, `|ΣF| = ${Math.hypot(...soma).toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 13: IR PARA UMA DATA — época deslocada bate com a integração
// ================================================================
/* criarSistema(preset, opcoes, dias) desloca L pelo movimento médio; o
   resultado deve coincidir com integrar o sistema em J2000 por "dias" dias
   (tolerância solta: Kepler de 2 corpos vs. N corpos com todas as perturbações). */
{
  const dias = 100;
  const s0 = criarSistema(preset('solar'));
  let t = 0; while (t < dias) { const h = Math.min(s0.dt, dias - t); s0.passo(h); t += h; }
  const sD = criarSistema(preset('solar'), {}, dias);
  const iT0 = s0.corpos.findIndex(c => c.nome === 'Terra'), iTD = sD.corpos.findIndex(c => c.nome === 'Terra');
  const dx = Math.hypot(s0.x[3 * iT0] - sD.x[3 * iTD], s0.x[3 * iT0 + 1] - sD.x[3 * iTD + 1], s0.x[3 * iT0 + 2] - sD.x[3 * iTD + 2]);
  verifica('Ir para uma data: Terra em J2000+100d', dx < 0.01, `|Δx| = ${dx.toExponential(2)} UA (integrado vs. elementos deslocados)`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
