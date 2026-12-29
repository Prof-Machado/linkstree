# CAPÍTULO 08 · CONSERVAÇÃO DO MOMENTO — auditoria e especificação

## 1. Diagnóstico contra os 20 problemas

| Problema | Tema | Hoje coberto? | Lacuna |
|---|---|---|---|
| 8.1 Separação de veículos | explosão 1D, p=0, massa reduzida | Parcial | invariante existe mas via v1' manual, não energia liberada K |
| 8.2 Recuo do rifle | impulso = ΔP; F̄=I/Δt | Parcial | número sai certo, mas não há leitura de impulso nem de F̄ separada do v; nenhum gráfico/área |
| 8.3 Recuo do canhão | p horizontal só (vertical absorvido pelo chão) + atrito pós-recuo | Não | módulo não decompõe eixo de disparo nem aplica atrito após o recuo |
| 8.4 Troca de bola (patinadores) | momento vetorial 2D, 3 corpos (ela+bola, ele) | **Não** | módulo é 1D puro (`recuoExplosao` recebe escalares) |
| 8.5 Remador e estaca | CM do sistema isolado não se move; deslocamento relativo | **Não** | nenhuma noção de centro de massa no módulo |
| 8.6 Salto do mocinho | 2 transferências sequenciais de momento 1D | Parcial | mecânica igual à de recuo, mas nunca em cadeia (A deixa 1, embarca em 2) |
| 8.7 Gafanhoto na folha | momento 1D + balístico acoplado | Fora (é tema de Projétil+Momento) | — |
| 8.8 Rojão que explode | explosão no ápice de uma trajetória, 2 fragmentos horizontais + energia liberada | Parcial | explosão em si é 1D (ok), mas falta o contexto de trajetória e o ΔE pela diferença de EC |
| 8.9 Mina de 3 fragmentos | explosão 2D, **3 corpos**, p=0 vetorial + energia | **Não** | nem 2D nem N>2 corpos |
| 8.10 CM da barra dobrada | CM de corpo extenso 3D por decomposição em trechos | **Não** | zero cobertura |
| 8.11 CM da placa OABCD | CM de área 2D por decomposição em triângulos / massa negativa | **Não** | zero cobertura |
| 8.12 CM do disco furado | CM por massa negativa (furo) | **Não** | zero cobertura |
| 8.13–8.15, 8.19 | foguete/Tsiolkovsky, variantes reais (Saturno V, jato, caminhão-tanque) | Bem coberto | — |
| 8.16 Erguendo a corrente, 8.17 Serpente, 8.18 Gota que cresce | sistemas de **massa crescente** (ganha massa, não perde) | Não | Tsiolkovsky atual só perde massa (`mf ≤ m0`); gota/corrente ganham massa — física oposta |
| 8.20 Inércia da energia | CM e relatividade restrita (E=mc²) | Fora de escopo (relatividade) | — |

**Conclusão do diagnóstico:** a reclamação dela está certa. O módulo cobre ~6 de 20 problemas (os mais simples, 1D) e tem **zero** cobertura de centro de massa (3 problemas geométricos puros) e **zero** cobertura de 2D (2 problemas, incluindo o clássico "3 fragmentos"). "Cru" = faltam dimensões (2D), faltam corpos (N>2) e falta um invariante inteiro (CM).

## 2. Decisão de desenho — comparação de abordagens

| Abordagem para CM | Precisão | Desempenho | Tamanho de código | Veredito |
|---|---|---|---|---|
| Partículas pontuais (N=2–4, massa+posição arrastáveis) | Exata (soma ponderada) | Trivial | Pequeno, reaproveita `escalaVetor`/`seta` | **Escolhida** — generaliza para 8.4/8.9 (mesmo xcm serve de invariante da explosão) |
| Formas contínuas com furo (8.10–8.12 como presets) | Exata via decomposição/massa negativa | Trivial (poucos polígonos) | Médio (3 presets de geometria fixa) | **Incluída como presets dentro do mesmo sub-modo** — reaproveita a mesma fórmula Σmᵢrᵢ/Σmᵢ, só muda o gerador de pontos; não dá pra ignorar, são 3 dos 20 problemas e hoje têm cobertura zero |
| Corpo rígido genérico (usuário desenha polígono livre) | Exata mas requer integral de área arbitrária | Risco de bugs em polígono côncavo | Grande | Descartada — complexidade não paga o ganho pedagógico (Moysés só pede 3 formas fixas) |

| Abordagem para explosão 2D | Precisão | Desempenho | Tamanho de código | Veredito |
|---|---|---|---|---|
| Vetor por arrasto da ponta da seta (como o lançador de Projétil) | Exata, 1 gesto define módulo+ângulo | Trivial | Pequeno, reaproveita padrão já existente em `projetil-circular.js` | **Escolhida** — é a convenção do LAB-PADRAO (arrastar = grandeza com correspondente espacial visível) |
| Sliders separados de vx/vy por corpo | Exata | Trivial | Pequeno | Descartada como controle principal (abstrato demais para 2 eixos simultâneos), mas mantida como **leitura fina** ao lado do arrasto |

