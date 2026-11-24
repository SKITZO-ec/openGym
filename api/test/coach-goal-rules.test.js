/* The goal's hard rules (core/goal-rules.js): the main lifts of a muscle-building plan sit in a
 * hypertrophy rep range on a rep-range-friendly policy, those of a strength plan are heavy and on
 * a load-driven policy. The validator refuses what breaks them, so the one repair round fixes it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkGoalPlan, checkGoalReview } from '../coach/core/goal-rules.js';
import { validatePlan, validateReview } from '../coach/core/validate.js';

const r = (ex, prog = 'linear') => ({ id: 'r1', name: 'A', prog, ex });
const e = (id, reps, prog, mode = 'reps') => ({ id, mode, ...(mode === 'time' ? { sec: 30 } : { reps }), ...(prog ? { prog } : {}) });

test('a sound hypertrophy routine passes', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 8, 'double'), e('0027', 10, 'double'), e('0100', 15)])], 'muscle'), []);
});

test('hypertrophy refuses a 3-rep main lift', () => {
  const errs = checkGoalPlan([r([e('0025', 3), e('0027', 10)])], 'muscle');
  assert.equal(errs.length, 1);
  assert.match(errs[0], /main lift/);
});

test('hypertrophy refuses reps under 5 on any exercise', () => {
  assert.equal(checkGoalPlan([r([e('0025', 8), e('0027', 10), e('0100', 4)])], 'muscle').length, 1);
});

test('hypertrophy refuses a greyskull main lift', () => {
  assert.equal(checkGoalPlan([r([e('0025', 8, 'greyskull'), e('0027', 10)])], 'muscle').length, 1);
});

test('strength refuses a 15-rep main lift', () => {
  assert.equal(checkGoalPlan([r([e('0025', 15), e('0027', 5)])], 'strength').length, 1);
});

test('strength refuses a double-progression main lift', () => {
  assert.equal(checkGoalPlan([r([e('0025', 5, 'double'), e('0027', 5)])], 'strength').length, 1);
});

test('strength accepts high-rep accessories after the main lifts', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 5), e('0027', 5), e('0100', 15, 'double')])], 'strength'), []);
});

test('timed and cardio entries do not take a main slot', () => {
  assert.deepEqual(checkGoalPlan([r([e('3419', 0, 'time', 'time'), e('0025', 5), e('0027', 5), e('0100', 12)])], 'strength'), []);
});

test('the routine policy applies when the exercise has none', () => {
  assert.equal(checkGoalPlan([r([e('0025', 5), e('0027', 5)], 'double')], 'strength').length, 1);
});

test('no goal means no rules', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 30)])], null), []);
});

const ch = (type, target, after) => ({ type, target, after });

test('a review change that breaks a main lift is refused', () => {
  const routines = [r([e('0025', 5), e('0027', 5)])];
  assert.equal(checkGoalReview(routines, [ch('reps', { routineId: 'r1', exId: '0025' }, 15)], 'strength').length, 1);
  assert.deepEqual(checkGoalReview(routines, [ch('reps', { routineId: 'r1', exId: '0025' }, 3)], 'strength'), []);
});

test('a routine-prog change is checked against that routine', () => {
  const routines = [r([e('0025', 5), e('0027', 5)])];
  assert.ok(checkGoalReview(routines, [ch('routine-prog', { routineId: 'r1' }, 'double')], 'strength').length > 0);
  assert.deepEqual(checkGoalReview(routines, [ch('exercise-prog', { routineId: 'r1', exId: '0025' }, 'undulating')], 'strength'), []);
});

test('changes that fix a main lift together pass, each judged with the other applied', () => {
  const routines = [r([e('0025', 10, 'double'), e('0027', 5)])];
  const fix = [ch('reps', { routineId: 'r1', exId: '0025' }, 5), ch('exercise-prog', { routineId: 'r1', exId: '0025' }, 'linear')];
  assert.deepEqual(checkGoalReview(routines, fix, 'strength'), []);
});

test('a violation the plan already had and the answer did not cause is not held against it', () => {
  const routines = [r([e('0025', 8), e('0027', 10), e('0100', 3)])];
  assert.deepEqual(checkGoalReview(routines, [ch('routine-prog', { routineId: 'r1' }, 'double')], 'muscle'), []);
});

test('reorder, swap, add-exercise and add-routine cannot put a non-conforming main lift in', () => {
  const routines = [r([e('0025', 5), e('0027', 5), e('0100', 15, 'double')])];
  assert.ok(checkGoalReview(routines, [ch('reorder', { routineId: 'r1' }, ['0100', '0025', '0027'])], 'strength').length > 0);
  assert.ok(checkGoalReview(routines, [ch('swap-exercise', { routineId: 'r1', exId: '0025' }, { id: '0043', reps: 15 })], 'strength').length > 0);
  assert.ok(checkGoalReview(routines, [ch('add-exercise', { routineId: 'r1' }, { id: '0043', sets: 3, reps: 15, prog: 'double', position: 0 })], 'strength').length > 0);
  assert.ok(checkGoalReview(routines, [ch('add-routine', {}, { name: 'B', ex: [{ id: '0043', sets: 3, mode: 'reps', reps: 15, prog: 'double' }] })], 'strength').length > 0);
});

test('a low repsMin breaks the muscle floor even when reps is high enough', () => {
  const routines = [r([e('0025', 8), e('0027', 10), e('0100', 12)])];
  assert.equal(checkGoalReview(routines, [ch('repsMin', { routineId: 'r1', exId: '0100' }, 3)], 'muscle').length, 1);
});

test('per-side exercises are judged per side', () => {
  const side = { id: '0410', mode: 'reps', reps: 20, side: true };
  assert.deepEqual(checkGoalPlan([r([e('0025', 8), side])], 'muscle'), []);
  assert.deepEqual(checkGoalPlan([r([{ ...side, reps: 10 }, e('0027', 10)])], 'strength'), []);
});

test('a strength day is one heavy main lift, then support work in any range', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 5), e('0085', 10, 'double')])], 'strength'), []);
});

const plan = reps => ({
  coach_contract: 1,
  week: { 1: 'r1' },
  routines: [{ id: 'r1', name: 'A', ex: [{ id: '0001', sets: 3, reps }, { id: '0002', sets: 3, reps: 5 }] }]
});

test('validatePlan refuses a strength plan whose main lift is 15 reps', () => {
  const res = validatePlan(plan(15), { goal: 'strength' });
  assert.equal(res.ok, false);
  assert.ok(res.errors.some(x => /main lift/.test(x)));
});

test('validatePlan accepts the same plan with no goal', () => {
  assert.equal(validatePlan(plan(15), { goal: null }).ok, true);
});

test('validateReview refuses a reps change that breaks the goal', () => {
  const current = { routines: [{ id: 'r1', name: 'A', prog: 'linear', ex: [{ id: '0001', sets: 3, reps: 5 }, { id: '0002', sets: 3, reps: 5 }] }], week: { 1: ['r1'] } };
  const answer = { coach_contract: 1, summary: 's', changes: [{ type: 'reps', target: { routineId: 'r1', exId: '0001' }, before: 5, after: 15, why: 'w' }] };
  assert.equal(validateReview(answer, current, { goal: 'strength' }).ok, false);
  assert.equal(validateReview(answer, current, { goal: null }).ok, true);
});
