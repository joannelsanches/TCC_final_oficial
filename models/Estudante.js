import mongoose from '../config/conexao.js';
import { arquivoImagemSchema, enderecoSchema } from './schemasComuns.js';
import { campusPadrao, validarVinculoCampus } from '../utils/campus.js';
import {
  aplicarDatasCivis,
  aplicarOrdemDatas,
  validarAtualizacoesDeDatas
} from '../utils/datasModel.js';

const schema = new mongoose.Schema(
  {
    usuario: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: true,
      unique: true
    },

    cpf: {
      type: String,
      required: true,
      unique: true
    },

    matricula: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    matriculaRegular: {
      type: Boolean,
      default: false
    },

    dataNascimento: Date,
    dataInicioCurso: Date,
    previsaoConclusaoCurso: Date,
    disciplinasEmCurso: { type: Number, min: 0 },

    telefone: { type: String, trim: true },

    endereco: enderecoSchema,

    curso: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Curso',
      required: true
    },

    campusOrigem: { type: mongoose.Schema.Types.ObjectId, ref: 'Campus' },
    campus: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campus',
      required: true,
      default: campusPadrao,
      validate: {
        validator: validarVinculoCampus,
        message: 'A instituição deve ser o Campus Bagé.'
      }
    },

    semestre: {
      type: Number,
      min: 1,
      max: 20
    },

    turno: {
      type: String,
      enum: ['MANHÃ', 'TARDE', 'NOITE', 'INTEGRAL']
    },

    disponibilidade: {
      type: String,
      trim: true
    },

    competencias: [
      {
        type: String,
        trim: true
      }
    ],

    curriculo: {
      caminho: String,
      nomeOriginal: String,
      mimetype: String,
      dataEnvio: Date
    },

    fotoPerfil: arquivoImagemSchema,

    historicoEstagios: [
      {
        vaga: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Vaga'
        },

        empresa: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Empresa'
        },

        dataInicio: Date,

        dataFim: Date
      }
    ]
  },
  {
    timestamps: true
  }
);

aplicarDatasCivis(schema, {
  dataNascimento: { rotulo: 'A data de nascimento', naoFutura: true },
  dataInicioCurso: { rotulo: 'A data de ingresso no curso', naoFutura: true },
  previsaoConclusaoCurso: { rotulo: 'A previsão de conclusão do curso' }
});
aplicarOrdemDatas(schema, [
  [
    'dataInicioCurso',
    'previsaoConclusaoCurso',
    'A previsão de conclusão não pode ser anterior ao ingresso.',
    true
  ]
]);
validarAtualizacoesDeDatas(schema);
export default mongoose.model('Estudante', schema);
