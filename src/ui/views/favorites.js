import { h } from '../dom.js';
import { icons } from '../icons.js';
import { listFavorites, onFavoritesChange } from '../../favorites.js';
import { isTelegram, haptic } from '../../platform/telegram.js';
import { player } from '../../player/player.js';
import { emptyState } from '../components/states.js';
import { trackList, playAllButton } from '../components/trackList.js';

export function createFavorites() {
  const body = h('div', {});
  const count = h('p', { class: 'page-kicker' });
  const shuffleBtn = h('button', {
    type: 'button', class: 'btn btn-secondary btn-sm', html: `${icons.shuffle}<span>Перемішати</span>`,
    onclick: () => {
      const list = listFavorites();
      if (!list.length) return;
      haptic('medium');
      if (!player.shuffle) player.toggleShuffle();
      player.playList(list, Math.floor(Math.random() * list.length));
    },
  });
  const actions = h('div', { class: 'hero-actions' }, playAllButton(() => listFavorites(), 'Слухати все'), shuffleBtn);

  let dirty = true;
  let visible = false;
  function render() {
    dirty = false;
    const list = listFavorites();
    count.textContent = `${list.length} ${plural(list.length)} · ${isTelegram() ? 'Telegram Cloud' : 'на цьому пристрої'}`;
    actions.hidden = !list.length;
    body.replaceChildren(list.length
      ? trackList(list)
      : emptyState('Тут поки порожньо', 'Натисніть ♡ біля треку, щоб зберегти його сюди'));
  }

  // Перемальовуємо лише видиму вкладку (або при наступному показі).
  onFavoritesChange(() => (visible ? render() : (dirty = true)));

  const el = h('div', { class: 'view view-favorites' },
    h('header', { class: 'page-head' }, h('h1', { class: 'page-title' }, 'Улюблене'), count, actions),
    body);

  return {
    el,
    onShow() {
      visible = true;
      if (dirty) render();
    },
    onHide() {
      visible = false;
    },
  };
}

function plural(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'трек';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'треки';
  return 'треків';
}
