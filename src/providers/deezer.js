import { apiGet } from '../api.js';

const PREVIEW_SECONDS = 30;

function normalize(t) {
  return {
    id: `deezer:${t.id}`,
    sourceId: String(t.id),
    provider: 'deezer',
    title: t.title_short || t.title || 'Без назви',
    artist: t.artist?.name || 'Невідомий виконавець',
    artwork: t.album?.cover_medium || t.album?.cover || '',
    artworkLarge: t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || '',
    duration: PREVIEW_SECONDS,
    fullDuration: t.duration || 0,
    isPreview: true,
    externalUrl: t.link || `https://www.deezer.com/track/${t.id}`,
    previewUrl: t.preview || '',
  };
}

function toTracks(res) {
  const list = Array.isArray(res?.data) ? res.data : [];
  return list.filter((t) => t && t.preview && t.readable !== false && t.type !== 'podcast').map(normalize);
}

/** Час закінчення дії підписаного preview-URL (exp=... у параметрі hdnea), сек. */
function previewExpiry(url) {
  const m = /exp=(\d+)/.exec(url || '');
  return m ? Number(m[1]) : 0;
}

export const deezer = {
  id: 'deezer',
  label: 'Deezer',
  fullTracks: false,

  async getTrending({ genreId = 0, limit = 50, signal } = {}) {
    return toTracks(await apiGet(`deezer/chart/${genreId}/tracks`, { limit }, { signal }));
  },

  async getByMood(mood, { limit = 40, signal } = {}) {
    const cfg = mood.deezer || {};
    if (cfg.playlistQuery) {
      const found = await apiGet('deezer/search/playlist', { q: cfg.playlistQuery, limit: 10 }, { signal });
      const list = Array.isArray(found?.data) ? found.data : [];
      const pl = list.find((p) => p.nb_tracks >= 20) || list[0];
      if (!pl) return [];
      return toTracks(await apiGet(`deezer/playlist/${pl.id}/tracks`, { limit }, { signal }));
    }
    if (cfg.genreId != null) return this.getTrending({ genreId: cfg.genreId, limit, signal });
    if (cfg.query) return this.search(cfg.query, { limit, signal });
    return [];
  },

  async search(query, { limit = 25, signal } = {}) {
    return toTracks(await apiGet('deezer/search', { q: query, limit }, { signal }));
  },

  // Preview-URL підписаний і живе ~15 хв, а списки кешуються — тому беремо свіже посилання.
  async getStreamUrl(track) {
    const fresh = previewExpiry(track.previewUrl) - Date.now() / 1000 > 60;
    if (fresh) return track.previewUrl;
    try {
      const t = await apiGet(`deezer/track/${track.sourceId}`);
      if (t?.preview) {
        track.previewUrl = t.preview;
        return t.preview;
      }
    } catch (err) {
      if (track.previewUrl) return track.previewUrl; // спробуємо старе посилання
      throw err;
    }
    throw new Error('Для цього треку немає прев’ю');
  },
};
