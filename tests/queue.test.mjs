import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../src/player/queue.js';

const tracks = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
const seeded = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('створення черги та послідовне перемикання', () => {
  let s = Q.createQueue(tracks, 1);
  assert.equal(Q.currentTrack(s).id, 'b');
  s = Q.goTo(s, Q.nextPos(s));
  assert.equal(Q.currentTrack(s).id, 'c');
  s = Q.goTo(s, Q.prevPos(s));
  assert.equal(Q.currentTrack(s).id, 'b');
});

test('кінець черги: repeat off → -1, all → 0, one (auto) → той самий', () => {
  let s = Q.createQueue(tracks, 4);
  assert.equal(Q.nextPos(s), -1);
  s = { ...s, repeat: 'all' };
  assert.equal(Q.nextPos(s), 0);
  s = { ...s, repeat: 'one' };
  assert.equal(Q.nextPos(s, { auto: true }), 4);
  assert.equal(Q.nextPos(s), 0); // ручне «далі» при repeat one переходить далі
});

test('shuffle: поточний трек лишається першим, усі треки присутні', () => {
  const s = Q.createQueue(tracks, 2, { shuffle: true }, seeded(3));
  assert.equal(Q.currentTrack(s).id, 'c');
  assert.equal(s.order[0], 2);
  assert.deepEqual([...s.order].sort(), [0, 1, 2, 3, 4]);
});

test('вимкнення shuffle зберігає поточний трек', () => {
  let s = Q.createQueue(tracks, 0, { shuffle: true }, seeded(5));
  s = Q.goTo(s, 3);
  const cur = Q.currentTrack(s).id;
  s = Q.setShuffle(s, false);
  assert.equal(Q.currentTrack(s).id, cur);
  assert.deepEqual(s.order, [0, 1, 2, 3, 4]);
});

test('playNext вставляє одразу після поточного, addToQueue — в кінець', () => {
  let s = Q.createQueue(tracks, 1);
  s = Q.playNextInQueue(s, { id: 'x' });
  s = Q.addToQueue(s, { id: 'y' });
  assert.deepEqual(Q.playOrder(s).map((t) => t.id), ['a', 'b', 'x', 'c', 'd', 'e', 'y']);
  assert.equal(Q.currentTrack(s).id, 'b');
});

test('removeAt коректно зсуває поточну позицію', () => {
  let s = Q.createQueue(tracks, 2);
  s = Q.removeAt(s, 0);
  assert.equal(Q.currentTrack(s).id, 'c');
  s = Q.removeAt(s, s.pos); // видаляємо поточний
  assert.equal(Q.currentTrack(s).id, 'd');
  assert.deepEqual(Q.playOrder(s).map((t) => t.id), ['b', 'd', 'e']);
});

test('додавання в порожню чергу робить трек поточним', () => {
  const s = Q.addToQueue(Q.emptyQueue(), { id: 'z' });
  assert.equal(Q.currentTrack(s).id, 'z');
});

test('repeat cycle off → all → one → off', () => {
  let s = Q.emptyQueue();
  s = Q.cycleRepeat(s); assert.equal(s.repeat, 'all');
  s = Q.cycleRepeat(s); assert.equal(s.repeat, 'one');
  s = Q.cycleRepeat(s); assert.equal(s.repeat, 'off');
});

test('shuffle + repeat all: нове коло перемішується, щойно зіграний — останнім', () => {
  let s = Q.createQueue(tracks, 0, { shuffle: true, repeat: 'all' }, seeded(7));
  s = Q.goTo(s, 4);
  const last = s.order[4];
  s = Q.goTo(s, Q.nextPos(s), seeded(9));
  assert.equal(s.pos, 0);
  assert.equal(s.order[4], last);
  assert.deepEqual([...s.order].sort(), [0, 1, 2, 3, 4]);
});
