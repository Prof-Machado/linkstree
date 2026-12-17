/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* layouts.js — Onde cada elemento mora em cada arranjo 3D       */
/* ============================================================ */
/*
 * Cada layout devolve, para cada elemento, um alvo
 *   { x, y, z, rx, ry }   (px e graus; y para baixo, z para o observador)
 * e uma câmera sugerida { pitch, yaw, w, h, tx? } (w × h = caixa a enquadrar).
 * A altura das colunas do Relevo é somada pelo app (depende da propriedade).
 */

'use strict';

// ================================================================
// CAPÍTULO 01: MEDIDAS
// ================================================================
export const PASSO = 60;          // distância entre centros de peças vizinhas
export const PECA = 54;           // lado da peça

const TAU = Math.PI * 2;
const GRAUS = 180 / Math.PI;
const FIM_PERIODO = [0, 2, 10, 18, 36, 54, 86, 118];


// ================================================================
// CAPÍTULO 02: TABELA E RELEVO (mesmo plano xy)
// ================================================================
function plano(e) {
  return { x: (e.col - 9.5) * PASSO, y: (e.lin - 5.25) * PASSO, z: 0, rx: 0, ry: 0 };
}

const tabela = {
  nome: 'Tabela',
  alvo: plano,
  camera: { pitch: 0, yaw: 0, w: 18 * PASSO + 40, h: 10.5 * PASSO + 40 },
};

const relevo = {
  nome: 'Relevo',
  alvo: plano,
  camera: { pitch: 42, yaw: -16, w: 18 * PASSO + 140, h: 9 * PASSO + 200 },
};


// ================================================================
// CAPÍTULO 03: ESPIRAL (um período por volta)
// ================================================================
const R_ESPIRAL = 330;

const espiral = {
  nome: 'Espiral',
  alvo(e) {
    const p = e.periodo;
    const ini = FIM_PERIODO[p - 1];
    const len = FIM_PERIODO[p] - ini;
    const f = (e.Z - ini - 1) / len;           // fração da volta
    const a = f * TAU;
    return {
      x: R_ESPIRAL * Math.sin(a),
      z: R_ESPIRAL * Math.cos(a),
      y: (p - 4 + f) * PASSO * 1.25,           // sobe continuamente com Z
      rx: 0,
      ry: a * GRAUS,                            // de frente para fora
    };
  },
  camera: { pitch: 14, yaw: 0, w: 2 * R_ESPIRAL + 360, h: 8 * PASSO * 1.25 + 330 },
};


// ================================================================
// CAPÍTULO 04: ESFERA (espiral de Fibonacci)
// ================================================================
const R_ESFERA = 320;
const AUREO = Math.PI * (3 - Math.sqrt(5));     // ângulo de ouro

const esfera = {
  nome: 'Esfera',
  alvo(e) {
    const i = e.Z - 1;
    const ny = -1 + (2 * (i + 0.5)) / 118;      // de cima (Z = 1) para baixo
    const r = Math.sqrt(1 - ny * ny);
    const phi = i * AUREO;
    const nx = r * Math.sin(phi), nz = r * Math.cos(phi);
    return {
      x: R_ESFERA * nx, y: R_ESFERA * ny, z: R_ESFERA * nz,
      ry: Math.atan2(nx, nz) * GRAUS,
      rx: -Math.asin(ny) * GRAUS,               // inclina para fora
    };
  },
  camera: { pitch: 10, yaw: 0, w: 2 * R_ESFERA + 180, h: 2 * R_ESFERA + 180 },
};


// ================================================================
// CAPÍTULO 05: BLOCOS s, f, d, p EM CAMADAS
// ================================================================
// A tabela "explodida" em profundidade: cada bloco numa camada de z,
// na ordem em que os subníveis se preenchem dentro de um período
// (Madelung: ns → (n−2)f → (n−1)d → np). De frente parece a tabela;
// girando, as camadas se separam. O bloco f volta para o seu período.
const CAMADA = { s: 0, f: 1, d: 2, p: 3 };
const Z_CAMADA = 220;
const zCamada = (bl) => (1.5 - CAMADA[bl]) * Z_CAMADA;
const colBloco = (e) => (e.bloco === 'f' ? e.col - 4 - 6.5 : (e.Z === 2 ? 2 : e.col) - 9.5);

const blocos = {
  nome: 'Blocos',
  alvo(e) {
    return { x: colBloco(e) * PASSO, y: (e.periodo - 4) * PASSO, z: zCamada(e.bloco), rx: 0, ry: 0 };
  },
  camera: { pitch: 18, yaw: -34, w: 18 * PASSO + 420, h: 7 * PASSO + 320, tx: -90 },
};

/** Rótulos das camadas: posição (canto superior esquerdo) e texto. */
export const ROTULOS_BLOCOS = [
  ['s', 0, 2, -8.5], ['f', 3, 14, -6.5], ['d', 2, 10, -6.5], ['p', 1, 6, 3.5],
].map(([bl, l, cap, col]) => ({
  bl, txt: `ℓ = ${l} · ${cap} e⁻`,
  x: col * PASSO - PASSO / 2, y: (bl === 's' ? -3 : bl === 'p' ? -2 : bl === 'd' ? 0 : 2) * PASSO - 120, z: zCamada(bl),
}));

export const LAYOUTS = [tabela, relevo, espiral, esfera, blocos];

