# StartIF

Sistema de estágios exclusivo do IFSul — Campus Bagé. JavaScript, Node.js 22+, Express, EJS, MongoDB/Mongoose, módulos ES e sessões. Inclui acesso local/Google, confirmação de e-mail, documentos privados, notificações internas/e-mail, relatórios PDF, temas e VLibras.

## Instalar e executar

```bash
npm ci
cp .env.example .env
```

No PowerShell, use `Copy-Item .env.example .env`. Ao atualizar, preserve o `.env` existente e os uploads. Configure:

- `MONGODB_URI`: Atlas ou MongoDB com replica set, necessário para as transações. O Compass não inicia o servidor. Consulte [banco](docs/BANCO.md).
- `SESSION_SECRET`: segredo aleatório. Gere com `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
- `URL_BASE`: endereço correto da aplicação, como `http://localhost:3001` ou `https://seu-dominio`.
- `INSTITUICAO_NOME`, `INSTITUICAO_CNPJ`, `INSTITUICAO_REPRESENTANTE`: dados reais conferidos com o campus. O campus permanece fixo no servidor.
- `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` (mínimo oito caracteres) e `ADMIN_FUNCAO=ADMINISTRADOR`: primeira conta administrativa.

Na primeira instalação:

```bash
npm run inicializar:instituicao
npm run criar-admin
npm start
```

Abra `http://localhost:3001`. `npm run dev` reinicia ao editar arquivos. A inicialização institucional cria Bagé, a área de TI e o curso inicial sem pessoas fictícias e sem substituir ajustes existentes. Outros cursos e áreas são gerenciados pela administração.

## Confirmação de e-mail e SMTP

Estudantes e empresas precisam confirmar internamente o e-mail no primeiro acesso por senha ou Google. Contas antigas também passam pela etapa. A administração mantém o acesso existente. A confirmação não aprova a empresa nem valida a matrícula.

Configure no `.env`:

```dotenv
SMTP_HOST=smtp.seu-provedor.example
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=usuario-autorizado
SMTP_PASS=credencial-do-provedor
EMAIL_FROM=StartIF <remetente@seu-dominio.example>
URL_BASE=http://localhost:3001
VERIFICACAO_EMAIL_VALIDADE_MINUTOS=30
VERIFICACAO_EMAIL_REENVIO_SEGUNDOS=60
```

Use os dados autorizados do provedor. A porta 587 normalmente usa STARTTLS com `SMTP_SECURE=false`; a 465 usa `true`. Os certificados continuam sendo validados. O remetente deve ser autorizado pelo provedor; use seus requisitos de SPF/DKIM/DMARC quando aplicáveis. Não publique credenciais.

O login envia a confirmação diretamente pelo site, independentemente da preferência de notificações e sem comando manual. Abra o botão recebido e escolha **Confirmar meu e-mail** na página. A sessão permanece restrita até essa confirmação. Um link aberto sem sessão confirma o endereço e exige login; ele não autentica automaticamente. A página usa recursos locais, token no fragmento do link e POST com CSRF, evitando tokens em URLs de requisição e referências externas.

A validade padrão é 30 minutos (configurável de 5 a 1440); o intervalo entre envios é 60 segundos (de 30 a 3600). O reenvio invalida o link anterior. São armazenados somente hashes de tokens aleatórios, de uso único, vinculados ao usuário e ao e-mail atual. A troca legítima de e-mail pelo modelo invalida confirmação e tokens. A expiração nunca apaga a conta. Não registre tokens, corpos de requisições de confirmação ou links completos em logs.

Sem SMTP, com configuração inválida ou falha de envio, a conta permanece pendente, com reenvio e saída. A aplicação e a administração iniciam normalmente, mas os perfis que exigem confirmação não recebem acesso protegido. Configure um SMTP funcional para concluir esses acessos. Aceitação SMTP não comprova confirmação, entrega final ou leitura.

Notificações comuns mantêm a fila persistente e as preferências. Agende `npm run notificacoes:processar`; `npm run atualizar-prazos` atualiza prazos e cria lembretes. Esses comandos não são necessários para o e-mail de confirmação. Consulte [operação](docs/OPERACAO.md).

## Google

No Google Cloud Console, configure o consentimento para os escopos `openid`, `email` e `profile` e crie um cliente OAuth para aplicação web. Enquanto o aplicativo estiver em teste, inclua as contas de teste autorizadas. Configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_CALLBACK_URL` no ambiente.

Autorize exatamente `http://localhost:3001/auth/google/callback` no ambiente local e `https://seu-dominio/auth/google/callback` na implantação. A origem JavaScript, quando solicitada, é a origem correspondente, sem o caminho. `URL_BASE` deve apontar para o mesmo ambiente.

