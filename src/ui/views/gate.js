import { h } from '../dom.js';
import { icons } from '../icons.js';

function isIosStandalone() {
  return window.navigator.standalone === true;
}

/** Екран входу для PWA: ключ вводиться один раз і зберігається в localStorage. */
export function loginScreen({ error, onSubmit }) {
  const input = h('input', {
    type: 'password', class: 'gate-input', placeholder: 'Секретний ключ', autocomplete: 'current-password',
    'aria-label': 'Секретний ключ', required: true,
  });
  const msg = h('p', { class: 'gate-error', role: 'alert' }, error || '');
  const btn = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Увійти');
  const form = h('form', {
    class: 'gate-form',
    onsubmit: async (e) => {
      e.preventDefault();
      if (!input.value.trim()) return;
      btn.disabled = true;
      btn.textContent = 'Перевіряю…';
      msg.textContent = '';
      const err = await onSubmit(input.value.trim());
      if (err) {
        msg.textContent = err;
        btn.disabled = false;
        btn.textContent = 'Увійти';
        input.select();
      }
    },
  }, input, btn, msg);
  return h('main', { class: 'gate' },
    h('div', { class: 'gate-icon', html: icons.lock }),
    h('h1', {}, 'Моя музика'),
    h('p', { class: 'gate-text' }, 'Особистий застосунок. Введіть ключ доступу — він збережеться на цьому пристрої.'),
    isIosStandalone() ? h('p', { class: 'gate-text gate-hint' }, 'На iPhone застосунок з екрана «Додому» має окреме від Safari сховище, тому ключ потрібно ввести тут ще раз — лише один раз.') : null,
    form);
}

export function deniedScreen(text) {
  return h('main', { class: 'gate' },
    h('div', { class: 'gate-icon', html: icons.lock }),
    h('h1', {}, 'Доступ заборонено'),
    h('p', { class: 'gate-text' }, text || 'Цей застосунок приватний.'));
}

export function offlineScreen(text, onRetry) {
  return h('main', { class: 'gate' },
    h('div', { class: 'gate-icon', html: icons.music }),
    h('h1', {}, 'Немає зв’язку'),
    h('p', { class: 'gate-text' }, text || 'Не вдалося зв’язатися із сервером.'),
    h('button', { type: 'button', class: 'btn btn-primary', html: `${icons.retry}<span>Повторити</span>`, onclick: onRetry }));
}
