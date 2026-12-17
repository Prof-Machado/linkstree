/* Capítulo 13: Acabamento — Luz seguindo o ponteiro para reflexo
 * Variáveis --mx/--my (inherits:false) movem-se só no elemento sob o mouse.
 * Sem JS, --mx/--my ficam em 18% / -12%. */

let lastTarget = null;

function updateLight(x, y, target) {
  if (lastTarget && lastTarget !== target) {
    lastTarget.style.setProperty('--mx', 'unset');
    lastTarget.style.setProperty('--my', 'unset');
  }
  
  const rect = target.getBoundingClientRect();
  const mx = ((x - rect.left) / rect.width) * 100;
  const my = ((y - rect.top) / rect.height) * 100;
  
  target.style.setProperty('--mx', mx + '%');
  target.style.setProperty('--my', my + '%');
  lastTarget = target;
}

function onPointerMove(e) {
  if (matchMedia('(hover:none)').matches || matchMedia('(prefers-reduced-motion)').matches) {
    return;
  }
  
  const target = e.target.closest('.fx-reflexo, .fx-peca, .fx-cena');
  if (target) {
    updateLight(e.clientX, e.clientY, target);
  } else if (lastTarget) {
    lastTarget.style.setProperty('--mx', 'unset');
    lastTarget.style.setProperty('--my', 'unset');
    lastTarget = null;
  }
}

document.addEventListener('pointermove', onPointerMove, { passive: true });
