export const PERFIS_COM_CONFIRMACAO = ['ESTUDANTE', 'EMPRESA'];

export function normalizarEmail(email) {
  return String(email || '')
    .trim()
    .toLowerCase();
}

export function emailConfirmado(usuario) {
  if (!usuario) return false;
  if (usuario.tipo === 'ADMIN') return true;
  return (
    PERFIS_COM_CONFIRMACAO.includes(usuario.tipo) &&
    Boolean(usuario.verificacaoEmail?.confirmadoEm) &&
    Number.isFinite(new Date(usuario.verificacaoEmail?.confirmadoEm).getTime()) &&
    normalizarEmail(usuario.verificacaoEmail.email) === normalizarEmail(usuario.email)
  );
}

export function parametrosConfirmacao() {
  const inteiro = (nome, padrao, minimo, maximo) => {
    const valor = process.env[nome] === undefined ? padrao : Number(process.env[nome]);
    if (!Number.isInteger(valor) || valor < minimo || valor > maximo)
      throw new Error(`Configure ${nome} com um inteiro de ${minimo} a ${maximo}.`);
    return valor;
  };
  return {
    validadeMinutos: inteiro('VERIFICACAO_EMAIL_VALIDADE_MINUTOS', 30, 5, 1440),
    reenvioSegundos: inteiro('VERIFICACAO_EMAIL_REENVIO_SEGUNDOS', 60, 30, 3600)
  };
}

export function urlConta(caminho) {
  let base;
  try {
    base = new URL(process.env.URL_BASE);
  } catch {
    throw new Error('Configure URL_BASE para enviar mensagens de acesso.');
  }
  const local =
    base.protocol === 'http:' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname);
  if (
    (!local && base.protocol !== 'https:') ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw new Error(
      'URL_BASE deve usar HTTPS, ou HTTP em localhost, sem credenciais ou parâmetros.'
    );
  const url = new URL(caminho, base.origin);
  if (url.origin !== base.origin)
    throw new Error('O endereço deve pertencer ao StartIF.');
  return url;
}

export function urlConfirmacao(token) {
  const url = urlConta('/confirmar-email/validar');
  url.hash = `token=${token}`;
  return url.href;
}

export function tokenBemFormado(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token);
}
