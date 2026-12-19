# Orbital Mechanics Lab — Centro de Monitoramento Espacial

Projeto 04 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/iss/)**

Posição da Estação Espacial Internacional em tempo real sobre uma Terra 3D. A posição vem de uma API
pública a cada poucos segundos; entre as leituras, a órbita é calculada pela mecânica orbital. Os dados
aparecem num painel com abas.

---

## Estrutura de Pastas

```
iss/
│
├── index.html              ← Tela de carregamento, viewport 3D, HUDs e painel "Mission Control"
├── css/
│   └── style.css           ← Layout da cena e do painel sobre ../../css/system.css: HUDs de vidro, abas segmentadas, listas agrupadas
├── js/
│   ├── config.js           ← Configurações: API, taxa de atualização, cores e opções de exibição
│   ├── orbital-calc.js     ← Cálculos orbitais: período, velocidade, posição e próximas passagens
│   └── main.js             ← Cena Three.js, Terra, ISS, órbita, câmera, API e interface
└── assets/
    └── terra.glb           ← Modelo 3D da Terra (12,9 MB)
```

## Painéis

| Aba | Conteúdo |
|-----|----------|
| ISS | Latitude, longitude, altitude, velocidade, período, inclinação, posição e gráfico de altitude |
| Tempo | Data simulada, velocidade do tempo, rotação da Terra e localização do observador |
| Câmera | Livre, seguindo a ISS ou vista da Terra; camadas da cena |
| Modelo ISS | **SIMPLES** (leve) ou **DETALHADO**: treliça, 8 asas solares com células, radiadores, módulos americanos e russos e naves acopladas, modelado em código, sem download |
| Passagens | Próximas passagens sobre o seu local (o painel na cena mostra a contagem regressiva real) |
| Sobre | Números da estação em tabela e agências parceiras |
| Dados | Sincronização com a API, satélites e fontes |

## Fontes de dados

| Fonte | Uso |
|-------|-----|
| [wheretheiss.at](https://wheretheiss.at) | Posição, altitude e velocidade da ISS em tempo real (sem chave de API) |
| [CelesTrak](https://celestrak.org) | Elementos orbitais (TLE) de referência |
| Texturas do three.js (jsDelivr) | Mapa diurno, especular e de relevo da Terra procedural |

Se a internet cair, a simulação continua pela órbita calculada, e a aba Dados mostra **Modo offline**.

## Como funciona

| Parte | Descrição |
|-------|-------|
| Escala | 1 unidade = 1 km; a Terra tem raio de 6371 (o `terra.glb` mede 1000 unidades e é escalado por 6371/500) |
| Órbita | Inclinação de 51,6°, cerca de 420 km de altitude, período de cerca de 92,7 min |
| Terra | Carrega o `terra.glb`; se falhar, usa a esfera com texturas |
| Câmera | A proporção acompanha o tamanho real da área 3D (sem achatar a Terra) |

## Simplificação assumida (propagação orbital)

A posição de qualquer satélite (ISS e os demais em "Dados › Satélites": Hubble, Tiangong/CSS,
GPS) vem de mecânica kepleriana pura (dois corpos) a partir do TLE, com precessão nodal J2 —
**sem SGP4 completo e sem arrasto atmosférico**. Isso é preciso por poucos dias a partir da
época do TLE; depois disso o erro cresce e os elementos ficam desatualizados. Os TLEs embutidos
em `js/orbital-calc.js` (`KNOWN_SATELLITES`) têm a época anotada em comentário e precisam ser
trocados manualmente por um TLE mais novo do [CelesTrak](https://celestrak.org) de tempos em
tempos. A sincronização automática ao vivo (Celestrak por CATNR) só existe para a ISS.

## Rodar

Precisa de um servidor local, porque o navegador bloqueia o `terra.glb` aberto direto do disco:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000/`.

← [Voltar ao README principal](../../README.md)
