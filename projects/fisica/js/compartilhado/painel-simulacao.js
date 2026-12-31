// ============================================================
// FÍSICA — Mecânica · Painel de simulação compartilhado
// Peça única usada pelos 17 módulos para padronizar duas coisas que
// antes cada módulo inventava (ou não tinha) do seu próprio jeito:
//   1) o trio de controle Rodar/Pausar/Parar;
//   2) o painel de resultados — leitura em tempo real, mini-gráfico
//      e exportação em CSV do registro da simulação específica.
// Sem chamada de rede, sem IA — só DOM, canvas e Blob local.
// ============================================================
'use strict';

// --------------------------------------------------------
// Registro de linhas (t + colunas) e exportação em CSV.
// Separador ';' porque os números do laboratório usam vírgula
// decimal (padrão BR/Excel-PT) — ',' já está ocupado.
// --------------------------------------------------------
export function criarRegistroSimulacao({ colunas, intervaloMs = 80, maxPontos = 4000 } = {}) {
  if (!colunas || !colunas.length) throw new Error('criarRegistroSimulacao: colunas é obrigatório');
  let linhas = [];
  let ultimoMs = -Infinity;

  function limpar() { linhas = []; ultimoMs = -Infinity; }

  // forcar=true ignora o intervalo (usa no primeiro ponto e no último,
  // pra nunca perder o início/fim do registro por causa do throttle).
  function registrar(valores, forcar) {
    const agora = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (!forcar && agora - ultimoMs < intervaloMs) return false;
    ultimoMs = agora;
    const linha = {};
    for (const c of colunas) linha[c.chave] = valores[c.chave];
    linhas.push(linha);
    if (linhas.length > maxPontos) linhas.shift();
    return true;
  }

  function numFmt(v) {
    if (typeof v !== 'number' || !isFinite(v)) return '';
    return v.toFixed(6).replace('.', ',');
  }

  function paraCSV() {
    const cab = colunas.map((c) => (c.unidade ? c.rotulo + ' (' + c.unidade + ')' : c.rotulo)).join(';');
    const corpo = linhas.map((l) => colunas.map((c) => {
      const v = l[c.chave];
      return typeof v === 'number' ? numFmt(v) : (v === undefined || v === null ? '' : String(v));
    }).join(';')).join('\n');
    return cab + (corpo ? '\n' + corpo : '');
  }

  function baixarCSV(nomeArquivo) {
    const csv = '\uFEFF' + paraCSV(); // BOM — Excel abre acentuação sem corromper
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = (nomeArquivo || 'simulacao') + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return {
    limpar, registrar, paraCSV, baixarCSV,
    quantidade: () => linhas.length,
    ultima: () => linhas[linhas.length - 1] || null,
    todas: () => linhas,
  };
}

// --------------------------------------------------------
// Painel visual: trio Rodar/Pausar/Parar + leitura ao vivo +
// mini-gráfico (reaproveita a classe .fis-spark já existente) +
// botão de exportar CSV. Cria sua própria <section class="lab-card">
// e a anexa em `container`.
// --------------------------------------------------------
export function montarPainelSimulacao(container, opcoes) {
  const {
    titulo = 'Execução',
    colunas,               // [{chave,rotulo,unidade}], primeira é o eixo t
    seriesGrafico,         // [{chave,cor,rotulo}] — quais colunas plotar
    aoRodar, aoPausar, aoParar, // callbacks do módulo (fazem a física real)
    nomeArquivo = 'simulacao',
    intervaloMs = 80,
    rotuloRodar = 'Rodar', rotuloPausarA = 'Pausar', rotuloPausarB = 'Retomar',
    // módulos "episódicos" (ex.: Impacto, um disparo por clique em Rodar) usam
    // isto pra manter linhas de rodadas anteriores no mesmo CSV/gráfico em vez
    // de perdê-las a cada novo "Rodar" — ver registro.limpar() abaixo.
    acumularEntreRodadas = false,
  } = opcoes || {};

  const registro = criarRegistroSimulacao({ colunas, intervaloMs });
  const secao = document.createElement('section');
  secao.className = 'lab-card fis-painel-sim';
  secao.innerHTML =
    '<h2>' + titulo + '</h2>' +
    '<div class="lab-row lab-actions">' +
      '<button class="lab-btn is-primary" data-acao="rodar" type="button">' + rotuloRodar + '</button>' +
      '<button class="lab-btn" data-acao="pausar" type="button" disabled>' + rotuloPausarA + '</button>' +
      '<button class="lab-btn" data-acao="parar" type="button" disabled>Parar</button>' +
    '</div>' +
    '<canvas class="fis-spark" width="280" height="48"></canvas>' +
    '<p class="fis-registro-leitura" aria-live="polite">—</p>' +
    '<div class="lab-row lab-actions">' +
      '<button class="lab-btn" data-acao="csv" type="button" disabled>Exportar CSV</button>' +
      '<span class="lab-key fis-registro-n">0 pontos</span>' +
    '</div>';
  container.appendChild(secao);

  const bRodar = secao.querySelector('[data-acao="rodar"]');
  const bPausar = secao.querySelector('[data-acao="pausar"]');
  const bParar = secao.querySelector('[data-acao="parar"]');
  const bCsv = secao.querySelector('[data-acao="csv"]');
  const tela = secao.querySelector('canvas');
  const ctx = tela.getContext('2d');
  const leitura = secao.querySelector('.fis-registro-leitura');
  const nPontos = secao.querySelector('.fis-registro-n');

  let estado = 'parado'; // 'parado' | 'rodando' | 'pausado'
  function aplicarEstadoBotoes() {
    // "Rodar" fica sempre com seu próprio rótulo — quem vira "Retomar" é só
    // o botão Pausar, pra nunca haver dois botões com o mesmo texto na tela.
    bRodar.disabled = estado !== 'parado';
    bRodar.textContent = rotuloRodar;
    bPausar.disabled = estado === 'parado';
    bPausar.textContent = estado === 'pausado' ? rotuloPausarB : rotuloPausarA;
    bParar.disabled = estado === 'parado';
    bCsv.disabled = registro.quantidade() === 0;
  }

  function desenharGrafico() {
    const w = tela.width, h = tela.height;
    ctx.clearRect(0, 0, w, h);
    const linhas = registro.todas();
    if (linhas.length < 2 || !seriesGrafico || !seriesGrafico.length) return;
    const tChave = colunas[0].chave;
    const tMin = linhas[0][tChave], tMax = linhas[linhas.length - 1][tChave];
    const span = Math.max(1e-9, tMax - tMin);
    seriesGrafico.forEach((serie) => {
      const vals = linhas.map((l) => l[serie.chave]).filter((v) => typeof v === 'number' && isFinite(v));
      if (!vals.length) return;
      const vMin = Math.min(...vals), vMax = Math.max(...vals);
      const vSpan = Math.max(1e-9, vMax - vMin);
      ctx.strokeStyle = serie.cor || '#5aa8f5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      linhas.forEach((l, i) => {
        const v = l[serie.chave];
        if (typeof v !== 'number' || !isFinite(v)) return;
        const x = ((l[tChave] - tMin) / span) * (w - 4) + 2;
        const y = h - 4 - ((v - vMin) / vSpan) * (h - 8);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    });
  }

  function atualizarLeitura() {
    const u = registro.ultima();
    if (!u) { leitura.textContent = '—'; nPontos.textContent = '0 pontos'; return; }
    leitura.textContent = colunas.map((c) => {
      const v = u[c.chave];
      const txt = typeof v === 'number' ? v.toFixed(2).replace('.', ',') : v;
      return c.rotulo + '=' + txt + (c.unidade ? ' ' + c.unidade : '');
    }).join('  ·  ');
    nPontos.textContent = registro.quantidade() + ' pontos';
  }

  bRodar.addEventListener('click', () => {
    if (estado === 'parado' && !acumularEntreRodadas) registro.limpar();
    estado = 'rodando'; aplicarEstadoBotoes();
    if (typeof aoRodar === 'function') aoRodar();
  });
  bPausar.addEventListener('click', () => {
    estado = estado === 'pausado' ? 'rodando' : 'pausado';
    aplicarEstadoBotoes();
    if (typeof aoPausar === 'function') aoPausar(estado === 'pausado');
  });
  bParar.addEventListener('click', () => {
    estado = 'parado'; aplicarEstadoBotoes();
    if (typeof aoParar === 'function') aoParar();
  });
  bCsv.addEventListener('click', () => registro.baixarCSV(nomeArquivo));

  aplicarEstadoBotoes();

  return {
    registro,
    // o módulo chama isto a cada passo de física (já rodando a própria
    // simulação) — grava a linha (respeitando o intervalo de throttle)
    // e atualiza leitura+gráfico só quando um ponto novo entrou.
    registrarPonto(valores, forcar) {
      if (registro.registrar(valores, forcar)) { atualizarLeitura(); desenharGrafico(); aplicarEstadoBotoes(); }
    },
    // o módulo chama isto quando a própria física termina sozinha
    // (ex.: projétil tocou o chão) sem passar pelo botão Parar.
    definirEstado(novo) { estado = novo; aplicarEstadoBotoes(); },
    estadoAtual: () => estado,
    elemento: secao,
    destruir() { secao.remove(); },
  };
}
