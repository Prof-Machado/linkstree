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


Site pessoal e portfólio de **Manuela Yasmin Menezes Machado**, publicado pelo GitHub Pages em
**[prof-machado.github.io/linkstree](https://prof-machado.github.io/linkstree/)**.

A página reúne os links acadêmicos e profissionais, um formulário de contato e o portfólio de projetos.
Feita em HTML, CSS e JavaScript, sem framework e sem etapa de build. Funciona offline como PWA.

---

## Projetos

| # | Projeto | Descrição | Tecnologias | Abrir |
|---|---------|-----------|-------------|-------|
| 01 | **OEFCI** | Site do TCC sobre a influência da modelagem matemática no aprendizado de Física no ensino médio | HTML · CSS · JS | [projects/oefci](https://prof-machado.github.io/linkstree/projects/oefci/) |
| 02 | **ISS** | Posição da Estação Espacial Internacional em tempo real sobre uma Terra 3D | Three.js · API wheretheiss.at | [projects/iss](https://prof-machado.github.io/linkstree/projects/iss/) |
| 03 | **KUBRIK** | Cubo mágico N×N com vistas nos eixos X, Y e Z, resolução passo a passo e a matemática de cada movimento | Canvas 2D · teoria de grupos | [projects/kubrik](https://prof-machado.github.io/linkstree/projects/kubrik/) |

Cada projeto tem um README próprio na sua pasta.

---

## Estrutura

```
linkstree/
├── index.html          ← Página principal (links e portfólio)
├── manifest.json       ← Configuração PWA
├── sw.js               ← Service Worker (acesso offline)
├── css/                ← Sistema de design e estilos da página
├── js/                 ← Logo animado, transição entre links e portfólio, formulário e slider
├── assets/             ← Imagens e ícones
└── projects/           ← OEFCI, ISS e KUBRIK, um por pasta
```

## Rodar localmente

```bash
python -m http.server 8000
```

Depois abra `http://localhost:8000/`. O servidor local é necessário para o Service Worker.

## Licença

MIT. Veja [LICENSE](LICENSE).

**MACHADO, M. Y. M.** · [Lattes](http://lattes.cnpq.br/3291431101358065) · [LinkedIn](https://www.linkedin.com/in/profmachado/) · [GitHub](https://github.com/Prof-Machado)
<!-- REPOS -->
---

## Repositórios

| Área | Repositório | Descrição |
|---|---|---|
| Site e portfólio | **LINKSTREE** (este) | Site pessoal com os projetos OEFCI, ISS e KUBRIK |
| Física básica | [MOYSES-FISICA-1](https://github.com/Prof-Machado/MOYSES-FISICA-1) | Soluções do Curso de Física Básica 1 (Mecânica) |
| Física e matemática | [MATH-PHYSICS-CODE-PLOTS](https://github.com/Prof-Machado/MATH-PHYSICS-CODE-PLOTS) | Problemas resolvidos com código e gráfico |
| Física e matemática | [MATH-PHYSICS-JS-ANIMATIONS](https://github.com/Prof-Machado/MATH-PHYSICS-JS-ANIMATIONS) | Animações em HTML, CSS e JavaScript |
| Física e engenharia química | [PHYSICS-CHEMENG-SIMULATIONS-TABLES](https://github.com/Prof-Machado/PHYSICS-CHEMENG-SIMULATIONS-TABLES) | Simulações com animação e tabela de resultados |
| Física computacional | [OCTAVE_CODES-PHYSICS](https://github.com/Prof-Machado/OCTAVE_CODES-PHYSICS) | Métodos numéricos em Octave |
| Física computacional | [MATHEMATICA_CODES_FUNCTIONS](https://github.com/Prof-Machado/MATHEMATICA_CODES_FUNCTIONS) | Funções em Wolfram Mathematica |
| HackaTruck MakerSpace | [Desafios-HackaTruck-MakerSpace](https://github.com/Prof-Machado/Desafios-HackaTruck-MakerSpace) | Aulas e desafios em Swift |
| HackaTruck MakerSpace | [Hacka.Nutri](https://github.com/Prof-Machado/Hacka.Nutri) | Aplicativo de saúde em Swift |
