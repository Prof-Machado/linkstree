// Autoteste de Colisões (cap. 9) — estilo ÓRBITAS: verifica(nome, ok,
// detalhe), falha visível, process.exit(1) se houver qualquer erro.
// Roda com: node tests/colisoes.test.mjs
'use strict';

import { colisao1D, colisao2D, tempoColisao, energiaCinetica, zerarEpsilon, clampRestituicao,
  calcularCM, anguloVetor, velocidadeQueda, quicarAlturas, penduloBalistico, penduloAtravessa }
  from '../js/modulos/colisoes.js';

let falhou = false;
function verifica(nome, ok, detalhe) {
  console.log((ok ? 'OK   ' : 'FALHA') + ' — ' + nome + (detalhe ? ' (' + detalhe + ')' : ''));
  if (!ok) falhou = true;
}

// --------------------------------------------------------
// CAPÍTULO 01: 1D elástica, massas iguais — trocam velocidades
// --------------------------------------------------------
{
  const r = colisao1D(2, 5, 2, -3, 1);
  const erro = Math.max(Math.abs(r.v1p - (-3)), Math.abs(r.v2p - 5));
  verifica('1D elástica m1=m2=2kg troca v1=5,v2=-3 → v1\'=-3,v2\'=5', erro < 1e-9, 'erro=' + erro);
}

// --------------------------------------------------------
// CAPÍTULO 02: 1D elástica, m2 parado, m1=1kg, m2=3kg
// --------------------------------------------------------
{
  const m1 = 1, v1 = 4, m2 = 3, v2 = 0;
  const r = colisao1D(m1, v1, m2, v2, 1);
  const erroV = Math.max(Math.abs(r.v1p - (-2)), Math.abs(r.v2p - 2));
  const pAntes = m1 * v1 + m2 * v2, pDepois = m1 * r.v1p + m2 * r.v2p;
  const keAntes = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  const keDepois = 0.5 * m1 * r.v1p * r.v1p + 0.5 * m2 * r.v2p * r.v2p;
  verifica('1D elástica m1=1,v1=4,m2=3 parado → v1\'=-2,v2\'=2', erroV < 1e-9, 'erro=' + erroV);
  verifica('1D elástica: momento bate', Math.abs(pDepois - pAntes) < 1e-9, '|Δp|=' + Math.abs(pDepois - pAntes));
  verifica('1D elástica: energia bate', Math.abs(keDepois - keAntes) < 1e-9, '|ΔKE|=' + Math.abs(keDepois - keAntes));
}

// --------------------------------------------------------
// CAPÍTULO 03: perfeitamente inelástica — corpos grudam, KE cai
// --------------------------------------------------------
{
  const m1 = 1, v1 = 4, m2 = 3, v2 = 0;
  const r = colisao1D(m1, v1, m2, v2, 0);
  const vf = (m1 * v1 + m2 * v2) / (m1 + m2);
  const keAntes = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
  const keDepois = 0.5 * m1 * r.v1p * r.v1p + 0.5 * m2 * r.v2p * r.v2p;
  verifica('Inelástica: v1\'=v2\'=v_f=(m1v1+m2v2)/(m1+m2)',
    Math.abs(r.v1p - vf) < 1e-9 && Math.abs(r.v2p - vf) < 1e-9, 'v_f=' + vf);
  verifica('Inelástica: KE depois < KE antes (estrito)', keDepois < keAntes, 'antes=' + keAntes + ' depois=' + keDepois);
}

// --------------------------------------------------------
// CAPÍTULO 04: 2D, massas iguais, uma parada → saída perpendicular
// --------------------------------------------------------
{
  const m = 2, v1 = { x: 6, y: 0 }, v2 = { x: 0, y: 0 };
  const theta = 35 * Math.PI / 180;
  const normal = { x: Math.cos(theta), y: Math.sin(theta) };
  const r = colisao2D(m, v1, m, v2, 1, normal);
  const mag1 = Math.hypot(r.v1.x, r.v1.y), mag2 = Math.hypot(r.v2.x, r.v2.y);
  const cosAng = (r.v1.x * r.v2.x + r.v1.y * r.v2.y) / (mag1 * mag2);
  const anguloGraus = Math.acos(Math.min(1, Math.max(-1, cosAng))) * 180 / Math.PI;
  verifica('2D elástica massas iguais, alvo parado → saída a 90°±0,5°',
    Math.abs(anguloGraus - 90) < 0.5, 'ângulo=' + anguloGraus.toFixed(3) + '°');
}

