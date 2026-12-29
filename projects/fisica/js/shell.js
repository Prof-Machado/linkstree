// ============================================================
// FÍSICA — Mecânica · Shell de módulos
// Troca de aba na subbarra: cada capítulo é um módulo isolado
// (montar/destruir via import dinâmico), nunca dois rodando ao
// mesmo tempo.
// ============================================================
'use strict';

const CAMINHOS = {
  linha: './modulos/linha.js',
  'introducao-fermi': './modulos/introducao-fermi.js',
  'vetores-referenciais': './modulos/vetores-referenciais.js',
  'projetil-circular': './modulos/projetil-circular.js',
  forcas: './modulos/forcas.js',
  impacto: './modulos/impacto.js',
  'queda-arrasto': './modulos/queda-arrasto.js',
  'plano-atrito-mola': './modulos/plano-atrito-mola.js',
  trabalho: './modulos/trabalho.js',
  'energia-potencial': './modulos/energia-potencial.js',
  'montanha-russa': './modulos/montanha-russa.js',
  'momento-foguete': './modulos/momento-foguete.js',
  colisoes: './modulos/colisoes.js',
  gravitacao: './modulos/gravitacao.js',
  rotacoes: './modulos/rotacoes.js',
  'corpos-rigidos': './modulos/corpos-rigidos.js',
  'forcas-inercia': './modulos/forcas-inercia.js',
};

const palcoGenerico = document.getElementById('palcoGenerico');
const botoes = Array.from(document.querySelectorAll('#moduloTabs .ds-segment'));

let moduloAtivo = null;
let instanciaAtiva = null; // { destruir() } do módulo isolado em cena

async function trocarPara(nome) {
  if (nome === moduloAtivo) return;

  if (instanciaAtiva) { instanciaAtiva.destruir(); instanciaAtiva = null; }

  moduloAtivo = nome;
  const mod = await import(CAMINHOS[nome]);
  instanciaAtiva = mod.montar(palcoGenerico, {});

  botoes.forEach((b) => {
    const ativo = b.dataset.modulo === nome;
    b.classList.toggle('is-active', ativo);
    b.setAttribute('aria-selected', String(ativo));
  });
}

botoes.forEach((b) => b.addEventListener('click', () => trocarPara(b.dataset.modulo)));

const inicial = botoes.find((b) => b.classList.contains('is-active'));
trocarPara(inicial ? inicial.dataset.modulo : 'linha');
