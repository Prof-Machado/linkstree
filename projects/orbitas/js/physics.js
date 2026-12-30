/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* physics.js — Gravitação de N corpos: integradores e órbitas  */
/* Unidades: UA, dia, massa solar (G = k² de Gauss)              */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 01: CONSTANTES
// ================================================================

/* Tópico: k² de Gauss, em UA³/(M☉·d²) (IAU 1976/2012) */
export const G_GAUSS = 2.959122082855911e-4;
/* Tópico: 1 UA em km (IAU 2012, exata) */
export const KM_POR_UA = 149597870.7;
/* Tópico: 1 UA/d em km/s */
export const KMS_POR_UA_D = KM_POR_UA / 86400;
export const DIAS_ANO = 365.25;
const RAD = Math.PI / 180;
const TAU = 2 * Math.PI;


// ================================================================
// CAPÍTULO 02: EQUAÇÃO DE KEPLER E ELEMENTOS ORBITAIS
// ================================================================

/* Tópico: resolve E − e·sen E = M pelo método de Newton.
   Devolve E coerente com o M original (mesma volta de 2π). */
export function resolverKepler(M, e) {
  const volta = Math.round(M / TAU);
  const m = M - volta * TAU;                       // M em [−π, π]
  let E = e < 0.8 ? m : Math.sign(m || 1) * Math.PI;
  for (let k = 0; k < 60; k++) {
    const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-15) break;
  }
  return E + volta * TAU;
}

/* Tópico: elementos (a, e, i, Ω, ϖ, L em graus) → posição e velocidade.
   ω = ϖ − Ω e M = L − ϖ, como na tabela do JPL. mu = G(M + m). */
export function elementosParaEstado(el, mu) {
  const { a, e } = el;
  if (!(e >= 0 && e < 1)) throw new RangeError(`elementosParaEstado: e = ${e} fora de [0, 1) (só órbitas elípticas)`);
  const I = el.i * RAD, O = el.Omega * RAD, w = (el.varpi - el.Omega) * RAD;
  const E = resolverKepler((el.L - el.varpi) * RAD, e);
  const cE = Math.cos(E), sE = Math.sin(E), b = Math.sqrt(1 - e * e);
  const Ed = Math.sqrt(mu / (a * a * a)) / (1 - e * cE);   // dE/dt
  const xp = a * (cE - e), yp = a * b * sE;
  const vxp = -a * sE * Ed, vyp = a * b * cE * Ed;

  const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
  const P = [cw * cO - sw * sO * cI, cw * sO + sw * cO * cI, sw * sI];   // eixo do periélio
  const Q = [-sw * cO - cw * sO * cI, -sw * sO + cw * cO * cI, cw * sI]; // 90° adiante
  return {
    x: [0, 1, 2].map(k => P[k] * xp + Q[k] * yp),
    v: [0, 1, 2].map(k => P[k] * vxp + Q[k] * vyp)
  };
}


// ================================================================
// CAPÍTULO 03: O SISTEMA DE N CORPOS
// ================================================================
/*
 * Estado em vetores planos (x0,y0,z0,x1,…) para a força O(N²) rodar
 * sem alocar nada por passo. Os metadados (nome, cor) ficam à parte.
 */

export class Sistema {

  /* Tópico: criação com as opções do preset */
  constructor(o = {}) {
    this.G = o.G ?? G_GAUSS;
    this.eps = o.eps ?? 0;              // suavização de Plummer
    this.dt = o.dt ?? 0.1;              // passo base
    this.adaptativo = o.adaptativo ?? true;
    this.eta = 0.025;                   // fração do tempo dinâmico mínimo
    this.integrador = o.integrador ?? 'verlet';
    this.fusao = o.fusao ?? true;
    this.n = 0; this.t = 0; this.cap = 0; this.proxId = 1;
    this.corpos = [];
    this.fusoes = 0;                    // contador: a interface zera E₀ quando muda
    this._aOk = false; this._tau2 = Infinity; this._toque = false;
    this._centros = null; this._voltas = null; this._hUltimo = 0;   // contagem de voltas (cap. 06)
    this._reservar(16);
  }

