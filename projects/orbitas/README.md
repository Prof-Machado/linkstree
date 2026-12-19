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
