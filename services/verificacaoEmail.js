import { createHash, randomBytes } from 'node:crypto';

import Usuario from '../models/Usuario.js';
import { emailValido } from '../utils/validacoes.js';
import { enviarEmailConfirmacao } from './emailService.js';
import {
  emailConfirmado,
  parametrosConfirmacao,
  PERFIS_COM_CONFIRMACAO,
  tokenBemFormado,
  urlConfirmacao
} from '../utils/verificacaoEmail.js';

const hashDoToken = (token) => createHash('sha256').update(token).digest('hex');

export async function solicitarConfirmacao(
  usuario,
  { apenasInicial = false, agora = new Date(), transportador } = {}
) {
  if (emailConfirmado(usuario)) return { estado: 'CONFIRMADO' };
  const parametros = parametrosConfirmacao();
  const limite = new Date(agora.getTime() - parametros.reenvioSegundos * 1000);
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashDoToken(token);
  const destinatario = await Usuario.findOneAndUpdate(
    {
      _id: usuario._id,
      email: usuario.email,
      ativo: true,
      tipo: { $in: PERFIS_COM_CONFIRMACAO },
      $and: [
        {
          $or: [
            { 'verificacaoEmail.confirmadoEm': null },
            { 'verificacaoEmail.email': { $ne: usuario.email } }
          ]
        },
        apenasInicial
          ? { 'verificacaoEmail.ultimoEnvioEm': { $exists: false } }
          : {
              $or: [
                { 'verificacaoEmail.ultimoEnvioEm': { $exists: false } },
                { 'verificacaoEmail.ultimoEnvioEm': { $lte: limite } }
              ]
            }
      ]
    },
    {
      $set: {
        'verificacaoEmail.email': usuario.email,
        'verificacaoEmail.tokenHash': tokenHash,
        'verificacaoEmail.expiraEm': new Date(
          agora.getTime() + parametros.validadeMinutos * 60000
        ),
        'verificacaoEmail.ultimoEnvioEm': agora,
        'verificacaoEmail.statusEnvio': 'ENVIANDO'
      },
      $unset: {
        'verificacaoEmail.confirmadoEm': '',
        'verificacaoEmail.tokenUsadoHash': '',
        'verificacaoEmail.erroEnvio': ''
      },
      $inc: { 'verificacaoEmail.tentativas': 1 }
    },
    { new: true, runValidators: true }
  ).select('_id nome email');
  if (!destinatario) {
    const atual = await Usuario.findById(usuario._id);
    return { estado: emailConfirmado(atual) ? 'CONFIRMADO' : 'AGUARDE' };
  }
  let envio;
  try {
    if (!emailValido(destinatario.email)) throw new Error('Endereço inválido.');
    const url = urlConfirmacao(token);
    envio = await enviarEmailConfirmacao(
      {
        para: destinatario.email,
        nome: destinatario.nome,
        url,
        validadeMinutos: parametros.validadeMinutos,
        messageId: `<confirmacao-${destinatario._id}-${tokenHash.slice(0, 16)}@startif.local>`
      },
      { transportador }
    );
  } catch {
    envio = {
      enviado: false,
      naoConfigurado: true,
      erro: 'Configuração de confirmação indisponível.'
    };
  }
  const estado = envio.enviado
    ? 'ENVIADO'
    : envio.naoConfigurado
      ? 'NAO_CONFIGURADO'
      : envio.incerto
        ? 'INCERTO'
        : 'FALHA';
  await Usuario.updateOne(
    {
      _id: destinatario._id,
      email: destinatario.email,
      'verificacaoEmail.tokenHash': tokenHash
    },
    {
      $set: {
        'verificacaoEmail.statusEnvio': estado,
        'verificacaoEmail.erroEnvio': envio.enviado
          ? ''
          : envio.erro || 'Não foi possível enviar a confirmação.'
      }
    }
  );
  return { estado };
}

export async function consultarConfirmacao(token, agora = new Date()) {
  if (!tokenBemFormado(token)) return { estado: 'INVALIDO' };
  const hash = hashDoToken(token);
  const usuario = await Usuario.findOne({
    ativo: true,
    tipo: { $in: PERFIS_COM_CONFIRMACAO },
    $or: [
      { 'verificacaoEmail.tokenHash': hash },
      { 'verificacaoEmail.tokenUsadoHash': hash }
    ]
  }).select('+verificacaoEmail.tokenHash +verificacaoEmail.tokenUsadoHash');
  if (!usuario || usuario.email !== usuario.verificacaoEmail.email)
    return { estado: 'INVALIDO' };
  if (usuario.verificacaoEmail.tokenUsadoHash === hash) return { estado: 'UTILIZADO' };
  if (!usuario.verificacaoEmail.expiraEm || usuario.verificacaoEmail.expiraEm <= agora)
    return { estado: 'EXPIRADO' };
  return { estado: 'VALIDO', usuario, hash };
}

export async function confirmarEmail(
  token,
  { usuarioDaSessao, agora = new Date() } = {}
) {
  const consulta = await consultarConfirmacao(token, agora);
  if (consulta.estado !== 'VALIDO') return { estado: consulta.estado };
  if (usuarioDaSessao && String(usuarioDaSessao._id) !== String(consulta.usuario._id))
    return { estado: 'OUTRA_CONTA' };
  const usuario = await Usuario.findOneAndUpdate(
    {
      _id: consulta.usuario._id,
      email: consulta.usuario.email,
      ativo: true,
      'verificacaoEmail.email': consulta.usuario.email,
      'verificacaoEmail.tokenHash': consulta.hash,
      'verificacaoEmail.expiraEm': { $gt: agora }
    },
    {
      $set: {
        'verificacaoEmail.confirmadoEm': agora,
        'verificacaoEmail.tokenUsadoHash': consulta.hash
      },
      $unset: { 'verificacaoEmail.tokenHash': '', 'verificacaoEmail.expiraEm': '' }
    },
    { new: true, runValidators: true }
  );
  if (!usuario) return { estado: (await consultarConfirmacao(token, agora)).estado };
  return { estado: 'CONFIRMADO', usuario };
}

export function segundosParaReenvio(usuario, agora = new Date()) {
  const { reenvioSegundos } = parametrosConfirmacao();
  const ultimo = usuario.verificacaoEmail?.ultimoEnvioEm;
  return ultimo
    ? Math.max(
        0,
        Math.ceil(
          (new Date(ultimo).getTime() + reenvioSegundos * 1000 - agora.getTime()) / 1000
        )
      )
    : 0;
}
