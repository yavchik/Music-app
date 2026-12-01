import { getInitData, isTelegram } from './telegram.js';

const KEY_STORAGE = 'music:access_key';

function readKey() {
  try {
    return localStorage.getItem(KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveAccessKey(key) {
  try {
    localStorage.setItem(KEY_STORAGE, key.trim());
  } catch {
    /* приватний режим — ключ житиме до перезавантаження */
  }
  memoryKey = key.trim();
}

export function clearAccessKey() {
  memoryKey = '';
  try {
    localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

let memoryKey = '';

/** Ключ, переданий один раз через ?key=... (або #key=...), зберігаємо й прибираємо з адреси. */
export function captureKeyFromUrl() {
  const url = new URL(window.location.href);
  const fromQuery = url.searchParams.get('key');
  const hashMatch = /(?:^#|&)key=([^&]+)/.exec(url.hash);
  const key = fromQuery || (hashMatch && decodeURIComponent(hashMatch[1]));
  if (!key) return;
  saveAccessKey(key);
  url.searchParams.delete('key');
  if (hashMatch) url.hash = '';
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
}

export function hasCredentials() {
  return isTelegram() ? !!getInitData() : !!(memoryKey || readKey());
}

export function getAuthHeader() {
  if (isTelegram()) return `tma ${getInitData()}`;
  return `key ${memoryKey || readKey()}`;
}

// UI підписується на подію і показує екран входу / «доступ заборонено».
export function notifyAuthFailure(status, code) {
  window.dispatchEvent(new CustomEvent('auth:failed', { detail: { status, code } }));
}
