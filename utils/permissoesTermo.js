const id = (valor) => String(valor?._id || valor || '');

export function perfilNoTermo(termo, usuario) {
  if (!termo || !usuario) return null;
  if (usuario.tipo === 'ADMIN') return 'ADMIN';
  const pessoa = usuario.tipo === 'EMPRESA' ? termo.empresa : termo.estudante;
  return ['EMPRESA', 'ESTUDANTE'].includes(usuario.tipo) &&
    id(pessoa?.usuario) === id(usuario.id || usuario._id)
    ? usuario.tipo
    : null;
}

export function podePreencherSeguro(termo, usuario) {
  if (!['NAO_INICIADO', 'EM_ANDAMENTO'].includes(termo.situacaoEstagio)) return false;
  const perfil = perfilNoTermo(termo, usuario);
  return (
    (perfil === 'ADMIN' && termo.seguro?.responsavel === 'INSTITUICAO') ||
    (perfil === 'EMPRESA' && termo.seguro?.responsavel === 'CONCEDENTE')
  );
}
