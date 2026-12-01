// Чиста логіка черги (без DOM) — легко тестувати.
// state = { tracks: Track[], order: number[], pos: number, shuffle: boolean, repeat: 'off'|'all'|'one' }
// order — порядок відтворення (індекси в tracks), pos — позиція в order.

export const MAX_QUEUE = 300;

function shuffled(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const range = (n) => Array.from({ length: n }, (_, i) => i);

export function emptyQueue() {
  return { tracks: [], order: [], pos: -1, shuffle: false, repeat: 'off' };
}

export function createQueue(tracks, startIndex = 0, { shuffle = false, repeat = 'off' } = {}, rnd) {
  const list = tracks.slice(0, MAX_QUEUE);
  const start = Math.min(Math.max(startIndex, 0), Math.max(list.length - 1, 0));
  if (!list.length) return { ...emptyQueue(), shuffle, repeat };
  const order = shuffle ? [start, ...shuffled(range(list.length).filter((i) => i !== start), rnd)] : range(list.length);
  return { tracks: list, order, pos: shuffle ? 0 : start, shuffle, repeat };
}

export function currentTrack(s) {
  return s.pos >= 0 && s.pos < s.order.length ? s.tracks[s.order[s.pos]] : null;
}

/**
 * Позиція наступного треку або -1 (кінець черги).
 * auto=true — трек дограв сам (тоді repeat 'one' повторює той самий).
 */
export function nextPos(s, { auto = false } = {}) {
  if (!s.order.length) return -1;
  if (auto && s.repeat === 'one') return s.pos;
  if (s.pos + 1 < s.order.length) return s.pos + 1;
  return s.repeat === 'off' ? -1 : 0;
}

export function prevPos(s) {
  if (!s.order.length) return -1;
  if (s.pos > 0) return s.pos - 1;
  return s.repeat === 'all' ? s.order.length - 1 : 0;
}

export function goTo(s, pos, rnd) {
  // Повтор усієї черги в режимі shuffle — нове перемішування на кожному колі.
  if (s.shuffle && s.repeat === 'all' && pos === 0 && s.pos === s.order.length - 1 && s.order.length > 2) {
    const last = s.order[s.pos];
    const rest = shuffled(s.order.filter((i) => i !== last), rnd);
    return { ...s, order: [...rest, last], pos: 0 }; // щойно зіграний — в кінець нового кола
  }
  return { ...s, pos };
}

export function setShuffle(s, on, rnd) {
  if (on === s.shuffle) return s;
  const cur = s.order[s.pos];
  if (on) {
    const rest = shuffled(range(s.tracks.length).filter((i) => i !== cur), rnd);
    return { ...s, shuffle: true, order: cur === undefined ? rest : [cur, ...rest], pos: cur === undefined ? -1 : 0 };
  }
  return { ...s, shuffle: false, order: range(s.tracks.length), pos: cur === undefined ? -1 : cur };
}

export function cycleRepeat(s) {
  const next = { off: 'all', all: 'one', one: 'off' }[s.repeat] || 'off';
  return { ...s, repeat: next };
}

export function addToQueue(s, track) {
  if (s.tracks.length >= MAX_QUEUE) return s;
  const idx = s.tracks.length;
  return { ...s, tracks: [...s.tracks, track], order: [...s.order, idx], pos: s.pos < 0 ? 0 : s.pos };
}

export function playNextInQueue(s, track) {
  if (s.tracks.length >= MAX_QUEUE) return s;
  const idx = s.tracks.length;
  const order = s.order.slice();
  order.splice(s.pos + 1, 0, idx);
  return { ...s, tracks: [...s.tracks, track], order, pos: s.pos < 0 ? 0 : s.pos };
}

/** Видаляє трек на позиції відтворення `orderPos`. */
export function removeAt(s, orderPos) {
  if (orderPos < 0 || orderPos >= s.order.length) return s;
  const idx = s.order[orderPos];
  const tracks = s.tracks.filter((_, i) => i !== idx);
  const order = s.order.filter((_, p) => p !== orderPos).map((i) => (i > idx ? i - 1 : i));
  let pos = s.pos;
  if (orderPos < s.pos) pos -= 1;
  else if (orderPos === s.pos) pos = Math.min(pos, order.length - 1);
  return { ...s, tracks, order, pos: order.length ? pos : -1 };
}

/** Треки в порядку відтворення — для UI черги. */
export function playOrder(s) {
  return s.order.map((i) => s.tracks[i]);
}
