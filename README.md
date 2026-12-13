# **MACHADO — SITE PESSOAL**

<p align="center">
  <img src="https://readme-typing-svg.herokuapp.com?size=30&duration=3000&color=0A66C2&center=true&vCenter=true&width=900&lines=MACHADO;LinkTree+%2B+Portfolio;OEFCI+%7C+ISS+%7C+KUBRIK"/>
</p>
<p align="center">
<img src="https://img.shields.io/badge/HTML%20%7C%20CSS%20%7C%20JS-Web-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
<img src="https://img.shields.io/badge/Three.js-ISS%203D-000000?style=for-the-badge&logo=threedotjs" />
<img src="https://img.shields.io/badge/GitHub-Pages-222222?style=for-the-badge&logo=github" />
<img src="https://img.shields.io/badge/PWA-Offline-5A0FC8?style=for-the-badge" />
</p>


**LinkTree + Portfolio em uma única página**, publicada pelo GitHub Pages em
**[prof-machado.github.io/linkstree](https://prof-machado.github.io/linkstree/)**.

Quem chega vê primeiro o cartão de links, com foto, redes acadêmicas e formulário de contato.
Um cubo mágico flutua pela tela e, de tempos em tempos, convida a pessoa para o portfólio.
Um clique em **"Portfolio →"** desmonta o cartão: o nome cresce até virar título, os ícones voam para o menu
e os projetos surgem em cards. O botão **"Let's talk"** faz o caminho de volta.

Tudo é HTML, CSS e JavaScript puro: sem framework, sem build e sem servidor.

---

## Estrutura de Pastas

```
linkstree/
│
├── index.html              ← Página única (LinkTree + Portfolio)
├── README.md               ← Este arquivo
├── manifest.json           ← Configuração PWA (instalar como app no celular)
├── sw.js                   ← Service Worker: abre a página mesmo offline
├── LICENSE                 ← MIT
│
├── css/
│   ├── system.css          ← Sistema de design compartilhado: tokens, tipos e componentes ds- (usado pelo site e pelos 3 projetos)
│   └── styles.css          ← Todo o CSS unificado (prefixos: lt- | pf- | bg- | entity- | mode-)
│
├── js/
│   ├── logo.js             ← Logo animado: dois tesseratos girando em 4D (canvas)
│   ├── entity.js           ← Cubo mágico flutuante e balão de fala (Modo 1)
│   ├── form.js             ← Formulário de contato (Modo 1)
│   ├── transition.js       ← Transição morfológica entre os modos (principal)
│   └── portfolio.js        ← Slider de projetos ‹ › e contador 01 / 04 (Modo 2)
│
├── assets/
│   ├── foto-perfil.png     ← Quadro fixo do logo (reserva sem JavaScript, 512×512)
│   ├── bkgg.jpg            ← Foto de fundo (só LinkTree e Portfolio)
│   ├── favicon.svg         ← Ícone da aba (vetorial, redondo): um tesseracto no disco azul aço
│   ├── favicon.png         ← Mesmo ícone em PNG, para navegadores sem SVG (64×64)
│   ├── icon-192.png        ← Ícone PWA / iOS
│   ├── icon-512.png        ← Ícone PWA (tela inicial)
│   ├── preview.png         ← Preview de link no WhatsApp, LinkedIn etc. (800×800)
│   ├── lattes.png          ← Ícone Lattes
│   ├── linkedin.png        ← Ícone LinkedIn
│   ├── github.png          ← Ícone GitHub
│   ├── microsoft.png       ← Ícone Microsoft
│   ├── even3.png           ← Ícone Even3
│   └── email.png           ← Ícone E-mail
│
└── projects/               ← Um projeto por pasta, cada um com o seu README
    │                         Todos carregam ../../css/system.css e o favicon de ../../assets/
    │
    ├── oefci/              ← Projeto 01: TCC sobre modelagem matemática no ensino de Física
    │   ├── index.html      ← Página do TCC (seções, resultados por série, materiais)
    │   ├── README.md
    │   ├── css/styles.css  ← Layout sobre o sistema de design
    │   ├── js/script.js    ← Menu, abas, contadores, barras, downloads opcionais
    │   └── files/          ← (opcional) TCC e slides em PDF; some da página enquanto não existir
    │
    ├── iss/                ← Projeto 02: Rastreamento 3D da ISS em tempo real
    │   ├── index.html      ← Cena 3D + painel com 6 abas
    │   ├── README.md
    │   ├── assets/terra.glb← Modelo 3D da Terra
    │   ├── css/style.css   ← Layout da cena e do painel
    │   └── js/
    │       ├── config.js       ← Constantes, API e satélites
    │       ├── orbital-calc.js ← Mecânica orbital (posição, período, passagens)
    │       └── main.js         ← Cena Three.js, telemetria, câmera, painéis
    │
    └── kubrik/             ← Projeto 03: Resolvedor do cubo mágico em três eixos
        ├── index.html      ← Vistas X/Y/Z, vista 3D, painéis e controles
        ├── README.md
        ├── css/style.css   ← Layout das vistas e painéis
        └── js/script.js    ← Cubo N×N, giros físicos, solvers, quaternions
```

---

## Sites

| Endereço | O que abre |
|----------|------------|
| [prof-machado.github.io/linkstree](https://prof-machado.github.io/linkstree/) | LinkTree (Modo 1) e Portfolio (Modo 2) |
| [/projects/oefci/](https://prof-machado.github.io/linkstree/projects/oefci/) | OEFCI |
| [/projects/iss/](https://prof-machado.github.io/linkstree/projects/iss/) | ISS |
| [/projects/kubrik/](https://prof-machado.github.io/linkstree/projects/kubrik/) | KUBRIK |

---

## Projetos do Portfolio

| #  | Projeto | O que é | Tecnologias | Abrir |
|----|---------|---------|-------------|-------|
| 01 | **OEFCI**  | Site do TCC: influência da modelagem matemática no aprendizado de Física no ensino médio | HTML · CSS · JS | [projects/oefci](https://prof-machado.github.io/linkstree/projects/oefci/) |
| 02 | **ISS**    | Centro de monitoramento: posição real da Estação Espacial Internacional sobre uma Terra 3D | Three.js r128 · API wheretheiss.at | [projects/iss](https://prof-machado.github.io/linkstree/projects/iss/) |
| 03 | **KUBRIK** | Cubo mágico N×N com vistas X, Y e Z, resolução passo a passo e as equações de cada movimento | Canvas 2D · teoria de grupos | [projects/kubrik](https://prof-machado.github.io/linkstree/projects/kubrik/) |
| 04 | **D20**    | Em desenvolvimento: aparece no portfólio como "Coming soon" | — | — |

Cada projeto tem um botão **← Portfólio** que leva de volta à página principal.

---

## Lógica de Modos

| Modo      | ID do elemento     | Prefixo CSS | Gatilho de entrada                                 |
|-----------|--------------------|-------------|----------------------------------------------------|
| LinkTree  | `#mode-linktree`   | `lt-`       | Padrão ao carregar / botão no Portfolio            |
| Portfolio | `#mode-portfolio`  | `pf-`       | Botão "Portfolio →" no balão da entidade           |

### Como a transição acontece (`transition.js`)

Nada é clonado: os **próprios elementos** viajam até o lugar deles no outro modo (técnica FLIP: medir a
posição inicial e a final, e animar só `transform`). Por isso o texto pousa exatamente sobre o destino.

| Etapa | LinkTree → Portfolio | Portfolio → LinkTree |
|-------|----------------------|----------------------|
| 1 | O Portfolio aparece por baixo, invisível, e cada destino é medido | O LinkTree aparece por baixo, sem o vidro, e cada destino é medido |
| 2 | O vidro do cartão se dissolve; foto, divisória e formulário saem | Cards, botão e slider saem; o vidro do menu se dissolve |
| 3 | Nome → título · cargo → descrição · UFPA → logo · 6 ícones → menu | Título → nome · descrição → cargo · logo → UFPA · menu → grade de ícones |
| 4 | O vidro do menu volta e o resto entra em cascata | O vidro do cartão volta e foto, divisória e formulário entram em cascata |
| 5 | Troca final sem piscar: a origem some no exato quadro em que o destino aparece | Idem |

| Atalho | Ação |
|--------|------|
| `Esc` no Portfolio | Volta para o LinkTree |
| `←` `→` no Portfolio | Passa os cards de projeto |
| Sistema com "reduzir movimento" | A transição vira um cross-fade simples, sem deslocamentos |

A entidade (cubo) para de se mover e some ao entrar no Portfolio (`entityModule.hide()`), e volta no retorno (`entityModule.show()`).

## Classes de transição (CSS)

| Classe          | Estado                          |
|-----------------|---------------------------------|
| `mode-active`   | Modo visível e interativo       |
| `mode-hidden`   | Modo oculto (opacity 0, blur)   |
| `lt-ready`      | Fim da abertura do cartão: o JS assume as animações |
| `lt-dissolve`   | Vidro do cartão do LinkTree se dissolvendo |
| `pf-dissolve`   | Vidro do menu do Portfolio se dissolvendo |
| `is-current`    | Card de projeto selecionado pelo slider |

## Sistema de design (`css/system.css`)

Um só arquivo dá a identidade visual de tudo: LinkTree, Portfolio, ISS, KUBRIK e OEFCI. A estrutura segue uma biblioteca de componentes no estilo Apple; a cor é a paleta de sempre do LinkTree.

| Grupo | O que define |
|-------|--------------|
| Paleta | Fundo `#0f1a24` (+ foto `bkgg.jpg` só no LinkTree e no Portfolio), azul aço `#83a8ba` (e tons `--steel-2`, `--steel-3`), vidro branco translúcido |
| Papéis | `--label` a `--label-4` (texto), `--bg`, `--fill`, `--sep`, cores de estado `--green`, `--red`, `--orange` |
| Tipos | Fonte do sistema (`--font`), escala Large 34 · Title 28/22/20 · Headline 17 · Body 17 · Footnote 13 · Caption 12; números tabulares |
| Espaço | Grade de 8 pt (`--s-1` a `--s-16`), coluna de leitura 680 px, raios 8–22 px e pílula |
| Componentes | `ds-btn` (preenchido, com borda, texto, vidro), `ds-localnav`, `ds-segmented`, `ds-field`, `ds-switch`, `ds-progress`, `ds-tile`, `ds-stat`, `ds-pill`, `ds-callout`, `ds-footer` |

Regras usadas em todas as páginas: um só botão preenchido por tela; vidro só sobre conteúdo com cor (foto, cena 3D); campos com 44 pt e anel de foco de 3 pt; nada de pesos finos; cor só para estado, não para decorar; textos curtos, em palavras-chave. Nos projetos o fundo é só a paleta (`ds-backdrop`), sem foto; a foto fica no LinkTree e no Portfolio.

## Logo (`js/logo.js`)

| Parte | Como funciona |
|-------|---------------|
| Forma | Dois tesseratos (hipercubos 4D) com núcleo de três pontos, como no desenho original |
| Movimento | Rotação nos planos XW e YZ, projeção 4D → 3D em perspectiva e 3D → 2D em vista oblíqua; os dois giram em fases opostas (~20 s por volta) |
| Acabamento | Espessura e opacidade das arestas seguem a profundidade; disco claro com gradiente |
| Economia | Para quando sai da tela, quando o Portfolio está ativo ou a aba está oculta; com movimento reduzido fica num quadro fixo |
| Ícones | `favicon.svg`, `favicon.png`, `icon-192.png`, `icon-512.png` e `foto-perfil.png` são gerados pela mesma função (`MachadoLogo.drawMark`) |

## Prefixos de nomenclatura (evitar conflitos de CSS)

- `lt-`       → Todos os elementos do LinkTree
- `pf-`       → Todos os elementos do Portfolio
- `bg-`       → Camadas de fundo global (compartilhadas)
- `entity-`   → Entidade flutuante e seus componentes
- `mode-`     → Wrappers e classes de controle de modo
- `ds-`       → Componentes do sistema de design (`css/system.css`)

---

## A entidade flutuante (`entity.js`)

| Comportamento | O que faz |
|---------------|-----------|
| Cubo mágico 3D | Um cubo 3×3 de verdade: 27 peças com cores fixas. Ele embaralha com 14 giros de camada e se resolve com os giros inversos, em ordem contrária, até cada cor voltar à sua face. Pausa 2,2 s resolvido e recomeça |
| Movimento | Física simples: atração para um alvo, atrito e velocidade máxima |
| Repulsão | Desvia do cartão central para nunca cobrir o conteúdo |
| Curiosidade | Foge do mouse quando ele chega perto |
| Rastro | Pontos que somem atrás do cubo enquanto ele anda |
| Celular | Na tela pequena o cubo fica parado no canto superior direito, menor, sem cobrir os ícones nem o formulário |
| Aparência | Translúcido e fosco (72 % de opacidade); fica nítido com o mouse em cima ou com foco do teclado |
| Balão de fala | "Hi! See my work", com o botão que abre o Modo 2. Aparece sozinho de tempos em tempos, ou na hora com um clique/toque no cubo (ou `Tab` + `Enter`). Enquanto o balão está aberto o cubo para, e o mouse sobre ele o mantém aberto |

## Formulário de contato (`form.js`)

O site é estático, então não há servidor para receber mensagens. O formulário valida os campos e abre o
aplicativo de e-mail de quem escreve, com destinatário, assunto e texto já preenchidos. Nenhum dado fica guardado no site.

## Slider de projetos (`portfolio.js`)

- As setas **‹ ›** e as setas do teclado passam de um card para outro, e o contador mostra `01 / 04`.
- Passar o mouse sobre um card também atualiza o contador.
- Os ícones de links (Lattes, LinkedIn, GitHub, Microsoft Learn, Even3, E-mail) crescem e ganham azul aço mais forte no destaque, no mouse e no teclado.
- No celular, os cards viram uma faixa horizontal com rolagem e encaixe.

---

## Rodar no computador

Basta um servidor local, porque o Service Worker não funciona abrindo o arquivo direto:

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000/`.

## Publicar

O GitHub Pages publica a branch `main`, pasta raiz. Todo `push` na `main` atualiza o site em cerca de 1 minuto.

## Adicionar um projeto novo

1. Crie `projects/<nome>/` com `index.html`, `css/`, `js/` e um `README.md`. Carregue `../../css/system.css` antes do CSS do projeto e use os tokens e componentes `ds-`.
2. Use só caminhos relativos (`css/style.css`, nunca `/CODE/...`), porque o site mora em `/linkstree/`.
3. Coloque o botão de volta: `<a href="../../">← Portfólio</a>`.
4. No `index.html`, troque o card "Coming soon" ou acrescente um `<a class="pf-card pf-card--small" href="projects/<nome>/">`. O contador se ajusta sozinho.

---

## Licença

MIT. Veja [LICENSE](LICENSE).

**MACHADO, M. Y. M.** · [Lattes](http://lattes.cnpq.br/3291431101358065) · [LinkedIn](https://www.linkedin.com/in/profmachado/) · [GitHub](https://github.com/Prof-Machado)
<!-- REPOS -->
---

## Repositórios

| Tema | Repositório | O que é |
|---|---|---|
| Site | **linkstree** (este) | LinkTree + Portfólio · OEFCI, ISS, KUBRIK |
| Posts do LinkedIn | [math-physics-code-plots](https://github.com/Prof-Machado/math-physics-code-plots) | Códigos curtos + gráfico · ter/qui |
| Posts do LinkedIn | [math-physics-js-animations](https://github.com/Prof-Machado/math-physics-js-animations) | Animações HTML/CSS/JS · sáb |
| Posts do LinkedIn | [physics-chemeng-simulations-tables](https://github.com/Prof-Machado/physics-chemeng-simulations-tables) | Simulações + tabela · dom |
| Física e matemática computacional | [OCTAVE_CODES-PHYSICS](https://github.com/Prof-Machado/OCTAVE_CODES-PHYSICS) | Métodos numéricos em Octave · UFPA |
| Física e matemática computacional | [MATHEMATICA_CODES_FUNCTIONS](https://github.com/Prof-Machado/MATHEMATICA_CODES_FUNCTIONS) | Funções em Wolfram Mathematica |
| HackaTruck MakerSpace | [Desafios-HackaTruck-MakerSpace](https://github.com/Prof-Machado/Desafios-HackaTruck-MakerSpace) | Aulas e desafios Swift |
| HackaTruck MakerSpace | [Hacka.Nutri](https://github.com/Prof-Machado/Hacka.Nutri) | App de saúde · Swift, IA, IoT |
