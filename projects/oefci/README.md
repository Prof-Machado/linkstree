# OEFCI — Influência da Modelagem Matemática no Aprendizado de Física

Projeto 01 do portfólio · **[abrir no navegador](https://prof-machado.github.io/linkstree/projects/oefci/)**

Site do Trabalho de Conclusão de Curso de **Manuela Yasmin Menezes Machado** (UFPA · ICEN · FACFIS), com
orientação do Prof. Dr. Manoel Januário da Silva Neto. A pergunta da pesquisa: **sem a matemática, a compreensão
da Física melhora?** O site apresenta o problema, a metodologia, os resultados por série e os materiais da pesquisa.

---

## Estrutura de Pastas

```
oefci/
│
├── index.html              ← Página única com todas as seções do TCC
├── css/
│   └── styles.css          ← Layout da página sobre ../../css/system.css: grades, linha do tempo, métricas e materiais
└── js/
    └── script.js           ← Menu, tema, barra de progresso, contadores, abas e fluxograma
```

## Seções

| Âncora | Seção | Conteúdo |
|--------|-------|----------|
| `#hero` | Início | Título, autoria e orientação |
| `#visao-geral` | Visão geral | Panorama do estudo e números principais |
| `#problema` | Problema | Retirar a modelagem matemática melhora o desempenho em Física? |
| `#objetivos` | Objetivos | Metas pedagógicas do estudo |
| `#metodologia` | Metodologia | Abordagem quantitativa com instrumentos digitais |
| `#resultados` | Resultados | Desempenho por série e organização dos questionários |
| `#estrutura` | Estrutura | Arquitetura temática do TCC, capítulo por capítulo |
| `#materiais` | Materiais | PDF do TCC, slides, questionário SurveyHeart e plataforma OEFCI |
| `#contato` | Contato | Link para o portfólio da autora |

## Recursos da página

| Recurso | Como funciona |
|---------|---------------|
| Visual | Sistema de design do portfólio (`../../css/system.css`), com a paleta do LinkTree |
| Menu | Barra fixa com a seção atual destacada; no celular vira menu suspenso |
| Barra de progresso | Mostra quanto da página já foi lida |
| Contadores animados | Os números sobem até o valor quando a seção aparece |
| Abas | Resultados por série (setas ← → e Home/End no teclado) e, dentro delas, fluxograma e organização dos questionários |
| Acessibilidade | Link "Pular para o conteúdo", `aria-label` nos botões e conteúdo legível sem JavaScript |
| Dados estruturados | Schema.org `ScholarlyArticle` para buscadores |

## Arquivos opcionais

| Arquivo | Onde colocar | Se não estiver lá |
|---------|--------------|-------------------|
| PDF do TCC | `files/TCC-Manuela-Machado.pdf` | O botão mostra "Em breve" |
| Slides | `files/TCC-slides.pdf` | O botão mostra "Em breve" |
| Fluxograma | `fluxograma.html` | A aba Fluxograma some e a aba Organização abre no lugar |

Basta colocar o arquivo e publicar: a página detecta sozinha, sem mudar código.

## Rodar

Abra `index.html` no navegador, ou use um servidor local para o fluxograma carregar:

```bash
python -m http.server 8000
```

← [Voltar ao README principal](../../README.md)
