import Campus from '../models/Campus.js';
import mongoose from '../config/conexao.js';
import { CAMPUS_BAGE_ID, NOME_CAMPUS } from './escopoInstitucional.js';
export { CAMPUS_BAGE_ID, NOME_CAMPUS } from './escopoInstitucional.js';

export const campusBageId = () => new mongoose.Types.ObjectId(CAMPUS_BAGE_ID);
export function campusPadrao() {
  return this?.isNew === false ? undefined : campusBageId();
}
export const pertenceABage = (id) => String(id?._id || id || '') === CAMPUS_BAGE_ID;

export function validarCampusInformado(id) {
  if (id !== undefined && id !== null && id !== '' && !pertenceABage(id)) {
    const erro = new Error(`O StartIF atende exclusivamente ao ${NOME_CAMPUS}.`);
    erro.status = 422;
    throw erro;
  }
  return campusBageId();
}

export async function garantirCampusBage({ session } = {}) {
  const atual = await Campus.findById(campusBageId()).session(session || null);
  if (atual?.nome === NOME_CAMPUS && atual.cidade === 'Bagé' && atual.ativo) return atual;
  try {
    return await Campus.findOneAndUpdate(
      { _id: campusBageId() },
      {
        $set: { nome: NOME_CAMPUS, cidade: 'Bagé', ativo: true }
      },
      { upsert: true, new: true, runValidators: true, session }
    );
  } catch (erro) {
    if (erro.code !== 11000) throw erro;
    const concorrente = await Campus.findById(campusBageId()).session(session || null);
    if (
      concorrente?.nome === NOME_CAMPUS &&
      concorrente.cidade === 'Bagé' &&
      concorrente.ativo
    )
      return concorrente;
    throw new Error(
      'Há um registro antigo com o nome institucional de Bagé. Execute npm run migrar:bage:simular -- --vinculos e confira a regularização antes de aplicá-la.'
    );
  }
}

export function validarVinculoCampus(id) {
  if (this.isNew === false && this.isModified && !this.isModified('campus')) return true;
  return pertenceABage(id);
}
