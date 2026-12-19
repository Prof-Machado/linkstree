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
