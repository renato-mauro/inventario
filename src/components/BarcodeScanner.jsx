import { useEffect, useRef } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { ChecksumException, FormatException, NotFoundException } from '@zxing/library';
import { erroCamera, iniciarScanner } from '../services/scanner.js';

export default function BarcodeScanner({ onRead, onSuccess, onError, onClose }) {
  const video = useRef(null);
  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      onError('A câmera requer HTTPS ou localhost e um navegador compatível.');
      onClose();
      return;
    }
    const reader = new BrowserMultiFormatReader();
    return iniciarScanner({
      video: video.current,
      media: navigator.mediaDevices,
      decode: (stream, element, read) => reader.decodeFromStream(stream, element, (result, error) => {
        if (error instanceof ChecksumException || error instanceof FormatException || error instanceof NotFoundException) return;
        void read(result, error);
      }),
      salvar: onRead,
      sucesso: onSuccess,
      falha: (error, camera) => {
        onError(camera ? erroCamera(error) : error.message);
        if (camera) onClose();
      },
      terminar: onClose,
    });
  }, [onRead, onSuccess, onError, onClose]);

  return <section className="scanner" aria-label="Leitor de código de barras">
    <p>Aponte a câmera para o código de barras da etiqueta.</p>
    <video ref={video} muted playsInline autoPlay aria-label="Imagem da câmera" />
    <button className="btn btn-outline-secondary" onClick={onClose}>Fechar câmera</button>
  </section>;
}
