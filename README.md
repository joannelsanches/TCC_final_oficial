# StartIF

Sistema de estágios do IFSul — Campus Bagé. Node.js 22+, Express, EJS, MongoDB/Mongoose, módulos ES e sessões. Inclui acesso local/Google, confirmação de e-mail, documentos privados, notificações, PDF, temas e VLibras.

## Instalação

```bash
npm ci
cp .env.example .env
```

No PowerShell: `Copy-Item .env.example .env`. Em atualizações, preserve o `.env`, o banco e os uploads. Configure:

- `MONGODB_URI`: Atlas ou MongoDB com replica set, necessário às transações. Compass não inicia o servidor. Veja [banco](docs/BANCO.md).
- `SESSION_SECRET`: segredo longo e aleatório. Gere com `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`.
- `URL_BASE`: endereço acessível da aplicação, como `http://localhost:3001` ou o domínio HTTPS da implantação.
- `INSTITUICAO_NOME`, `INSTITUICAO_CNPJ` e `INSTITUICAO_REPRESENTANTE`: dados conferidos com Bagé.
- `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` (mínimo oito caracteres) e `ADMIN_FUNCAO=ADMINISTRADOR`: primeira conta administrativa.

Na primeira instalação:

```bash
npm run inicializar:instituicao
npm run criar-admin
npm start
```

Abra `http://localhost:3001`. `npm run dev` reinicia ao editar. A inicialização cria Bagé, uma área de TI e o curso inicial sem pessoas fictícias nem substituição dos ajustes existentes. Outros cursos e áreas são cadastrados pela administração. As entradas local e Vercel garantem somente o registro único de Bagé após conectar o banco; não criam cursos ou áreas automaticamente. A instituição é definida pelo servidor no cadastro local/Google e exibida pela constante institucional, inclusive quando uma referência antiga estiver ausente. O progresso usa os 13 itens preenchíveis do aluno; 100% não aprova matrícula, empresa, documentos ou e-mail.