// --------------------------------------------------------
// CAPÍTULO 05: e=0,5 → v_rel depois = -0,5 · v_rel antes
// --------------------------------------------------------
{
  const m1 = 3, v1 = 7, m2 = 5, v2 = -2, e = 0.5;
  const r = colisao1D(m1, v1, m2, v2, e);
  const vRelAntes = v1 - v2, vRelDepois = r.v1p - r.v2p;
  const erro = Math.abs(vRelDepois - (-e * vRelAntes));
  verifica('e=0,5: v_rel depois = -0,5·v_rel antes', erro < 1e-6, 'erro=' + erro);
}

// --------------------------------------------------------
// CAPÍTULO 06: restituição fora de [0,1] é sempre travada
// --------------------------------------------------------
{
  verifica('clampRestituicao trava e=1,4 em 1', clampRestituicao(1.4) === 1);
  verifica('clampRestituicao trava e=-0,3 em 0', clampRestituicao(-0.3) === 0);
}

// --------------------------------------------------------
// CAPÍTULO 07: ΔEc nunca mostra energia surgindo por float
// --------------------------------------------------------
{
  verifica('zerarEpsilon zera ruído negativo pequeno', zerarEpsilon(-3e-9, 1e-6) === 0);
  verifica('zerarEpsilon preserva ΔEc negativo real', zerarEpsilon(-0.42, 1e-6) === -0.42);
}

// --------------------------------------------------------
// CAPÍTULO 08: instante de colisão por interseção analítica de
// círculos — evita tunelamento mesmo com passo "infinito" (sem
// integração nenhuma, é raiz de equação fechada)
// --------------------------------------------------------
{
  // corpos se aproximando a 500 m/s: um passo de Euler grosseiro
  // atravessaria um pelo outro; a raiz analítica não.
  const p1 = { x: -10, y: 0 }, p2 = { x: 10, y: 0 };
  const v1 = { x: 250, y: 0 }, v2 = { x: -250, y: 0 };
  const r1 = 0.5, r2 = 0.5;
  const t = tempoColisao(p1, v1, r1, p2, v2, r2);
  const distNoInstante = Math.hypot((p2.x + v2.x * t) - (p1.x + v1.x * t), 0);
  verifica('tempoColisao acha t com distância exata = soma dos raios',
    t !== null && Math.abs(distNoInstante - (r1 + r2)) < 1e-6, 't=' + t + ' dist=' + distNoInstante);

  const semColisao = tempoColisao({ x: -10, y: 0 }, { x: -5, y: 0 }, 0.5, { x: 10, y: 0 }, { x: 5, y: 0 }, 0.5);
  verifica('tempoColisao retorna null quando os corpos se afastam', semColisao === null);
}

// --------------------------------------------------------
// CAPÍTULO 09: energiaCinetica — sanidade de fórmula
// --------------------------------------------------------
{
  const ke = energiaCinetica(2, { x: 3, y: 4 });
  verifica('energiaCinetica = ½m|v|² (v=(3,4), |v|=5)', Math.abs(ke - 25) < 1e-9, 'ke=' + ke);
}

