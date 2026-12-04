# StartIF

Sistema web de oferta e gerenciamento de estágios exclusivo do IFSul — Campus Bagé. Utiliza JavaScript ES modules, Node.js/Express, MongoDB/Mongoose, EJS e CSS, com autenticação por sessão.

## Instalação

Requisitos: Node.js 22 ou superior, npm e MongoDB com suporte a transações (replica set ou Atlas). Extraia a pasta `StartIF`, abra o terminal nela e execute:

```bash
npm ci
cp .env.example .env
```

No Windows PowerShell, utilize `Copy-Item .env.example .env`. Preencha a conexão, o segredo da sessão e os dados administrativos no `.env`. Nunca publique esse arquivo. Gere um segredo, por exemplo, com:

```bash
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(48).toString('hex'))"
```

Depois de configurar o banco e as variáveis administrativas:

```bash
npm run inicializar:instituicao
npm run criar-admin
npm start
```

Acesse `http://localhost:3001` ou a porta definida em `PORT`. Os comandos de inicialização são repetíveis: preservam os ajustes institucionais existentes e não recriam a senha de um administrador já cadastrado. Bagé também é garantido na inicialização do servidor; não são criadas contas, vagas ou processos fictícios.

`ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` e `ADMIN_FUNCAO` são utilizados na criação inicial. A senha deve ter pelo menos oito caracteres. Funções válidas: `ADMINISTRADOR`, `COORDENADOR` e `SETOR_ESTAGIOS`. Retire a senha administrativa do ambiente após criar a conta.

## MongoDB

O sistema utiliza somente `MONGODB_URI`, sem trocar a base automaticamente. Compass é um cliente e não inicia o servidor MongoDB.

### Atlas

Crie o cluster e um usuário de banco com acesso à base, autorize a rede da aplicação e obtenha a conexão em Connect → Drivers. Configure usuário, senha e nome da base na URI fornecida pelo provedor. Caracteres reservados da senha precisam de codificação na URI.

```dotenv
MONGODB_URI=mongodb+srv://USUARIO:SENHA@SEU-CLUSTER.mongodb.net/startif?retryWrites=true&w=majority
```

Esse endereço é ilustrativo. Preserve uma conexão existente já funcional. Não confunda o usuário de banco com a conta do portal Atlas.

### Servidor local novo

Instale MongoDB Community Server e `mongosh`. Para uma base local nova no Windows:

```powershell
New-Item -ItemType Directory -Force -Path C:\dados\startif-mongo
mongod --dbpath C:\dados\startif-mongo --replSet rs0 --bind_ip localhost --port 27017
```

No Linux/macOS:

```bash
mkdir -p dados-mongo
mongod --dbpath ./dados-mongo --replSet rs0 --bind_ip localhost --port 27017
```

Mantenha o servidor ativo. Em outro terminal, execute `mongosh "mongodb://localhost:27017"` e inicialize uma única vez:

```javascript
rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'localhost:27017' }] });
rs.status();
```

Espere o estado `PRIMARY`. No `.env`:

```dotenv
MONGODB_URI=mongodb://localhost:27017/startif?replicaSet=rs0
```