  /* Tópico: cresce os vetores quando faltar espaço */
  _reservar(cap) {
    const copia = (nome, k) => { const a = new Float64Array(cap * k); if (this[nome]) a.set(this[nome].subarray(0, this.n * k)); this[nome] = a; };
    copia('m', 1); copia('R', 1);
    for (const nome of ['x', 'v', 'a']) copia(nome, 3);
    // rascunho do RK4
    for (const nome of ['_x2', '_v2', '_a2', '_sx', '_sv']) this[nome] = new Float64Array(cap * 3);
    this.cap = cap;
  }

  /* Tópico: adiciona um corpo e devolve o índice */
  adicionar(c) {
    if (this.n === this.cap) this._reservar(this.cap * 2);
    const i = this.n++;
    this.m[i] = c.m; this.R[i] = c.R ?? 0;
    for (let k = 0; k < 3; k++) { this.x[3 * i + k] = c.x[k]; this.v[3 * i + k] = c.v[k]; }
    this.corpos[i] = { id: this.proxId++, nome: c.nome ?? '', cor: c.cor ?? '#c9d3da', tipo: c.tipo ?? 'planeta' };
    this._aOk = false;
    return i;
  }

  /* Tópico: remove o corpo i mantendo a ordem dos demais */
  remover(i) {
    const n = this.n;
    this.m.copyWithin(i, i + 1, n); this.R.copyWithin(i, i + 1, n);
    for (const k of ['x', 'v', 'a']) this[k].copyWithin(3 * i, 3 * i + 3, 3 * n);
    this.corpos.splice(i, 1);
    this.n--; this._aOk = false;
    this._centros = null;                                          // índices mudaram: orbitas() refaz
  }

  /* Tópico: aceleração de todos (par a par, 3ª lei de Newton).
     Devolve o menor r³/(G·Σm) entre pares: o quadrado do tempo dinâmico. */
  acel(x, a) {
    const n = this.n, m = this.m, R = this.R, G = this.G, e2 = this.eps * this.eps;
    a.fill(0, 0, 3 * n);
    let tau2 = Infinity, toque = false;
    for (let i = 0; i < n; i++) {
      const xi = x[3 * i], yi = x[3 * i + 1], zi = x[3 * i + 2];
      let axi = 0, ayi = 0, azi = 0;
      for (let j = i + 1; j < n; j++) {
        const dx = x[3 * j] - xi, dy = x[3 * j + 1] - yi, dz = x[3 * j + 2] - zi;
        const r2 = dx * dx + dy * dy + dz * dz, s = r2 + e2;
        const inv = G / (s * Math.sqrt(s));
        const fi = m[j] * inv, fj = m[i] * inv;
        axi += dx * fi; ayi += dy * fi; azi += dz * fi;
        a[3 * j] -= dx * fj; a[3 * j + 1] -= dy * fj; a[3 * j + 2] -= dz * fj;
        const mij = m[i] + m[j];
        if (mij > 0) {                                              // par sem massa não se atrai: não encurta o passo
          const t2 = r2 * Math.sqrt(r2) / (G * mij);
          if (t2 < tau2) tau2 = t2;
        }
        const Rs = R[i] + R[j];
        if (Rs > 0 && r2 < Rs * Rs) toque = true;
      }
      a[3 * i] += axi; a[3 * i + 1] += ayi; a[3 * i + 2] += azi;
    }
    this._toque = toque;
    return tau2;
  }

