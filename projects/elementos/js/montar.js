'use strict';

/* ============================================================ */
/* montar.js — Construtor de átomo do zero                      */
/* Adiciona prótons, nêutrons e elétrons; mostra o elemento,     */
/* isótopo, íon e camadas eletrônicas resultantes.               */
/* ============================================================ */

import { ELEMENTOS, camadas as camadasPorZ } from './data.js';

const estado = { p: 0, n: 0, e: 0 };

const el = (id) => document.getElementById(id);
const palcoTabela = el('palco');
const palcoMontar = el('palco-montar');
const painelTabela = el('aba-tabela-painel');
const painelMontar = el('aba-montar-painel');
const barraTabela = el('barra-tabela');
const btnAbas = document.querySelectorAll('#abas .ds-segment');

/* ---------------------------------------------------------- */
/* CAPÍTULO 01: TROCA DE ABA — Tabela e Montar são irmãs,       */
/* cada uma com seu próprio palco e painel (nunca dividem tela) */
/* ---------------------------------------------------------- */
btnAbas.forEach((b) => {
  b.addEventListener('click', () => {
    btnAbas.forEach((o) => { o.classList.remove('is-active'); o.setAttribute('aria-selected', 'false'); });
    b.classList.add('is-active');
    b.setAttribute('aria-selected', 'true');
    const montar = b.dataset.aba === 'montar';
    palcoTabela.hidden = montar;
    palcoMontar.hidden = !montar;
    painelTabela.hidden = montar;
    painelMontar.hidden = !montar;
    barraTabela.hidden = montar;
    if (montar) renderizar();
  });
});

/* ---------------------------------------------------------- */
/* CAPÍTULO 02: STEPPERS DE PARTÍCULAS                          */
/* ---------------------------------------------------------- */
function step(tipo, delta) {
  estado[tipo] = Math.max(0, Math.min(118, estado[tipo] + delta));
  renderizar();
}
el('mt-p-mais').addEventListener('click', () => step('p', 1));
el('mt-p-menos').addEventListener('click', () => step('p', -1));
el('mt-n-mais').addEventListener('click', () => step('n', 1));
el('mt-n-menos').addEventListener('click', () => step('n', -1));
el('mt-e-mais').addEventListener('click', () => step('e', 1));
el('mt-e-menos').addEventListener('click', () => step('e', -1));
el('mt-limpar').addEventListener('click', () => {
  estado.p = 0; estado.n = 0; estado.e = 0;
  el('mt-quarks').hidden = true;
  renderizar();
});

/* ---------------------------------------------------------- */
/* CAPÍTULO 03: RENDERIZAÇÃO DO NÚCLEO (empacotamento simples)  */
/* ---------------------------------------------------------- */
// Posições num empacotamento hexagonal aproximado, em espiral a partir do centro.
function posicoesNucleo(total) {
  const pos = [{ x: 0, y: 0 }];
  let anel = 1;
  while (pos.length < total) {
    const n = anel * 6;
    for (let i = 0; i < n && pos.length < total; i++) {
      const ang = (i / n) * Math.PI * 2;
      pos.push({ x: Math.cos(ang) * anel * 11, y: Math.sin(ang) * anel * 11 });
    }
    anel++;
  }
  return pos;
}

function renderNucleo() {
  const host = el('mt-nucleo');
  host.innerHTML = '';
  const total = estado.p + estado.n;
  if (!total) { host.style.setProperty('--n', 0); return; }
  const posicoes = posicoesNucleo(total);
  // Intercala prótons e nêutrons para um visual misturado, não dois blocos separados.
  const ordem = [];
  let ip = 0, iN = 0;
  while (ip < estado.p || iN < estado.n) {
    if (ip < estado.p) { ordem.push('p'); ip++; }
    if (iN < estado.n) { ordem.push('n'); iN++; }
  }
  ordem.forEach((tipo, i) => {
    const d = document.createElement('button');
    d.className = `mt-nucleon mt-${tipo}`;
    d.type = 'button';
    d.title = tipo === 'p' ? 'Próton: 2 quarks up + 1 quark down' : 'Nêutron: 1 quark up + 2 quarks down';
    d.style.setProperty('--x', `${posicoes[i].x}px`);
    d.style.setProperty('--y', `${posicoes[i].y}px`);
    d.addEventListener('click', () => mostrarQuarks(tipo));
    host.appendChild(d);
  });
}

