import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './style.css';
import { App } from './App.jsx';

let prompt;
const captureInstall = (event) => {
  event.preventDefault();
  prompt = event;
};
window.addEventListener('beforeinstallprompt', captureInstall, { once: true });

function Root() {
  return <App initialInstall={prompt} />;
}

createRoot(document.getElementById('root')).render(<Root />);
