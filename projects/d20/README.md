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
| Aleatoriedade | + teste de corridas de Wald–Wolfowitz (1940), acima/abaixo da mediana teórica |
| Chance vs. CD | P(total ≥ CD) lida direto na pmf — a pergunta de mesa do d20+mod vs. CD (SRD 5e) |
| Sorteio | `crypto.getRandomValues` com rejeição (sem viés) |

### Simplificações assumidas

- **Corridas:** o teste de Wald–Wolfowitz aqui olha só a sequência binária
  "acima/abaixo da mediana teórica" dos totais rolados, na ordem em que
  saíram. Não é a bateria completa de testes de independência (não olha
  autocorrelação, lacunas, pôquer etc.) — é um segundo invariante simples
  ao lado do χ², não uma auditoria de aleatoriedade completa.
- **Dado viciado:** o interruptor "Dado viciado" desloca o centro de massa
  simulado deixando a gravidade gerar um torque constante sobre esse
  deslocamento a cada passo de física. É uma escolha de design para
  produzir um viés controlado e testável pelo χ²/corridas — não uma
  medida física real de dado viciado (a inércia continua isotrópica, e o
  deslocamento não altera os vértices de contato nem o desenho na tela).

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
