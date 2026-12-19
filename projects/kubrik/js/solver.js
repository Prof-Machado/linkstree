/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* solver.js — Algoritmos de resolução (histórico invertido, IDA*) */
/* ============================================================ */

'use strict';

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
  // IDA* usa cube.n e a métrica de camadas — só faz sentido pro Cubo N×N;
  // Pyraminx/Skewb sempre resolvem por inversão do histórico (ver README).
  if(algo==='idastar'&&cube.kind==='cube'){
    const r=solveIDA(cube,20,1500);
    if(r)return{moves:r,how:'IDA* — caminho mais curto'};
    return{moves:solveHistory(cube),how:'IDA* não achou em 1,5 s → inversão de histórico'};
  }
  return{moves:solveHistory(cube),how:'inversão de histórico'};
}
