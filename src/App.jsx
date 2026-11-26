import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { ConfirmDialog, Icon } from './components/forms.jsx';
import { InstallationGuide, InstallationHelp } from './components/InstallationGuide.jsx';
import { Home, Location, ObjectTypes } from './pages/Catalog.jsx';
import { InventoryItem } from './pages/InventoryItem.jsx';
import { DataManagement } from './pages/DataManagement.jsx';
import { consultarInventario } from './services/backup.js';
import { hasCompletedInstallGuide, mobilePlatform, rememberInstallGuide } from './services/installation.js';

async function readInventory() {
  try {
    return await consultarInventario();
  } catch {
    return null;
  }
}

export function App({ initialInstall }) {
  const [route, setRoute] = useState(window.location.hash || '#/');
  const [platform] = useState(() => mobilePlatform(navigator));
  const [standalone] = useState(() => navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches);
  const [guideCompleted, setGuideCompleted] = useState(hasCompletedInstallGuide);
  const [installPrompt, setInstallPrompt] = useState(initialInstall);
  const [confirming, setConfirming] = useState(null);
  const [updateError, setUpdateError] = useState('');
  const [offlineError, setOfflineError] = useState(false);
  const persistenceRequested = useRef(false);
  const reloadRequested = useRef(false);
  const updateActivated = useRef(false);
  const main = useRef(null);
  const data = useLiveQuery(readInventory);
  const hasInventory = Boolean(data?.locais.length || data?.itens.length || data?.tipos.some((tipo) => !tipo.preCadastrado));
  const { offlineReady: [offlineReady], needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    onNeedReload: () => {
      updateActivated.current = true;
      if (reloadRequested.current) window.location.reload();
    },
    onRegisterError: () => setOfflineError(true),
  });

  const finishInstallGuide = useCallback(() => {
    rememberInstallGuide();
    setGuideCompleted(true);
  }, []);

  useEffect(() => {
    const navigate = () => {
      setRoute(window.location.hash || '#/');
      setConfirming(null);
      window.scrollTo(0, 0);
      main.current?.focus();
    };
    const install = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const installed = () => {
      setInstallPrompt(null);
      finishInstallGuide();
    };
    window.addEventListener('hashchange', navigate);
    window.addEventListener('beforeinstallprompt', install);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('beforeinstallprompt', install);
      window.removeEventListener('appinstalled', installed);
    };
  }, [finishInstallGuide]);

  useEffect(() => {
    if (platform && hasInventory && !guideCompleted) finishInstallGuide();
  }, [platform, hasInventory, guideCompleted, finishInstallGuide]);

  useEffect(() => {
    if (data?.locais.length && !persistenceRequested.current && navigator.storage?.persist) {
      persistenceRequested.current = true;
      void navigator.storage.persist().catch(() => {});
    }
  }, [data]);

  async function install() {
    if (!installPrompt) return;
    setInstallPrompt(null);
    try {
      const choice = (await installPrompt.prompt()) ?? (await installPrompt.userChoice);
      if (choice?.outcome === 'accepted') finishInstallGuide();
    } catch {
      // As instruções manuais continuam disponíveis na tela inicial.
    }
  }

  function confirm(prompt, onConfirm) {
    setConfirming({ prompt, onConfirm });
  }

  const [, page, id] = route.split('/');
  const showInstallGuide = page === '' && !!data && !!platform && !standalone && !guideCompleted && !hasInventory;
  let content = <p role="status">Abrindo inventário…</p>;
  if (data === null) content = <p role="alert">Não foi possível acessar o banco de dados local. Verifique as configurações de armazenamento do navegador e recarregue a página.</p>;
  if (data) {
    const item = page === 'item' ? data.itens.find((record) => record.id === id) : null;
    const local = data.locais.find((record) => record.id === (item?.localId ?? id));
    const tipo = item && data.tipos.find((record) => record.id === item.tipoId);
    if (showInstallGuide) content = <InstallationGuide platform={platform} installReady={!!installPrompt}
      onInstall={install} onContinue={() => {
        finishInstallGuide();
        main.current?.focus();
      }} />;
    else if (page === '') content = <Home data={data} confirm={confirm}
      installationHelp={!standalone && <InstallationHelp platform={platform} installReady={!!installPrompt} onInstall={install} />} />;
    else if (page === 'dados') content = <DataManagement confirm={confirm} />;
    else if (page === 'local' && local) content = <Location data={data} local={local} confirm={confirm} />;
    else if (page === 'tipos' && local) content = <ObjectTypes data={data} local={local} confirm={confirm} />;
    else if (page === 'item' && item && local && tipo) content = <InventoryItem item={item} local={local} tipo={tipo} confirm={confirm} />;
    else content = <section className="panel"><h1 className="h4">Registro indisponível</h1><a href="#/">Voltar aos locais</a></section>;
  }

  return <>
    <a href="#conteudo" className="visually-hidden-focusable" onClick={(event) => {
      event.preventDefault();
      main.current?.focus();
    }}>Ir para o conteúdo</a>
    <header className="topbar">
      <div className="shell topbar-inner">
        <a className="brand" href="#/"><span className="brand-icon"><Icon name="box-seam" /></span> Inventário Patrimonial</a>
        {!showInstallGuide && <nav aria-label="Navegação principal">
          <a href="#/" aria-current={page === 'dados' ? undefined : 'location'}>Locais</a>
          <a href="#/dados" aria-current={page === 'dados' ? 'page' : undefined}>Dados</a>
        </nav>}
      </div>
    </header>
    <main className="shell main" id="conteudo" ref={main} tabIndex={-1}>
      {offlineError && <p className="notice" role="alert">Não foi possível preparar o uso offline. Recarregue com conexão para tentar novamente.</p>}
      {offlineReady && !needRefresh && <p className="status-note" role="status"><Icon name="check-circle" /> Aplicativo pronto para uso offline.</p>}
      {needRefresh && <div className="notice">
        <p role="status">Uma atualização está disponível. Termine as alterações antes de atualizar.</p>
        <button className="btn btn-outline-primary" onClick={() => confirm('Recarregar a página para aplicar a atualização?', async () => {
          reloadRequested.current = true;
          try {
            if (updateActivated.current) window.location.reload();
            else await updateServiceWorker(true);
          } catch {
            reloadRequested.current = false;
            setUpdateError('Não foi possível atualizar. Tente novamente.');
          }
        })}>Atualizar aplicativo</button>
        {updateError && <p role="alert">{updateError}</p>}
      </div>}
      <div key={route}>{content}</div>
    </main>
    {confirming && <ConfirmDialog {...confirming} onClose={() => setConfirming(null)} />}
  </>;
}
