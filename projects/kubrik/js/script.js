/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* script.js — Motor completo do Rubik's Cube Solver             */
/* Standalone — HTML + CSS + JS only                             */
/* Features: NxNxN, Tri-Axial Viewports, Quaternions, Solvers    */
/* ============================================================ */

/* ============================================================ */
/* Rubik's Cube Solver — Versão (Rotação Rígida)      */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 02: MATEMÁTICA — QUATERNIONS E OPERAÇÕES 3D
// ================================================================

// ================================================
// QUATERNION MATH
// ================================================
const Q={
    /* Tópico: Quaternion identidade */
  id:()=>({w:1,x:0,y:0,z:0}),

  /* Tópico: Cria quaternion a partir de eixo e ângulo */
  aa:(ax,ay,az,a)=>{const h=a/2,s=Math.sin(h),n=Math.hypot(ax,ay,az)||1;return{w:Math.cos(h),x:ax/n*s,y:ay/n*s,z:az/n*s}},
  mul:(a,b)=>({
    w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z,
    x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,
    y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,
    z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w
  }),

  /* Tópico: Normalização */
  norm:(q)=>{
    const m=Math.hypot(q.w,q.x,q.y,q.z)||1;
    return{w:q.w/m,x:q.x/m,y:q.y/m,z:q.z/m}},
  slerp:(a,b,t)=>{
    let dot=a.w*b.w+a.x*b.x+a.y*b.y+a.z*b.z;
    const bb=dot<0?{w:-b.w,x:-b.x,y:-b.y,z:-b.z}:b;
    dot=Math.abs(dot);
    if(dot>0.9999)return Q.norm({w:a.w+(bb.w-a.w)*t,x:a.x+(bb.x-a.x)*t,y:a.y+(bb.y-a.y)*t,z:a.z+(bb.z-a.z)*t});
    const omega=Math.acos(Math.min(1,dot)),so=Math.sin(omega);
    const sa=Math.sin((1-t)*omega)/so,sb=Math.sin(t*omega)/so;
    return Q.norm({w:a.w*sa+bb.w*sb,x:a.x*sa+bb.x*sb,y:a.y*sa+bb.y*sb,z:a.z*sa+bb.z*sb});
  },
  toMat:(q)=>{const{w,x,y,z}=q;return[
    [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
    [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
    [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]
  ]},
  str:(q)=>`[${q.w.toFixed(3)}, ${q.x.toFixed(3)}, ${q.y.toFixed(3)}, ${q.z.toFixed(3)}]`
};

// Matrizes ortográficas fixas para as vistas X, Y, Z
// Fixed ortho matrices
const ORTHO={
  x:[[1,0,0],[0,1,0],[0,0,1]],      // looking along X axis (front view)
  y:[[1,0,0],[0,0,-1],[0,1,0]],     // looking along Y axis (top view)
  z:[[0,0,1],[0,1,0],[-1,0,0]]      // looking along Z axis (right view)
};

// ─────────────────── CUBE STATE ───────────────────
// Faces: 0=U 1=D 2=F 3=B 4=R 5=L
// Colors: 0=white 1=yellow 2=green 3=blue 4=red 5=orange
const FC=['#f0f0f0','#ffd000','#00c851','#1a6adf','#e02020','#ff6b00'];
const FN=['U','D','F','B','R','L'];

// ================================================================
// CAPÍTULO 03: CLASSE CUBE — ESTADO E LÓGICA DO CUBO
// ================================================================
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
  constructor(n=3){this.n=n;this.reset();}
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


// ================================================================
// CAPÍTULO 04: SOLVERS (ALGORITMOS DE RESOLUÇÃO)
// ================================================================

// ─────────────────── SOLVERS ───────────────────
function solveHistory(cube){
  return cube.hist.map(m=>cube.invMove(m)).reverse();
}

// IDA*: busca o caminho mais curto até o estado resolvido.
// A busca cresce ~13× por nível, então tem limite de profundidade e de tempo
// para nunca travar a página; ao estourar, devolve null.
const OPPOSITE={U:'D',D:'U',F:'B',B:'F',R:'L',L:'R'};
function solveIDA(cube,maxD,budgetMs){
  const moves=["U","U'","U2","D","D'","D2","F","F'","F2","B","B'","B2","R","R'","R2","L","L'","L2"];
  const perMove=8*(cube.n-1);                       // adesivos que um giro mexe no máximo (fora a face)
  const h=c=>Math.ceil(c.mismatch()/(perMove+cube.n*cube.n));
  const deadline=performance.now()+budgetMs;
  const TIMEOUT={};
  let result=null;
  function dfs(c,g,bound,path,lf){
    const f=g+h(c);if(f>bound)return f;
    if(c.solved()){result=[...path];return -1;}
    if(g>=maxD)return Infinity;
    if(performance.now()>deadline)throw TIMEOUT;
    let min=Infinity;
    for(const m of moves){
      const face=m[0];
      if(face===lf)continue;
      if(lf&&OPPOSITE[lf]===face&&face<lf)continue;   // U D e D U são o mesmo: só uma ordem
      const nc=c.clone();nc.applyMove(m);
      path.push(m);
      const t=dfs(nc,g+1,bound,path,face);
      if(t===-1)return -1;
      if(t<min)min=t;
      path.pop();
    }
    return min;
  }
  try{
    let bound=h(cube);
    while(!result&&bound<=maxD){
      const t=dfs(cube,0,bound,[],null);
      if(t===-1||t===Infinity)break;
      bound=t;
    }
  }catch(e){if(e!==TIMEOUT)throw e;}
  return result;
}

// Devolve { moves, how } — how explica ao usuário qual método produziu a solução
function getSolution(cube,algo){
  if(cube.solved())return{moves:[],how:'já resolvido'};
  if(algo==='idastar'){
    const r=solveIDA(cube,20,1500);
    if(r)return{moves:r,how:'IDA* — caminho mais curto'};
    return{moves:solveHistory(cube),how:'IDA* não achou em 1,5 s → inversão de histórico'};
  }
  return{moves:solveHistory(cube),how:'inversão de histórico'};
}

// ================================================================
// CAPÍTULO 05: RENDERER 3D — DESENHO DO CUBO
// ================================================================

// ─────────────────── 3D RENDERER ───────────────────
class Renderer {
  constructor(){
    this.slice=null;
    this.zoomFactor=1.0;
  }

  applyM(m,v){
    return[m[0][0]*v[0]+m[0][1]*v[1]+m[0][2]*v[2],
           m[1][0]*v[0]+m[1][1]*v[1]+m[1][2]*v[2],
           m[2][0]*v[0]+m[2][1]*v[1]+m[2][2]*v[2]];
  }

  mulMM(a,b){
    const r=[[0,0,0],[0,0,0],[0,0,0]];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)r[i][j]+=a[i][k]*b[k][j];
    return r;
  }

  proj(x,y,z,m,sc,cx,cy){
    const v=this.applyM(m,[x,y,z]);
    return [cx+v[0]*sc, cy-v[1]*sc, v[2]];
  }

  drawQuad(ctx,pts,color,lit){
    ctx.save();
    const isDark=color==='#111827'||color==='#111';
    const cx2=(pts[0][0]+pts[1][0]+pts[2][0]+pts[3][0])/4;
    const cy2=(pts[0][1]+pts[1][1]+pts[2][1]+pts[3][1])/4;

    // Outer cubie face (dark plastic frame)
    ctx.beginPath();
    ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<4;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.closePath();
    ctx.fillStyle=isDark?'#1a1e2e':'#14182a';
    ctx.fill();

    if(!isDark){
      // Inner sticker (shrunk towards center)
      const f=0.82;
      const spts=pts.map(p=>[cx2+(p[0]-cx2)*f,cy2+(p[1]-cy2)*f]);
      ctx.beginPath();
      ctx.moveTo(spts[0][0],spts[0][1]);
      for(let i=1;i<4;i++)ctx.lineTo(spts[i][0],spts[i][1]);
      ctx.closePath();
      ctx.fillStyle=color;ctx.fill();

      // Highlight gloss (top-left lighter)
      if(lit){
        const gx=ctx.createLinearGradient(spts[0][0],spts[0][1],spts[2][0],spts[2][1]);
        gx.addColorStop(0,'rgba(255,255,255,0.35)');
        gx.addColorStop(0.35,'rgba(255,255,255,0.10)');
        gx.addColorStop(1,'rgba(0,0,0,0.18)');
        ctx.fillStyle=gx;ctx.fill();
      }

      // Thin sticker border
      ctx.strokeStyle='rgba(0,0,0,0.50)';ctx.lineWidth=1.2;ctx.stroke();

      // Top highlight edge
      ctx.beginPath();ctx.moveTo(spts[0][0],spts[0][1]);ctx.lineTo(spts[1][0],spts[1][1]);
      ctx.strokeStyle='rgba(255,255,255,0.25)';ctx.lineWidth=0.8;ctx.stroke();
    }
    ctx.restore();
  }

  getSliceMat(face,angle){
    switch(face){
      case 0:case 1:return Q.toMat(Q.aa(0,1,0,angle));
      case 2:case 3:return Q.toMat(Q.aa(0,0,1,angle));
      case 4:case 5:return Q.toMat(Q.aa(1,0,0,angle));
    }
    return [[1,0,0],[0,1,0],[0,0,1]];
  }

  render(canvas,cube,viewMat,isOrtho,orthoKey){
    const w=canvas.width,h=canvas.height;
    if(w===0||h===0)return;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);

    const n=cube.n;
    const zf=isOrtho?1:(this.zoomFactor||1);
    const sc=Math.min(w,h)*(isOrtho?0.34:0.31)*zf;
    const cx=w/2,cy=h/2;
    const vm=isOrtho&&orthoKey?ORTHO[orthoKey]:viewMat;

    const step=2/n,gap=0.06;
    const sz=step-gap;

    const polys=[];

    for(let xi=0;xi<n;xi++){
      for(let yi=0;yi<n;yi++){
        for(let zi=0;zi<n;zi++){
          const x0=-1+xi*step+gap/2,y0=-1+yi*step+gap/2,z0=-1+zi*step+gap/2;
          const x1=x0+sz,y1=y0+sz,z1=z0+sz;
          const corners=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],
                          [x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];

          // 6 faces of this cubie — corners=[x0y0z0,x1y0z0,x1y1z0,x0y1z0,x0y0z1,x1y0z1,x1y1z1,x0y1z1]
          const cfaces=[
            {vi:[4,5,6,7],n:[0,0,1], sf:2,sr:n-1-yi,sc:xi},     // Front (+Z)
            {vi:[1,0,3,2],n:[0,0,-1],sf:3,sr:n-1-yi,sc:n-1-xi}, // Back (-Z)
            {vi:[3,7,6,2],n:[0,1,0], sf:0,sr:n-1-zi,sc:xi},      // Top (+Y = U)
            {vi:[0,4,7,3],n:[-1,0,0],sf:5,sr:n-1-yi,sc:zi},      // Left (-X = L)
            {vi:[5,1,2,6],n:[1,0,0], sf:4,sr:n-1-yi,sc:n-1-zi},  // Right (+X = R)
            {vi:[4,0,1,5],n:[0,-1,0],sf:1,sr:zi,sc:xi},           // Bottom (-Y = D)
          ];

          for(const cf of cfaces){
            // Is this face on the cube surface?
            let onSurf=false;
            if(cf.sf===2&&zi===n-1)onSurf=true;
            if(cf.sf===3&&zi===0)onSurf=true;
            if(cf.sf===0&&yi===n-1)onSurf=true;
            if(cf.sf===1&&yi===0)onSurf=true;
            if(cf.sf===4&&xi===n-1)onSurf=true;
            if(cf.sf===5&&xi===0)onSurf=true;

            // Determine matrix for this cubie (check if in animated slice)
            let localM=vm;
            if(this.slice&&!isOrtho){
              const {axis,angle}=this.slice;
              const sM=this.getSliceMat(axis,angle);
              // Only for outer layer cubies
              let inSlice=false;
              if(axis===0&&yi===n-1)inSlice=true;
              if(axis===1&&yi===0)inSlice=true;
              if(axis===2&&zi===n-1)inSlice=true;
              if(axis===3&&zi===0)inSlice=true;
              if(axis===4&&xi===n-1)inSlice=true;
              if(axis===5&&xi===0)inSlice=true;
              if(inSlice)localM=this.mulMM(vm,sM);
            }

            // Project 4 verts
            const pts2=cf.vi.map(vi=>this.proj(...corners[vi],localM,sc,cx,cy));

            // Compute face normal direction (for backface culling)
            const tn=this.applyM(localM,cf.n);
            if(!isOrtho&&tn[2]<=0.02)continue; // backface cull

            // Compute center depth
            const depth=pts2.reduce((s,p)=>s+p[2],0)/4;

            // Color
            let color=onSurf?FC[cube.g(cf.sf,cf.sr,cf.sc)]:'#111827';

            // Light factor
            const ldot=Math.max(0,0.5+tn[0]*0.25+tn[1]*0.4+tn[2]*0.35);
            polys.push({pts:pts2.map(p=>[p[0],p[1]]),depth,color,lit:ldot>0.5,onSurf});
          }
        }
      }
    }

    // Painter's algorithm
    polys.sort((a,b)=>a.depth-b.depth);
    for(const p of polys)this.drawQuad(ctx,p.pts,p.color,p.lit);

    // Axis gizmo on main
    if(!isOrtho)this.drawGizmo(ctx,vm,sc*0.28,52,h-52);
    // Grid overlay for ortho
    if(isOrtho)this.drawOrthoGrid(ctx,w,h,n);
  }

  drawGizmo(ctx,m,len,ox,oy){
    const axes=[[1,0,0,'#f06888','X'],[0,1,0,'#66d09a','Y'],[0,0,1,'#4ec9f6','Z']];
    for(const [vx,vy,vz,col,lbl] of axes){
      const [tx,ty]=this.applyM(m,[vx,vy,vz]);
      ctx.save();
      ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(ox+tx*len,oy-ty*len);
      ctx.strokeStyle=col;ctx.lineWidth=2.5;ctx.lineCap='round';ctx.stroke();
      ctx.fillStyle=col;ctx.font='bold 9px monospace';ctx.fillText(lbl,ox+tx*len+3,oy-ty*len+3);
      ctx.restore();
    }
  }

  drawOrthoGrid(ctx,w,h,n){
    ctx.save();ctx.strokeStyle='rgba(255,255,255,0.04)';ctx.lineWidth=1;
    const cw=w/3,ch=h/3;
    for(let i=1;i<3;i++){
      ctx.beginPath();ctx.moveTo(i*cw,0);ctx.lineTo(i*cw,h);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,i*ch);ctx.lineTo(w,i*ch);ctx.stroke();
    }
    ctx.restore();
  }

  startSlice(faceIdx,dir,dur){
    this.slice={axis:faceIdx,dir,angle:0,target:Math.PI/2,dur,startTs:null};
  }

  updateSlice(ts){
    if(!this.slice)return false;
    if(!this.slice.startTs)this.slice.startTs=ts;
    const elapsed=ts-this.slice.startTs;
    const t=Math.min(1,elapsed/this.slice.dur);
    // ease in-out cubic
    const e=t<0.5?4*t*t*t:(t-1)*(2*t-2)*(2*t-2)+1;
    this.slice.angle=this.slice.target*e*this.slice.dir;
    if(t>=1){const was=this.slice;this.slice=null;return was;}
    return null;
  }
}