O cadastro público permite somente estudante e empresa, preserva a escolha do perfil e solicita os dados complementares. O backend verifica assinatura, emissor, audiência, expiração, `email_verified`, `state`, `nonce` e PKCE. Mesmo após Google válido, a confirmação interna permanece obrigatória para esses dois perfis. Vínculos Google existentes, inclusive administrativos, são preservados. Não há vinculação manual nem associação automática por igualdade de e-mail; contas locais existentes utilizam seu método atual. Sem configuração Google, o acesso por senha continua disponível.

## Termos, documentos e avaliações

O estudante pode criar o rascunho com seguro pendente. A administração informa seguro e apólice quando responsável `INSTITUICAO`; a empresa vinculada faz isso para `CONCEDENTE`. O estudante acompanha os dados. Seguro completo e documentos aprovados são exigidos para aprovação e início. Alterações posteriores à aprovação usam proposta e aditivo, preservando as condições anteriores.

A empresa pode enviar e corrigir documentos de encerramento dos seus estagiários. Somente a versão atual aprovada libera a conclusão. Termos e documentos administrativos ficam recolhidos até **Ver detalhes**. Avaliações aceitam notas de 0,5 a 5 e edição somente pelo autor. Consulte [termos e avaliações](docs/TERMOS_E_AVALIACOES.md), [fontes institucionais](docs/FONTES_INSTITUCIONAIS.md) e [matriz de requisitos](docs/MATRIZ_REQUISITOS.md).

## Configuração de gravação

`MODO_GRAVACAO=false` é o padrão. Para usar as flexibilizações já existentes, defina `MODO_GRAVACAO=true` no servidor e reinicie a aplicação e as rotinas. Use uma base separada em `MONGODB_URI`. A configuração dispensa esperas de carência, antecedência, prazos e vigências planejadas e mínimos acadêmicos definidos pela política; preserva datas válidas e ordenadas, jornada, valores, vínculos, documentos e aprovações. As rotinas não fecham vagas nem vencem convênios nesse modo, mantendo os demais lembretes.

Não há controles, faixas, textos ou títulos de gravação na interface ou nos relatórios gerados. A configuração continua registrada tecnicamente no histórico e nas rotinas, sem alterar o relógio ou as regras de segurança. Autenticação, confirmação de e-mail, CSRF e permissões permanecem obrigatórias. Use e-mails acessíveis para confirmar as contas. Para restaurar as regras temporais, defina `false` e reinicie todos os processos; isso não desfaz registros já salvos.

## Arquivos, implantação e manutenção

`UPLOAD_STORAGE=local` utiliza `uploads/` privado com disco persistente; `mongo` utiliza GridFS e é indicado para Vercel. Preserve banco e arquivos nos backups. Antes de mover uma instalação com caminhos locais, siga a migração de arquivos em [operação](docs/OPERACAO.md), começando pela simulação.

A entrada local é `index.js`; a Vercel utiliza `api/index.js` e `vercel.json`. Configure variáveis no ambiente, HTTPS, `NODE_ENV=production`, `UPLOAD_STORAGE=mongo`, sessão e acesso de rede ao MongoDB. Fontes e licença em `assets/fonts/` são necessárias ao PDF. Substitua a imagem da home em `public/images/home-fundo.jpg` ou a variável `--imagem-home` do CSS.

O botão global indica o tema de destino, respeita inicialmente o sistema e persiste a escolha no navegador. VLibras e consulta de CEP dependem de rede externa; sua indisponibilidade não bloqueia os fluxos locais, e o endereço pode ser digitado manualmente.

Não é necessária migração destrutiva para confirmação de e-mail, seguro ou avaliações. Novos campos e índices são criados pelo Mongoose; não há índice de expiração que exclua usuários. Dados antigos e notas inteiras são preservados. Documentos antigos sem autoria aparecem como não registrada. Migrações operacionais são opcionais conforme a origem da base e devem ser simuladas antes de aplicar.

`routes/` define endpoints e permissões; `controllers/` coordena os fluxos; `services/` concentra persistência e integrações; `models/` contém os esquemas; `middlewares/` protege as requisições; `utils/` reúne validações e políticas compartilhadas; `views/` apresenta as telas; `public/` contém CSS, JavaScript e imagens; `config/` configura banco e uploads; `scripts/` mantém os comandos operacionais.
