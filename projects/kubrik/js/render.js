/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* render.js — Renderer 3D: projeção, pintura e animação de giro */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 05: RENDERER 3D — DESENHO DO CUBO
// ================================================================

// ─────────────────── 3D RENDERER ───────────────────
class Renderer {
  constructor(){
    this.slice=null;
    this.tip=null; // giro animado de ponta do Pyraminx/Skewb (ver startTip)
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

  // Generalizado para qualquer polígono (3 pontos = triângulo do Pyraminx/Skewb,
  // 4 = quadrado do Cubo/Skewb); o cubo sempre chama com 4 pontos, então o
  // comportamento dele não muda.
  drawQuad(ctx,pts,color,lit){
    ctx.save();
    const isDark=color==='#111827'||color==='#111';
    const np=pts.length;
    const cx2=pts.reduce((s,p)=>s+p[0],0)/np;
    const cy2=pts.reduce((s,p)=>s+p[1],0)/np;

    // Outer cubie face (dark plastic frame)
    ctx.beginPath();
    ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<np;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.closePath();
    ctx.fillStyle=isDark?'#1a1e2e':'#14182a';
    ctx.fill();

    if(!isDark){
      // Inner sticker (shrunk towards center)
      const f=0.82;
      const spts=pts.map(p=>[cx2+(p[0]-cx2)*f,cy2+(p[1]-cy2)*f]);
      ctx.beginPath();
      ctx.moveTo(spts[0][0],spts[0][1]);
      for(let i=1;i<np;i++)ctx.lineTo(spts[i][0],spts[i][1]);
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

  // Ponto de entrada único: despacha pro desenho certo conforme o formato
  // ativo (cubo N×N, pyraminx ou skewb têm geometrias diferentes demais
  // pra caber no mesmo laço de cubinhos).
  render(canvas,model,viewMat,isOrtho,orthoKey){
    if(model.kind==='pyraminx')return this.renderPyraminx(canvas,model,viewMat,isOrtho,orthoKey);
    if(model.kind==='pyraminxduo')return this.renderPyraminxDuo(canvas,model,viewMat,isOrtho,orthoKey);
    if(model.kind==='skewb')return this.renderSkewb(canvas,model,viewMat,isOrtho,orthoKey);
    return this._renderCube(canvas,model,viewMat,isOrtho,orthoKey);
  }

  _renderCube(canvas,cube,viewMat,isOrtho,orthoKey){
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

  // ─────────────────── PYRAMINX ───────────────────
  // 4 faces triangulares, cada uma subdividida em 9 triângulos reais
  // (3 cantos + 3 arestas + 3 centro, igual a um Pyraminx físico — ver
  // CAPÍTULO 09 em shapes.js). Giro de vértice animado via this.tip:
  // giro grande (tip.big) move os 3 triângulos de canto + os 6 de
  // aresta vizinhos ao vértice ativo; giro de ponta move só os 3 de
  // canto. Os 3 de centro nunca se movem (sempre a cor da própria face).
  renderPyraminx(canvas,model,viewMat,isOrtho,orthoKey){
    const w=canvas.width,h=canvas.height;
    if(w===0||h===0)return;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    const zf=isOrtho?1:(this.zoomFactor||1);
    const sc=Math.min(w,h)*(isOrtho?0.38:0.35)*zf;
    const cx=w/2,cy=h/2;
    const vm=isOrtho&&orthoKey?ORTHO[orthoKey]:viewMat;
    const V=Pyraminx.VERTS,FV=Pyraminx.FACE_VERTS,FC2=Pyraminx.FC;
    const tip=(!isOrtho&&this.tip&&this.tip.kind==='pyraminx')?this.tip:null;
    const tipM=tip?this.mulMM(vm,Q.toMat(Q.aa(tip.axis[0],tip.axis[1],tip.axis[2],tip.angle))):null;
    const polys=[];
    for(let f=0;f<4;f++){
      const [P,Q2,R]=FV[f].map(vi=>V[vi]);
      const pt=(a,b,c)=>[(a*P[0]+b*Q2[0]+c*R[0])/3,(a*P[1]+b*Q2[1]+c*R[1])/3,(a*P[2]+b*Q2[2]+c*R[2])/3];
      let n=[(Q2[1]-P[1])*(R[2]-P[2])-(Q2[2]-P[2])*(R[1]-P[1]),
             (Q2[2]-P[2])*(R[0]-P[0])-(Q2[0]-P[0])*(R[2]-P[2]),
             (Q2[0]-P[0])*(R[1]-P[1])-(Q2[1]-P[1])*(R[0]-P[0])];
      const nl=Math.hypot(n[0],n[1],n[2])||1; n=[n[0]/nl,n[1]/nl,n[2]/nl];
      if(n[0]*(-V[f][0])+n[1]*(-V[f][1])+n[2]*(-V[f][2])<0)n=[-n[0],-n[1],-n[2]];
      const tn=this.applyM(vm,n);
      if(tn[2]<=0.02)continue;
      const ldot=Math.max(0,0.5+tn[0]*0.25+tn[1]*0.4+tn[2]*0.35);
      const k=tip?FV[f].indexOf(tip.vertex):-1; // índice do canto ativo nesta face (-1 se face não toca o vértice)
      // 3 cantos (subdivisão baricêntrica n=3, ver CAPÍTULO 09)
      const cornerTris=[[[3,0,0],[2,1,0],[2,0,1]],[[1,2,0],[0,3,0],[0,2,1]],[[1,0,2],[0,1,2],[0,0,3]]];
      // 3 arestas (índice i = oposta ao canto i)
      const edgeTris=[[[1,1,1],[0,2,1],[0,1,2]],[[2,0,1],[1,1,1],[1,0,2]],[[2,1,0],[1,2,0],[1,1,1]]];
      // 3 centros (sempre fixos, cor da própria face)
      const centerTris=[[[2,1,0],[2,0,1],[1,1,1]],[[1,2,0],[1,1,1],[0,2,1]],[[1,1,1],[1,0,2],[0,1,2]]];
      const push=(bary,color,moving)=>{
        const M=moving?tipM:vm;
        const pts2=bary.map(([a,b,c])=>this.proj(...pt(a,b,c),M,sc,cx,cy));
        const depth=(pts2[0][2]+pts2[1][2]+pts2[2][2])/3;
        polys.push({pts:pts2.map(pp=>[pp[0],pp[1]]),depth,color,lit:ldot>0.5});
      };
      for(let ci=0;ci<3;ci++)push(cornerTris[ci],FC2[model.s[f*3+ci]],k===ci);
      for(let ei=0;ei<3;ei++)push(edgeTris[ei],FC2[model.s[12+f*3+ei]],tip&&tip.big&&k>=0&&ei!==k);
      for(let mi=0;mi<3;mi++)push(centerTris[mi],FC2[f],false);
    }
    polys.sort((a,b)=>a.depth-b.depth);
    for(const pl of polys)this.drawQuad(ctx,pl.pts,pl.color,pl.lit);
    if(!isOrtho)this.drawGizmo(ctx,vm,sc*0.28,52,h-52);
  }

  // ─────────────────── PYRAMINX DUO ───────────────────
  // Bipirâmide triangular: 2 vértices livres (topo/base) + 3 vértices
  // do equador fixos. Cada face se divide em canto (gira com a ponta) +
  // resto (nunca se move, igual à faixa fixa do Pyraminx Duo real).
  renderPyraminxDuo(canvas,model,viewMat,isOrtho,orthoKey){
    const w=canvas.width,h=canvas.height;
    if(w===0||h===0)return;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    const zf=isOrtho?1:(this.zoomFactor||1);
    const sc=Math.min(w,h)*(isOrtho?0.34:0.31)*zf;
    const cx=w/2,cy=h/2;
    const vm=isOrtho&&orthoKey?ORTHO[orthoKey]:viewMat;
    const APEX=PyraminxDuo.APEX,FC2=PyraminxDuo.FC;
    const EQ=[0,1,2].map(k=>{const a=k*2*Math.PI/3;return[Math.cos(a),0,Math.sin(a)];});
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
    const tip=(!isOrtho&&this.tip&&this.tip.kind==='pyraminxduo')?this.tip:null;
    const tipM=tip?this.mulMM(vm,Q.toMat(Q.aa(tip.axis[0],tip.axis[1],tip.axis[2],tip.angle))):null;
    const polys=[];
    for(let f=0;f<6;f++){
      const half=f<3?0:1,k=f%3;
      const apex=APEX[half];
      const [q,r]=half===0?[EQ[k],EQ[(k+1)%3]]:[EQ[(k+1)%3],EQ[k]];
      const mpq=mid(apex,q),mpr=mid(apex,r);
      let n=[(q[1]-apex[1])*(r[2]-apex[2])-(q[2]-apex[2])*(r[1]-apex[1]),
             (q[2]-apex[2])*(r[0]-apex[0])-(q[0]-apex[0])*(r[2]-apex[2]),
             (q[0]-apex[0])*(r[1]-apex[1])-(q[1]-apex[1])*(r[0]-apex[0])];
      const nl=Math.hypot(n[0],n[1],n[2])||1; n=[n[0]/nl,n[1]/nl,n[2]/nl];
      const centroid=[(apex[0]+q[0]+r[0])/3,(apex[1]+q[1]+r[1])/3,(apex[2]+q[2]+r[2])/3];
      if(n[0]*centroid[0]+n[1]*centroid[1]+n[2]*centroid[2]<0)n=[-n[0],-n[1],-n[2]];
      const tn=this.applyM(vm,n);
      if(tn[2]<=0.02)continue;
      const ldot=Math.max(0,0.5+tn[0]*0.25+tn[1]*0.4+tn[2]*0.35);
      const moving=tip&&tip.vertex===half;
      const M=moving?tipM:vm;
      const corner=[apex,mpq,mpr].map(pt=>this.proj(pt[0],pt[1],pt[2],M,sc,cx,cy));
      const cd=(corner[0][2]+corner[1][2]+corner[2][2])/3;
      polys.push({pts:corner.map(p=>[p[0],p[1]]),depth:cd,color:FC2[model.s[f*2]],lit:ldot>0.5});
      const rest=[mpq,q,r,mpr].map(pt=>this.proj(pt[0],pt[1],pt[2],vm,sc,cx,cy));
      const rd=rest.reduce((s,p)=>s+p[2],0)/4;
      polys.push({pts:rest.map(p=>[p[0],p[1]]),depth:rd,color:FC2[model.s[f*2+1]],lit:ldot>0.5});
    }
    polys.sort((a,b)=>a.depth-b.depth);
    for(const pl of polys)this.drawQuad(ctx,pl.pts,pl.color,pl.lit);
    if(!isOrtho)this.drawGizmo(ctx,vm,sc*0.28,52,h-52);
  }

  // ─────────────────── SKEWB ───────────────────
  // 6 faces quadradas; cada uma = 1 diamante central (peça fixa, nunca
  // troca de face) + 4 triângulos de canto (peças que giram pelos
  // vértices). Giro animado via this.tip: os triângulos de canto que
  // pertencem ao vértice ativo (e seus 3 vizinhos por aresta) giram em
  // torno do eixo diagonal. Os diamantes centrais ficam de fora pois
  // são de cor única — girar no lugar não muda a imagem.
  renderSkewb(canvas,model,viewMat,isOrtho,orthoKey){
    const w=canvas.width,h=canvas.height;
    if(w===0||h===0)return;
    const ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);
    const zf=isOrtho?1:(this.zoomFactor||1);
    const sc=Math.min(w,h)*(isOrtho?0.34:0.31)*zf;
    const cx=w/2,cy=h/2;
    const vm=isOrtho&&orthoKey?ORTHO[orthoKey]:viewMat;
    const FACES=[
      {n:[0,1,0],u:[1,0,0],v:[0,0,-1],axis:1},
      {n:[0,-1,0],u:[1,0,0],v:[0,0,1],axis:1},
      {n:[0,0,1],u:[1,0,0],v:[0,1,0],axis:2},
      {n:[0,0,-1],u:[-1,0,0],v:[0,1,0],axis:2},
      {n:[1,0,0],u:[0,0,-1],v:[0,1,0],axis:0},
      {n:[-1,0,0],u:[0,0,1],v:[0,1,0],axis:0},
    ];
    const corners2d=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const tip=(!isOrtho&&this.tip&&this.tip.kind==='skewb')?this.tip:null;
    const moving=tip?[tip.corner,tip.corner^1,tip.corner^2,tip.corner^4]:null;
    const tipM=tip?this.mulMM(vm,Q.toMat(Q.aa(tip.axis[0],tip.axis[1],tip.axis[2],tip.angle))):null;
    const polys=[];
    for(let fi=0;fi<6;fi++){
      const {n,u,v,axis}=FACES[fi];
      const pt=(lx,ly)=>[n[0]+u[0]*lx+v[0]*ly,n[1]+u[1]*lx+v[1]*ly,n[2]+u[2]*lx+v[2]*ly];
      const C=corners2d.map(([lx,ly])=>pt(lx,ly));
      const E=[0,1,2,3].map(i=>{const a=C[i],b=C[(i+1)%4];return[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];});
      const tn=this.applyM(vm,n);
      if(tn[2]<=0.02)continue;
      const ldot=Math.max(0,0.5+tn[0]*0.25+tn[1]*0.4+tn[2]*0.35);
      const regions=[[C[0],E[3],E[0]],[C[1],E[0],E[1]],[C[2],E[1],E[2]],[C[3],E[2],E[3]]];
      for(const reg of regions){
        const corner=reg[0];
        const cIdx=(corner[0]>0?1:0)|(corner[1]>0?2:0)|(corner[2]>0?4:0);
        const color=FC[model.s[cIdx*3+axis]];
        const M=moving&&moving.includes(cIdx)?tipM:vm;
        const pts2=reg.map(p=>this.proj(p[0],p[1],p[2],M,sc,cx,cy));
        const depth=(pts2[0][2]+pts2[1][2]+pts2[2][2])/3;
        polys.push({pts:pts2.map(p=>[p[0],p[1]]),depth,color,lit:ldot>0.5});
      }
      const colorC=FC[model.s[24+fi]];
      const ptsD=E.map(p=>this.proj(p[0],p[1],p[2],vm,sc,cx,cy));
      const depthD=ptsD.reduce((s,p)=>s+p[2],0)/4;
      polys.push({pts:ptsD.map(p=>[p[0],p[1]]),depth:depthD,color:colorC,lit:ldot>0.5});
    }
    polys.sort((a,b)=>a.depth-b.depth);
    for(const pl of polys)this.drawQuad(ctx,pl.pts,pl.color,pl.lit);
    if(!isOrtho)this.drawGizmo(ctx,vm,sc*0.28,52,h-52);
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

  // Giro de ponta (Pyraminx) ou vértice (Skewb): mesma easing do startSlice,
  // mas em torno do eixo do vértice/canto em vez de um eixo de face do cubo.
  startTip(opts){
    this.tip={...opts,angle:0,startTs:null};
  }
  updateTip(ts){
    if(!this.tip)return false;
    if(!this.tip.startTs)this.tip.startTs=ts;
    const elapsed=ts-this.tip.startTs;
    const t=Math.min(1,elapsed/this.tip.dur);
    const e=t<0.5?4*t*t*t:(t-1)*(2*t-2)*(2*t-2)+1;
    this.tip.angle=this.tip.target*e*this.tip.dir;
    if(t>=1){const was=this.tip;this.tip=null;return was;}
    return null;
  }
}
