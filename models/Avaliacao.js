import mongoose from '../config/conexao.js';
import { notaValida } from '../utils/avaliacoes.js';

const schema = new mongoose.Schema(
  {
    candidatura: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidatura' },
    estudante: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Estudante',
      required: true
    },
    empresa: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Empresa',
      required: true
    },
    vaga: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vaga',
      required: true
    },
    autor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true
    },
    tipo: {
      type: String,
      enum: ['AVALIACAO_ESTUDANTE', 'AVALIACAO_EMPRESA'],
      required: true
    },
    nota: {
      type: Number,
      min: 0.5,
      max: 5,
      required: true,
      validate: {
        validator: notaValida,
        message: 'A nota deve ser de 0,5 a 5, em intervalos de meia estrela.'
      }
    },
    comentario: {
      type: String,
      required: true,
      trim: true
    },
    data: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true,
    optimisticConcurrency: true
  }
);
schema.index({ estudante: 1, vaga: 1, tipo: 1 }, { unique: true });
export default mongoose.model('Avaliacao', schema);
