/* The goal's hard rules, checked in code rather than trusted to the prompt.
 *
 * The playbooks (api/coach/knowledge/) tell the model how to plan for a goal; a model that reads
 * them and still answers a strength plan with 15-rep main lifts on double progression is refused
 * here, and the error goes back on the one repair round like any other validator error. Only what
 * the evidence is firm about is a hard rule: the rep range and policy of the main lifts, and no
 * low-rep work in a muscle-building plan. Weekly volume stays advice in the playbook, because the
 * validator only sees eleven body parts and that is too coarse to refuse a plan over.
 *
 * Values come from the research behind the playbooks (see their Sources): hypertrophy is similar
 * across a wide range of loads near failure, strength wants heavy loads (about 80 % 1RM and up).
 * The playbooks state these rules word for word, so the model knows them before it answers.
 */

export const GOAL_RULES = Object.freeze({
  // A muscle-building day leads with two compounds; a strength day with one heavy lift, and what
  // follows it is support work that may sit in any range (5/3/1 with high-rep assistance).
  muscle: { mainSlots: 2, minReps: 5, mainReps: [5, 15], mainProg: ['double', 'triple', 'steady', 'linear'] },
  strength: { mainSlots: 1, mainReps: [1, 8], mainProg: ['linear', 'greyskull', 'undulating', 'steady'] }
});

const LABEL = { muscle: 'muscle-building', strength: 'strength' };

// A plan the validator cleaned carries `mode`; one from the payload may not, so the mode is read
// the way the app reads it: seconds make it timed, minutes cardio, anything else reps.
const modeOf = e => e.mode || (e.sec != null ? 'time' : e.min != null ? 'cardio' : 'reps');
const policyOf = (e, routine) => e.prog || routine.prog || 'linear';
// Per-side work logs the total of both sides (common.md); the rule is about one side's set.
const perSet = (e, v) => (typeof v === 'number' ? (e.side ? v / 2 : v) : null);

function mainIds(routine, goal) {
  return (routine.ex || []).filter(e => modeOf(e) === 'reps').slice(0, GOAL_RULES[goal].mainSlots).map(e => e.id);
}

// Every rule an exercise breaks, each with a key (routine, exercise, rule) so a review can tell a
// violation it caused from one the plan already had.
function exerciseViolations(e, routine, label, isMain, goal) {
  const rule = GOAL_RULES[goal];
  const at = `${label}: ${e.id}`;
  const key = k => `${routine.id}|${e.id}|${k}`;
  const top = perSet(e, e.reps);
  const low = perSet(e, e.repsMin ?? e.reps);
  const out = [];
  if (isMain) {
    const [lo, hi] = rule.mainReps;
    if ((low != null && low < lo) || (top != null && top > hi)) {
      const shown = e.repsMin != null && e.repsMin !== e.reps ? `${e.repsMin}-${e.reps}` : `${e.reps}`;
      out.push({ key: key('reps'), msg: `${at} is a main lift of a ${LABEL[goal]} plan, so ${shown} reps${e.side ? ' (both sides)' : ''} is out of range — use ${lo} to ${hi} reps${e.side ? ' per side' : ''}` });
    }
    const prog = policyOf(e, routine);
    if (!rule.mainProg.includes(prog)) {
      out.push({ key: key('prog'), msg: `${at} is a main lift of a ${LABEL[goal]} plan, so progression "${prog}" does not fit — use one of ${rule.mainProg.join(', ')}` });
    }
  } else if (rule.minReps && low != null && low < rule.minReps) {
    out.push({ key: key('min'), msg: `${at} has ${e.repsMin ?? e.reps} reps, too few for a ${LABEL[goal]} plan — use at least ${rule.minReps} reps` });
  }
  return out;
}

function routineViolations(routine, ri, goal) {
  const label = `${ri == null ? 'routine' : `routines[${ri}]`} "${routine.name || routine.id}"`;
  const main = new Set(mainIds(routine, goal));
  return (routine.ex || []).filter(e => modeOf(e) === 'reps')
    .flatMap(e => exerciseViolations(e, routine, label, main.has(e.id), goal));
}

/** Errors for a whole plan's routines under this goal, or [] (also for no goal). */
export function checkGoalPlan(routines, goal) {
  if (!GOAL_RULES[goal]) return [];
  return (routines || []).flatMap((r, ri) => routineViolations(r, ri, goal)).map(v => v.msg);
}

// The plan's routines with a review's (already validated) changes laid on, so each change is
// judged with the others applied: a reps change and a policy change that fix one lift together
// pass together. Types that cannot move a main lift are left out.
function applyChanges(routines, changes) {
  const copy = (routines || []).map(r => ({ ...r, ex: (r.ex || []).map(e => ({ ...e })) }));
  const byId = new Map(copy.map(r => [r.id, r]));
  let added = 0;
  for (const c of changes || []) {
    const t = c.target || {};
    if (c.type === 'add-routine') {
      const a = c.after || {};
      const r = { id: `added-${++added}`, name: a.name, ...(a.prog ? { prog: a.prog } : {}), ex: (a.ex || []).map(e => ({ ...e })) };
      copy.push(r); byId.set(r.id, r);
      continue;
    }
    const routine = byId.get(t.routineId);
    if (!routine) continue;
    if (c.type === 'remove-routine') { copy.splice(copy.indexOf(routine), 1); byId.delete(routine.id); continue; }
    if (c.type === 'routine-prog') { routine.prog = c.after; continue; }
    if (c.type === 'reorder' && Array.isArray(c.after)) {
      const pos = new Map(c.after.map((id, i) => [id, i]));
      routine.ex.sort((a, b) => (pos.get(a.id) ?? 99) - (pos.get(b.id) ?? 99));
      continue;
    }
    if (c.type === 'add-exercise') {
      const { position, ...ex } = c.after || {};
      const at = Number.isInteger(position) && position >= 0 && position <= routine.ex.length ? position : routine.ex.length;
      routine.ex.splice(at, 0, ex);
      continue;
    }
    const i = routine.ex.findIndex(e => e.id === t.exId);
    if (i < 0) continue;
    if (c.type === 'remove-exercise') { routine.ex.splice(i, 1); continue; }
    if (c.type === 'swap-exercise') {
      // The new exercise takes the old one's slot and prescription; what only described the old
      // one (per-side, bodyweight) goes, and what the change states wins.
      const { side: _s, bodyweight: _b, ...kept } = routine.ex[i];
      const a = c.after || {};
      routine.ex[i] = { ...kept, id: a.id, ...(a.reps != null ? { reps: a.reps } : {}) };
      continue;
    }
    if (c.type === 'exercise-prog') { routine.ex[i].prog = c.after; continue; }
    if (c.type === 'reps' || c.type === 'repsMin') routine.ex[i][c.type] = c.after;
  }
  return copy;
}

/**
 * Errors for a review's changes under this goal: violations the plan has once every change is
 * applied that it did not have before. A rule the person's own plan already broke, and the answer
 * left alone, is not the answer's fault; refusing it would make every review of that plan fail.
 */
export function checkGoalReview(routines, changes, goal) {
  if (!GOAL_RULES[goal]) return [];
  const before = new Set((routines || []).flatMap(r => routineViolations(r, null, goal)).map(v => v.key));
  return applyChanges(routines, changes).flatMap(r => routineViolations(r, null, goal))
    .filter(v => !before.has(v.key)).map(v => v.msg);
}
