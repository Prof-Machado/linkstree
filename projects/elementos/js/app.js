/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* app.js — ELEMENTOS: cena 3D, câmera, cores, painel e teclado  */
/* ============================================================ */
/*
 * 3D só com CSS: cada elemento é um <button> com translate3d/rotate
 * dentro de um "mundo" preserve-3d. A câmera é a transformação do
 * mundo (zoom · inclinação · giro · alvo). Transições: rAF, 1,2 s,
 * escalonadas por Z. Nada é lido do layout durante a animação.
 */

'use strict';

import { ELEMENTOS, CATEGORIAS, estado } from './data.js';
import { LAYOUTS, ROTULOS_BLOCOS } from './layouts.js';
import { Bohr } from './atom.js';
import { desenharOrbitais } from './orbitais.js';

// ================================================================
// CAPÍTULO 01: ESTADO E CONSTANTES
// ================================================================
const $ = (id) => document.getElementById(id);
const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOVEL = matchMedia('(max-width: 860px)');   // painel abaixo do palco: a ficha vira bottom sheet

// As cores moram nos tokens do style.css (CAPÍTULO 00); aqui só a referência
const tokens = (pre, chaves) => Object.fromEntries(chaves.map((k) => [k, `var(--${pre}-${k})`]));
const COR_CAT = tokens('cat', Object.keys(CATEGORIAS));
const COR_BLOCO = tokens('bloco', ['s', 'p', 'd', 'f']);
const COR_EST = {
  solido: 'var(--state-solid)', liquido: 'var(--state-liquid)',
  gasoso: 'var(--state-gas)', desconhecido: 'var(--state-none)',
};
const NOME_EST = { solido: 'Sólido', liquido: 'Líquido', gasoso: 'Gás', desconhecido: 'Sem dado' };

const PROPS = {
  massa: { nome: 'Massa atômica', un: 'u', v: (e) => e.massaNum },
  en: { nome: 'Eletronegatividade', un: '', v: (e) => e.en },
  fusao: { nome: 'Ponto de fusão', un: 'K', v: (e) => e.fusao },
  ebulicao: { nome: 'Ponto de ebulição', un: 'K', v: (e) => e.ebulicao },
  densidade: { nome: 'Densidade', un: 'g/cm³', v: (e) => (e.densidade === null ? null : e.gas ? e.densidade / 1000 : e.densidade) },
  ano: { nome: 'Ano de descoberta', un: '', v: (e) => (e.ano === null ? 1600 : e.ano), semLog: true }, // Antiguidade no piso
  ie1: { nome: '1ª energia de ionização', un: 'kJ/mol', v: (e) => e.ie1 },
  rcov: { nome: 'Raio covalente', un: 'pm', v: (e) => e.rcov },
  ea: { nome: 'Afinidade eletrônica', un: 'kJ/mol', v: (e) => e.ea },
};

const H_MAX = 150;                 // altura máxima da coluna (px)
const H_SEM = 4;                   // coluna sem dado
const DUR = 0.85, ESCALA_Z = 0.35; // cada peça anda 0,85 s; atraso até 0,35 s por Z

const S = {
  layout: 0, cor: 'cat', prop: 'massa', log: false, T: 298,
  filtro: null, sel: null, girar: false, guia: null,
};

const palco = $('palco'), cena = $('cena'), mundo = $('mundo');
const fmt = (v, d = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: d, useGrouping: false });


// ================================================================
// CAPÍTULO 02: PEÇAS
// ================================================================
const pecas = ELEMENTOS.map((e) => {
  const b = document.createElement('button');
  b.className = 'el';
  b.type = 'button';
  b.tabIndex = -1;
  b.dataset.z = e.Z;
  b.setAttribute('aria-label', `${e.nome}, ${e.simbolo}, número ${e.Z}`);
  b.innerHTML =
    `<span class="frente" aria-hidden="true"><span class="el-z">${e.Z}</span><span class="el-s">${e.simbolo}</span>` +
    `<span class="el-n">${e.nome}</span><span class="el-m">${e.massa.replace('.', ',')}</span></span>` +
    `<span class="verso"></span><span class="lado lado-b"></span><span class="lado lado-t"></span>` +
    `<span class="lado lado-r"></span><span class="lado lado-l"></span>`;
  mundo.appendChild(b);
  const lados = [...b.querySelectorAll('.lado')];
  return { e, b, lados, cur: { x: 0, y: 0, z: 0, rx: 0, ry: 0, h: 0 }, de: null, para: null, atraso: 0 };
});
pecas[0].b.tabIndex = 0;

