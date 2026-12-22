import { test } from 'node:test';
import assert from 'node:assert/strict';
import { visit } from '../js/visit.js';
import { spots } from '../js/spots.js';

test('visitor info belongs to real spots, says something and names its source', () => {
  for (const [id, v] of Object.entries(visit)) {
    assert.ok(spots.some(s => s.id === id), id);
    assert.ok(v.src.startsWith('https://') && (v.fee || v.hours), id);
    for (const k of Object.keys(v)) assert.ok(['fee', 'hours', 'stay', 'tip', 'src'].includes(k), `${id}: ${k}`);
  }
});
