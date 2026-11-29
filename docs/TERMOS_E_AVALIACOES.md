# Termos, seguro, documentos e avaliações

## Seguro por responsável

O estudante cria o rascunho em **Termos**, informando o orientador e escolhendo o responsável permitido pela modalidade. O seguro pode ficar pendente nessa etapa. O estudante consulta a pendência; os campos da seguradora e o envio da apólice ficam disponíveis exclusivamente para o responsável:

| Valor persistido | Quem preenche e anexa | Onde |
|---|---|---|
| `INSTITUICAO` | Administração | Termos → Ver detalhes → Seguro |
| `CONCEDENTE` | Empresa vinculada ao termo | Termos → Seguro |

A instituição pode assumir somente o estágio obrigatório sem remuneração. Nos demais casos, a concedente é responsável. A regra é validada no servidor; esconder ou alterar campos no navegador não concede acesso.

O formulário recebe seguradora, número da apólice, coberturas MAC e IPA, início/fim da vigência e PDF. Permanecem as coberturas mínimas de R$ 15.000,00 por cobertura, datas válidas e ordenadas e a abrangência da vigência do estágio. `MODO_GRAVACAO` flexibiliza somente a abrangência temporal, conforme a política existente; não dispensa valores, responsável ou documento.

O responsável recebe acesso ao formulário assim que existe o rascunho. Complete o seguro antes do TCE assinado para evitar refazer assinaturas. O envio para análise, a aprovação e o início exigem seguro completo; aprovação e início também exigem os documentos obrigatórios aprovados. Os avisos internos e a fila de e-mail utilizam as preferências existentes.

Corrigir o orientador preserva seguro e apólice. Alterar os dados do seguro antes da aprovação preserva suas condições anteriores e invalida um TCE já anexado, que permanece no histórico; o estudante deve enviar novo TCE assinado. Salvar campos vazios ou inválidos não substitui os dados persistidos.

Depois da aprovação, o responsável usa **Propor atualização do seguro por aditivo**. A proposta e o PDF ficam separados do seguro vigente. O responsável pode corrigir a proposta antes da formalização, preservando a versão anterior. A administração confere a proposta e registra o aditivo assinado, com suas partes, justificativa e conferências. Somente essa ação aplica a proposta e aprova sua apólice. O administrador não substitui diretamente o seguro da empresa pelo formulário de aditivo. Sem proposta, o aditivo preserva o seguro vigente e deve continuar compatível com sua cobertura.

## Documentos e encerramento

O estudante mantém o envio dos documentos iniciais sob sua responsabilidade e do TCE assinado. A apólice só é recebida pelo formulário de seguro do responsável. A administração pode anexar documentos institucionais e de acompanhamento, conforme a etapa.

Após a aprovação do termo e antes da conclusão do estágio, a empresa vinculada também pode enviar relatórios e documentos de encerramento. A administração analisa cada PDF, incluindo o motivo obrigatório de rejeição. O envio pela empresa não aprova o documento.

| Operação | Documentos finais exigidos |
|---|---|
| Encerramento de estágio obrigatório | `RELATORIO_FINAL`, `FICHA_AVALIACAO` |
| Encerramento de estágio não obrigatório | `TERMO_REALIZACAO` |
| Rescisão | `TERMO_RESCISAO`, `RELATORIO_ENCERRAMENTO` |

Cada envio cria uma nova versão com autor, perfil, data e referência à anterior. Uma substituição pendente ou rejeitada impede a conclusão mesmo que a versão anterior estivesse aprovada. Somente a versão atual pode ser analisada. Os participantes autorizados continuam consultando PDFs anteriores e seus motivos de rejeição.

Os anexos exigem sessão, vínculo, permissão por tipo/etapa, CSRF, extensão e MIME PDF, cabeçalho PDF e limite `LIMITE_PDF_MB` (padrão 5 MB). Arquivos recusados ou de uma gravação que falhou são removidos do armazenamento. Anexos já persistidos e versões históricas não são apagados por substituição. O sistema não certifica assinaturas digitais: a conferência institucional do conteúdo continua necessária.

Na administração, cada termo e documento utiliza uma seção recolhida. Abra **Ver detalhes** para acessar seguro, análise, início, encerramento, rescisão e aditivos do registro correspondente. Em erros de formulário, o termo é reaberto e os campos textuais são preservados; por segurança do navegador, selecione novamente o PDF.

## Avaliações

Após encerramento ou rescisão de termo aprovado, estudante e empresa podem avaliar separadamente. As notas aceitas são 0,5; 1; 1,5; 2; 2,5; 3; 3,5; 4; 4,5; 5. As cinco estrelas representam o preenchimento fracionário; as dez opções funcionam por clique, toque ou teclado (Tab e setas).

**Editar avaliação** fica disponível somente para o autor. A edição altera nota e comentário no mesmo registro, preservando autor, tipo, candidatura, estudante, empresa, vaga e data original. `updatedAt` identifica a atualização. O índice único de estudante, vaga e tipo continua impedindo duplicatas. Avaliações recebidas e a consulta administrativa não concedem edição.

## Dados e manutenção

Não é necessária migração destrutiva. Os novos campos de autoria, vínculo de versão, histórico de seguro e proposta são opcionais para registros antigos. Notas inteiras continuam válidas. PDFs anteriores já existentes são preservados; versões apagadas por instalações antigas não podem ser recuperadas por esta atualização. Autoria ausente em documentos antigos aparece como não registrada, sem atribuição inventada.

As permissões compartilhadas estão em `utils/permissoesTermo.js` e `middlewares/termo.js`; seguro em `utils/seguroTermo.js`; documentos em `utils/documentosTermo.js`; notas em `utils/avaliacoes.js`. Os controllers coordenam persistência e avisos, e os templates compartilhados apresentam os mesmos controles aos perfis autorizados.