// Rótulos das camadas do layout Blocos
for (const r of ROTULOS_BLOCOS) {
  const d = document.createElement('div');
  d.className = 'camada';
  d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `${r.bl}<small>${r.txt}</small>`;
  d.style.transform = `translate3d(${r.x}px, ${r.y}px, ${r.z}px)`;
  mundo.appendChild(d);
}

function escrever(p) {
  const c = p.cur;
  p.b.style.transform = `translate3d(${c.x}px, ${c.y}px, ${c.z}px) rotateY(${c.ry}deg) rotateX(${c.rx}deg)`;
  if (p.hEscrito !== c.h) {
    p.hEscrito = c.h;
    const k = Math.max(c.h, 0.001) / 100;
    p.lados[0].style.transform = `rotateX(-90deg) scaleY(${k})`;
    p.lados[1].style.transform = `rotateX(90deg) scaleY(${k})`;
    p.lados[2].style.transform = `rotateY(90deg) scaleX(${k})`;
    p.lados[3].style.transform = `rotateY(-90deg) scaleX(${k})`;
  }
}


// ================================================================
// CAPÍTULO 03: PROPRIEDADE → ALTURA E COR
// ================================================================
function faixa() {
  const P = PROPS[S.prop];
  const vs = ELEMENTOS.map(P.v).filter((v) => v !== null && v > 0);
  return { min: Math.min(...vs), max: Math.max(...vs), log: S.log && !P.semLog };
}

/** Fração 0..1 da propriedade (null sem dado). */
function fracao(e, f) {
  const v = PROPS[S.prop].v(e);
  if (v === null) return null;
  if (f.log) return (Math.log(v) - Math.log(f.min)) / (Math.log(f.max) - Math.log(f.min));
  return (v - f.min) / (f.max - f.min);
}

// Escala sequencial dos tokens --esc-0 → --esc-1 → --esc-2 (ardósia → aço → gelo)
function seq(t) {
  const u = Math.min(1, Math.max(0, t)) * 2;
  const i = Math.min(1, Math.floor(u)), k = u - i;
  return `color-mix(in srgb, var(--esc-${i + 1}) ${(k * 100).toFixed(1)}%, var(--esc-${i}))`;
}

function chaveFiltro(e) {
  if (S.cor === 'bloco') return e.bloco;
  if (S.cor === 'estado') return estado(e, S.T);
  return e.cat;
}

function pintar() {
  const f = faixa();
  let vis = 0;
  mundo.classList.toggle('por-estado', S.cor === 'estado');
  for (const p of pecas) {
    const e = p.e;
    const t = fracao(e, f);
    const est = estado(e, S.T);
    p.t = t;
    const cor = S.cor === 'cat' ? COR_CAT[e.cat]
      : S.cor === 'bloco' ? COR_BLOCO[e.bloco]
      : S.cor === 'estado' ? COR_EST[est]
      : t === null ? 'var(--sem-dado)' : seq(t);
    p.b.style.setProperty('--c', cor);
    p.b.style.setProperty('--st', COR_EST[est]);
    if (p.est !== est) {
      // virou líquido com o termômetro: a face ondula uma vez
      if (p.est && est === 'liquido' && !QUIETO) p.b.classList.add('ondula');
      p.est = p.b.dataset.est = est;
    }
    p.b.classList.toggle('sem-dado', t === null && (S.layout === 1 || S.cor === 'prop'));
    const fora = S.filtro !== null && chaveFiltro(e) !== S.filtro;
    p.b.classList.toggle('is-off', fora);
    if (!fora) vis++;
  }
  $('s-vis').textContent = `${vis} visíveis`;
  const P = PROPS[S.prop];
  const un = P.un ? ' ' + P.un : '';
  const rot = (v) => (v < 1 ? v.toLocaleString('pt-BR', { maximumSignificantDigits: 3 }) : fmt(v, 2)) + un;
  $('esc-min').textContent = S.prop === 'ano' ? 'Antiguidade' : rot(f.min);
  $('esc-max').textContent = (S.prop === 'ano' ? f.max : rot(f.max)) + (f.log ? ' · log' : '');
  $('s-prop').textContent = P.nome;
  contarEstados();
}

