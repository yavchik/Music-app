// Media Session API: назва, виконавець, обкладинка й кнопки на екрані блокування / в шторці.
// Працює в PWA (Chrome Android, Safari iOS 15+, десктопні браузери). У WebView Telegram
// підтримка залежить від клієнта (див. README → «Фонове відтворення»).

export function setupMediaSession(player) {
  if (!('mediaSession' in navigator)) return;
  const ms = navigator.mediaSession;

  // seekbackward/seekforward свідомо НЕ реєструємо: на iOS вони замінюють кнопки
  // «попередній/наступний трек» на екрані блокування кнопками ±10 с.
  const handlers = {
    play: () => player.play(),
    pause: () => player.pause(),
    previoustrack: () => player.prev(),
    nexttrack: () => player.next(),
    seekto: (d) => player.seek(d.seekTime),
    stop: () => player.pause(),
  };
  for (const [action, fn] of Object.entries(handlers)) {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      /* дія не підтримується цим браузером */
    }
  }

  let lastId = null;
  const updateMeta = () => {
    const t = player.track;
    if (!t) {
      ms.metadata = null;
      lastId = null;
      return;
    }
    if (t.id === lastId) return;
    lastId = t.id;
    const artwork = [];
    if (t.artwork) artwork.push({ src: t.artwork, sizes: '480x480', type: 'image/jpeg' });
    if (t.artworkLarge && t.artworkLarge !== t.artwork) artwork.push({ src: t.artworkLarge, sizes: '1000x1000', type: 'image/jpeg' });
    ms.metadata = new MediaMetadata({
      title: t.title,
      artist: t.artist,
      album: t.isPreview ? 'Deezer · прев’ю 30 с' : 'Audius',
      artwork,
    });
  };

  let lastPosUpdate = 0;
  const updatePosition = (force) => {
    if (!ms.setPositionState) return;
    const now = Date.now();
    if (!force && now - lastPosUpdate < 1000) return;
    lastPosUpdate = now;
    const duration = player.duration;
    if (!duration || !Number.isFinite(duration)) return;
    try {
      ms.setPositionState({
        duration,
        position: Math.min(player.position, duration),
        playbackRate: player.audio.playbackRate || 1,
      });
    } catch {
      /* ignore */
    }
  };

  player.addEventListener('state', () => {
    updateMeta();
    ms.playbackState = player.status === 'playing' ? 'playing' : player.track ? 'paused' : 'none';
    updatePosition(true);
  });
  player.addEventListener('time', () => updatePosition(false));
  updateMeta();
}
