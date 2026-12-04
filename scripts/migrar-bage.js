import 'dotenv/config';

import mongoose, { conectarBanco } from '../config/conexao.js';
import { migrarBage, regularizarVinculosBage } from '../services/migracaoBage.js';
const simular = process.argv.includes('--simular');
try {
  await conectarBanco({ somenteLeitura: simular });
  const executar = process.argv.includes('--vinculos')
    ? regularizarVinculosBage
    : migrarBage;
  const relatorio = await executar({ simular });
  console.log(JSON.stringify(relatorio, null, 2));
  if (relatorio.bloqueios?.length) process.exitCode = 1;
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
