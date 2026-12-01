import { getStorage, local } from './platform/storage.js';

// Улюблене: кожен трек — окремий ключ fav_<provider>_<id> (CloudStorage: до 1024 ключів, ≤4096 символів).
// Локальна копія в localStorage дає миттєвий показ, хмара — джерело правди в Mini App.

const PREFIX = 'fav_';
const MIRROR = 'favorites';
const events = new EventTarget();
let items = new Map(); // id → track
let loaded = false;

const keyOf = (t) => `${PREFIX}${t.provider}_${String(t.sourceId).replace(/[^A-Za-z0-9_-]/g, '')}`.slice(0, 128);

function encode(t) {
  return JSON.stringify({
    p: t.provider, s: t.sourceId, t: t.title, a: t.artist, w: t.artwork, W: t.artworkLarge,
    d: t.duration, D: t.fullDuration, x: t.externalUrl, v: t.isPreview ? 1 : 0, at: t.addedAt || Date.now(),
  }).slice(0, 4096);
}

function decode(raw) {
  try {
    const o = JSON.parse(raw);
    if (!o?.p || !o?.s) return null;
    return {
      id: `${o.p}:${o.s}`, sourceId: o.s, provider: o.p, title: o.t, artist: o.a, artwork: o.w,
      artworkLarge: o.W || o.w, duration: o.d, fullDuration: o.D, externalUrl: o.x, isPreview: !!o.v, addedAt: o.at || 0,
    };
  } catch {
    return null;
  }
}

function strip(t) {
  const { previewUrl, ...rest } = t; // підписані URL не зберігаємо — протухають
  return rest;
}

function persistMirror() {
  local.set(MIRROR, [...items.values()]);
}

function emit() {
  events.dispatchEvent(new Event('change'));
}

export async function initFavorites() {
  items = new Map((local.get(MIRROR, []) || []).map((t) => [t.id, t]));
  emit();
  try {
    const storage = getStorage();
    const keys = (await storage.keys()).filter((k) => k.startsWith(PREFIX));
    const values = await storage.getMany(keys);
    const next = new Map();
    for (const k of keys) {
      const t = decode(values[k]);
      if (t) next.set(t.id, t);
    }
    items = next;
    loaded = true;
    persistMirror();
    emit();
  } catch (err) {
    console.warn('favorites: хмарне сховище недоступне, використовую локальну копію', err);
  }
}

export function onFavoritesChange(fn) {
  events.addEventListener('change', fn);
  return () => events.removeEventListener('change', fn);
}

export function isFavorite(id) {
  return items.has(id);
}

export function listFavorites() {
  return [...items.values()].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
}

export function favoritesReady() {
  return loaded;
}

/** Додає/прибирає трек. Повертає новий стан (true — в улюбленому). */
export async function toggleFavorite(track) {
  const storage = getStorage();
  if (items.has(track.id)) {
    const prev = items.get(track.id);
    items.delete(track.id);
    persistMirror();
    emit();
    try {
      await storage.remove(keyOf(track));
    } catch (err) {
      items.set(prev.id, prev);
      persistMirror();
      emit();
      throw err;
    }
    return false;
  }
  if (items.size >= 1000) throw new Error('Досягнуто ліміту улюбленого (1000 треків)');
  const t = { ...strip(track), addedAt: Date.now() };
  items.set(t.id, t);
  persistMirror();
  emit();
  try {
    await storage.set(keyOf(t), encode(t));
  } catch (err) {
    items.delete(t.id);
    persistMirror();
    emit();
    throw err;
  }
  return true;
}
