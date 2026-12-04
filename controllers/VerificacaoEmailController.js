import Usuario from '../models/Usuario.js';
import { destinoDoUsuario, iniciarSessao } from '../services/autenticacao.js';
import {
  confirmarEmail,
  segundosParaReenvio,
  solicitarConfirmacao
} from '../services/verificacaoEmail.js';
import { emailConfirmado } from '../utils/verificacaoEmail.js';
import { mensagem } from '../utils/mensagens.js';

function semCache(res) {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
}

async function paginaPendente(req, res, status = 200, aviso = '') {
  const usuario = await Usuario.findById(req.usuario._id);
  if (!usuario?.ativo) return res.redirect('/login');
  let espera = 0;
  try {
    espera = segundosParaReenvio(usuario);
  } catch {
    aviso =
      'O envio de confirmação está indisponível. Procure a administração ou tente novamente mais tarde.';
  }
  if (status === 429) res.set('Retry-After', String(Math.max(1, espera)));
  return res.status(status).render('auth/email-pendente', { usuario, espera, aviso });
}

export default class VerificacaoEmailController {
  static async pendente(req, res) {
    semCache(res);
    if (emailConfirmado(req.usuario)) return res.redirect(destinoDoUsuario(req.usuario));
    try {
      await solicitarConfirmacao(req.usuario, { apenasInicial: true });
    } catch {}
    return paginaPendente(req, res);
  }

  static async reenviar(req, res) {
    semCache(res);
    if (emailConfirmado(req.usuario)) return res.redirect(destinoDoUsuario(req.usuario));
    let resultado;
    try {
      resultado = await solicitarConfirmacao(req.usuario);
    } catch {
      return paginaPendente(
        req,
        res,
        503,
        'Não foi possível enviar a confirmação. Sua conta continua pendente. Tente novamente mais tarde.'
      );
    }
    if (resultado.estado === 'CONFIRMADO')
      return res.redirect(destinoDoUsuario(await Usuario.findById(req.usuario._id)));
    if (resultado.estado === 'AGUARDE')
      return paginaPendente(
        req,
        res,
        429,
        'Aguarde o intervalo indicado antes de solicitar outro link.'
      );
    return res.redirect('/confirmar-email');
  }

  static formulario(req, res) {
    semCache(res);
    return res.render('auth/email-confirmacao', {
      estado: 'FORMULARIO',
      semServicosExternos: true
    });
  }

  static async confirmar(req, res) {
    semCache(res);
    const resultado = await confirmarEmail(req.body?.token, {
      usuarioDaSessao: req.usuario
    });
    if (resultado.estado !== 'CONFIRMADO') {
      const status =
        resultado.estado === 'OUTRA_CONTA'
          ? 409
          : ['EXPIRADO', 'UTILIZADO'].includes(resultado.estado)
            ? 410
            : 400;
      return res.status(status).render('auth/email-confirmacao', {
        estado: resultado.estado,
        semServicosExternos: true
      });
    }
    if (req.usuario && String(req.usuario._id) === String(resultado.usuario._id)) {
      try {
        await iniciarSessao(req, resultado.usuario);
      } catch {
        mensagem(
          req,
          'sucesso',
          'E-mail confirmado. Entre novamente para acessar sua conta.'
        );
        return res.redirect('/login');
      }
      mensagem(
        req,
        'sucesso',
        'E-mail confirmado. Seu acesso foi liberado conforme as permissões do seu perfil.'
      );
      return res.redirect(destinoDoUsuario(resultado.usuario));
    }
    mensagem(req, 'sucesso', 'E-mail confirmado. Entre para acessar sua conta.');
    return res.redirect('/login');
  }
}