function contarEstados() {
  const c = { solido: 0, liquido: 0, gasoso: 0, desconhecido: 0 };
  for (const e of ELEMENTOS) c[estado(e, S.T)]++;
  for (const k in c) $('n-' + k).textContent = c[k];
  // invariante na tela: sólidos + líquidos + gases + sem dado = 118
  const soma = c.solido + c.liquido + c.gasoso + c.desconhecido;
  const s = $('soma');
  s.textContent = `${soma} = ${c.solido} + ${c.liquido} + ${c.gasoso} + ${c.desconhecido}`;
  s.className = 'ds-pill ' + (soma === ELEMENTOS.length ? 'is-ok' : 'is-error');
  s.title = 'Sólidos + líquidos + gases + sem dado';
}


// ================================================================
// CAPÍTULO 04: TRANSIÇÃO ENTRE LAYOUTS (rAF, escalonada por Z)
// ================================================================
let anim = null;   // { t0, dur }

function alvo(p) {
  const a = { ...LAYOUTS[S.layout].alvo(p.e), h: 0 };
  if (S.layout === 1) {
    a.h = p.t === null ? H_SEM : 8 + p.t * (H_MAX - 8);
    a.z = a.h;                     // a peça é o topo da coluna
  }
  return a;
}

const giro = (de, para) => de + ((((para - de) % 360) + 540) % 360) - 180; // caminho curto

function transitar({ dur = DUR, escala = ESCALA_Z } = {}) {
  for (const p of pecas) {
    p.de = p.cur;                 // cur === de até a peça começar a andar
    p.final = alvo(p);            // valor exato, sem resíduo de ponto flutuante
    p.para = { ...p.final, ry: giro(p.de.ry, p.final.ry), rx: giro(p.de.rx, p.final.rx) };
    p.atraso = ((p.e.Z - 1) / 117) * escala;
  }
  mundo.classList.toggle('is-relevo', S.layout === 1 || pecas.some((p) => p.cur.h > 0));
  if (QUIETO) {
    for (const p of pecas) { p.cur = p.final; escrever(p); }
    fimTransicao();
    return;
  }
  anim = { t0: performance.now(), dur: dur + escala, durPeca: dur };
  mundo.classList.add('is-anim');
}

function fimTransicao() {
  anim = null;
  mundo.classList.remove('is-anim');
  mundo.classList.toggle('is-relevo', S.layout === 1);
}

const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function passoAnim(agora) {
  const s = (agora - anim.t0) / 1000;
  const durPeca = anim.durPeca;
  for (const p of pecas) {
    const u = (s - p.atraso) / durPeca;
    if (u <= 0 && p.cur === p.de) continue;
    if (u >= 1) {
      if (p.cur === p.final) continue;
      p.cur = p.final;                      // fim exato: sem resíduo de 1e-14 nos ângulos
    } else {
      const k = suave(Math.max(0, u));
      const c = p.cur === p.de ? (p.cur = { ...p.de }) : p.cur, a = p.de, b = p.para;
      for (const key of ['x', 'y', 'z', 'rx', 'ry', 'h']) c[key] = a[key] + (b[key] - a[key]) * k;
    }
    escrever(p);
  }
  if (s >= anim.dur) fimTransicao();
}


