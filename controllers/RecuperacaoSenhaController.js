import { setTimeout as aguardar } from 'node:timers/promises';

import { emailValido } from '../utils/validacoes.js';
import { normalizarEmail, tokenBemFormado } from '../utils/verificacaoEmail.js';
import {
  RESPOSTA_RECUPERACAO,
  TEMPO_RESPOSTA_RECUPERACAO_MS,
  protegerPaginaRecuperacao
} from '../utils/recuperacaoSenha.js';
import {
  permitirRedefinicao,
  redefinirSenha,
  solicitarRecuperacao
} from '../services/recuperacaoSenha.js';
import { limparCookieSessao } from '../services/sessoes.js';

function paginaSenha(
  res,
  { estado = 'FORMULARIO', erros = {}, token = '', status = 200 } = {}
) {
  protegerPaginaRecuperacao(res);
  return res
    .status(status)
    .render('auth/redefinir-senha', { estado, erros, token, semServicosExternos: true });
}

export default class RecuperacaoSenhaController {
  static formulario(req, res) {
    protegerPaginaRecuperacao(res);
    return res.render('auth/recuperar-senha', {
      solicitado: false,
      erros: {},
      valores: {},
      semServicosExternos: true
    });
  }

  static async solicitar(req, res) {
    protegerPaginaRecuperacao(res);
    const email =
      typeof req.body.email === 'string' ? normalizarEmail(req.body.email) : '';
    if (!emailValido(email))
      return res.status(422).render('auth/recuperar-senha', {
        solicitado: false,
        erros: { email: 'Informe um único endereço de e-mail válido.' },
        valores: { email },
        semServicosExternos: true
      });
    const inicio = performance.now();
    try {
      await solicitarRecuperacao(email, { ip: req.ip });
    } catch {}
    await aguardar(
      Math.max(0, TEMPO_RESPOSTA_RECUPERACAO_MS - (performance.now() - inicio))
    );
    return res.render('auth/recuperar-senha', {
      solicitado: true,
      resposta: RESPOSTA_RECUPERACAO,
      erros: {},
      valores: {},
      semServicosExternos: true
    });
  }

  static redefinirForm(req, res) {
    return paginaSenha(res);
  }

  static async redefinir(req, res) {
    const token = tokenBemFormado(req.body.token) ? req.body.token : '';
    try {
      if (!(await permitirRedefinicao(req.ip)))
        return paginaSenha(res, { estado: 'LIMITE', status: 429 });
      const resultado = await redefinirSenha(
        token,
        req.body.senha,
        req.body.confirmarSenha,
        {
          usuarioDaSessao: req.usuario
        }
      );
      if (resultado.estado === 'FORMULARIO')
        return paginaSenha(res, { token, erros: resultado.erros, status: 422 });
      if (resultado.estado !== 'REDEFINIDA')
        return paginaSenha(res, {
          estado: resultado.estado,
          status: resultado.estado === 'OUTRA_CONTA' ? 409 : 410
        });
      protegerPaginaRecuperacao(res);
      try {
        await new Promise((resolve, reject) =>
          req.session.regenerate((erro) => (erro ? reject(erro) : resolve()))
        );
        req.session.mensagem = {
          tipo: 'sucesso',
          texto: 'Senha do StartIF redefinida. Entre novamente com sua nova senha.'
        };
      } catch {
        limparCookieSessao(res);
      }
      return res.redirect('/login');
    } catch {
      return paginaSenha(res, { estado: 'INDISPONIVEL', status: 503 });
    }
  }
}
