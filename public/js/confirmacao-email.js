(() => {
  const formulario = document.querySelector('[data-confirmacao-email]');
  if (!formulario) return;
  function prepararLink() {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token') || '';
    try {
      window.history.replaceState(null, '', window.location.pathname);
    } catch {}
    const valido = /^[a-f0-9]{64}$/.test(token);
    formulario.elements.token.value = valido ? token : '';
    formulario.querySelector('button').disabled = !valido;
    formulario.querySelector('[data-confirmacao-status]').textContent = valido
      ? 'Escolha Confirmar meu e-mail para concluir esta etapa.'
      : 'O link está incompleto. Abra novamente o botão do e-mail mais recente ou solicite outro link.';
  }

  prepararLink();
  window.addEventListener('hashchange', prepararLink);
})();