// ================================================================
// CAPÍTULO 05: CÂMERA (arrastar gira, roda e pinça fazem zoom)
// ================================================================
const cam = { pitch: 0, yaw: 0, zoom: 0.6, tx: 0, ty: 0, tz: 0, oy: 0 };  // oy: desvio de tela (px) acima do bottom sheet
const meta = { ...cam };
let zoomUsuario = 1;
let caixa = { w: 1, h: 1 };

function enquadrar() {
  const c = LAYOUTS[S.layout].camera;
  caixa = { w: palco.clientWidth, h: palco.clientHeight };
  meta.zoom = Math.min(caixa.w / c.w, caixa.h / c.h) * zoomUsuario;
}

function cameraDoLayout() {
  const c = LAYOUTS[S.layout].camera;
  zoomUsuario = 1;
  Object.assign(meta, { pitch: c.pitch, yaw: c.yaw, tx: c.tx || 0, ty: 0, tz: 0 });
  meta.yaw = giro(cam.yaw, c.yaw);
  enquadrar();
}

/** Voa até uma peça: centra, aproxima e (na espiral/esfera) vira de frente. */
function voar(p) {
  const a = p.para || alvo(p);
  Object.assign(meta, { tx: a.x, ty: a.y, tz: a.z });
  if (S.layout === 2 || S.layout === 3) {
    meta.yaw = giro(cam.yaw, -a.ry);
    meta.pitch = -a.rx;
    S.girar = false; botaoGirar();
  }
  zoomUsuario = Math.max(zoomUsuario, 2.2);
  enquadrar();
}

function camEscrever() {
  mundo.style.transform =
    `translateY(${cam.oy}px) scale3d(${cam.zoom}, ${cam.zoom}, ${cam.zoom}) rotateX(${cam.pitch}deg) rotateY(${cam.yaw}deg) ` +
    `translate3d(${-cam.tx}px, ${-cam.ty}px, ${-cam.tz}px)`;
}

// Arrastar, roda e pinça
const ponteiros = new Map();
let arraste = null;        // { x, y, moveu }
let pinca = null;          // distância inicial e zoom inicial

cena.addEventListener('pointerdown', (ev) => {
  ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (ponteiros.size === 1) arraste = { x: ev.clientX, y: ev.clientY, moveu: false, id: ev.pointerId };
  if (ponteiros.size === 2) {
    const [a, b] = [...ponteiros.values()];
    pinca = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoomUsuario };
  }
});
cena.addEventListener('pointermove', (ev) => {
  if (!ponteiros.has(ev.pointerId)) {
    return;
  }
  ponteiros.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
  if (pinca && ponteiros.size === 2) {
    const [a, b] = [...ponteiros.values()];
    zoomUsuario = Math.min(6, Math.max(0.4, pinca.z * Math.hypot(a.x - b.x, a.y - b.y) / pinca.d));
    enquadrar();
    return;
  }
  if (!arraste) return;
  const dx = ev.clientX - arraste.x, dy = ev.clientY - arraste.y;
  if (!arraste.moveu && Math.hypot(dx, dy) < 5) return;
  if (!arraste.moveu) {
    arraste.moveu = true;
    cena.setPointerCapture(ev.pointerId);  // só depois do limiar: o clique na peça continua valendo
    cena.classList.add('is-arrastando');
    esconderDica();
  }
  arraste.x = ev.clientX; arraste.y = ev.clientY;
  meta.yaw += dx * 0.3;
  meta.pitch = Math.max(-88, Math.min(88, meta.pitch - dy * 0.3));
  if (QUIETO) Object.assign(cam, { yaw: meta.yaw, pitch: meta.pitch });
});
function soltar(ev) {
  ponteiros.delete(ev.pointerId);
  if (ponteiros.size < 2) pinca = null;
  if (arraste && arraste.id === ev.pointerId) {
    if (arraste.moveu) { S.arrastouAgora = performance.now(); }
    arraste = null;
    cena.classList.remove('is-arrastando');
  }
}
cena.addEventListener('pointerup', soltar);
cena.addEventListener('pointercancel', soltar);
cena.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  zoomUsuario = Math.min(6, Math.max(0.4, zoomUsuario * Math.exp(-ev.deltaY * 0.0015)));
  enquadrar();
  esconderDica();
}, { passive: false });

