export function modoGravacaoAtivo() {
  return (
    String(process.env.MODO_GRAVACAO || '')
      .trim()
      .toLowerCase() === 'true'
  );
}

export function filtroDePrazo(filtro) {
  return modoGravacaoAtivo() ? {} : filtro;
}

export function emailDeGravacaoPermitido(email) {
  return (
    modoGravacaoAtivo() &&
    /^[^\s@]+@gravacao\.example\.test$/i.test(String(email || ''))
  );
}
