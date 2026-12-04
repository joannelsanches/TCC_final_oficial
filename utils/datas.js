import { modoGravacaoAtivo } from './modoGravacao.js';

const FUSO_INSTITUCIONAL = 'America/Sao_Paulo';

export function dataValida(valor) {
  if (valor instanceof Date) return Number.isFinite(valor.getTime());
  if (typeof valor === 'number') return Number.isFinite(new Date(valor).getTime());
  if (typeof valor !== 'string') return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return dataCivilValida(valor);
  const instante = valor.match(
    /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d):([0-5]\d)(?:\.\d{1,9})?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/
  );
  return Boolean(
    instante &&
    dataCivilValida(instante[1]) &&
    Number.isFinite(new Date(valor).getTime())
  );
}

export function dataCivilValida(valor) {
  return (
    typeof valor === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    Number(valor.slice(0, 4)) >= 1 &&
    Number.isFinite(new Date(valor).getTime()) &&
    new Date(valor).toISOString().slice(0, 10) === valor
  );
}

export function diaCivil(valor) {
  if (typeof valor === 'string') return dataCivilValida(valor) ? valor : null;
  const dia =
    valor instanceof Date && dataValida(valor)
      ? valor.toISOString().slice(0, 10)
      : null;
  return dataCivilValida(dia) ? dia : null;
}

export function erroDataCivil(
  valor,
  { rotulo = 'A data', opcional = false, naoFutura = false, agora = new Date() } = {}
) {
  if (opcional && (valor === undefined || valor === null || valor === '')) return '';
  const dia = diaCivil(valor);
  if (!dia) return `${rotulo} deve ser uma data válida no formato AAAA-MM-DD.`;
  if (naoFutura && dia > inicioDoDiaInstitucional(agora).toISOString().slice(0, 10))
    return `${rotulo} não pode estar no futuro.`;
  return '';
}

export function errosDatasFormulario(body, campos) {
  const erros = {};
  for (const [campo, opcoes] of Object.entries(campos)) {
    const erro = erroDataCivil(body?.[campo], opcoes);
    if (erro) erros[campo] = erro;
  }
  return erros;
}

function partesDaData(referencia, fusoHorario) {
  const formatador = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fusoHorario,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return Object.fromEntries(
    formatador
      .formatToParts(referencia)
      .filter((parte) => ['year', 'month', 'day'].includes(parte.type))
      .map((parte) => [parte.type, Number(parte.value)])
  );
}

export function inicioDoDiaInstitucional(
  referencia = new Date(),
  fusoHorario = process.env.FUSO_HORARIO || FUSO_INSTITUCIONAL
) {
  const data = referencia instanceof Date ? referencia : new Date(referencia);
  if (Number.isNaN(data.valueOf())) throw new TypeError('Data de referência inválida.');

  let partes;
  try {
    partes = partesDaData(data, fusoHorario);
  } catch {
    partes = partesDaData(data, FUSO_INSTITUCIONAL);
  }
  return new Date(Date.UTC(partes.year, partes.month - 1, partes.day));
}

export function prazoAindaValido(prazo, referencia = new Date()) {
  if (!dataValida(prazo)) return false;
  const dataPrazo = new Date(prazo);
  return modoGravacaoAtivo() || dataPrazo >= inicioDoDiaInstitucional(referencia);
}
