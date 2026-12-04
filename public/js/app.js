const botaoMenu = document.querySelector('[data-menu]');
const menu = document.querySelector('.nav-links');

if (document.querySelector('[data-login-form]')) {
  window.addEventListener('pageshow', (evento) => {
    if (evento.persisted) window.location.reload();
  });
}

if (botaoMenu && menu) {
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && menu.classList.contains('open')) {
      menu.classList.remove('open');
      botaoMenu.setAttribute('aria-expanded', 'false');
      botaoMenu.focus();
    }
  });
  botaoMenu.addEventListener('click', () => {
    const aberto = menu.classList.toggle('open');
    botaoMenu.setAttribute('aria-expanded', String(aberto));
  });
}

document.querySelectorAll('[data-confirmar]').forEach((formulario) => {
  formulario.addEventListener('submit', (evento) => {
    if (!window.confirm(formulario.dataset.confirmar || 'Confirma esta ação?'))
      evento.preventDefault();
  });
});

document.querySelectorAll('[data-image-input]').forEach((entrada) => {
  entrada.addEventListener('change', () => {
    const arquivo = entrada.files?.[0];
    const formulario = entrada.closest('form');
    const imagem = formulario?.querySelector(entrada.dataset.previewTarget);
    const caixa = imagem?.closest('[data-preview-box]');
    if (!arquivo || !imagem || !caixa) return;
    const permitidos = ['image/jpeg', 'image/png', 'image/webp'];
    if (!permitidos.includes(arquivo.type)) {
      entrada.value = '';
      window.alert('Selecione uma imagem JPG, PNG ou WebP.');
      return;
    }
    imagem.src = URL.createObjectURL(arquivo);
    caixa.hidden = false;
  });
});

document.querySelectorAll('[data-rating]').forEach((componente) => {
  const radios = [...componente.querySelectorAll('input[type="radio"]')];
  const rotulos = [...componente.querySelectorAll('[data-value]')];
  const estrelas = [...componente.querySelectorAll('[data-star]')];
  const texto = componente.querySelector('.rating-text');
  const selecionada = () => Number(radios.find((radio) => radio.checked)?.value || 0);
  const mostrar = (valor) => {
    estrelas.forEach((estrela) => {
      const fracao = Math.max(0, Math.min(1, valor - Number(estrela.dataset.star) + 1));
      estrela.querySelector('.star-fill').style.width = fracao * 100 + '%';
    });
  };
  const confirmar = () => {
    const valor = selecionada();
    mostrar(valor);
    texto.textContent = valor
      ? valor.toLocaleString('pt-BR') + ' de 5 estrelas'
      : 'Nenhuma nota selecionada';
  };
  rotulos.forEach((rotulo) =>
    rotulo.addEventListener('pointerenter', (evento) => {
      if (evento.pointerType !== 'touch') mostrar(Number(rotulo.dataset.value));
    })
  );
  componente.addEventListener('pointerleave', () => mostrar(selecionada()));
  radios.forEach((radio) => radio.addEventListener('change', confirmar));
  confirmar();
});

const erroDoTermo = document.querySelector('[data-term-error]');
if (erroDoTermo) {
  erroDoTermo.focus({ preventScroll: true });
  erroDoTermo.scrollIntoView({ block: 'center' });
}

const consultasCep = new WeakMap();

function preencherCampoSeDisponivel(formulario, nome, valor, somenteSeVazio = false) {
  const campo = formulario?.elements?.namedItem(nome);
  if (!campo || !valor || (somenteSeVazio && campo.value.trim())) return;
  campo.value = valor;
  campo.dispatchEvent(new Event('change', { bubbles: true }));
}

async function consultarCep(entrada) {
  const cep = entrada.value.replace(/\D/g, '');
  const grupo = entrada.closest('[data-cep-group]');
  const status = grupo?.querySelector('[data-cep-status]');
  const prefixo = grupo?.dataset.prefixoEndereco || entrada.name.replace(/Cep$/, '');
  const formulario = entrada.form;

  if (cep.length !== 8) {
    entrada.removeAttribute('aria-busy');
    if (status) {
      status.textContent = cep.length ? 'Digite os 8 números do CEP.' : '';
      status.classList.remove('erro', 'sucesso');
    }
    return;
  }

  const consultaAnterior = consultasCep.get(entrada);
  if (consultaAnterior?.cep === cep) return;
  consultaAnterior?.controlador?.abort();
  const controlador = new AbortController();
  consultasCep.set(entrada, { cep, controlador });
  let consultaFalhou = false;
  entrada.setAttribute('aria-busy', 'true');
  if (status) {
    status.textContent = 'Consultando CEP...';
    status.classList.remove('erro', 'sucesso');
  }

  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: controlador.signal,
      headers: { Accept: 'application/json' }
    });
    if (!resposta.ok) throw new Error('Falha ao consultar o CEP.');
    const endereco = await resposta.json();
    if (entrada.value.replace(/\D/g, '') !== cep) return;
    if (endereco.erro === true) {
      if (status) {
        status.textContent =
          'CEP não encontrado. Você pode preencher o endereço manualmente.';
        status.classList.add('erro');
      }
      return;
    }

    preencherCampoSeDisponivel(formulario, `${prefixo}Logradouro`, endereco.logradouro);
    preencherCampoSeDisponivel(formulario, `${prefixo}Bairro`, endereco.bairro);
    preencherCampoSeDisponivel(formulario, `${prefixo}Cidade`, endereco.localidade);
    preencherCampoSeDisponivel(
      formulario,
      `${prefixo}Estado`,
      endereco.uf?.toUpperCase()
    );
    preencherCampoSeDisponivel(
      formulario,
      `${prefixo}Complemento`,
      endereco.complemento,
      true
    );
    if (status) {
      status.textContent = 'Endereço encontrado. Confira os dados e informe o número.';
      status.classList.add('sucesso');
    }
  } catch (erro) {
    if (erro.name !== 'AbortError' && status) {
      consultaFalhou = true;
      status.textContent =
        'Não foi possível consultar agora. Preencha o endereço manualmente.';
      status.classList.add('erro');
    }
  } finally {
    if (consultasCep.get(entrada)?.controlador === controlador) {
      entrada.removeAttribute('aria-busy');
      if (consultaFalhou) consultasCep.delete(entrada);
    }
  }
}

