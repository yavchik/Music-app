// Інтеграція з Telegram Mini App. Поза Telegram усі функції — безпечні заглушки.

const TG_SCRIPT = 'https://telegram.org/js/telegram-web-app.js';

/** Чи схоже, що нас запущено всередині Telegram (до завантаження SDK). */
function looksLikeTelegram() {
  try {
    if (/tgWebApp(Data|Version|Platform)=/.test(window.location.hash)) return true;
    if (window.TelegramWebviewProxy) return true; // мобільні клієнти
    if (sessionStorage.getItem('__telegram__initParams')) return true; // перезавантаження всередині TG
    if (window.parent !== window && /(^|\.)telegram\.org$/.test(new URL(document.referrer || 'http://x').hostname)) return true;
  } catch {
    /* ignore */
  }
  return false;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

let tg = null;

/** Завантажує SDK лише в Telegram — у PWA не чекаємо стороннього скрипта. */
export async function initTelegram() {
  if (!looksLikeTelegram()) return null;
  try {
    await loadScript(TG_SCRIPT);
  } catch {
    return null;
  }
  const app = window.Telegram?.WebApp;
  if (!app || !app.initData) return null; // відкрито не як Mini App
  tg = app;

  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast?.('7.7')) tg.disableVerticalSwipes?.(); // свайп по прогресу не закриває застосунок
  applyTheme();
  tg.onEvent('themeChanged', applyTheme);
  document.documentElement.classList.add('is-telegram');
  return tg;
}

export function isTelegram() {
  return !!tg;
}

export function getTelegram() {
  return tg;
}

export function getInitData() {
  return tg?.initData || '';
}

/** Переносить кольори з themeParams у CSS-змінні. */
function applyTheme() {
  const p = tg.themeParams || {};
  const root = document.documentElement.style;
  const map = {
    '--bg': p.bg_color,
    '--bg-secondary': p.secondary_bg_color,
    '--text': p.text_color,
    '--hint': p.hint_color,
    '--link': p.link_color,
    '--accent': p.button_color,
    '--accent-text': p.button_text_color,
    '--surface': p.section_bg_color,
    '--header-bg': p.header_bg_color,
    '--destructive': p.destructive_text_color,
  };
  for (const [k, v] of Object.entries(map)) if (v) root.setProperty(k, v);
  document.documentElement.dataset.theme = tg.colorScheme === 'light' ? 'light' : 'dark';
  try {
    if (p.bg_color) {
      tg.setHeaderColor?.(p.bg_color);
      tg.setBackgroundColor?.(p.bg_color);
      if (tg.isVersionAtLeast?.('7.10')) tg.setBottomBarColor?.(p.bg_color);
    }
  } catch {
    /* старі клієнти */
  }
}

// --- BackButton ---
let backHandler = null;
export function setBackButton(handler) {
  if (!tg?.BackButton) return;
  if (backHandler) tg.BackButton.offClick(backHandler);
  backHandler = handler || null;
  if (handler) {
    tg.BackButton.onClick(handler);
    tg.BackButton.show();
  } else {
    tg.BackButton.hide();
  }
}

// --- HapticFeedback ---
export function haptic(kind = 'light') {
  const h = tg?.HapticFeedback;
  if (!h) return;
  try {
    if (kind === 'select') h.selectionChanged();
    else if (kind === 'success' || kind === 'error' || kind === 'warning') h.notificationOccurred(kind);
    else h.impactOccurred(kind); // light | medium | heavy | rigid | soft
  } catch {
    /* ignore */
  }
}

export function openExternal(url) {
  if (tg?.openLink) tg.openLink(url);
  else window.open(url, '_blank', 'noopener');
}
