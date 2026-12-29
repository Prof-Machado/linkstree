# Especificação — Capítulo 13 (Forças de Inércia)

Decisão de método: nenhuma EDO a integrar numericamente. Em todo problema deste capítulo a é constante por trecho (elevador) ou a partícula no referencial fixo não tem força nenhuma (disco: MRU). A força de inércia é só o artefato de descrever esse MRU/MRUV num eixo que gira ou acelera: basta aplicar a rotação/soma de vetores ao resultado já exato do referencial fixo — mais simples que Euler e sem erro numérico algum.

## Módulo 8 — Elevador/Carrinho: Referencial Acelerado Linear

Pergunta central: se o referencial acelera, o que a balança/fio/bloco sentem de diferente do que um observador no chão calcula? Invariante: a leitura no referencial acelerado bate exatamente com o cálculo 100% no referencial inercial tratando a aceleração do veículo como dado.

**Vertical (Elevador, 13.4):** poço em corte lateral, cabine com pessoa sobre balança. Slider a∈[-9,8;9,8]m/s² (chip "Queda livre" trava a=-g); slider m∈[40,150]kg. N=m(g+a). Vetores P=mg(laranja) e N(vermelho) lado a lado.

**Horizontal (Carrinho, 13.2,13.3,13.5,13.6):** carroceria vista de lado, acelerando; chip escolhe o objeto (Mola/Caixote com atrito/Cunha). Slider A∈[0,10]m/s² comum; μs,μk,θ só na cena ativa. Mola(13.2): x_eq=mA/k, oscila em torno dele (reusa F=-kx do Plano-Atrito-Mola, só desloca origem). Caixote(13.5): desliza se A>μsg; a_rel=A-μkg. Cunha(13.6): A_min=g(tanθ+μe)/(1-μe·tanθ). Pêndulo/bolinha no teto sempre visível num inset (13.3 de graça em toda cena), β=arctan(A/g).

## Módulo 9 — Disco Girante: Força Centrífuga e Coriolis

Pergunta central: por que uma bola andando em linha reta (visto do chão) parece curvar sozinha pra quem está no disco girando — e isso é a mesma física do furacão e do fio de prumo torto? Invariante: trajetória no disco = trajetória no chão rotacionada por -ωt ponto a ponto (x'=R(-ωt)·x), erro<1e-9 por construção (álgebra, não numérico).

**De cima (bola no disco):** toggle "Referencial: chão↔disco" mostra a mesma bola em dois traçados. Slider ω∈[0,5]rad/s; drag na bola define posição/velocidade inicial. Vetores centrífuga(mω²ρ) e Coriolis(-2mω×v') só na vista "disco", cor roxo/índigo.

**De lado (balde, 13.7):** curva z(ρ)=ω²ρ²/2g redesenhada ao vivo. Drag num ponto lê (ρ,z).

**Terra (números, 13.8,13.9):** slider λ(latitude)∈[0°,90°]; slider v'∈[0,30]m/s, ρ_ar=1,29kg/m³ fixo. δ=ω²R sen2λ/2g (prumo); F=2mωv'senλ, r=v'/(2ωsenλ) (Coriolis). Marca fixa em λ=45° (δ máximo).

## Dados e constantes

g=9,8m/s² (Moysés). ω Terra=7,29×10⁻⁵rad/s (IAU, dia sideral 86164s). R_Terra=6,37×10⁶m (IUGG/IAU, médio). Densidade do ar=1,29kg/m³ (CNTP, valor do próprio problema 13.9).

## 5 detalhes

1. Pêndulo-inset do Módulo 8 aparece em toda cena Horizontal de graça (13.3 em 3 problemas sem tela extra). 2. Zero integração numérica — trajetória é literalmente a rotação da reta, invariante bate com erro de ponto flutuante puro. 3. Preset "Queda livre" anima pill pra "N≈0 — quase sem peso" no instante exato. 4. Marca fixa em λ=45° com tick visual no slider. 5. Zero CSS novo — reaproveita 100% do vocabulário visual dos módulos 1-7.

## Fora de escopo

13.1 (caçador e macaco) — mesmo MRU/queda livre do módulo Projétil (cap.3), narrado do referencial do macaco, duplicaria física já coberta. 13.10,13.11 (deflexão da luz, Mach/γ) — relatividade geral, fora do escopo newtoniano; o próprio Moysés trata como "para pensar". Água do balde em 3D — o corte 2D já prova a forma, WebGL por uma única curva não compensa. Mola do 13.2 com atrito/amortecimento — fora do recorte do livro, redundante com Plano-Atrito-Mola.
