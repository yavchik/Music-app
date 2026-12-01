// Мапінг настроїв на джерела музики.
//
// audius.moods  — значення поля `mood` треку в Audius (об'єднуються через «АБО»).
//   Доступні: Peaceful, Romantic, Sentimental, Tender, Easygoing, Yearning, Sophisticated,
//   Sensual, Cool, Gritty, Melancholy, Serious, Brooding, Fiery, Defiant, Aggressive,
//   Rowdy, Excited, Energizing, Empowering, Stirring, Upbeat, Other.
// audius.genres — необов'язково, звужує добірку жанрами Audius (напр. 'Lo-Fi', 'Ambient',
//   'Electronic', 'House', 'Hip-Hop/Rap', 'Classical', 'Drum & Bass', 'Trap', 'Downtempo').
// deezer.playlistQuery — пошук плейлиста Deezer за запитом; береться перший плейлист з ≥20 треками.
// deezer.genreId       — або чарт жанру Deezer (/chart/{id}/tracks): 113 Dance, 165 R&B, 98 Classical…
// deezer.query         — або простий пошук треків Deezer (найменш точний варіант).
//
// Щоб додати настрій — просто допишіть об'єкт у масив.

export const MOODS = [
  {
    id: 'energy',
    name: 'Енергія',
    emoji: '⚡',
    color: '#f59e0b',
    audius: { moods: ['Energizing', 'Upbeat', 'Empowering'] },
    deezer: { playlistQuery: 'energy hits' },
  },
  {
    id: 'chill',
    name: 'Чил',
    emoji: '🌿',
    color: '#10b981',
    audius: { moods: ['Easygoing', 'Peaceful', 'Cool'], genres: ['Lo-Fi', 'Downtempo', 'R&B/Soul', 'Electronic'] },
    deezer: { playlistQuery: 'chill hits' },
  },
  {
    id: 'sad',
    name: 'Сум',
    emoji: '🌧️',
    color: '#6366f1',
    audius: { moods: ['Melancholy', 'Sentimental', 'Yearning'] },
    deezer: { playlistQuery: 'sad songs' },
  },
  {
    id: 'romance',
    name: 'Романтика',
    emoji: '💗',
    color: '#ec4899',
    audius: { moods: ['Romantic', 'Tender', 'Sensual'] },
    deezer: { playlistQuery: 'romantic songs' },
  },
  {
    id: 'focus',
    name: 'Фокус',
    emoji: '🎯',
    color: '#0ea5e9',
    audius: { moods: ['Peaceful', 'Sophisticated', 'Easygoing'], genres: ['Ambient', 'Lo-Fi', 'Classical'] },
    deezer: { playlistQuery: 'focus music' },
  },
  {
    id: 'party',
    name: 'Вечірка',
    emoji: '🎉',
    color: '#a855f7',
    audius: { moods: ['Excited', 'Upbeat', 'Fiery'], genres: ['House', 'Electronic', 'Tech House', 'Disco'] },
    deezer: { genreId: 113 },
  },
  {
    id: 'sport',
    name: 'Спорт',
    emoji: '🏃',
    color: '#ef4444',
    audius: { moods: ['Aggressive', 'Energizing', 'Fiery', 'Empowering'], genres: ['Hip-Hop/Rap', 'Trap', 'Drum & Bass', 'Dubstep', 'Hardstyle'] },
    deezer: { playlistQuery: 'workout hits' },
  },
  {
    id: 'sleep',
    name: 'Сон',
    emoji: '🌙',
    color: '#334155',
    audius: { moods: ['Peaceful', 'Tender'], genres: ['Ambient', 'Classical'] },
    deezer: { playlistQuery: 'sleep music' },
  },
];

export function getMood(id) {
  return MOODS.find((m) => m.id === id) || null;
}
