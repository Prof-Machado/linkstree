/* ============================================================ */
/* momento-foguete.test.mjs — Autotestes do módulo Momento/Foguete */
/* Rodar: node tests/momento-foguete.test.mjs                    */
/* ============================================================ */

import {
  centroDeMassa, vCentroDeMassa, discoFurado, cmBarraDobrada, cmPlacaOABCD,
  pTotalAntes, pUltimoFragmento, energiaLiberada2D,
  tsiolkovskyDeltaV, integrarFoguete, passoFoguete,
} from '../js/modulos/momento-foguete.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: CENTRO DE MASSA — PARTÍCULAS E FORMAS COM FURO
// ================================================================
{
  // duas massas iguais, uma em x=-1 outra em x=3 → cm no meio ponderado
  const cm = centroDeMassa([{ m: 2, x: -1, y: 0 }, { m: 2, x: 3, y: 0 }]);
  verifica('CM de 2 massas iguais fica no ponto médio', Math.abs(cm.x - 1) < 1e-9 && Math.abs(cm.y) < 1e-9, `cm = (${cm.x},${cm.y})`);

  const vcm = vCentroDeMassa([{ m: 1, vx: 2, vy: 0 }, { m: 3, vx: -2, vy: 0 }]);
  verifica('v_cm pondera pela massa', Math.abs(vcm.x - (1 * 2 + 3 * -2) / 4) < 1e-9, `v_cm = (${vcm.x},${vcm.y})`);

  // furo centralizado → CM continua em (0,0) por simetria
  const cmDisco = discoFurado(3, 1, 0, 0);
  verifica('disco furado centrado → CM em (0,0)', Math.abs(cmDisco.x) < 1e-9 && Math.abs(cmDisco.y) < 1e-9, `cm = (${cmDisco.x},${cmDisco.y})`);

  // furo deslocado para x>0 → CM desloca para x<0 (massa "ausente" puxa pro lado oposto)
  const cmDisco2 = discoFurado(3, 1, 1, 0);
  verifica('furo deslocado → CM desloca pro lado oposto', cmDisco2.x < 0, `cm.x = ${cmDisco2.x.toFixed(4)}`);

  let erroTipo = '';
  try { discoFurado(3, 1, 2.6, 0); } catch (x) { erroTipo = x.name; }
  verifica('furo inválido (fora do disco) → RangeError, nunca NaN', erroTipo === 'RangeError', erroTipo || 'sem erro');

  const barra = cmBarraDobrada(3, 4);
  verifica('CM da barra dobrada tem massa total positiva e fica dentro do L',
    barra.cm.x > 0 && barra.cm.x < 3 && barra.cm.y > 0 && barra.cm.y < 4,
    `cm = (${barra.cm.x.toFixed(2)},${barra.cm.y.toFixed(2)})`);

  const placa = cmPlacaOABCD();
  verifica('CM da placa OABCD (massa negativa no recorte) é consistente',
    placa.cm.x > 0 && placa.cm.y > 0, `cm = (${placa.cm.x.toFixed(2)},${placa.cm.y.toFixed(2)})`);

  let erroMassa = '';
  try { centroDeMassa([{ m: 1, x: 0, y: 0 }, { m: -1, x: 1, y: 0 }]); } catch (x) { erroMassa = x.name; }
  verifica('massa total ≤ 0 → RangeError, nunca divisão por zero', erroMassa === 'RangeError', erroMassa || 'sem erro');
}

// ================================================================
// CAPÍTULO 02: v_cm CONSTANTE EM SISTEMA ISOLADO (8.5/8.6)
// ================================================================
{
  const corpos = [{ m: 2, x: 0, y: 0, vx: 1, vy: 0.5 }, { m: 5, x: 3, y: -1, vx: -0.4, vy: 0.2 }];
  const vcm = vCentroDeMassa(corpos);
  const cm0 = centroDeMassa(corpos);
  const T = 2.5;
  const corposDepois = corpos.map((c) => ({ m: c.m, x: c.x + c.vx * T, y: c.y + c.vy * T }));
  const cmT = centroDeMassa(corposDepois);
  const previstoX = cm0.x + vcm.x * T, previstoY = cm0.y + vcm.y * T;
  const erro = Math.hypot(cmT.x - previstoX, cmT.y - previstoY);
  verifica('CM anda em linha reta com v_cm constante (sem força externa)', erro < 1e-9, `erro = ${erro.toExponential(2)}`);
}