## SMTP e confirmação de e-mail

Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS` e `EMAIL_FROM` com as credenciais e o remetente autorizado pelo provedor. Porta 587 normalmente utiliza STARTTLS com `SMTP_SECURE=false`; porta 465 utiliza `true`. Mantenha a validação de certificados e não publique segredos. `.env.example` contém todos os parâmetros sem credenciais reais.

Estudantes e empresas, inclusive contas antigas e Google, precisam confirmar internamente o endereço no primeiro acesso. O login envia automaticamente a mensagem, independentemente das preferências e sem comando manual. Abra o link e escolha **Confirmar meu e-mail**. Sem sessão, confirme e entre pelo login. A sessão fica restrita até a confirmação; ela não substitui aprovação da empresa nem validação acadêmica. O acesso administrativo existente é preservado.

`VERIFICACAO_EMAIL_VALIDADE_MINUTOS=30` e `VERIFICACAO_EMAIL_REENVIO_SEGUNDOS=60` controlam expiração e reenvio. Tokens aleatórios têm somente o hash armazenado, uso único e vínculo ao e-mail atual; reenvio e troca de endereço invalidam o anterior. A expiração não exclui contas. Não registre tokens ou links completos em logs. Sem SMTP ou com falha, a conta permanece pendente e pode tentar novamente. Aceitação SMTP não comprova entrega nem confirmação.

Avisos comuns respeitam preferências e utilizam fila persistente: agende `npm run notificacoes:processar`. `npm run atualizar-prazos` atualiza situações e lembretes. Esses comandos não são necessários à confirmação de e-mail. Veja [operação](docs/OPERACAO.md).

## Recuperação de senha

Em **Entrar → Esqueci minha senha**, informe o e-mail de acesso (`Usuario.email`), inclusive Gmail ou Google Workspace. O e-mail de contato da empresa não é usado. A solicitação envia automaticamente pelo mesmo SMTP, sem fila ou comando manual e independentemente das preferências de avisos. `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` e `URL_BASE` devem estar configurados como na seção anterior. O link exige HTTPS na implantação; HTTP é permitido somente em localhost. Nunca use o cabeçalho Host para montar o endereço.

Os parâmetros opcionais estão em `.env.example`: `RECUPERACAO_SENHA_VALIDADE_MINUTOS=30` (5–120), `RECUPERACAO_SENHA_REENVIO_SEGUNDOS=60` (30–3600), `RECUPERACAO_SENHA_LIMITE_EMAIL=3` (1–20), `RECUPERACAO_SENHA_LIMITE_IP=10` (1–100) e `RECUPERACAO_SENHA_JANELA_MINUTOS=60` (1–1440). Os limites por e-mail/IP usam janelas fixas e persistem no MongoDB, inclusive para endereços sem conta. O IP segue a configuração de proxy confiável do Express; não exponha diretamente uma origem que confie em cabeçalhos de proxy enviados pelo cliente. A confirmação de redefinição tem limite adicional de 20 tentativas por IP/hora.

O site apresenta a mesma resposta pública para contas locais, inexistentes, inativas e exclusivamente Google. Há uma espera mínima de seis segundos nas solicitações válidas e um prazo total de cinco segundos para a tentativa SMTP da recuperação. Isso reduz diferenças de duração que poderiam indicar a existência de uma conta. Falhas e limites não bloqueiam o login nem alteram a senha. Se o SMTP estiver ausente, falhar ou demorar, confira a configuração e tente novamente respeitando os limites. Aceitação SMTP não comprova entrega.

Abra o e-mail mais recente e cadastre a nova senha duas vezes, com pelo menos oito caracteres. O token aleatório fica no fragmento do link, é removido do endereço pelo JavaScript e tem somente o hash armazenado. Abrir o link não o consome; a alteração e o consumo acontecem em uma única operação por POST com CSRF. Páginas de recuperação não têm serviços externos, usam `no-store` e `no-referrer`. Não registre senhas, tokens ou corpos dessas requisições no servidor ou na hospedagem.

Depois da redefinição, as sessões anteriores são invalidadas, um aviso sem a senha é enviado e o usuário volta ao login. Hash bcrypt usa custo 12. A confirmação de e-mail e as aprovações continuam obrigatórias; tokens de confirmação são independentes. Nova solicitação elegível substitui o link anterior, e troca de endereço invalida a recuperação. Expiração não apaga usuários: o TTL existe somente na coleção de limites temporários.

Contas exclusivamente Google continuam sem senha local e usam **Entrar com Google**. Para a Conta Google, consulte o [procedimento oficial](https://support.google.com/accounts/answer/7682439?hl=pt-BR); em Google Workspace, pode ser necessário procurar o administrador da instituição. Contas com os dois métodos redefinem somente a senha do StartIF, preservando `google.sub`.

Não é necessária migração destrutiva. Contas e sessões anteriores sem versão são tratadas como versão zero; cada redefinição incrementa a versão do usuário e impede reutilização das sessões antigas, mesmo se uma requisição concorrente as regravar. Os novos campos e índices são criados pelo Mongoose.

## Google

No Google Cloud Console, configure o consentimento para `openid`, `email` e `profile`, os usuários de teste, quando aplicável, e um cliente OAuth de aplicação web. Preencha `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `GOOGLE_CALLBACK_URL` no ambiente. Autorize exatamente:

- Local: `http://localhost:3001/auth/google/callback`.
- Implantação: `https://seu-dominio/auth/google/callback`.

A origem JavaScript, quando solicitada, é o endereço sem caminho. `URL_BASE` deve corresponder ao ambiente. O backend verifica token, assinatura, emissor, audiência, validade, e-mail verificado, state, nonce e PKCE. O cadastro público permite estudante e empresa, com dados complementares e confirmação interna. Vínculos existentes são preservados; não há associação automática por igualdade de e-mail nem vinculação manual. Contas locais utilizam o método atual. Sem Google configurado, o login por senha permanece disponível.

## Datas e gravação

Datas de calendário usam `AAAA-MM-DD`. Formatos ambíguos e dias inexistentes são rejeitados; campos opcionais podem ficar vazios. O dia atual segue `FUSO_HORARIO=America/Sao_Paulo`, sem deslocar datas civis pelo fuso do navegador.

