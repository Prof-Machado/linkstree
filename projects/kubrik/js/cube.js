/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* cube.js — Classe Cube: estado dos adesivos e giro de camadas  */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 03: CLASSE CUBE — ESTADO E LÓGICA DO CUBO
// ================================================================
// ─────────────────── CUBE STATE ───────────────────
// Faces: 0=U 1=D 2=F 3=B 4=R 5=L
// Colors: 0=white 1=yellow 2=green 3=blue 4=red 5=orange
const FC=['#f0f0f0','#ffd000','#00c851','#1a6adf','#e02020','#ff6b00'];
const FN=['U','D','F','B','R','L'];

// ─────────────────── GEOMETRIA DOS ADESIVOS ───────────────────
// Índice do adesivo (face, linha, coluna) a partir da peça (x,y,z) e da normal;
// mesmo mapeamento do Renderer (cfaces)
function stickerIdx(n,x,y,z,nx,ny,nz){
  let f,r,c;
  if(nz===1){f=2;r=n-1-y;c=x;}else if(nz===-1){f=3;r=n-1-y;c=n-1-x;}
  else if(ny===1){f=0;r=n-1-z;c=x;}else if(ny===-1){f=1;r=z;c=x;}
  else if(nx===1){f=4;r=n-1-y;c=n-1-z;}else{f=5;r=n-1-y;c=z;}
  return f*n*n+r*n+c;
}
// Eixo de cada face (normal externa) e a camada que ela move
const FACE_AXIS=[[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]];
const _permCache={};
// perm[i] = destino do adesivo i após girar a face 90° no sentido horário (visto de fora)
function movePerm(n,fi,cw){
  const key=n+':'+fi+':'+cw;if(_permCache[key])return _permCache[key];
  const [ax,ay,az]=FACE_AXIS[fi];
  const s=cw?-1:1; // horário visto de fora = -90° em torno da normal externa
  // rotação inteira de 90° (regra da mão direita) em torno da normal externa
  const rot=(v)=>{const [x,y,z]=v;
    if(ax)return [x, -ax*s*z, ax*s*y];
    if(ay)return [ay*s*z, y, -ay*s*x];
    return [-az*s*y, az*s*x, z];};
  const perm=new Array(6*n*n).fill(0).map((_,i)=>i);
  const h=n-1;
  for(let x=0;x<n;x++)for(let y=0;y<n;y++)for(let z=0;z<n;z++){
    const inLayer=(ax===1&&x===h)||(ax===-1&&x===0)||(ay===1&&y===h)||(ay===-1&&y===0)||(az===1&&z===h)||(az===-1&&z===0);
    if(!inLayer)continue;
    const P=[2*x-h,2*y-h,2*z-h];
    for(const N of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
      const onSurf=(N[0]===1&&x===h)||(N[0]===-1&&x===0)||(N[1]===1&&y===h)||(N[1]===-1&&y===0)||(N[2]===1&&z===h)||(N[2]===-1&&z===0);
      if(!onSurf)continue;
      const P2=rot(P),N2=rot(N);
      perm[stickerIdx(n,x,y,z,...N)]=stickerIdx(n,(P2[0]+h)/2,(P2[1]+h)/2,(P2[2]+h)/2,...N2);
    }
  }
  return _permCache[key]=perm;
}

class Cube {
  constructor(n=3){this.kind='cube';this.n=n;this.reset();}
  reset(){
    const n=this.n;
    this.s=new Uint8Array(6*n*n);
    for(let f=0;f<6;f++)for(let i=0;i<n*n;i++)this.s[f*n*n+i]=f;
    this.hist=[];this.mc=0;
  }
  clone(){const c=new Cube(this.n);c.s=new Uint8Array(this.s);c.hist=[...this.hist];c.mc=this.mc;return c;}
  g(f,r,c){return this.s[f*this.n*this.n+r*this.n+c];}
  p(f,r,c,v){this.s[f*this.n*this.n+r*this.n+c]=v;}
  solved(){
    for(let f=0;f<6;f++){const b=this.s[f*this.n*this.n];for(let i=1;i<this.n*this.n;i++)if(this.s[f*this.n*this.n+i]!==b)return false;}
    return true;
  }

