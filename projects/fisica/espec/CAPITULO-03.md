# Especificação — Capítulo 3 (Movimento Bidimensional)

O módulo "Projétil/Circular" cobre hoje só o caso mais simples (R/H/T fechados, MCU com ω constante): 3.7,3.8,3.11,3.15,3.17. Decisão em duas partes: (1) Projétil/Circular ganha sub-modos novos (continua fórmula fechada, só muda o que é fixado); (2) novo módulo irmão "Vetores & Referenciais" para o bloco de álgebra vetorial estática (soma, subtração, ângulo, velocidade relativa) que não tem trajetória/tempo — forçar isso dentro do Projétil quebraria "uma ação principal".

Fórmula fechada vence Euler em todo caso do capítulo (toda trajetória tem solução analítica — parábola, MCU, MCUV com α constante).

## Projétil/Circular — sub-modos novos

| Sub-modo | Problemas | Física | Controle | Invariante |
|---|---|---|---|---|
| Alvo: Fixo/Móvel-queda-livre/Dois-ângulos | 3.1,3.9,3.10,3.13,3.14 | Móvel: macaco solta no disparo y_m=h−½gt²; encontro em t*=√(d²+h²)/v0. Dois-ângulos: resolve (gx_t²/2v0²)T²−x_tT+(y_t+gx_t²/2v0²)=0 em T=tanθ | Arrasta o alvo | Móvel: encontro nunca falha p/ qualquer v0. Dois-ângulos: discriminante>0 ⟺ ambos ângulos acertam, erro<1e-6 |
| Parábola de segurança (overlay) | 3.12,3.16 | y=(Am/2)(1−x²/Am²), Am=v0²/g; 3.16: OP=R(1+√(1+d/h)) | Arrasta alvo; slider d opcional | OP simulado × fechada, erro<1e-6 |
| Circular → MCUV | 3.23,3.24 | ω(t)=ω0+αt; a_c=ω²r, a_t=αr, \|a\|=√(a_c²+a_t²) | Slider α | Pitágoras exato; arco s(t)=∫v dt × rθ(t), erro<1e-6 |
| Circular → Correia | 3.22 | v=ω1r1=ω2r2 (restrição de correia) | 2º raio r2 | ω1r1=ω2r2 sempre, erro<1e-9 |
| Circular → Relógio (preset) | 3.18,3.21 | 3 ponteiros, ω reais (2π/60, 2π/3600, 2π/43200) | Scrubber 0-12h | Pill "Alinhados" quando \|Δθ\| mod 360°<1° |

## Novo módulo — Vetores & Referenciais

Pergunta central: dados dois vetores (ou dois movimentos relativos), o que a soma, subtração e ângulo significam — e por que a soma nunca foge de \|a\|-\|b\| a a+b? Invariante: fechamento vetorial a+(b−a)=b sempre (1e-9); limites do triângulo \|\|a\|−\|b\|\|≤\|a+b\|≤\|a\|+\|b\| sempre satisfeitos.

Layout: 2 abas (Soma/Diferença · Velocidade relativa); 2 setas arrastáveis pela ponta (origem comum); painel com card vetores, leituras, invariante, teclado.

Sub-modo Velocidade relativa: v_rel=v_A−v_B. Presets reais: cidades (3.2 Brasília-Belém-Manaus, 3.5 SP-Rio-BH, coordenadas IBGE, projeção plana local x=RΔλcosφ̄, y=RΔφ, R=6371km) e trens (3.19 reaproveita a_c da Terra já calculada no Circular).

Interações: arrastar ponta de a ou b (define módulo+ângulo). Teclado: Tab alterna foco, ←→↑↓ gira/escala, Shift=passo grande, 1/2 seleciona aba.

## 5 detalhes

1. Resultante por dois métodos simultâneos (paralelogramo tracejado + tip-to-tail sólido). 2. \|a\|=\|b\| → pill "losango: diagonais ⊥" acende sozinho (3.4). 3. Ângulo sempre rotulado no arco entre as setas. 4. Preset de cidade desenha mapa simplificado atrás dos vetores. 5. Pill do triângulo muda de cor nos extremos (paralelo/antiparalelo), replicando 3.3 ao vivo.

## Fora de escopo

Vetores 3D (3.6 vira read-only com os 3 componentes, sem canvas 3D); projeção geográfica exata (plano tangente local já usado nas soluções oficiais, erro<5%); sequenciamento trapezoidal de ω(t) em 3 fases (3.23, cobre-se rodando α constante duas vezes).

## Cobertura final

3.1→Alvo móvel; 3.2,3.5→Velocidade relativa; 3.3,3.4,3.6→Soma/Diferença; 3.7,3.8,3.11,3.15,3.17→Projétil atual; 3.9,3.10,3.13,3.14→Dois-ângulos; 3.12,3.16→Parábola de segurança; 3.18,3.21→Relógio; 3.19,3.20→Circular atual; 3.22→Correia; 3.23,3.24→MCUV.
