import { json, errorJson } from './http.js';

const UPSTREAM_TIMEOUT_MS = 9000;

/**
 * Завантажує JSON з upstream і кешує вдалу відповідь у Cache API на `ttl` секунд.
 * Кеш-ключ — upstream URL (без токенів користувача, бо авторизація вже перевірена).
 *
 * @param {object} ctx            контекст Pages Function (для waitUntil)
 * @param {string} upstreamUrl
 * @param {number} ttl            0 — не кешувати
 * @param {{headers?: object, validate?: (data:any)=>string|null}} [opts]
 *        validate повертає текст помилки, якщо відповідь «успішна» за HTTP, але містить помилку
 */
export async function cachedJson(ctx, upstreamUrl, ttl, opts = {}) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(upstreamUrl, { method: 'GET' });

  if (cache && ttl > 0) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const body = await hit.text();
      return new Response(body, {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, max-age=60',
          'X-Cache': 'HIT',
        },
      });
    }
  }

  let res;
  try {
    res = await fetch(upstreamUrl, {
      headers: { Accept: 'application/json', ...(opts.headers || {}) },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (err) {
    const timeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return errorJson(504, timeout ? 'upstream_timeout' : 'upstream_unreachable',
      timeout ? 'Сервіс музики не відповідає' : 'Сервіс музики недоступний');
  }

  const text = await res.text();
  if (!res.ok) {
    const status = res.status === 429 ? 429 : 502;
    return errorJson(status, `upstream_${res.status}`,
      res.status === 429 ? 'Забагато запитів, спробуйте за хвилину' : 'Сервіс музики повернув помилку');
  }

  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return errorJson(502, 'upstream_bad_json', 'Некоректна відповідь сервісу музики');
  }
  const problem = opts.validate ? opts.validate(data) : null;
  if (problem) return errorJson(502, 'upstream_error', problem);

  if (cache && ttl > 0) {
    const toCache = new Response(text, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${ttl}`,
      },
    });
    ctx.waitUntil(cache.put(cacheKey, toCache));
  }

  return json(data, 200, { 'Cache-Control': 'private, max-age=60', 'X-Cache': 'MISS' });
}