document.querySelectorAll('[data-cep]').forEach((entrada) => {
  let temporizador;
  entrada.addEventListener('input', () => {
    const numeros = entrada.value.replace(/\D/g, '').slice(0, 8);
    entrada.value =
      numeros.length > 5 ? `${numeros.slice(0, 5)}-${numeros.slice(5)}` : numeros;
    clearTimeout(temporizador);
    if (numeros.length !== 8) {
      consultasCep.get(entrada)?.controlador?.abort();
      consultasCep.delete(entrada);
      entrada.removeAttribute('aria-busy');
    }
    if (numeros.length === 8) temporizador = setTimeout(() => consultarCep(entrada), 350);
  });
  entrada.addEventListener('blur', () => consultarCep(entrada));
});

document.querySelectorAll('[data-uf]').forEach((entrada) => {
  entrada.addEventListener('input', () => {
    entrada.value = entrada.value
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 2)
      .toUpperCase();
  });
});

document.querySelectorAll('[data-group-required]').forEach((entrada) => {
  const grupo = entrada.dataset.groupRequired;
  const campos = [...document.querySelectorAll(`[data-group-required="${grupo}"]`)];
  const validar = () => {
    const marcado = campos.some((campo) => campo.checked);
    campos[0].setCustomValidity(marcado ? '' : 'Selecione pelo menos uma opção.');
  };
  campos.forEach((campo) => campo.addEventListener('change', validar));
  validar();
});

document.querySelectorAll('[data-checkbox-search]').forEach((entrada) => {
  const identificador = entrada.dataset.checkboxSearch;
  const lista = document.querySelector(`[data-checkbox-list="${identificador}"]`);
  if (!lista) return;
  const itens = [...lista.querySelectorAll('[data-checkbox-item]')];
  entrada.addEventListener('input', () => {
    const busca = entrada.value.trim().toLocaleLowerCase('pt-BR');
    itens.forEach((item) => {
      item.hidden = busca && !item.dataset.checkboxItem.includes(busca);
    });
  });
});

const modalidade = document.querySelector('[data-modalidade]');
const blocoEndereco = document.querySelector('[data-address-fields]');
if (modalidade && blocoEndereco) {
  const atualizarEndereco = () => {
    const remoto = modalidade.value === 'REMOTO';
    blocoEndereco.classList.toggle('address-optional', remoto);
    blocoEndereco.querySelectorAll('[data-endereco-campo]').forEach((campo) => {
      if (!campo.name.endsWith('Complemento')) campo.required = !remoto;
    });
  };
  modalidade.addEventListener('change', atualizarEndereco);
  atualizarEndereco();
}

for (const imagem of document.querySelectorAll('[data-avatar]')) {
  const exibirIniciais = () => {
    imagem.hidden = true;
    const iniciais = imagem.closest('.avatar-imagem')?.querySelector('.avatar-iniciais');
    if (iniciais) iniciais.hidden = false;
  };
  imagem.addEventListener('error', exibirIniciais);
  if (imagem.complete && imagem.naturalWidth === 0) exibirIniciais();
}

document.querySelectorAll('[data-reenvio-espera]').forEach((botao) => {
  let segundos = Math.max(0, Number(botao.dataset.reenvioEspera) || 0);
  const texto = botao.form.querySelector('[data-reenvio-texto]');
  const atualizar = () => {
    botao.disabled = segundos > 0;
    if (texto)
      texto.textContent =
        segundos > 0
          ? `Um novo link poderá ser solicitado em ${segundos} segundos.`
          : 'Você já pode solicitar outro link. O anterior será substituído.';
  };
  atualizar();
  if (segundos) {
    const intervalo = window.setInterval(() => {
      segundos = Math.max(0, segundos - 1);
      atualizar();
      if (!segundos) window.clearInterval(intervalo);
    }, 1000);
  }
});
