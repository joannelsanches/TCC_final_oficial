import { limiteJornada } from './regrasEstagio.js';
import { dataValida, inicioDoDiaInstitucional, erroDataCivil } from './datas.js';
import { erroDatasAssinaturas } from './assinaturas.js';
import { modoGravacaoAtivo } from './modoGravacao.js';
import { validarSeguroTermo } from './seguroTermo.js';

export function idadeNaData(nascimento, data) {
  const n = new Date(nascimento),
    d = new Date(data);
  if (!Number.isFinite(n.getTime()) || !Number.isFinite(d.getTime())) return null;
  return (
    d.getUTCFullYear() -
    n.getUTCFullYear() -
    (d.getUTCMonth() < n.getUTCMonth() ||
    (d.getUTCMonth() === n.getUTCMonth() && d.getUTCDate() < n.getUTCDate())
      ? 1
      : 0)
  );
}
const adicionarMeses = (data, meses) => {
  const d = new Date(data);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d;
};

export function diasUteisEntre(inicio, fim, feriados = []) {
  const data = new Date(new Date(inicio).toISOString().slice(0, 10) + 'T12:00:00Z');
  const final = new Date(new Date(fim).toISOString().slice(0, 10) + 'T12:00:00Z');
  let dias = 0;
  while (data < final) {
    data.setUTCDate(data.getUTCDate() + 1);
    if (
      ![0, 6].includes(data.getUTCDay()) &&
      !feriados.includes(data.toISOString().slice(0, 10))
    )
      dias++;
  }
  return dias;
}

