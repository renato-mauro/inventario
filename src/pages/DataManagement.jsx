import { useState } from 'react';
import { Back, Icon, message } from '../components/forms.jsx';
import { baixarInventario, lerBackup, restaurarBackup } from '../services/backup.js';

export function DataManagement({ confirm }) {
  const [backup, setBackup] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(operation) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await operation();
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <Back />
    <section className="hero">
      <div className="hero-label"><Icon name="database" /> Arquivos do inventário</div>
      <h1>Dados</h1>
      <p>Baixe um relatório ou guarde uma cópia para restauração.</p>
    </section>
    <p className="notice">O navegador ou o sistema pode apagar os dados locais. Guarde backups JSON fora do aplicativo.</p>
    <section className="panel">
      <h2 className="h5">Exportar inventário</h2>
      <div className="actions">
        {['json', 'csv'].map((format) => <button key={format} className="btn btn-primary" disabled={busy}
          onClick={() => run(async () => {
            await baixarInventario(format);
            setStatus(`Download ${format.toUpperCase()} solicitado ao navegador.`);
          })}><Icon name="download" /> {format === 'json' ? 'Exportar backup JSON' : 'Exportar relatório CSV'}</button>)}
      </div>
    </section>
    <section className="panel">
      <h2 className="h5">Restaurar backup JSON</h2>
      <p>A restauração substitui todo o inventário. Exporte o estado atual antes de continuar.</p>
      <label className="form-label w-100">Arquivo de backup
        <input type="file" className="form-control mt-1" accept=".json,application/json" disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            setBackup(null);
            if (file) void run(async () => setBackup({ file: file.name, data: lerBackup(await file.text()) }));
          }} />
      </label>
      {backup && <div className="import-summary">
        <p><strong>{backup.file}</strong></p>
        <p>{backup.data.locais.length} local(is), {backup.data.tipos.length} tipo(s) e {backup.data.itens.length} item(ns).</p>
        <div className="actions">
          <button className="btn btn-outline-secondary" onClick={() => setBackup(null)}>Descartar seleção</button>
          <button className="btn btn-danger" onClick={() => confirm('Substituir todos os dados atuais pelo backup selecionado?', async () => {
            await restaurarBackup(backup.data);
            setBackup(null);
            setStatus('Backup restaurado.');
          })}>Substituir inventário</button>
        </div>
      </div>}
      {error && <p className="text-danger mt-3" role="alert">{error}</p>}
      {status && <p className="text-success mt-3" role="status">{status}</p>}
    </section>
  </>;
}