  /* Tópico: força resultante em cada corpo (F = m·a), reaproveitando a aceleração de acel() */
  forcas() {
    if (!this._aOk) { this._tau2 = this.acel(this.x, this.a); this._aOk = true; }
    const F = new Float64Array(3 * this.n);
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) F[3 * i + k] = this.m[i] * this.a[3 * i + k];
    return F;
  }

  /* Tópico: o próximo passo (fixo, ou encurtado em encontros próximos) */
  proximoPasso() {
    if (!this._aOk) { this._tau2 = this.acel(this.x, this.a); this._aOk = true; }
    if (!this.adaptativo || !isFinite(this._tau2)) return this.dt;
    return Math.max(this.dt * 1e-3, Math.min(this.dt, this.eta * Math.sqrt(this._tau2)));
  }

  /* Tópico: um passo de até hmax; devolve o h usado */
  passo(hmax = Infinity) {
    const h = Math.min(this.proximoPasso(), hmax);
    if (this.integrador === 'rk4') this._rk4(h); else this._verlet(h);
    this.t += h; this._hUltimo = h;
    if (this._toque && this.fusao) this._fundir();
    if (this._centros) this._medirVoltas();
    return h;
  }

  /* Tópico: Verlet de velocidade (chute–deriva–chute), simplético */
  _verlet(h) {
    const N = 3 * this.n, x = this.x, v = this.v, a = this.a, hh = 0.5 * h;
    for (let k = 0; k < N; k++) { v[k] += hh * a[k]; x[k] += h * v[k]; }
    this._tau2 = this.acel(x, a);
    for (let k = 0; k < N; k++) v[k] += hh * a[k];
  }

  /* Tópico: Runge–Kutta clássico de 4ª ordem (não simplético: a energia escorrega) */
  _rk4(h) {
    const N = 3 * this.n, x = this.x, v = this.v, a = this.a;
    const x2 = this._x2, v2 = this._v2, a2 = this._a2, sx = this._sx, sv = this._sv;
    // k1 = (v, a(x)), já em this.a
    for (let k = 0; k < N; k++) { sx[k] = v[k]; sv[k] = a[k]; x2[k] = x[k] + 0.5 * h * v[k]; v2[k] = v[k] + 0.5 * h * a[k]; }
    this.acel(x2, a2);                                             // k2
    for (let k = 0; k < N; k++) { sx[k] += 2 * v2[k]; sv[k] += 2 * a2[k]; const vk = v2[k]; v2[k] = v[k] + 0.5 * h * a2[k]; x2[k] = x[k] + 0.5 * h * vk; }
    this.acel(x2, a2);                                             // k3
    for (let k = 0; k < N; k++) { sx[k] += 2 * v2[k]; sv[k] += 2 * a2[k]; const vk = v2[k]; v2[k] = v[k] + h * a2[k]; x2[k] = x[k] + h * vk; }
    this.acel(x2, a2);                                             // k4
    for (let k = 0; k < N; k++) { sx[k] += v2[k]; sv[k] += a2[k]; x[k] += h / 6 * sx[k]; v[k] += h / 6 * sv[k]; }
    this._tau2 = this.acel(x, a);
  }

  /* Tópico: fusão inelástica: conserva massa e momento linear */
  _fundir() {
    for (let i = 0; i < this.n; i++) {
      for (let j = i + 1; j < this.n; j++) {
        const Rs = this.R[i] + this.R[j];
        if (this.dist2(i, j) >= Rs * Rs) continue;
        const [p, q] = this.m[i] >= this.m[j] ? [i, j] : [j, i];   // o mais pesado fica
        const mp = this.m[p], mq = this.m[q], M = mp + mq;
        const fp = M > 0 ? mp / M : 0.5, fq = 1 - fp;                // dois corpos sem massa: ponto médio
        for (let k = 0; k < 3; k++) {
          this.x[3 * p + k] = fp * this.x[3 * p + k] + fq * this.x[3 * q + k];
          this.v[3 * p + k] = fp * this.v[3 * p + k] + fq * this.v[3 * q + k];
        }
        this.R[p] = Math.cbrt(this.R[p] ** 3 + this.R[q] ** 3);
        this.m[p] = M;
        this.remover(q);
        this.fusoes++;
        i = -1; break;                                             // recomeça: índices mudaram
      }
    }
    this._aOk = false;
  }


  // ================================================================
  // CAPÍTULO 04: INVARIANTES
  // ================================================================

  dist2(i, j) {
    const x = this.x, dx = x[3 * j] - x[3 * i], dy = x[3 * j + 1] - x[3 * i + 1], dz = x[3 * j + 2] - x[3 * i + 2];
    return dx * dx + dy * dy + dz * dz;
  }

  /* Tópico: energia total K + U (U com a mesma suavização da força) */
  energia() {
    const n = this.n, m = this.m, v = this.v, e2 = this.eps * this.eps;
    let K = 0, U = 0;
    for (let i = 0; i < n; i++) {
      K += 0.5 * m[i] * (v[3 * i] ** 2 + v[3 * i + 1] ** 2 + v[3 * i + 2] ** 2);
      for (let j = i + 1; j < n; j++) U -= this.G * m[i] * m[j] / Math.sqrt(this.dist2(i, j) + e2);
    }
    return K + U;
  }

  /* Tópico: momento angular total Σ m (r × v) */
  momentoAngular() {
    const L = [0, 0, 0], x = this.x, v = this.v;
    for (let i = 0; i < this.n; i++) {
      const m = this.m[i], o = 3 * i;
      L[0] += m * (x[o + 1] * v[o + 2] - x[o + 2] * v[o + 1]);
      L[1] += m * (x[o + 2] * v[o] - x[o] * v[o + 2]);
      L[2] += m * (x[o] * v[o + 1] - x[o + 1] * v[o]);
    }
    return L;
  }

  /* Tópico: momento linear total Σ m v */
  momentoLinear() {
    const P = [0, 0, 0];
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) P[k] += this.m[i] * this.v[3 * i + k];
    return P;
  }

  /* Tópico: leva o centro de massa à origem, parado (posição opcional) */
  centralizar(posicao = true) {
    let M = 0; const X = [0, 0, 0], V = [0, 0, 0];
    for (let i = 0; i < this.n; i++) {
      M += this.m[i];
      for (let k = 0; k < 3; k++) { X[k] += this.m[i] * this.x[3 * i + k]; V[k] += this.m[i] * this.v[3 * i + k]; }
    }
    for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) {
      if (posicao) this.x[3 * i + k] -= X[k] / M;
      this.v[3 * i + k] -= V[k] / M;
    }
    this._aOk = false;
  }

  /* Tópico: cópia independente (para prever trajetórias) */
  clonar() {
    const s = new Sistema(this);
    s._reservar(this.cap);
    s.n = this.n; s.t = this.t; s.proxId = this.proxId;
    s.m.set(this.m); s.R.set(this.R); s.x.set(this.x); s.v.set(this.v);
    s.corpos = this.corpos.slice();
    return s;
  }


  // ================================================================
  // CAPÍTULO 05: ÓRBITA DE CADA CORPO
  // ================================================================
  /*
   * Primário de i: o corpo mais pesado mais próximo cuja esfera de Hill
   * contém i. A massa central inclui os satélites do primário que estão
   * por dentro da órbita de i (o planeta circumbinário "vê" as duas estrelas).
   */

  orbitas() {
    const n = this.n, m = this.m, x = this.x, v = this.v, G = this.G, e2 = this.eps * this.eps;
    const d = (i, j) => Math.sqrt(this.dist2(i, j));
    const ordem = Array.from({ length: n }, (_, i) => i).sort((p, q) => m[q] - m[p]);
    const prim = new Int32Array(n).fill(-1), hill = new Float64Array(n).fill(Infinity);

    for (let k = 1; k < n; k++) {
      const i = ordem[k];
      let melhor = ordem[0], md = Infinity;
      for (let q = 0; q < k; q++) {
        const j = ordem[q], dij = d(i, j);
        if (dij < hill[j] && dij < md) { melhor = j; md = dij; }
      }
      prim[i] = melhor;
      hill[i] = d(i, melhor) * Math.cbrt(m[i] / (3 * m[melhor]));
    }

    const res = new Array(n), centros = new Array(n);
    for (let i = 0; i < n; i++) {
      // velocidade de escape local: todo o potencial no ponto
      let phi = 0;
      for (let j = 0; j < n; j++) if (j !== i) phi += G * m[j] / Math.sqrt(this.dist2(i, j) + e2);
      const vesc = Math.sqrt(2 * phi);
      const j = prim[i];
      if (j < 0) { res[i] = { prim: -1, vesc }; continue; }

      // massa central: primário + satélites dele bem por dentro de i
      // (margem de 10 %: corpos coorbitais não entram e saem a cada passo)
      const rij = d(i, j), ids = [j];
      let M = m[j]; const C = [m[j] * x[3 * j], m[j] * x[3 * j + 1], m[j] * x[3 * j + 2]];
      const W = [m[j] * v[3 * j], m[j] * v[3 * j + 1], m[j] * v[3 * j + 2]];
      for (let k = 0; k < n; k++) {
        if (k === i || prim[k] !== j || d(k, j) >= 0.9 * rij) continue;
        M += m[k]; ids.push(k);
        for (let c = 0; c < 3; c++) { C[c] += m[k] * x[3 * k + c]; W[c] += m[k] * v[3 * k + c]; }
      }
      const r = [0, 1, 2].map(c => x[3 * i + c] - C[c] / M);
      const u = [0, 1, 2].map(c => v[3 * i + c] - W[c] / M);
      const rn = Math.hypot(...r), vn = Math.hypot(...u);
      const mu = G * (M + m[i]);
      const energiaEsp = vn * vn / 2 - mu / rn;
      const h = [r[1] * u[2] - r[2] * u[1], r[2] * u[0] - r[0] * u[2], r[0] * u[1] - r[1] * u[0]];
      const ev = [0, 1, 2].map(c => (u[(c + 1) % 3] * h[(c + 2) % 3] - u[(c + 2) % 3] * h[(c + 1) % 3]) / mu - r[c] / rn);
      const e = Math.hypot(...ev);
      const ligado = energiaEsp < 0;
      const a = ligado ? -mu / (2 * energiaEsp) : Infinity;
      const T = ligado ? TAU * Math.sqrt(a * a * a / mu) : Infinity;  // T Kepler = 2π√(a³/μ)
      centros[i] = ids;
      res[i] = { prim: j, M, r: rn, v: vn, a, e, T, ligado, vesc, Tmed: this.periodoMedido(i) };
    }
    this._definirCentros(centros);
    return res;
  }


  // ================================================================
  // CAPÍTULO 06: PERÍODO MEDIDO (CONTAGEM DE VOLTAS)
  // ================================================================
  /*
   * A 3ª lei só é um teste se o período vier da simulação, não de a.
   * Cada corpo acumula o ângulo varrido (plano xy) em torno do centro de
   * massa da sua massa central; cada múltiplo de 2π é uma volta, com o
   * instante interpolado. T medido = (t da última volta − t inicial)/voltas.
   * Troca de centro (fusão, captura) recomeça a contagem.
   */

  /* Tópico: guarda os centros vindos de orbitas(); mantém a contagem de quem não mudou */
  _definirCentros(centros) {
    const novo = new Map();
    for (let i = 0; i < this.n; i++) {
      const ids = centros[i];
      if (!ids) continue;
      const chave = ids.map(k => this.corpos[k].id).join(',');
      const velho = this._voltas?.get(this.corpos[i].id);
      novo.set(this.corpos[i].id, velho && velho.chave === chave ? velho
        : { chave, ang: this._angulo(i, ids), total: 0, t0: this.t, tVolta: NaN, voltas: 0 });
    }
    this._voltas = novo;
    this._centros = centros;
  }

  /* Tópico: ângulo de i em torno do CM dos corpos ids, no plano xy */
  _angulo(i, ids) {
    let M = 0, cx = 0, cy = 0;
    for (const k of ids) { M += this.m[k]; cx += this.m[k] * this.x[3 * k]; cy += this.m[k] * this.x[3 * k + 1]; }
    if (!(M > 0)) { cx = this.x[3 * ids[0]]; cy = this.x[3 * ids[0] + 1]; M = 1; }
    return Math.atan2(this.x[3 * i + 1] - cy / M, this.x[3 * i] - cx / M);
  }

  /* Tópico: um passo de contagem (chamado por passo()) */
  _medirVoltas() {
    const c = this._centros, t = this.t;
    for (let i = 0; i < this.n; i++) {
      if (!c[i]) continue;
      const s = this._voltas.get(this.corpos[i].id), ang = this._angulo(i, c[i]);
      let d = ang - s.ang;
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      const antes = Math.abs(s.total);
      s.total += d; s.ang = ang;
      const depois = Math.abs(s.total), alvo = (s.voltas + 1) * TAU;
      if (depois >= alvo && depois > antes) {                        // completou mais uma volta
        s.voltas++;
        s.tVolta = t - this._hUltimo * (depois - alvo) / (depois - antes);
      }
    }
  }

  /* Tópico: período medido do corpo i [unidade de tempo]; NaN antes da 1ª volta */
  periodoMedido(i) {
    const s = this._voltas?.get(this.corpos[i].id);
    return s && s.voltas > 0 ? (s.tVolta - s.t0) / s.voltas : NaN;
  }
}


