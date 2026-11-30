(() => {
  const pedido = document.querySelector('[data-solicitar-recuperacao]');
  if (pedido) {
    pedido.addEventListener('submit', () => {
      const botao = pedido.querySelector('button');
      botao.disabled = true;
      botao.textContent = 'Enviando solicitação…';
      pedido.setAttribute('aria-busy', 'true');
    });
  }
  const formulario = document.querySelector('[data-redefinir-senha]');
  if (!formulario) return;
  function prepararLink() {
    const recebido = new URLSearchParams(window.location.hash.slice(1)).get('token');
    const token = recebido || formulario.elements.token.value || '';
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    const valido = /^[a-f0-9]{64}$/.test(token);
    formulario.elements.token.value = valido ? token : '';
    formulario.querySelector('button').disabled = !valido;
    formulario.querySelector('[data-recuperacao-status]').textContent = valido
      ? 'Ao salvar, suas sessões anteriores serão encerradas. Depois, entre com a nova senha.'
      : 'O link está incompleto. Abra o e-mail mais recente ou solicite outro link.';
  }
  prepararLink();
  window.addEventListener('hashchange', prepararLink);
  formulario.addEventListener('submit', () => {
    const botao = formulario.querySelector('button');
    botao.disabled = true;
    botao.textContent = 'Salvando nova senha…';
    formulario.setAttribute('aria-busy', 'true');
  });
})();
