import mongoose from '../config/conexao.js';
import Termo from '../models/TermoCompromisso.js';
import { perfilNoTermo, podePreencherSeguro } from '../utils/permissoesTermo.js';

export async function carregarTermoVinculado(req, res, next) {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id))
      return res.status(404).render('erro/404');
    const termo = await Termo.findById(req.params.id).populate('estudante empresa curso');
    if (!termo) return res.status(404).render('erro/404');
    if (!perfilNoTermo(termo, req.session.usuario)) return res.status(403).render('erro/403');
    req.termo = termo;
    return next();
  } catch (erro) {
    return next(erro);
  }
}

export function responsavelPeloSeguro(req, res, next) {
  if (!podePreencherSeguro(req.termo, req.session.usuario))
    return res
      .status(403)
      .render('erro/403', {
        detalhe: 'Somente o responsável pelo seguro pode preencher os dados e anexar a apólice.'
      });
  return next();
}