new ResizeObserver(() => enquadrar()).observe(palco);

function esconderDica() { $('dica').style.opacity = '0'; }


// ================================================================
// CAPÍTULO 06: LAÇO PRINCIPAL
// ================================================================
let anterior = performance.now();
function quadro(agora) {
  const dt = Math.min(0.05, (agora - anterior) / 1000);
  anterior = agora;
  if (!document.hidden) {
    if (anim) passoAnim(agora);
    if (S.girar && !arraste) meta.yaw += dt * (S.layout === 2 ? 9 : 14);
    // aproximação exponencial: câmera macia sem molas
    const k = QUIETO ? 1 : 1 - Math.exp(-dt * 7);
    let mudou = false;
    for (const key in cam) {
      const d = meta[key] - cam[key];
      if (Math.abs(d) > 1e-4) { cam[key] += d * k; mudou = true; }
    }
    if (mudou) camEscrever();
  }
  requestAnimationFrame(quadro);
}


// ================================================================
// CAPÍTULO 07: SELEÇÃO E FICHA
// ================================================================
const bohr = new Bohr($('bohr'));
const K2C = (k) => fmt(k - 273.15, 1);

function selecionar(Z, { voo = false, foco = false } = {}) {
  const ant = S.sel && pecas[S.sel - 1];
  if (ant) { ant.b.classList.remove('is-sel'); ant.b.tabIndex = -1; }
  pecas.forEach((p) => { if (p.b.tabIndex === 0) p.b.tabIndex = -1; });
  S.sel = Z;
  const p = pecas[Z - 1];
  p.b.classList.add('is-sel');
  p.b.tabIndex = 0;
  if (foco) p.b.focus({ preventScroll: true });
  if (voo) voar(p);
  ficha(p.e);
  abrirFolha();
}

// ---------- Bottom sheet (só no celular) ----------
const detalhe = $('detalhe');
function abrirFolha() {
  detalhe.classList.add('is-aberta');
  meta.oy = MOVEL.matches ? -palco.clientHeight * 0.2 : 0;   // a peça fica acima da folha
  if (MOVEL.matches && scrollY > 0) scrollTo({ top: 0, behavior: QUIETO ? 'auto' : 'smooth' });
}

// Arrastar a alça ou o topo da ficha para baixo fecha (limiar de 80 px)
let puxa = null;
detalhe.addEventListener('pointerdown', (ev) => {
  if (!MOVEL.matches || ev.target.closest('button') || !ev.target.closest('.alca, .ficha-topo')) return;
  puxa = { y: ev.clientY, dy: 0, id: ev.pointerId };
  detalhe.setPointerCapture(ev.pointerId);
  detalhe.classList.add('is-puxando');
});
detalhe.addEventListener('pointermove', (ev) => {
  if (!puxa || ev.pointerId !== puxa.id) return;
  puxa.dy = Math.max(0, ev.clientY - puxa.y);
  detalhe.style.setProperty('--puxa', puxa.dy + 'px');
});
function soltarFolha(ev) {
  if (!puxa || ev.pointerId !== puxa.id) return;
  const fecha = puxa.dy > 80;
  puxa = null;
  detalhe.classList.remove('is-puxando');
  detalhe.style.removeProperty('--puxa');
  if (fecha) fecharFicha();
}
detalhe.addEventListener('pointerup', soltarFolha);
detalhe.addEventListener('pointercancel', soltarFolha);

// Linha opcional da ficha: esconde quando não há dado verificado (melhor faltar que inventar)
function linha(idRow, valor, texto) {
  const row = $(idRow);
  row.hidden = valor === null;
  if (valor !== null) row.querySelector('.lab-val').textContent = texto();
}

