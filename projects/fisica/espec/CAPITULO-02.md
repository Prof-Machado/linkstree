# Especificação — Capítulo 2 (Movimento Unidimensional)

Decisão: sub-modos em Linha (3 abas), não módulo novo. A engine física (Euler semi-implícito + fórmula fechada, vetores v/a, janela de ruler, formato de invariante) é idêntica nos 18 problemas — muda só a composição do palco.

| Sub-modo | Cobre | Por quê não módulo separado |
|---|---|---|
| A. Um corpo | 2.2,2.4,2.7,2.8,2.11-2.16 | Já existe; falta multi-fase, marca de alvo, clone com defasagem |
| B. Dois corpos | 2.1,2.9 | Mesma reta, duas x(t) fechadas, raiz de x₁=x₂ |
| C. Leia o gráfico | 2.5,2.6,2.10,2.17,2.18 | v(t)/a(t) por trechos, derivar/integrar, não "lançar" |

2.3 (velocidade média ponderada) vira card estático de leitura no painel do sub-modo A.

## Sub-modo A · Um corpo (estende o existente)

Invariante: x_num(t)×x_analítico(t) por trecho (já existe). Novo: editor de fases (1-3 trechos, duração+aceleração — cobre 2.16 e 2.7/2.8); marca de alvo arrastável na régua (cruzamentos expõem g=2z/(t1·t2) em 2.12/2.13, atraso de som em 2.14 c=330m/s, 2.15 rodando ao contrário); clone defasado "malabarismo" (2.11, pill "sincronizado" quando Δt=T/2).

Controles: v0 slider; switch Queda livre (a=-g=9,8); editor de fases; tᵣ (tempo de reação, 0-1,5s, default 0,7s — enunciado 2.7); marca de alvo; toggle malabarismo. Vetores v/a já existentes, trocam no mesmo frame ao mudar de fase. Problemas: 2.2,2.3(card),2.4,2.7,2.8,2.11-2.16.

## Sub-modo B · Dois corpos (novo)

Invariante: Δx(t)=x₁(t)-x₂(t); instante de encontro numérico (bisseção) bate com raiz fechada, erro<1e-3s. Física: cada corpo x=x0+v0t+½at² independente; 2.1 (lebre) usa o mesmo editor de fases (3 fases: correr/soneca/correr), tartaruga é MRU puro.

Controles: v1,v2, x0₁,x0₂ (arrastáveis na régua); 2.1: slider "duração da soneca" com pill empata/lebre/tartaruga; 2.9: a_max do carro, gap fixo 15m, v_comum, D do veículo oposto (leitura). Palco: duas pistas paralelas (trilhos sobrepostos), traço vs pontilhado para diferenciar corpos (não cor nova). Problemas: 2.1, 2.9.

## Sub-modo C · Leia o gráfico (novo)

Invariante: integral numérica (trapezoidal) × integral analítica fechada por trecho, erro cai com dt menor. v(t)/a(t) linear por trecho, pontos de quebra arrastáveis (mapeamento espacial direto); x(t)=∫v dt acumulado; a(t)=Δv/Δt por trecho (step).

Controles: pontos de quebra arrastáveis (3-5); toggle a(t)/x(t); 2.6 modo "a=bt" com slider único b; 2.10 toggle estratégia triângulo vs trapézio (mesma área d fixo, comparação de tempo total). Painel: distância percorrida vs deslocamento líquido lado a lado; 2.18: x e F(x) ajustável, tabela h=0,1/0,01/0,001. Sem corpo físico nessa aba — curvas mantêm cor v azul/a laranja. Problemas: 2.5,2.6,2.10,2.17,2.18.

## Layout, interações, estados

Barra: abas Um corpo/Dois corpos/Leia o gráfico; Lançar/Pausar/Reiniciar ocultos no C. Teclado: Espaço pausa, R reinicia, Enter lança, ←→ ajusta v0/tempo, ↑↓ ajusta aceleração/fase, Esc cancela arrasto, 1/2/3 trocam sub-modo. Estados: troca de sub-modo com skeleton 150ms; B sem 2º corpo → pill "defina o segundo corpo"; erro nunca NaN (B: "não se encontram" se retas não cruzam; A: "não alcança" se marca fora do alcance). Movimento reduzido: trajetória continua, só decorações cortadas.

## 5 detalhes

1. Encontro em B: flash sutil simultâneo nos dois corpos + contagem do invariante ~400ms. 2. Em C, preenchimento de área sob a curva com duas tonalidades (positivo/negativo). 3. Em A, troca de fase nunca produz salto de posição (continuidade garantida), só de inclinação do vetor a. 4. Marca de alvo mostra os cruzamentos como ticks na sparkline de x(t). 5. Em B, pista do corpo parado usa metade da opacidade.

## Fora de escopo

2.18 como tela própria (vira recurso dentro de C); resistência do ar em queda (já fora de escopo no FISICA-ESPEC); mais de 2 corpos em B; gráfico editável livre em C (os 18 problemas usam só trechos lineares).

Fontes: g=9,8m/s² (convenção didática já usada em linha.js); c_som=330m/s (enunciado 2.14); comprimento de carro=4m e tᵣ=0,7s (enunciados 2.7/2.8, convenção do próprio livro, não norma externa).
