# Especificação — Capítulo 9 (Colisões, auditoria de lacunas)

Módulo atual `colisoes.js` (15 testes passando, física correta — não mexer nela) não deixa reproduzir: (1) ver a mesma colisão no referencial do laboratório e do CM lado a lado (9.3,9.4,9.12,9.14,9.19 — 5 de 20 problemas); (2) restituição medida (não só ajustada por slider); (3) pêndulo balístico (9.8,9.9); (4) transferência de energia em série (9.6); (5) cadeias/pêndulo de Newton (9.5,9.7).

Os três primeiros cobrem 7 de 20 problemas e reaproveitam `colisao1D`/`colisao2D`/`tempoColisao` como estão.

## Sub-modo 1 — "Referencial do CM" (9.3,9.4,9.12,9.14,9.19)

Invariante: no CM, p₁'+p₂'=0 antes e depois; para e=1, \|v_rel,depois\|=\|v_rel,antes\|. V_CM=(m₁v₁+m₂v₂)/M, v_i'=v_i−V_CM (reaproveita colisao1D/2D nas velocidades do laboratório, subtrai V_CM de novo). Controles: reaproveita os existentes + switch "Mostrar no CM" (2º palco). Layout: `lab-stage` vira duas metades lado a lado (grid 1fr 1fr, empilhadas <860px) — "Laboratório" (igual a hoje) e "Centro de massa" (bolinha-fantasma do CM sempre parada). Painel ganha card "Centro de massa": V_CM, p₁'/p₂' (sempre opostos), ângulo χ no CM ao lado do ângulo no laboratório (2D).

## Sub-modo 2 — "Restituição experimental" (3º botão de modo: 1D/2D/Quique)

Invariante: e_medido=√(h_depois/h_antes) bate com e ajustado no slider, erro<1e-3. Física: queda livre y(t)=h₀−½gt² até y=0; na batida v→−e·v (colisao1D com m2→∞); sobe até h₁=e²h₀; repete até h_n<2cm. Controles: h₀∈[0,2,3]m, e∈[0,1] (mesmo slider do módulo), g=9,8 fixo. Layout: palco vertical (régua de altura, bola caindo); painel com mini-tabela viva (quique nº, h antes/depois, e medido). Vetores: v vertical azul, trilha tracejada de cada h_n com opacidade decaindo a cada repetição.

## Sub-modo 3 — "Pêndulo balístico" (9.8, estrutura de 9.9)

Invariante: momento na colisão m·v=(m+M)·V (e=0 exato, reaproveita colisao1D); energia só na subida V=√(2gh) (nunca durante a colisão). Mecânica pedagógica central: **v_bala começa oculta** — botão "Revelar v real" compara v_medido (de h) com v_real, replicando o experimento histórico (Mabel/Robins). Controles: m_bala[1,20]g, M_bloco[0,5,5]kg, v_bala[50,500]m/s (oculto até revelar), L[0,5,2]m (fio, só visual). Estados: Configurando→Voando→Subindo→No ápice→Revelado (pill Confere se erro<2%). Erro a evitar: nunca aplicar conservação de energia à colisão em si; travar h no ápice do arco por L(1−cosθ_max), sinalizar "projétil forte demais" em vez de extrapolar. Variante opcional "atravessa" (modo 2, réplica exata de 9.8: m(v_entra−v_saída)=M·V).

## 5 detalhes

1. Bolinha-fantasma do CM sempre parada numa marca fixa (prova visual de 9.3a). 2. Trilha do quique mais translúcida a cada repetição ("rastro de memória"). 3. Cadeado do slider v_bala muda de ícone só no clique de "Revelar". 4. Mesmo vocabulário Confere/Divergindo nos três sub-modos. 5. Leitura de χ no 2D-CM com mini-seta curva, replicando a notação de Projétil/Circular.

## Fora de escopo (e por quê)

Pêndulo de Newton (9.7) e uma bola contra duas em sequência (9.5) — múltiplas colisões em cadeia, combinatória sem ganho pedagógico (já listado como fora de escopo no FISICA-ESPEC para colisão 2D com >2 corpos). Transferência de energia com 3º corpo (9.6b) — baixo retorno visual, fica como nota textual. Física nuclear (9.15-9.18) — mesma álgebra do sub-modo 1 (CM), só trocar unidade de massa, nota textual no painel, sem código novo. Perícia de acidente com atrito (9.9) — reaproveita 90% da UI do pêndulo balístico, fica como nota ("essa mesma ideia serve pra perícia, trocando altura por distância de frenagem"). Discos com parâmetro de impacto b explícito (9.19) — já coberto pelo ângulo 2D existente + leitura de χ no CM.