  // Parse and apply move string
  // Movimento físico: gira as peças da camada no espaço 3D com a mesma
  // geometria do Renderer, então o fim da animação = estado novo (sem salto de cor)
  applyMove(mv){
    const m=mv.trim();
    const fi={U:0,D:1,F:2,B:3,R:4,L:5}[m.replace(/[2'w]/g,'').toUpperCase()];
    if(fi===undefined)return;
    const perm=movePerm(this.n,fi,!m.includes("'"));
    for(let t=0;t<(m.includes('2')?2:1);t++){
      const o=this.s,nx=new Uint8Array(o);
      for(let i=0;i<perm.length;i++)if(perm[i]!==i)nx[perm[i]]=o[i];
      this.s=nx;
    }
    this.hist.push(mv);this.mc++;
  }

  invMove(m){if(m.includes("'"))return m.replace("'","");if(m.includes('2'))return m;return m+"'";}

  scramble(k){
    const moves=["U","U'","U2","D","D'","D2","F","F'","F2","B","B'","B2","R","R'","R2","L","L'","L2"];
    const seq=[];let last='';
    for(let i=0;i<k;i++){
      let m;do{m=moves[Math.floor(Math.random()*moves.length)];}while(m[0]===last);
      last=m[0];seq.push(m);this.applyMove(m);
    }
    return seq;
  }

  // Build a true permutation of all 6*n*n sticker positions.
  // Strategy: for sticker at global position i with color c,
  // assign it the k-th slot on face c (k = order of appearance for that color).
  // Each color appears exactly n*n times → this is a bijection on [0, 6n²).
  _buildPerm(){
    const n=this.n,sz=6*n*n;
    const counts=new Array(6).fill(0);
    const perm=new Int32Array(sz);
    for(let i=0;i<sz;i++){
      const c=this.s[i];
      perm[i]=c*n*n+counts[c]++;
    }
    return perm;
  }

  cycleNotation(){
    const n=this.n,sz=6*n*n;
    const perm=this._buildPerm();
    const vis=new Uint8Array(sz);
    const cycs=[];
    for(let s=0;s<sz;s++){
      if(vis[s]||perm[s]===s){vis[s]=1;continue;}
      const c=[s];vis[s]=1;let cur=perm[s];
      // guard: max cycle length = sz
      while(cur!==s&&c.length<=sz){c.push(cur);vis[cur]=1;cur=perm[cur];}
      if(c.length>1)cycs.push(c);
    }
    if(cycs.length===0)return'e (identidade)';
    // Show first 5 cycles with lengths, then summary
    const shown=cycs.slice(0,5).map(c=>'('+c.length+')').join('');
    const rest=cycs.length>5?` …+${cycs.length-5}`:'';
    return shown+rest+` [${cycs.length} ciclos]`;
  }

  cycleOrder(){
    const n=this.n,sz=6*n*n;
    const perm=this._buildPerm();
    const vis=new Uint8Array(sz);
    const lens=[];
    for(let s=0;s<sz;s++){
      if(vis[s]){continue;}vis[s]=1;
      let len=1,cur=perm[s];
      while(cur!==s&&len<=sz){vis[cur]=1;cur=perm[cur];len++;}
      if(len>1)lens.push(len);
    }
    return lens.length===0?1:lens.reduce(lcm,1);
  }

  mismatch(){
    const n=this.n;let m=0;
    for(let f=0;f<6;f++){const b=this.s[f*n*n];for(let i=0;i<n*n;i++)if(this.s[f*n*n+i]!==b)m++;}
    return m;
  }
}

function gcd(a,b){while(b){const t=b;b=a%b;a=t;}return a;}
function lcm(a,b){return a*b/gcd(a,b);}
