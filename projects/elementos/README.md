# Chemical Lab — Tabela periódica 3D

Projeto 02 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/elementos/)**

Os 118 elementos em CSS 3D, com cinco arranjos e as propriedades em relevo. A temperatura muda o estado físico de cada elemento a 1 atm.

---

## Arranjos

| Arranjo | O que mostra |
|---|---|
| Tabela | A forma clássica (IUPAC 2021: Lu e Lr no grupo 3) |
| Relevo | Cada elemento vira uma coluna com altura igual à propriedade escolhida |
| Espiral | Um período por volta |
| Esfera | Distribuição de Fibonacci |
| Blocos | Camadas s, f, d e p na ordem de preenchimento |

## Dados

| Campo | Fonte |
|---|---|
| Massa atômica | IUPAC/CIAAW 2021; instáveis com o número de massa entre colchetes |
| Eletronegatividade, fusão, ebulição, densidade | CRC Handbook; valor estimado fica vazio |
| Configuração eletrônica | Aufbau com as 20 exceções reais (NIST); a partir do Z 110, prevista |
| Nomes | Português (IUPAC/SBQ) |

## Controles

| Controle | Função |
|---|---|
| Arrastar / roda / pinça | Gira e aproxima |
| Clique no elemento | Ficha com o modelo de Bohr animado |
| Temperatura (0–6000 K) | Sólido, líquido ou gasoso a 1 atm |
| `1`–`5` `/` setas `Esc` | Arranjos, busca, vizinhos e fechar a ficha |

## Estrutura

```
elementos/
├── index.html
├── css/style.css
├── js/data.js       ← 118 elementos
├── js/layouts.js    ← 5 arranjos
├── js/atom.js       ← modelo de Bohr
├── js/app.js        ← câmera e interface
└── tests/data.test.mjs
```

Testes: `node tests/data.test.mjs` (Z, camadas, configurações, faixas e valores de referência).
