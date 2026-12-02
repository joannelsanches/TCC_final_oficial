# StartIF

Sistema de estágios do IFSul — Campus Bagé, com Node.js, Express, EJS e MongoDB.

Use Node.js 22 ou superior. Instale com `npm ci`, configure `MONGODB_URI` (Atlas ou replica set), `SESSION_SECRET`, `URL_BASE` e as variáveis institucionais e de integração do seu ambiente. Execute `npm start`. As instruções de manutenção estão em [docs/OPERACAO.md](docs/OPERACAO.md).

## Imagens e documentos entre instalações

Configure `UPLOAD_STORAGE=mongo` para guardar novos uploads no GridFS. Utilize a mesma base em todas as instalações que devem consultar esses arquivos. O modo local salva referências ao disco da instalação e depende da pasta original.

Se os registros ainda apontam para outra pasta ou computador, preserve o backup e copie os uploads com seus nomes e subpastas originais. Na raiz da nova instalação, confira primeiro:

```bash
npm run migrar:arquivos:simular -- --remapear-uploads
```

Depois da conferência, aplique:

```bash
npm run migrar:arquivos -- --remapear-uploads
```

O remapeamento procura os arquivos somente nos uploads atuais, preserva os registros e os arquivos locais e informa ausências, recusas e conflitos. Reinicie a aplicação com `UPLOAD_STORAGE=mongo` após migrar. Veja os detalhes em [operação](docs/OPERACAO.md#arquivos-copiados-de-outra-pasta-ou-computador).
