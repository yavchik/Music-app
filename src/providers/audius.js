import { apiGet } from '../api.js';

// Ідентифікатор застосунку для прямих стрім-запитів (аудіо не йде через наш сервер).
const APP_NAME = import.meta.env?.VITE_AUDIUS_APP_NAME || 'personal-music-app';
const STREAM_BASE = 'https://api.audius.co/v1/tracks';

function normalize(t) {
  return {
    id: `audius:${t.id}`,
    sourceId: t.id,
    provider: 'audius',
    title: t.title || 'Без назви',
    artist: t.user?.name || t.user?.handle || 'Невідомий виконавець',
    artwork: t.artwork?.['480x480'] || t.artwork?.['150x150'] || '',
    artworkLarge: t.artwork?.['1000x1000'] || t.artwork?.['480x480'] || '',
    duration: t.duration || 0,
    isPreview: false,
    externalUrl: t.permalink ? `https://audius.co${t.permalink}` : 'https://audius.co',
  };
}

function toTracks(res) {
  const list = Array.isArray(res?.data) ? res.data : [];
  return list.filter((t) => t && t.is_streamable !== false && !t.is_delete).map(normalize);
}

export const audius = {
  id: 'audius',
  label: 'Audius',
  fullTracks: true,

  async getTrending({ genre, time = 'week', limit = 50, signal } = {}) {
    return toTracks(await apiGet('audius/tracks/trending', { genre, time, limit }, { signal }));
  },

  async getByMood(mood, { limit = 40, offset = 0, signal } = {}) {
    const cfg = mood.audius || {};
    return toTracks(await apiGet('audius/tracks/search', {
      query: '',
      mood: cfg.moods,
      genre: cfg.genres,
      sort_method: 'popular',
      limit,
      offset,
    }, { signal }));
  },

  async search(query, { limit = 30, signal } = {}) {
    return toTracks(await apiGet('audius/tracks/search', { query, limit }, { signal }));
  },

  // /stream відповідає 302 на свіжу підписану URL вузла контенту — браузер іде туди напряму.
  async getStreamUrl(track) {
    return `${STREAM_BASE}/${encodeURIComponent(track.sourceId)}/stream?app_name=${encodeURIComponent(APP_NAME)}`;
  },
};
