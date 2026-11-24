/* The goal playbooks the Coach reads (api/coach/knowledge/*.md, generated into core/knowledge.js):
 * the three of them exist, each cites where its rules come from, and none grows past the length
 * that keeps every prompt affordable. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { KNOWLEDGE } from '../coach/core/knowledge.js';

const words = s => s.split(/\s+/).filter(Boolean).length;

test('knowledge has the three playbooks', () => {
  assert.deepEqual(Object.keys(KNOWLEDGE).sort(), ['biomechanics', 'hypertrophy', 'strength']);
});

test('each playbook cites its sources and stays short', () => {
  for (const [k, v] of Object.entries(KNOWLEDGE)) {
    assert.match(v, /^## Sources$/m, k);
    assert.ok(words(v) <= 1500, `${k} has ${words(v)} words`);
  }
});
