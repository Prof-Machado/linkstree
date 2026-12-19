# Statistical Lab — Dados poliédricos

Projeto 03 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/d20/)**

Dados de d4 a d100 rolando com física de corpo rígido numa bandeja 3D, desenhada sem bibliotecas. O teste χ² responde à pergunta: os dados são justos?

---

## Física e estatística

| Item | Método |
|---|---|
| Dados | d4, d6, d8, d10 (trapezoedro pentagonal), d12, d20 e d100 (dois d10); faces opostas somam n + 1 |
| Física | Impulsos nos vértices a 240 Hz, restituição e atrito de Coulomb; mesa de madeira, feltro ou vidro |
| Resultado | A face voltada para cima (no d4, o vértice de cima) |
| Notação | `2d20+3`, `4d6kh3`, `d20adv`, `d20dis`, `d%` |
| Distribuição | Exata, por convolução |
| Justiça | χ² de aderência com p-valor pela função gama incompleta |
| Sorteio | `crypto.getRandomValues` com rejeição (sem viés) |

## Controles

| Controle | Função |
|---|---|
| **Rolar** / `Espaço` | Arremessa os dados |
| Arrastar na bandeja | Arremessa com a força do gesto |
| `1`–`7` / `Backspace` | Escolhe o dado / remove o último |
| Simular 10 000 | Rolagens rápidas por sorteio para o χ² |

## Estrutura

```
d20/
├── index.html
├── css/style.css
├── js/geometry.js   ← poliedros e numeração
├── js/physics.js    ← corpo rígido
├── js/render.js     ← renderizador 3D em Canvas 2D
├── js/stats.js      ← notação, distribuições e χ²
├── js/app.js        ← interface
└── tests/stats.test.mjs
```

Testes: `node tests/stats.test.mjs`.
