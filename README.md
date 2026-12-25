# **MACHADO — SITE PESSOAL**

<p align="center">
  <img src="https://readme-typing-svg.herokuapp.com?size=30&duration=3000&color=0A66C2&center=true&vCenter=true&width=900&lines=MACHADO;LinkTree+%2B+Portfolio;Laborat%C3%B3rios+virtuais"/>
</p>
<p align="center">
<img src="https://img.shields.io/badge/HTML%20%7C%20CSS%20%7C%20JS-Web-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
<img src="https://img.shields.io/badge/Three.js-ISS%203D-000000?style=for-the-badge&logo=threedotjs" />
<img src="https://img.shields.io/badge/Canvas%20%7C%20CSS%203D-Labs-83A8BA?style=for-the-badge" />
<img src="https://img.shields.io/badge/GitHub-Pages-222222?style=for-the-badge&logo=github" />
<img src="https://img.shields.io/badge/PWA-Offline-5A0FC8?style=for-the-badge" />
</p>
<p align="center">
<a href="https://github.com/Prof-Machado/linkstree/actions/workflows/link-check.yml"><img src="https://github.com/Prof-Machado/linkstree/actions/workflows/link-check.yml/badge.svg" /></a>
</p>


Site pessoal e portfólio de **Manuela Yasmin Menezes Machado**, publicado pelo GitHub Pages em
**[prof-machado.github.io/linkstree](https://prof-machado.github.io/linkstree/)**.

A página reúne os links acadêmicos e profissionais, um formulário de contato e o portfólio de laboratórios virtuais.
Feita em HTML, CSS e JavaScript, sem framework e sem etapa de build. Funciona offline como PWA.

---

## Projetos

| # | Projeto | Descrição | Tecnologias | Abrir |
|---|---------|-----------|-------------|-------|
| 01 | **ÓRBITAS** | Gravitação de N corpos: Sistema Solar real, binárias, figura-8, troianos e TRAPPIST-1; lançamento com estilingue e conservação de energia na tela | Canvas 2D · Verlet · Kepler | [projects/orbitas](https://prof-machado.github.io/linkstree/projects/orbitas/) |
| 02 | **ELEMENTOS** | Tabela periódica 3D com 118 elementos: relevo de propriedades, espiral, esfera, blocos s/p/d/f, estado físico por temperatura e modelo de Bohr | CSS 3D · dados IUPAC | [projects/elementos](https://prof-machado.github.io/linkstree/projects/elementos/) |
| 03 | **D20** | Dados poliédricos (d4 a d100) com física de corpo rígido, notação de RPG, distribuição exata e teste χ² | Canvas 2D · corpo rígido · estatística | [projects/d20](https://prof-machado.github.io/linkstree/projects/d20/) |
| 04 | **ISS** | Posição da Estação Espacial Internacional em tempo real sobre uma Terra 3D | Three.js · API wheretheiss.at | [projects/iss](https://prof-machado.github.io/linkstree/projects/iss/) |
| 05 | **KUBRIK** | Cubo mágico N×N com vistas nos eixos X, Y e Z, resolução passo a passo e a matemática de cada movimento | Canvas 2D · teoria de grupos | [projects/kubrik](https://prof-machado.github.io/linkstree/projects/kubrik/) |
| 06 | **OEFCI** | Site do TCC sobre a influência da modelagem matemática no aprendizado de Física no ensino médio | HTML · CSS · JS | [projects/oefci](https://prof-machado.github.io/linkstree/projects/oefci/) |

Cada projeto tem um README próprio na sua pasta.

---

## Estrutura

```
linkstree/
├── index.html          ← Página principal (links e portfólio)
├── manifest.json       ← Configuração PWA
├── sw.js               ← Service Worker (acesso offline)
├── css/                ← Sistema de design (system.css) e estilos da página
├── js/                 ← Logo animado, transição entre links e portfólio, formulário e vitrine
├── assets/             ← Imagens e ícones
└── projects/           ← ÓRBITAS, ELEMENTOS, D20, ISS, KUBRIK e OEFCI, um por pasta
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
| Site e portfólio | **LINKSTREE** (este) | Site pessoal e laboratórios virtuais |
| Física básica | [MOYSES-FISICA-1](https://github.com/Prof-Machado/MOYSES-FISICA-1) | Soluções do Curso de Física Básica 1 (Mecânica) |
| Física e matemática | [MATH-PHYSICS-CODE-PLOTS](https://github.com/Prof-Machado/MATH-PHYSICS-CODE-PLOTS) | Problemas resolvidos com código e gráfico |
| Física e matemática | [MATH-PHYSICS-JS-ANIMATIONS](https://github.com/Prof-Machado/MATH-PHYSICS-JS-ANIMATIONS) | Animações em HTML, CSS e JavaScript |
| Física e engenharia química | [PHYSICS-CHEMENG-SIMULATIONS-TABLES](https://github.com/Prof-Machado/PHYSICS-CHEMENG-SIMULATIONS-TABLES) | Simulações com animação e tabela de resultados |
| Física computacional | [OCTAVE_CODES-PHYSICS](https://github.com/Prof-Machado/OCTAVE_CODES-PHYSICS) | Métodos numéricos em Octave |
| Física computacional | [MATHEMATICA_CODES_FUNCTIONS](https://github.com/Prof-Machado/MATHEMATICA_CODES_FUNCTIONS) | Funções em Wolfram Mathematica |
| HackaTruck MakerSpace | [Desafios-HackaTruck-MakerSpace](https://github.com/Prof-Machado/Desafios-HackaTruck-MakerSpace) | Aulas e desafios em Swift |
| HackaTruck MakerSpace | [Hacka.Nutri](https://github.com/Prof-Machado/Hacka.Nutri) | Aplicativo de saúde em Swift |
