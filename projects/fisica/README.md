# Physics Lab — Mecânica · Linha

Prova de conceito · laboratório ainda não ligado ao portfólio

Primeiro laboratório de um projeto maior: **Física**, com 4 abas-tema (Mecânica, Ondas/Óptica, Termodinâmica, Eletromagnetismo) e, dentro de Mecânica, uma 2ª fileira de módulos. Nesta rodada só **Mecânica → Linha** tem conteúdo; as demais abas e módulos aparecem desabilitados, só para validar a navegação em dois níveis.

## Módulo Linha

MRUV e queda livre ao longo de uma linha. Arraste o objeto para lançá-lo com uma velocidade inicial v₀; a aceleração vem do slider ou do interruptor **Queda livre**, que trava em −9,8 m/s².

| Item | Método |
|---|---|
| Fórmula analítica | x(t) = x₀ + v₀t + at²/2, v(t) = v₀ + at |
| Integrador | Euler semi-implícito (v atualiza antes de x), passo = dt real do quadro |
| Invariante na tela | \|Δx\| entre a posição numérica e a analítica no mesmo instante — some quando dt cai, nunca é zero com dt do quadro |
| Gráficos | x(t) numérico × analítico (devem quase se sobrepor), v(t), a(t) |

**Por que o erro existe:** o passo numérico integra v antes de x, então x acumula um erro da ordem de dt por passo. v(t) sai exato porque a é constante. É o mesmo tipo de erro que qualquer simulador discreto tem — o painel mostra o valor em vez de escondê-lo.

## Controles

| Controle | Função |
|---|---|
| Arrastar o objeto | O arrasto (invertido) vira v₀; soltar lança |
| `←` `→` | Ajusta v₀ antes de lançar (1 m/s por toque) |
| `↑` `↓` | Ajusta a aceleração (quando não está em queda livre) |
| `Enter` | Lança com o v₀ escolhido pelo teclado |
| `Espaço` | Pausa / retoma o voo |
| `R` | Reinicia |

## Risco conhecido (shell de 2 níveis)

A navegação tema → módulo não existia nos componentes `ds-*`. Em vez de CSS novo no projeto, foi feita uma extensão pequena e genérica em `css/system.css` (capítulo 12): `.lab-app.has-subbar` (grade com uma faixa extra de 44 px) e `.lab-subbar` (a 2ª fileira de abas), reaproveitando `.ds-segmented`/`.ds-segment` dos outros laboratórios. `.ds-segment[disabled]` ganhou o mesmo tratamento visual de `.lab-btn[disabled]`. Os outros 6 laboratórios não usam essas classes e continuam iguais.

## Estrutura

```
fisica/
├── index.html
├── css/style.css     ← só ajustes locais sobre css/system.css
├── js/linha.js        ← física pura (fórmula, passo numérico, autoteste)
├── js/app.js          ← casca de navegação + palco + painel + loop
└── tests/invariante.test.js
```

Teste: `node tests/invariante.test.js` (erro cai com dt menor; fórmula analítica bate com o caso de referência).
