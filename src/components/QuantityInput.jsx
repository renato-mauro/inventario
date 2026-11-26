import { useState } from 'react';
import { message } from './forms.jsx';

export function QuantityInput({ quantity, minimum, onSave }) {
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(value, relative = false) {
    setBusy(true);
    setError('');
    try {
      await onSave(value, relative);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setDraft(null);
      setBusy(false);
    }
  }

  function commit() {
    if (draft === null || busy) return;
    const value = /^\d+$/.test(draft.trim()) ? Number(draft) : NaN;
    if (value === quantity) setDraft(null);
    else void save(value);
  }

  return <div>
    <label htmlFor="quantity" className="form-label">Quantidade total</label>
    <div className="quantity">
      <button type="button" className="btn btn-outline-primary" aria-label="Diminuir quantidade"
        disabled={busy || quantity <= Math.max(1, minimum)} onClick={() => save(-1, true)}>−</button>
      <input id="quantity" className="form-control" inputMode="numeric" value={draft ?? quantity}
        readOnly={busy} aria-invalid={!!error} aria-describedby={error ? 'quantity-error' : undefined}
        onChange={(event) => { setDraft(event.target.value); setError(''); }} onBlur={commit}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
      <button type="button" className="btn btn-outline-primary" aria-label="Aumentar quantidade"
        disabled={busy || quantity >= Number.MAX_SAFE_INTEGER} onClick={() => save(1, true)}>+</button>
    </div>
    {error && <p id="quantity-error" role="alert" className="text-danger mt-2 mb-0">{error}</p>}
  </div>;
}
