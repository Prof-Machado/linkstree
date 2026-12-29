# Especificação — Capítulo 10 (Gravitação)

Achado importante: `FISICA-ESPEC.md` (linha 78) diz "Gravitação (cap.10) reaproveita o ÓRBITAS, não duplicar" — essa frase fica obsoleta com este módulo novo; trocar por referência a este arquivo quando o módulo entrar.

## Por que um 8º módulo, e por que não é o ÓRBITAS

ÓRBITAS (projeto separado) é simulador de N-corpos 3D, sistemas reais (UA/dia/massa solar). Este módulo novo é sandbox didático 2D, 1 corpo central fixo + 1 corpo de prova, ancorado nos problemas do Moysés, em SI (km/s,min,kg). Não duplica: nunca tenta N-corpos, Hohmann, curva de luz.

## Sub-modo A — Órbita

Pergunta: dado r₀ e v₀, por que a trajetória é elipse (Kepler), e o que distingue cai/circular/elíptica/escapa? Invariante: T²=4π²a³/(GM) medido×fechada (erro<0,5%); E=½v²−GM/r constante (erro<1e-3). Fórmulas: F=GMm/r²; v_circular=√(GM/r); v_escape=√(2GM/r); T=2π√(a³/GM). Controles: planeta central (chip Terra/Lua/Sol/"buraco negro de Laplace"); r₀ (slider); v₀+ângulo por arrasto da ponta do vetor. Vetores: F(vermelho),v(azul); rastro fino da trajetória. Problemas: 10.2,10.4,10.6,10.7.

## Sub-modo B — Peso noutro mundo / medir G

Pergunta: quanto eu pesaria em outro planeta, e como Cavendish mediu G? Invariante: g=GM/r² bate com tabela NASA (erro<0,1%); F prevista de Cavendish bate com 2,38×10⁻⁴kgf (10.11, erro<1%). Controles: chip planeta/Lua (9 opções); slider altitude h∈[0,3R]; card "Balança de torção" m₁,m₂∈[0,1,2]kg, d∈[0,2,0,5]m. Problemas: 10.1,10.5,10.11.

## Sub-modo C — Campo dentro da esfera / túnel

Pergunta: por que g=0 dentro de casca oca e g∝r dentro de esfera maciça, e por que cair num túnel pelo centro da Terra dura o mesmo que orbitar rente ao solo? Invariante: T_túnel=T_órbita rasante (mesma Terra, 84,3min, erro<0,1%). Fórmulas: fora r≥R: g=GM/r²; dentro maciça: g=GMr/R³; dentro casca oca: g=0; túnel: x(t)=Rcos(ωt), ω=√(GM/R³). Controles: slider r(0 a 3R) com gráfico g(r) ao vivo (sparkline); botão "Cair no túnel". Problemas: 10.12,10.13.

## Dados e constantes

G=6,674×10⁻¹¹N·m²/kg² (CODATA); M_Terra=5,972×10²⁴kg,R_Terra=6371km (NASA); M_Lua=7,35×10²²kg (NASA); M_Sol=1,989×10³⁰kg,R_Sol=6,957×10⁵km (NASA); g de superfície por planeta (NASA Planetary Fact Sheet); c=2,998×10⁸m/s (CODATA, só no caso-limite "buraco negro de Laplace").

Decisões: Canvas 2D (plano orbital fixo); fórmula fechada da elipse como fonte da verdade, Euler semi-implícito só anima o traço; sub-modo C usa SHM fechado (força linear em r dentro de esfera uniforme = oscilador harmônico exato, não integração numérica).

## 5 detalhes

1. Invariante T_túnel=T_órbita rasante com os dois cards lado a lado (84,3min nos dois lados do livro). 2. Curva g×h com traço no "chão" mostrando a posição atual. 3. Chip "buraco negro de Laplace" troca rótulo para "R=raio de Schwarzschild", v_escape trava em c. 4. Pill Circular/Elíptica/Escapa/Colide sem re-layout. 5. Card Cavendish mostra resultado em kgf e N lado a lado.

## Fora de escopo

Fio retilíneo (10.16), anel (10.17) — geometrias específicas sem generalização. Três massas num triângulo (10.8) — nicho do ÓRBITAS. Duas massas livres mútuas (10.10) — já tratado em espírito por Momento/Foguete (cap.8, CM). Sirius binária (10.9) — preset do ÓRBITAS. Energia da órbita circular (10.3) — **delegado ao módulo de energia do cap.7** (outro agente). Esfera com cavidade (10.14) — campo não-radial, complexidade alta. Energia própria de esfera (10.15) — leitura estática, sem variável manipulável.
