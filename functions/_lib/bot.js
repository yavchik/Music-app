import { Bot } from 'grammy';

/**
 * Створює бота. Він відповідає ЛИШЕ користувачу ALLOWED_USER_ID, решту апдейтів мовчки ігнорує.
 * @param {{BOT_TOKEN: string, ALLOWED_USER_ID: string, APP_URL: string, BOT_INFO?: string}} env
 */
export function createBot(env) {
  const botInfo = env.BOT_INFO ? JSON.parse(env.BOT_INFO) : undefined;
  const bot = new Bot(env.BOT_TOKEN, { botInfo });
  const allowed = String(env.ALLOWED_USER_ID || '').trim();
  const appUrl = String(env.APP_URL || '').replace(/\/+$/, '');

  // Фільтр доступу: чужі апдейти не обробляємо взагалі (жодної відповіді).
  bot.use(async (ctx, next) => {
    if (!allowed || String(ctx.from?.id) !== allowed) return;
    await next();
  });

  const openButton = {
    reply_markup: {
      inline_keyboard: [[{ text: '🎧 Відкрити музику', web_app: { url: `${appUrl}/` } }]],
    },
  };

  bot.command('start', (ctx) =>
    ctx.reply('Привіт! Тисни кнопку — і одразу слухай: топ зараз, добірки за настроєм і світові хіти.', openButton),
  );

  bot.on('message', (ctx) => ctx.reply('Музика тут 👇', openButton));

  bot.catch((err) => {
    console.error('bot error', err.error?.message || err.message);
  });

  return bot;
}
