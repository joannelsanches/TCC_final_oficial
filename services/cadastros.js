import mongoose from '../config/conexao.js';
import Usuario from '../models/Usuario.js';
import Estudante from '../models/Estudante.js';
import Empresa from '../models/Empresa.js';
import Curso from '../models/Curso.js';
import { campusBageId, validarCampusInformado } from '../utils/campus.js';

export async function criarCadastro(dadosUsuario, dadosPerfil) {
  const ModeloPerfil = { ESTUDANTE: Estudante, EMPRESA: Empresa }[dadosUsuario.tipo];
  if (!ModeloPerfil) throw new Error('Perfil de cadastro inválido.');
  const campus = validarCampusInformado(dadosPerfil.campus);

  let usuario;
  await mongoose.connection.transaction(async (session) => {
    if (
      dadosUsuario.tipo === 'ESTUDANTE' &&
      !(await Curso.exists({
        _id: dadosPerfil.curso,
        ativo: true,
        campus: campusBageId()
      }).session(session))
    )
      throw new Error('Selecione um curso ativo do Campus Bagé.');
    [usuario] = await Usuario.create([dadosUsuario], { session });
    await ModeloPerfil.create([{ ...dadosPerfil, campus, usuario: usuario._id }], {
      session
    });
  });
  return usuario;
}
