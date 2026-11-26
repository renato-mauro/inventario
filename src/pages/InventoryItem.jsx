import { useCallback, useEffect, useRef, useState } from 'react';
import { Back, Icon, TextForm } from '../components/forms.jsx';
import { QuantityInput } from '../components/QuantityInput.jsx';
import { alterarQuantidade, removerPatrimonio, salvarPatrimonio } from '../services/inventory.js';

import BarcodeScanner from '../components/BarcodeScanner.jsx';

export function InventoryItem({ item, local, tipo, confirm }) {
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const audio = useRef(null);
  const full = item.patrimonios.length >= item.quantidade;
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    if (full) close();
  }, [full, close]);
  useEffect(() => () => { if (audio.current) void audio.current.close().catch(() => {}); }, []);

  const read = useCallback((codigo) => salvarPatrimonio(item.id, codigo), [item.id]);
  const success = useCallback(({ codigo, completo }) => {
    setFeedback({ ok: true, text: `Patrimônio ${codigo} salvo.${completo ? ' Limite atingido.' : ''}` });
    const context = audio.current;
    if (context?.state === 'running') {
      const tone = context.createOscillator();
      const volume = context.createGain();
      volume.gain.value = 0.07;
      tone.frequency.value = 760;
      tone.connect(volume).connect(context.destination);
      tone.start();
      tone.stop(context.currentTime + 0.12);
      tone.onended = () => { tone.disconnect(); volume.disconnect(); };
    }
  }, []);
  const failure = useCallback((text) => setFeedback({ ok: false, text }), []);

  function start() {
    setFeedback(null);
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) {
        audio.current ??= new Audio();
        void audio.current.resume().catch(() => {});
      }
    } catch {
      // A confirmação visual sempre fica disponível.
    }
    setOpen(true);
  }

  return <>
    <Back to={`#/local/${local.id}`}>Voltar ao local</Back>
    <section className="hero">
      <div className="hero-label"><Icon name="geo-alt" /> {local.nome}</div>
      <h1>{tipo.nome}</h1>
      <p>{item.patrimonios.length} de {item.quantidade} unidade(s) com patrimônio</p>
    </section>
    <section className="panel">
      <QuantityInput quantity={item.quantidade} minimum={item.patrimonios.length}
        onSave={(value, relative) => alterarQuantidade(item.id, value, relative)} />
    </section>
    <section className="panel">
      <h2 className="h5">Números patrimoniais</h2>
      {full ? <p>Todos os patrimônios previstos foram registrados.</p> : <>
        <TextForm label="Número patrimonial" submit="Adicionar patrimônio" onSave={async (valor) => success(await read(valor))} />
        {!open && <button className="btn btn-outline-primary" onClick={start}><Icon name="upc-scan" /> Abrir câmera</button>}
      </>}
      {open && <BarcodeScanner onRead={read} onSuccess={success} onError={failure} onClose={close} />}
      {feedback && <p className={`mt-3 ${feedback.ok ? 'text-success' : 'text-danger'}`}
        role={feedback.ok ? 'status' : 'alert'}>{feedback.text}</p>}
      {!item.patrimonios.length && <p className="empty">Nenhum patrimônio registrado.</p>}
      {item.patrimonios.map((codigo) => <article className="record" key={codigo}>
        <div className="record-main code">{codigo}</div>
        <div className="actions">
          <button className="btn btn-outline-secondary" onClick={() => setEditing(codigo)}>Corrigir</button>
          <button className="btn btn-outline-danger" onClick={() => confirm(`Remover o patrimônio “${codigo}”?`,
            () => removerPatrimonio(item.id, codigo))}>Remover</button>
        </div>
        {editing === codigo && <TextForm label="Corrigir número patrimonial" initial={codigo} submit="Salvar patrimônio"
          cancel={() => setEditing(null)} onSave={async (valor) => {
            success(await salvarPatrimonio(item.id, valor, codigo));
            setEditing(null);
          }} />}
      </article>)}
    </section>
  </>;
}
