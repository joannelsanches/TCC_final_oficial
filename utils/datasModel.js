import { dataValida, erroDataCivil } from './datas.js';

export function aplicarDatasCivis(schema, campos) {
  for (const [campo, opcoes] of Object.entries(campos)) {
    const caminho = schema.path(campo);
    if (!caminho) throw new Error(`Campo de data inexistente: ${campo}`);
    caminho.options.dataCivil = opcoes;
    caminho.set(function (valor) {
      if (valor === '' || valor === null || valor === undefined) return undefined;
      if (!dataValida(valor))
        throw new Error(`${opcoes.rotulo} deve ser uma data válida.`);
      const data = valor instanceof Date ? valor : new Date(valor);
      if (this?.$__) {
        const erro = erroDataCivil(data, opcoes);
        if (erro) throw new Error(erro);
      }
      return data;
    });
    caminho.validate({
      validator(valor) {
        if (this.isNew === false && this.isModified && !this.isModified(campo))
          return true;
        return !erroDataCivil(valor, { ...opcoes, opcional: true });
      },
      message: opcoes.naoFutura
        ? `${opcoes.rotulo} não pode estar no futuro.`
        : `${opcoes.rotulo} deve ser uma data válida.`
    });
  }
}

export function validarAtualizacoesDeDatas(schema) {
  schema.pre(
    ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'],
    function () {
      if (Array.isArray(this.getUpdate()))
        throw new Error('Utilize campos explícitos para atualizar datas.');
      this.setOptions({ runValidators: true, context: 'query' });
    }
  );
}

export function aplicarOrdemDatas(schema, pares) {
  schema.options.paresDatasCivis = pares;
  schema.pre('validate', function () {
    for (const [inicio, fim, mensagem, permiteIgual = false] of pares) {
      if (!this.isNew && !this.isModified(inicio) && !this.isModified(fim)) continue;
      const a = this.get(inicio),
        b = this.get(fim);
      if (dataValida(a) && dataValida(b) && (permiteIgual ? b < a : b <= a))
        this.invalidate(fim, mensagem);
    }
  });
}