// ================================================================
// CAPÍTULO 07: TRÂNSITO (CURVA DE LUZ)
// ================================================================
/*
 * Fluxo relativo de uma estrela com um corpo opaco projetado à frente
 * do disco dela, visto do plano do céu (distância angular, não 3D).
 */

/* Tópico: área de interseção de dois círculos de raios r1, r2 com centros a
   distância d (geometria clássica de lente; usada por qualquer curva de
   trânsito sem escurecimento de limbo). */
export function areaSobreposicaoCirculos(d, r1, r2) {
  if (!(r1 > 0) || !(r2 > 0) || d < 0) return 0;
  if (d >= r1 + r2) return 0;
  if (d <= Math.abs(r1 - r2)) return Math.PI * Math.min(r1, r2) ** 2;
  const a1 = Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const a2 = Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const raiz = Math.sqrt(Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2)));
  return r1 * r1 * a1 + r2 * r2 * a2 - 0.5 * raiz;
}

/* Tópico: fluxo estelar relativo (1 = sem trânsito) com um corpo de raio
   Rcorpo projetado a distância dCeu do centro da estrela de raio Restrela.
   Supõe disco estelar uniforme (sem escurecimento de limbo) e corpo opaco. */
export function fluxoTransito(dCeu, Restrela, Rcorpo) {
  if (!(Restrela > 0)) return 1;
  return 1 - areaSobreposicaoCirculos(dCeu, Restrela, Rcorpo) / (Math.PI * Restrela * Restrela);
}


