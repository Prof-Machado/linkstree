# AUDITORIA DO CAPÍTULO 1 (Introdução) CONTRA O LAB "PHYSICS LAB"

DECISÃO: vale a pena, mas não como "simulação de mecânica". O Capítulo 1 não tem força/vetor/trajetória — é estimativa de Fermi (ordem de grandeza). Proponho uma calculadora de estimativa onde ela ajusta premissas (sliders) e vê a ordem de grandeza resultante numa régua logarítmica, comparada com a resposta do livro. O ponto pedagógico: a estimativa de Fermi é robusta — errar uma premissa por um fator 2 não muda a ordem de grandeza. É esse invariante que a ferramenta prova.

## Comparação de abordagens

| Abordagem | Precisão | Desempenho | Tamanho do código | Veredito |
|---|---|---|---|---|
| Canvas 2D (como os outros módulos) | boa | 60fps desnecessário | alto | não — não há movimento contínuo a desenhar |
| SVG | boa | ok | médio | redundante com CSS |
| **HTML/CSS puro (divs em escala log, sem canvas)** | exata | ótimo, zero draw loop | mínimo | **escolhida** |

## Pergunta central e invariante

"Se eu mudar minhas hipóteses dentro de uma faixa razoável, a ordem de grandeza da resposta muda?" Invariante: `floor(log10(N))` permanece dentro de ±1 década da resposta do livro para qualquer combinação das premissas dentro da faixa plausível — mostrado como `N_simulado × N_livro` + "década(s) de erro" + pill "Confere"/"Divergindo".

## Casos cobertos (8 de 16)

| Problema | Tema | Fórmula | N livro |
|---|---|---|---|
| 1.1 | Fios de cabelo | N = n·A (A=½·4πr²) | ~10⁵ |
| 1.3 | Dívida externa em notas | N=D/câmbio; V=N·c·l·e; h=N·e | V~10⁶ m³, h~10⁴ km |
| 1.4 | Gotas de chuva em 1 km² | N=V_água/v_gota | ~10¹² |
| 1.5 | Grãos de areia / átomos no grão | N_g=0,6V_praia/v_grão; N_a=3(ρv_grão/M)N_A | N_g~10¹⁶; N_a~10¹⁹ |
| 1.8 | Matéria no universo | M=3m_H·V(R); N=3V | M~10⁵² kg; N~10⁷⁹ |
| 1.9 | População da Terra ano 3000 | P=P₀·2ⁿ | ~10¹⁶ |
| 1.10 | Último suspiro de César | ⟨k⟩=n²/N, P=1-e^(-⟨k⟩) | ⟨k⟩≈1,7; P≈0,82 |
| 1.16 | Areia de Arquimedes | N=V_universo/d³_grão | <10⁵¹ |

Fora do recorte: 1.2 (idêntico a 1.1); 1.6,1.7,1.11-1.15 são fórmula única sem premissa ajustável (ficam só no README estático).

## Dados e constantes (fonte)

N_A=6,022×10²³/mol (CODATA); massa H=1,673×10⁻²⁷kg (CODATA); volume molar 22,4L/mol (IUPAC); massa molar ar 29g/mol; massa atmosfera 5,1×10¹⁸kg; R_Terra=6,37×10⁶m (IUGG); densidade quartzo 2,65g/cm³, M=60g/mol; 1UA=1,496×10¹¹m (IAU); densidade fios 150-250/cm² (dermatologia, README 1.1); dívida/câmbio/nota: valores de época do livro (README 1.3).

## Layout `lab-*`

Barra: chips dos 8 casos + "Resetar premissas". Palco: régua log horizontal com marcador azul (N calculado) e tracejado cinza (N livro), zona-sombra ±1 década. Painel: card por premissa (slider+fonte), card fórmula, card resultado. Status: N_sim×N_livro, Δ décadas, pill.

## Interações

Mouse/toque: arrastar slider, clicar chip. Teclado: ←→ ajusta slider (Shift=passo grande), 1-8 troca caso, R restaura, Tab percorre sliders.

## Estados

Vazio: nunca (caso 1.1 pré-carregado). Erro: N≤0 travado, nunca NaN/-Infinity. Movimento reduzido: marcador salta em vez de animar.

## 5 detalhes

1. Zona-sombra ±1 década visualiza "robusto" sem texto. 2. Pill muda de cor com microanimação 150ms no cruzamento do limiar. 3. Fonte da premissa entre parênteses discretos no card. 4. "Resetar premissas" com flash nos sliders. 5. Caso 1.10: probabilidade de Poisson como barra de progresso.

## Fora de escopo

1.6,1.7,1.11-1.15 (fórmula única, sem slider de premissa); 1.2 (duplica 1.1); vetores/trajetória (capítulo não tem mecânica de partícula); escala log única fixa (1.8 esmagaria 1.1-1.4 — cada caso tem sua janela).

Recorte: 8 de 16 problemas — upgrade só se pedido explicitamente.
