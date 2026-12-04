import { regrasPpcConferido } from '../utils/ppcsBage.js';
import mongoose from '../config/conexao.js';
import {
  CAMPUS_BAGE_ID,
  NOME_CAMPUS,
  campusBageId,
  garantirCampusBage
} from '../utils/campus.js';
import Notificacao from '../models/Notificacao.js';

const normalizar = (valor) =>
  String(valor || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
export const identificarCampusBage = (campus) =>
  normalizar(campus.cidade) === 'bage' &&
  /(?:^|\b)bage(?:\b|$)/.test(normalizar(campus.nome));

export async function regularizarVinculosBage({ simular = true } = {}) {
  const db = mongoose.connection;
  const campi = await db.collection('campus').find({}).toArray();
  const conhecidos = new Set(campi.map((campus) => String(campus._id)));
  const idsBage = new Set([
    CAMPUS_BAGE_ID,
    ...campi.filter(identificarCampusBage).map((campus) => String(campus._id))
  ]);
  const cursos = await db.collection('cursos').find({}).toArray();
  const cursosBage = new Set(
    cursos
      .filter((curso) => idsBage.has(String(curso.campus)))
      .map((curso) => String(curso._id))
  );
  const vagas = await db.collection('vagas').find({}).toArray();
  const relatorio = {
    simular,
    somenteVinculos: true,
    campus: NOME_CAMPUS,
    regularizacoes: [],
    pendencias: [],
    bloqueios: [],
    aplicado: false
  };
  const alteracoes = [];
  const nomesCursos = new Map();
  for (const curso of cursos.filter((item) => cursosBage.has(String(item._id)))) {
    const mesmoNome = nomesCursos.get(curso.nome);
    if (mesmoNome)
      relatorio.bloqueios.push({
        motivo: 'Cursos com o mesmo nome precisam de análise antes da consolidação.',
        cursos: [mesmoNome, String(curso._id)]
      });
    nomesCursos.set(curso.nome, String(curso._id));
  }

  function pendente(colecao, registro, motivo) {
    relatorio.pendencias.push({
      colecao,
      id: String(registro._id),
      campus: registro.campus ? String(registro.campus) : null,
      motivo
    });
  }

  function planejar(colecao, registro, evidencia) {
    if (String(registro.campus) === CAMPUS_BAGE_ID) return;
    if (registro.campus && !mongoose.isObjectIdOrHexString(registro.campus)) {
      return pendente(
        colecao,
        registro,
        'Referência de campus com formato inválido; confira a origem.'
      );
    }
    const campos = { campus: campusBageId() };
    if (registro.campus && !registro.campusOrigem) campos.campusOrigem = registro.campus;
    const filtro = { _id: registro._id, campus: registro.campus ?? null };
    if (colecao === 'estudantes') filtro.curso = registro.curso;
    if (colecao === 'vagas') filtro.cursosCompativeis = registro.cursosCompativeis;
    alteracoes.push({ colecao, filtro, update: { $set: campos } });
    relatorio.regularizacoes.push({
      colecao,
      id: String(registro._id),
      campusAnterior: registro.campus ? String(registro.campus) : null,
      evidencia
    });
  }

  function campusReconhecido(registro) {
    return idsBage.has(String(registro.campus));
  }

  function referenciaSemRegistro(registro) {
    return !registro.campus || !conhecidos.has(String(registro.campus));
  }

  for (const curso of cursos) {
    if (campusReconhecido(curso))
      planejar('cursos', curso, 'Registro institucional identificado como Bagé.');
    else
      pendente(
        'cursos',
        curso,
        'Não há comprovação institucional suficiente do campus do curso.'
      );
  }
  for (const estudante of await db.collection('estudantes').find({}).toArray()) {
    const cursoBage = cursosBage.has(String(estudante.curso));
    if (campusReconhecido(estudante) && cursoBage) {
      planejar('estudantes', estudante, 'Campus e curso identificados como Bagé.');
    } else if (referenciaSemRegistro(estudante) && cursoBage) {
      planejar(
        'estudantes',
        estudante,
        'Referência ausente ou órfã com curso confirmado de Bagé.'
      );
    } else
      pendente(
        'estudantes',
        estudante,
        'Campus e curso ausentes, conflitantes ou sem comprovação de Bagé.'
      );
  }
  const vagasBage = new Set();
  for (const vaga of vagas) {
    const cursosDaVaga = vaga.cursosCompativeis || [];
    const todosDeBage =
      cursosDaVaga.length > 0 && cursosDaVaga.every((id) => cursosBage.has(String(id)));
    if (campusReconhecido(vaga) && (todosDeBage || !cursosDaVaga.length)) {
      vagasBage.add(String(vaga._id));
      planejar(
        'vagas',
        vaga,
        'Campus identificado como Bagé e sem conflito com os cursos.'
      );
    } else if (referenciaSemRegistro(vaga) && todosDeBage) {
      vagasBage.add(String(vaga._id));
      planejar('vagas', vaga, 'Todos os cursos compatíveis pertencem a Bagé.');
    } else
      pendente('vagas', vaga, 'Campus ou cursos sem comprovação suficiente de Bagé.');
  }
  for (const empresa of await db.collection('empresas').find({}).toArray()) {
    const vinculadas = vagas.filter(
      (vaga) => String(vaga.empresa) === String(empresa._id)
    );
    if (campusReconhecido(empresa))
      planejar('empresas', empresa, 'Registro institucional identificado como Bagé.');
    else if (
      referenciaSemRegistro(empresa) &&
      vinculadas.length &&
      vinculadas.every((vaga) => vagasBage.has(String(vaga._id)))
    ) {
      planejar(
        'empresas',
        empresa,
        'Vagas vinculadas confirmadas exclusivamente em Bagé.'
      );
    } else
      pendente('empresas', empresa, 'Sem vínculo comprovado exclusivamente com Bagé.');
  }

  const antigos = campi.filter(
    (campus) => String(campus._id) !== CAMPUS_BAGE_ID && idsBage.has(String(campus._id))
  );
  relatorio.campiHistoricos = antigos.map((campus) => String(campus._id));
  relatorio.criaCampus = !campi.some((campus) => String(campus._id) === CAMPUS_BAGE_ID);
  if (simular || relatorio.bloqueios.length) return relatorio;
  await db.transaction(async (session) => {
    for (const campus of antigos) {
      const campos = { ativo: false, historicoPreservado: true };
      if (campus.nome === NOME_CAMPUS && campus.cidade === 'Bagé') {
        campos.nomeOrigem = campus.nomeOrigem || campus.nome;
        campos.nome = `${campus.nome} (histórico: ${campus._id})`;
      }
      await db
        .collection('campus')
        .updateOne({ _id: campus._id }, { $set: campos }, { session });
    }
    await garantirCampusBage({ session });
    for (const { colecao, filtro, update } of alteracoes) {
      const resultado = await db
        .collection(colecao)
        .updateOne(filtro, update, { session });
      if (!resultado.matchedCount)
        throw new Error(
          'Um vínculo mudou durante a regularização. Simule novamente antes de aplicar.'
        );
    }
  });
  relatorio.aplicado = true;
  return relatorio;
}

export async function migrarBage({ simular = true, db = mongoose.connection } = {}) {
  const campi = await db.collection('campus').find({}).toArray();
  const idsBage = campi.filter(identificarCampusBage).map((campus) => campus._id);
  const antigosBage = idsBage.filter((id) => String(id) !== CAMPUS_BAGE_ID);

  const colisoesCampus = campi.filter(
    (campus) =>
      String(campus._id) !== CAMPUS_BAGE_ID &&
      campus.nome === NOME_CAMPUS &&
      campus.cidade === 'Bagé'
  );
  const nomeHistorico = (campus) => `${campus.nome} (histórico: ${campus._id})`;
  const operacoes = [
    ...colisoesCampus.map((campus) => [
      'campus',
      { _id: campus._id },
      {
        $set: {
          nomeOrigem: campus.nome,
          nome: nomeHistorico(campus),
          ativo: false,
          historicoPreservado: true
        }
      }
    ]),
    [
      'campus',
      { _id: campusBageId() },
      { $set: { nome: NOME_CAMPUS, cidade: 'Bagé', ativo: true } },
      true
    ],
    ...['cursos', 'estudantes', 'vagas'].map((colecao) => [
      colecao,
      { campus: { $in: antigosBage } },
      [
        {
          $set: {
            campusOrigem: { $ifNull: ['$campusOrigem', '$campus'] },
            campus: campusBageId()
          }
        }
      ]
    ]),
    ['empresas', { campus: { $exists: false } }, { $set: { campus: campusBageId() } }],
    [
      'campus',
      { _id: { $ne: campusBageId() }, ativo: { $ne: false } },
      { $set: { ativo: false, historicoPreservado: true } }
    ],
    [
      'cursos',
      { campus: { $ne: campusBageId(), $nin: antigosBage }, ativo: { $ne: false } },
      { $set: { ativo: false, foraEscopo: true } }
    ],
    [
      'estudantes',
      {
        campus: { $ne: campusBageId(), $nin: antigosBage },
        matriculaRegular: { $ne: false }
      },
      { $set: { matriculaRegular: false, foraEscopo: true } }
    ],
    [
      'vagas',
      { campus: { $ne: campusBageId(), $nin: antigosBage }, arquivada: { $ne: true } },
      {
        $set: {
          arquivada: true,
          status: 'ARQUIVADA',
          motivoFechamento: 'Fora do escopo Campus Bagé; histórico preservado.'
        }
      }
    ]
  ];
  const relatorio = { simular, campus: NOME_CAMPUS, referencias: {}, alteracoes: [] };
  relatorio.campiHistoricosRenomeados = colisoesCampus.map((campus) => ({
    id: String(campus._id),
    nomeAnterior: campus.nome,
    nomeHistorico: nomeHistorico(campus)
  }));
  for (const colecao of ['cursos', 'estudantes', 'empresas', 'vagas']) {
    relatorio.referencias[colecao] = await db
      .collection(colecao)
      .aggregate([{ $group: { _id: '$campus', quantidade: { $sum: 1 } } }])
      .toArray();
  }

  const cursos = await db
    .collection('cursos')
    .find({ campus: { $in: [...idsBage, campusBageId()] } })
    .toArray();
  const nomes = new Set();
  for (const curso of cursos) {
    if (nomes.has(curso.nome))
      throw new Error(
        `Dois cursos de Bagé têm o mesmo nome (${curso.nome}). Revise os vínculos antes da migração.`
      );
    nomes.add(curso.nome);
  }
  for (const curso of cursos) {
    const regra = regrasPpcConferido(curso.nome);
    if (!regra) {
      (relatorio.ppcsPendentes ||= []).push({ id: String(curso._id), nome: curso.nome });
      continue;
    }
    const campos = Object.fromEntries(
      Object.entries(regra).map(([chave, valor]) => ['regrasEstagio.' + chave, valor])
    );
    const diferente = Object.entries(regra).some(([chave, valor]) =>
      valor instanceof Date
        ? new Date(curso.regrasEstagio?.[chave]).getTime() !== valor.getTime()
        : String(curso.regrasEstagio?.[chave] ?? '') !== String(valor)
    );
    if (diferente) operacoes.push(['cursos', { _id: curso._id }, { $set: campos }]);
  }
  for (const [colecao, filtro, update, upsert] of operacoes) {
    const quantidade = await db.collection(colecao).countDocuments(filtro);
    relatorio.alteracoes.push({
      colecao,
      quantidade,
      criaCampus: Boolean(upsert && !quantidade)
    });
    if (!simular) {
      if (upsert)
        await db.collection(colecao).updateOne(filtro, update, { upsert: true });
      else await db.collection(colecao).updateMany(filtro, update);
    }
  }
  if (!simular) {
    for (const canal of ['email'])
      await db
        .collection('notificacaos')
        .updateMany({ [`${canal}.status`]: { $exists: false } }, [
          {
            $set: {
              [`${canal}.status`]:
                canal === 'email'
                  ? { $cond: [`$${canal}.enviado`, 'ACEITO', 'DESATIVADO'] }
                  : 'DESATIVADO',
              [`${canal}.tentativas`]: 0,
              [`${canal}.solicitado`]: false
            }
          }
        ]);
    const indices = await Notificacao.collection.indexes().catch(() => []);
    if (indices.some((indice) => indice.name === 'chaveUnica_1'))
      await Notificacao.collection.dropIndex('chaveUnica_1');
    await Notificacao.createIndexes();
  }
  return relatorio;
}
