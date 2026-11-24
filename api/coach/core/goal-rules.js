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
 */

export const GOAL_RULES = Object.freeze({
  muscle: { minReps: 5, mainReps: [5, 15], mainProg: ['double', 'triple', 'steady', 'linear'] },
  strength: { mainReps: [1, 8], mainProg: ['linear', 'greyskull', 'undulating', 'steady'] }
});

/** How many leading rep exercises of a routine count as its main lifts. */
export const MAIN_SLOTS = 2;

const LABEL = { muscle: 'muscle-building', strength: 'strength' };

// A plan the validator cleaned carries `mode`; one from the payload may not, so the mode is read
// the way the app reads it: seconds make it timed, minutes cardio, anything else reps.
const modeOf = e => e.mode || (e.sec != null ? 'time' : e.min != null ? 'cardio' : 'reps');
const policyOf = (e, routine) => e.prog || routine.prog || 'linear';

function mainIds(routine) {
  return (routine.ex || []).filter(e => modeOf(e) === 'reps').slice(0, MAIN_SLOTS).map(e => e.id);
}

function checkExercise(e, routine, ri, isMain, goal) {
  const rule = GOAL_RULES[goal];
  const at = `${ri == null ? 'routine' : `routines[${ri}]`} "${routine.name || routine.id}": ${e.id}`;
  const errors = [];
  const reps = e.reps;
  if (isMain) {
    const [lo, hi] = rule.mainReps;
    if (typeof reps === 'number' && (reps < lo || reps > hi)) {
      errors.push(`${at} is a main lift of a ${LABEL[goal]} plan, so ${reps} reps is out of range — use ${lo} to ${hi} reps`);
    }
    const prog = policyOf(e, routine);
    if (!rule.mainProg.includes(prog)) {
      errors.push(`${at} is a main lift of a ${LABEL[goal]} plan, so progression "${prog}" does not fit — use one of ${rule.mainProg.join(', ')}`);
    }
  } else if (rule.minReps && typeof reps === 'number' && reps < rule.minReps) {
    errors.push(`${at} has ${reps} reps, too few for a ${LABEL[goal]} plan — use at least ${rule.minReps} reps`);
  }
  return errors;
}

function checkRoutine(routine, ri, goal) {
  const main = new Set(mainIds(routine));
  return (routine.ex || []).filter(e => modeOf(e) === 'reps')
    .flatMap(e => checkExercise(e, routine, ri, main.has(e.id), goal));
}

/** Errors for a whole plan's routines under this goal, or [] (also for no goal). */
export function checkGoalPlan(routines, goal) {
  if (!GOAL_RULES[goal]) return [];
  return (routines || []).flatMap((r, ri) => checkRoutine(r, ri, goal));
}

/** Errors for one review change (reps, routine-prog, exercise-prog) against the routine it edits. */
export function checkGoalChange(change, routine, goal) {
  if (!GOAL_RULES[goal] || !routine || !change) return [];
  const ri = null;
  if (change.type === 'routine-prog') return checkRoutine({ ...routine, prog: change.after }, ri, goal);
  const exId = change.target?.exId;
  const e = (routine.ex || []).find(x => x.id === exId);
  if (!e || modeOf(e) !== 'reps') return [];
  const changed = change.type === 'reps' ? { ...e, reps: change.after }
    : change.type === 'exercise-prog' ? { ...e, prog: change.after } : null;
  if (!changed) return [];
  return checkExercise(changed, routine, ri, mainIds(routine).includes(exId), goal);
}
