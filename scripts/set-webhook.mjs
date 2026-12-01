#!/usr/bin/env node
// Реєструє webhook бота, команду /start і кнопку меню Mini App.
// Запуск (локально, на вашому комп'ютері): npm run set-webhook
// Бере змінні з process.env або з файлу .dev.vars.
import { readFileSync, existsSync } from 'node:fs';

function loadDevVars() {
  if (!existsSync('.dev.vars')) return {};
  const out = {};
  for (const line of readFileSync('.dev.vars', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

const env = { ...loadDevVars(), ...process.env };
const { BOT_TOKEN, WEBHOOK_SECRET, APP_URL, ALLOWED_USER_ID } = env;
for (const [k, v] of Object.entries({ BOT_TOKEN, WEBHOOK_SECRET, APP_URL, ALLOWED_USER_ID })) {
  if (!v) {
    console.error(`❌ Не задано ${k} (у .dev.vars або змінних середовища)`);
    process.exit(1);
  }
}
if (!/^[A-Za-z0-9_-]{1,256}$/.test(WEBHOOK_SECRET)) {
  console.error('❌ WEBHOOK_SECRET може містити лише A-Z a-z 0-9 _ -');
  process.exit(1);
}

const appUrl = APP_URL.replace(/\/+$/, '');
const api = async (method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`${method}: ${data.description}`);
  return data.result;
};

const me = await api('getMe');
console.log(`🤖 Бот: @${me.username}`);

await api('setWebhook', {
  url: `${appUrl}/bot/${WEBHOOK_SECRET}`,
  secret_token: WEBHOOK_SECRET,
  allowed_updates: ['message'],
  drop_pending_updates: true,
});
console.log(`✅ Webhook: ${appUrl}/bot/***`);

await api('setMyCommands', { commands: [{ command: 'start', description: 'Відкрити музику' }] });

// Кнопка меню з Mini App — тільки у вашому приватному чаті з ботом.
await api('setChatMenuButton', {
  chat_id: Number(ALLOWED_USER_ID),
  menu_button: { type: 'web_app', text: 'Музика', web_app: { url: `${appUrl}/` } },
});
console.log('✅ Команда /start і кнопка меню «Музика» налаштовані');

const info = await api('getWebhookInfo');
console.log(`ℹ️  pending: ${info.pending_update_count}${info.last_error_message ? `, остання помилка: ${info.last_error_message}` : ''}`);
console.log('\nНеобов\'язково (пришвидшує холодний старт бота) — додайте змінну BOT_INFO у Cloudflare:');
console.log(JSON.stringify(me));
