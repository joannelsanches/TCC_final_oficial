import { destinoDoUsuario } from '../services/autenticacao.js';
import { emailConfirmado } from '../utils/verificacaoEmail.js';

export function sessaoIdentificada(req, res, next) {
  if (!req.usuario || !req.session.usuario) return res.redirect('/login');
  return next();
}

export function restringirSessaoPendente(req, res, next) {
  if (!req.usuario || emailConfirmado(req.usuario)) return next();
  const caminho = req.path.replace(/\/$/, '') || '/';
  const permitido =
    (caminho === '/confirmar-email' && req.method === 'GET') ||
    (caminho === '/confirmar-email/validar' && ['GET', 'POST'].includes(req.method)) ||
    (caminho === '/confirmar-email/reenviar' && req.method === 'POST') ||
    (['/recuperar-senha', '/recuperar-senha/redefinir'].includes(caminho) &&
      ['GET', 'POST'].includes(req.method)) ||
    (caminho === '/logout' && req.method === 'POST');
  return permitido ? next() : res.redirect('/confirmar-email');
}

export function autenticado(req, res, next) {
  if (!req.session.usuario) {
    req.session.mensagem = { tipo: 'erro', texto: 'Faça login para continuar.' };
    return res.redirect('/login');
  }
  if (!req.usuario || !emailConfirmado(req.usuario))
    return res.redirect('/confirmar-email');
  next();
}

export function autorizar(...tipos) {
  return (req, res, next) => {
    if (req.usuario && !emailConfirmado(req.usuario))
      return res.redirect('/confirmar-email');
    if (!req.session.usuario || !tipos.includes(req.session.usuario.tipo))
      return res.status(403).render('erro/403');
    next();
  };
}

export function visitante(req, res, next) {
  if (!req.session.usuario) return next();
  return res.redirect(destinoDoUsuario(req.usuario));
}