// --------------------------------------------------------
// CAPÍTULO 10: Referencial do CM — p1'+p2'=0 (1D e 2D) e χ no CM
// --------------------------------------------------------
{
  const m1 = 2, v1 = { x: 5, y: 0 }, m2 = 3, v2 = { x: -2, y: 0 };
  const cm = calcularCM(m1, v1, m2, v2);
  const pSoma = { x: m1 * cm.v1cm.x + m2 * cm.v2cm.x, y: m1 * cm.v1cm.y + m2 * cm.v2cm.y };
  verifica('CM: p1\'+p2\'=0 antes da colisão', Math.hypot(pSoma.x, pSoma.y) < 1e-9, '|soma|=' + Math.hypot(pSoma.x, pSoma.y));

  const theta = 20 * Math.PI / 180;
  const normal = { x: Math.cos(theta), y: Math.sin(theta) };
  const r = colisao2D(m1, v1, m2, v2, 1, normal);
  const cmDepois = calcularCM(m1, r.v1, m2, r.v2);
  const pSomaDepois = { x: m1 * cmDepois.v1cm.x + m2 * cmDepois.v2cm.x, y: m1 * cmDepois.v1cm.y + m2 * cmDepois.v2cm.y };
  verifica('CM: p1\'+p2\'=0 depois da colisão (2D)', Math.hypot(pSomaDepois.x, pSomaDepois.y) < 1e-9);
  const magRelAntes = Math.hypot(cm.v1cm.x - cm.v2cm.x, cm.v1cm.y - cm.v2cm.y);
  const magRelDepois = Math.hypot(cmDepois.v1cm.x - cmDepois.v2cm.x, cmDepois.v1cm.y - cmDepois.v2cm.y);
  verifica('CM: e=1 preserva |v_rel| no referencial do CM', Math.abs(magRelAntes - magRelDepois) < 1e-9,
    'antes=' + magRelAntes + ' depois=' + magRelDepois);
  const chi = anguloVetor(cmDepois.v1cm) - anguloVetor(cm.v1cm);
  verifica('CM: χ (ângulo de espalhamento) é finito e não-nulo', Number.isFinite(chi) && Math.abs(chi) > 1e-3, 'χ=' + chi);
}

// --------------------------------------------------------
// CAPÍTULO 11: Quique — e_medido=√(h_depois/h_antes) bate com e
// --------------------------------------------------------
{
  const h0 = 2.5, e = 0.8;
  const quiques = quicarAlturas(h0, e);
  verifica('Quique: gera ao menos um salto', quiques.length > 0);
  const erroMax = Math.max(...quiques.map((q) => Math.abs(q.eMedido - e)));
  verifica('Quique: e_medido bate com e ajustado (erro<1e-3)', erroMax < 1e-3, 'erroMax=' + erroMax);
  verifica('Quique: alturas decaem monotonicamente', quiques.every((q) => q.hDepois < q.hAntes));
  const vQueda = velocidadeQueda(5, 9.8);
  verifica('velocidadeQueda: v=√(2gh) (h=5m,g=9,8)', Math.abs(vQueda - Math.sqrt(2 * 9.8 * 5)) < 1e-9);
}

// --------------------------------------------------------
// CAPÍTULO 12: Pêndulo balístico — momento na colisão (e=0 exato),
// energia só na subida; v_medido reconstrói v_bala quando não excede
// ------------------------------------------------------------
{
  const mBala = 0.01, vBala = 300, mBloco = 2, g = 9.8, L = 1;
  const r = colisao1D(mBala, vBala, mBloco, 0, 0);
  const pend = penduloBalistico(mBala, vBala, mBloco, g, L);
  verifica('Pêndulo: V da colisão bate com colisao1D perfeitamente inelástica',
    Math.abs(pend.V - r.v1p) < 1e-12, 'V=' + pend.V + ' r.v1p=' + r.v1p);
  verifica('Pêndulo: momento m·v=(m+M)·V', Math.abs(mBala * vBala - (mBala + mBloco) * pend.V) < 1e-9);
  verifica('Pêndulo: v_medido reconstrói v_bala (erro<2%) quando não excede L',
    !pend.excedeu && Math.abs(pend.vMedido - vBala) / vBala < 0.02, 'vMedido=' + pend.vMedido);

  const pendForte = penduloBalistico(0.05, 1000, 0.5, g, L);
  verifica('Pêndulo: projétil forte demais sinaliza "excedeu" em vez de extrapolar h>L',
    pendForte.excedeu === true && pendForte.h <= L, 'h=' + pendForte.h);

  const vAtravessa = penduloAtravessa(0.01, 300, 80, 2);
  verifica('Pêndulo (atravessa): m(v_entra-v_saída)=M·V',
    Math.abs(0.01 * (300 - 80) - 2 * vAtravessa) < 1e-9, 'V=' + vAtravessa);
}

console.log(falhou ? '\nFALHOU' : '\nOK colisoes.test.mjs — todos os casos conferem (cap. 9 + sub-modos CM/quique/pêndulo)');
if (falhou) process.exit(1);