| Campos | Regra |
| --- | --- |
| Assinaturas de TCE, convênio e aditivo; nascimento; ingresso efetivo; conferência de PPC | Futuro bloqueado no formulário, backend e persistência, também durante gravação. |
| Vigências, prazo de candidatura e previsões | Futuro permitido conforme a finalidade, preservando ordem e regras institucionais. |
| Envio, análise, aprovação e histórico | Instantes registrados pelo servidor. Expirações futuras de sessões e tokens são preservadas. |

Erros mantêm os valores, registros e arquivos anteriores; somente uploads novos recusados são removidos. Se o navegador não representar uma data inválida, o valor enviado aparece na mensagem. Selecione novamente o PDF após corrigir o formulário.

`npm run datas:pendencias` lista inconsistências antigas por modelo, ID, campo e motivo, sem alterar banco ou arquivos. Confira os documentos originais antes de corrigir pela tela e etapa permitidas. Termos aprovados seguem revalidação/aditivo; preserve versões e justificativas. Datas normalizadas por versões antigas exigem conferência documental. Históricos preservados não são reescritos automaticamente.

`MODO_GRAVACAO=false` é o padrão. Para demonstrar sem esperas, use uma base separada, defina `true` e reinicie aplicação e rotinas. Permanecem as flexibilizações de carência, antecedência, prazos, vigências e mínimos acadêmicos existentes. Rotinas não fecham vagas nem vencem convênios nesse modo. Datas válidas/ordenadas, jornada, documentos, aprovações, confirmação de e-mail, CSRF e permissões continuam obrigatórios. Não há indicadores visuais do modo. Para restaurar regras temporais, defina `false` e reinicie; registros salvos são preservados.

## Regularizar vínculos institucionais antigos

Faça backup e confira primeiro a simulação:

```bash
npm run migrar:bage:simular -- --vinculos
npm run migrar:bage -- --vinculos
```

Essa opção corrige referências antigas de Bagé e referências ausentes/órfãs quando cursos ou vagas comprovam o vínculo institucional. Preserva IDs, `campusOrigem`, aprovações, candidaturas, termos e históricos. Não altera regras de PPC, não arquiva vagas e não aprova matrículas. Casos conflitantes aparecem em `pendencias`; cursos homônimos impedem a aplicação e aparecem em `bloqueios`. A aplicação é transacional e repetível. Revise as evidências com a administração antes de alterar casos ambíguos. Uma colisão com o nome institucional antigo exige essa regularização antes de iniciar o site.

Sem `--vinculos`, o comando mantém a migração ampla da base antiga, incluindo o tratamento de registros fora do escopo e regras dos cursos; use-a somente se essa conversão completa for necessária. Veja [operação](docs/OPERACAO.md).

## Operação e estrutura

`UPLOAD_STORAGE=local` usa `uploads/` privado em disco persistente; `mongo` usa GridFS e atende à Vercel. Preserve banco e arquivos nos backups. A entrada local é `index.js`; a Vercel usa `api/index.js` e `vercel.json`. Configure HTTPS, `NODE_ENV=production`, variáveis, sessão e acesso de rede ao banco. Migrações operacionais devem começar pelo comando de simulação indicado em [operação](docs/OPERACAO.md).

O estudante cria rascunho com seguro pendente; instituição ou empresa responsável preenche e anexa a apólice. Aprovação e início exigem seguro/documentos conferidos. Avaliações aceitam meia estrela e edição pelo autor. Veja [termos e avaliações](docs/TERMOS_E_AVALIACOES.md), [fontes institucionais](docs/FONTES_INSTITUCIONAIS.md) e [matriz](docs/MATRIZ_REQUISITOS.md). Não é necessária migração destrutiva; registros antigos permanecem visíveis.

Preserve `assets/fonts/` e sua licença para gerar PDFs. Troque o fundo da home em `public/images/home-fundo.jpg` ou `--imagem-home` no CSS. Tema persiste no navegador; VLibras e consulta de CEP dependem de rede e não bloqueiam os fluxos locais se indisponíveis.

`routes/` define endpoints e permissões; `controllers/` coordena fluxos; `services/` reúne processos e integrações; `models/` define persistência; `middlewares/` protege requisições; `utils/` centraliza políticas/validações; `views/` contém EJS; `public/`, recursos de interface; `config/`, banco/uploads; `scripts/`, comandos operacionais.
