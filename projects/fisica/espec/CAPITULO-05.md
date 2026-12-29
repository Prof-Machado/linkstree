# Especificação — Capítulo 5 (Aplicações das Leis de Newton)

Achado central: nenhum módulo simula queda/lançamento com arrasto (problema 5.5), o maior buraco visual e didático do capítulo. Atrito bloco-sobre-bloco (5.14), associação de molas (5.6/5.8), curva/centrífuga com atrito (5.16-5.18) e sistemas com mais de 2 massas (5.9-5.12,5.15) também não são cobertos.

## Módulo novo — Queda com Arrasto (cobre 5.5)

Pergunta central: subindo com resistência do ar, a subida é mais rápida, mais lenta ou igual à descida de volta à mesma altura? Invariante: dv/dt=-g-(b/m)v (ou -c/m·v\|v\|) em todo instante, erro<1e-9 contra derivada numérica central.

Escolha: **fórmula fechada** (não Euler/RK4) — movimento 1D vertical com arrasto linear ou quadrático tem solução analítica.

Linear (k=b/m): v(t)=(v₀+g/k)e^{-kt}-g/k; t_subida=(1/k)ln(1+v₀k/g); v_terminal=-g/k. Teste: v0=20,b/m=0,5,g=9,8 → t_subida=1,407s (bate com README 5.5). Quadrático (v_t=√(mg/c)): subindo v(t)=v_t·tan(arctan(v₀/v_t)-gt/v_t); caindo v(t)=-v_t·tanh(gt/v_t) (derivação clássica, Marion & Thornton cap.2).

Controles: v₀[-30,30]m/s; toggle Linear/Quadrático; b/m[0,1,2]s⁻¹ ou c/m[0,01,0,5]m⁻¹. Vetores v(azul)/a(laranja); gráfico v(t) tipo osciloscópio com assíntota v_terminal tracejada. Painel: t_subida,t_descida,altura máxima,v_terminal,Δt(sempre positivo — resposta do 5.5). Testes: (a) t_subida bate; (b) b/m→0 degenera no caso clássico; (c) Δt>0 sempre; (d) quadrático converge a v_t; (e) nunca NaN.

g=9,8m/s² (mesma constante didática do resto do lab); b/m,c/m são parâmetros didáticos do próprio enunciado 5.5, sem fonte externa.

## Plano-Atrito-Mola — adições

**Prancha com bloco solto (5.14):** duas superfícies de atrito (bloco sobre prancha, prancha sobre mesa sem atrito). F_max=(M+m)μₑg; acima disso a_bloco=μcg, a_prancha=(F-μc·m·g)/M, bloco cai em t=√(2L/(a_prancha-a_bloco)). Teste: m=0,1,M=0,5,μₑ=0,4→F_max=2,35N (bate com 5.14).

**Associação de molas (5.6,5.8):** toggle Simples/Série/Paralelo. k_série=k₁k₂/(k₁+k₂), k_paralelo=k₁+k₂. Reaproveita 100% do motor `passoMola` já testado. Teste: k₁=100,k₂=300→série75,paralelo400 (bate com 5.8).

## Forças — sub-modos novos

**Curva com Atrito/Centrífuga (5.16-5.18):** toggle Pista/Parede vertical, mesmo motor N=mω²r girado 90°. v_max=√(μgR) (5.17); ω_min=√(g/(μR)) (5.16); tanθ=v²/(Rg) (5.18). Testes: R=30,μ=0,6→v_max=13,3m/s (5.17); R=2,μ=0,5→ω_min=3,13rad/s (5.16).

**Atwood generalizado Plano+Plano (5.9,5.12,5.15):** cada lado com ângulo θ₁,θ₂∈[0°,90°] (90°=vertical degenera no Atwood atual) e atrito opcional. a=(m₂g senθ₂-m₁g senθ₁)/(m₁+m₂), com atrito troca senθ por (senθ-μcosθ·sinal(v)). Modo "Equilíbrio" (5.15): trava a=0, mostra faixa [m_min,m_max]. Invariante: θ₁=θ₂=90°,μ=0 → bate exatamente (1e-9) com atwoodA/atwoodT existentes. Testes: (a) degenera no Atwood; (b) θ=30°/60°,m=20/40/60→a=1,79m/s²,T₁=134N (5.12); (c) Equilíbrio M=10,θ=45°,μ=0,5→m_min=3,5,m_max=10,6 (5.15).

## 5 detalhes

1. Gráfico v(t) tipo osciloscópio com assíntota tracejada. 2. Toggle Linear↔Quadrático interpola a curva (~300ms). 3. Curva/Centrífuga: derrapagem visual (deslocamento radial+poeira) quando v>v_max. 4. Molas série/paralelo desenhadas lado a lado presas ao mesmo bloco. 5. Atwood generalizado: θ₁,θ₂→90° morfa suavemente pro Atwood simples.

## Fora de escopo

Gravitação/eletromagnetismo (5.1-5.4,5.20-5.22, outros capítulos/labs); produto escalar puro (5.3,5.4, sem dinâmica); 3 massas com polia móvel/plataforma (5.10,5.11, combinatória de topologia sem ganho); arrasto quadrático 2D (sem fechada, já fora de escopo no FISICA-ESPEC); pêndulo cônico de 2 fios (5.19, mais próximo do cap. de rotação).
