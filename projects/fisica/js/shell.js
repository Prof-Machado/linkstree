// ============================================================
// FÍSICA — Mecânica · Shell de módulos
// Troca de aba na subbarra: Linha (hardcoded) ou um dos 6 módulos
// isolados (montar/destruir via import dinâmico), nunca os dois
// rodando ao mesmo tempo.
// ============================================================
'use strict';

const CAMINHOS = {
  'projetil-circular': './modulos/projetil-circular.js',
  forcas: './modulos/forcas.js',
  'plano-atrito-mola': './modulos/plano-atrito-mola.js',
  'montanha-russa': './modulos/montanha-russa.js',
  'momento-foguete': './modulos/momento-foguete.js',
  colisoes: './modulos/colisoes.js',
};

const palcoGenerico = document.getElementById('palcoGenerico');
const botoes = Array.from(document.querySelectorAll('#moduloTabs .ds-segment'));

let moduloAtivo = 'linha';
let instanciaAtiva = null; // { destruir() } do módulo isolado em cena

async function trocarPara(nome) {
  if (nome === moduloAtivo) return;

  if (instanciaAtiva) { instanciaAtiva.destruir(); instanciaAtiva = null; }

  if (moduloAtivo === 'linha') {
    window.LinhaApp.desativar();
  } else {
    palcoGenerico.style.display = 'none';
    palcoGenerico.innerHTML = '';
  }

  moduloAtivo = nome;

  if (nome === 'linha') {
    window.LinhaApp.ativar();
  } else {
    palcoGenerico.style.display = '';
    const mod = await import(CAMINHOS[nome]);
    instanciaAtiva = mod.montar(palcoGenerico, {});
  }

  botoes.forEach((b) => {
    const ativo = b.dataset.modulo === nome;
    b.classList.toggle('is-active', ativo);
    b.setAttribute('aria-selected', String(ativo));
  });
}

botoes.forEach((b) => b.addEventListener('click', () => trocarPara(b.dataset.modulo)));
