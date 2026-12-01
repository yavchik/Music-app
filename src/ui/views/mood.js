import { h } from '../dom.js';
import { icons } from '../icons.js';
import { audius, deezer } from '../../providers/index.js';
import { getMood } from '../../config/moods.js';
import { player } from '../../player/player.js';
import { haptic } from '../../platform/telegram.js';
import { asyncBlock, emptyState, skeletonList, errorState } from '../components/states.js';
import { section, trackList, expandableList, playAllButton } from '../components/trackList.js';

const PAGE = 30;

export function createMood(id) {
  const mood = getMood(id);
  if (!mood) return { el: h('div', { class: 'view' }, emptyState('Настрій не знайдено')) };

  const ctrl = new AbortController();
  let tracks = [];
  let previews = [];
  let offset = 0;
  let done = false;

  const listBox = h('div', {});
  const moreBtn = h('button', { type: 'button', class: 'btn btn-ghost btn-block', hidden: true, onclick: () => loadMore() }, 'Завантажити ще');

  async function loadMore() {
    moreBtn.disabled = true;
    if (!tracks.length) listBox.replaceChildren(skeletonList(8));
    try {
      const page = await audius.getByMood(mood, { limit: PAGE, offset, signal: ctrl.signal });
      const known = new Set(tracks.map((t) => t.id));
      tracks = tracks.concat(page.filter((t) => !known.has(t.id)));
      offset += PAGE;
      done = page.length < PAGE || offset >= 300;
      listBox.replaceChildren(tracks.length ? trackList(tracks) : emptyState('Поки нічого', 'Спробуйте інший настрій'));
    } catch (err) {
      if (ctrl.signal.aborted) return;
      if (!tracks.length) listBox.replaceChildren(errorState(err.message, loadMore));
      else listBox.append(errorState(err.message, () => { listBox.lastChild.remove(); loadMore(); }));
    } finally {
      moreBtn.disabled = false;
      moreBtn.hidden = done || !tracks.length;
    }
  }

  const shuffleBtn = h('button', {
    type: 'button', class: 'btn btn-secondary', html: `${icons.shuffle}<span>Перемішати</span>`,
    onclick: () => {
      if (!tracks.length) return;
      haptic('medium');
      if (!player.shuffle) player.toggleShuffle();
      player.playList(tracks, Math.floor(Math.random() * tracks.length));
    },
  });

  const deezerBlock = asyncBlock(
    async (signal) => (previews = await deezer.getByMood(mood, { limit: 30, signal })),
    (list) => (list.length ? expandableList(list, 8) : emptyState('Немає прев’ю')),
    { skeleton: 4 },
  );

  const el = h('div', { class: 'view view-mood', style: { '--mood': mood.color } },
    h('header', { class: 'mood-hero' },
      h('span', { class: 'mood-hero-emoji', 'aria-hidden': 'true' }, mood.emoji),
      h('h1', { class: 'page-title' }, mood.name),
      h('p', { class: 'page-kicker' }, 'Добірка з Audius за настроєм'),
      h('div', { class: 'hero-actions' }, playAllButton(() => tracks, 'Слухати'), shuffleBtn)),
    section('Повні треки', { subtitle: 'Audius' }, listBox, moreBtn),
    section('Прев’ю з Deezer', { subtitle: '30 с + «Слухати повністю в Deezer»', actions: [playAllButton(() => previews)] }, deezerBlock));

  loadMore();
  return { el, destroy: () => { ctrl.abort(); deezerBlock.abort(); } };
}
