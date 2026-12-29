# Especificação — Capítulo 12 (Dinâmica de Corpos Rígidos)

Recorte deste módulo: só translação+rotação combinadas do CM (rolamento sem deslizar, cordas se desenrolando, transição deslizar→rolar). Rotação em torno de eixo fixo (porta,bala no tampo,alçapão,haste) e estática pura (escadas,pilha de blocos) ficam fora — é o recorte do módulo de torque/momento angular do cap.11 (outro agente), não duplicar.

## Pergunta central e invariante

Corrida de rolamento: por que a esfera maciça sempre vence o anel na mesma rampa, não importa massa/raio? Invariante: E=½mv²(1+I/mR²)=mgh₀ constante por corpo (erro<1e-9); a medida bate com g sinθ/(1+I/mR²).

Ioiô: por que às vezes volta pra mão e às vezes se afasta, puxando o mesmo barbante? Invariante: vertical ¾mv²=mgs (fita não trabalha, ponto de contato v=0); puxado: sinal de α muda exatamente em cosφ₀=r/R, nunca por erro numérico.

Decisões: Canvas 2D (cena puramente lateral, sem profundidade real); fórmula fechada como fonte da verdade (a=g sinθ/(1+I/mR²), v=v₀-μcgt — toda aceleração aqui é constante), Euler semi-implícito só anima quadro a quadro; 4 formas fixas (cilindro,esfera maciça,esfera oca,anel) em vez de slider contínuo de I/mR² — a corrida simultânea é o quadro pedagógico mais forte.

## A) Corrida de Rolamento (sub-abas: Rampa · Boliche)

Cena: rampa de ângulo θ, 4 corpos largados juntos (mesma massa/raio aparente, só I/MR² muda). Controles: slider θ[10°,45°]; slider R[0,03;0,15]m (não muda ordem de chegada — prova visual). Boliche: mesmos 4 corpos lançados com v₀,ω₀=0 sobre piso com atrito μc, mostra transição deslizar→rolar (seta de atrito até v=ωR, depois some). Leitura: cronômetro de chegada (ordem sempre: esfera maciça>cilindro>esfera oca>anel).

## B) Ioiô (sub-abas: Vertical · Puxado na mesa)

Vertical: fita no teto, slider forma(disco/anel), raio do eixo r; leitura a,T,v. Puxado: barbante sai por baixo com força F em ângulo φ (arrastar ponta do vetor, gesto único); slider r/R desenha φ₀ crítico (leque tracejado). Leitura: pill "avança e enrola"/"recua e desenrola"/"equilíbrio" conforme φ⋚φ₀.

## Dados e constantes

g=9,8m/s² (constante didática já usada no lab). I cilindro maciço=½MR², esfera maciça=⅖MR², casca esférica=⅔MR², anel=MR² (Nussenzveig/Halliday, resultado clássico). a rampa=g sinθ/(1+I/MR²); a,T ioiô vertical: a=g/(1+Icm/mr²), T=mg·(Icm/mr²)/(1+Icm/mr²) (caso disco: a=⅔g,T=⅓mg); cosφ₀=r/R, α(φ)=F(r-Rcosφ)/(Icm+MR²) (problema 11.16); transição deslizar→rolar bola: t=2v₀/7/(μcg), v=5v₀/7, d=12v₀²/49/(μcg) (problema 12.17).

## 5 detalhes

1. Resultado da corrida independe de M e R — mudar R no meio e ver que a ordem não muda é a prova visual. 2. Ioiô vertical é o caso θ=90° da mesma fórmula da rampa — rótulo discreto amarra os dois. 3. No boliche, medidor da velocidade do ponto de contato (v-ωR) decrescendo a zero até sumir. 4. Traço radial fino girando com ω no anel/esfera oca, sem textura 3D. 5. Leque tracejado mostrando φ₀ fixo enquanto φ (arrastável) se move por cima.

## Fora de escopo

Teoremas de eixos/I de placa-cone-cubo (11.1-11.5, cálculo sem fenômeno dinâmico). Porta/bala/alçapão/haste (eixo fixo, recorte do cap.11, evitar duplicata). Polia com massa (12.9,12.10, revisita Atwood com inércia, nota de rodapé sem sub-módulo). Nota sobre 12.16: mantém a física correta (enrola) mesmo quando o enunciado impresso erra o verbo. Giroscópio/pião cônico (precessão 3D, já fora de escopo no FISICA-ESPEC). Tambor no degrau/escadas/pilha de blocos (estática, território do cap.11/estática).