function mostrarQuarks(tipo) {
  const box = el('mt-quarks');
  box.hidden = false;
  el('mt-q-up').textContent = tipo === 'p' ? '2' : '1';
  el('mt-q-down').textContent = tipo === 'p' ? '1' : '2';
  el('mt-sub-desc').textContent = tipo === 'p'
    ? 'Próton selecionado: carga +1 = 2×(+2/3) + 1×(−1/3).'
    : 'Nêutron selecionado: carga 0 = 1×(+2/3) + 2×(−1/3).';
}

/* ---------------------------------------------------------- */
/* CAPÍTULO 04: CAMADAS ELETRÔNICAS (modelo de Bohr)            */
/* ---------------------------------------------------------- */
function renderCamadas() {
  const host = el('mt-camadas');
  host.innerHTML = '';
  if (!estado.e) return;
  const cam = camadasPorZ(estado.e);   // reaproveita a regra de Aufbau já usada na ficha do elemento
  cam.forEach((qtd, n) => {
    if (!qtd) return;
    const raio = 26 + n * 22;
    const anel = document.createElement('div');
    anel.className = 'mt-anel';
    anel.style.setProperty('--r', `${raio}px`);
    host.appendChild(anel);
    for (let i = 0; i < qtd; i++) {
      const angGraus = (i / qtd) * 360 - 90;
      const eSpan = document.createElement('span');
      eSpan.className = 'mt-eletron';
      eSpan.style.setProperty('--r', `${raio}px`);
      eSpan.style.setProperty('--ang', `${angGraus}deg`);
      eSpan.style.setProperty('--dur', `${6 + n * 2}s`);
      host.appendChild(eSpan);
    }
  });
}

/* ---------------------------------------------------------- */
/* CAPÍTULO 05: IDENTIDADE DO ÁTOMO (elemento, massa, carga)    */
/* ---------------------------------------------------------- */
function renderizar() {
  el('mt-p-val').textContent = estado.p;
  el('mt-n-val').textContent = estado.n;
  el('mt-e-val').textContent = estado.e;

  renderNucleo();
  renderCamadas();

  const carga = estado.p - estado.e;
  const massa = estado.p + estado.n;
  const elemento = estado.p >= 1 && estado.p <= 118 ? ELEMENTOS[estado.p - 1] : null;

  el('mt-info-massa').textContent = massa || '0';
  el('mt-info-carga').textContent = carga > 0 ? `+${carga}` : String(carga);

  if (!elemento) {
    el('mt-simbolo').textContent = '—';
    el('mt-nome').textContent = estado.p === 0 ? 'Adicione prótons' : 'Z fora da tabela';
    el('mt-info-elemento').textContent = '—';
    el('mt-info-conf').textContent = '';
    return;
  }

  const sufixoIon = carga === 0 ? '' : carga > 0 ? ` · cátion ${carga > 1 ? carga + '+' : '+'}` : ` · ânion ${Math.abs(carga) > 1 ? Math.abs(carga) + '−' : '−'}`;
  el('mt-simbolo').textContent = elemento.simbolo;
  el('mt-nome').textContent = `${elemento.nome}${massa ? ' · massa ' + massa : ''}${sufixoIon}`;
  el('mt-info-elemento').textContent = `${elemento.nome} (${elemento.simbolo}), Z = ${elemento.Z}`;
  el('mt-info-conf').textContent = estado.e ? `${estado.e} e⁻ distribuídos: ${camadasPorZ(estado.e).join('-')}` : '';
}

renderizar();
