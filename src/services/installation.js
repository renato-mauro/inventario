const guideKey = 'inventario-roteiro-instalacao-concluido';

export function mobilePlatform({ userAgent, userAgentData, maxTouchPoints }) {
  if (/\biPhone\b/i.test(userAgent)) return 'iphone';
  if (/\biPad\b/i.test(userAgent) || (/\bMacintosh\b/i.test(userAgent) && maxTouchPoints > 1)) return 'ipad';
  if (userAgentData?.platform === 'Android' || /\bAndroid\b/i.test(userAgent)) return 'android';
  return null;
}

export function hasCompletedInstallGuide() {
  try {
    return window.localStorage.getItem(guideKey) === '1';
  } catch {
    return false;
  }
}

export function rememberInstallGuide() {
  try {
    window.localStorage.setItem(guideKey, '1');
  } catch {
    // A tela continua acessível mesmo quando o navegador bloqueia o armazenamento.
  }
}
