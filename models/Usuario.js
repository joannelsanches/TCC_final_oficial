import mongoose from '../config/conexao.js';
import { emailValido } from '../utils/validacoes.js';

const schema = new mongoose.Schema({
  nome: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator: emailValido,
      message: 'Informe um único endereço de e-mail válido.'
    }
  },
  senhaHash: {
    type: String,
    required() {
      return !this.google?.sub;
    },
    select: false
  },
  google: {
    sub: { type: String, trim: true },
    email: { type: String, lowercase: true, trim: true },
    foto: String,
    vinculadoEm: Date
  },
  tipo: {
    type: String,
    enum: ['ESTUDANTE', 'EMPRESA', 'ADMIN'],
    required: true
  },
  funcaoAdministrativa: {
    type: String,
    enum: ['ADMINISTRADOR', 'COORDENADOR', 'SETOR_ESTAGIOS'],
    default: undefined
  },
  ativo: {
    type: Boolean,
    default: true
  },
  preferenciasNotificacao: {
    email: { type: Boolean, default: true }
  },
  verificacaoEmail: {
    email: { type: String, trim: true, lowercase: true },
    confirmadoEm: Date,
    tokenHash: { type: String, select: false },
    tokenUsadoHash: { type: String, select: false },
    expiraEm: Date,
    ultimoEnvioEm: Date,
    tentativas: { type: Number, default: 0 },
    statusEnvio: {
      type: String,
      enum: [
        'NAO_SOLICITADO',
        'ENVIANDO',
        'ENVIADO',
        'NAO_CONFIGURADO',
        'FALHA',
        'INCERTO'
      ],
      default: 'NAO_SOLICITADO'
    },
    erroEnvio: String
  },
  recuperacaoSenha: {
    email: { type: String, trim: true, lowercase: true },
    tokenHash: { type: String, select: false },
    expiraEm: Date,
    solicitadoEm: Date,
    statusEnvio: {
      type: String,
      enum: ['ENVIANDO', 'ENVIADO', 'NAO_CONFIGURADO', 'FALHA', 'INCERTO']
    },
    erroEnvio: String
  },
  versaoSessao: { type: Number, default: 0, min: 0 },
  senhaAlteradaEm: Date,
  dataCriacao: {
    type: Date,
    default: Date.now
  }
});

schema.pre('validate', function () {
  if (!this.isNew && this.isModified('email')) {
    this.verificacaoEmail = { email: this.email, statusEnvio: 'NAO_SOLICITADO' };
    this.recuperacaoSenha = undefined;
  }
});

schema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'],
  function () {
    const atualizacao = this.getUpdate();
    if (!atualizacao) return;
    if (Array.isArray(atualizacao))
      throw new Error('Atualização de usuário deve utilizar campos explícitos.');
    const dados = atualizacao.$set || atualizacao;
    if (!Object.hasOwn(dados, 'email')) return;
    if (typeof dados.email !== 'string') throw new Error('Informe um e-mail válido.');
    dados.email = dados.email.trim().toLowerCase();
    if (!emailValido(dados.email))
      throw new Error('Informe um único endereço de e-mail válido.');
    for (const operacao of ['$set', '$unset', '$setOnInsert'])
      for (const campo of Object.keys(atualizacao[operacao] || {}))
        if (
          campo === 'verificacaoEmail' ||
          campo.startsWith('verificacaoEmail.') ||
          campo === 'recuperacaoSenha' ||
          campo.startsWith('recuperacaoSenha.')
        )
          delete atualizacao[operacao][campo];
    dados.verificacaoEmail = { email: dados.email, statusEnvio: 'NAO_SOLICITADO' };
    if (['replaceOne', 'findOneAndReplace'].includes(this.op))
      delete dados.recuperacaoSenha;
    else {
      atualizacao.$unset ||= {};
      atualizacao.$unset.recuperacaoSenha = '';
    }
    this.setUpdate(atualizacao);
  }
);

schema.index(
  { 'google.sub': 1 },
  { unique: true, partialFilterExpression: { 'google.sub': { $type: 'string' } } }
);
schema.index({ 'verificacaoEmail.tokenHash': 1 }, { unique: true, sparse: true });
schema.index({ 'verificacaoEmail.tokenUsadoHash': 1 }, { sparse: true });
schema.index({ 'recuperacaoSenha.tokenHash': 1 }, { unique: true, sparse: true });

export default mongoose.model('Usuario', schema);