function ficha(e) {
  $('vazio').hidden = true;
  $('ficha').hidden = false;
  const box = $('detalhe');
  box.style.setProperty('--c', COR_CAT[e.cat]);
  $('f-simbolo').textContent = e.simbolo;
  $('f-nome').textContent = e.nome;
  $('f-z').textContent = `Z = ${e.Z} · ${e.massa.replace('.', ',')} u`;
  $('f-cat').textContent = CATEGORIAS[e.cat];
  $('f-conf').textContent = e.Z >= 110 ? `${e.config} (prevista)` : e.config;
  $('f-cam').textContent = e.camadas.join(', ');
  $('f-pos').textContent = `${e.grupo ?? '—'} · ${e.periodo} · ${e.bloco}`;
  $('f-en').textContent = e.en === null ? '—' : fmt(e.en);
  // Raio covalente, ionização e afinidade: só mostra a linha quando há valor medido confiável
  linha('f-rcov-row', e.rcov, () => `${fmt(e.rcov, 0)} pm`);
  linha('f-ie-row', e.ie1, () => `${fmt(e.ie1, 1)} kJ/mol`);
  linha('f-ea-row', e.ea, () => `${fmt(e.ea, 1)} kJ/mol`);
  linha('f-meia-row', e.instavel ? e.meiaVida : null, () => e.meiaVida);
  const kc = (k) => (k === null ? '—' : `${fmt(k)} K · ${K2C(k)} °C`);
  $('f-fus-k').textContent = 'Fusão';
  $('f-ebu-k').textContent = e.sublima ? 'Sublimação' : 'Ebulição';
  $('f-fus').textContent = e.Z === 2 ? 'não solidifica a 1 atm' : e.sublima ? '— (sublima)' : kc(e.fusao);
  $('f-ebu').textContent = kc(e.ebulicao);
  $('f-den').textContent = e.densidade === null ? '—' : `${fmt(e.densidade, 4)} ${e.gas ? 'g/L' : 'g/cm³'}`;
  $('f-ano').textContent = e.ano === null ? 'Antiguidade' : e.ano;
  $('f-est-k').textContent = `Estado a ${S.T} K`;
  $('f-est').textContent = NOME_EST[estado(e, S.T)];
  bohr.mostrar(e.Z, e.camadas);
  const { soma, ok } = desenharOrbitais($('orbitais'), e.Z);
  const pill = $('orb-soma');
  pill.textContent = `Σ elétrons = ${soma} (Z = ${e.Z})`;
  pill.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-error');
  console.assert(ok, `orbitais de ${e.simbolo} não somam Z`);
}

function fecharFicha() {
  if (S.sel) pecas[S.sel - 1].b.classList.remove('is-sel');
  S.sel = null;
  $('vazio').hidden = false;
  $('ficha').hidden = true;
  detalhe.classList.remove('is-aberta');
  meta.oy = 0;
  bohr.parar();
  cameraDoLayout();
}

mundo.addEventListener('click', (ev) => {
  const b = ev.target.closest('.el');
  if (!b) return;
  if (S.arrastouAgora && performance.now() - S.arrastouAgora < 80) return;
  selecionar(+b.dataset.z, { voo: MOVEL.matches });   // no celular a câmera voa até a peça, como na busca
  esconderDica();
});
mundo.addEventListener('animationend', (ev) => ev.target.closest('.el')?.classList.remove('ondula'));
$('fechar').addEventListener('click', fecharFicha);

// Guias de hover: mesmo grupo e mesmo período
mundo.addEventListener('pointerover', (ev) => {
  const b = ev.target.closest('.el');
  if (!b || arraste?.moveu) return;
  const e = ELEMENTOS[b.dataset.z - 1];
  const chave = e.grupo + '|' + e.periodo;
  if (S.guia === chave) return;
  S.guia = chave;
  for (const p of pecas) {
    p.b.classList.toggle('is-guia', p.e !== e && ((e.grupo !== null && p.e.grupo === e.grupo) || p.e.periodo === e.periodo));
  }
});
mundo.addEventListener('pointerleave', () => {
  S.guia = null;
  for (const p of pecas) p.b.classList.remove('is-guia');
});


