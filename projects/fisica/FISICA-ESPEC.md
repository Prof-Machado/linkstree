# Especificação — Física · Mecânica

Síntese de 4 rodadas de discussão (vetores/grandezas, física exata, interação, invariantes/testes). Toda reconstrução dos 7 módulos segue este documento. Base: `github-gestor/LAB-PADRAO.md` + capítulos 2-9 de `moyses-fisica-1` (nunca copiar enunciado do livro, só o conceito/fórmula).

## 0. Padrão comum a todos os módulos

**Método numérico:** Euler semi-implícito (velocidade antes da posição) em todo módulo com integração — é simplético, erro de energia oscila mas não diverge. Onde existe solução fechada (Linha, Projétil, Circular, Montanha-russa sem atrito, Colisões), a fórmula fechada é a fonte da verdade; a integração só anima. Nunca Euler explícito puro num sistema oscilatório (mola, SHM) — a amplitude cresce sem limite.

**Vetores na cena** (geometria):
- Cores: velocidade `#5aa8f5` (azul-aço, herdado do ÓRBITAS), aceleração `#ff9f0a` (laranja, idem), força resultante `#ff453a` (vermelho, sempre mais grossa), forças individuais `#5e5ce6` (roxo/índigo), momento `#40cbe0` (verde-água/teal). Nunca usar `--steel-2/3` nem as cores semânticas de pill (ok/wait/erro) pra vetor.
- Espessura fixa por tipo (não por magnitude): F_res 2,2px, forças individuais 1,4px, v 1,8px, a 1,4px, p 1,6px.
- Ponta: dois traços finos, ângulo de abertura 0,42 rad, comprimento 5-8px (função `seta()` estilo ÓRBITAS, não polígono preenchido).
- Escala física→pixel comprimida por expoente: `L_px = clamp(base_px * (|vetor|/ref)^(1/3), 12, 70)`. `ref` = magnitude típica do módulo. Piso 12px (nunca some), teto 70px (nunca estoura o palco).
- Origem da seta: sempre no ponto de aplicação real (atrito sai do ponto de contato, não do centro do bloco).
- Rótulo: `símbolo = valor unidade` (ex. "F = 12,4 N"), vírgula decimal, 1 casa decimal, fonte `600 11px`, halo escuro (`strokeText` em `rgba(10,17,28,0.75)`, 3px, antes do `fillText`), deslocado 6-8px perpendicular à seta no terço final (nunca na ponta). Quando dois rótulos colidem, omite o do vetor mais curto.
- Legenda: chips `● símbolo` de 8px, só dos vetores ativos no módulo atual, canto inferior do palco, fundo `rgba(10,17,28,0.55)`.
- **Vetor x grandeza:** vetor = grandeza vetorial instantânea e local (sempre desenhado na cena com rótulo curto). Painel lateral = séries temporais, invariantes e parâmetros de entrada. Nunca repetir o mesmo número nos dois lugares.

**Interação e teclado** (convenção única):
- Arrastar mapeia posição espacial já visível (bola numa régua, bloco num plano, ponta de um vetor). Slider mapeia grandeza abstrata sem correspondente espacial (massa, atrito, coeficiente de restituição). Nunca usar arrasto pra fixar um valor abstrato sem leitura — é o erro que a Linha tinha.
- `Espaço` pausa/retoma (nunca rouba foco de input/botão). `R` reinicia a trajetória mantendo os parâmetros dos sliders. `Enter` dispara a ação principal (só quando não rodando). `Esc` cancela arrasto em andamento. `←→`/`↑↓` ajusta o controle com foco, `Shift` = passo grande. `1`-`7` troca de módulo.
- Todo slider redesenha a cena ao vivo, antes de "rodar" (feedback imediato).
- Estados visuais: Configurando (vetor tracejado) → Rodando (vetor sólido) → Pausado (palco 85% opacidade + rótulo) → Terminado (contagem até o valor final do invariante, ~400ms). Nunca mostrar "NaN" — travar no limite válido antes de calcular e rotular o evento físico (ex. "descolou", "não alcança").

**Invariante e teste automatizado:**
- Sempre os dois números lado a lado na tela (numérico simulado × analítico/esperado) + erro + pill "Confere"/"Divergindo", estilo `oXNum`/`oXAn`/`oErro`/`pErro` já usado em Linha.
- Teste em `tests/<modulo>.test.mjs`, estilo ÓRBITAS (`verifica(nome, ok, detalhe)`, blocos "CAPÍTULO NN", `process.exit(1)` se houver falha) — não o `throw` cru. Rodável via `node`.

