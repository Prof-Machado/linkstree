/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* app.js — Classe App: interface, HUD, entrada e laço de render */
/* Depende de: quaternion.js, cube.js, solver.js, render.js       */
/* ============================================================ */

'use strict';

// ================================================================
// CAPÍTULO 06: CLASSE APP — CONTROLE PRINCIPAL DA APLICAÇÃO
// ================================================================

// ─────────────────── APP ───────────────────
class App {
  constructor(){
    this.shape='cube';
    this.cube=new Cube(3);
    this.ren=new Renderer();
    // Ângulo padrão calibrado pro Cubo (mostra 3 faces em perspectiva). Pyraminx
    // e Skewb usam outro ângulo (ver _switchShape): com este mesmo ângulo, o
    // tetraedro fica quase de frente pra câmera e só mostra 1 face.
    this.CUBE_VIEW=Q.norm(Q.mul(Q.aa(0,1,0,0.55),Q.aa(1,0,0,0.38)));
    this.TETRA_VIEW=Q.norm(Q.mul(Q.aa(0,1,0,0.7),Q.aa(1,0,0,-0.9)));
    this.mq=this.CUBE_VIEW;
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
    // Formato (Cubo / Pyraminx / Skewb)
    const shapeSel=document.getElementById('shape-sel');
    shapeSel.addEventListener('change',()=>this._switchShape(shapeSel.value));

    // N slider (só vale pro Cubo)
    const ns=document.getElementById('cube-n');
    ns.addEventListener('input',()=>{
      if(this.shape!=='cube')return;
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
      const k=this.shape==='cube'?(n===2?11:n===3?20:25):this.shape==='pyraminx'?8:15;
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
      this._switchShape(this.shape);
      this._status('Reiniciado','ready');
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
    this._rebuildMgrid();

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

  // Monta os botões de movimento certos pro formato ativo (eixos do
  // cubo são diferentes dos vértices do Pyraminx/Skewb)
  _rebuildMgrid(){
    const mg=document.getElementById('mgrid');
    mg.innerHTML='';
    let mvs;
    if(this.shape==='pyraminx')mvs=Pyraminx.VLABEL.flatMap(v=>[v,v+"'",v.toLowerCase(),v.toLowerCase()+"'"]);
    else if(this.shape==='pyraminxduo')mvs=PyraminxDuo.VLABEL.flatMap(v=>[v,v+"'"]);
    else if(this.shape==='skewb')mvs=Skewb.VLABEL.flatMap(v=>[v,v+"'"]);
    else mvs=["U","U'","D","D'","F","F'","B","B'","R","R'","L","L'","U2","D2","R2","L2","F2","B2"];
    for(const mv of mvs){
      const b=document.createElement('button');b.className='mbtn';b.textContent=mv;
      b.onclick=()=>{if(!this.animBusy)this._queueMov(mv);};
      mg.appendChild(b);
    }
  }

  // Troca o formato ativo (ou reinicia o atual, se chamado com o mesmo valor)
  _switchShape(kind){
    this.shape=kind;
    if(kind==='pyraminx')this.cube=new Pyraminx();
    else if(kind==='pyraminxduo')this.cube=new PyraminxDuo();
    else if(kind==='skewb')this.cube=new Skewb();
    else this.cube=new Cube(parseInt(document.getElementById('cube-n').value));
    this.mq=kind==='cube'?this.CUBE_VIEW:this.TETRA_VIEW;
    this.sol=[];this.solIdx=0;this.animQ=[];this.animBusy=false;this.ren.slice=null;this.ren.tip=null;
    this.playing=false;clearTimeout(this.playTmr);
    document.getElementById('cube-n-wrap').style.display=kind==='cube'?'':'none';
    const algoSel=document.getElementById('algo-sel');
    algoSel.querySelector('option[value="idastar"]').disabled=kind!=='cube';
    if(kind!=='cube')algoSel.value='history';
    document.getElementById('hbadge').textContent=kind==='cube'?'N×N':kind==='pyraminxduo'?'PYRAMINX DUO':kind.toUpperCase();
    document.getElementById('shape-sel').value=kind;
    this._rebuildMgrid();
    this._refreshSolUI();this._updateHUD();
  }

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
    if(this.cube.kind==='pyraminx')return this._animTipMove(mv,done,'pyraminx');
    if(this.cube.kind==='pyraminxduo')return this._animTipMove(mv,done,'pyraminxduo');
    if(this.cube.kind==='skewb')return this._animTipMove(mv,done,'skewb');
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

  // Giro animado de ponta (Pyraminx) ou vértice (Skewb): gira a peça em
  // torno do eixo do vértice (igual à fatia do Cubo, mas eixo = vértice)
  // e só aplica o estado novo quando a animação termina.
  _animTipMove(mv,done,kind){
    const m=mv.trim();
    const label=m.replace("'",'');
    const sign=m.includes("'")?-1:1;
    let axis,key;
    if(kind==='pyraminx'){
      const a=Pyraminx.VLABEL.indexOf(label.toUpperCase());
      axis=Pyraminx.VERTS[a];key={vertex:a,big:label===label.toUpperCase()};
    } else if(kind==='pyraminxduo'){
      const a=PyraminxDuo.VLABEL.indexOf(label);
      axis=PyraminxDuo.APEX[a];key={vertex:a};
    } else {
      const cIdx=Skewb.VLABEL.indexOf(label);
      axis=skSignVec(cIdx);key={corner:cIdx};
    }
    const target=2*Math.PI/3;
    const durBase=Math.max(80,420/this.speed);
    this.lastRotQ=Q.aa(axis[0],axis[1],axis[2],sign*target);
    this.lastRotM=Q.toMat(this.lastRotQ);
    this.lastMov=mv;
    this.ren.startTip({kind,axis,dir:sign,target,dur:durBase,...key});
    const wait=()=>{
      if(!this.ren.tip){
        this.cube.applyMove(mv);
        done();
      } else setTimeout(wait,18);
    };
    setTimeout(wait,20);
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
    const c=this.cube,solved=c.solved();
    const mm=c.mismatch(),cyc=c.cycleNotation(),ord=c.cycleOrder();
    const m=this.lastRotM||[[1,0,0],[0,1,0],[0,0,1]];
    const fr=r=>r.map(v=>(v<0?'':' ')+v.toFixed(0)).join('  ');
    const sigma=cyc.length>90?cyc.slice(0,90)+'…':cyc;
    document.getElementById('hud-main').innerHTML=`
<div class="hpanel">
  <div class="hpanel-title">Estado</div>
  <span class="pbadge ${solved?'psolved':'pg1'}">${solved?'Resolvido':'Embaralhado'}</span>
  <div class="hgrid">
    <div class="hitem"><div class="hl">Fora do lugar</div><div class="hv">${mm}/${c.s.length}</div></div>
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
      if(this.ren.slice)this.ren.updateSlice(ts);
      if(this.ren.tip)this.ren.updateTip(ts);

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
