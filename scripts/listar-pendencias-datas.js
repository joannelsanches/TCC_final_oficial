import path from 'node:path';
import { realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import mongoose, { conectarBanco } from '../config/conexao.js';
import Estudante from '../models/Estudante.js';
import Curso from '../models/Curso.js';
import Vaga from '../models/Vaga.js';
import Convenio from '../models/Convenio.js';
import Termo from '../models/TermoCompromisso.js';
import { dataValida, diaCivil, erroDataCivil } from '../utils/datas.js';

function camposCivis(schema, prefixo = '') {
  const campos = [];
  schema.eachPath((nome, campo) => {
    const chave = prefixo + nome;
    if (campo.options.dataCivil) campos.push({ chave, opcoes: campo.options.dataCivil });
    if (campo.schema)
      campos.push(
        ...camposCivis(campo.schema, chave + (campo.$isMongooseDocumentArray ? '.*.' : '.'))
      );
  });
  return campos;
}

function visitar(valor, partes, caminho, verificar) {
  if (!partes.length) return verificar(valor, caminho);
  const [parte, ...restante] = partes;
  if (parte === '*') {
    if (Array.isArray(valor))
      valor.forEach((item, i) => visitar(item, restante, caminho + '.' + i, verificar));
  } else visitar(valor?.[parte], restante, caminho ? caminho + '.' + parte : parte, verificar);
}

export async function listarPendenciasDatas({ agora = new Date(), emitir = console.log } = {}) {
  let registros = 0,
    pendencias = 0;
  for (const modelo of [Estudante, Curso, Vaga, Convenio, Termo]) {
    const campos = camposCivis(modelo.schema);
    const projecao = Object.fromEntries(
      campos.map(({ chave }) => [chave.replaceAll('.*.', '.'), 1])
    );
    for await (const registro of modelo.collection.find({}, { projection: projecao })) {
      registros++;
      const registrar = (campo, problema) => {
        pendencias++;
        emitir(
          JSON.stringify({
            modelo: modelo.modelName,
            id: String(registro._id),
            campo,
            problema
          })
        );
      };
      for (const { chave, opcoes } of campos)
        visitar(registro, chave.split('.'), '', (valor, campo) => {
          const erro = erroDataCivil(valor, { ...opcoes, opcional: true, agora });
          if (erro) registrar(campo, erro);
        });
      for (const [inicio, fim, mensagem, permiteIgual] of modelo.schema.options
        .paresDatasCivis || []) {
        const obter = (chave) =>
          chave.split('.').reduce((atual, parte) => atual?.[parte], registro);
        const a = obter(inicio),
          b = obter(fim);
        if (
          dataValida(a) &&
          dataValida(b) &&
          diaCivil(a) &&
          diaCivil(b) &&
          (permiteIgual ? diaCivil(b) < diaCivil(a) : diaCivil(b) <= diaCivil(a))
        )
          registrar(fim, mensagem);
      }
    }
  }
  return { registros, pendencias, somenteLeitura: true };
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  dotenv.config({
    path: path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env'),
    quiet: true
  });
  try {
    await conectarBanco({ somenteLeitura: true });
    console.log(JSON.stringify(await listarPendenciasDatas()));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
