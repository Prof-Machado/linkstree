/* ============================================================ */
/* painel-simulacao.test.mjs — Autotestes do registro compartilhado */
/* (js/compartilhado/painel-simulacao.js). Rodar:                 */
/* node tests/painel-simulacao.test.mjs                            */
/* ============================================================ */

import { criarRegistroSimulacao } from '../js/compartilhado/painel-simulacao.js';

let falhas = 0;
function verifica(nome, ok, detalhe) {
  console.log(`${ok ? 'ok  ' : 'FALHA'} ${nome} — ${detalhe}`);
  if (!ok) falhas++;
}

// ================================================================
// CAPÍTULO 01: registrar() respeita o intervalo de throttle
// ================================================================
{
  const r = criarRegistroSimulacao({ colunas: [{ chave: 't', rotulo: 't', unidade: 's' }], intervaloMs: 1000 });
  const primeiro = r.registrar({ t: 0 });
  const segundoLogoDepois = r.registrar({ t: 0.01 });
  verifica('primeiro ponto sempre entra', primeiro === true, `retornou ${primeiro}`);
  verifica('ponto logo em seguida é descartado pelo throttle', segundoLogoDepois === false, `retornou ${segundoLogoDepois}`);
  verifica('forçar=true ignora o throttle', r.registrar({ t: 0.02 }, true) === true, 'forçado entrou');
  verifica('quantidade reflete só os pontos aceitos', r.quantidade() === 2, `quantidade=${r.quantidade()}`);
}

// ================================================================
// CAPÍTULO 02: maxPontos — janela deslizante nunca cresce sem limite
// ================================================================
{
  const r = criarRegistroSimulacao({ colunas: [{ chave: 't', rotulo: 't', unidade: 's' }], intervaloMs: 0, maxPontos: 5 });
  for (let i = 0; i < 20; i++) r.registrar({ t: i }, true);
  verifica('nunca ultrapassa maxPontos', r.quantidade() === 5, `quantidade=${r.quantidade()}`);
  verifica('mantém os pontos mais recentes (janela desliza)', r.ultima().t === 19, `última t=${r.ultima().t}`);
}

// ================================================================
// CAPÍTULO 03: CSV — cabeçalho com unidade, corpo com vírgula decimal,
// colunas na mesma ordem declarada.
// ================================================================
{
  const r = criarRegistroSimulacao({
    colunas: [{ chave: 't', rotulo: 't', unidade: 's' }, { chave: 'x', rotulo: 'x', unidade: 'm' }],
    intervaloMs: 0,
  });
  r.registrar({ t: 0, x: 1.5 }, true);
  r.registrar({ t: 0.5, x: -2.25 }, true);
  const csv = r.paraCSV();
  const linhas = csv.split('\n');
  verifica('cabeçalho traz rótulo+unidade na ordem das colunas', linhas[0] === 't (s);x (m)', linhas[0]);
  verifica('corpo usa vírgula decimal e ; como separador', linhas[1].startsWith('0,000000;1,500000'), linhas[1]);
  verifica('valor negativo preservado', linhas[2].includes('-2,250000'), linhas[2]);
  verifica('uma linha de dados por ponto registrado', linhas.length === 3, `linhas=${linhas.length}`);
}

// ================================================================
// CAPÍTULO 04: limpar() zera o registro (equivalente ao botão Parar)
// ================================================================
{
  const r = criarRegistroSimulacao({ colunas: [{ chave: 't', rotulo: 't' }], intervaloMs: 0 });
  r.registrar({ t: 1 }, true);
  r.limpar();
  verifica('limpar() esvazia o registro', r.quantidade() === 0 && r.ultima() === null, `quantidade=${r.quantidade()}`);
}

if (falhas) { console.log(`\n${falhas} falha(s)`); process.exit(1); }
console.log('\nTodos os testes passaram.');
