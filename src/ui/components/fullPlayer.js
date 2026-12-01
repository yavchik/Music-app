import { h, img, formatTime } from '../dom.js';
import { icons } from '../icons.js';
import { player } from '../../player/player.js';
import { isFavorite, onFavoritesChange } from '../../favorites.js';
import { haptic, openExternal } from '../../platform/telegram.js';
import { favoriteToggle } from './trackList.js';

/** Повноекранний плеєр з вкладкою «Черга». Відкривається/закривається через роутер. */
export function createFullPlayer({ onClose }) {
  const art = img('', '', 'fp-art');
  const title = h('h2', { class: 'fp-title' });
  const artist = h('p', { class: 'fp-artist' });
  const favBtn = h('button', { type: 'button', class: 'icon-btn fp-fav', onclick: () => player.track && favoriteToggle(player.track) });
  const seek = h('input', { type: 'range', class: 'fp-seek', min: '0', max: '100', step: '0.1', value: '0', 'aria-label': 'Перемотка' });
  const cur = h('span', {}, '0:00');
  const dur = h('span', {}, '0:00');
  const playBtn = h('button', { type: 'button', class: 'fp-play', onclick: () => { haptic('medium'); player.toggle(); } });
  const shuffleBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Перемішати', html: icons.shuffle, onclick: () => { haptic('select'); player.toggleShuffle(); } });
  const repeatBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Повтор', onclick: () => { haptic('select'); player.cycleRepeat(); } });
  const external = h('button', { type: 'button', class: 'btn btn-secondary btn-sm fp-external', onclick: () => player.track && openExternal(player.track.externalUrl) });
  const previewNote = h('p', { class: 'fp-note' });
  const queueList = h('ol', { class: 'queue-list' });
  const queueBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Черга', html: icons.queue });

  const nowView = h('div', { class: 'fp-now' },
    h('div', { class: 'fp-art-wrap' }, art),
    h('div', { class: 'fp-info' }, h('div', { class: 'fp-text' }, title, artist), favBtn),
    h('div', { class: 'fp-progress' }, seek, h('div', { class: 'fp-times' }, cur, dur)),
    h('div', { class: 'fp-controls' },
      shuffleBtn,
      h('button', { type: 'button', class: 'icon-btn fp-skip', 'aria-label': 'Попередній', html: icons.prev, onclick: () => { haptic('light'); player.prev(); } }),
      playBtn,
      h('button', { type: 'button', class: 'icon-btn fp-skip', 'aria-label': 'Наступний', html: icons.next, onclick: () => { haptic('light'); player.next(); } }),
      repeatBtn),
    h('div', { class: 'fp-extra' }, external, queueBtn),
    previewNote);

  const queueView = h('div', { class: 'fp-queue', hidden: true },
    h('div', { class: 'fp-queue-head' },
      h('h3', {}, 'Черга'),
      h('div', { class: 'fp-queue-actions' },
        h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => { player.clearQueue(); setQueue(false); onClose(); } }, 'Очистити'),
        h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => setQueue(false) }, 'Готово'))),
    queueList);

  const el = h('div', { class: 'full-player', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Плеєр' },
    h('div', { class: 'fp-bg' }),
    h('div', { class: 'fp-top' },
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Згорнути', html: icons.chevronDown, onclick: onClose }),
      h('span', { class: 'fp-source' }),
      h('span', { class: 'icon-btn-spacer' })),
    nowView,
    queueView);

  let showQueue = false;
  function setQueue(on) {
    showQueue = on;
    haptic('select');
    queueView.hidden = !on;
    queueBtn.classList.toggle('active', on);
    queueBtn.setAttribute('aria-expanded', String(on));
    if (on) {
      renderQueue();
      queueList.querySelector('.is-current')?.scrollIntoView({ block: 'center' });
    }
  }
  queueBtn.addEventListener('click', () => setQueue(!showQueue));

  // --- перемотка: під час перетягування не оновлюємо повзунок із timeupdate
  let dragging = false;
  seek.addEventListener('input', () => {
    dragging = true;
    cur.textContent = formatTime((seek.value / 100) * player.duration);
  });
  seek.addEventListener('change', () => {
    player.seek((seek.value / 100) * player.duration);
    dragging = false;
  });

  function renderQueue() {
    const q = player.queue;
    const pos = player.queuePos;
    queueList.replaceChildren(...q.map((t, i) => h('li', { class: `queue-row${i === pos ? ' is-current' : ''}` },
      h('button', { type: 'button', class: 'queue-main', onclick: () => { haptic('light'); player.jumpTo(i); } },
        img(t.artwork, '', 'queue-art'),
        h('span', { class: 'track-meta' }, h('span', { class: 'track-title' }, t.title), h('span', { class: 'track-artist' }, t.artist))),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Прибрати з черги', html: icons.close, onclick: () => player.removeAt(i) }))));
    if (!q.length) queueList.append(h('li', { class: 'state-text' }, 'Черга порожня'));
  }

  let lastId = null;
  const renderState = () => {
    const t = player.track;
    if (!t) return;
    if (t.id !== lastId) {
      lastId = t.id;
      art.classList.remove('img-broken');
      art.src = t.artworkLarge || t.artwork || '';
      title.textContent = t.title;
      artist.textContent = t.artist;
      el.querySelector('.fp-source').textContent = t.provider === 'deezer' ? 'Deezer · прев’ю' : 'Audius';
      external.innerHTML = `${icons.external}<span>${t.provider === 'deezer' ? 'Слухати повністю в Deezer' : 'Відкрити в Audius'}</span>`;
      previewNote.textContent = t.isPreview ? 'Це 30-секундне прев’ю. Повний трек — у Deezer.' : '';
      el.style.setProperty('--fp-image', t.artwork ? `url("${encodeURI(t.artwork)}")` : 'none');
    }
    const playing = player.status === 'playing' || (player.status === 'loading' && player.wantPlaying);
    playBtn.innerHTML = playing ? icons.pause : icons.play;
    playBtn.setAttribute('aria-label', playing ? 'Пауза' : 'Відтворити');
    playBtn.classList.toggle('is-loading', player.status === 'loading' || player.buffering);
    shuffleBtn.classList.toggle('active', player.shuffle);
    shuffleBtn.setAttribute('aria-pressed', String(player.shuffle));
    repeatBtn.innerHTML = player.repeat === 'one' ? icons.repeatOne : icons.repeat;
    repeatBtn.classList.toggle('active', player.repeat !== 'off');
    repeatBtn.setAttribute('aria-label', { off: 'Повтор вимкнено', all: 'Повтор черги', one: 'Повтор треку' }[player.repeat]);
    renderFav();
    if (showQueue) renderQueue();
  };
  const renderFav = () => {
    const on = !!player.track && isFavorite(player.track.id);
    favBtn.innerHTML = on ? icons.heartFilled : icons.heart;
    favBtn.classList.toggle('active', on);
    favBtn.setAttribute('aria-label', on ? 'Прибрати з улюбленого' : 'В улюблене');
  };
  const renderTime = () => {
    const d = player.duration;
    const p = player.position;
    dur.textContent = formatTime(d);
    if (!dragging) {
      cur.textContent = formatTime(p);
      seek.value = d ? String((p / d) * 100) : '0';
    }
    seek.style.setProperty('--fill', `${d ? (p / d) * 100 : 0}%`);
  };

  player.addEventListener('state', renderState);
  player.addEventListener('time', renderTime);
  onFavoritesChange(renderFav);
  renderState();
  renderTime();

  // Свайп вниз по обкладинці закриває плеєр.
  let startY = null;
  nowView.addEventListener('touchstart', (e) => { if (!e.target.closest('input')) startY = e.touches[0].clientY; }, { passive: true });
  nowView.addEventListener('touchend', (e) => {
    if (startY !== null && e.changedTouches[0].clientY - startY > 90) onClose();
    startY = null;
  });

  return {
    el,
    open() {
      el.classList.add('open');
      renderState();
      renderTime();
    },
    close() {
      el.classList.remove('open');
    },
  };
}
