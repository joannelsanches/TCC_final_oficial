import nodemailer from 'nodemailer';

import { NOME_CAMPUS } from '../utils/escopoInstitucional.js';
import { urlConta } from '../utils/verificacaoEmail.js';
import { TEMPO_EMAIL_RECUPERACAO_MS } from '../utils/recuperacaoSenha.js';

export const escaparHtml = (valor = '') =>
  String(valor)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
export function smtpConfigurado() {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
}
export function urlNotificacao(link) {
  const base = new URL(process.env.URL_BASE || 'http://localhost:3001');
  if (!['http:', 'https:'].includes(base.protocol))
    throw new Error('URL_BASE deve usar HTTP ou HTTPS.');
  const caminho = String(link || '/notificacoes');
  return new URL(
    caminho.startsWith('/') && !caminho.startsWith('//') && !caminho.includes('\\')
      ? caminho
      : '/notificacoes',
    base.origin
  ).href;
}
export function mensagemEmail({ assunto, mensagem, link }) {
  const url = urlNotificacao(link);
  return {
    subject: assunto,
    text: `StartIF • ${NOME_CAMPUS}\n\n${assunto}\n\n${mensagem}\n\nAcesse: ${url}\n\nSuas preferências: ${urlNotificacao('/preferencias/notificacoes')}`,
    html: `<div style="font-family:Arial,sans-serif;background:#f4f8ed;padding:28px;color:#293026"><div style="max-width:600px;margin:auto;background:#fff;border-radius:18px;overflow:hidden"><div style="background:#487700;padding:24px;color:#fff;font-size:26px;font-weight:bold">StartIF <span style="font-size:13px;font-weight:normal">• ${escaparHtml(NOME_CAMPUS)}</span></div><div style="padding:28px"><h1 style="font-size:22px">${escaparHtml(assunto)}</h1><p style="line-height:1.7">${escaparHtml(mensagem).replaceAll('\n', '<br>')}</p><p><a style="display:inline-block;background:#487700;color:white;padding:12px 20px;border-radius:10px;text-decoration:none" href="${escaparHtml(url)}">Acompanhar no StartIF</a></p><p style="font-size:13px"><a href="${escaparHtml(urlNotificacao('/preferencias/notificacoes'))}">Gerenciar notificações</a></p></div></div></div>`
  };
}
export function criarTransportador() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true
  });
}
async function enviarMensagem(dados, conteudo, { transportador, tempoLimiteMs } = {}) {
  if (!transportador && !smtpConfigurado())
    return {
      enviado: false,
      ignorado: true,
      naoConfigurado: true,
      erro: 'SMTP não configurado'
    };
  let temporizador;
  try {
    const mensagem = typeof conteudo === 'function' ? conteudo() : conteudo;
    const cliente = transportador || criarTransportador();
    const cancelamento = tempoLimiteMs ? new AbortController() : null;
    const envio = cliente.sendMail({
      from: process.env.EMAIL_FROM || 'StartIF <noreply@example.test>',
      to: dados.para,
      messageId: dados.messageId,
      ...mensagem,
      ...(cancelamento ? { signal: cancelamento.signal } : {})
    });
    const info = tempoLimiteMs
      ? await Promise.race([
          envio,
          new Promise((resolve) => {
            temporizador = setTimeout(() => {
              resolve(null);
              cancelamento.abort();
              try {
                cliente.close?.();
              } catch {}
            }, tempoLimiteMs);
          })
        ])
      : await envio;
    if (!info)
      return {
        enviado: false,
        incerto: true,
        retentavel: false,
        erro: 'Tempo limite do envio SMTP excedido.'
      };
    if (info.rejected?.length && !info.accepted?.length)
      return {
        enviado: false,
        retentavel: false,
        erro: 'Destinatário recusado pelo SMTP.'
      };

    return { enviado: true, aceito: true, messageId: info.messageId };
  } catch (erro) {
    const codigo = Number(erro.responseCode || 0);
    const falhaRede = ['ETIMEDOUT', 'ECONNRESET', 'ESOCKET'].includes(erro.code);
    const incerto = falhaRede && (!erro.command || erro.command === 'DATA');
    const temporaria =
      (codigo >= 400 && codigo < 500) ||
      ['ECONNECTION', 'EDNS'].includes(erro.code) ||
      (falhaRede &&
        ['CONN', 'EHLO', 'HELO', 'MAIL FROM', 'RCPT TO'].includes(erro.command));
    return {
      enviado: false,
      incerto,
      retentavel: !incerto && temporaria,
      erro: `Falha SMTP (${erro.code || codigo || 'desconhecida'}).`
    };
  } finally {
    clearTimeout(temporizador);
  }
}

