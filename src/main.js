import './styles/main.css';
import { initTelegram, isTelegram, haptic } from './platform/telegram.js';
import { captureKeyFromUrl, hasCredentials, saveAccessKey, clearAccessKey } from './platform/auth.js';
import { apiGet, ApiError } from './api.js';
import { player } from './player/player.js';
import { setupMediaSession } from './player/mediaSession.js';
import { initFavorites, onFavoritesChange } from './favorites.js';
import { h } from './ui/dom.js';
import { icons } from './ui/icons.js';
import { createRouter } from './ui/router.js';
import { createMiniPlayer } from './ui/components/miniPlayer.js';
import { createFullPlayer } from './ui/components/fullPlayer.js';
import { markCurrent, refreshFavButtons } from './ui/components/trackList.js';
import { toast } from './ui/components/toast.js';
import { createHome } from './ui/views/home.js';
import { createMood } from './ui/views/mood.js';
import { createSearch } from './ui/views/search.js';
import { createFavorites } from './ui/views/favorites.js';
import { loginScreen, deniedScreen, offlineScreen } from './ui/views/gate.js';

const root = document.getElementById('app');
let started = false;

const AUTH_MESSAGES = {
  expired: 'Сесія застаріла — закрийте й відкрийте застосунок знову.',
  forbidden_user: 'Цей застосунок приватний.',
  server_not_configured: 'Сервер не налаштовано: перевірте змінні середовища в Cloudflare.',
};

async function boot() {
  await initTelegram();
  if (!isTelegram()) captureKeyFromUrl();

  if (!hasCredentials()) {
    showLogin();
    return;
  }
  await verifyAndStart();
}

async function verifyAndStart() {
  try {
    await apiGet('me', null, { retries: 1 });
    startApp();
  } catch (err) {
    handleGateError(err);
  }
}

function handleGateError(err) {
  if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
    if (isTelegram()) root.replaceChildren(deniedScreen(AUTH_MESSAGES[err.code]));
    else {
      clearAccessKey();
      showLogin('Ключ недійсний');
    }
    return;
  }
  if (err instanceof ApiError && err.status === 500) {
    root.replaceChildren(deniedScreen(AUTH_MESSAGES.server_not_configured));
    return;
  }
  root.replaceChildren(offlineScreen(err?.message, () => verifyAndStart()));
}

function showLogin(error) {
  root.replaceChildren(loginScreen({
    error,
    onSubmit: async (key) => {
      saveAccessKey(key);
      try {
        await apiGet('me', null, { retries: 0 });
        startApp();
        return null;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAccessKey();
          return 'Невірний ключ';
        }
        return err?.message || 'Помилка';
      }
    },
  }));
}

function startApp() {
  if (started) return;
  started = true;

  const view = h('main', { id: 'view', class: 'view-host' });
  let router;

  const full = createFullPlayer({ onClose: () => router.back() });
  const openPlayer = () => {
    if (!player.track || full.el.classList.contains('open')) return;
    haptic('light');
    full.open();
    router.pushOverlay({ close: () => full.close() });
  };
  const mini = createMiniPlayer({ onOpen: openPlayer });

  const tabs = [
    { name: 'home', label: 'Головна', icon: icons.home },
    { name: 'search', label: 'Пошук', icon: icons.search },
    { name: 'favorites', label: 'Улюблене', icon: icons.heart },
  ];
  const tabButtons = tabs.map((t) => h('button', {
    type: 'button', class: 'tab', dataset: { tab: t.name },
    onclick: () => {
      haptic('select');
      if (router.tab === t.name) window.scrollTo({ top: 0, behavior: 'smooth' });
      router.switchTab(t.name);
    },
  }, h('span', { class: 'icon', html: t.icon }), h('span', { class: 'tab-label' }, t.label)));
  const tabBar = h('nav', { class: 'tab-bar', 'aria-label': 'Навігація' }, tabButtons);

  const openMood = (id) => router.push('mood', id);
  router = createRouter({
    container: view,
    views: {
      home: () => createHome({ openMood }),
      search: () => createSearch({ openMood }),
      favorites: () => createFavorites(),
      mood: (id) => createMood(id),
    },
    onChange: ({ tab }) => {
      tabButtons.forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
      markCurrent();
      refreshFavButtons();
    },
  });

  root.replaceChildren(view, h('div', { class: 'bottom-dock' }, mini, tabBar), full.el);

  player.addEventListener('state', () => markCurrent());
  player.addEventListener('notice', (e) => toast(e.detail.message, { kind: e.detail.kind }));
  onFavoritesChange(() => refreshFavButtons());
  setupMediaSession(player);
  initFavorites();

  // Збій авторизації під час роботи (напр. initData застаріла).
  window.addEventListener('auth:failed', (e) => {
    const code = e.detail?.code;
    toast(AUTH_MESSAGES[code] || 'Потрібна повторна авторизація', { kind: 'error', duration: 6000 });
    if (!isTelegram() && code === 'bad_key') {
      clearAccessKey();
      location.reload();
    }
  });

  router.switchTab('home');
  registerServiceWorker();
}

function registerServiceWorker() {
  // Service worker лише для PWA (у Telegram WebView він не потрібен).
  if (isTelegram() || !('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const register = () => navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('SW:', err));
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

boot().catch((err) => {
  console.error(err);
  root.replaceChildren(offlineScreen('Не вдалося запустити застосунок', () => location.reload()));
});
