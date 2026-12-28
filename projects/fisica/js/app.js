// ============================================================
// FÍSICA — Mecânica · Linha (prova de conceito)
// Casca de navegação em 2 níveis (tema → módulo) + o módulo
// Linha: arrastar pra lançar, MRUV/queda livre, com o invariante
// numérico × analítico na tela.
// ============================================================
'use strict';

(function () {

  const G = 9.8; // m/s², queda livre (fonte: valor-padrão didático)

  // --------------------------------------------------------
  // CAPÍTULO 01: ELEMENTOS
  // --------------------------------------------------------
  const tela = document.getElementById('tela');
  const ctx = tela.getContext('2d');
  const palco = document.getElementById('palco');
  const dica = document.getElementById('dica');

  const rAcel = document.getElementById('rAcel');
  const oAcel = document.getElementById('oAcel');
  const swQueda = document.getElementById('swQueda');
  const oV0 = document.getElementById('oV0');

  const oX = document.getElementById('oX');
  const oV = document.getElementById('oV');
  const oA = document.getElementById('oA');
  const oT = document.getElementById('oT');

  const oXNum = document.getElementById('oXNum');
  const oXAn = document.getElementById('oXAn');
  const oErro = document.getElementById('oErro');
  const pErro = document.getElementById('pErro');

  const spX = document.getElementById('spX');
  const spV = document.getElementById('spV');
  const spA = document.getElementById('spA');

  const bPausar = document.getElementById('bPausar');
  const bReset = document.getElementById('bReset');
  const sEstado = document.getElementById('sEstado');
  const sDt = document.getElementById('sDt');
  const sFps = document.getElementById('sFps');

  // --------------------------------------------------------
  // CAPÍTULO 02: ESTADO DO MUNDO (mundo em metros, ao longo de x)
  // --------------------------------------------------------
  const worldMin = -10, worldMax = 50, x0 = 0;
  const janelaT = 6; // s, largura da janela dos gráficos

  let pendenteV0 = 0;      // v0 escolhido antes de lançar (m/s)
  let acel = 0;            // m/s², vem do slider ou de -G
  let quedaLivre = false;

  let rodando = false;     // objeto em voo
  let pausado = false;
  let estado = { x: x0, v: 0 };
  let tSim = 0;

  const buf = { t: [], xNum: [], xAn: [], v: [], a: [] };

  function fmt(n, casas) {
    return n.toFixed(casas).replace('.', ',');
  }

  function acelAtual() { return quedaLivre ? -G : parseFloat(rAcel.value); }

  // --------------------------------------------------------
  // CAPÍTULO 03: LANÇAMENTO, PAUSA, RESET
  // --------------------------------------------------------
  function lancar(v0) {
    pendenteV0 = v0;
    acel = acelAtual();
    estado = { x: x0, v: v0 };
    tSim = 0;
    buf.t.length = buf.xNum.length = buf.xAn.length = buf.v.length = buf.a.length = 0;
    rodando = true; pausado = false;
    sEstado.textContent = 'Em voo';
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    rAcel.disabled = true; swQueda.disabled = true;
  }

  function pararVoo(motivo) {
    rodando = false;
    sEstado.textContent = motivo;
    dica.textContent = 'Arraste o objeto para lançar';
    rAcel.disabled = quedaLivre; swQueda.disabled = false;
  }

  function reiniciar() {
    rodando = false; pausado = false;
    pendenteV0 = 0; tSim = 0;
    estado = { x: x0, v: 0 };
    buf.t.length = buf.xNum.length = buf.xAn.length = buf.v.length = buf.a.length = 0;
    sEstado.textContent = 'Pronto';
    dica.textContent = 'Arraste o objeto para lançar';
    rAcel.disabled = quedaLivre; swQueda.disabled = false;
    atualizarLeituras();
    desenhar();
  }

  function alternarPausa() {
    if (!rodando) return;
    pausado = !pausado;
    bPausar.textContent = pausado ? 'Retomar' : 'Pausar';
    sEstado.textContent = pausado ? 'Pausado' : 'Em voo';
  }

  // --------------------------------------------------------
  // CAPÍTULO 04: CONTROLES DO PAINEL
  // --------------------------------------------------------
  rAcel.addEventListener('input', () => {
    acel = parseFloat(rAcel.value);
    oAcel.textContent = fmt(acel, 1) + ' m/s²';
  });
  swQueda.addEventListener('change', () => {
    quedaLivre = swQueda.checked;
    rAcel.disabled = quedaLivre;
    oAcel.textContent = fmt(acelAtual(), 1) + ' m/s²';
  });
  bPausar.addEventListener('click', alternarPausa);
  bReset.addEventListener('click', reiniciar);

  // --------------------------------------------------------
  // CAPÍTULO 05: ARRASTAR PARA LANÇAR (ponteiro) + TECLADO
  // --------------------------------------------------------
  const pxPerMetro = () => (tela.clientWidth - 2 * margemPx) / (worldMax - worldMin);
  const margemPx = 28;
  const metroParaPx = (x) => margemPx + (x - worldMin) * pxPerMetro();

  let arrastando = false, inicioPx = 0, offsetPx = 0;
  const metrosPorPxArrasto = 0.22; // arrasto em px → v0 em m/s

  function raioBola() { return 10; }

  function dentroDaBola(px, py) {
    const bx = metroParaPx(rodando ? estado.x : x0);
    const by = tela.clientHeight / 2;
    return Math.hypot(px - bx, py - by) <= raioBola() + 14;
  }

  function posicaoPointer(e) {
    const r = tela.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  tela.addEventListener('pointerdown', (e) => {
    const p = posicaoPointer(e);
    if (!dentroDaBola(p.x, p.y)) return;
    arrastando = true; inicioPx = p.x; offsetPx = 0;
    tela.setPointerCapture(e.pointerId);
    rodando = false; // solta o voo atual pra reposicionar
    dica.textContent = 'Solte para lançar';
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastando) return;
    const p = posicaoPointer(e);
    offsetPx = Math.max(-140, Math.min(140, p.x - inicioPx));
  });
  function soltarArrasto(e) {
    if (!arrastando) return;
    arrastando = false;
    const v0 = Math.max(-30, Math.min(30, -offsetPx * metrosPorPxArrasto));
    offsetPx = 0;
    lancar(v0);
  }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  tela.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (rodando) return;
      pendenteV0 += e.key === 'ArrowRight' ? 1 : -1;
      pendenteV0 = Math.max(-30, Math.min(30, pendenteV0));
      oV0.textContent = fmt(pendenteV0, 1) + ' m/s';
      e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (rodando || quedaLivre) return;
      rAcel.value = String(Math.max(-20, Math.min(20, parseFloat(rAcel.value) + (e.key === 'ArrowUp' ? 0.5 : -0.5))));
      rAcel.dispatchEvent(new Event('input'));
      e.preventDefault();
    } else if (e.key === 'Enter') {
      if (!rodando) lancar(pendenteV0);
      e.preventDefault();
    } else if (e.key === ' ') {
      alternarPausa(); e.preventDefault();
    } else if (e.key.toLowerCase() === 'r') {
      reiniciar(); e.preventDefault();
    }
  });
  window.addEventListener('keydown', (e) => {
    const alvo = document.activeElement;
    if (alvo === tela) return; // já tratado acima
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName)) return; // não rouba de controles
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
  });

  // --------------------------------------------------------
  // CAPÍTULO 06: LEITURAS E INVARIANTE
  // --------------------------------------------------------
  function atualizarLeituras() {
    oV0.textContent = fmt(pendenteV0, 1) + ' m/s';
    oX.textContent = fmt(rodando ? estado.x : x0, 1);
    oV.textContent = fmt(rodando ? estado.v : 0, 1);
    oA.textContent = fmt(rodando ? acel : acelAtual(), 1) + ' m/s²';
    oT.textContent = fmt(tSim, 2) + ' s';

    if (rodando) {
      const xAn = Linha.analyticX(x0, pendenteV0, acel, tSim);
      const erro = Math.abs(estado.x - xAn);
      oXNum.textContent = fmt(estado.x, 3) + ' m';
      oXAn.textContent = fmt(xAn, 3) + ' m';
      oErro.textContent = fmt(erro, 4) + ' m';
      const ok = erro < 0.5;
      pErro.className = 'ds-pill ' + (ok ? 'is-ok' : 'is-wait');
      pErro.textContent = ok ? 'Confere' : 'Divergindo';
    } else {
      oXNum.textContent = '—'; oXAn.textContent = '—'; oErro.textContent = '—';
      pErro.className = 'ds-pill is-ok'; pErro.textContent = 'Confere';
    }
  }

  // --------------------------------------------------------
  // CAPÍTULO 07: GRÁFICOS (sparklines)
  // --------------------------------------------------------
  function prepararCanvasSpark(c) {
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g: g, w: w, h: h };
  }

  function desenharSpark(c, series) {
    const { g, w, h } = prepararCanvasSpark(c);
    if (!buf.t.length) return;
    const tMax = tSim, tMin = Math.max(0, tMax - janelaT);
    let vMin = Infinity, vMax = -Infinity;
    series.forEach((s) => s.dados.forEach((v) => { if (v < vMin) vMin = v; if (v > vMax) vMax = v; }));
    if (!isFinite(vMin)) return;
    if (vMax - vMin < 1e-6) { vMax += 1; vMin -= 1; }
    const pad = (vMax - vMin) * 0.12;
    vMin -= pad; vMax += pad;
    const px = (t) => ((t - tMin) / Math.max(1e-6, tMax - tMin)) * w;
    const py = (v) => h - ((v - vMin) / (vMax - vMin)) * h;
    series.forEach((s) => {
      g.beginPath();
      g.strokeStyle = s.cor; g.lineWidth = s.traco || 1.6;
      if (s.tracejado) g.setLineDash([4, 3]); else g.setLineDash([]);
      for (let i = 0; i < buf.t.length; i++) {
        const x = px(buf.t[i]), y = py(s.dados[i]);
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    });
    g.setLineDash([]);
  }

  // --------------------------------------------------------
  // CAPÍTULO 08: PALCO (linha, régua, bola, vetor de arrasto)
  // --------------------------------------------------------
  function prepararTela() {
    const dpr = window.devicePixelRatio || 1;
    const w = palco.clientWidth, h = palco.clientHeight;
    tela.style.width = w + 'px'; tela.style.height = h + 'px';
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (tela.width !== pw || tela.height !== ph) { tela.width = pw; tela.height = ph; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function desenhar() {
    prepararTela();
    const w = tela.clientWidth, h = tela.clientHeight, meio = h / 2;
    ctx.clearRect(0, 0, w, h);

    // trilho
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, meio); ctx.lineTo(w - margemPx, meio); ctx.stroke();

    // marca de origem
    ctx.fillStyle = 'rgba(169,211,255,0.5)';
    ctx.fillRect(metroParaPx(x0) - 0.5, meio - 10, 1, 20);

    const xBola = arrastando ? x0 : (rodando ? estado.x : x0);
    let bx = metroParaPx(xBola) + (arrastando ? offsetPx : 0);
    bx = Math.max(margemPx, Math.min(w - margemPx, bx));

    // vetor de arrasto (sutil, tracejado) — mostra o v0 que vai sair
    if (arrastando) {
      ctx.strokeStyle = 'rgba(111,224,196,0.6)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(metroParaPx(x0), meio); ctx.lineTo(bx, meio); ctx.stroke();
      ctx.setLineDash([]);
    }
    // vetor de velocidade em voo (sutil)
    if (rodando && Math.abs(estado.v) > 0.05) {
      const dir = estado.v > 0 ? 1 : -1;
      const comp = Math.min(60, Math.abs(estado.v) * 2.2);
      ctx.strokeStyle = 'rgba(90,168,245,0.65)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, meio - 16); ctx.lineTo(bx + dir * comp, meio - 16); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + dir * comp, meio - 16);
      ctx.lineTo(bx + dir * (comp - 6), meio - 20);
      ctx.lineTo(bx + dir * (comp - 6), meio - 12);
      ctx.closePath(); ctx.fillStyle = 'rgba(90,168,245,0.65)'; ctx.fill();
    }

    // bola
    const grad = ctx.createRadialGradient(bx - 3, meio - 3, 1, bx, meio, raioBola());
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, meio, raioBola(), 0, Math.PI * 2); ctx.fill();
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: LOOP (física + desenho + fps + pausa oculta)
  // --------------------------------------------------------
  let ultimo = 0, acumuladoFps = 0, framesFps = 0, raf = 0;

  function passo(agora) {
    raf = requestAnimationFrame(passo);
    if (!ultimo) ultimo = agora;
    let dt = (agora - ultimo) / 1000;
    ultimo = agora;
    dt = Math.min(dt, 0.05);

    framesFps++; acumuladoFps += dt;
    if (acumuladoFps >= 0.5) {
      sFps.textContent = Math.round(framesFps / acumuladoFps) + ' fps';
      sDt.textContent = 'dt ' + fmt(dt * 1000, 0) + ' ms';
      framesFps = 0; acumuladoFps = 0;
    }

    if (rodando && !pausado && !arrastando) {
      estado = Linha.step(estado, acel, dt);
      tSim += dt;
      buf.t.push(tSim);
      buf.xNum.push(estado.x);
      buf.xAn.push(Linha.analyticX(x0, pendenteV0, acel, tSim));
      buf.v.push(estado.v);
      buf.a.push(acel);
      while (buf.t.length && buf.t[0] < tSim - janelaT) {
        buf.t.shift(); buf.xNum.shift(); buf.xAn.shift(); buf.v.shift(); buf.a.shift();
      }
      if (estado.x < worldMin || estado.x > worldMax || tSim > 20) {
        pararVoo('Pronto');
      }
    }

    atualizarLeituras();
    desenhar();
    desenharSpark(spX, [
      { dados: buf.xAn, cor: 'rgba(111,224,196,0.9)', traco: 2.2, tracejado: true },
      { dados: buf.xNum, cor: 'rgba(90,168,245,0.95)', traco: 1.6 },
    ]);
    desenharSpark(spV, [{ dados: buf.v, cor: 'rgba(90,168,245,0.95)', traco: 1.6 }]);
    desenharSpark(spA, [{ dados: buf.a, cor: 'rgba(240,192,96,0.95)', traco: 1.6 }]);
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: VISIBILIDADE, REDIMENSIONAMENTO, REDUZIR MOVIMENTO
  // --------------------------------------------------------
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
  });

  // Movimento reduzido: a CSS (system.css cap. 11) já corta as
  // transições decorativas; a trajetória em si é o conteúdo do
  // laboratório, por isso continua a animar.
  new ResizeObserver(() => { desenhar(); }).observe(palco);

  // --------------------------------------------------------
  // CAPÍTULO 11: INÍCIO
  // --------------------------------------------------------
  oAcel.textContent = fmt(0, 1) + ' m/s²';
  reiniciar();
  raf = requestAnimationFrame(passo);

})();
