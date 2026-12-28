// ============================================================
// FÍSICA — Mecânica · Linha
// Casca de navegação em 2 níveis (tema → módulo) + o módulo
// Linha: slider v0 (arrasto é leitura bidirecional do mesmo
// slider) + botão Lançar explícito, vetores v e a sempre na
// cena, invariante numérico × analítico na tela.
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
  const linhaPainel = document.getElementById('linhaPainel');
  const labStatus = document.querySelector('.lab-status');
  const dica = document.getElementById('dica');

  const rV0 = document.getElementById('rV0');
  const rAcel = document.getElementById('rAcel');
  const oAcel = document.getElementById('oAcel');
  const swQueda = document.getElementById('swQueda');
  const swSubida = document.getElementById('swSubida');
  const oV0 = document.getElementById('oV0');

  const oX = document.getElementById('oX');
  const oV = document.getElementById('oV');
  const oA = document.getElementById('oA');
  const oT = document.getElementById('oT');
  const oDist = document.getElementById('oDist');
  const oTParar = document.getElementById('oTParar');

  const oXNum = document.getElementById('oXNum');
  const oXAn = document.getElementById('oXAn');
  const oErro = document.getElementById('oErro');
  const pErro = document.getElementById('pErro');

  const spX = document.getElementById('spX');
  const spV = document.getElementById('spV');
  const spA = document.getElementById('spA');

  const bPausar = document.getElementById('bPausar');
  const bReset = document.getElementById('bReset');
  const bLancar = document.getElementById('bLancar');
  const sEstado = document.getElementById('sEstado');
  const sDt = document.getElementById('sDt');
  const sFps = document.getElementById('sFps');

  // --------------------------------------------------------
  // CAPÍTULO 02: ESTADO DO MUNDO (mundo em metros, ao longo de x)
  // --------------------------------------------------------
  const worldMin = -10, worldMax = 50, x0 = 0;
  const janelaT = 6; // s, largura da janela dos gráficos

  let acel = 0;            // m/s², vem do slider ou de -G
  let quedaLivre = false;
  let subidaDescida = false;

  let ativo = true;        // false enquanto outro módulo de Mecânica está em cena
  let rodando = false;     // objeto em voo
  let pausado = false;
  let terminando = 0;      // >0: contagem do estado "Terminado" (s restantes)
  let v0Lancado = 0;       // v0 congelado no instante do lançamento (fórmula fechada)
  let estado = { x: x0, v: 0 };
  let tSim = 0;

  const buf = { t: [], xNum: [], xAn: [], v: [], a: [] };

  function fmt(n, casas) {
    if (n === Infinity) return '∞';
    if (n === -Infinity) return '-∞';
    return n.toFixed(casas).replace('.', ',');
  }

  function v0Pendente() { return parseFloat(rV0.value); }
  function acelAtual() { return quedaLivre ? -G : parseFloat(rAcel.value); }

  // --------------------------------------------------------
  // CAPÍTULO 03: LANÇAMENTO, PAUSA, RESET
  // --------------------------------------------------------
  function lancar(v0) {
    v0Lancado = v0;
    acel = acelAtual();
    estado = { x: x0, v: v0 };
    tSim = 0;
    terminando = 0;
    buf.t.length = buf.xNum.length = buf.xAn.length = buf.v.length = buf.a.length = 0;
    rodando = true; pausado = false;
    sEstado.textContent = 'Em voo';
    dica.textContent = 'Em voo — Espaço pausa, R reinicia';
    rV0.disabled = true; rAcel.disabled = true; swQueda.disabled = true; swSubida.disabled = true;
  }

  function pararVoo(motivo) {
    rodando = false;
    terminando = 0.4; // s, estado "Terminado": contagem breve até o valor final
    sEstado.textContent = motivo;
    dica.textContent = 'Arraste o objeto ou use o slider v₀ — Lançar para soltar';
    rV0.disabled = false; rAcel.disabled = quedaLivre || subidaDescida; swQueda.disabled = subidaDescida; swSubida.disabled = false;
  }

  function reiniciar() {
    rodando = false; pausado = false; terminando = 0;
    tSim = 0; v0Lancado = 0;
    estado = { x: x0, v: 0 };
    buf.t.length = buf.xNum.length = buf.xAn.length = buf.v.length = buf.a.length = 0;
    sEstado.textContent = 'Pronto';
    dica.textContent = 'Arraste o objeto ou use o slider v₀ — Lançar para soltar';
    rV0.disabled = false; rAcel.disabled = quedaLivre || subidaDescida; swQueda.disabled = subidaDescida; swSubida.disabled = false;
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
  rV0.addEventListener('input', () => {
    oV0.textContent = fmt(v0Pendente(), 1) + ' m/s';
    if (!rodando) desenhar();
  });
  rAcel.addEventListener('input', () => {
    acel = parseFloat(rAcel.value);
    oAcel.textContent = fmt(acel, 1) + ' m/s²';
    if (!rodando) desenhar();
  });
  swQueda.addEventListener('change', () => {
    quedaLivre = swQueda.checked;
    rAcel.disabled = quedaLivre || subidaDescida;
    oAcel.textContent = fmt(acelAtual(), 1) + ' m/s²';
    desenhar();
  });
  // "Subida e descida": força queda livre (a=-g nunca muda de sinal) e
  // garante v0 positivo — senão o objeto só cairia, sem subir primeiro.
  swSubida.addEventListener('change', () => {
    subidaDescida = swSubida.checked;
    if (subidaDescida) {
      swQueda.checked = true;
      quedaLivre = true;
      if (v0Pendente() <= 0) { rV0.value = '15'; oV0.textContent = fmt(15, 1) + ' m/s'; }
      rV0.min = '0.5';
    } else {
      rV0.min = '-30';
    }
    swQueda.disabled = subidaDescida;
    rAcel.disabled = quedaLivre || subidaDescida;
    oAcel.textContent = fmt(acelAtual(), 1) + ' m/s²';
    desenhar();
  });
  bPausar.addEventListener('click', alternarPausa);
  bReset.addEventListener('click', reiniciar);
  bLancar.addEventListener('click', () => { if (!rodando) lancar(v0Pendente()); });

  // --------------------------------------------------------
  // CAPÍTULO 05: ARRASTAR A BOLA — LEITURA BIDIRECIONAL DO SLIDER V0
  // --------------------------------------------------------
  // Arrastar nunca lança sozinho: só atualiza rV0 (e a leitura oV0)
  // ao vivo, como se o slider tivesse sido movido à mão.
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
    if (rodando) return; // em voo: arrasto só serve para configurar o próximo lançamento
    const p = posicaoPointer(e);
    if (!dentroDaBola(p.x, p.y)) return;
    arrastando = true; inicioPx = p.x; offsetPx = 0;
    tela.setPointerCapture(e.pointerId);
    dica.textContent = 'Solte para ajustar v₀ — Lançar para soltar';
  });
  tela.addEventListener('pointermove', (e) => {
    if (!arrastando) return;
    const p = posicaoPointer(e);
    offsetPx = Math.max(-140, Math.min(140, p.x - inicioPx));
    const vMin = parseFloat(rV0.min);
    const v0 = Math.max(vMin, Math.min(30, -offsetPx * metrosPorPxArrasto));
    rV0.value = String(v0);
    oV0.textContent = fmt(v0, 1) + ' m/s';
    desenhar();
  });
  function soltarArrasto() {
    if (!arrastando) return;
    arrastando = false; offsetPx = 0;
    dica.textContent = 'Arraste o objeto ou use o slider v₀ — Lançar para soltar';
    desenhar();
  }
  tela.addEventListener('pointerup', soltarArrasto);
  tela.addEventListener('pointercancel', soltarArrasto);

  tela.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && arrastando) { soltarArrasto(); e.preventDefault(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (rodando) return;
      const passo = e.shiftKey ? 5 : 0.5;
      const vMin = parseFloat(rV0.min);
      const v0 = Math.max(vMin, Math.min(30, v0Pendente() + (e.key === 'ArrowRight' ? passo : -passo)));
      rV0.value = String(v0);
      rV0.dispatchEvent(new Event('input'));
      e.preventDefault();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      if (rodando || quedaLivre || subidaDescida) return;
      const passo = e.shiftKey ? 2 : 0.5;
      rAcel.value = String(Math.max(-20, Math.min(20, parseFloat(rAcel.value) + (e.key === 'ArrowUp' ? passo : -passo))));
      rAcel.dispatchEvent(new Event('input'));
      e.preventDefault();
    } else if (e.key === 'Enter') {
      if (!rodando) lancar(v0Pendente());
      e.preventDefault();
    } else if (e.key === ' ') {
      alternarPausa(); e.preventDefault();
    } else if (e.key.toLowerCase() === 'r') {
      reiniciar(); e.preventDefault();
    }
  });
  window.addEventListener('keydown', (e) => {
    if (!ativo) return; // outro módulo de Mecânica está na tela
    const alvo = document.activeElement;
    if (alvo === tela) return; // já tratado acima
    if (alvo && /^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(alvo.tagName)) return; // não rouba de controles
    if (e.key === ' ') { alternarPausa(); e.preventDefault(); }
    else if (e.key.toLowerCase() === 'r') { reiniciar(); e.preventDefault(); }
    else if (e.key === 'Enter') { if (!rodando) lancar(v0Pendente()); e.preventDefault(); }
  });

  // --------------------------------------------------------
  // CAPÍTULO 06: LEITURAS E INVARIANTE
  // --------------------------------------------------------
  function atualizarLeituras() {
    const vAtual = rodando ? estado.v : v0Pendente();
    const aAtual = rodando ? acel : acelAtual();
    oV0.textContent = fmt(v0Pendente(), 1) + ' m/s';
    oX.textContent = fmt(rodando ? estado.x : x0, 1);
    oV.textContent = fmt(vAtual, 1);
    oA.textContent = fmt(aAtual, 1) + ' m/s²';
    oT.textContent = fmt(tSim, 2) + ' s';
    oDist.textContent = fmt(rodando ? Linha.distanciaPercorrida(v0Lancado, acel, tSim) : 0, 1) + ' m';
    oTParar.textContent = fmt(Linha.tempoAteParar(vAtual, aAtual), 1) + (Linha.tempoAteParar(vAtual, aAtual) === Infinity ? '' : ' s');

    if (rodando) {
      const xAn = Linha.analyticX(x0, v0Lancado, acel, tSim);
      const erro = Math.abs(estado.x - xAn);
      oXNum.textContent = fmt(estado.x, 3) + ' m';
      oXAn.textContent = fmt(xAn, 3) + ' m';
      oErro.textContent = fmt(erro, 4) + ' m';
      // Tolerância relativa (1% do deslocamento, piso de 1 cm) — um limiar
      // fixo de meio metro "confere" até com erro de quase 1 m num
      // deslocamento de poucos metros, mascarando divergência real.
      const ok = erro < Math.max(0.01, 0.01 * Math.abs(xAn));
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
  // CAPÍTULO 08: VETORES NA CENA (padrão comum: seta + rótulo com halo)
  // --------------------------------------------------------
  // Ponta de dois traços finos, abertura 0,42 rad — estilo ÓRBITAS.
  function seta(x0, y0, x1, y1, cor, lw) {
    const ang = Math.atan2(y1 - y0, x1 - x0), ponta = 7;
    ctx.strokeStyle = cor; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.moveTo(x1 - ponta * Math.cos(ang - 0.42), y1 - ponta * Math.sin(ang - 0.42)); ctx.lineTo(x1, y1);
    ctx.lineTo(x1 - ponta * Math.cos(ang + 0.42), y1 - ponta * Math.sin(ang + 0.42));
    ctx.stroke();
  }

  // Rótulo "símbolo = valor unidade" com halo escuro, deslocado da seta.
  function rotuloVetor(x, y, texto, cor) {
    ctx.setLineDash([]); // strokeText também respeita o tracejado — nunca no texto
    ctx.font = '600 11px -apple-system, system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(10,17,28,0.75)';
    ctx.strokeText(texto, x, y);
    ctx.fillStyle = cor;
    ctx.fillText(texto, x, y);
  }

  // Comprime a magnitude física em pixels por raiz cúbica: nunca some
  // (piso 12px) nem estoura o palco (teto 70px).
  function comprimentoVetor(mag, ref) {
    const base = 40;
    return Math.max(12, Math.min(70, base * Math.pow(Math.abs(mag) / ref, 1 / 3)));
  }

  // --------------------------------------------------------
  // CAPÍTULO 09: PALCO (linha, régua, bola, vetores v e a, legenda)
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
    ctx.globalAlpha = pausado ? 0.85 : 1;

    // trilho
    ctx.strokeStyle = 'rgba(169,211,255,0.28)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(margemPx, meio); ctx.lineTo(w - margemPx, meio); ctx.stroke();

    // marca de origem
    ctx.fillStyle = 'rgba(169,211,255,0.5)';
    ctx.fillRect(metroParaPx(x0) - 0.5, meio - 10, 1, 20);

    let bx = metroParaPx(rodando ? estado.x : x0);
    bx = Math.max(margemPx, Math.min(w - margemPx, bx));

    const vAtual = rodando ? estado.v : v0Pendente();
    const aAtual = rodando ? acel : acelAtual();
    const sólido = rodando; // Configurando = tracejado, Rodando = sólido

    // vetor velocidade (azul-aço) — sempre visível, rótulo "v = X,X m/s"
    // (o tracejado é só da seta: rotuloVetor sempre reseta antes do texto)
    if (Math.abs(vAtual) > 0.01) {
      const dir = vAtual > 0 ? 1 : -1;
      const comp = comprimentoVetor(vAtual, 10);
      ctx.setLineDash(sólido ? [] : [5, 4]);
      seta(bx, meio - 20, bx + dir * comp, meio - 20, '#5aa8f5', 1.8);
      rotuloVetor(bx + dir * (comp + 6), meio - 20, 'v = ' + fmt(vAtual, 1) + ' m/s', '#5aa8f5');
    } else {
      rotuloVetor(bx + 6, meio - 20, 'v = 0', '#5aa8f5');
    }

    // vetor aceleração (laranja) — sempre visível, mesmo a=0 (pill "a = 0")
    if (Math.abs(aAtual) > 0.01) {
      const dir = aAtual > 0 ? 1 : -1;
      const comp = comprimentoVetor(aAtual, G);
      ctx.setLineDash(sólido ? [] : [5, 4]);
      seta(bx, meio + 20, bx + dir * comp, meio + 20, '#ff9f0a', 1.4);
      rotuloVetor(bx + dir * (comp + 6), meio + 20, 'a = ' + fmt(aAtual, 1) + ' m/s²', '#ff9f0a');
    } else {
      rotuloVetor(bx + 6, meio + 20, 'a = 0', '#ff9f0a');
    }
    ctx.setLineDash([]);

    // bola
    const grad = ctx.createRadialGradient(bx - 3, meio - 3, 1, bx, meio, raioBola());
    grad.addColorStop(0, '#eaf4ff'); grad.addColorStop(1, '#5aa8f5');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(bx, meio, raioBola(), 0, Math.PI * 2); ctx.fill();

    // legenda (canto inferior do palco) — só os vetores ativos (v e a, sempre)
    ctx.globalAlpha = 1;
    const ly = h - 14;
    ctx.fillStyle = 'rgba(10,17,28,0.55)';
    ctx.fillRect(8, ly - 10, 108, 20);
    ctx.font = '600 11px -apple-system, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5aa8f5'; ctx.fillText('● v', 14, ly);
    ctx.fillStyle = '#ff9f0a'; ctx.fillText('● a', 64, ly);

    ctx.globalAlpha = pausado ? 0.85 : 1;
  }

  // --------------------------------------------------------
  // CAPÍTULO 10: LOOP (física + desenho + fps + pausa oculta)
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
      // Subdivide o passo do frame (até 50ms) em passos menores (10ms) —
      // dt de frame bruto deixa o erro de Euler crescer visivelmente em
      // quedas de fps; subdividir mantém o erro pequeno sem mudar o tempo
      // total simulado.
      const PASSO_MAX = 0.01;
      let restante = dt;
      while (restante > 1e-9) {
        const h = Math.min(PASSO_MAX, restante);
        estado = Linha.step(estado, acel, h);
        restante -= h;
      }
      tSim += dt;
      buf.t.push(tSim);
      buf.xNum.push(estado.x);
      buf.xAn.push(Linha.analyticX(x0, v0Lancado, acel, tSim));
      buf.v.push(estado.v);
      buf.a.push(acel);
      while (buf.t.length && buf.t[0] < tSim - janelaT) {
        buf.t.shift(); buf.xNum.shift(); buf.xAn.shift(); buf.v.shift(); buf.a.shift();
      }
      if (estado.x < worldMin || estado.x > worldMax || tSim > 20) {
        pararVoo('Pronto');
      }
    } else if (terminando > 0) {
      terminando = Math.max(0, terminando - dt);
      if (terminando === 0) sEstado.textContent = 'Pronto';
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
  // CAPÍTULO 11: VISIBILIDADE, REDIMENSIONAMENTO, REDUZIR MOVIMENTO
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
  // CAPÍTULO 12: INÍCIO
  // --------------------------------------------------------
  oAcel.textContent = fmt(0, 1) + ' m/s²';
  reiniciar();
  raf = requestAnimationFrame(passo);

  // Chamado pelo shell (js/shell.js) ao trocar de aba de módulo: para o
  // loop/teclado da Linha quando outro módulo isolado entra em cena, e
  // retoma de onde parou ao voltar — sem resetar o estado configurado.
  window.LinhaApp = {
    desativar() {
      ativo = false;
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      palco.style.display = 'none';
      linhaPainel.style.display = 'none';
      bPausar.style.display = 'none'; bReset.style.display = 'none'; bLancar.style.display = 'none';
      labStatus.style.display = 'none';
    },
    ativar() {
      ativo = true;
      palco.style.display = '';
      linhaPainel.style.display = '';
      bPausar.style.display = ''; bReset.style.display = ''; bLancar.style.display = '';
      labStatus.style.display = '';
      if (!raf) { ultimo = 0; raf = requestAnimationFrame(passo); }
    },
  };

})();
