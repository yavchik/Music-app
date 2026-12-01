import { h } from '../dom.js';
import { icons } from '../icons.js';

export function skeletonList(n = 6) {
  return h('div', { class: 'skeleton-list', 'aria-busy': 'true', 'aria-label': 'Завантаження' },
    Array.from({ length: n }, () =>
      h('div', { class: 'skeleton-row' }, h('div', { class: 'sk sk-art' }), h('div', { class: 'sk-lines' }, h('div', { class: 'sk sk-line' }), h('div', { class: 'sk sk-line short' })))));
}

export function errorState(message, onRetry) {
  return h('div', { class: 'state state-error', role: 'alert' },
    h('p', { class: 'state-title' }, 'Не вдалося завантажити'),
    h('p', { class: 'state-text' }, message || 'Щось пішло не так'),
    onRetry && h('button', { class: 'btn btn-secondary', type: 'button', onclick: onRetry, html: `${icons.retry}<span>Повторити</span>` }));
}

export function emptyState(title, text) {
  return h('div', { class: 'state' }, h('p', { class: 'state-title' }, title), text && h('p', { class: 'state-text' }, text));
}

/**
 * Секція з асинхронним завантаженням: скелетон → контент або помилка з кнопкою «Повторити».
 * Помилка однієї секції не впливає на інші.
 */
export function asyncBlock(load, render, { skeleton = 6 } = {}) {
  const box = h('div', { class: 'async-block' });
  let ctrl;
  const run = async () => {
    ctrl?.abort();
    ctrl = new AbortController();
    const { signal } = ctrl;
    box.replaceChildren(skeletonList(skeleton));
    try {
      const data = await load(signal);
      if (signal.aborted) return;
      box.replaceChildren(render(data, run));
    } catch (err) {
      if (signal.aborted) return;
      console.warn(err);
      box.replaceChildren(errorState(err?.message, run));
    }
  };
  run();
  box.reload = run;
  box.abort = () => ctrl?.abort();
  return box;
}
