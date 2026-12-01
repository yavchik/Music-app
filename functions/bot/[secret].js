import { webhookCallback } from 'grammy';
import { createBot } from '../_lib/bot.js';
import { safeEqual } from '../_lib/telegramAuth.js';

let cached = null; // { token, handler } — перевикористовуємо між запитами в одному isolate

// Webhook Telegram: POST /bot/<WEBHOOK_SECRET>
// + заголовок X-Telegram-Bot-Api-Secret-Token (перевіряє grammY через secretToken).
export async function onRequestPost({ request, env, params }) {
  if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET || !safeEqual(String(params.secret), env.WEBHOOK_SECRET)) {
    return new Response('Not found', { status: 404 });
  }
  // Перевіряємо секретний заголовок ДО grammY (він інакше спершу робить getMe до Telegram).
  if (!safeEqual(request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '', env.WEBHOOK_SECRET)) {
    return new Response('Unauthorized', { status: 401 });
  }
  if (!cached || cached.token !== env.BOT_TOKEN) {
    const bot = createBot(env);
    cached = {
      token: env.BOT_TOKEN,
      handler: webhookCallback(bot, 'cloudflare-mod', { secretToken: env.WEBHOOK_SECRET }),
    };
  }
  return cached.handler(request);
}

export function onRequestGet() {
  return new Response('Not found', { status: 404 });
}