export function validarRegrasTermo(
  termo,
  {
    curso = termo.curso,
    estudante = termo.estudante,
    empresa = termo.empresa,
    agora = new Date(),
    conferirAntecedencia = false,
    conferenciaFinal = false,
    validarDatasAssinaturas = true,
    permitirSeguroPendente = false
  } = {}
) {
  const gravacao = modoGravacaoAtivo();
  const inicio = new Date(termo.periodo?.inicio),
    fim = new Date(termo.periodo?.fim);
  if (
    !dataValida(termo.periodo?.inicio) ||
    !dataValida(termo.periodo?.fim) ||
    fim <= inicio
  )
    return 'Informe uma vigência válida.';
  const nascimento = termo.estudanteDataNascimento || estudante?.dataNascimento;
  const assinatura =
    termo.assinaturas?.find((item) => item.papel === 'ESTUDANTE')?.dataAssinatura ||
    inicioDoDiaInstitucional(agora);
  if (validarDatasAssinaturas) {
    const erroAssinaturas = erroDatasAssinaturas(termo.assinaturas, agora);
    if (erroAssinaturas) return erroAssinaturas;
  }
  if (
    validarDatasAssinaturas &&
    !gravacao &&
    (termo.assinaturas || []).some((item) => new Date(item.dataAssinatura) >= inicio)
  )
    return 'As assinaturas devem ser anteriores ao início do estágio.';
  const erroNascimento = erroDataCivil(nascimento, {
    rotulo: 'A data de nascimento',
    naoFutura: true,
    agora
  });
  if (erroNascimento) return erroNascimento;
  const erroIngresso = erroDataCivil(estudante?.dataInicioCurso, {
    rotulo: 'A data de ingresso no curso',
    opcional: true,
    naoFutura: true,
    agora
  });
  if (erroIngresso) return erroIngresso;
  if (
    idadeNaData(nascimento, assinatura) === null ||
    idadeNaData(nascimento, assinatura) < 16
  )
    return 'O estágio exige idade mínima de 16 anos na assinatura do TCE (art. 10).';
  const { limiteDiario, limiteSemanal } = limiteJornada(curso ? [curso] : []);
  const diaria = Number(termo.jornada?.cargaDiaria),
    semanal = Number(termo.jornada?.cargaSemanal);
  if (
    !Number.isFinite(diaria) ||
    !Number.isFinite(semanal) ||
    diaria <= 0 ||
    semanal <= 0 ||
    diaria > limiteDiario ||
    semanal > limiteSemanal
  )
    return 'A jornada ultrapassa o limite permitido para o curso.';
  if (
    curso?.regrasEstagio?.[
      termo.modalidade === 'OBRIGATORIO'
        ? 'permiteEstagioObrigatorio'
        : 'permiteEstagioNaoObrigatorio'
    ] === false
  )
    return 'Esta modalidade de estágio não está prevista para o curso.';
  if (
    termo.jornada?.diasSemana?.length &&
    semanal > diaria * termo.jornada.diasSemana.length
  )
    return 'A jornada semanal não cabe nos dias de estágio informados.';
  if (termo.jornada?.horarioInicio && termo.jornada?.horarioFim) {
    const minutos = (h) =>
      /^([01]\d|2[0-3]):[0-5]\d$/.test(h)
        ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3))
        : NaN;
    if (
      (minutos(termo.jornada.horarioFim) - minutos(termo.jornada.horarioInicio)) / 60 <
        diaria ||
      !Number.isFinite(minutos(termo.jornada.horarioInicio)) ||
      !Number.isFinite(minutos(termo.jornada.horarioFim))
    )
      return 'Os horários informados não comportam a jornada diária.';
  }
  if (
    (diaria > 6 || semanal > 30) &&
    (!curso?.regrasEstagio?.fontePpc ||
      (conferenciaFinal && !termo.validacoesInstitucionais?.periodoSemAulas))
  )
    return 'A jornada de 40 horas exige previsão no PPC e período sem aulas presenciais (art. 42).';
  if (termo.jornada?.reducaoEmAvaliacoes === false)
    return 'O TCE deve prever redução de jornada pelo menos à metade durante avaliações escolares (Lei 11.788/2008, art. 10, §2º).';
  if (
    (termo.excecaoInstitucional?.necessidadesEspecificas ||
      termo.excecaoInstitucional?.prorrogacaoAutorizada) &&
    (!termo.excecaoInstitucional?.autorizacao?.caminho ||
      !termo.excecaoInstitucional?.autorizadoPor)
  )
    return 'A exceção depende de autorização institucional documentada.';
  if (
    empresa?.tipoConcedente === 'IFSUL' &&
    termo.modalidade === 'NAO_OBRIGATORIO' &&
    (diaria > 4 || semanal > 20)
  )
    return 'Quando o IFSul é concedente de estágio não obrigatório, o limite é 4h/dia e 20h/semana (art. 87).';
  if (termo.modalidade === 'NAO_OBRIGATORIO') {
    if (Number(termo.bolsa) <= 0 || Number(termo.auxilioTransporte) <= 0)
      return 'Estágio não obrigatório exige bolsa e auxílio-transporte.';
    if (!dataValida(estudante?.dataInicioCurso))
      return 'Informe uma data de ingresso válida no perfil do estudante.';
    if (
      !gravacao &&
      new Date(estudante.dataInicioCurso).getTime() + 30 * 86400000 > inicio.getTime()
    )
      return 'O estágio não obrigatório exige ao menos 30 dias de frequência desde o ingresso (art. 20).';
    if (!dataValida(estudante?.previsaoConclusaoCurso))
      return 'Informe uma previsão de conclusão válida no perfil do estudante.';
    if (!gravacao && fim > new Date(estudante.previsaoConclusaoCurso))
      return 'A vigência não pode ultrapassar a previsão de conclusão do curso (art. 17).';
    if (
      !Number.isInteger(estudante?.disciplinasEmCurso) ||
      estudante.disciplinasEmCurso < 1
    )
      return 'O estágio não obrigatório exige matrícula em pelo menos uma disciplina (art. 16).';
    if (
      !gravacao &&
      fim > adicionarMeses(inicio, 24) &&
      !termo.excecaoInstitucional?.necessidadesEspecificas
    )
      return 'A permanência na mesma concedente é limitada a dois anos, salvo exceção institucional (art. 21).';
  } else if (termo.modalidade === 'OBRIGATORIO') {
    const max = termo.excecaoInstitucional?.prorrogacaoAutorizada ? 18 : 12;
    if (
      !gravacao &&
      fim > adicionarMeses(inicio, max) &&
      !termo.excecaoInstitucional?.necessidadesEspecificas
    )
      return `Estágio obrigatório tem limite de ${max} meses; exceções precisam de autorização documentada (art. 28).`;
  }
  const erroSeguro = validarSeguroTermo(termo, {
    permitirPendente: permitirSeguroPendente
  });
  if (erroSeguro) return erroSeguro;
  if (termo.periodicidadeRelatoriosMeses > 6 || termo.periodicidadeRelatoriosMeses < 1)
    return 'Relatórios devem ser previstos em intervalo máximo de seis meses.';
  if (conferirAntecedencia && !gravacao) {
    const feriados = String(process.env.FERIADOS_INSTITUCIONAIS || '')
      .split(',')
      .filter(Boolean);
    if (diasUteisEntre(inicioDoDiaInstitucional(agora), inicio, feriados) < 5)
      return 'Encaminhe o plano e TCE ao menos cinco dias úteis antes do início (art. 6).';
  }
  return '';
}

export function documentosEncerramento(termo, rescisao = false) {
  if (rescisao) return ['TERMO_RESCISAO', 'RELATORIO_ENCERRAMENTO'];
  return termo.modalidade === 'OBRIGATORIO'
    ? ['RELATORIO_FINAL', 'FICHA_AVALIACAO']
    : ['TERMO_REALIZACAO'];
}
