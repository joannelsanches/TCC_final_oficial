import { createHash } from 'node:crypto';
import { urlConta } from './verificacaoEmail.js';

export const TEMPO_EMAIL_RECUPERACAO_MS = 5000;
export const TEMPO_RESPOSTA_RECUPERACAO_MS = 6000;
export const RESPOSTA_RECUPERACAO =
  'Se o endereço informado pertencer a uma conta ativa com senha do StartIF, você receberá um link de recuperação. Confira a caixa de entrada e o spam. Se a mensagem não chegar, aguarde antes de tentar novamente ou procure a administração.';

export function protegerPaginaRecuperacao(res) {
  res.locals.semServicosExternos = true;
  res.locals.avatarUsuario = {};
  res.set({
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow'
  });
}

export function parametrosRecuperacao() {
  function inteiro(nome, padrao, minimo, maximo) {
    const valor = process.env[nome] === undefined ? padrao : Number(process.env[nome]);
    if (!Number.isInteger(valor) || valor < minimo || valor > maximo)
      throw new Error(`Configure ${nome} com um inteiro de ${minimo} a ${maximo}.`);
    return valor;
  }
  return {
    validadeMinutos: inteiro('RECUPERACAO_SENHA_VALIDADE_MINUTOS', 30, 5, 120),
    reenvioSegundos: inteiro('RECUPERACAO_SENHA_REENVIO_SEGUNDOS', 60, 30, 3600),
    limiteEmail: inteiro('RECUPERACAO_SENHA_LIMITE_EMAIL', 3, 1, 20),
    limiteIp: inteiro('RECUPERACAO_SENHA_LIMITE_IP', 10, 1, 100),
    janelaMinutos: inteiro('RECUPERACAO_SENHA_JANELA_MINUTOS', 60, 1, 1440)
  };
}

export const hashTokenRecuperacao = (token) =>
  createHash('sha256')
    .update('recuperacao-senha:' + token)
    .digest('hex');

export function urlRecuperacao(token) {
  const url = urlConta('/recuperar-senha/redefinir');
  url.hash = `token=${token}`;
  return url.href;
}

export function errosNovaSenha(senha, confirmarSenha) {
  const erros = {};
  if (typeof senha !== 'string' || senha.length < 8)
    erros.senha = 'Use pelo menos 8 caracteres.';
  if (typeof confirmarSenha !== 'string' || !confirmarSenha)
    erros.confirmarSenha = 'Confirme a nova senha.';
  else if (senha !== confirmarSenha) erros.confirmarSenha = 'As senhas não coincidem.';
  return erros;
}
