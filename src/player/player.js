import { getStreamUrl } from '../providers/index.js';
import { local } from '../platform/storage.js';
import * as Q from './queue.js';

const STORAGE_KEY = 'player';
const SAVE_EVERY_MS = 5000;

/** Коротка тиша (WAV, 16 біт) — «розблоковує» <audio> на iOS з першого дотику. */
function silentWavUrl() {
  const rate = 22050;
  const samples = Math.round(rate * 0.1);
  const bytes = samples * 2;
  const buf = new ArrayBuffer(44 + bytes); // нулі = тиша
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, bytes, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

/**
 * Плеєр: один <audio> на весь застосунок, черга в пам'яті + localStorage.
 * Події: 'state' (статус/трек/черга/режими), 'time' (прогрес), 'notice' (повідомлення для тосту).
 */
export class Player extends EventTarget {
  constructor() {
    super();
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.setAttribute('playsinline', '');
    this.q = Q.emptyQueue();
    this.status = 'idle'; // idle | loading | playing | paused
    this.buffering = false;
    this.loadedId = null; // id треку, чий src зараз у <audio>
    this.loadToken = 0;
    this.pendingSeek = 0;
    this.errorStreak = 0;
    this.retriedId = null;
    this.wantPlaying = false; // користувач хоче, щоб грало (для відновлення після системної паузи)
    this.unlocked = false;
    this.lastSave = 0;

    this.restore();
    this.bindAudio();
    this.bindLifecycle();
  }

  // ---------- публічний API ----------

  get track() {
    return Q.currentTrack(this.q);
  }

  get queue() {
    return Q.playOrder(this.q);
  }

  get position() {
    return this.loadedId ? this.audio.currentTime || 0 : this.pendingSeek;
  }

  get duration() {
    const d = this.audio.duration;
    return this.loadedId && Number.isFinite(d) && d > 0 ? d : this.track?.duration || 0;
  }

  /** Запускає список з треку `index` (виклик з тапу по треку). */
  playList(tracks, index = 0) {
    if (!tracks?.length) return;
    const cur = this.track;
    const target = tracks[index];
    // Тап по треку, що вже грає, у тому самому списку — просто пауза/продовження.
    if (cur && target && cur.id === target.id && this.loadedId === cur.id && this.sameList(tracks)) {
      this.toggle();
      return;
    }
    this.q = Q.createQueue(tracks, index, { shuffle: this.q.shuffle, repeat: this.q.repeat });
    this.retriedId = null;
    this.errorStreak = 0;
    this.save(true);
    this.emitState();
    this.loadCurrent({ autoplay: true });
  }

  toggle() {
    if (!this.track) return;
    if (this.loadedId !== this.track.id) {
      this.loadCurrent({ autoplay: true, startAt: this.pendingSeek });
      return;
    }
    if (this.audio.paused) this.play();
    else this.pause();
  }

  play() {
    if (!this.track) return;
    if (this.loadedId !== this.track.id) {
      this.loadCurrent({ autoplay: true, startAt: this.pendingSeek });
      return;
    }
    this.wantPlaying = true;
    const p = this.audio.play();
    if (p?.catch) p.catch((err) => this.onPlayRejected(err));
  }

  pause() {
    this.wantPlaying = false;
    this.audio.pause();
    this.save(true);
  }

  next({ auto = false } = {}) {
    const pos = Q.nextPos(this.q, { auto });
    if (pos < 0) {
      if (auto) {
        // Черга скінчилася: лишаємо останній трек на паузі на початку.
        this.wantPlaying = false;
        this.audio.currentTime = 0;
        this.setStatus('paused');
      }
      return false;
    }
    if (auto && pos === this.q.pos) {
      // repeat one
      this.audio.currentTime = 0;
      this.play();
      return true;
    }
    this.q = Q.goTo(this.q, pos);
    this.afterMove();
    return true;
  }

  prev() {
    if (this.position > 3) {
      this.seek(0);
      return;
    }
    const pos = Q.prevPos(this.q);
    if (pos < 0 || pos === this.q.pos) {
      this.seek(0);
      return;
    }
    this.q = Q.goTo(this.q, pos);
    this.afterMove();
  }

  jumpTo(orderPos) {
    if (orderPos === this.q.pos) {
      this.toggle();
      return;
    }
    this.q = Q.goTo(this.q, orderPos);
    this.afterMove();
  }

  seek(seconds) {
    const t = Math.max(0, Math.min(seconds, this.duration || seconds));
    if (this.loadedId) this.audio.currentTime = t;
    else this.pendingSeek = t;
    this.emitTime();
  }

  seekBy(delta) {
    this.seek(this.position + delta);
  }

  toggleShuffle() {
    this.q = Q.setShuffle(this.q, !this.q.shuffle);
    this.save(true);
    this.emitState();
  }

  cycleRepeat() {
    this.q = Q.cycleRepeat(this.q);
    this.save(true);
    this.emitState();
  }

  enqueue(track) {
    const wasEmpty = !this.track;
    this.q = Q.addToQueue(this.q, track);
    this.save(true);
    this.emitState();
    if (wasEmpty) this.loadCurrent({ autoplay: true });
  }

  playNext(track) {
    const wasEmpty = !this.track;
    this.q = Q.playNextInQueue(this.q, track);
    this.save(true);
    this.emitState();
    if (wasEmpty) this.loadCurrent({ autoplay: true });
  }

  removeAt(orderPos) {
    const removingCurrent = orderPos === this.q.pos;
    this.q = Q.removeAt(this.q, orderPos);
    this.save(true);
    if (removingCurrent) {
      if (this.track) this.loadCurrent({ autoplay: !this.audio.paused });
      else this.stop();
    }
    this.emitState();
  }

  clearQueue() {
    this.q = { ...Q.emptyQueue(), shuffle: this.q.shuffle, repeat: this.q.repeat };
    this.stop();
    this.save(true);
    this.emitState();
  }

  get shuffle() {
    return this.q.shuffle;
  }

  get repeat() {
    return this.q.repeat;
  }

  get queuePos() {
    return this.q.pos;
  }

  // ---------- внутрішнє ----------

  sameList(tracks) {
    return tracks.length === this.q.tracks.length && tracks.every((t, i) => t.id === this.q.tracks[i]?.id);
  }

  afterMove() {
    this.retriedId = null;
    this.save(true);
    this.emitState();
    this.loadCurrent({ autoplay: true });
  }

  stop() {
    this.loadToken++;
    this.wantPlaying = false;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.loadedId = null;
    this.setStatus('idle');
  }

  async loadCurrent({ autoplay = true, startAt = 0, bust = false } = {}) {
    const track = this.track;
    if (!track) return;
    const token = ++this.loadToken;
    this.wantPlaying = autoplay;
    this.setStatus('loading');

    let url;
    try {
      url = await getStreamUrl(track);
    } catch (err) {
      if (token === this.loadToken) this.onTrackError(err);
      return;
    }
    if (token !== this.loadToken) return; // користувач уже перемкнув трек

    if (bust) url += `${url.includes('?') ? '&' : '?'}_r=${Date.now()}`;
    this.pendingSeek = startAt > 0 ? startAt : 0;
    this.loadedId = track.id;
    this.audio.src = url;
    this.dispatchEvent(new CustomEvent('trackchange', { detail: track }));
    if (autoplay) {
      const p = this.audio.play();
      if (p?.catch) p.catch((err) => token === this.loadToken && this.onPlayRejected(err));
    } else {
      this.setStatus('paused');
    }
  }

  onPlayRejected(err) {
    if (err?.name === 'AbortError') return; // src змінився під час старту — нормально
    if (err?.name === 'NotAllowedError') {
      this.wantPlaying = false;
      this.setStatus('paused');
      this.notice('Натисніть ▶, щоб почати відтворення');
      return;
    }
    this.onTrackError(err);
  }

  onTrackError(err) {
    const track = this.track;
    if (!track) return;
    console.warn('playback error', track.id, err);
    // Audius: /stream щоразу редіректить на вузол — одна повторна спроба часто допомагає.
    if (track.provider === 'audius' && this.retriedId !== track.id) {
      this.retriedId = track.id;
      this.loadCurrent({ autoplay: true, startAt: this.audio.currentTime || 0, bust: true });
      return;
    }
    this.errorStreak++;
    const canSkip = this.errorStreak < 3 && Q.nextPos(this.q) >= 0 && Q.nextPos(this.q) !== this.q.pos;
    this.notice(canSkip
      ? `Не вдалося відтворити «${track.title}» — вмикаю наступний`
      : `Не вдалося відтворити «${track.title}». Спробуйте інший трек`, 'error');
    this.loadedId = null;
    this.setStatus('paused');
    if (canSkip) setTimeout(() => this.next(), 1200);
  }

  /** Чи зараз у <audio> тихий кліп розблокування (його події ігноруємо). */
  isSilent() {
    return !this.loadedId || this.audio.src.startsWith('blob:');
  }

  bindAudio() {
    const a = this.audio;
    const on = (type, fn) => a.addEventListener(type, (e) => {
      if (!this.isSilent()) fn(e);
    });
    on('playing', () => {
      this.buffering = false;
      this.errorStreak = 0;
      this.setStatus('playing');
    });
    on('play', () => {
      this.wantPlaying = true;
    });
    on('pause', () => {
      if (this.status !== 'loading') this.setStatus('paused');
      this.save(true);
    });
    on('waiting', () => {
      this.buffering = true;
      this.emitState();
    });
    on('canplay', () => {
      if (this.buffering) {
        this.buffering = false;
        this.emitState();
      }
    });
    on('loadedmetadata', () => {
      if (this.pendingSeek > 0 && this.pendingSeek < a.duration - 1) a.currentTime = this.pendingSeek;
      this.pendingSeek = 0;
      this.emitTime();
    });
    on('timeupdate', () => {
      this.emitTime();
      this.save();
    });
    on('durationchange', () => this.emitTime());
    on('ended', () => this.next({ auto: true }));
    on('error', () => {
      if (!a.getAttribute('src')) return;
      this.onTrackError(a.error);
    });
  }

  bindLifecycle() {
    // iOS Safari / WKWebView (Telegram): play() дозволено лише в обробнику жесту користувача.
    // На першому дотику програємо тишу на ТОМУ САМОМУ <audio> — після цього WebKit дозволяє
    // play() і після await (добірки настроїв, Deezer, автоперехід на наступний трек).
    // touchend/click — події, які WebKit точно вважає жестом; пробуємо, доки не спрацює.
    const gestureEvents = ['touchend', 'click', 'keydown'];
    let unlocking = false;
    const unlock = () => {
      if (this.unlocked || unlocking) return;
      if (this.loadedId) {
        // Справжній трек уже завантажено в цьому ж жесті — його play() і розблокує елемент.
        this.unlocked = true;
        gestureEvents.forEach((e) => window.removeEventListener(e, unlock, true));
        return;
      }
      unlocking = true;
      const url = silentWavUrl();
      this.audio.src = url;
      const finish = (ok) => {
        unlocking = false;
        if (!this.loadedId && this.audio.src === url) {
          this.audio.pause();
          this.audio.removeAttribute('src');
        }
        URL.revokeObjectURL(url);
        // AbortError означає, що src замінив справжній трек — теж успіх.
        if (ok) {
          this.unlocked = true;
          gestureEvents.forEach((e) => window.removeEventListener(e, unlock, true));
        }
      };
      const p = this.audio.play();
      if (p?.then) p.then(() => finish(true), (err) => finish(err?.name === 'AbortError'));
      else finish(true);
    };
    gestureEvents.forEach((e) => window.addEventListener(e, unlock, { capture: true, passive: true }));

    const persist = () => this.save(true);
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        persist();
        return;
      }
      // Повернулися в застосунок: якщо система призупинила звук (згортання Mini App / iOS) — пробуємо продовжити.
      if (this.wantPlaying && this.loadedId && this.audio.paused && this.status !== 'loading') {
        const p = this.audio.play();
        if (p?.catch) {
          p.catch(() => {
            this.wantPlaying = false;
            this.notice('Відтворення призупинила система — натисніть ▶, щоб продовжити');
          });
        }
      }
    });
  }

  restore() {
    const saved = local.get(STORAGE_KEY);
    if (!saved?.tracks?.length || !Array.isArray(saved.order)) return;
    const q = {
      tracks: saved.tracks,
      order: saved.order.filter((i) => Number.isInteger(i) && i >= 0 && i < saved.tracks.length),
      pos: saved.pos,
      shuffle: !!saved.shuffle,
      repeat: ['off', 'all', 'one'].includes(saved.repeat) ? saved.repeat : 'off',
    };
    if (q.pos < 0 || q.pos >= q.order.length) q.pos = 0;
    this.q = q;
    this.pendingSeek = Number(saved.position) || 0;
    this.status = 'paused';
  }

  save(force = false) {
    const now = Date.now();
    if (!force && now - this.lastSave < SAVE_EVERY_MS) return;
    this.lastSave = now;
    local.set(STORAGE_KEY, {
      tracks: this.q.tracks,
      order: this.q.order,
      pos: this.q.pos,
      shuffle: this.q.shuffle,
      repeat: this.q.repeat,
      position: Math.floor(this.position),
    });
  }

  setStatus(s) {
    if (this.status === s) return;
    this.status = s;
    this.emitState();
  }

  emitState() {
    this.dispatchEvent(new Event('state'));
  }

  emitTime() {
    this.dispatchEvent(new Event('time'));
  }

  notice(message, kind = 'info') {
    this.dispatchEvent(new CustomEvent('notice', { detail: { message, kind } }));
  }
}

export const player = new Player();
