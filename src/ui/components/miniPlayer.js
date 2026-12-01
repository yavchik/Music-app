import { h, img } from '../dom.js';
import { icons } from '../icons.js';
import { player } from '../../player/player.js';
import { haptic } from '../../platform/telegram.js';

export function createMiniPlayer({ onOpen }) {
  const art = img('', '', 'mini-art');
  const title = h('span', { class: 'mini-title' });
  const artist = h('span', { class: 'mini-artist' });
  const progress = h('div', { class: 'mini-progress-bar' });
  const playBtn = h('button', {
    type: 'button', class: 'icon-btn mini-play', 'aria-label': 'Відтворити',
    onclick: (e) => { e.stopPropagation(); haptic('light'); player.toggle(); },
  });
  const nextBtn = h('button', {
    type: 'button', class: 'icon-btn', 'aria-label': 'Наступний', html: icons.next,
    onclick: (e) => { e.stopPropagation(); haptic('light'); player.next(); },
  });

  const el = h('div', { class: 'mini-player', hidden: true },
    h('div', { class: 'mini-progress' }, progress),
    h('button', { type: 'button', class: 'mini-open', 'aria-label': 'Відкрити плеєр', onclick: onOpen },
      art, h('span', { class: 'mini-meta' }, title, artist)),
    playBtn, nextBtn);

  let lastId = null;
  const renderState = () => {
    const t = player.track;
    el.hidden = !t;
    document.body.classList.toggle('has-player', !!t);
    if (!t) return;
    if (t.id !== lastId) {
      lastId = t.id;
      art.classList.remove('img-broken');
      art.src = t.artwork || '';
      title.textContent = t.title;
      artist.textContent = t.isPreview ? `${t.artist} · прев’ю` : t.artist;
    }
    const playing = player.status === 'playing' || (player.status === 'loading' && player.wantPlaying);
    playBtn.innerHTML = playing ? icons.pause : icons.play;
    playBtn.setAttribute('aria-label', playing ? 'Пауза' : 'Відтворити');
    el.classList.toggle('is-loading', player.status === 'loading' || player.buffering);
  };
  const renderTime = () => {
    const d = player.duration;
    progress.style.transform = `scaleX(${d ? Math.min(player.position / d, 1) : 0})`;
  };

  player.addEventListener('state', renderState);
  player.addEventListener('time', renderTime);
  renderState();
  renderTime();
  return el;
}
