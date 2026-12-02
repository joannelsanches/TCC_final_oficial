# Operação e implantação

## Banco, sessões e arquivos

Use MongoDB com replica set ou Atlas e usuário com permissões restritas à base da aplicação. Mantenha backup do banco e dos arquivos antes de qualquer migração. Sessões são persistidas em `sessoes`, com índice de expiração, e usam cookie HTTP-only e SameSite Lax. Requisições que alteram dados continuam protegidas por CSRF.

`UPLOAD_STORAGE=local` mantém arquivos privados em `uploads/`, sem publicação estática direta. Preserve esse diretório em backup e use volume persistente. `UPLOAD_STORAGE=mongo` mantém os arquivos no GridFS da mesma base e é recomendado para a implantação sem disco persistente. Na Vercel, o padrão já é MongoDB. Não publique `uploads/` como diretório estático. Referências locais antigas podem conter caminhos absolutos. Antes de mover a instalação para outra pasta ou servidor, migre os arquivos para GridFS, começando pela simulação. Se o projeto já foi movido, utilize o remapeamento descrito abaixo com os arquivos copiados.

Os downloads existentes conferem usuário, perfil e relação com o processo. Fotos privadas de estudantes são exibidas pelas rotas autorizadas; o avatar usa a foto enviada, depois a foto Google permitida ou iniciais. Limites são definidos por `LIMITE_IMAGEM_MB` e `LIMITE_PDF_MB`. Nome/extensão e tipo permitido são verificados; não há serviço antivírus integrado.

## Atualizar uma base existente

Preserve o `.env` local, faça backup e execute primeiro as simulações. Cada migração tem uma finalidade; não é necessário executar todas para iniciar uma base nova.

| Comando | Finalidade |
|---|---|
| `npm run migrar:simular` / `npm run migrar` | Ajustes do esquema de dados e jornada da versão anterior |
| `npm run migrar:bage:simular -- --vinculos` / `npm run migrar:bage -- --vinculos` | Regularização restrita de referências comprovadas de Bagé; relata ambiguidades sem mudar aprovações, regras ou estados dos processos |
| `npm run migrar:bage:simular` / `npm run migrar:bage` | Conversão ampla da base anterior: consolida Bagé, trata registros fora do escopo e aplica regras dos cursos reconhecidos |
| `npm run migrar:arquivos:simular` / `npm run migrar:arquivos` | Arquivos locais para GridFS, preservando referências necessárias |
| `npm run migrar:canais:simular` / `npm run migrar:canais` | Remoção dos campos e índices do canal descontinuado, com arquivo privado do histórico |

Examine a saída da simulação e revise cursos não reconhecidos antes de aplicar regras. A migração de canais é idempotente e usa transação para arquivar os dados removidos antes da atualização. A migração de arquivos exige acesso aos arquivos originais ou às suas cópias locais conferidas. Nenhuma dessas rotinas deve ser testada pela primeira vez na base de produção.

## Arquivos copiados de outra pasta ou computador

Faça backup do banco e de `uploads/`. Na nova instalação, mantenha a estrutura `uploads/empresas`, `uploads/estudantes`, `uploads/vagas`, `uploads/documentos` e `uploads/curriculos`, com os nomes originais dos arquivos. Configure a mesma base em `MONGODB_URI` e execute na raiz do projeto:

```bash
npm run migrar:arquivos:simular -- --remapear-uploads
npm run migrar:arquivos -- --remapear-uploads
```

Execute o segundo comando somente depois de conferir a simulação. `--remapear-uploads` reconhece caminhos antigos de Linux e Windows e procura a mesma pasta e caminho relativo dentro dos uploads atuais. Por exemplo, `/home/pessoa/StartIF/uploads/empresas/logo.jpg` passa a ser procurado em `uploads/empresas/logo.jpg` da instalação atual. Não há busca por nome em outras pastas nem leitura de arquivos externos por links simbólicos.

O relatório identifica arquivos `convertidos` (elegíveis, na simulação), `remapeados`, `ausentes` com o destino procurado, `ignorados` com motivos, `conflitos` e `falhas`. O código de saída 2 indica pendências. `ausentes: []` não comprova que referências ignoradas foram encontradas. A simulação não grava arquivos, referências ou índices.

