/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* quaternion.js — Matemática 3D: quaternions e vistas ortográficas */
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
