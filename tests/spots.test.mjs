import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { spots } from '../js/spots.js';

test('every spot has a photo file', () => {
  for (const s of spots) assert.ok(s.img && existsSync(new URL('../' + s.img, import.meta.url)), s.id);
});
