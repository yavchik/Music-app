import { cachedJson } from '../../_lib/cache.js';
import { errorJson } from '../../_lib/http.js';
import { pickParams, joinPath, INT } from '../../_lib/proxy.js';

const BASE = 'https://api.audius.co/v1/';
const TEXT = /^[^\u0000-\u001f]*$/;

// Білий список ендпоінтів Audius: шлях → TTL кешу (сек) і дозволені параметри.
const ROUTES = [
  {
    match: /^tracks\/trending$/,
    ttl: 600,
    params: { genre: { pattern: TEXT, max: 40 }, time: { pattern: /^(week|month|year|allTime)$/ }, limit: { pattern: INT }, offset: { pattern: INT } },
  },
  {
    match: /^tracks\/trending\/underground$/,
    ttl: 600,
    params: { limit: { pattern: INT }, offset: { pattern: INT } },
  },
  {
    match: /^tracks\/search$/,
    // Добірки за настроєм (порожній query) кешуємо довше, пошук — коротше.
    ttl: (p) => (p.get('query') ? 300 : 900),
    params: {
      query: { pattern: TEXT, max: 100 },
      genre: { multi: true, pattern: TEXT, max: 40 },
      mood: { multi: true, pattern: TEXT, max: 40 },
      sort_method: { pattern: /^(relevant|popular|recent)$/ },
      limit: { pattern: INT },
      offset: { pattern: INT },
    },
  },
  {
    match: /^tracks\/[A-Za-z0-9]{1,20}$/,
    ttl: 3600,
    params: {},
  },
];

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const path = joinPath(params.path);
  const route = ROUTES.find((r) => r.match.test(path));
  if (!route) return errorJson(404, 'not_found', 'Невідомий ендпоінт');

  const qs = pickParams(new URL(request.url).searchParams, route.params);
  if (route.params.query && !qs.has('query')) qs.set('query', '');
  qs.set('app_name', env.AUDIUS_APP_NAME || 'personal-music-app');

  const ttl = typeof route.ttl === 'function' ? route.ttl(qs) : route.ttl;
  const headers = env.AUDIUS_BEARER_TOKEN ? { Authorization: `Bearer ${env.AUDIUS_BEARER_TOKEN}` } : {};

  return cachedJson(context, `${BASE}${path}?${qs}`, ttl, {
    headers,
    validate: (data) => (data && 'data' in data ? null : 'Неочікувана відповідь Audius'),
  });
}
