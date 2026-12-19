# Combinatorics Lab — Tri-Axial Visualizer

Projeto 05 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/kubrik/)**

Três quebra-cabeças de giro vistos por quatro janelas ao mesmo tempo: uma para cada eixo (X, Y e Z) e uma
perspectiva principal que gira com o mouse. O seletor **Formato** troca entre:

- **Cubo N×N** (2×2 a 5×5) — camadas completas, com animação de giro.
- **Pyraminx** — tetraedro de 4 faces; cada um dos 4 vértices gira a ponta (3 adesivos de canto), o corpo
  central (o resto de cada face) fica parado. Simplificação deliberada do Pyraminx real — ver "Limitações".
- **Skewb** — cubo cortado pelas 4 diagonais (sem camada do meio); cada um dos 8 vértices gira 120° o canto
  mais próximo + os 3 cantos vizinhos por aresta + os 3 centros de face que o tocam; os 6 centros nunca trocam
  de face (só giram no lugar, sem efeito visual — sticker de cor única).

Cada movimento também aparece como matemática: a permutação das peças, o ciclo que ela forma e a rotação em
quaternion.

---

## Estrutura de Pastas

```
kubrik/
│
├── index.html              ← Interface: cabeçalho, 4 viewports, painel de equações e barra lateral
├── css/
│   └── style.css           ← Layout das janelas e painéis sobre ../../css/system.css (as cores das faces ficam no JS)
└── js/
    ├── quaternion.js       ← Matemática 3D: quaternions e vistas ortográficas
    ├── cube.js             ← Classe Cube: estado dos adesivos e giro de camadas (Cubo N×N)
    ├── shapes.js           ← Classes Pyraminx e Skewb: estado dos adesivos e giros de vértice
    ├── solver.js           ← Algoritmos de resolução (histórico invertido, IDA*)
    ├── render.js           ← Renderer 3D: projeção, pintura e desenho dos 3 formatos
    └── app.js              ← Classe App: interface, HUD, entrada, troca de formato e laço de render
```

## Controles

| Controle | Função |
|----------|--------|
| **Embaralhar** | Aplica movimentos aleatórios ao cubo |
| **▶ Resolver** | Calcula a solução com o algoritmo escolhido e anima movimento por movimento |
| **Passo a Passo** | Executa a solução um movimento por vez |
| **Equações** | Mostra a permutação, os ciclos e a rotação de cada movimento |
| **Formato** | Troca entre Cubo N×N, Pyraminx e Skewb |
| **N =** (2 a 5) | Muda o tamanho do cubo (só ativo no formato Cubo) |
| **Speed / Pausa** | Velocidade da animação e pausa entre movimentos |
| **Movimentos manuais** | Cubo: R, L, U, D, F, B (+ inversas/duplas). Pyraminx: os 4 vértices U, L, R, B (+ inversas). Skewb: os 8 vértices URF, ULF, … (+ inversas) |
| **↩ Undo / Inverter Sol.** | Desfaz o último movimento / inverte a sequência encontrada |

## Algoritmos

| Opção no menu | Método |
|---------------|-------------------|
| Inversão de Histórico | Desfaz o embaralhamento e os giros manuais na ordem contrária. É o único método usado no Pyraminx e no Skewb |
| IDA* — caminho mais curto | Busca em profundidade iterativa pela menor sequência (só disponível no Cubo N×N — a opção fica desabilitada nos outros formatos). Se a busca passar de 1,5 s, usa a inversão de histórico |

O painel mostra o estado (resolvido ou não, adesivos fora do lugar, movimentos), a permutação σ em ciclos e a última rotação (matriz e quaternion).

## Como funciona

| Parte | Descrição |
|-------|-------|
| Estado (Cubo) | 6·N² adesivos; cada movimento é uma permutação calculada da geometria 3D: gira a posição e a normal de cada adesivo da camada 90° em torno do eixo da face |
| Estado (Pyraminx) | 16 adesivos (4 faces × 4: 3 cantos + 1 centro). Cada vértice gira os 3 adesivos de canto das 3 faces vizinhas; o centro nunca se move |
| Estado (Skewb) | 30 adesivos (8 cantos × 3 + 6 centros). Cada vértice gira 120° em torno da diagonal que passa por ele, usando a fórmula fechada R = D·P·D (D = sinais do vértice, P = permutação cíclica x→y→z→x) — sem casar pontos por aproximação |
| Rotação | Quaternions, para girar sem acumular erro e sem travar eixos |
| Desenho | Canvas 2D com o algoritmo do pintor (desenha do fundo para a frente) |
| Matemática | A permutação de cada movimento é escrita como produto de ciclos |

## Limitações conhecidas (Pyraminx e Skewb)

- **Sem animação de giro**: o Cubo N×N anima a camada girando; Pyraminx e Skewb aplicam o movimento
  instantaneamente. Generalizar a animação de fatia pras geometrias de vértice ficou fora do escopo desta
  rodada.
- **Pyraminx simplificado**: só tem os giros de ponta (4 vértices), igual ao Pyraminx real nesse detalhe —
  mas o Pyraminx real também tem um giro de camada maior (que mistura as 3 faces inteiras, não só o canto)
  que não foi implementado aqui. O corpo central de cada face fica sempre correto.
- **Megaminx não entrou** nesta rodada (dodecaédrico, 12 faces, grupo muito maior) — fica para depois, se
  sobrar tempo.

## Rodar

Abra `index.html` no navegador. Não há dependências nem build.

← [Voltar ao README principal](../../README.md)
