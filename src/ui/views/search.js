import { h, debounce } from '../dom.js';
import { icons } from '../icons.js';
import { audius, deezer } from '../../providers/index.js';
import { asyncBlock, emptyState } from '../components/states.js';
import { section, trackList, expandableList } from '../components/trackList.js';
import { moodGrid } from './home.js';

export function createSearch({ openMood }) {
  const input = h('input', {
    type: 'search', class: 'search-input', placeholder: 'Трек або виконавець', autocomplete: 'off',
    enterkeyhint: 'search', 'aria-label': 'Пошук треків', maxlength: '100',
  });
  const clearBtn = h('button', { type: 'button', class: 'icon-btn search-clear', 'aria-label': 'Очистити', html: icons.close, hidden: true });
  const results = h('div', { class: 'search-results' });
  const idle = h('div', {}, section('Або обери настрій', {}, moodGrid(openMood)));
  let blocks = [];
  let lastQuery = '';

  function run(q) {
    q = q.trim();
    clearBtn.hidden = !input.value;
    if (q === lastQuery) return;
    lastQuery = q;
    blocks.forEach((b) => b.abort());
    blocks = [];
    if (q.length < 2) {
      results.replaceChildren(idle);
      return;
    }
    const a = asyncBlock((signal) => audius.search(q, { limit: 30, signal }),
      (list) => (list.length ? trackList(list) : emptyState('Нічого не знайдено')), { skeleton: 5 });
    const d = asyncBlock((signal) => deezer.search(q, { limit: 25, signal }),
      (list) => (list.length ? expandableList(list, 8) : emptyState('Нічого не знайдено')), { skeleton: 3 });
    blocks = [a, d];
    results.replaceChildren(
      section('Audius', { subtitle: 'Повні треки' }, a),
      section('Deezer', { subtitle: 'Прев’ю 30 с' }, d));
  }

  const debounced = debounce(run, 450);
  input.addEventListener('input', () => debounced(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      run(input.value);
      input.blur(); // ховаємо клавіатуру
    }
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    run('');
    input.focus();
  });

  results.replaceChildren(idle);
  const el = h('div', { class: 'view view-search' },
    h('header', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Пошук')),
    h('div', { class: 'search-box' }, h('span', { class: 'search-icon', html: icons.search }), input, clearBtn),
    results);

  return { el };
}