// ================================================================
// CAPÍTULO 08: CONTROLES DO PAINEL E DA BARRA
// ================================================================
function trocarLayout(i) {
  if (i === S.layout && !anim) return;
  S.layout = i;
  document.querySelectorAll('#layouts .ds-segment').forEach((b, j) => {
    b.classList.toggle('is-active', j === i);
    b.setAttribute('aria-selected', j === i);
  });
  $('s-layout').textContent = LAYOUTS[i].nome;
  mundo.classList.toggle('is-blocos', i === 4);
  if (i === 1 && S.cor === 'cat') trocarCor('prop');
  if (i === 2 && !S.girar && !QUIETO) { S.girar = true; botaoGirar(); }
  pintar();
  transitar();
  cameraDoLayout();
  if (S.sel) voar(pecas[S.sel - 1]);
}
document.querySelectorAll('#layouts .ds-segment').forEach((b) =>
  b.addEventListener('click', () => trocarLayout(+b.dataset.layout)));

function botaoGirar() {
  const g = $('girar');
  g.textContent = S.girar ? 'Parar' : 'Girar';
  g.classList.toggle('is-on', S.girar);
  g.setAttribute('aria-pressed', S.girar);
}
$('girar').addEventListener('click', () => { S.girar = !S.girar; botaoGirar(); });

function trocarCor(c) {
  S.cor = c;
  S.filtro = null;
  document.querySelectorAll('#cor-por .ds-segment').forEach((b) => {
    const on = b.dataset.cor === c;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-checked', on);
  });
  legenda();
  pintar();
}
document.querySelectorAll('#cor-por .ds-segment').forEach((b) =>
  b.addEventListener('click', () => trocarCor(b.dataset.cor)));

function legenda() {
  const L = $('legenda');
  const itens = S.cor === 'bloco' ? Object.entries(COR_BLOCO).map(([k, c]) => [k, 'Bloco ' + k, c])
    : S.cor === 'estado' ? Object.entries(COR_EST).map(([k, c]) => [k, NOME_EST[k], c])
    : Object.entries(COR_CAT).map(([k, c]) => [k, CATEGORIAS[k], c]);
  $('leg-titulo').textContent = S.cor === 'bloco' ? 'Blocos' : S.cor === 'estado' ? 'Estados' : 'Categorias';
  L.innerHTML = '';
  L.classList.toggle('tem-filtro', S.filtro !== null);
  for (const [k, nome, c] of itens) {
    const b = document.createElement('button');
    b.className = 'lab-chip' + (S.filtro === k ? ' is-on' : '');
    b.style.setProperty('--c', c);
    b.textContent = nome;
    b.setAttribute('aria-pressed', S.filtro === k);
    b.addEventListener('click', () => {
      S.filtro = S.filtro === k ? null : k;
      legenda();
      pintar();
    });
    L.appendChild(b);
  }
}

$('prop').addEventListener('change', (ev) => {
  S.prop = ev.target.value;
  $('log').disabled = !!PROPS[S.prop].semLog;
  pintar();
  if (S.layout === 1) transitar({ dur: 0.7, escala: 0.25 });
});
$('log').addEventListener('change', (ev) => {
  S.log = ev.target.checked;
  pintar();
  if (S.layout === 1) transitar({ dur: 0.7, escala: 0.25 });
});

let pintura = 0;
$('temp').addEventListener('input', (ev) => {
  S.T = +ev.target.value;
  $('temp-out').textContent = `${S.T} K · ${K2C(S.T)} °C`;
  $('s-temp').textContent = `${S.T} K`;
  if (S.cor !== 'estado') trocarCor('estado');
  cancelAnimationFrame(pintura);
  pintura = requestAnimationFrame(() => {
    pintar();
    if (S.filtro) legenda();
    if (S.sel) {
      $('f-est-k').textContent = `Estado a ${S.T} K`;
      $('f-est').textContent = NOME_EST[estado(pecas[S.sel - 1].e, S.T)];
    }
  });
});


