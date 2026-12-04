import { dataValida } from './datas.js';
import { modoGravacaoAtivo } from './modoGravacao.js';

export function responsaveisSeguroPermitidos(termo) {
  return termo.modalidade === 'OBRIGATORIO' && Number(termo.bolsa || 0) === 0
    ? ['CONCEDENTE', 'INSTITUICAO']
    : ['CONCEDENTE'];
}

export function seguroCompleto(termo) {
  const seguro = termo.seguro || {};
  return Boolean(
    seguro.seguradora &&
    seguro.numeroApolice &&
    Number.isFinite(seguro.coberturaMorteAcidental) &&
    Number.isFinite(seguro.coberturaInvalidez) &&
    seguro.vigenciaInicio &&
    seguro.vigenciaFim
  );
}

export function validarSeguroTermo(termo, { permitirPendente = false } = {}) {
  const seguro = termo.seguro || {};
  if (!responsaveisSeguroPermitidos(termo).includes(seguro.responsavel))
    return 'O seguro deve ser da concedente. A instituição pode assumir somente o estágio obrigatório sem remuneração.';
  if (permitirPendente && !seguroCompleto(termo)) return '';
  if (
    !String(seguro.seguradora || '').trim() ||
    !String(seguro.numeroApolice || '').trim()
  )
    return 'O responsável precisa informar a seguradora e o número da apólice.';
  if (
    ![seguro.coberturaMorteAcidental, seguro.coberturaInvalidez].every(
      (v) => Number.isFinite(v) && v >= 15000
    )
  )
    return 'O seguro exige coberturas MAC e IPA de pelo menos R$ 15.000,00 cada (Portaria IFSul 19/2021).';
  if (
    !dataValida(seguro.vigenciaInicio) ||
    !dataValida(seguro.vigenciaFim) ||
    new Date(seguro.vigenciaFim) < new Date(seguro.vigenciaInicio)
  )
    return 'Informe datas válidas para o seguro, com término igual ou posterior ao início.';
  if (
    !modoGravacaoAtivo() &&
    (new Date(seguro.vigenciaInicio) > new Date(termo.periodo.inicio) ||
      new Date(seguro.vigenciaFim) < new Date(termo.periodo.fim))
  )
    return 'O seguro deve cobrir toda a vigência do estágio.';
  return '';
}

export function pendenciaSeguro(termo) {
  if (validarSeguroTermo(termo))
    return termo.seguro?.responsavel === 'INSTITUICAO'
      ? 'Aguardando seguro da instituição'
      : 'Aguardando seguro da empresa';
  const apolice = [...(termo.documentos || [])]
    .reverse()
    .find((d) => d.tipo === 'APOLICE_SEGURO');
  if (!apolice?.caminho || apolice.status === 'REJEITADO')
    return termo.seguro?.responsavel === 'INSTITUICAO'
      ? 'Aguardando apólice da instituição'
      : 'Aguardando apólice da empresa';
  return '';
}

export function formularioAlteraSeguro(body = {}) {
  return [
    'seguro',
    'seguradora',
    'numeroApolice',
    'coberturaMorteAcidental',
    'coberturaInvalidez',
    'seguroVigenciaInicio',
    'seguroVigenciaFim'
  ].some((c) => Object.hasOwn(body, c));
}
