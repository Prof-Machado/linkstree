# Especificação — Capítulo 11 (Rotações e Momento Angular)

Achado-chave: o capítulo 11 NÃO é "corpo rígido genérico" — é torque/momento angular + força central (potencial efetivo, órbitas de Kepler, Rutherford, Bohr) + casos pontuais de corpo rígido após impulso. 3 sub-modos (abas), não 3 módulos separados, cobrindo os 16 problemas sem duplicar o ÓRBITAS (que já cobre gravitação cap.10; aqui o método é o potencial efetivo, genérico para qualquer força central, incluindo repulsivas).

Decisões: Canvas 2D (capítulo é essencialmente 2D); Euler semi-implícito em (r,vr) + θ'=l/(mr²) exato (RK4 é código a mais sem ganho; fórmula fechada só existe pra gravidade, não serve pra 1/r³ nem Rutherford); corpo rígido pós-impulso usa cinemática fechada (V_cm e ω constantes exatos, sem atrito após o impulso).

## Cores novas (extensão da paleta)

Torque τ: #ff375f (rosa-magenta). Momento angular L: #30d9c5 (verde-água mais claro que o teal de p). Velocidade angular ω: indicador circular (arco com ponta "⟳"), não seta reta — é vetor axial.

## Sub-modo A — Conservação do momento angular (11.3,11.4,11.12,11.13,11.14)

Invariante: L=I(r)·ω constante enquanto não há torque externo no eixo, erro<1e-9. Controles: massas sobre hastes radiais arrastáveis (define r); botão "Girar" define L0. Painel: card massas/raio, card L (I,ω,L, pill), card Energia (K=½Iω², não conservada — valida 11.14). Erro: r→0 travado num mínimo físico.

## Sub-modo B — Potencial efetivo e órbitas (11.5-11.10)

Invariante: E=½m(vr²+vθ²)+U(r) constante (erro<1e-3); l=m·r²·θ̇ exato (erro<1e-9). Diferença do ÓRBITAS: aqui o produto é o método (redução a 1D via V_ef(r)), serve pra força repulsiva (Rutherford, 1/r³) onde não existe órbita fechada clássica. Controles: chip de força (Gravitação/Coulomb repulsiva/Repulsiva 1/r³/Bohr quantizada); sliders l,E (E travado ≥V_ef,min(l)); para Bohr, stepper discreto n (l=nħ), r "salta" entre r_n=n²r_1. Palco dividido 70/30: trajetória r-θ + gráfico V_ef(r) com E marcada, r_p/r_a nos cruzamentos. Teste de validação cruzada: gravidade, a=-GMm/2E, e=√(1+l²/2ma²E), órbita numérica cai sobre a elipse fechada, erro<0,5% após 1 período.

## Sub-modo C — Torque, impulso angular e corpo rígido (11.1,11.2,11.11,11.15,11.16)

Invariante: P=M·V_cm e L_cm=I_cm·ω exatos (álgebra fechada, pós-impulso sem atrito/forças externas). Controles: chip corpo (Haltere/Armação quadrada/Dipolo em campo); clique escolhe ponto de aplicação; arrastar ponta do vetor impulso J (módulo+ângulo). No modo Dipolo: ângulo θ de p arrastável, τ=pE·senθ, U=-pE·cosθ, pill estável/instável em θ=0/π. Erro a evitar: J no próprio CM (r=0) → τ=0, pill avisa "sem rotação, só translação" (física válida, não trava).

## Dados e constantes

G=6,674×10⁻¹¹ (CODATA); M_Sol=1,989×10³⁰kg (NASA/JPL); k_Coulomb=8,99×10⁹N·m²/C² (CODATA); e=1,602×10⁻¹⁹C (CODATA); ħ=1,055×10⁻³⁴J·s (CODATA); massa elétron/próton (CODATA); Mercúrio periélio/afélio 4,59×10⁷/6,97×10⁷km (NASA/JPL, validação 11.8).

## 5 detalhes

1. Transição de chip Gravitação→Rutherford muda sinal de U(r) ao vivo sem recarregar. 2. ⟳ gira de verdade com velocidade proporcional ao valor real. 3. Puxar a massa muito rápido no sub-modo A mostra K transitório diferente do quase-estático. 4. Traço do CM visível como linha reta pontilhada por 2s após o impulso (sub-modo C). 5. Região r<r_p sombreada e rotulada "proibido" no gráfico V_ef(r) — conecta com Bohr quantizado.

## Fora de escopo

Precessão de giroscópio (dinâmica 3D completa, fora do recorte do Moysés vol.1). Momento de inércia de corpos contínuos por integral (capítulo trata só partículas pontuais). N>2 corpos no sub-modo A (sem problema do capítulo pedindo). Resistência do meio nas órbitas (perderia o invariante de energia fechado).