// ================================================================
// CAPÍTULO 09: BUSCA
// ================================================================
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function buscar(q) {
  q = norm(q);
  if (!q) return null;
  if (/^\d+$/.test(q)) return ELEMENTOS[+q - 1] || null;
  return ELEMENTOS.find((e) => norm(e.simbolo) === q)
    || ELEMENTOS.find((e) => norm(e.nome).startsWith(q))
    || ELEMENTOS.find((e) => norm(e.nome).includes(q))
    || null;
}

let achado = null;
$('busca').addEventListener('input', (ev) => {
  const e = buscar(ev.target.value);
  if (achado) achado.b.classList.remove('is-achado');
  achado = e && pecas[e.Z - 1];
  if (achado) achado.b.classList.add('is-achado');
  $('busca-msg').textContent = !ev.target.value.trim() ? ''
    : e ? `${e.nome} · ${e.simbolo} · Z ${e.Z} — Enter abre` : 'Nenhum elemento';
});
$('busca').addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter') {
    const e = buscar(ev.target.value);
    if (e) { selecionar(e.Z, { voo: true, foco: true }); esconderDica(); }
  } else if (ev.key === 'Escape') {
    ev.target.blur();
  }
});


// ================================================================
// CAPÍTULO 10: TECLADO
// ================================================================
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Vizinho na tabela desenhada: mais perto na direção, pouco desvio lateral. */
function vizinho(e, [dx, dy]) {
  let melhor = null, nota = Infinity;
  for (const o of ELEMENTOS) {
    const ax = o.col - e.col, ay = o.lin - e.lin;
    const frente = dx ? ax * dx : ay * dy;
    const lado = dx ? Math.abs(ay) : Math.abs(ax);
    if (frente <= 0) continue;
    const n = frente + lado * 3;
    if (n < nota) { nota = n; melhor = o; }
  }
  return melhor;
}

document.addEventListener('keydown', (ev) => {
  const t = ev.target instanceof Element ? ev.target : document.body;
  const digitando = t.matches('input[type="search"], input[type="text"], select');
  if (digitando || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key >= '1' && ev.key <= '5' && !t.matches('input')) {
    trocarLayout(+ev.key - 1);
  } else if (ev.key === '/') {
    ev.preventDefault();
    $('busca').focus();
    $('busca').select();
  } else if (ev.key === 'Escape') {
    if (S.sel) fecharFicha();
  } else if (DIR[ev.key] && (t.classList.contains('el') || t === document.body)) {
    ev.preventDefault();
    const atual = ELEMENTOS[(S.sel || 1) - 1];
    const v = S.sel ? vizinho(atual, DIR[ev.key]) : atual;
    if (v) selecionar(v.Z, { foco: true, voo: zoomUsuario > 1.2 });
  } else if ((ev.key === 'Enter' || ev.key === ' ') && t.classList.contains('el')) {
    // o próprio <button> dispara click; nada a fazer
  }
});


// ================================================================
// CAPÍTULO 11: ABERTURA (cascata até a Tabela)
// ================================================================
function abrir() {
  legenda();
  pintar();
  enquadrar();
  cam.zoom = meta.zoom;
  camEscrever();
  if (!QUIETO) {
    // ponto de partida: uma nuvem larga atrás e em volta do palco
    for (const p of pecas) {
      const a = Math.random() * Math.PI * 2, r = 700 + Math.random() * 900;
      p.cur = {
        x: Math.cos(a) * r, y: (Math.random() - 0.5) * 1100, z: -600 - Math.random() * 1600,
        rx: (Math.random() - 0.5) * 300, ry: (Math.random() - 0.5) * 300, h: 0,
      };
      escrever(p);
    }
    transitar({ dur: 1.05, escala: 0.45 });
  } else {
    transitar();
  }
  requestAnimationFrame(quadro);
}
abrir();

// Invariante: a contagem de estados fecha em 118
console.assert(['solido', 'liquido', 'gasoso', 'desconhecido']
  .reduce((s, k) => s + +$('n-' + k).textContent, 0) === 118, 'estados não somam 118');

