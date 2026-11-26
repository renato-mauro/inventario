import { Icon } from './forms.jsx';

const deviceName = { android: 'Android', iphone: 'iPhone', ipad: 'iPad' };

function InstallSteps({ platform }) {
  return platform === 'android' ? (
    <ol className="install-steps">
      <li>Abra esta página no <strong>Chrome</strong> e toque no menu <strong>Mais</strong> (três pontos).</li>
      <li>Selecione <strong>Instalar e criar atalho</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
      <li>Toque em <strong>Instalar</strong> e abra o ícone <strong>Inventário</strong> na tela inicial.</li>
    </ol>
  ) : (
    <ol className="install-steps">
      <li>Abra esta página no <strong>Safari</strong> e toque em <strong>Compartilhar</strong>. Em alguns layouts, essa opção fica no menu da página.</li>
      <li>Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.</li>
      <li>Se aparecer, ative <strong>Abrir como App da Web</strong>. Toque em <strong>Adicionar</strong> e abra o ícone <strong>Inventário</strong>.</li>
    </ol>
  );
}

function InstallButton({ onInstall }) {
  return <button type="button" className="btn btn-primary" onClick={onInstall}>
    <Icon name="download" /> Instalar aplicativo
  </button>;
}

export function InstallationGuide({ platform, installReady, onInstall, onContinue }) {
  return <>
    <section className="hero">
      <h1 className="mb-0">Instalar no {deviceName[platform]}</h1>
    </section>
    <section className="panel">
      <h2 className="h5">Adicionar à tela inicial</h2>
      <InstallSteps platform={platform} />
      <div className="actions">
        {installReady && <InstallButton onInstall={onInstall} />}
        <button type="button" className={`btn ${installReady ? 'btn-outline-primary' : 'btn-primary'}`}
          onClick={onContinue}>Continuar para o inventário</button>
      </div>
    </section>
  </>;
}

export function InstallationHelp({ platform, installReady, onInstall }) {
  return <details className="panel install">
    <summary><Icon name="phone" /> Instalar no celular</summary>
    {platform ? <InstallSteps platform={platform} /> : <>
      <h2 className="h6 mt-3">Android</h2>
      <InstallSteps platform="android" />
      <h2 className="h6">iPhone e iPad</h2>
      <InstallSteps platform="iphone" />
      <p>No computador, procure a opção de instalar no menu do navegador.</p>
    </>}
    {installReady && <InstallButton onInstall={onInstall} />}
  </details>;
}
