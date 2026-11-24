/* The goal's playbook rides at the end of the system prompt (core/prompt.js): hypertrophy or
 * strength plus biomechanics, for every task but the debrief, and nothing at all for any other
 * goal. The system part has to stay byte-identical per task and goal, or a local model's prefix
 * cache is lost on every job. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPromptParts, goalOf } from '../coach/core/prompt.js';
import { KNOWLEDGE } from '../coach/core/knowledge.js';

const p = goal => ({ coachProfile: { goal } });

test('goalOf normalises and only knows muscle and strength', () => {
  assert.equal(goalOf(p(' Muscle ')), 'muscle');
  assert.equal(goalOf(p('strength')), 'strength');
  assert.equal(goalOf(p('fatloss')), null);
  assert.equal(goalOf({}), null);
  assert.equal(goalOf(null), null);
});

test('muscle create gets hypertrophy and biomechanics after the rules', () => {
  const { system } = buildPromptParts('create', p('muscle'));
  assert.ok(system.endsWith(KNOWLEDGE.hypertrophy + '\n\n---\n\n' + KNOWLEDGE.biomechanics));
  assert.ok(!system.includes(KNOWLEDGE.strength));
});

test('strength review gets the strength playbook', () => {
  assert.ok(buildPromptParts('review', p('strength')).system.includes(KNOWLEDGE.strength));
});

test('ask and adapt get it too, debrief does not', () => {
  assert.ok(buildPromptParts('ask', p('muscle')).system.includes(KNOWLEDGE.hypertrophy));
  assert.ok(buildPromptParts('adapt', p('muscle')).system.includes(KNOWLEDGE.hypertrophy));
  assert.ok(!buildPromptParts('debrief', p('muscle')).system.includes(KNOWLEDGE.biomechanics));
});

test('no goal or another goal leaves the system prompt as today', () => {
  assert.equal(buildPromptParts('create', p('general')).system, buildPromptParts('create', {}).system);
  assert.ok(!buildPromptParts('create', {}).system.includes(KNOWLEDGE.biomechanics));
});

test('system prompt stays byte-identical for the same task and goal', () => {
  const a = buildPromptParts('create', { coachProfile: { goal: 'muscle', notes: 'x' } }).system;
  const b = buildPromptParts('create', { coachProfile: { goal: 'muscle', notes: 'y' } }).system;
  assert.equal(a, b);
});
