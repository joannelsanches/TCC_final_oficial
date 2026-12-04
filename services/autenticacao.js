import Usuario from '../models/Usuario.js';
import { emailConfirmado } from '../utils/verificacaoEmail.js';
import { solicitarConfirmacao } from './verificacaoEmail.js';

export function dadosDaSessao(usuario) {
  return {
    id: String(usuario._id),
    nome: usuario.nome,
    tipo: usuario.tipo,
    funcaoAdministrativa: usuario.funcaoAdministrativa,
    versaoSessao: usuario.versaoSessao || 0,
    emailPendente: !emailConfirmado(usuario)
  };
}

export function destinoDoUsuario(usuario) {
  if (!emailConfirmado(usuario)) return '/confirmar-email';
  return (
    { ESTUDANTE: '/estudante', EMPRESA: '/empresa', ADMIN: '/admin' }[usuario.tipo] || '/'
  );
}

export async function iniciarSessao(req, usuario) {
  await new Promise((resolve, reject) =>
    req.session.regenerate((erro) => (erro ? reject(erro) : resolve()))
  );
  req.session.usuario = dadosDaSessao(usuario);
  await new Promise((resolve, reject) =>
    req.session.save((erro) => (erro ? reject(erro) : resolve()))
  );
  if (!emailConfirmado(usuario)) {
    try {
      await solicitarConfirmacao(usuario);
    } catch {
      req.session.mensagem = {
        tipo: 'aviso',
        texto:
          'Não foi possível enviar a confirmação. Sua conta continua pendente; tente reenviar.'
      };
      await new Promise((resolve, reject) =>
        req.session.save((erro) => (erro ? reject(erro) : resolve()))
      );
    }
  }
}

export async function carregarUsuario(req, res, next) {
  try {
    req.usuario = null;
    if (req.session.usuario) {
      const usuario = await Usuario.findById(req.session.usuario.id);
      if (
        usuario?.ativo &&
        Number(req.session.usuario.versaoSessao || 0) ===
          Number(usuario.versaoSessao || 0)
      ) {
        req.usuario = usuario;
        const pendente = !emailConfirmado(usuario);
        if (Boolean(req.session.usuario.emailPendente) !== pendente) {
          await new Promise((resolve, reject) =>
            req.session.regenerate((erro) => (erro ? reject(erro) : resolve()))
          );
        }
        req.session.usuario = dadosDaSessao(usuario);
      } else {
        await new Promise((resolve, reject) =>
          req.session.regenerate((erro) => (erro ? reject(erro) : resolve()))
        );
        req.session.mensagem = {
          tipo: 'aviso',
          texto:
            'Sua sessão foi encerrada. Entre novamente ou procure o setor de estágios.'
        };
      }
    }
    next();
  } catch (erro) {
    next(erro);
  }
}
