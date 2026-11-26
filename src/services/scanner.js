export function erroCamera(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Acesso à câmera negado. Verifique a permissão no navegador.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'Nenhuma câmera compatível encontrada.';
    case 'NotReadableError':
      return 'Não foi possível abrir a câmera. Verifique se ela está em uso.';
    default:
      return 'Não foi possível iniciar a leitura pela câmera.';
  }
}

export function iniciarScanner({ video, media, decode, salvar, sucesso, falha, terminar }) {
  let ativo = true;
  let stream;
  let controles;
  let gravando = false;
  let ultimoCodigo;
  const liberarTracks = (midia) => midia?.getTracks().forEach((track) => {
    if (track.readyState !== 'ended') track.stop();
  });

  function parar() {
    if (!ativo) return;
    ativo = false;
    try {
      controles?.stop();
    } finally {
      liberarTracks(stream);
      if (video.srcObject === stream) video.srcObject = null;
    }
  }

  async function ler(resultado, error) {
    if (!ativo) return;
    if (error) {
      parar();
      falha(error, true);
      return;
    }
    if (gravando || !resultado) return;
    const codigo = resultado.getText().trim();
    if (!codigo || codigo === ultimoCodigo) return;
    ultimoCodigo = codigo;
    gravando = true;
    try {
      const registro = await salvar(codigo);
      if (!ativo) return;
      sucesso(registro);
      if (registro.completo) {
        parar();
        terminar();
      }
    } catch (error) {
      if (ativo) falha(error, false);
    } finally {
      gravando = false;
    }
  }

  async function iniciar() {
    try {
      try {
        stream = await media.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch (error) {
        if (!ativo) return;
        if (!['NotFoundError', 'OverconstrainedError', 'NotReadableError'].includes(error.name)) throw error;
        stream = await media.getUserMedia({ video: true, audio: false });
      }
      if (!ativo) {
        liberarTracks(stream);
        return;
      }
      controles = await decode(stream, video, ler);
      if (!ativo) {
        try {
          controles.stop();
        } finally {
          liberarTracks(stream);
          if (video.srcObject === stream) video.srcObject = null;
        }
      }
    } catch (error) {
      if (ativo) {
        parar();
        falha(error, true);
      }
    }
  }

  void iniciar();
  return parar;
}
