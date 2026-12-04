import 'dotenv/config';

import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { basename, isAbsolute, relative, resolve } from 'node:path';

import mongoose, { conectarBanco } from '../config/conexao.js';
import { caminhoPertenceAPasta, pastaUpload } from '../utils/arquivos.js';

const simular = process.argv.includes('--simular');
const remapearUploads = process.argv.includes('--remapear-uploads');
const pastas = ['empresas', 'estudantes', 'vagas', 'documentos', 'curriculos'];
const relatorio = {
  simular,
  remapearUploads,
  convertidos: 0,
  remapeados: 0,
  remapeamentos: [],
  ausentes: [],
  ignorados: 0,
  detalhesIgnorados: [],
  conflitos: [],
  falhas: []
};

function caminhos(obj, prefixo = '') {
  const resultado = [];
  for (const [key, value] of Object.entries(obj || {})) {
    const campo = prefixo ? prefixo + '.' + key : key;
    if (key === 'caminho' && typeof value === 'string') resultado.push([campo, value]);
    else if (
      value &&
      typeof value === 'object' &&
      !(value instanceof Date) &&
      !(value instanceof mongoose.Types.ObjectId)
    )
      resultado.push(...caminhos(value, campo));
  }
  return resultado;
}

function localizarUpload(caminho) {
  const normalizado = caminho.replaceAll('\\', '/');
  const partes = normalizado.split('/');
  if (
    normalizado.includes('\0') ||
    partes.some((parte) => parte === '..' || parte === '.')
  )
    return null;

  const pastaAtual = pastas.find((pasta) => caminhoPertenceAPasta(caminho, pasta));
  if (pastaAtual)
    return { pasta: pastaAtual, caminho: resolve(caminho), remapeado: false };

  if (!remapearUploads || !/^(?:\/(?!\/)|[a-z]:\/)/i.test(normalizado)) return null;
  const indice = partes.lastIndexOf('uploads');
  const pasta = partes[indice + 1];
  const arquivo = partes.slice(indice + 2);
  if (
    indice < 0 ||
    !pastas.includes(pasta) ||
    !arquivo.length ||
    arquivo.some((parte) => !parte || /[<>:"|?*\x00-\x1f]/.test(parte))
  )
    return null;

  const destino = resolve(pastaUpload(pasta), ...arquivo);
  return caminhoPertenceAPasta(destino, pasta)
    ? { pasta, caminho: destino, remapeado: true }
    : null;
}

async function conferirArquivo(upload) {
  const [pastaReal, arquivoReal] = await Promise.all([
    realpath(pastaUpload(upload.pasta)),
    realpath(upload.caminho)
  ]);
  const relativo = relative(pastaReal, arquivoReal);
  if (!relativo || relativo.startsWith('..') || isAbsolute(relativo)) return null;
  return (await stat(arquivoReal)).isFile() ? arquivoReal : null;
}

function ignorar(referencia, motivo) {
  relatorio.ignorados++;
  relatorio.detalhesIgnorados.push({ ...referencia, motivo });
}

try {
  await conectarBanco({ somenteLeitura: simular });
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'arquivosStartif'
  });
  for (const colecao of [
    'empresas',
    'estudantes',
    'vagas',
    'convenios',
    'termocompromissos'
  ]) {
    for await (const registro of mongoose.connection.collection(colecao).find({})) {
      for (const [campo, caminho] of caminhos(registro)) {
        if (caminho.startsWith('gridfs:')) continue;
        const referencia = { colecao, id: String(registro._id), campo, caminho };
        const upload = localizarUpload(caminho);
        if (!upload) {
          ignorar(
            referencia,
            'Caminho fora dos uploads atuais ou inválido. Para cópias de outra instalação, confira --remapear-uploads.'
          );
          continue;
        }

        let arquivoLocal;
        try {
          arquivoLocal = await conferirArquivo(upload);
        } catch (erro) {
          const detalhe = { ...referencia, procuradoEm: upload.caminho };
          if (['ENOENT', 'ENOTDIR'].includes(erro.code)) relatorio.ausentes.push(detalhe);
          else relatorio.falhas.push({ ...detalhe, codigo: erro.code || 'LEITURA' });
          continue;
        }
        if (!arquivoLocal) {
          ignorar(
            referencia,
            'O destino não é um arquivo regular dentro da pasta permitida.'
          );
          continue;
        }

        if (!simular) {
          const origem = `${colecao}:${registro._id}:${campo}:${caminho}`;
          let arquivoNovo;
          try {
            let arquivo = await bucket.find({ 'metadata.origem': origem }).next();
            if (!arquivo) {
              const stream = bucket.openUploadStream(basename(arquivoLocal), {
                metadata: { pasta: upload.pasta, origem }
              });
              arquivoNovo = stream.id;
              try {
                await pipeline(createReadStream(arquivoLocal), stream);
              } catch (erro) {
                await bucket.delete(arquivoNovo).catch(() => {});
                throw erro;
              }
              arquivo = { _id: stream.id };
            }
            const destino = `gridfs:${upload.pasta}:${arquivo._id}`;
            const colecaoAtual = mongoose.connection.collection(colecao);
            const atualizacao = await colecaoAtual.updateOne(
              { _id: registro._id, [campo]: caminho },
              { $set: { [campo]: destino } }
            );
            if (!atualizacao.matchedCount) {
              relatorio.conflitos.push(referencia);
              if (
                arquivoNovo &&
                !(await colecaoAtual.findOne({ _id: registro._id, [campo]: destino }))
              )
                await bucket.delete(arquivoNovo).catch(() => {});
              continue;
            }
          } catch (erro) {
            relatorio.falhas.push({ ...referencia, codigo: erro.code || 'MIGRACAO' });
            continue;
          }
        }

        relatorio.convertidos++;
        if (upload.remapeado) {
          relatorio.remapeados++;
          relatorio.remapeamentos.push({ ...referencia, encontradoEm: arquivoLocal });
        }
      }
    }
  }
  console.log(JSON.stringify(relatorio, null, 2));
  if (
    relatorio.ausentes.length ||
    relatorio.ignorados ||
    relatorio.conflitos.length ||
    relatorio.falhas.length
  )
    process.exitCode = 2;
} finally {
  await mongoose.disconnect();
}
