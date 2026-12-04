import Estudante from '../models/Estudante.js';
import Empresa from '../models/Empresa.js';
import { fotoGoogleValida } from './googleAuth.js';

function urlImagem(perfil, arquivo, recurso) {
  if (!arquivo?.caminho) return '';
  const versao = new Date(arquivo.dataEnvio || perfil.updatedAt).getTime();
  const consulta = Number.isFinite(versao) ? `?v=${versao}` : '';
  return `/midia/${recurso}${consulta}`;
}

export async function avatarDoUsuario(usuario) {
  if (!usuario) return {};
  let src = '';
  let nome = usuario.nome;

  if (usuario.tipo === 'ESTUDANTE') {
    const estudante = await Estudante.findOne({ usuario: usuario._id }).select(
      'fotoPerfil updatedAt'
    );
    if (estudante)
      src = urlImagem(
        estudante,
        estudante.fotoPerfil,
        `estudantes/${estudante._id}/foto`
      );
  } else if (usuario.tipo === 'EMPRESA') {
    const empresa = await Empresa.findOne({ usuario: usuario._id }).select(
      'logo nomeFantasia updatedAt'
    );
    if (empresa) {
      nome = empresa.nomeFantasia || nome;
      src = urlImagem(empresa, empresa.logo, `empresas/${empresa._id}/logo`);
    }
  }

  return { src: src || fotoGoogleValida(usuario.google?.foto), nome };
}