A aplicação grava o conteúdo no GridFS e altera somente a referência ainda correspondente ao caminho original. Mantém IDs, metadados, históricos e arquivos locais. Uma nova execução pula referências já migradas. Arquivos ausentes ou recusados mantêm a referência anterior para conferência e recuperação.

Depois, configure `UPLOAD_STORAGE=mongo` no ambiente local e na hospedagem e reinicie a aplicação. Essa configuração afeta novos uploads; a migração trata os anteriores. Sem o arquivo original ou uma cópia, será necessário restaurar o backup ou reenviar pela tela correspondente.

## Rotinas agendadas

`npm run atualizar-prazos` atualiza vencimentos e cria lembretes. `npm run notificacoes:processar` processa a fila persistente. O processamento é limitado por lote e orçamento de tempo; execute-o periodicamente para escoar novas notificações e retentativas.

Com `MODO_GRAVACAO=true`, a rotina mantém os lembretes de documentos, relatórios e convênios próximos do fim, mas não fecha vagas nem marca convênios como vencidos. O resultado informa `modoGravacao`. Agendadores e workers separados precisam receber o mesmo ambiente do servidor. O modo não reabre registros já fechados nem reativa convênios já vencidos: use as transições e aprovações disponíveis nas telas. A fila de e-mail e os controles de sessão, CSRF, OAuth e concorrência continuam com seus prazos normais.

Os endpoints `GET /api/rotinas/atualizar-prazos` e `GET /api/rotinas/notificacoes` exigem segredo via `Authorization: Bearer <segredo>` ou `x-cron-secret`. O primeiro aceita `CRON_SECRET` ou `SEGREDO_ROTINA_PRAZOS`; o segundo exige `CRON_SECRET`. Confirme o caminho em `routes/RotinaRoutes.js` ao configurar o agendador. Não coloque o segredo em query string.

`vercel.json` agenda a rotina de prazos diariamente às 06:00 UTC. Isso não representa processamento contínuo de e-mail. Para entregas mais rápidas, configure um agendamento compatível com o plano de hospedagem ou execute o comando da fila em serviço próprio. Limites de tempo e frequência da hospedagem precisam ser homologados no ambiente escolhido.

## Vercel

A entrada é `api/index.js`, que conecta o banco, garante o registro institucional único e exporta o Express. A execução local usa `index.js`. Não há entrada alternativa necessária. O bundle inclui `views/`, `public/` e `assets/`, inclusive as fontes incorporadas dos relatórios PDF.

Configure na plataforma `NODE_ENV=production`, `MONGODB_URI`, `SESSION_SECRET`, `URL_BASE`, `UPLOAD_STORAGE=mongo`, segredos de rotina e, quando usados, Google e SMTP. Autorize a conexão do ambiente ao MongoDB. Use o domínio HTTPS definitivo para o callback Google. O deploy é uma etapa externa; testes locais da entrada não equivalem à homologação da plataforma.

## Dados institucionais e assinatura

`INSTITUICAO_NOME`, `INSTITUICAO_CNPJ` e `INSTITUICAO_REPRESENTANTE` devem refletir dados confirmados pelo campus. `DOMINIOS_INSTITUCIONAIS` lista os domínios acadêmicos autorizados. `FUSO_HORARIO` usa `America/Sao_Paulo` por padrão; `FERIADOS_INSTITUCIONAIS` aceita datas `AAAA-MM-DD` separadas por vírgulas, conforme calendário confirmado.

O sistema mantém o documento preparado para assinatura separado do assinado devolvido. Upload e registro de datas não certificam autenticidade de assinaturas. As conferências administrativas de matrícula, PPC, calendário, instalações e documentos permanecem obrigatórias nos pontos indicados. Consulte a [matriz de requisitos](MATRIZ_REQUISITOS.md).

## Confirmação de e-mail

Contas de estudantes e empresas sem confirmação ficam restritas até abrir o e-mail e confirmar. O envio ocorre no login, sem depender das rotinas agendadas; contas antigas não são marcadas automaticamente como confirmadas. A configuração SMTP, o Google e os limites de validade/reenvio estão no [README](../README.md). A confirmação não substitui a aprovação institucional.
