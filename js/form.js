/* ============================================================ */
/* TÍTULO PRINCIPAL DO ARQUIVO JAVASCRIPT                        */
/* form.js — Formulário de contato do Modo 1 (LinkTree)          */
/* Validação, envio e feedback visual                            */
/* ============================================================ */


/* ============================================================ */
/* CAPÍTULO 01: REFERÊNCIA AO FORMULÁRIO                         */
/* ============================================================ */

const ltForm = document.getElementById('lt-contactForm');

/* Destinatário das mensagens (o mesmo e-mail do ícone de contato) */
const CONTACT_EMAIL = 'manuela.y.machado@gmail.com';


/* ============================================================ */
/* CAPÍTULO 02: HANDLER DE ENVIO DO FORMULÁRIO                   */
/* ============================================================ */

if (ltForm) {

  ltForm.addEventListener('submit', (e) => {
    e.preventDefault();

    /* ============================================= */
    /* SESSÃO 02.1: COLETA DOS DADOS DO FORMULÁRIO     */
    /* ============================================= */
    const formData = new FormData(ltForm);
    const name     = formData.get('name')    || '';
    const email    = formData.get('email')   || '';
    const message  = formData.get('message') || '';

    /* ============================================= */
    /* SESSÃO 02.2: VALIDAÇÃO BÁSICA DOS CAMPOS        */
    /* ============================================= */
    if (!name.trim() || !email.trim() || !message.trim()) {
      showFormFeedback('Please fill all fields.', 'error');
      return;
    }

    /* ============================================= */
    /* SESSÃO 02.3: ENVIO PELO APLICATIVO DE E-MAIL    */
    /* ============================================= */
    /* O site é estático (GitHub Pages), sem servidor: a mensagem é montada
       e aberta no aplicativo de e-mail de quem escreve, já endereçada. */
    const subject = `Contact from portfolio: ${name.trim()}`;
    const body    = `${message.trim()}\n\n— ${name.trim()} <${email.trim()}>`;
    window.location.href =
      `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    showFormFeedback('Opening your e-mail app…', 'success');
    ltForm.reset();
  });
}


/* ============================================================ */
/* CAPÍTULO 03: FEEDBACK VISUAL DO FORMULÁRIO                    */
/* ============================================================ */

/**
 * Tópico: Exibe mensagem de feedback (sucesso ou erro)
 * 
 * @param {string} msg   - Mensagem que será exibida
 * @param {string} type  - Tipo da mensagem: 'success' ou 'error'
 */
function showFormFeedback(msg, type) {

  /* Subseção: Remover feedback anterior se existir */
  const existing = document.getElementById('lt-form-feedback');
  if (existing) existing.remove();

  /* ============================================= */
  /* ITEM: CRIAÇÃO DO ELEMENTO DE FEEDBACK           */
  /* ============================================= */
  const fb = document.createElement('p');
  fb.id = 'lt-form-feedback';
  fb.textContent = msg;

  /* Item: Estilização inline do feedback */
  fb.style.cssText = `
    margin-top: 12px;
    font-size: 13px;
    letter-spacing: 1px;
    opacity: 0;
    transition: opacity 0.4s ease;
    color: ${type === 'success' ? 'rgba(131, 210, 186, 0.9)' : 'rgba(255, 130, 130, 0.9)'};
  `;

  /* Tópico: Inserção do feedback após o formulário */
  ltForm.insertAdjacentElement('afterend', fb);

  /* Subseção: Animação de entrada */
  requestAnimationFrame(() => {
    fb.style.opacity = '1';
  });

  /* Subseção: Remoção automática após 3,5 segundos */
  setTimeout(() => {
    fb.style.opacity = '0';
    setTimeout(() => fb.remove(), 400);
  }, 3500);
}