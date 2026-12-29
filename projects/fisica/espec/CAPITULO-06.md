# Especificação — Capítulo 6 (Trabalho e Energia Mecânica)

Diagnóstico: `montanha-russa.js` cobre bem só 6.12 (meio escondido); 6.7 — literalmente "força dada por um gráfico, calcule v pela área" — não existe em lugar nenhum do lab, apesar de ser o módulo visual mais natural do capítulo.

## Módulo novo: Trabalho (`js/modulos/trabalho.js`)

Pergunta central: quanto trabalho essa força faz entre dois pontos — e esse trabalho é mesmo igual ao ganho de energia cinética? Invariante: W_área(0→x)=ΔEc_medido(0→x), erro<1%.

Decisões: F(x) piecewise-linear arrastável (mesma mecânica de arrasto do trilho da montanha-russa, eixo F em vez de h); área por trapézios (exata, pois F(x) é linear por trechos — Simpson seria complexidade sem ganho); bloco sem atrito (atrito é tema do cap.5): a=F(x)/m, Euler semi-implícito obrigatório (sem fórmula geral pra F(x) arbitrário). Potência: P(t)=F(x)·v(t), P_méd=W/Δt.

Controles: arrastar pontos do gráfico F×x (3-6 pontos); slider v0∈[-10,10]m/s; slider m∈[0,5,5]kg; chips preset (Constante/Elástica F=-kx/Do gráfico por trechos — reproduz os números de 6.7: -2N a 0-2m, rampa até +2N em 4m, patamar até 6m, rampa a zero em 7m); cursor sobre o eixo x do gráfico = o próprio bloco (dupla leitura sincronizada).

Vetores: F (roxo #5e5ce6), v (azul). Área sob a curva sombreada verde-água (W>0) ou vermelho (W<0) translúcido. Painel: W(área,J), ΔEc(medido,J), erro, pill; P instantânea e P_méd.

Layout: canvas dividido em duas faixas (gráfico F×x em cima com pontos arrastáveis e área sombreada; reta do bloco embaixo, x compartilhado). Teclado: ←→↑↓ move ponto selecionado (Shift=passo grande), Tab/setas alternam ponto, Enter lança, Espaço pausa, R reinicia, Esc cancela arrasto.

Estados: Configurando (vetores tracejados)→Rodando→Pausado→Terminado. Erro: se Ec previsto ficar negativo, trava e troca sentido, rotulando "Voltou" em vez de v imaginário.

5 detalhes: 1. sombreado condicional ao sinal (verde/vermelho). 2. cursor do gráfico e bolinha do bloco são o mesmo objeto desenhado duas vezes na mesma coordenada x. 3. sparkline W(t) e ΔEc(t) sobrepostos (convergência salta aos olhos). 4. preset "do gráfico" recria os números de 6.7, mostra v previsto vs medido nos x-marco. 5. marcador próprio no eixo onde F muda de sinal (antecipa cap.6.3/6.8).

Problemas cobertos: 6.3 (preset elástica), 6.7 (cobertura literal), 6.1 (modo F constante vs F̄). Potência do capítulo (sem problema numerado dedicado).

## Fora de escopo (e por quê)

Atrito somado ao F(x) arbitrário (6.13) — melhor estender Plano-Atrito-Mola com atrito na mola do que duplicar aqui. Pêndulo (6.14) — cena nova inteira (arco), nenhum módulo cobre esse tipo de movimento ainda; fica como lacuna registrada para rodada futura. Poço de potencial com equilíbrio instável (6.8, 6.11) — pede "editor de U(x)" genérico, é o próximo módulo natural (cap.7, energia potencial — **nota: o agente do cap.7 já propôs exatamente esse módulo "Diagrama de Energia Potencial"**, não duplicar). CM de corpo distribuído (6.10) e polias com vínculo (6.4) — já fora de escopo da mecânica de partícula no FISICA-ESPEC.

g=9,8m/s² — mesma constante didática usada em todos os módulos existentes.