// ================================================================
// CAPÍTULO 06: CLASSE APP — CONTROLE PRINCIPAL DA APLICAÇÃO
// ================================================================

// ─────────────────── APP ───────────────────
class App {
  constructor(){
    this.cube=new Cube(3);
    this.ren=new Renderer();
    this.mq=Q.norm(Q.mul(Q.aa(0,1,0,0.55),Q.aa(1,0,0,0.38)));
    this.sol=[];this.solIdx=0;
    this.stepMode=false;this.playing=false;this.playTmr=null;
    this.animQ=[];this.animBusy=false;
    this.speed=5;this.pauseMs=600;
    this.drag={on:false,lx:0,ly:0};
    this.zoom=1.0;
    this.lastMov='';this.lastRotQ=Q.id();this.lastRotM=null;
    this.cvs={cx:document.getElementById('cx'),cy:document.getElementById('cy'),cz:document.getElementById('cz'),main:document.getElementById('cmain')};
    this._resize();window.addEventListener('resize',()=>this._resize());
    this._controls();
    this._renderLoop();
    this._updateHUD();
  }

  _resize(){
    ['cx','cy','cz'].forEach(id=>{
      const el=document.getElementById(id);
      const w=el.parentElement;el.width=w.clientWidth||200;el.height=w.clientHeight||160;
    });
    const mw=document.getElementById('main-vp-wrap');
    this.cvs.main.width=mw.clientWidth||400;this.cvs.main.height=mw.clientHeight||220;
  }