## 3. Sub-modos propostos (substituem os 2 atuais por 3)

### A. Centro de Massa — **novo**

| | |
|---|---|
| Pergunta central | "Onde está o ponto que se move como se toda a massa estivesse nele?" |
| Invariante | Em sistema isolado (sem força externa), **v_cm = Σmᵢvᵢ/Σmᵢ é constante** — mesmo quando as partes mudam de posição/velocidade entre si (8.5, 8.6) |
| Física exata | x_cm = Σmᵢxᵢ/Σmᵢ (e y_cm em 2D); para formas com furo, massa negativa: x_cm = (m₁x₁ − m₂x₂)/(m₁−m₂) |
| O que ela ajusta | Chip "Partículas" (2–4 corpos, massa 0,5–50 kg por slider, posição por arrasto) **ou** chip "Formas" (3 presets fixos do livro: barra dobrada 3D→projetada em 2D, placa OABCD, disco furado R₁/R₂/distância por slider) |
| Vetores/leituras | Marcador de CM (cruz/ponto diferente dos corpos, cor própria), rastro tênue do CM se os corpos se movem livremente (modo "sistema isolado" com v inicial por corpo), coordenadas (x_cm, y_cm) no painel |
| Problemas cobertos | 8.5, 8.10, 8.11, 8.12 diretamente; 8.6 e 8.20 como casos didáticos extras (nota textual, sem simular a nave relativística) |
| Erro a evitar | Com massa negativa (furo), nunca deixar Σm ≤ 0 (travar furo < disco externo); nunca recalcular CM de "forma" pelo centróide geométrico simples — tem de ser a soma ponderada por área/massa |

### B. Momento/Explosão 2D — **upgrade do sub-modo atual (1D → 2D, N≤3)**

| | |
|---|---|
| Pergunta central | "Se a explosão não tem direção preferencial, por que os fragmentos sempre se equilibram?" |
| Invariante | **P⃗_antes = P⃗_depois** (vetorial, componente a componente), erro < 1e-9 |
| Física exata | p⃗ = mv⃗; conservação componente a componente; energia liberada ΔE = ΣEc,depois − ΣEc,antes (sempre ≥0, motor da explosão) |
| O que ela ajusta | Nº de fragmentos (2 ou 3, chip), massa de cada por slider, v⃗ inicial comum (pode ser 0⃗), e para N−1 fragmentos arrasta a ponta do vetor velocidade final (ângulo+módulo); o último fragmento é calculado pela conservação (nunca editável — é a resposta, não o dado) |
| Vetores/leituras | p⃗ᵢ de cada corpo (verde-água, já no padrão), P⃗_antes e P⃗_depois lado a lado + pill Confere/Divergindo; ΔE liberada no painel |
| Problemas cobertos | 8.1, 8.3 (com atrito pós-recuo opcional), 8.4 (2 corpos, 2D), 8.8 (2 corpos, 1D, caso particular), 8.9 (3 corpos, 2D) |
| Erro a evitar (crítico) | Nunca permitir editar o último fragmento — ele é sempre resultado da conservação, não input (senão quebra o invariante por construção) |

### C. Foguete — mantém, sem mudança estrutural

| | |
|---|---|
| Pergunta central | mesma de hoje: "quanto Δv um foguete ganha ejetando massa?" |
| Invariante | mesmo de hoje: Δv numérico × Tsiolkovsky (v_e·ln(m₀/m_f)), erro<1e-3 |
| Física exata/fonte | v_e: RP-1/LOX ≈ 2,43 km/s (Saturno V 1º estágio, problema 8.13, NASA/Sutton "Rocket Propulsion Elements"), H₂/LOX ≈ 4 km/s (3º estágio, problema 8.14); g=9,8 m/s² (convenção do próprio Moysés, usado em 8.13b) |
| Problemas cobertos | 8.13, 8.14, 8.15, 8.19 (o caminhão-tanque soma atrito + Tsiolkovsky — fora do escopo atual, citado como extensão possível, não construída agora) |
| Mudança sugerida (pequena) | nenhuma de fundo; só renomear o card para deixar claro que é "massa decrescente" (ejeção), já que o sub-modo de CM/Formas não cobre massa crescente (8.16–8.18) |

## 4. Layout no shell `lab-*` (3 sub-modos em vez de 2)