export function enviarEmail(dados, opcoes = {}) {
  return enviarMensagem(dados, () => mensagemEmail(dados), opcoes);
}

export function mensagemConfirmacaoEmail({ nome, url, validadeMinutos }) {
  const subject = 'Confirme seu e-mail no StartIF';
  return {
    subject,
    text: `StartIF — ${NOME_CAMPUS}\n\nOlá, ${nome}.\nConfirme seu e-mail para acessar sua conta:\n${url}\n\nO link é de uso único e tem validade de ${validadeMinutos} minutos. Abra-o e escolha Confirmar meu e-mail. Se não solicitou este cadastro, ignore a mensagem.`,
    html: `<div style="background:#f4f8ed;padding:24px;font-family:Arial,sans-serif;color:#293026"><div style="max-width:600px;margin:auto;background:#fff;border-radius:16px;overflow:hidden"><div style="background:#487700;color:#fff;padding:24px;font-size:26px;font-weight:bold">StartIF</div><div style="padding:28px"><h1 style="font-size:22px">Confirme seu e-mail</h1><p>Olá, ${escaparHtml(nome)}.</p><p style="line-height:1.6">Confirme este endereço para acessar sua conta no StartIF — ${NOME_CAMPUS}.</p><p><a href="${escaparHtml(url)}" style="display:inline-block;background:#487700;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none">Confirmar meu e-mail</a></p><p style="line-height:1.6">Abra o link e confirme na página do StartIF. Ele é de uso único e vale por ${validadeMinutos} minutos.</p><p>Se não solicitou este cadastro, ignore esta mensagem.</p></div></div></div>`
  };
}

export function enviarEmailConfirmacao(dados, opcoes = {}) {
  return enviarMensagem(dados, () => mensagemConfirmacaoEmail(dados), opcoes);
}

function mensagemAcesso({ nome, assunto, texto, url, acao, orientacao }) {
  return {
    subject: assunto,
    text: `StartIF — ${NOME_CAMPUS}\n\nOlá, ${nome}.\n${texto}\n\n${acao}: ${url}\n\n${orientacao}`,
    html: `
      <div style="background:#f4f8ed;padding:24px;font-family:Arial,sans-serif;color:#293026">
        <div style="max-width:600px;margin:auto;background:#fff;border-radius:16px;overflow:hidden">
          <div style="background:#487700;color:#fff;padding:24px;font-size:26px;font-weight:bold">StartIF</div>
          <div style="padding:28px">
            <p style="font-size:13px">${escaparHtml(NOME_CAMPUS)}</p>
            <h1 style="font-size:22px">${escaparHtml(assunto)}</h1>
            <p>Olá, ${escaparHtml(nome)}.</p>
            <p style="line-height:1.6">${escaparHtml(texto)}</p>
            <p>
              <a href="${escaparHtml(url)}" style="display:inline-block;background:#487700;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none">${escaparHtml(acao)}</a>
            </p>
            <p style="line-height:1.6">${escaparHtml(orientacao)}</p>
          </div>
        </div>
      </div>`
  };
}

export function mensagemRecuperacaoSenha({ nome, url, validadeMinutos }) {
  return mensagemAcesso({
    nome,
    url,
    assunto: 'Redefina sua senha do StartIF',
    texto: `Recebemos uma solicitação de recuperação da sua senha do StartIF. O link é de uso único e vale por ${validadeMinutos} minutos.`,
    acao: 'Criar nova senha',
    orientacao:
      'Se não foi você, ignore esta mensagem. Sua senha atual continua funcionando. Este procedimento não altera a senha da Conta Google.'
  });
}

export function mensagemSenhaAlterada({ nome }) {
  return mensagemAcesso({
    nome,
    url: urlConta('/login').href,
    assunto: 'Sua senha do StartIF foi alterada',
    texto:
      'A senha de acesso ao StartIF foi redefinida e as sessões anteriores foram encerradas.',
    acao: 'Ir para o login',
    orientacao:
      'Se não reconhece esta alteração, solicite uma nova recuperação e procure a administração. A senha da Conta Google não foi alterada.'
  });
}

export function enviarEmailRecuperacao(dados, opcoes = {}) {
  return enviarMensagem(dados, () => mensagemRecuperacaoSenha(dados), {
    tempoLimiteMs: TEMPO_EMAIL_RECUPERACAO_MS,
    ...opcoes
  });
}

export function enviarEmailSenhaAlterada(dados, opcoes = {}) {
  return enviarMensagem(dados, () => mensagemSenhaAlterada(dados), {
    tempoLimiteMs: TEMPO_EMAIL_RECUPERACAO_MS,
    ...opcoes
  });
}
