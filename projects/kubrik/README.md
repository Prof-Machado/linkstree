# Combinatorics Lab — Rubik's Cube Solver · Tri-Axial Visualizer

Projeto 05 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/kubrik/)**

Um cubo mágico de 2×2 a 5×5 visto por quatro janelas ao mesmo tempo: uma para cada eixo (X, Y e Z) e uma
perspectiva principal que gira com o mouse. Cada movimento aparece também como matemática: a permutação das
peças, o ciclo que ela forma e a rotação em quaternion.

---

## Estrutura de Pastas

```
kubrik/
│
├── index.html              ← Interface: cabeçalho, 4 viewports, painel de equações e barra lateral
├── css/
│   └── style.css           ← Layout das janelas e painéis sobre ../../css/system.css (as cores das faces do cubo ficam no JS)
└── js/
    ├── quaternion.js       ← Matemática 3D: quaternions e vistas ortográficas
    ├── cube.js             ← Classe Cube: estado dos adesivos e giro de camadas
    ├── solver.js           ← Algoritmos de resolução (histórico invertido, IDA*)
    ├── render.js           ← Renderer 3D: projeção, pintura e animação de giro
    └── app.js              ← Classe App: interface, HUD, entrada e laço de render
```

## Controles

| Controle | Função |
|----------|--------|
| **Embaralhar** | Aplica movimentos aleatórios ao cubo |
| **▶ Resolver** | Calcula a solução com o algoritmo escolhido e anima movimento por movimento |
| **Passo a Passo** | Executa a solução um movimento por vez |
| **Equações** | Mostra a permutação, os ciclos e a rotação de cada movimento |
| **N =** (2 a 5) | Muda o tamanho do cubo |
| **Speed / Pausa** | Velocidade da animação e pausa entre movimentos |
| **Movimentos manuais** | Botões R, L, U, D, F, B e as versões inversas e duplas |
| **↩ Undo / Inverter Sol.** | Desfaz o último movimento / inverte a sequência encontrada |

## Algoritmos

| Opção no menu | Método |
|---------------|-------------------|
| Inversão de Histórico | Desfaz o embaralhamento e os giros manuais na ordem contrária |
| IDA* — caminho mais curto | Busca em profundidade iterativa pela menor sequência. Se a busca passar de 1,5 s, usa a inversão de histórico |

O painel mostra o estado (resolvido ou não, adesivos fora do lugar, movimentos), a permutação σ em ciclos e a última rotação (matriz e quaternion).

## Como funciona

| Parte | Descrição |
|-------|-------|
| Estado | 54 adesivos (6·N²); cada movimento é uma permutação calculada da geometria 3D: gira a posição e a normal de cada adesivo da camada 90° em torno do eixo da face |
| Rotação | Quaternions, para girar sem acumular erro e sem travar eixos |
| Desenho | Canvas 2D com o algoritmo do pintor (desenha do fundo para a frente) |
| Matemática | A permutação de cada movimento é escrita como produto de ciclos |

## Rodar

Abra `index.html` no navegador. Não há dependências nem build.

← [Voltar ao README principal](../../README.md)
