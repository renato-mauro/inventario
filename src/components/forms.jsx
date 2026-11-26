import { useState } from 'react';

export function Icon({ name }) {
  return <i className={`bi bi-${name}`} aria-hidden="true" />;
}

export function TextForm({ label, initial = '', submit, onSave, cancel, required = true }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <form className="field-form" onSubmit={async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onSave(value);
      if (!cancel) setValue('');
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }}>
    <label className="form-label">{label}
      <input className="form-control mt-1" value={value} required={required} disabled={busy}
        onChange={(event) => setValue(event.target.value)} />
    </label>
    <div className="actions">
      <button className="btn btn-primary" disabled={busy}>{submit}</button>
      {cancel && <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={cancel}>Cancelar</button>}
    </div>
    {error && <div role="alert" className="text-danger mt-2">{error}</div>}
  </form>;
}

export function message(error) {
  if (error instanceof Error && error.name === 'Error') return error.message;
  return 'Não foi possível concluir a operação. Verifique o armazenamento do navegador e tente novamente.';
}

export function Search({ label, value, onChange }) {
  return <label className="form-label w-100">{label}
    <input type="search" className="form-control mt-1" value={value} onChange={(event) => onChange(event.target.value)} />
  </label>;
}

export function Back({ to = '#/', children = 'Voltar aos locais' }) {
  return <a className="btn btn-outline-secondary back" href={to}>{children}</a>;
}

export function ConfirmDialog({ prompt, onClose, onConfirm }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <dialog ref={(node) => { if (node && !node.open) node.showModal(); }}
    aria-labelledby="confirm-title" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
    <h2 id="confirm-title" className="h5">Confirmar operação</h2>
    <p>{prompt}</p>
    {error && <p role="alert" className="text-danger">{error}</p>}
    <div className="actions">
      <button autoFocus className="btn btn-outline-secondary" disabled={busy} onClick={onClose}>Cancelar</button>
      <button className="btn btn-danger" disabled={busy} onClick={async () => {
        setBusy(true);
        try {
          await onConfirm();
          onClose();
        } catch (failure) {
          setError(message(failure));
          setBusy(false);
        }
      }}>Confirmar</button>
    </div>
  </dialog>;
}
