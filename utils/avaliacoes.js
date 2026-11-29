export function notaValida(nota) {
  return Number.isFinite(nota) && nota >= 0.5 && nota <= 5 && Number.isInteger(nota * 2);
}

export function normalizarNota(valor) {
  if (typeof valor === 'number') return valor;
  if (typeof valor !== 'string' || !/^\d+(?:[.,]\d+)?$/.test(valor.trim())) return NaN;
  return Number(valor.trim().replace(',', '.'));
}

export function dadosAvaliacao(body) {
  const nota = normalizarNota(body.nota);
  const comentario = typeof body.comentario === 'string' ? body.comentario.trim() : '';
  const erros = {};
  if (!notaValida(nota))
    erros.nota = 'Selecione uma nota de 0,5 a 5, em intervalos de meia estrela.';
  if (!comentario) erros.comentario = 'Escreva um comentário sobre a experiência.';
  return { nota, comentario, erros };
}