## 1. Linha (cap. 2) — já existe, precisa elevar
Adicionar: vetor aceleração constante sempre visível (mesmo a=0 em MRU, com pill "a = 0"); distância percorrida (≠ deslocamento); tempo até parar (`v0/|a|`, tratar v0=0∧a=0 como "∞"); opção "subida e descida" mostrando que o vetor a nunca muda de sinal mesmo quando v muda. Trocar o controle principal para slider `v0` (-30..30 m/s) + switch "Queda livre" (trava a=-g); arrastar a bola vira leitura bidirecional do mesmo slider, nunca dispara o lançamento sozinho — botão "Lançar" explícito.
Invariante: x_num × x=x0+v0t+½at² (já existe, manter). Teste: já existe em `tests/invariante.test.js`.

## 2. Projétil/Circular (cap. 3)
Dois sub-modos (abas internas).
**Projétil:** x=x0+v0cosθ·t; y=y0+v0senθ·t-½gt²; R=v0²sin2θ/g; H=(v0senθ)²/(2g); T=2v0senθ/g. Controles: v0∈[2,40]m/s, θ∈[0°,90°], y0∈[0,20]m. Controle principal: drag na ponta da seta do lançador (define v0+θ num gesto), sliders como leitura fina bidirecional. Cena: alvo arrastável no chão.
**Circular (MCU):** ω=v/r; T=2π/ω; a_c=ω²r=v²/r; F_c=ma_c. Controles: r∈[0,5,5]m, ω∈[0,5,15]rad/s, m∈[0,1,10]kg — trocar r durante o giro preserva ω, nunca v (senão a_c salta descontinuamente).
Invariante: projétil → E=½mv²+mgy constante (erro relativo<1e-3). Circular → |v(t)|=v0 e r(t)=r0 constantes (erro<1e-3 por 20 períodos; crescimento linear = bug).
Testes: (a) v0=20,θ=45°→R=40,77m, erro<0,05m. (b) θ=90°→vx=0 todo t. (c) r0=5,ω=2→T=3,1416s medido por cruzamento de ângulo, erro<0,5%. (d) ω=0→sem NaN.

## 3. Forças (cap. 4)
Dois sub-modos.
**DCL/equilíbrio:** até 3 forças arrastáveis pela ponta da seta (módulo+ângulo), ΣF=(ΣFx,ΣFy), peso automático P=mg. Controles: m∈[0,5,20]kg, F∈[0,100]N, ângulo∈[0°,360°]. Pill "Equilíbrio" quando |ΣF|<0,5N.
**Atwood:** a=g|m1-m2|/(m1+m2); T=2m1m2g/(m1+m2). Controles: m1,m2∈[0,1,10]kg. Nunca integrar F=ma ingenuamente aqui (T depende de a que depende de T) — usar a fórmula fechada, só animar x(t)=½at² com a constante.
Invariante: ΣF=ma mostrado dos dois lados (não só o resultado). Testes: (a) 3 forças a 120°, módulos iguais→ΣF=(0,0) exato (1e-12). (b) duas colineares opostas iguais→ΣF=0. (c) plano 30°,m=2kg→N=mgcos30°,tangencial=mgsen30°, erro<1e-9.
Erro a evitar: inverter eixo y (tela cresce pra baixo) trocando o sinal de N/tangencial.

## 4. Plano-Atrito-Mola (cap. 5)
Dois sub-modos.
**Plano+atrito:** N=mgcosθ; repouso f=mgsenθ se ≤μsN; movimento f=μkN oposto a v; a=g(senθ-μkcosθ); θc=arctan(μs). Controles: θ∈[0°,60°], μs∈[0,1,2], μk∈[0,μs] (trava obrigatória, μk nunca excede μs), m∈[0,5,20]kg. Controle principal: slider de ângulo (plano é fundo fixo, arrastar seria ambíguo).
Erro a evitar (crítico): recalcular o sinal do atrito a cada passo pelo sinal de v, nunca fixo; zerar v quando |v|<ε e força motriz<atrito estático máximo (senão oscila artificialmente em torno do repouso).
**Mola:** F=-kx; T=2π√(m/k); Ep=½kx²; Ec=½mv². Controles: k∈[5,200]N/m, m∈[0,1,5]kg, x0∈[-0,5,0,5]m. Compressão inicial por drag do bloco contra a mola (posição espacial, arrasto faz sentido aqui).
Invariante: plano → mgsenθ vs μsmgcosθ (pill muda exatamente em θc). Mola → E=Ec+Ep constante (erro<0,5%, decisivo pra validar Euler semi-implícito).
Testes: (b) μs=0,4,θ=15°: mgsenθ(2,54N/kg)<μsmgcosθ(3,79N/kg)→bloco não sai do repouso, posição constante após N passos. (c) μk=0,2,θ=30°,d=2m: ΔKE previsto=mgh-μkmgcosθ·d, erro<2%. Mola: k=50,m=1→T=0,8886s medido pico a pico, erro<0,5%.

