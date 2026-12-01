import { getTelegram, isTelegram } from './telegram.js';

// Key-value сховище: Telegram CloudStorage у Mini App (синхронізується між пристроями),
// localStorage — у PWA. Ключі CloudStorage: 1–128 символів [A-Za-z0-9_-], значення ≤ 4096 символів,
// до 1024 ключів на користувача.

const LOCAL_PREFIX = 'music:kv:';

const localAdapter = {
  name: 'local',
  async keys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(LOCAL_PREFIX)) out.push(k.slice(LOCAL_PREFIX.length));
    }
    return out;
  },
  async getMany(keys) {
    const out = {};
    for (const k of keys) out[k] = localStorage.getItem(LOCAL_PREFIX + k) ?? '';
    return out;
  },
  async set(key, value) {
    localStorage.setItem(LOCAL_PREFIX + key, value);
  },
  async remove(key) {
    localStorage.removeItem(LOCAL_PREFIX + key);
  },
};

function cloudAdapter(cs) {
  const call = (method, ...args) =>
    new Promise((resolve, reject) => {
      cs[method](...args, (err, result) => (err ? reject(new Error(String(err))) : resolve(result)));
    });
  return {
    name: 'cloud',
    keys: () => call('getKeys'),
    async getMany(keys) {
      const out = {};
      for (let i = 0; i < keys.length; i += 50) {
        Object.assign(out, await call('getItems', keys.slice(i, i + 50)));
      }
      return out;
    },
    set: (key, value) => call('setItem', key, value),
    remove: (key) => call('removeItem', key),
  };
}

let adapter = null;

export function getStorage() {
  if (adapter) return adapter;
  const tg = getTelegram();
  if (isTelegram() && tg?.CloudStorage && tg.isVersionAtLeast?.('6.9')) adapter = cloudAdapter(tg.CloudStorage);
  else adapter = localAdapter;
  return adapter;
}

/** Синхронне локальне сховище для стану плеєра (черга, позиція) — в обох режимах. */
export const local = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(`music:${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`music:${key}`, JSON.stringify(value));
    } catch {
      /* переповнення/приватний режим — не критично */
    }
  },
};
