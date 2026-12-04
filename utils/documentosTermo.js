import { perfilNoTermo, podePreencherSeguro } from './permissoesTermo.js';
import { documentosEncerramento } from './regrasTermo.js';

export const TIPOS_DOCUMENTO_TERMO = [
  'PLANO_ATIVIDADES',
  'APOLICE_SEGURO',
  'COMPROVANTE_MATRICULA',
  'AVALIACAO_INSTALACOES',
  'RELATORIO',
  'RELATORIO_FINAL',
  'RELATORIO_ENCERRAMENTO',
  'FICHA_AVALIACAO',
  'TERMO_ADITIVO',
  'TERMO_REALIZACAO',
  'TERMO_RESCISAO',
  'OUTRO'
];

export const DOCUMENTOS_OBRIGATORIOS_INICIAIS = [
  'PLANO_ATIVIDADES',
  'APOLICE_SEGURO',
  'COMPROVANTE_MATRICULA',
  'AVALIACAO_INSTALACOES'
];

export const DOCUMENTOS_ACOMPANHAMENTO = [
  'RELATORIO_FINAL',
  'RELATORIO_ENCERRAMENTO',
  'FICHA_AVALIACAO',
  'RELATORIO',
  'TERMO_ADITIVO',
  'TERMO_REALIZACAO',
  'TERMO_RESCISAO',
  'OUTRO'
];

export function tiposDocumentoParaEnvio(termo, usuario, { incluirApolice = true } = {}) {
  if (!['NAO_INICIADO', 'EM_ANDAMENTO'].includes(termo.situacaoEstagio)) return [];
  const perfil = perfilNoTermo(termo, usuario);
  if (!perfil) return [];
  let tipos = [];
  if (termo.status === 'APROVADO') tipos = DOCUMENTOS_ACOMPANHAMENTO;
  else if (
    perfil === 'ESTUDANTE' &&
    ['RASCUNHO', 'AGUARDANDO_ASSINATURAS', 'REPROVADO'].includes(termo.status)
  )
    tipos = [
      ...DOCUMENTOS_OBRIGATORIOS_INICIAIS.filter((tipo) => tipo !== 'APOLICE_SEGURO'),
      'OUTRO'
    ];
  else if (perfil === 'ADMIN')
    tipos = ['PLANO_ATIVIDADES', 'AVALIACAO_INSTALACOES', 'OUTRO'];
  if (
    incluirApolice &&
    termo.status !== 'APROVADO' &&
    podePreencherSeguro(termo, usuario)
  )
    tipos = [...tipos, 'APOLICE_SEGURO'];
  return [...new Set(tipos)];
}

export function documentoAtual(termo, tipo) {
  return [...(termo.documentos || [])].reverse().find((d) => d.tipo === tipo);
}

export function registrarDocumento(termo, dados, usuario) {
  const anterior = documentoAtual(termo, dados.tipo);
  termo.documentos.push({
    ...dados,
    substitui: anterior?._id,
    enviadoPor: usuario.id || usuario._id,
    perfilEnvio: usuario.tipo,
    dataEnvio: new Date(),
    status: 'ENVIADO',
    validado: false
  });
  return termo.documentos.at(-1);
}

export const ROTULOS_DOCUMENTOS = {
  TCE_ASSINADO: 'TCE assinado',
  PLANO_ATIVIDADES: 'Plano de atividades',
  APOLICE_SEGURO: 'Apólice de seguro',
  COMPROVANTE_MATRICULA: 'Comprovante de matrícula',
  AVALIACAO_INSTALACOES: 'Avaliação das instalações',
  RELATORIO: 'Relatório periódico',
  RELATORIO_FINAL: 'Relatório final de estágio obrigatório',
  RELATORIO_ENCERRAMENTO: 'Relatório de encerramento',
  FICHA_AVALIACAO: 'Ficha de avaliação do estágio obrigatório',
  TERMO_ADITIVO: 'Termo aditivo',
  TERMO_REALIZACAO: 'Termo de realização',
  TERMO_RESCISAO: 'Termo de rescisão',
  OUTRO: 'Outro documento'
};

export function statusDocumento(documento) {
  if (!documento?.caminho) return 'FALTANDO';
  if (documento?.status) return documento.status;
  if (documento?.validado === true) return 'APROVADO';
  if (documento?.caminho) return 'ENVIADO';
  return 'FALTANDO';
}

export function montarChecklistDocumentos(termo) {
  const documentos = termo?.documentos || [];
  const tipos = [...DOCUMENTOS_OBRIGATORIOS_INICIAIS];
  const finais = termo.status === 'APROVADO' ? documentosEncerramento(termo) : [];
  for (const tipo of finais) if (!tipos.includes(tipo)) tipos.push(tipo);
  for (const documento of documentos) {
    if (!tipos.includes(documento.tipo)) tipos.push(documento.tipo);
  }
  const checklist = [
    {
      tipo: 'TCE_ASSINADO',
      nome: ROTULOS_DOCUMENTOS.TCE_ASSINADO,
      obrigatorio: true,
      status: termo?.tceAssinado?.caminho
        ? termo.status === 'APROVADO'
          ? 'APROVADO'
          : 'ENVIADO'
        : 'FALTANDO',
      arquivo: termo?.tceAssinado || null,
      especial: true
    }
  ];
  for (const tipo of tipos) {
    const documento = [...documentos].reverse().find((item) => item.tipo === tipo);
    checklist.push({
      tipo,
      nome: documento?.nome || ROTULOS_DOCUMENTOS[tipo] || tipo.replaceAll('_', ' '),
      obrigatorio:
        DOCUMENTOS_OBRIGATORIOS_INICIAIS.includes(tipo) || finais.includes(tipo),
      status: statusDocumento(documento),
      documento: documento || null
    });
  }
  return checklist;
}

export function documentosObrigatoriosAprovados(termo) {
  if (!termo?.tceAssinado?.caminho) return false;
  return documentosAprovados(termo, DOCUMENTOS_OBRIGATORIOS_INICIAIS);
}

export function documentosAprovados(termo, tipos) {
  return tipos.every((tipo) => {
    const documento = [...(termo.documentos || [])]
      .reverse()
      .find((item) => item.tipo === tipo);
    return Boolean(documento?.caminho) && statusDocumento(documento) === 'APROVADO';
  });
}