Não inicie dois servidores na mesma porta ou sobre o mesmo diretório. Para converter uma base standalone existente, faça backup e siga a [conversão oficial](https://www.mongodb.com/docs/manual/tutorial/convert-standalone-to-replica-set/), preservando a configuração e os dados. Não exponha a instalação local na internet.

`MONGODB_TIMEOUT_MS` limita a seleção/conexão a 15000 ms por padrão (1000–60000). Conexão recusada indica servidor/rede indisponível; erros de autenticação exigem conferir usuário e permissões; falhas de TLS exigem uma cadeia de certificados confiável. As mensagens omitem credenciais.

## Configuração da aplicação

O `.env.example` relaciona as variáveis utilizadas. As principais são:

| Variável | Uso |
| --- | --- |
| `PORT`, `NODE_ENV` | Porta HTTP e ambiente; utilize `production` na hospedagem |
| `SESSION_SECRET` | Segredo privado e estável da sessão; obrigatório em produção |
| `SESSION_COOKIE_NAME` | Nome do cookie; padrão `startif.sid`. Use nomes diferentes para instalações distintas no mesmo hostname |
| `URL_BASE` | Origem confiável do site; HTTP em localhost ou HTTPS na implantação |
| `UPLOAD_STORAGE` | `mongo` para GridFS ou `local` com disco persistente |
| `FUSO_HORARIO` | Dia institucional; padrão `America/Sao_Paulo` |
| `DOMINIOS_INSTITUCIONAIS` | Domínios de acesso estudantil separados por vírgula |
| `INSTITUICAO_NOME`, `INSTITUICAO_CNPJ`, `INSTITUICAO_REPRESENTANTE` | Dados reais conferidos com o campus, necessários ao termo |
| `FERIADOS_INSTITUCIONAIS` | Datas `AAAA-MM-DD`, separadas por vírgula, para a antecedência em dias úteis |
| `LIMITE_IMAGEM_MB`, `LIMITE_PDF_MB` | Limites de upload; padrões de 3 e 5 MB |

Mantenha os domínios acadêmicos reais e confira os cursos, PPCs, modalidades, jornadas e requisitos com a administração. O estudante escolhe um curso ativo de Bagé; a instituição é fixada pelo servidor. O preenchimento de 100% do perfil não confirma e-mail, matrícula ou documentos nem aprova a empresa.

O cookie da sessão dura oito horas. O formulário de login não utiliza cache e renova a página quando ela é restaurada pelo histórico do navegador. Se um formulário antigo perder sua confirmação de segurança, a tentativa é recusada e a tela de login apresenta um novo formulário, preservando somente o e-mail. Digite a senha novamente. Essa situação não significa que a conta deixou de ser administradora.

O StartIF utiliza `startif.sid`, separado do cookie padrão de outros projetos Express. Ao atualizar uma versão que usava o cookie antigo, entre novamente uma vez. Se executar duas cópias do StartIF em portas diferentes no mesmo hostname, configure `SESSION_COOKIE_NAME` distinto em cada uma. Abas do mesmo perfil de navegador continuam compartilhando a conta da mesma instalação; use perfis de navegador separados para testar usuários simultâneos. Não altere `SESSION_SECRET` entre reinícios se precisar preservar as sessões.

## Google

O login tradicional permanece disponível sem configurar Google. Para habilitar cadastro/login Google, crie um cliente OAuth do tipo aplicação web no Google Cloud Console, configure o consentimento e os usuários de teste quando o aplicativo estiver restrito. Solicite somente `openid`, `email` e `profile`.

```dotenv
GOOGLE_CLIENT_ID=CLIENTE.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=SEGREDO-DO-CLIENTE
GOOGLE_CALLBACK_URL=http://localhost:3001/auth/google/callback
```

Adicione exatamente `http://localhost:3001/auth/google/callback` aos URIs de redirecionamento autorizados. Na hospedagem, configure `URL_BASE=https://SEU-DOMINIO` e `GOOGLE_CALLBACK_URL=https://SEU-DOMINIO/auth/google/callback`, autorizando esse mesmo callback no mesmo cliente Google. Se o Console solicitar origens JavaScript, informe a origem sem caminho. Não mantenha `localhost` no callback da implantação.

O servidor valida a identidade e utiliza `sub`, state, nonce e PKCE. O cadastro público permite somente estudante e empresa, exige os dados complementares e não associa automaticamente uma conta local pelo mesmo e-mail. Identidades Google já vinculadas são preservadas. Conta somente Google não recebe senha artificial; a recuperação local não altera a senha da Conta Google. Consulte a [documentação oficial](https://developers.google.com/identity/openid-connect/openid-connect).

## SMTP e acesso por e-mail

Configure um provedor SMTP autorizado:

```dotenv
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=CONTA-DE-ENVIO
SMTP_PASS=CREDENCIAL-AUTORIZADA-PELO-PROVEDOR
EMAIL_FROM=StartIF <CONTA-DE-ENVIO>
URL_BASE=http://localhost:3001
```

Em 587, `SMTP_SECURE=false` utiliza a negociação STARTTLS do transporte. Em 465, utilize `SMTP_SECURE=true` para TLS implícito, conforme o provedor. Para Gmail, utilize a credencial de aplicativo quando permitida pela política da conta; não use o segredo OAuth do login Google como senha SMTP.

A confirmação de e-mail e a recuperação de senha tentam enviar imediatamente pelo fluxo do site, independentemente da preferência de avisos. Alunos e empresas ficam com sessão restrita até confirmar o endereço, inclusive quando usam Google. A confirmação não substitui aprovação empresarial ou validação acadêmica. Falha/ausência de SMTP mantém a conta pendente, permite novo envio após o intervalo e não impede o acesso administrativo. O servidor pode iniciar sem SMTP ou Google, mas esses fluxos precisam da configuração externa para serem concluídos.

`VERIFICACAO_EMAIL_VALIDADE_MINUTOS` e `VERIFICACAO_EMAIL_REENVIO_SEGUNDOS` controlam validade/reenvio (30 minutos e 60 segundos). A recuperação usa tokens separados, hashes, CSRF, limites por IP/e-mail e invalidação das sessões após redefinir; os parâmetros estão no exemplo de ambiente. Não há TTL que exclua a conta pela expiração de um link.

`ESOCKET` com certificado autoassinado indica falha na confiança TLS; confira certificados e inspeção de rede com o responsável pelo ambiente, sem desativar sua validação. `ETIMEDOUT` pode indicar bloqueio de porta/rede. Uma mensagem aceita pelo SMTP não comprova entrega, leitura ou confirmação pelo usuário. Verifique o recebimento real em destinatário autorizado.

## Rotinas de operação

| Comando | Finalidade |
| --- | --- |
| `npm start` | Conectar ao banco, garantir Bagé e iniciar o servidor |
| `npm run criar-admin` | Criar a primeira conta administrativa |
| `npm run inicializar:instituicao` | Garantir Bagé e o cadastro institucional inicial |
| `npm run atualizar-prazos` | Fechar vagas e marcar convênios vencidos, criando lembretes |
| `npm run notificacoes:processar` | Processar a fila persistente de e-mails |

Agende `notificacoes:processar` periodicamente (por exemplo, a cada minuto) e `atualizar-prazos` diariamente no agendador da hospedagem. Novas vagas, candidaturas, termos, convênios e avisos institucionais preservam notificações internas; a entrega externa comum respeita a preferência e depende do processamento da fila, com prevenção de duplicidade e tentativas limitadas. Após configurar SMTP, é possível retomar os avisos anteriormente não configurados com `npm run notificacoes:processar -- --retomar-nao-configurados`.

Alternativas HTTP para agendadores: `GET /api/rotinas/notificacoes` e `GET /api/rotinas/atualizar-prazos`. Envie `Authorization: Bearer SEU-CRON-SECRET` ou o cabeçalho `x-cron-secret`. O primeiro exige `CRON_SECRET`; a atualização de prazos também aceita `SEGREDO_ROTINA_PRAZOS`. Não coloque segredos em query string. Mantenha os comandos em CLI se não configurar a alternativa HTTP.

O `vercel.json` agenda somente a atualização de prazos às 06:00 UTC; configure separadamente o processamento de e-mails, respeitando os limites do plano. Render não importa esse agendamento automaticamente.

## Arquivos e migrações

Faça backup do banco e de `uploads/` antes de migrações. Não execute migrações sem necessidade em uma base já atualizada. Use primeiro a simulação e confira seus resultados.

| Comandos | Necessidade |
| --- | --- |
| `migrar:simular` / `migrar` | Estruturas legadas de endereços, status, documentos e históricos |
| `migrar:bage:simular -- --vinculos` / `migrar:bage -- --vinculos` | Regularizar somente vínculos institucionais comprovados; relatar ambiguidades |
| `migrar:bage:simular` / `migrar:bage` | Conversão ampla da base antiga; exige revisão administrativa dos efeitos |
| `migrar:canais:simular` / `migrar:canais` | Preservar histórico e retirar campos de canais descontinuados em bases antigas |
| `migrar:arquivos:simular` / `migrar:arquivos` | Converter referências locais existentes para GridFS |

Execute os nomes acima com `npm run`. As migrações continuam disponíveis porque a base existente pode conter estruturas antigas; nenhuma é aplicada automaticamente ao iniciar o servidor. Não há rotina de exclusão do histórico do banco nesta entrega.

Para arquivos copiados de outra instalação, mantenha os nomes e subpastas originais em `uploads/empresas`, `uploads/estudantes`, `uploads/vagas`, `uploads/documentos` e `uploads/curriculos`, configure a mesma base em `MONGODB_URI` e execute:

```bash
npm run migrar:arquivos:simular -- --remapear-uploads
npm run migrar:arquivos -- --remapear-uploads
```

Aplique somente após conferir a simulação. O remapeamento procura o mesmo caminho relativo nos uploads atuais, sem procurar arquivos em diretórios arbitrários. O relatório distingue elegíveis/convertidos, ausentes, ignorados com motivo, falhas e conflitos; código de saída 2 indica pendências. `ausentes: []` não comprova que os ignorados foram encontrados. As cópias locais são preservadas. Sem o original ou backup, o arquivo precisa ser recuperado ou reenviado pela tela autorizada.

Reinicie com `UPLOAD_STORAGE=mongo` para novos envios. O conteúdo no GridFS fica na mesma base, acessível pelas rotas que conferem as permissões. No modo local, copiar o código não compartilha o disco nem corrige caminhos antigos. Não publique `uploads/` como pasta estática nem remova as cópias antes de verificar migração e backup.

## Modo de gravação

O modo de gravação permanece disponível e é desativado por padrão. Para ativá-lo, configure `MODO_GRAVACAO=true` no `.env` e reinicie o servidor. Para voltar às regras normais, use `MODO_GRAVACAO=false` e reinicie. Escolha explicitamente uma base separada em `MONGODB_URI`: ativar o modo não troca o banco nem cria dados fictícios.

Quando ativo, flexibiliza prazos de vagas, vigência de convênios aprovados, período acadêmico mínimo, frequência de 30 dias, antecedência do termo, previsão de conclusão, duração, abrangência temporal do seguro, efeitos dos aditivos, início previsto e carga mínima para encerramento. O domínio reservado `gravacao.example.test` é aceito no cadastro estudantil somente nesse modo; não é um destino real de e-mail. As rotinas continuam criando lembretes, mas não fecham vagas nem marcam convênios como vencidos. Configure o mesmo ambiente nos processos agendados.

O modo não dispensa sessão, confirmação de e-mail, aprovação da empresa, permissões, CSRF, vínculos, documentos exigidos, valores de cobertura ou datas válidas e ordenadas. Assinaturas, nascimento e ingresso efetivo continuam sem aceitar datas futuras. Processos e execuções registram tecnicamente o uso do modo; as páginas não exibem indicadores de gravação. Vagas já fechadas e convênios vencidos não são reativados automaticamente.

## Regras e responsabilidades

As regras acadêmicas e temporais são aplicadas no servidor, inclusive em requisições diretas. Prazo de vaga e vigência do convênio consideram o dia institucional. Assinaturas, nascimento e ingresso efetivo não aceitam futuro; datas previstas podem ser futuras, mantendo ordem e demais requisitos.

O rascunho do termo pode aguardar os dados do seguro. `INSTITUICAO` é preenchido pela administração na modalidade permitida; `CONCEDENTE`, pela empresa vinculada. O aluno não pode preencher os dados nem anexar a apólice desses responsáveis. Aprovação e início exigem os dados e documentos pertinentes; a cobertura deve abranger a vigência do estágio. Alterações aprovadas seguem o aditivo/revalidação, preservando versões.

Envios de documentos têm autoria, estado e análise institucional. O encerramento considera a versão atual aprovada: para obrigatório, relatório final e ficha de avaliação; para não obrigatório, termo de realização; na rescisão, termo de rescisão e relatório de encerramento. Avaliações exigem processo elegível encerrado/rescindido, notas de 0,5 a 5 em passos de 0,5 e edição somente pelo autor. Perfil completo, aprovação documental e situação do estágio são estados diferentes.

Os regulamentos, PPCs, autorizações de exceção, CNPJ e representantes devem ser conferidos pela instituição. Os PDFs enviados e os metadados de signatários não comprovam automaticamente a autenticidade de uma assinatura. O sistema não integra verificação criptográfica de PDFs, antivírus ou consulta ao sistema acadêmico. As fontes e limites de conferência constam em [fontes institucionais](docs/FONTES_INSTITUCIONAIS.md) e [matriz de requisitos](docs/MATRIZ_REQUISITOS.md).

## Implantação e estrutura

No Render ou servidor Node.js, use `npm ci` no build e `npm start` na execução. Configure `NODE_ENV=production`, segredo estável, URL HTTPS, MongoDB acessível, armazenamento persistente e callbacks corretos. Na Vercel, a entrada é `api/index.js`; views, public e fontes dos PDFs fazem parte do bundle. Armazenamento em disco efêmero não preserva novos uploads: utilize GridFS ou um disco persistente configurado.

Planos gratuitos do Render bloqueiam conexões SMTP nas portas 25, 465 e 587; confira as [limitações atuais do provedor](https://render.com/docs/free). O transporte existente exige uma hospedagem/provedor que permita a conexão SMTP escolhida. Não há integração de envio por API HTTP nesta base.

`routes` define endpoints/permissões; `controllers`, as ações; `services`, processos compartilhados; `models`, schemas; `utils`, regras auxiliares; `middlewares`, proteções; `views`, templates; `public`, CSS/JavaScript/imagens; `config`, banco/uploads; `scripts`, operação/migrações. Mantenha `assets/fonts/` e sua licença: as fontes são usadas nos relatórios PDF.

Temas e componentes acessíveis são compartilhados. VLibras depende do serviço externo e da rede; sua indisponibilidade não deve interromper os formulários. As páginas sensíveis de recuperação não carregam serviços externos. Instalação não confirma a operação real de Google, SMTP ou VLibras: valide essas integrações no domínio e na rede da implantação.
