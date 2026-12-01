// Шар провайдерів. Кожен провайдер реалізує однаковий інтерфейс,
// тож UI не знає, звідки музика, — джерело можна замінити або додати нове.
//
// interface MusicProvider {
//   id: string;                                   // 'audius' | 'deezer' | ...
//   label: string;                                // назва для UI
//   fullTracks: boolean;                          // false → лише прев'ю
//   getTrending(opts?): Promise<Track[]>;
//   getByMood(mood, opts?): Promise<Track[]>;     // mood — об'єкт із config/moods.js
//   search(query, opts?): Promise<Track[]>;
//   getStreamUrl(track): Promise<string>;         // URL для <audio src>, викликається перед відтворенням
// }
//
// Track (нормалізований):
// { id: 'audius:abc', sourceId, provider, title, artist, artwork, artworkLarge,
//   duration (сек, що реально звучить), isPreview, externalUrl, previewUrl? }

import { audius } from './audius.js';
import { deezer } from './deezer.js';

const providers = { audius, deezer };

export function getProvider(id) {
  const p = providers[id];
  if (!p) throw new Error(`Невідомий провайдер: ${id}`);
  return p;
}

export function getStreamUrl(track) {
  return getProvider(track.provider).getStreamUrl(track);
}

export { audius, deezer };