## 5. Montanha-russa (cap. 6-7)
h(x) por 3-4 pontos de controle arrastáveis no próprio trilho (drag restrito à curva); v=√(2g(h0-h(x))) sem atrito — **usar energia fechada, não integrar forças numa curva arbitrária** (evita o carrinho flutuar pra fora do trilho); com atrito, Euler semi-implícito. No topo de loop: N=mv²/r-mg (deve ser ≥0); h_min=5r/2.
Controles: h0∈[1,20]m, raio do loop∈[0,5,4]m, μ∈[0,0,3] (rolamento, faixa menor), m∈[0,5,5]kg. Chips de forma do trilho (loop, dupla colina).
Erros a evitar (críticos): √ de número negativo → travar e mostrar "não alcança", nunca NaN; N<0 no loop → o carrinho descolou de verdade, trocar para queda livre balística a partir daí, nunca deixar "colado" ao trilho.
Invariante: sem atrito E(t)=E0 exato (erro<1e-9, é álgebra). Com atrito ΔE=-∫μmgcosθ·v dt, erro<2%.
Teste: loop R=5m, h_topo=10m→h_min=22,5m; h0=22,5m dá v_topo²=gR exato; h0=20m deve reportar "insuficiente" sem NaN.

## 6. Momento/Foguete (cap. 8)
Dois sub-modos.
**Momento/recuo:** p=mv; P=Σp conservado; x_cm=Σm_ix_i/Σm_i. Controles: m1,m2∈[0,1,50]kg, v inicial∈[-30,30]m/s. Drag dos corpos só define separação inicial, nunca velocidade (sliders cobrem isso).
**Foguete:** v_e∈[2000,4500]m/s (RP-1/LOX~3000, H2/LOX~4400, fonte NASA); m(t)=m0-(dm/dt)t; Δv=v_e·ln(m0/m_f) (Tsiolkovsky); F_empuxo=v_e·(dm/dt). Controles: m0∈[1000,500000]kg, razão m0/m_f∈[1,5,20], v_e∈[2000,4500]m/s, gravidade liga/desliga. Botão "Ignição" explícito.
Erro a evitar (crítico): nunca tratar massa como constante em F=ma durante a queima — usar a forma integrada de Tsiolkovsky ou a EDO com m(t) explícito; nunca deixar m(t) cruzar abaixo de m_f (clamp no burnout).
Invariante: momento/recuo → P_antes=P_depois exato (1e-9). Foguete → Δv numérico × Tsiolkovsky, erro<1e-3.
Testes: (a) explosão m1=3,v1'=2,m2=1→v2'=-6, |Δp|<1e-9. (b) m0=100,m_f=20,v_e=2500→Δv=4023,6m/s, erro<1e-3. (c) m_f≤0 ou m_f≥m0 → `RangeError`, nunca v=Infinity. (d) m_f=m0→Δv=0 exato.

## 7. Colisões (cap. 9)
e∈[0,1] (restituição, slider contínuo com marcas elástica/inelástica); p1,p2=m1v1,m2v2; v1'=((m1-em2)v1+(1+e)m2v2)/(m1+m2); v2' simétrico. Controles: m1,m2∈[0,1,20]kg, v1,v2∈[-20,20]m/s, modo 1D ou 2D (ângulo de impacto∈[0°,90°]).
Erro a evitar (crítico): em 2D, decompor em componente normal (linha de centros) e tangencial — nunca aplicar a fórmula 1D às velocidades totais. Clampar e∈[0,1] estritamente; arredondar ΔEc negativo pequeno (|ΔEc|<1e-6J) para 0 antes de exibir (ponto flutuante não pode "criar" energia na tela).
Detectar o instante de colisão por interseção analítica de círculos no tempo, não por passo pequeno (evita tunelamento em alta velocidade).
Invariante: p_antes=p_depois sempre (vetorial, componente a componente em 2D); ΔEc≥0 sempre, =0 só se e=1.
Testes: (a) 1D elástica m1=m2=2kg,v1=5,v2=-3→trocam exatamente v1'=-3,v2'=5, erro<1e-9. (b) m1=1,v1=4,m2=3 parado→v1'=-2,v2'=2; p e KE batem, erro<1e-9. (c) perfeitamente inelástica: v_f=(m1v1+m2v2)/(m1+m2), KE_depois<KE_antes estrito. (d) 2D, massas iguais, uma parada→v1' e v2' saem perpendiculares (90°±0,5°) — só decomposição correta dá esse resultado clássico. (e) e=0,5→v_rel,depois=-0,5·v_rel,antes, erro<1e-6.

## Fora de escopo (justificado, não esquecido)
Resistência do ar (projétil/queda) e amortecimento viscoso (mola) — exigiriam EDO sem solução fechada, perderiam o invariante analítico simples. Polia com massa/atrito no Atwood — tema do cap. 12 (rotação), fora do recorte 2-9. Rotação 3D de corpo rígido — fora da Mecânica de partícula. Colisão 2D com mais de 2 corpos — combinatória de contatos simultâneos, risco alto sem ganho pedagógico. Gravitação (cap. 10) reaproveita o ÓRBITAS, não duplicar. Exportação SVG/PDF do diagrama — fora da reclamação original.
