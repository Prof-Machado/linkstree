# Astronomy Lab — Gravitação de N corpos

Projeto 01 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/orbitas/)**

Simulador gravitacional em 3D com sistemas reais. A energia total e o momento angular ficam na tela: a deriva |ΔE/E₀| prova que o integrador está certo.

---

## Sistemas

| Sistema | Dados |
|---|---|
| Sistema Solar | Elementos J2000 (JPL, "Approximate Positions of the Planets"), massas IAU, com Plutão |
| Terra–Lua | Elementos lunares de Meeus |
| Estrelas binárias | Kepler-16 com o planeta circumbinário (Doyle et al., 2011) |
| Figura-8 | Condições iniciais de Simó (Chenciner–Montgomery) |
| Troianos | Sol–Júpiter com asteroides em L4, L5 e em ferradura |
| TRAPPIST-1 | 7 planetas (Agol et al., 2021) |
| Espaço livre | Uma estrela para montar o seu sistema |

## Física

| Item | Método |
|---|---|
| Unidades | UA, dia e massa solar; G = k² = 2,959122 × 10⁻⁴ UA³/(M☉·d²) |
| Integrador | Velocity Verlet (simplético) ou RK4, com suavização de Plummer |
| Colisões | Fusão inelástica que conserva massa e momento |
| Órbita de cada corpo | a, e, período medido (contagem de voltas) × T de Kepler 2π√(a³/μ), e velocidade de escape |

## Aba Observação

Ao lado da aba 3D, mostra o que um telescópio "veria" do sistema:

| Sistema | Curva |
|---|---|
| Sistema Solar, TRAPPIST-1 | Curva de luz: fluxo estelar relativo, com a queda geométrica da sobreposição estrela–corpo (sem escurecimento de limbo) |
| Estrelas binárias | Velocidade radial sintética da estrela mais massiva, projetada na linha de visada |

**Simplificação assumida:** a linha de visada é fixa pela inclinação de câmera do preset no instante em que o sistema é carregado — não é ajustável nesta rodada, mesmo girando a câmera na aba 3D. Para torná-la ajustável, bastaria trocar `linhaDeVisada` (js/app.js) por um ângulo controlado por um `ds-range` próprio.

## Transferência de Hohmann

No card "Corpo", o botão **Transferir** calcula Δv e tempo de viagem (equação vis-viva) entre o corpo selecionado e outro do mesmo primário (ex.: Terra → Marte no Sistema Solar) e desenha a elipse de transferência sobre o canvas 3D. Supõe órbitas circulares e coplanares, como o cálculo clássico de Hohmann.

## Vetor de força

Ao lado dos vetores de velocidade e aceleração, a chave **Vetor força** (painel Visual) desenha F = m·a por corpo (`Sistema.forcas()`, cap. 03 de `physics.js`), reaproveitando a aceleração par a par já calculada em `acel()`. Cor verde, para não colidir com o aço (v) e o laranja (a).

## Alça de massa

No card "Corpo", a massa do corpo selecionado vira um controle deslizante em escala log (ligado direto a `sim.m[i]`, sem clonar o sistema). Disponível só fora do preset Figura-8 (adimensional) e nunca na estrela central de um sistema real (Sol, binárias) — para não quebrar a hierarquia orbital que o preset descreve. No preset "Lançar corpo" a estrela também pode ser ajustada, já que não há hierarquia fixa ali. Arrastar reinicia o invariante de referência (E₀), como depois de uma fusão.

## Ir para uma data

No card "Tempo", o campo de data (só nos presets com época real: Solar e Terra–Lua) reconstrói o sistema na nova data trocando a longitude média L pelo valor em J2000+dias (movimento médio de Kepler, `planeta()`/`elementosParaEstado` em `presets.js`). **Simplificação assumida:** no par Terra–Lua, o deslocamento usa o movimento médio da órbita relativa Terra–Lua, não as perturbações do Sol sobre ela (precessão da linha dos nós e do periélio lunar) — por isso a posição real da Lua se afasta aos poucos da aproximada, conforme "dias" cresce. Elementos válidos só de 1800 a 2050 (Standish, tabela 1); fora disso, o ano pedido é fixado na borda com um aviso.

## Tamanho real × tamanho visível

A chave **Tamanho real** (painel Visual) troca o raio do corpo na tela, de uma escala log legível (padrão) para o raio físico projetado em UA. **Simplificação assumida:** com o raio real, a maioria dos corpos fica sub-pixel (um planeta real, visto do Sistema Solar inteiro, é pontos); o raio mínimo de clique (16 px) é mantido mesmo assim, para dar para selecionar o corpo.

## Controles

| Controle | Função |
|---|---|
| **Lançar corpo** | Arraste no plano: o arrasto é a velocidade, com a trajetória prevista tracejada |
| Arrastar com Shift / dois dedos | Gira a câmera; roda ou pinça faz zoom |
| Duplo clique | Segue o corpo |
| `Espaço` `R` `T` `V` `+` `−` `1`–`7` | Pausa, reinicia, rastros, vetores, velocidade e sistemas |

## Estrutura

```
orbitas/
├── index.html
├── css/style.css
├── js/physics.js     ← Kepler, Verlet, RK4, invariantes
├── js/presets.js     ← sistemas e fontes
├── js/render.js      ← câmera 3D em Canvas 2D
├── js/app.js         ← interface
└── tests/physics.test.mjs
```

Testes: `node tests/physics.test.mjs` (período da Terra, deriva de energia em 100 anos, figura-8, Kepler).
