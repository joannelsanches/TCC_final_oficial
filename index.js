import 'dotenv/config';

import app from './app.js';
import { conectarBanco } from './config/conexao.js';
import { modoGravacaoAtivo } from './utils/modoGravacao.js';
import { garantirCampusBage } from './utils/campus.js';

const porta = process.env.PORT || 3001;

try {
  await conectarBanco();
  await garantirCampusBage();
  if (modoGravacaoAtivo())
    console.log(
      'MODO DE GRAVAÇÃO ATIVO: prazos e mínimos acadêmicos flexibilizados. Use uma base separada para demonstração.'
    );
  app.listen(porta, () =>
    console.log(`StartIF disponível em http://localhost:${porta}`)
  );
} catch (erro) {
  console.error('Não foi possível iniciar o StartIF:', erro.message);
  process.exit(1);
}
