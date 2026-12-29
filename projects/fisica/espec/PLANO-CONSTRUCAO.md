# Plano de construção — síntese das 13 especificações de capítulo

Lido: CAPITULO-01.md a CAPITULO-13.md (em `espec/`). Nenhuma sobreposição real entre capítulos — cada agente já verificou e delegou explicitamente onde outro capítulo cobria o mesmo tema (cap06→cap07 energia potencial; cap07→cap10 energia orbital; cap11→cap12 rotação eixo fixo vs rolamento). Este plano decide os limites finais e distribui o trabalho por arquivo, para que cada `lab-construtor` toque um arquivo só (isolamento).

## Módulos novos (arquivo novo em `js/modulos/`)

| Arquivo | Capítulo | Conteúdo |
|---|---|---|
| `introducao-fermi.js` | 1 | Calculadora de estimativa de ordem de grandeza (HTML/CSS, sem canvas), 8 casos (1.1,1.3,1.4,1.5,1.8,1.9,1.10,1.16) |
| `vetores-referenciais.js` | 3 | Soma/diferença de vetores (arrasto) + velocidade relativa (presets de cidade, trem) |
| `impacto.js` | 4 | Força média de frenagem/impulso (bala, pulga, martelo), escala log |
| `queda-arrasto.js` | 5 | Queda/lançamento com arrasto linear e quadrático, fórmula fechada |
| `trabalho.js` | 6 | W=área sob F(x) piecewise-linear, teorema trabalho-energia |
| `energia-potencial.js` | 7 | Diagrama U(x), poços/cristas, pontos de retorno, 4 presets |
| `gravitacao.js` | 10 | 3 sub-modos: Órbita, Peso/G, Túnel |
| `rotacoes.js` | 11 | 3 sub-modos: Momento angular, Potencial efetivo/órbitas, Torque/corpo rígido |
| `corpos-rigidos.js` | 12 | 2 situações: Corrida de Rolamento, Ioiô |
| `forcas-inercia.js` | 13 | 2 sub-abas: Elevador/Carrinho, Disco Girante |

## Extensões de módulos existentes (um agente por arquivo, nunca dois no mesmo arquivo)

| Arquivo | Capítulos | O que adicionar |
|---|---|---|
| `linha.js` | 2 | Sub-modo B (Dois corpos) e C (Leia o gráfico), além do A (Um corpo) já existente com fases/marca de alvo/clone |
| `projetil-circular.js` | 3 | Sub-modos Alvo (móvel/dois-ângulos), Parábola de segurança, MCUV, Correia, Relógio |
| `forcas.js` | 4, 5 | Sub-modos Nós e Polias, Bloco-Peso, Pêndulo Cônico (cap.4); Curva com Atrito/Centrífuga, Atwood generalizado Plano+Plano (cap.5) |
| `plano-atrito-mola.js` | 5 | Sub-modo Prancha (atrito em 2 superfícies) e Associação de molas (série/paralelo) |
| `momento-foguete.js` | 8 | Novo sub-modo Centro de Massa (partículas/formas com furo); upgrade do sub-modo de recuo para Explosão 2D (N≤3) |
| `colisoes.js` | 9 | Sub-modos Referencial do CM, Restituição experimental (quique), Pêndulo balístico |

Não entram nesta onda (ficam registradas como melhoria futura, fora do escopo desta rodada, para não estourar o prazo): variantes "fio"/"domo" da Montanha-russa (7.18/7.19), rampa+mola do Plano-Atrito-Mola (7.17), polia com massa (12.9/12.10).

## Integração (feita por mim, depois que os construtores terminarem)

`js/shell.js` e `index.html` ganham as entradas dos módulos novos; `css/style.css` só se algum padrão visual novo for necessário (ex. cores τ/L do cap.11) — cada construtor deve preferir CSS já existente em `css/system.css`/`css/style.css` e sinalizar se precisar de algo novo, sem editar esses arquivos compartilhados ele mesmo.

## Ordem de disparo

Uma onda de `lab-construtor` em paralelo, um por arquivo (10 novos + 6 extensões = 16 agentes), cada um recebendo o trecho relevante da(s) especificação(ões) do(s) capítulo(s) que lhe cabem.