| Zona | Conteúdo |
|---|---|
| Barra (`lab-subbar` + `ds-segmented`) | 3 abas: "Centro de massa" · "Explosão" · "Foguete" |
| Palco (`lab-stage`/canvas) | CM: pontos/forma + marcador CM + rastro. Explosão: corpos + vetores p⃗, eixo 2D (não mais só uma régua 1D). Foguete: igual a hoje |
| Painel (`lab-panel`/`lab-card`) | CM: card "Corpos" (chip partículas/formas) + card "Invariante" (v_cm antes/depois). Explosão: card "Fragmentos" (nº + massas) + card "Invariante" (P⃗antes/depois/ΔE). Foguete: igual a hoje |
| Status (`lab-status`) | igual ao padrão: estado + teclas |

## 5. Interações

| Canal | CM | Explosão 2D | Foguete |
|---|---|---|---|
| Mouse/toque | arrasta corpo (posição) ou vértice de forma | arrasta ponta do vetor velocidade de cada fragmento (exceto o último) | nenhuma (sliders só) |
| Slider | massa de cada corpo; R₁/R₂/distância do furo | massa de cada fragmento; v⃗ comum inicial | m₀, razão m₀/m_f, v_e, gravidade liga/desliga |
| Teclado | Espaço pausa (só relevante com v inicial≠0), R reinicia, Enter inicia, Esc cancela arrasto | idem + Enter dispara explosão | igual a hoje |

## 6. Estados

| Estado | CM | Explosão 2D | Foguete |
|---|---|---|---|
| Carregando | — (sem assets externos, é imediato) | — | — |
| Vazio | nenhum corpo deletado abaixo de 2 — trava em 2 mínimo, nunca tela em branco | mesmo: mínimo 2 fragmentos | — (já tem m0>0 sempre) |
| Erro | furo ≥ disco externo → trava e rotula "furo inválido", nunca NaN/CM fora do disco | — (conservação sempre bem-posta) | m_f fora de (0,m0] → RangeError, já existe |
| Movimento reduzido | rastro do CM e animação de queda do furo desligados; pills seguem exibindo o resultado final sem a transição | vetores aparecem direto sólidos, sem a fase "tracejado→sólido" | igual: chama de empuxo vira estático |

## 7. Os 5 detalhes que elevam o nível

1. No sub-modo CM, o furo arrastável de "Disco furado" (8.12) em tempo real redesenha o CM ao vivo — ver o ponto se mover continuamente é o tipo de coisa que "acontece em 1s sem clicar" (critério 2 do LAB-PADRAO).
2. Em "Explosão", o último fragmento nunca é editável — reforça visualmente que ele é consequência, não escolha (diferencia claramente dado de resultado, coisa que falta hoje).
3. Legenda com `ΔE liberada` ao lado do invariante de momento em Explosão — conecta o problema 8.8/8.9 (energia da explosão) ao mesmo painel do invariante vetorial, sem repetir número.
4. Rastro tênue (`rgba` baixa opacidade, decai com o tempo) do CM quando os corpos se movem livremente em "Partículas" com v inicial ≠0 — prova visualmente o invariante do item 8.5/8.6 (CM anda em linha reta/constante mesmo com as partes se mexendo por dentro).
5. No preset "Formas", rótulo da massa negativa do furo em itálico/cor diferenciada no painel, para deixar claro que massa negativa é um artifício de cálculo, não um erro.

## 8. Fora de escopo (e por quê)

| Item | Motivo |
|---|---|
| 8.16–8.18 (corrente erguida, serpente, gota que cresce) — sistemas de massa **crescente** | Tsiolkovsky do Foguete é para massa decrescente (ejeção); massa crescente é física distinta (p=const. do corpo que ganha massa, EDO diferente) — exigiria um 4º sub-modo só para 3 problemas de baixo reaproveitamento visual |
| 8.19 (caminhão-tanque) | soma atrito + Tsiolkovsky — citado como extensão natural do sub-modo Foguete, mas não construído agora (seria 1 problema a mais pra 1 feature nova) |
| 8.20 (inércia da energia / E=mc²) | relatividade restrita, fora do recorte de mecânica clássica do laboratório (mesma lógica de exclusão de "Gravitação reaproveita ÓRBITAS" já usada no FISICA-ESPEC) |
| 8.7 (gafanhoto) | é problema de Projétil+Momento acoplado — pertence ao módulo Projétil/Circular (cap. 3), não a este |
| Corpo rígido genérico (polígono livre do usuário) no CM | risco de bug em polígono côncavo/auto-interceptante, sem problema do livro que peça isso |

## Observações finais

- Arquivos lidos (caminhos completos): `moyses-fisica-1/capitulo-08/README.md` e os 20 `problema-NN/README.md`; `linkstree/projects/fisica/js/modulos/momento-foguete.js`; `linkstree/projects/fisica/FISICA-ESPEC.md`; `github-gestor/LAB-PADRAO.md`.
- Implementação pendente: reescrever o sub-modo de recuo como 2D/N≤3 e adicionar o novo sub-modo de Centro de Massa em `js/modulos/momento-foguete.js`.
