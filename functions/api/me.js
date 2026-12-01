import { json } from '../_lib/http.js';

// Перевірка доступу: middleware уже пропустив тільки власника.
export function onRequestGet({ data }) {
  return json({ ok: true, via: data.auth.via });
}