  _controls(){
    // N slider
    const ns=document.getElementById('cube-n');
    ns.addEventListener('input',()=>{
      const n=parseInt(ns.value);
      document.getElementById('cube-n-v').textContent=n;
      document.getElementById('cube-n-desc').textContent=this._nDesc(n);
      this.cube=new Cube(n);this.sol=[];this.solIdx=0;
      this._refreshSolUI();this._updateHUD();
    });

    // Speed/pause
    const spsl=document.getElementById('speed-sl');
    spsl.addEventListener('input',()=>{this.speed=parseInt(spsl.value);document.getElementById('speed-v').textContent=spsl.value;});
    const psl=document.getElementById('pause-sl');
    psl.addEventListener('input',()=>{this.pauseMs=parseInt(psl.value);document.getElementById('pause-v').textContent=psl.value;});

    // Scramble
    document.getElementById('btn-scramble').onclick=()=>{
      if(this.animBusy)return;
      this.sol=[];this.solIdx=0;this.cube.hist=[];this.cube.mc=0;
      const n=this.cube.n;
      const k=n===2?11:n===3?20:25;
      const seq=this.cube.scramble(k);
      this._refreshSolUI();this._updateHUD();
      this._status('Embaralhado · '+k,'ready');
      this._log(seq.join(' '));
    };

    // Solve
    document.getElementById('btn-solve').onclick=()=>{
      if(this.cube.solved()){this._log('Já resolvido');return;}
      if(this.animBusy)return;
      this._status('Calculando…','solving');
      const algo=document.getElementById('algo-sel').value;
      setTimeout(()=>{
        const t0=performance.now();
        const {moves,how}=getSolution(this.cube,algo);
        this.sol=moves;
        const dt=(performance.now()-t0).toFixed(1);
        this.solIdx=0;this._refreshSolUI();
        this._status(`${this.sol.length} mov · ${dt} ms`,'ready');
        this._log(how);
        document.getElementById('salgo').textContent=algo.toUpperCase();
        document.getElementById('stime').textContent=dt+'ms';
        if(this.stepMode)this._log('Passo a passo: use ▶');
        else this._playAll();
      },12);
    };

    // Step mode
    document.getElementById('btn-step').onclick=()=>{
      this.stepMode=!this.stepMode;
      document.getElementById('btn-step').classList.toggle('active',this.stepMode);
      if(this.playing)this._stopPlay();
    };

    // Equations
    document.getElementById('btn-eq').onclick=()=>{
      const eq=document.getElementById('eq-block');
      const show=eq.style.display==='none';
      eq.style.display=show?'block':'none';
      document.getElementById('btn-eq').classList.toggle('active',show);
    };

    // Play/Pause
    document.getElementById('btn-pp').onclick=()=>{
      if(this.playing)this._stopPlay();else this._playAll();
    };

    // Prev
    document.getElementById('btn-prev').onclick=()=>{
      if(this.solIdx>0){
        this.solIdx--;
        const inv=this.cube.invMove(this.sol[this.solIdx]);
        this._queueMov(inv);this._refreshSolUI();
      }
    };

    // Next
    document.getElementById('btn-next').onclick=()=>{
      if(this.solIdx<this.sol.length){
        this._queueMov(this.sol[this.solIdx++]);this._refreshSolUI();
      }
    };

    // Reset
    document.getElementById('btn-reset').onclick=()=>{
      const n=parseInt(document.getElementById('cube-n').value);
      this.cube=new Cube(n);this.sol=[];this.solIdx=0;
      this.animQ=[];this.animBusy=false;this.ren.slice=null;
      this.playing=false;clearTimeout(this.playTmr);
      this._refreshSolUI();this._updateHUD();this._status('Reiniciado','ready');
    };

    // Undo
    document.getElementById('btn-undo').onclick=()=>{
      if(this.cube.hist.length===0)return;
      const last=this.cube.hist.pop();this.cube.mc--;
      const inv=this.cube.invMove(last);
      // Direct apply without history
      const m=inv.replace(/[2'w]/g,'').toUpperCase();
      const inv2=inv.includes("'")?inv.replace("'",""):inv.includes('2')?inv:inv+"'";
      // Hack: apply inv move directly then strip from hist
      this.cube.applyMove(inv);
      this.cube.hist.pop();this.cube.mc--;
      this._updateHUD();
    };

    // Invert
    document.getElementById('btn-inv').onclick=()=>{
      if(this.sol.length===0)return;
      this.sol=this.sol.map(m=>this.cube.invMove(m)).reverse();
      this.solIdx=0;this._refreshSolUI();
    };

    // Move buttons
    const mg=document.getElementById('mgrid');
    const mvs=["U","U'","D","D'","F","F'","B","B'","R","R'","L","L'","U2","D2","R2","L2","F2","B2"];
    for(const mv of mvs){
      const b=document.createElement('button');b.className='mbtn';b.textContent=mv;
      b.onclick=()=>{if(!this.animBusy)this._queueMov(mv);};
      mg.appendChild(b);
    }

    // Drag on main canvas
    const mc=this.cvs.main;
    mc.addEventListener('mousedown',e=>{this.drag={on:true,lx:e.clientX,ly:e.clientY};});
    window.addEventListener('mousemove',e=>{
      if(!this.drag.on)return;
      const dx=e.clientX-this.drag.lx,dy=e.clientY-this.drag.ly;
      this.drag.lx=e.clientX;this.drag.ly=e.clientY;
      const qy=Q.aa(0,1,0,dx*0.013),qx=Q.aa(1,0,0,dy*0.013);
      this.mq=Q.norm(Q.mul(Q.mul(qy,qx),this.mq));
    });
    window.addEventListener('mouseup',()=>{this.drag.on=false;});
    mc.addEventListener('touchstart',e=>{this.drag={on:true,lx:e.touches[0].clientX,ly:e.touches[0].clientY};},{passive:true});
    mc.addEventListener('touchmove',e=>{
      if(!this.drag.on)return;
      e.preventDefault();
      const dx=e.touches[0].clientX-this.drag.lx,dy=e.touches[0].clientY-this.drag.ly;
      this.drag.lx=e.touches[0].clientX;this.drag.ly=e.touches[0].clientY;
      const qy=Q.aa(0,1,0,dx*0.013),qx=Q.aa(1,0,0,dy*0.013);
      this.mq=Q.norm(Q.mul(Q.mul(qy,qx),this.mq));
    },{passive:false});
    mc.addEventListener('wheel',e=>{e.preventDefault();this.zoom=Math.max(0.5,Math.min(2,this.zoom*(e.deltaY<0?1.08:0.92)));},{passive:false});
  }

  _nDesc(n){return{2:'3,7 × 10⁶ estados',3:'4,3 × 10¹⁹ estados',4:'7,4 × 10⁴⁵ estados',5:'2,8 × 10⁷⁴ estados'}[n]||`${n}×${n}×${n}`;}

  _queueMov(mv){this.animQ.push(mv);if(!this.animBusy)this._pump();}

  _pump(){
    if(this.animQ.length===0){this.animBusy=false;return;}
    this.animBusy=true;
    const mv=this.animQ.shift();
    this._animMove(mv,()=>{
      this._updateHUD();this._refreshMHist();
      if(this.animQ.length>0)this._pump();
      else{
        this.animBusy=false;
        if(this.cube.solved()&&this.sol.length>0){
          this._status('Resolvido','ready');this._log('Resolvido · '+this.sol.length+' mov');
          this._stopPlay();
        }
      }
    });
  }

  _animMove(mv,done){
    const base=mv.replace(/[2'w]/g,'').toUpperCase();
    const inv=mv.includes("'");const dbl=mv.includes('2');
    const fmap={U:0,D:1,F:2,B:3,R:4,L:5};
    const fi=fmap[base];if(fi===undefined){this.cube.applyMove(mv);done();return;}
    // Slice gira em torno do eixo +X/+Y/+Z; horário visto de fora = -90° na normal externa
    const dir=(inv?1:-1)*(FACE_AXIS[fi][0]+FACE_AXIS[fi][1]+FACE_AXIS[fi][2]);
    const durBase=Math.max(60,360/this.speed);

    // Compute rotation quaternion for HUD display
    const axMap={0:[0,1,0],1:[0,-1,0],2:[0,0,1],3:[0,0,-1],4:[1,0,0],5:[-1,0,0]};
    const [ax,ay,az]=axMap[fi];
    const angle=(Math.PI/2)*(inv?1:-1)*(dbl?2:1);
    this.lastRotQ=Q.aa(ax,ay,az,angle);
    this.lastRotM=Q.toMat(this.lastRotQ);
    this.lastMov=mv;

    const doOne=(applyMv,cb)=>{
      this.ren.startSlice(fi,dir,durBase);
      const wait=()=>{
        if(!this.ren.slice){
          if(applyMv)this.cube.applyMove(mv);
          cb();
        } else setTimeout(wait,18);
      };
      setTimeout(wait,20);
    };

    if(dbl){
      // Two sequential 90° slices for a 180° move
      doOne(false,()=>{
        this.cube.applyMove(mv.replace('2',''));
        doOne(false,()=>{
          this.cube.applyMove(mv.replace('2',''));
          done();
        });
      });
    } else {
      doOne(true,done);
    }
  }

  _playAll(){
    if(!this.sol.length||this.solIdx>=this.sol.length)return;
    this.playing=true;document.getElementById('btn-pp').textContent='Pausar';
    this._schedNext();
  }
  _stopPlay(){this.playing=false;clearTimeout(this.playTmr);document.getElementById('btn-pp').textContent='Reproduzir';}
  _schedNext(){
    if(!this.playing||this.solIdx>=this.sol.length){this._stopPlay();return;}
    const mv=this.sol[this.solIdx++];
    this._queueMov(mv);this._refreshSolUI();
    const d=this.stepMode?this.pauseMs:Math.max(120,460/this.speed);
    this.playTmr=setTimeout(()=>{
      const chk=()=>{if(!this.animBusy)this._schedNext();else setTimeout(chk,30);};
      chk();
    },d);
  }

  _refreshSolUI(){
    const el=document.getElementById('sol-moves');
    const hasSol=this.sol.length>0;
    ['btn-pp','btn-prev','btn-next'].forEach(id=>document.getElementById(id).disabled=!hasSol);
    if(!hasSol){el.innerHTML='<span class="muted">—</span>';return;}
    el.innerHTML=this.sol.map((m,i)=>{
      let c='smov';if(i<this.solIdx)c+=' done';if(i===this.solIdx)c+=' cur';
      return`<span class="${c}">${m}</span>`;
    }).join('');
    const cur=el.querySelector('.cur');if(cur)cur.scrollIntoView({block:'nearest',behavior:'smooth'});
  }

  _refreshMHist(){
    const el=document.getElementById('mhist');
    const h=this.cube.hist.slice(-40);
    if(!h.length){el.innerHTML='—';return;}
    el.innerHTML=h.map((m,i)=>`<span class="${i===h.length-1?'c':''}">${m}</span>`).join(' ');
    document.getElementById('smoves').textContent=this.cube.mc+' mov';
    el.scrollTop=el.scrollHeight;
  }

  _status(msg,state){
    document.getElementById('stxt').textContent=msg;
    const d=document.getElementById('sdot');
    d.className='sdot'+(state==='solving'?' solving':state==='error'?' error':'');
  }

  _log(msg){
    const el=document.getElementById('mlog');
    el.textContent=msg;el.classList.add('show');
    clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),3200);
  }

  _updateHUD(){
    const c=this.cube,n=c.n,solved=c.solved();
    const mm=c.mismatch(),cyc=c.cycleNotation(),ord=c.cycleOrder();
    const m=this.lastRotM||[[1,0,0],[0,1,0],[0,0,1]];
    const fr=r=>r.map(v=>(v<0?'':' ')+v.toFixed(0)).join('  ');
    const sigma=cyc.length>90?cyc.slice(0,90)+'…':cyc;
    document.getElementById('hud-main').innerHTML=`
<div class="hpanel">
  <div class="hpanel-title">Estado</div>
  <span class="pbadge ${solved?'psolved':'pg1'}">${solved?'Resolvido':'Embaralhado'}</span>
  <div class="hgrid">
    <div class="hitem"><div class="hl">Fora do lugar</div><div class="hv">${mm}/${6*n*n}</div></div>
    <div class="hitem"><div class="hl">Movimentos</div><div class="hv">${c.mc}</div></div>
    <div class="hitem"><div class="hl">Solução</div><div class="hv">${this.sol.length?this.solIdx+'/'+this.sol.length:'—'}</div></div>
    <div class="hitem"><div class="hl">Ordem de σ</div><div class="hv">${ord}</div></div>
  </div>
</div>
<div class="hpanel">
  <div class="hpanel-title">Permutação σ</div>
  <div class="hmat hcyc">${sigma}</div>
  <div class="heq">σ∘τ ≠ τ∘σ · ord(σ) = mmc dos ciclos</div>
</div>
<div class="hpanel">
  <div class="hpanel-title">Rotação · ${this.lastMov||'—'}</div>
  <div class="hmat">${fr(m[0])}\n${fr(m[1])}\n${fr(m[2])}</div>
  <div class="heq">q = ${Q.str(this.lastRotQ)} · R ∈ SO(3)</div>
</div>`;
    this._refreshMHist();
  }

  _renderLoop(){
    const loop=(ts)=>{
      // Ortho viewports
      const vm=Q.toMat(this.mq);
      this.ren.render(this.cvs.cx,this.cube,null,true,'x');
      this.ren.render(this.cvs.cy,this.cube,null,true,'y');
      this.ren.render(this.cvs.cz,this.cube,null,true,'z');

      // Main perspective
      this.ren.zoomFactor=this.zoom;
      this.ren.render(this.cvs.main,this.cube,vm,false,null);

      // Update slice animation
      if(this.ren.slice){
        const done=this.ren.updateSlice(ts);
        if(done){
          // Slice done callback handled in pump
        }
      }

      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// ================================================================
// CAPÍTULO 07: INICIALIZAÇÃO DA APLICAÇÃO
// ================================================================

// ─────────────────── INIT ───────────────────
window.addEventListener('DOMContentLoaded',()=>{
  // Layout resize observer
  const observer=new ResizeObserver(()=>{if(window._app)window._app._resize();});
  ['vp-x','vp-y','vp-z','main-vp-wrap'].forEach(id=>observer.observe(document.getElementById(id)));

  window._app=new App();
  window._app._status('Pronto','ready');
});
