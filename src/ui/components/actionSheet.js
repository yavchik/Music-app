import { h } from '../dom.js';
import { haptic } from '../../platform/telegram.js';

/** Нижнє меню дій: actions = [{label, icon?, onSelect, danger?}] */
export function actionSheet(title, actions) {
  haptic('light');
  const close = () => {
    sheet.classList.remove('open');
    setTimeout(() => overlay.remove(), 220);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheet-grip' }),
    title && h('p', { class: 'sheet-title' }, title),
    actions.map((a) => h('button', {
      type: 'button',
      class: `sheet-action${a.danger ? ' danger' : ''}`,
      onclick: () => {
        close();
        a.onSelect();
      },
    }, a.icon ? h('span', { class: 'icon', html: a.icon }) : null, h('span', {}, a.label))),
    h('button', { type: 'button', class: 'sheet-action sheet-cancel', onclick: close }, 'Скасувати'));
  const overlay = h('div', { class: 'sheet-overlay', onclick: (e) => e.target === overlay && close() }, sheet);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => sheet.classList.add('open'));
}
