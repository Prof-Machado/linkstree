# Especificação — Capítulo 4 (Princípios da Dinâmica)

`forcas.js` hoje só cobre (a) DCL de nó único com até 3 forças e (b) Atwood simétrico — cobre bem só 4.1. Os outros 12 problemas caem em famílias que não cabem no que existe: equilíbrio encadeado (nós em série, polia redirecionando, escora rígida), força média de frenagem/impulso, cinemática em rampa (pertence a Linha/Projétil), sistema assimétrico corda-massa variável, pêndulo cônico.

## Proposta: 4 sub-modos novos em Forças + 1 módulo novo

| Item | Cobre | Tipo |
|---|---|---|
| DCL (existe) | 4.1 | sub-modo existente |
| Nós e Polias (novo) | 4.2,4.3,4.4,4.5 | sub-modo novo |
| Atwood (existe) | — | mantém |
| Bloco-Peso (novo) | 4.11,4.12 | sub-modo novo |
| Pêndulo Cônico (novo) | 4.13 | sub-modo novo |
| Impacto (módulo novo) | 4.6,4.7,4.8 | módulo separado (interação fundamentalmente diferente, sem vetor arrastável/polia) |
| — | 4.9,4.10 | sem código novo: preset de rampa em Linha/Projétil (cap.2-3) |

## Nós e Polias

Invariante: ΣF=0 em cada nó simultaneamente. Controles: nº de nós (1-3, chips), massa pendurada por nó, ângulos dos fios (arrasto), braço=polia (módulo igual, ângulo livre) ou escora rígida (empurra). Fio=seta fina roxa; escora=seta grossa tracejada verde-petróleo, nunca a mesma cor de tração. 5 detalhes: escora como barra sólida rotulada "C=…N"; ao girar ângulo num fio de polia, o par do outro lado gira junto; triângulo de Lamy fantasma quando o nó tem 3 forças; teclado 1/2/3 troca nó, Tab troca fio; pulso de 200ms no pill quando ΣF=0 em todos os nós.

## Bloco-Peso

Invariante: a=F/(M+m) (corda) ou a=m'g/(m+m') (disco) cruzado com ΣF=ma por corpo. Toggle "força aplicada" (4.11, corda com massa, gradiente de cor T(x) ao longo do comprimento) × "peso suspenso" (4.12, disco na mesa puxado por massa pendurada via polia de canto, fio dobra em 90° exato). 5 detalhes: mesa com hachurado; polia de canto com quina exata; rótulo "T→F"/"T→m'g" pisca no limite m→0; Shift+seta pula pra frações 1%/10%/50%; leitura pontual de T(x) ao passar mouse.

## Pêndulo Cônico

Invariante: T sinθ=mω²(d+l sinθ) e T cosθ=mg lado a lado. Controles: ω,d,l,m sliders (abstratos). θ resolvido por bissecção/Newton 1D a partir de ω. Inset de topo (vista de cima, 60px) girando de verdade em tempo real. 5 detalhes: inset gira de verdade; ω=0 trava θ=0 sem NaN; fio redesenha proporcional ao arrastar d/l; pill "cônico"/"vertical"; rótulo mostra r=d+l sinθ.

## Módulo novo "Impacto"

Invariante: F̄=mv²/2d cruzado com a=v²/2d e F̄=ma (dois caminhos, mesmo número, erro<1e-9). Chips de cenário (bala/pulga/martelo) pré-carregam m,v,d do enunciado; sliders em escala log (3 ordens de grandeza de diferença). Vetor F̄ vermelho + vetor de reação (3ª lei) cinza-translúcido do lado oposto. d→0 trava, nunca Infinity. 5 detalhes: escala própria para d (rótulo "escala ampliada"); comparação "≈Nx o peso"; transição de cenário anima 300ms; ordem de grandeza em destaque tipográfico; seta de reação nunca se sobrepõe.

## 4.9/4.10 sem código novo

Cinemática em rampa sem atrito — preset/chip "Rampa" em Projétil reaproveitando `planoDecompor` de forcas.js (importado, não duplicado).

## Resumo de cobertura

4.1→DCL; 4.2-4.5→Nós e Polias; 4.6-4.8→Impacto; 4.9,4.10→Linha/Projétil (preset); 4.11,4.12→Bloco-Peso; 4.13→Pêndulo Cônico.

Sugestão de layout: dividir o `ds-segmented` de Forças em dois grupos ("Estática": DCL, Nós; "Dinâmica": Atwood, Bloco-Peso, Pêndulo Cônico) — 6 abas é demais para "uma ação clara por vez" (critério 3 do LAB-PADRAO).

Risco: extensão grande — considerar implementar/revisar cada sub-modo separadamente em vez de tudo de uma vez.
