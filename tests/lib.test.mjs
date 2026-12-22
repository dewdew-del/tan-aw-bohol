import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coverSquare, fitInside, freeSlots, haversineKm, roadKm, rainSummary, shouldWarn, validateTours } from '../js/lib.js';
import { spots, TOP } from '../js/spots.js';
import { tours } from '../js/tours.js';

const tagb = { lat: 9.6539, lon: 123.866 };

test('haversine Tagbilaran to Chocolate Hills is about 32-36 km', () => {
  const km = haversineKm(tagb, { lat: 9.8297, lon: 124.1396 });
  assert.ok(km > 32 && km < 36, km);
});

test('roadKm is straight-line x 1.3', () => assert.equal(roadKm(10), 13));

test('every Top place id exists and has a photo', () => {
  for (const id of TOP) assert.ok(spots.find(s => s.id === id)?.img, `missing or no photo: ${id}`);
});

test('the database knows exactly the same places as the map', () => {
  const sql = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
  assert.deepEqual([...sql.matchAll(/^ {2}\('([\w-]+)'\)/gm)].map(m => m[1]).sort(), spots.map(s => s.id).sort());
});

test('coverSquare crops the middle of wide and tall photos', () => {
  assert.deepEqual(coverSquare(400, 300), { sx: 50, sy: 0, size: 300 });
  assert.deepEqual(coverSquare(300, 500), { sx: 0, sy: 100, size: 300 });
  assert.deepEqual(coverSquare(256, 256), { sx: 0, sy: 0, size: 256 });
});

test('review photos shrink to the long side, never grow, and use free slots', () => {
  assert.deepEqual(fitInside(4000, 3000, 1200), { w: 1200, h: 900 });
  assert.deepEqual(fitInside(3000, 4000, 1200), { w: 900, h: 1200 });
  assert.deepEqual(fitInside(800, 600, 1200), { w: 800, h: 600 });
  assert.deepEqual(freeSlots(['2.jpg?v=1734850000000'], 3), [1, 3]);
  assert.deepEqual(freeSlots([], 3), [1, 2, 3]);
});

test('there are 28 spots with coordinates', () => {
  assert.equal(spots.length, 28);
  assert.ok(spots.every(s => s.id && typeof s.lat === 'number' && typeof s.lon === 'number'));
});

test('rainSummary(null) is null', () => assert.equal(rainSummary(null, '2026-11-20T10:30'), null));

test('rainSummary picks the hour at/after now', () => {
  const hourly = {
    time: ['2026-11-20T09:00', '2026-11-20T10:00', '2026-11-20T11:00', '2026-11-20T12:00', '2026-11-20T13:00', '2026-11-20T14:00'],
    precipitation_probability: [90, 10, 20, 70, 30, 99],
  };
  const s = rainSummary(hourly, '2026-11-20T10:30');
  assert.equal(s.now, 10);        // current hour 10:00
  assert.equal(s.next3Max, 70);   // 10,11,12
  assert.equal(s.next12[0].time, '2026-11-20T10:00');
});

test('shouldWarn at 50%', () => {
  assert.equal(shouldWarn({ next3Max: 50 }), true);
  assert.equal(shouldWarn({ next3Max: 49 }), false);
  assert.equal(shouldWarn(null), false);
});

test('validateTours reports link to unknown scene', () => {
  const bad = { x: { firstScene: 'a', scenes: { a: { title: 'A', panorama: 'p', hotSpots: [{ type: 'scene', sceneId: 'zzz' }] } } } };
  assert.equal(validateTours(bad).length, 1);
});

test('real tours data is valid and points at real spots', () => {
  assert.deepEqual(validateTours(tours), []);
  for (const id of Object.keys(tours)) assert.ok(spots.some(s => s.id === id), id);
});

test('rainSummary todayMax covers the rest of today only', () => {
  const hourly = {
    time: ['2026-11-20T09:00', '2026-11-20T10:00', '2026-11-20T15:00', '2026-11-20T23:00', '2026-11-21T00:00', '2026-11-21T01:00'],
    precipitation_probability: [95, 10, 60, 40, 90, 99],
  };
  const s = rainSummary(hourly, '2026-11-20T10:30');
  assert.equal(s.todayMax, 60); // 9:00 already passed; tomorrow's 90/99 excluded
});
