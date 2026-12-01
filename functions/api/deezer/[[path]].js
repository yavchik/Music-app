import { cachedJson } from '../../_lib/cache.js';
import { errorJson } from '../../_lib/http.js';
import { pickParams, joinPath, INT } from '../../_lib/proxy.js';

const BASE = 'https://api.deezer.com/';
const TEXT = /^[^\u0000-\u001f]*$/;
const PAGE = { limit: { pattern: INT }, index: { pattern: INT } };

// Білий список ендпоінтів Deezer.
const ROUTES = [
  { match: /^chart\/\d{1,6}\/tracks$/, ttl: 600, params: PAGE },
  { match: /^search$/, ttl: 600, params: { q: { pattern: TEXT, max: 100 }, order: { pattern: /^[A-Z_]{1,20}$/ }, ...PAGE } },
  { match: /^search\/playlist$/, ttl: 3600, params: { q: { pattern: TEXT, max: 100 }, ...PAGE } },
  { match: /^playlist\/\d{1,15}\/tracks$/, ttl: 900, params: PAGE },
  { match: /^genre$/, ttl: 86400, params: {} },
  // /track/{id} НЕ кешуємо: preview-URL підписаний і живе ~15 хв, тож беремо свіжий перед відтворенням.
  { match: /^track\/\d{1,15}$/, ttl: 0, params: {} },
];

export async function onRequestGet(context) {
  const { request, params } = context;
  const path = joinPath(params.path);
  const route = ROUTES.find((r) => r.match.test(path));
  if (!route) return errorJson(404, 'not_found', 'Невідомий ендпоінт');

  const qs = pickParams(new URL(request.url).searchParams, route.params);
  const url = `${BASE}${path}${qs.toString() ? `?${qs}` : ''}`;

  return cachedJson(context, url, route.ttl, {
    // Deezer повертає помилки з HTTP 200 у полі error (напр. code 4 — перевищено ліміт).
    validate: (data) => {
      if (!data || typeof data !== 'object') return 'Неочікувана відповідь Deezer';
      if (data.error) return data.error.code === 4 ? 'Deezer: забагато запитів, спробуйте пізніше' : 'Deezer повернув помилку';
      return null;
    },
  });
}
