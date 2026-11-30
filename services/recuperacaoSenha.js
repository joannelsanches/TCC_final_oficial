import { createHmac, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

import Usuario from '../models/Usuario.js';
import LimiteRecuperacao from '../models/LimiteRecuperacao.js';
import { emailValido } from '../utils/validacoes.js';
import { normalizarEmail, tokenBemFormado } from '../utils/verificacaoEmail.js';
import {
  errosNovaSenha,
  hashTokenRecuperacao,
  parametrosRecuperacao,
  urlRecuperacao
} from '../utils/recuperacaoSenha.js';
import { enviarEmailRecuperacao, enviarEmailSenhaAlterada } from './emailService.js';
import { invalidarSessoesDoUsuario } from './sessoes.js';

function chaveLimite(valor) {
  return createHmac(
    'sha256',
    process.env.SESSION_SECRET || 'somente-desenvolvimento-troque-no-env'
  )
    .update(valor)
    .digest('hex');
}

async function consumirLimite(tipo, identificador, limite, agora, janelaMinutos) {
  const janelaMs = janelaMinutos * 60000;
  const janela = Math.floor(agora.getTime() / janelaMs);
  const _id = `${tipo}:${chaveLimite(identificador)}:${janela}`;
  const update = {
    $inc: { tentativas: 1 },
    $setOnInsert: { expiraEm: new Date((janela + 1) * janelaMs) }
  };
  let registro;
  try {
    registro = await LimiteRecuperacao.findOneAndUpdate({ _id }, update, {
      upsert: true,
      new: true
    });
  } catch (erro) {
    if (erro.code !== 11000) throw erro;
    registro = await LimiteRecuperacao.findOneAndUpdate(
      { _id },
      { $inc: { tentativas: 1 } },
      { new: true }
    );
  }
  return Boolean(registro && registro.tentativas <= limite);
}

export async function permitirRedefinicao(ip, agora = new Date()) {
  return consumirLimite('redefinir-ip', ip, 20, agora, 60);
}

export async function solicitarRecuperacao(
  emailInformado,
  { ip = '', agora = new Date(), transportador } = {}
) {
  if (!emailValido(emailInformado)) return { estado: 'IGNORADO' };
  const email = normalizarEmail(emailInformado);
  const parametros = parametrosRecuperacao();
  if (
    !(await consumirLimite(
      'solicitar-ip',
      ip,
      parametros.limiteIp,
      agora,
      parametros.janelaMinutos
    ))
  )
    return { estado: 'IGNORADO' };
  if (
    !(await consumirLimite(
      'solicitar-email',
      email,
      parametros.limiteEmail,
      agora,
      parametros.janelaMinutos
    ))
  )
    return { estado: 'IGNORADO' };
  const token = randomBytes(32).toString('hex');
  const tokenHash = hashTokenRecuperacao(token);
  const usuario = await Usuario.findOneAndUpdate(
    {
      email,
      ativo: true,
      senhaHash: { $type: 'string', $ne: '' },
      $or: [
        { 'recuperacaoSenha.solicitadoEm': { $exists: false } },
        {
          'recuperacaoSenha.solicitadoEm': {
            $lte: new Date(agora.getTime() - parametros.reenvioSegundos * 1000)
          }
        }
      ]
    },
    {
      $set: {
        'recuperacaoSenha.email': email,
        'recuperacaoSenha.tokenHash': tokenHash,
        'recuperacaoSenha.expiraEm': new Date(
          agora.getTime() + parametros.validadeMinutos * 60000
        ),
        'recuperacaoSenha.solicitadoEm': agora,
        'recuperacaoSenha.statusEnvio': 'ENVIANDO'
      },
      $unset: { 'recuperacaoSenha.erroEnvio': '' }
    },
    { new: true, runValidators: true }
  ).select('_id nome email');
  if (!usuario) return { estado: 'IGNORADO' };
  let envio;
  try {
    envio = await enviarEmailRecuperacao(
      {
        para: usuario.email,
        nome: usuario.nome,
        url: urlRecuperacao(token),
        validadeMinutos: parametros.validadeMinutos,
        messageId: `<recuperacao-${usuario._id}-${tokenHash.slice(0, 16)}@startif.local>`
      },
      { transportador }
    );
  } catch {
    envio = {
      enviado: false,
      naoConfigurado: true,
      erro: 'Configuração de recuperação indisponível.'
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
    { _id: usuario._id, email, 'recuperacaoSenha.tokenHash': tokenHash },
    {
      $set: {
        'recuperacaoSenha.statusEnvio': estado,
        'recuperacaoSenha.erroEnvio': envio.enviado
          ? ''
          : envio.erro || 'Não foi possível enviar a recuperação.'
      }
    }
  );
  return { estado };
}

export async function consultarRecuperacao(token, agora = new Date()) {
  if (!tokenBemFormado(token)) return { estado: 'INVALIDO' };
  const hash = hashTokenRecuperacao(token);
  const usuario = await Usuario.findOne({
    ativo: true,
    senhaHash: { $type: 'string', $ne: '' },
    'recuperacaoSenha.tokenHash': hash,
    'recuperacaoSenha.expiraEm': { $gt: agora }
  }).select('+senhaHash');
  if (!usuario || usuario.recuperacaoSenha.email !== usuario.email)
    return { estado: 'INVALIDO' };
  return { estado: 'VALIDO', usuario, hash };
}

export async function redefinirSenha(
  token,
  senha,
  confirmarSenha,
  { usuarioDaSessao, agora, transportador } = {}
) {
  const consulta = await consultarRecuperacao(token, agora || new Date());
  if (consulta.estado !== 'VALIDO') return { estado: 'INVALIDO' };
  if (usuarioDaSessao && String(usuarioDaSessao._id) !== String(consulta.usuario._id))
    return { estado: 'OUTRA_CONTA' };
  const erros = errosNovaSenha(senha, confirmarSenha);
  if (Object.keys(erros).length) return { estado: 'FORMULARIO', erros };
  const senhaHash = await bcrypt.hash(senha, 12);
  const dataAlteracao = agora || new Date();
  const usuario = await Usuario.findOneAndUpdate(
    {
      _id: consulta.usuario._id,
      email: consulta.usuario.email,
      ativo: true,
      senhaHash: consulta.usuario.senhaHash,
      'recuperacaoSenha.email': consulta.usuario.email,
      'recuperacaoSenha.tokenHash': consulta.hash,
      'recuperacaoSenha.expiraEm': { $gt: dataAlteracao }
    },
    {
      $set: { senhaHash, senhaAlteradaEm: dataAlteracao },
      $unset: { recuperacaoSenha: '' },
      $inc: { versaoSessao: 1 }
    },
    { new: true, runValidators: true }
  );
  if (!usuario) return { estado: 'INVALIDO' };
  await invalidarSessoesDoUsuario(usuario._id).catch(() => {});
  let envio;
  try {
    envio = await enviarEmailSenhaAlterada(
      { para: usuario.email, nome: usuario.nome },
      { transportador }
    );
  } catch {
    envio = { enviado: false, naoConfigurado: true };
  }
  return { estado: 'REDEFINIDA', avisoEnviado: Boolean(envio.enviado) };
}
