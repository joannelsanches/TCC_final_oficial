import mongoose from '../config/conexao.js';

const schema = new mongoose.Schema({
  _id: String,
  tentativas: { type: Number, default: 0 },
  expiraEm: { type: Date, required: true }
});
schema.index({ expiraEm: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('LimiteRecuperacao', schema);