// ================================================================
// CAPÍTULO 08: TRANSFERÊNCIA DE HOHMANN
// ================================================================
/* Tópico: Δv e tempo de uma transferência de Hohmann entre duas órbitas
   circulares coplanares de raios r1 (partida) e r2 (chegada), em torno de
   mu = G·M_central, pela equação vis-viva v² = mu(2/r − 1/a). */
export function hohmann(mu, r1, r2) {
  if (!(mu > 0) || !(r1 > 0) || !(r2 > 0)) throw new RangeError(`hohmann: mu=${mu}, r1=${r1}, r2=${r2} precisam ser positivos`);
  const a = (r1 + r2) / 2;
  const v1 = Math.sqrt(mu / r1), v2 = Math.sqrt(mu / r2);
  const vp = Math.sqrt(mu * (2 / r1 - 1 / a));   // velocidade na elipse de transferência, lado r1
  const va = Math.sqrt(mu * (2 / r2 - 1 / a));   // idem, lado r2
  const T = Math.PI * Math.sqrt(a * a * a / mu);  // metade do período da elipse = tempo de viagem
  return { a, e: Math.abs(r2 - r1) / (r2 + r1), dv1: Math.abs(vp - v1), dv2: Math.abs(v2 - va), dvTotal: Math.abs(vp - v1) + Math.abs(v2 - va), T };
}

