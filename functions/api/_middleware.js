import { authorize } from '../_lib/auth.js';
import { errorJson } from '../_lib/http.js';

// Усі /api/* доступні лише власнику (ALLOWED_USER_ID через initData або ACCESS_KEY).
export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== 'GET') return errorJson(405, 'method_not_allowed', 'Метод не підтримується');

  const auth = await authorize(request, env);
  if (!auth.ok) {
    const messages = {
      403: 'Доступ заборонено',
      500: 'Сервер не налаштовано (перевірте змінні середовища)',
    };
    return errorJson(auth.status, auth.reason, messages[auth.status] || 'Потрібна авторизація');
  }
  context.data.auth = auth;
  return context.next();
}
