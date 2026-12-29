# Especificação — Capítulo 7 (Conservação da Energia no Movimento Geral)

Conclusão da auditoria: um buraco grande e um pequeno. O grande: nenhum módulo mostra uma curva U(x), seus pontos de equilíbrio e poços de potencial (cobre 7.5, 7.6, 7.9, 7.10 de uma vez — o conceito mais rico do capítulo). O pequeno: 3 variantes de cena em módulos existentes (mola no fim de rampa 7.17, fio em vez de trilho 7.18, domo convexo 7.19) — melhor como evolução futura desses módulos do que módulos novos.

O looping (7.20) já está corretamente implementado na Montanha-russa — nenhuma mudança necessária ali.

## Módulo novo — "Diagrama de Energia Potencial"

Pergunta central: dada U(x) e energia total E, onde a partícula pode estar, onde para, e qual ponto é equilíbrio estável/instável? Invariante: E=½mv²+U(x(t))=E₀ constante, erro<1e-6 (presets fechados) ou <2% (desenho livre).

Decisões: Canvas 2D com Catmull-Rom (reaproveita helpers da Montanha-russa); Euler semi-implícito (sem fechada para U(x) genérico, mas é a convenção já fixada do projeto).

Controles: preset de U(x) por chips — "Poço (mola)" U=½k(x-x₀)²; "Poço com inclinação" U=½k(x-x₀)²-Ax (=problema 7.10); "Poço duplo" U=ax⁴-bx² (biestável); "Desenhar" (pontos arrastáveis). Energia total E: **arraste de reta horizontal sobre o gráfico** (nunca slider abstrato — é grandeza com correspondente espacial). Posição inicial x₀: arraste da partícula, restrito a U(x₀)≤E.

Vetores: F=-dU/dx (vermelho #ff453a) na posição da partícula. Reta tracejada em y=E. Pontos de retorno (U(x)=E) marcados "×". Pontos de equilíbrio (dU/dx=0): bolinha cheia azul (estável, d²U/dx²>0) ou vazada laranja (instável). Painel: E_total, KE=E-U(x), U(x); invariante com pill.

Layout: canvas com eixo x embaixo, curva U(x) acima, partícula move-se sobre a própria curva de energia (eixo vertical=U, não altura real). Teclado: Enter solta, Espaço pausa, R reinicia, ←→ move x₀, ↑↓ ajusta E, Esc cancela arrasto, 1-4 troca preset.

Estados: antes de soltar, pontos de equilíbrio já visíveis. Erro: x₀ fora da região acessível (U(x₀)>E) trava o arraste, nunca deixa soltar, "fora do alcance" — nunca NaN.

5 detalhes: 1. classificação automática de equilíbrio por concavidade, ícone cheio/vazado. 2. pill narra o evento: "Oscila entre x₁ e x₂", "Escapou pela direita", "Preso no poço". 3. transição de preset com fade curto (~200ms). 4. sparkline de U(x(t)) e KE(t) empilhados (gangorra de energia). 5. preset "Poço duplo" com mínimos assimetricamente profundos por padrão — mostra que o lado final depende de x₀, não de E.

## Fora de escopo

U(x,y) 3D/superfícies equipotenciais (7.8) — dobraria a complexidade de UI para um único problema. Potencial gravitacional 1/r como preset — **domínio do cap.10 (Gravitação/ÓRBITAS), não duplicar**. Teste de força conservativa por integral de linha (7.7) — categoria diferente, extensão futura de Forças. Variantes "fio"(7.18)/"domo convexo"(7.19) do loop — melhor como evolução futura da Montanha-russa (chip "Vínculo: trilho/fio", chip de perfil "domo"). Combinação rampa+mola com atrito (7.17) — geometria de contato real, melhor como extensão do Plano-Atrito-Mola (modo "rampa+mola": sub-modo Plano ganha mola a distância d arrastável, troca para física de passoMola ao chegar). Produto escalar puro (7.3,7.4), teste de conservatividade (7.2,7.7), gravitação (7.11-7.13), trabalho virtual (7.14), vagão+polia móvel (7.15, melhoria futura de Forças/Atwood), potência constante EDO (7.16), escada rolante (7.21).

g=9,8m/s² (padrão didático); k,m,l₀,x₀ mesmas faixas de Plano-Atrito-Mola; nenhuma constante astronômica (fica para Gravitação, cap.10).
