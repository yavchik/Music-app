import { h } from '../dom.js';
import { icons } from '../icons.js';
import { audius, deezer } from '../../providers/index.js';
import { MOODS } from '../../config/moods.js';
import { player } from '../../player/player.js';
import { haptic } from '../../platform/telegram.js';
import { asyncBlock } from '../components/states.js';
import { section, expandableList, playAllButton } from '../components/trackList.js';
import { toast } from '../components/toast.js';

function greeting() {
  const hr = new Date().getHours();
  if (hr < 5) return 'Доброї ночі';
  if (hr < 12) return 'Доброго ранку';
  if (hr < 18) return 'Доброго дня';
  return 'Доброго вечора';
}

/** Запускає добірку настрою одразу з картки (1 тап). */
async function playMood(mood, btn) {
  haptic('medium');
  btn.classList.add('is-loading');
  try {
    const tracks = await audius.getByMood(mood, { limit: 40 });
    if (!tracks.length) throw new Error('Добірка порожня');
    player.playList(tracks, Math.floor(Math.random() * Math.min(tracks.length, 15)));
  } catch (err) {
    haptic('error');
    toast(`${mood.name}: ${err?.message || 'не вдалося завантажити'}`, { kind: 'error' });
  } finally {
    btn.classList.remove('is-loading');
  }
}

export function moodGrid(onOpen) {
  return h('div', { class: 'mood-grid' }, MOODS.map((m) => {
    const playBtn = h('button', {
      type: 'button', class: 'mood-play', 'aria-label': `Слухати: ${m.name}`, html: icons.play,
      onclick: (e) => { e.stopPropagation(); playMood(m, playBtn); },
    });
    return h('div', { class: 'mood-card', style: { '--mood': m.color } },
      h('button', { type: 'button', class: 'mood-open', 'aria-label': `Відкрити добірку: ${m.name}`, onclick: () => { haptic('light'); onOpen(m.id); } },
        h('span', { class: 'mood-emoji', 'aria-hidden': 'true' }, m.emoji),
        h('span', { class: 'mood-name' }, m.name)),
      playBtn);
  }));
}

export function createHome({ openMood }) {
  let trending = [];
  let charts = [];

  const trendingBlock = asyncBlock(
    async (signal) => (trending = await audius.getTrending({ limit: 50, signal })),
    (tracks) => expandableList(tracks, 10, { numbered: true }),
  );
  const chartsBlock = asyncBlock(
    async (signal) => (charts = await deezer.getTrending({ limit: 50, signal })),
    (tracks) => expandableList(tracks, 10, { numbered: true }),
  );

  const el = h('div', { class: 'view view-home' },
    h('header', { class: 'page-head' }, h('p', { class: 'page-kicker' }, greeting()), h('h1', { class: 'page-title' }, 'Що слухаємо?')),
    section('Топ зараз', { subtitle: 'Audius · повні треки', actions: [playAllButton(() => trending)] }, trendingBlock),
    section('Настрій', { subtitle: 'Тапни ▶ — і грає' }, moodGrid(openMood)),
    section('Світові хіти', { subtitle: 'Deezer · прев’ю 30 с', actions: [playAllButton(() => charts)] }, chartsBlock));

  let lastLoad = Date.now();
  return {
    el,
    // Повернулися на головну через 15+ хв — оновлюємо (кеш сервера теж уже протух).
    onShow() {
      if (Date.now() - lastLoad > 15 * 60 * 1000) {
        lastLoad = Date.now();
        trendingBlock.reload();
        chartsBlock.reload();
      }
    },
  };
}
