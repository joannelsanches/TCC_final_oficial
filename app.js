import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import express from 'express';
import session from 'express-session';

import routes from './routes/index.js';
import {
  formatarCep,
  formatarEndereco,
  formatarLocalizacaoResumida
} from './utils/endereco.js';
import { formatarNomeProprio } from './utils/formatacao.js';
import { montarLinhaTempoEstagio } from './utils/processoEstagio.js';
import {
  montarChecklistDocumentos,
  ROTULOS_DOCUMENTOS,
  tiposDocumentoParaEnvio
} from './utils/documentosTermo.js';
import Notificacao from './models/Notificacao.js';
import { prepararCsrf, protegerCsrf } from './middlewares/csrf.js';
import RotinaRoutes from './routes/RotinaRoutes.js';
import { MongoSessionStore, nomeCookieSessao } from './services/sessoes.js';
import { envolverRotasAsync } from './utils/rotasAsync.js';
import { podeGerenciarExclusoes } from './middlewares/permissoes.js';
import { carregarUsuario } from './services/autenticacao.js';
import { restringirSessaoPendente } from './middlewares/autenticacao.js';
import { emailConfirmado } from './utils/verificacaoEmail.js';
import { avatarDoUsuario } from './services/avatar.js';
import { inicioDoDiaInstitucional } from './utils/datas.js';
import { modoGravacaoAtivo } from './utils/modoGravacao.js';
import { podePreencherSeguro } from './utils/permissoesTermo.js';
import { pendenciaSeguro } from './utils/seguroTermo.js';
import { NOME_CAMPUS } from './utils/escopoInstitucional.js';
import { protegerPaginaRecuperacao } from './utils/recuperacaoSenha.js';

const app = express();
const __dirname = dirname(fileURLToPath(import.meta.url));
const segredoSessao = process.env.SESSION_SECRET;

if (process.env.NODE_ENV === 'production' && !segredoSessao) {
  throw new Error('SESSION_SECRET é obrigatória em produção.');
}

app.disable('x-powered-by');
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', join(__dirname, 'views'));
Object.assign(app.locals, {
  nomeCampus: NOME_CAMPUS,
  usuarioLogado: null,
  avatarUsuario: {},
  mensagem: null,
  notificacoesNaoLidas: 0,
  modoGravacao: false,
  sessaoRestrita: false,
  semServicosExternos: false
});

app.use(envolverRotasAsync(RotinaRoutes));
app.use('/login', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/recuperar-senha', (req, res, next) => {
  protegerPaginaRecuperacao(res);
  next();
});
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(join(__dirname, 'public')));
app.use(
  session({
    name: nomeCookieSessao(),
    store: process.env.MONGODB_URI ? new MongoSessionStore() : undefined,
    secret: segredoSessao || 'somente-desenvolvimento-troque-no-env',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);
app.use(carregarUsuario);
app.use(prepararCsrf);
app.use(restringirSessaoPendente);

app.use(async (req, res, next) => {
  try {
    res.locals.usuarioLogado = req.session.usuario || null;
    res.locals.modoGravacao = modoGravacaoAtivo();
    res.locals.sessaoRestrita = Boolean(req.usuario && !emailConfirmado(req.usuario));
    res.locals.hojeInstitucional = inicioDoDiaInstitucional()
      .toISOString()
      .slice(0, 10);
    res.locals.formatarInstante = (data) =>
      data
        ? new Date(data).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })
        : 'Não registrado';
    res.locals.avatarUsuario =
      res.locals.sessaoRestrita || res.locals.semServicosExternos
        ? {}
        : await avatarDoUsuario(req.usuario);
    res.locals.googleCadastro = null;
    res.locals.podeGerenciarExclusoes = podeGerenciarExclusoes(req.session.usuario);
    res.locals.mensagem = req.session.mensagem || null;
    res.locals.erros = {};
    res.locals.valores = {};
    res.locals.termoExpandido = null;
    res.locals.formularioAtivo = null;
    res.locals.limitePdfMb = Number(process.env.LIMITE_PDF_MB || 5);
    res.locals.formatarData = (data) =>
      data ? new Date(data).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—';
    res.locals.formatarMoeda = (valor) =>
      Number(valor || 0).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL'
      });
    res.locals.formatarEndereco = formatarEndereco;
    res.locals.formatarLocalizacaoResumida = formatarLocalizacaoResumida;
    res.locals.formatarCep = formatarCep;
    res.locals.formatarNomeProprio = formatarNomeProprio;
    res.locals.montarLinhaTempoEstagio = montarLinhaTempoEstagio;
    res.locals.montarChecklistDocumentos = montarChecklistDocumentos;
    res.locals.tiposDocumentoParaEnvio = (termo, opcoes) =>
      tiposDocumentoParaEnvio(termo, req.session.usuario, opcoes);
    res.locals.podePreencherSeguro = (termo) =>
      podePreencherSeguro(termo, req.session.usuario);
    res.locals.pendenciaSeguro = pendenciaSeguro;
    res.locals.rotulosDocumentos = ROTULOS_DOCUMENTOS;
    res.locals.iniciais = (nome = '') =>
      nome
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((parte) => parte[0]?.toUpperCase())
        .join('') || 'SI';
    res.locals.notificacoesNaoLidas =
      req.session.usuario && !res.locals.sessaoRestrita
        ? await Notificacao.countDocuments({
            destinatario: req.session.usuario.id,
            lida: false
          })
        : 0;
    delete req.session.mensagem;
    next();
  } catch (erro) {
    next(erro);
  }
});

app.use(protegerCsrf);
app.use(envolverRotasAsync(routes));
app.use((req, res) => res.status(404).render('erro/404'));
app.use((erro, req, res, next) => {
  console.error('Falha ao processar solicitação.', {
    status: Number.isInteger(erro.status) ? erro.status : 500
  });
  if (/^\/recuperar-senha(?:\/|$)/i.test(req.path)) {
    protegerPaginaRecuperacao(res);
    const status =
      Number.isInteger(erro.status) && erro.status >= 400 && erro.status < 600
        ? erro.status
        : 500;
    return res.status(status).render('erro/500', {
      erro: 'Não foi possível processar a solicitação. Confira os dados e tente novamente.'
    });
  }
  const texto =
    erro.code === 'LIMIT_FILE_SIZE'
      ? 'O arquivo ultrapassa o limite permitido.'
      : erro.message || 'Não foi possível concluir a operação.';
  const status =
    erro.status ||
    (erro.name === 'VersionError'
      ? 409
      : erro.name === 'MulterError' ||
          erro.name === 'CastError' ||
          ['LIMIT_FILE_SIZE', 'ARQUIVO_INVALIDO'].includes(erro.code)
        ? 400
        : 500);
  return res.status(status).render('erro/500', { erro: texto });
});

export default app;
