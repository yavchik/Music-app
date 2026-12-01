import { h, img, formatTime } from '../dom.js';
import { icons } from '../icons.js';
import { player } from '../../player/player.js';
import { isFavorite, toggleFavorite } from '../../favorites.js';
import { haptic, openExternal } from '../../platform/telegram.js';
import { actionSheet } from './actionSheet.js';
import { toast } from './toast.js';

/** Додає/прибирає трек з улюбленого з тостом і хаптиком. */
export async function favoriteToggle(track) {
  try {
    const on = await toggleFavorite(track);
    haptic(on ? 'success' : 'light');
    toast(on ? 'Додано в улюблене' : 'Прибрано з улюбленого');
  } catch (err) {
    haptic('error');
    toast(err?.message || 'Не вдалося зберегти', { kind: 'error' });
  }
}

export function trackActions(track) {
  actionSheet(`${track.title} — ${track.artist}`, [
    { label: 'Відтворити наступним', icon: icons.playNext, onSelect: () => { player.playNext(track); toast('Буде наступним'); } },
    { label: 'Додати в чергу', icon: icons.plus, onSelect: () => { player.enqueue(track); toast('Додано в чергу'); } },
    {
      label: isFavorite(track.id) ? 'Прибрати з улюбленого' : 'В улюблене',
      icon: isFavorite(track.id) ? icons.heartFilled : icons.heart,
      onSelect: () => favoriteToggle(track),
    },
    {
      label: track.provider === 'deezer' ? 'Слухати повністю в Deezer' : 'Відкрити в Audius',
      icon: icons.external,
      onSelect: () => openExternal(track.externalUrl),
    },
  ]);
}

/**
 * Список треків. Тап по рядку — відтворення всього списку з цього треку (1 тап).
 * @param {object[]} tracks
 * @param {{numbered?: boolean, limit?: number}} [opts]
 */
export function trackList(tracks, { numbered = false, limit } = {}) {
  const shown = limit ? tracks.slice(0, limit) : tracks;
  const list = h('ol', { class: `track-list${numbered ? ' numbered' : ''}` },
    shown.map((t, i) => trackRow(t, i, tracks, numbered)));
  markCurrent(list);
  return list;
}

function trackRow(track, index, all, numbered) {
  const fav = isFavorite(track.id);
  return h('li', { class: 'track-row', dataset: { trackId: track.id } },
    h('button', {
      type: 'button',
      class: 'track-main',
      'aria-label': `Відтворити ${track.title} — ${track.artist}`,
      onclick: () => {
        haptic('light');
        player.playList(all, index);
      },
    },
    numbered ? h('span', { class: 'track-num' }, index + 1) : null,
    h('span', { class: 'track-art' }, img(track.artwork, ''), h('span', { class: 'track-eq', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'))),
    h('span', { class: 'track-meta' },
      h('span', { class: 'track-title' }, track.title),
      h('span', { class: 'track-artist' },
        track.isPreview ? h('span', { class: 'badge' }, '30 с') : null,
        track.artist)),
    h('span', { class: 'track-dur' }, formatTime(track.isPreview ? track.fullDuration || track.duration : track.duration))),
    h('button', {
      type: 'button',
      class: `icon-btn fav-btn${fav ? ' active' : ''}`,
      'aria-label': fav ? 'Прибрати з улюбленого' : 'В улюблене',
      'aria-pressed': String(fav),
      dataset: { favFor: track.id },
      html: fav ? icons.heartFilled : icons.heart,
      onclick: () => favoriteToggle(track),
    }),
    h('button', {
      type: 'button', class: 'icon-btn', 'aria-label': 'Більше дій', html: icons.more, onclick: () => trackActions(track),
    }));
}

/** Підсвічує трек, що грає, у всіх списках (або в межах root). */
export function markCurrent(root = document) {
  const cur = player.track?.id;
  const playing = player.status === 'playing' || player.status === 'loading';
  root.querySelectorAll('.track-row').forEach((row) => {
    const is = row.dataset.trackId === cur;
    row.classList.toggle('is-current', is);
    row.classList.toggle('is-playing', is && playing);
  });
}

/** Оновлює сердечка в усіх списках після зміни улюбленого. */
export function refreshFavButtons(root = document) {
  root.querySelectorAll('[data-fav-for]').forEach((btn) => {
    const on = isFavorite(btn.dataset.favFor);
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Прибрати з улюбленого' : 'В улюблене');
    btn.innerHTML = on ? icons.heartFilled : icons.heart;
  });
}

/** Секція з заголовком і діями праворуч. */
export function section(title, { subtitle, actions = [] } = {}, ...content) {
  return h('section', { class: 'section' },
    h('div', { class: 'section-head' },
      h('div', {}, h('h2', { class: 'section-title' }, title), subtitle && h('p', { class: 'section-sub' }, subtitle)),
      actions.length ? h('div', { class: 'section-actions' }, actions) : null),
    content);
}

/** Кнопка «▶ Слухати все». */
export function playAllButton(getTracks, label = 'Слухати') {
  return h('button', {
    type: 'button',
    class: 'btn btn-primary btn-sm',
    html: `${icons.play}<span>${label}</span>`,
    onclick: () => {
      const tracks = getTracks();
      if (tracks?.length) {
        haptic('medium');
        player.playList(tracks, 0);
      }
    },
  });
}

/** Список з кнопкою «Показати всі (N)». */
export function expandableList(tracks, initial = 10, opts = {}) {
  const wrap = h('div', {});
  const render = (expanded) => {
    wrap.replaceChildren(trackList(tracks, { ...opts, limit: expanded ? undefined : initial }));
    if (!expanded && tracks.length > initial) {
      wrap.append(h('button', { type: 'button', class: 'btn btn-ghost btn-block', onclick: () => render(true) }, `Показати всі (${tracks.length})`));
    }
  };
  render(false);
  return wrap;
}