// ================================================================
// CAPÍTULO 03: EXPLOSÃO 2D — CONSERVAÇÃO VETORIAL DE P (N≤3)
// ================================================================
{
  // caso particular 1D (y=0) reproduz o caso clássico m1=3,v1'=2,m2=1→v2'=-6
  const massas = [3, 1];
  const pAntes = pTotalAntes(massas, { x: 0, y: 0 });
  const p1 = { x: 3 * 2, y: 0 };
  const pLast = pUltimoFragmento(pAntes, [p1]);
  const v2 = pLast.x / massas[1];
  verifica('explosão 1D (y=0) reproduz m1=3,v1\'=2,m2=1→v2\'=-6', Math.abs(v2 - (-6)) < 1e-9, `v2' = ${v2}`);
  const pDepois = { x: p1.x + pLast.x, y: p1.y + pLast.y };
  verifica('|ΔP⃗| < 1e-9 na explosão', Math.hypot(pAntes.x - pDepois.x, pAntes.y - pDepois.y) < 1e-9, `ΔP = (${(pAntes.x - pDepois.x).toExponential(2)},${(pAntes.y - pDepois.y).toExponential(2)})`);

  // 3 fragmentos em 2D, p=0 (mina, cap. 8.9): dois momentos perpendiculares dados,
  // o terceiro nunca é editado pelo usuário — sempre resultado da conservação.
  const massas3 = [1, 1, 1];
  const pAntes3 = pTotalAntes(massas3, { x: 0, y: 0 });
  const p1_3 = { x: 3, y: 0 }, p2_3 = { x: 0, y: 4 };
  const p3_3 = pUltimoFragmento(pAntes3, [p1_3, p2_3]);
  verifica('3 fragmentos: último calculado fecha P⃗=0 exatamente', Math.abs(p3_3.x - (-3)) < 1e-9 && Math.abs(p3_3.y - (-4)) < 1e-9, `p3 = (${p3_3.x},${p3_3.y})`);
  const pDepois3 = [p1_3, p2_3, p3_3].reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 });
  verifica('|ΔP⃗| < 1e-9 na mina de 3 fragmentos', Math.hypot(pAntes3.x - pDepois3.x, pAntes3.y - pDepois3.y) < 1e-9, `ΔP = (${pDepois3.x.toExponential(2)},${pDepois3.y.toExponential(2)})`);

  const dE = energiaLiberada2D(massas3, [p1_3, p2_3, p3_3], { x: 0, y: 0 });
  verifica('ΔE liberada pela explosão é positiva (a explosão libera energia)', dE > 0, `ΔE = ${dE.toFixed(2)} J`);
}

// ================================================================
// CAPÍTULO 04: FOGUETE — TSIOLKOVSKY FECHADO × INTEGRAÇÃO NUMÉRICA
// ================================================================
{
  const m0 = 100, mf = 20, ve = 2500;
  const dvAn = tsiolkovskyDeltaV(m0, mf, ve);
  verifica('Tsiolkovsky m0=100,mf=20,ve=2500 → Δv=4023,6 m/s', Math.abs(dvAn - 4023.6) < 0.1, `Δv analítico = ${dvAn.toFixed(2)}`);

  const vazao = (m0 - mf) / 6; // queima em 6s, dt bem fino
  const final = integrarFoguete(m0, mf, ve, vazao, 1e-4, false);
  const erro = Math.abs(final.vEmpuxo - dvAn);
  verifica('Δv numérico × Tsiolkovsky, erro<1e-3', erro < 1e-3, `numérico=${final.vEmpuxo.toFixed(6)} analítico=${dvAn.toFixed(6)} erro=${erro.toExponential(2)}`);

  let erroTipo = '';
  try { tsiolkovskyDeltaV(100, 0, ve); } catch (x) { erroTipo = x.name; }
  verifica('m_f=0 → RangeError (nunca v=Infinito)', erroTipo === 'RangeError', erroTipo || 'sem erro');

  erroTipo = '';
  try { tsiolkovskyDeltaV(100, 150, ve); } catch (x) { erroTipo = x.name; }
  verifica('m_f>m0 → RangeError', erroTipo === 'RangeError', erroTipo || 'sem erro');

  const dvIgual = tsiolkovskyDeltaV(100, 100, ve);
  verifica('m_f=m0 → Δv=0 exato', dvIgual === 0, `Δv = ${dvIgual}`);
}

// ================================================================
// CAPÍTULO 05: BORDAS — MASSA NUNCA CRUZA m_f, MASSAS NÃO-POSITIVAS
// ================================================================
{
  const m0 = 100, mf = 20, ve = 2500;
  const vazao = (m0 - mf) / 6;
  const final = integrarFoguete(m0, mf, ve, vazao, 1e-3, false);
  verifica('massa final nunca fica abaixo de m_f', final.m >= mf - 1e-9, `m final = ${final.m}`);

  // com gravidade ligada, Δv do empuxo (vEmpuxo) continua batendo com Tsiolkovsky
  // — a gravidade entra só na velocidade real (s.v), nunca contamina o invariante.
  const comG = integrarFoguete(m0, mf, ve, vazao, 1e-4, true);
  verifica('vEmpuxo ignora gravidade (invariante isolado)', Math.abs(comG.vEmpuxo - tsiolkovskyDeltaV(m0, mf, ve)) < 1e-3, `vEmpuxo=${comG.vEmpuxo.toFixed(3)}`);
}

// ================================================================
// CAPÍTULO 06: CM MIGRA PARA PERTO DA MASSA PESADA (2 e 3 corpos)
// ================================================================
{
  // Reproduz o caso do painel "Partículas → 2 corpos": m1=50kg à direita
  // (x=2.5), m2=0.5kg à esquerda (x=-2.5) — o CM tem de ficar perto da
  // massa pesada (índice 0), não da leve.
  const cm2 = centroDeMassa([{ m: 50, x: 2.5, y: 0 }, { m: 0.5, x: -2.5, y: 0 }]);
  verifica('CM (2 corpos, m1 pesada) fica perto de m1, não de m2',
    Math.abs(cm2.x - 2.5) < Math.abs(cm2.x - (-2.5)), `cm.x = ${cm2.x.toFixed(3)}`);

  // 3 corpos: mesma ideia com uma massa muito mais pesada que as outras duas.
  const cm3 = centroDeMassa([
    { m: 40, x: 2.5, y: 0 }, { m: 0.5, x: -1.25, y: 2.17 }, { m: 0.5, x: -1.25, y: -2.17 },
  ]);
  verifica('CM (3 corpos, m1 pesada) fica perto de m1', Math.hypot(cm3.x - 2.5, cm3.y) < 0.5, `cm = (${cm3.x.toFixed(3)},${cm3.y.toFixed(3)})`);
}

// ================================================================
// CAPÍTULO 07: DISCO FURADO CONCÊNTRICO NASCE COM CM=(0,0)
// ================================================================
{
  // Preset padrão da UI (furo no centro) deve dar CM exatamente (0,0),
  // qualquer que seja o raio do furo — bug corrigido: o padrão anterior
  // nascia com o furo deslocado (furoX=0.5), dando CM≠0 sem interação.
  for (const rFuro of [0.3, 1, 1.9]) {
    const cm = discoFurado(3, rFuro, 0, 0);
    verifica(`disco furado concêntrico (rFuro=${rFuro}) → CM=(0,0)`, Math.abs(cm.x) < 1e-9 && Math.abs(cm.y) < 1e-9, `cm = (${cm.x},${cm.y})`);
  }
}

// ================================================================
// CAPÍTULO 08: FOGUETE — PASSO FINAL DE QUEIMA NÃO PODE "ESTOURAR" Δv
// ================================================================
{
  // Parâmetros padrão da UI, mas com dt típico de requestAnimationFrame
  // (não divide os 6s de queima exatamente) — antes da correção, o último
  // passo aplicava a aceleração de empuxo (maior, perto de m_f) pelo dt
  // inteiro mesmo após o burnout real, inflando Δv em dezenas de m/s.
  const m0 = 60000, mf = 10000, ve = 3000, vazao = (m0 - mf) / 6;
  const dvAn = tsiolkovskyDeltaV(m0, mf, ve);
  for (const dt of [1 / 60, 0.0168, 0.0171]) {
    const r = integrarFoguete(m0, mf, ve, vazao, dt, false);
    const erro = Math.abs(r.vEmpuxo - dvAn);
    verifica(`Δv numérico com dt≈${dt.toFixed(4)}s confere com Tsiolkovsky`, erro < 1, `erro = ${erro.toFixed(3)} m/s`);
  }

  // Passo que cruza o burnout no meio: só a fração que ainda queima
  // pode ganhar aceleração de empuxo.
  const passo = passoFoguete({ m: mf + 1, v: 0, vEmpuxo: 0, t: 0 }, ve, vazao, mf, false, 1);
  verifica('passoFoguete nunca deixa a massa cruzar abaixo de m_f', passo.m >= mf, `m = ${passo.m}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
