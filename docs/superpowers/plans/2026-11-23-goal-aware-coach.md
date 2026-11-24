# Coach por objetivo e importación de rutinas por JSON. Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el Coach planee distinto para hipertrofia y para fuerza, con conocimiento citado y reglas que el código hace cumplir, y que la app importe varias rutinas desde un JSON con ejercicios por nombre.

**Architecture:** El conocimiento son markdown en `api/coach/knowledge/`, generados a un módulo ES igual que los prompts, y se agregan al prompt de sistema según `coachProfile.goal`. Un módulo puro `goal-rules.js` revisa planes y cambios de revisión, y sus errores entran en la ronda de reparación existente. La importación agrega un formato `opengym_routines` al lector de JSON de `import-apps.js`, reutilizando `routineResolver`, la pantalla de revisión y `mergeImportedRoutines`.

**Tech Stack:** Node 22, `node --test` (api), React 19 + Vite + vitest (frontend). JavaScript plano, sin TypeScript ni linter.

**Spec:** `docs/superpowers/specs/2026-11-23-goal-aware-coach-design.md`

## Global Constraints

- No se modifica `frontend/src/lib/progression.js`. El motor sigue fijando las cargas.
- Todo lo nuevo del Coach va en `api/coach/core/` y corre en Node simple y bajo Vite, sin leer archivos en ejecución.
- El prompt de sistema queda idéntico para todos los trabajos de la misma tarea y el mismo objetivo. Nada del usuario ni del día.
- Solo `muscle` y `strength` reciben playbook. `general`, `fatloss`, `endurance` y sin objetivo quedan exactamente como hoy.
- Debrief no recibe playbook.
- Cada playbook no pasa de 1.500 palabras y cada regla lleva su fuente.
- Los playbooks se escriben en inglés, como los demás prompts.
- El JSON de rutinas no trae pesos. Un ejercicio sin nombre ni id, o con un id que no existe, rechaza el archivo completo.
- Toda cadena nueva visible pasa por `t()`/`tn()` y debe pasar `node scripts/check-locales.mjs` y `node scripts/check-source-strings.mjs --strict`.
- Estilo del repo a mano. Comentarios que expliquen el porqué, como el código vecino.

## Review Focus

1. Un plan que el validador rechaza dos veces por reglas de objetivo es un trabajo fallido. Esperado, las reglas solo miran los dos primeros ejercicios de rutinas con al menos un ejercicio de reps, y un plan con ejercicios de tiempo o cardio al inicio no falla por eso (test en Task 3).
2. Un perfil con `goal` en mayúsculas o con espacios (`" Muscle "`). Esperado, se normaliza y recibe su playbook (test en Task 2).
3. Un JSON con nombres en español o con errores de tipeo que `matchExercise` no resuelve. Esperado, se crea ejercicio propio y aparece en la lista de no encontrados de la revisión, nunca se descarta (test en Task 4).
4. Un JSON con BOM, comas finales o 200 rutinas. Esperado, BOM aceptado, JSON inválido da error de lectura, más de 20 rutinas rechaza con mensaje (tests en Task 4).
5. Importar el mismo JSON dos veces, la segunda con la semana activada. Esperado, no duplica rutinas y no programa días con rutinas que no se agregaron (test en Task 5).

---

### Task 1: Base de conocimiento y su generación

**Files:**
- Create: `api/coach/knowledge/hypertrophy.md`, `api/coach/knowledge/strength.md`, `api/coach/knowledge/biomechanics.md`
- Modify: `scripts/build-coach-assets.mjs` (bloque nuevo `// --- knowledge ---` después de `// --- prompts ---`)
- Create (generado y versionado): `api/coach/core/knowledge.js`
- Test: `api/test/coach-knowledge.test.js`

**Interfaces:**
- Produces: `export const KNOWLEDGE = Object.freeze({ hypertrophy: string, strength: string, biomechanics: string })` en `api/coach/core/knowledge.js`.

- [ ] **Step 1: Investigar y escribir los tres playbooks**

Buscar con WebSearch y verificar cada cifra en la fuente original (meta-análisis, posturas de consenso). Mínimo a cubrir y citar:
- hypertrophy: series semanales por músculo según experiencia (dosis-respuesta, p. ej. Schoenfeld 2017; Pelland 2024 si se confirma), rango de carga amplio con proximidad al fallo 0 a 3 RIR, frecuencia 2 veces por músculo por semana, descansos de 90 s o más en compuestos, cuándo usar `double`, `triple`, `steady`, `linear` del motor.
- strength: especificidad de carga (1 a 6 reps en el básico, >80 % 1RM), RIR 1 a 3, descansos 2 a 5 min, cuándo usar `linear`, `greyskull`, `undulating`, `steady`, deload.
- biomechanics: por patrón (empuje horizontal y vertical, tirón, sentadilla, bisagra, aislamiento) rango completo, entrenamiento en posición alargada, estabilidad del ejercicio, ángulos que reparten la carga entre músculos.

Formato de cada archivo: título `# Playbook: <goal>`, secciones cortas con reglas en viñetas, y una sección `## Sources` con autor, año, título y DOI o URL. Escribir como reglas para el modelo, en el tono de `api/coach/prompts/common.md`. Recordar al inicio que la regla 4 de `common.md` (no fijar cargas) sigue mandando.

Anotar en el mensaje de commit los valores finales que alimentan `GOAL_RULES` de la Task 3, si difieren de los provisionales.

- [ ] **Step 2: Escribir el test que falla**

```js
// api/test/coach-knowledge.test.js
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
```

- [ ] **Step 3: Correr y ver que falla**

Run: `cd api && node --test test/coach-knowledge.test.js`
Expected: FAIL, no existe `knowledge.js`.

- [ ] **Step 4: Generar `knowledge.js` desde el script**

En `build-coach-assets.mjs`, mismo patrón que el bloque de prompts: leer `api/coach/knowledge/*.md` ordenados, cabecera `/* GENERATED by scripts/build-coach-assets.mjs from api/coach/knowledge/*.md — edit those, not this. */`, exportar `KNOWLEDGE` congelado, empujar a `outputs` para que `--check` también lo cubra. Correr `node scripts/build-coach-assets.mjs`.

- [ ] **Step 5: Correr el test y el check**

Run: `cd api && node --test test/coach-knowledge.test.js && cd .. && node scripts/build-coach-assets.mjs --check`
Expected: PASS y el check sin diferencias.

- [ ] **Step 6: Commit**

```bash
git add api/coach/knowledge scripts/build-coach-assets.mjs api/coach/core/knowledge.js api/test/coach-knowledge.test.js
git commit -m "coach: hypertrophy, strength and biomechanics playbooks with sources"
```

---

### Task 2: Playbook en el prompt según el objetivo

**Files:**
- Modify: `api/coach/core/prompt.js` (`buildPromptParts`)
- Test: `api/test/coach-goal-prompt.test.js`

**Interfaces:**
- Consumes: `KNOWLEDGE` (Task 1).
- Produces: `export function goalOf(payload) -> 'muscle' | 'strength' | null` y `export function playbookFor(task, goal) -> string` en `prompt.js`. `goalOf` es la única normalización del objetivo y la usa también la Task 3.

- [ ] **Step 1: Escribir el test que falla**

```js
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
});
test('system prompt stays byte-identical for the same task and goal', () => {
  const a = buildPromptParts('create', { coachProfile: { goal: 'muscle', notes: 'x' } }).system;
  const b = buildPromptParts('create', { coachProfile: { goal: 'muscle', notes: 'y' } }).system;
  assert.equal(a, b);
});
```

- [ ] **Step 2: Correr y ver que falla**

Run: `cd api && node --test test/coach-goal-prompt.test.js`
Expected: FAIL, `goalOf` no exportado.

- [ ] **Step 3: Implementar**

`goalOf`: `String(payload?.coachProfile?.goal ?? '').trim().toLowerCase()`, devuelve el valor si es `muscle` o `strength`, si no `null`. `playbookFor(task, goal)`: cadena vacía si `goal` es null o `task === 'debrief'`; si no, `KNOWLEDGE[goal === 'muscle' ? 'hypertrophy' : 'strength'] + '\n\n---\n\n' + KNOWLEDGE.biomechanics`. En `buildPromptParts`, si el playbook no está vacío, `system += '\n\n---\n\n' + playbook`. Actualizar el comentario de la función para decir que el prefijo es estable por tarea y objetivo.

- [ ] **Step 4: Correr este test, la suite de api y la paridad móvil**

Run: `cd api && npm test && cd ../frontend && npx vitest run src/lib/coach-parity.test.js`
Expected: PASS en todo.

- [ ] **Step 5: Commit**

```bash
git add api/coach/core/prompt.js api/test/coach-goal-prompt.test.js
git commit -m "coach: add the goal's playbook to the system prompt"
```

---

### Task 3: Reglas duras por objetivo en el validador

**Files:**
- Create: `api/coach/core/goal-rules.js`
- Modify: `api/coach/core/validate.js` (`validatePlan`, `validateReview`), `api/coach/core/pipeline.js` (pasar `goal` en el ctx de los dos)
- Modify: `docs/AI_COACH.md` (sección nueva "Goal playbooks")
- Test: `api/test/coach-goal-rules.test.js`

**Interfaces:**
- Consumes: `goalOf(payload)` (Task 2).
- Produces:
  - `export const GOAL_RULES = { muscle: { minReps: 5, mainReps: [5, 12], mainProg: ['double', 'triple', 'steady', 'linear'] }, strength: { mainReps: [1, 8], mainProg: ['linear', 'greyskull', 'undulating', 'steady'] } }` (valores provisionales del spec, sustituir por los confirmados en la Task 1).
  - `export const MAIN_SLOTS = 2`
  - `export function checkGoalPlan(routines, goal) -> string[]`, donde `routines` es la lista ya limpiada que arma `validatePlan` (`{ id, prog, ex: [{ id, mode, reps, prog }] }`).
  - `export function checkGoalChange(change, routine, goal) -> string[]` para un cambio de revisión de tipo `reps`, `routine-prog` o `exercise-prog`.
  - `validatePlan(data, ctx)` y `validateReview(data, plan, ctx)` leen `ctx.goal`.

Reglas:
- "Principales" son los primeros `MAIN_SLOTS` ejercicios con `mode === 'reps'` de cada rutina.
- La política efectiva de un ejercicio es `ex.prog || routine.prog || 'linear'`.
- `muscle`: un principal con reps fuera de `mainReps` o política fuera de `mainProg` es error. Cualquier ejercicio de reps con `reps < minReps` es error.
- `strength`: un principal con reps fuera de `mainReps` o política fuera de `mainProg` es error.
- Mensaje de error, para la ronda de reparación: `routines[<i>] "<name>": <exId> is a main lift of a <goal> plan, so <qué falla> — use <lo permitido>`. Mismo estilo en inglés que los mensajes vecinos de `validate.js`.
- Sin objetivo, `goal` null: ambos devuelven `[]`.

- [ ] **Step 1: Escribir el test que falla**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkGoalPlan, checkGoalChange } from '../coach/core/goal-rules.js';

const r = (ex, prog = 'linear') => ({ id: 'r1', name: 'A', prog, ex });
const e = (id, reps, prog, mode = 'reps') => ({ id, mode, reps, ...(prog ? { prog } : {}) });

test('a sound hypertrophy routine passes', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 8, 'double'), e('0027', 10, 'double'), e('0100', 15)])], 'muscle'), []);
});
test('hypertrophy refuses a 3-rep main lift and any reps under 5', () => {
  assert.equal(checkGoalPlan([r([e('0025', 3), e('0027', 10)])], 'muscle').length, 1);
  assert.equal(checkGoalPlan([r([e('0025', 8), e('0027', 10), e('0100', 4)])], 'muscle').length, 1);
});
test('strength refuses a 15-rep main lift and a double-progression main lift', () => {
  assert.equal(checkGoalPlan([r([e('0025', 15), e('0027', 5)])], 'strength').length, 1);
  assert.equal(checkGoalPlan([r([e('0025', 5, 'double'), e('0027', 5)])], 'strength').length, 1);
});
test('timed and cardio entries do not take a main slot', () => {
  assert.deepEqual(checkGoalPlan([r([e('3419', 0, 'time', 'time'), e('0025', 5), e('0027', 5), e('0100', 12)])], 'strength'), []);
});
test('no goal means no rules', () => {
  assert.deepEqual(checkGoalPlan([r([e('0025', 30)])], null), []);
});
test('a review change that breaks a main lift is refused', () => {
  const routine = r([e('0025', 5), e('0027', 5)]);
  assert.equal(checkGoalChange({ type: 'reps', target: { routineId: 'r1', exId: '0025' }, after: 15 }, routine, 'strength').length, 1);
  assert.deepEqual(checkGoalChange({ type: 'reps', target: { routineId: 'r1', exId: '0025' }, after: 3 }, routine, 'strength'), []);
});
```

Agregar además en el mismo archivo un test por la ruta completa: `validatePlan` con un plan mínimo válido de fuerza con un principal en 15 reps y `{ goal: 'strength', offered }` devuelve `ok: false` con un error que contiene `main lift`; el mismo plan con `goal: null` devuelve `ok: true`. Para el plan mínimo, copiar la forma que usan los tests existentes de `validatePlan` en `api/test/coach-schemas.test.js`.

- [ ] **Step 2: Correr y ver que falla**

Run: `cd api && node --test test/coach-goal-rules.test.js`
Expected: FAIL, no existe `goal-rules.js`.

- [ ] **Step 3: Implementar `goal-rules.js`**

Leer el campo de reps de un cambio de revisión con la misma forma que usa `validateReview` (`change.after` o el campo que ese tipo use; confirmar en `validate.js` antes de escribir). Para `routine-prog` revisar los principales de esa rutina con la política nueva.

- [ ] **Step 4: Conectar en `validate.js` y `pipeline.js`**

`validatePlan`: al final, antes de devolver, `errors.push(...checkGoalPlan(routines, ctx.goal || null))`. `validateReview`: por cada cambio aceptado de los tres tipos, `errors.push(...checkGoalChange(c, routines.get(c.target.routineId), ctx.goal || null))`. `pipeline.js`: `const goal = goalOf(payload)` y agregar `goal` al ctx de `validatePlan` y `validateReview`. `ask` y `adapt` no cambian.

- [ ] **Step 5: Correr todo api, frontend y los checks**

Run: `cd api && npm test && cd ../frontend && npm test && cd .. && node scripts/build-coach-assets.mjs --check`
Expected: PASS. Si algún test existente arma un plan con objetivo y ahora falla, revisar si el fixture contradice el objetivo y corregir el fixture, no la regla.

- [ ] **Step 6: Documentar**

En `docs/AI_COACH.md`, sección "Goal playbooks": qué objetivos tienen playbook, dónde se editan (`api/coach/knowledge/*.md` y `node scripts/build-coach-assets.mjs`), la tabla `GOAL_RULES` en palabras, y que un plan que rompe una regla vuelve al modelo una vez para corregirse.

- [ ] **Step 7: Commit**

```bash
git add api/coach/core/goal-rules.js api/coach/core/validate.js api/coach/core/pipeline.js api/test/coach-goal-rules.test.js docs/AI_COACH.md
git commit -m "coach: enforce the goal's main-lift rules in plans and reviews"
```

---

### Task 4: Lector del JSON de rutinas

**Files:**
- Modify: `frontend/src/lib/import-apps.js` (constante de fuente, `parseOpenGymRoutines`, detección en `parseJson`)
- Test: `frontend/src/lib/import-routines.test.js`

**Interfaces:**
- Consumes: `routineResolver`, `routinesOnly`, `EXIDX`, `canonicalExId`, `POLICIES_FOR` (de `./progression.js`), todo ya presente o importable en `import-apps.js`.
- Produces:
  - `export const OPENGYM_ROUTINES = 'openGym routines (JSON)'`
  - `export const ROUTINES_MAX = 20`
  - `export function parseOpenGymRoutines(o, opts) -> { error: 'routines', detail: string } | ReturnType<routinesOnly>`.
  - Cada rutina devuelta: `{ importKey: 'json|' + name.toLowerCase(), name, emoji: 'figureStrength', day?: 0..6, ex: [...] }`.
  - Cada ejercicio: `{ id, sets, mode: 'reps', reps, repsMin?, prog?, restSec?, note? }` o `{ id, sets, mode: 'time', sec, prog?, restSec?, note? }`.

Reglas de lectura:
- Reconoce `o.opengym_routines` (formato propio, `routines[].exercises[]`) y el de la biblioteca (`typeof o.title === 'string' && Array.isArray(o.sessions)`, cada `sessions[]` es una rutina con `name` y `exercises[]`, `rest` en segundos). Ambos por la misma función.
- Ejercicio: `id` si viene (debe existir en `EXIDX` tras `canonicalExId`, si no, error), si no `R.resolve(name)`. Ni `name` ni `id`: error.
- `reps` número 1 a 100, o cadena `"a-b"` con `1 ≤ a < b ≤ 100`, que da `repsMin: a, reps: b`. Rango sin `prog` pone `prog: 'double'`.
- `sec` número 1 a 3600 hace `mode: 'time'`. Ni `reps` ni `sec`: error.
- `sets` entero 1 a 20, por defecto 3. `rest` entero 0 a 600 a `restSec`. `note` recortada a `NOTE_MAX`.
- `prog` debe estar en `POLICIES_FOR[mode]`, si no, error.
- `day`: número 0 a 6, o nombre en español o inglés sin importar mayúsculas ni tildes (`domingo`/`sunday` = 0 … `sábado`/`saturday` = 6). Otro valor: error.
- Errores: `routines` vacío o no arreglo, más de `ROUTINES_MAX`, rutina sin `name` o sin ejercicios. El `detail` nombra la rutina y la posición del ejercicio en lenguaje llano, p. ej. `Routine "Torso A", exercise 2: reps must be a number or a range like 8-10`. El primer error encontrado corta la lectura, nada se devuelve a medias.
- Sin pesos: un `weight` en el archivo se ignora.

- [ ] **Step 1: Escribir los tests que fallan**

Cada uno con `parseImportFile(JSON.stringify(file))`:
- `reads two routines by name`: dos rutinas con "Barbell Bench Press" y "Barbell Squat". `kind === 'workouts'`, `routines.routines.length === 2`, los ids son los que da `matchExercise` para esos nombres, `routines.unmatchedNames` vacío.
- `a typo becomes a custom exercise listed as unmatched`: "Benhc presss zzz". `routines.customEx.length === 1` y `routines.unmatchedNames` lo contiene.
- `reads ids and refuses an unknown id`: id `'0025'` funciona, id `'99999'` da `error === 'routines'` y `detail` con `exercise 1`.
- `a rep range becomes repsMin and double progression`: `reps: "8-10"` da `repsMin: 8, reps: 10, prog: 'double'`. `"10-8"` da error.
- `sec makes a timed exercise`: `sec: 40` da `mode: 'time', sec: 40`.
- `prog outside the mode is refused`: `sec: 40, prog: 'linear'` da error.
- `day in Spanish, English or number`: `"Miércoles"`, `"wednesday"`, `3` dan `day: 3`. `"funday"` da error.
- `refuses more than ROUTINES_MAX routines` y `refuses an empty routines list`.
- `reads a library file`: cargar `routines/opengym/bar-and-floor.json` con `fs` y verificar que da tantas rutinas como `sessions` tiene y los mismos ids.
- `ignores weight`: `weight: 100` no aparece en el ejercicio.
- `accepts a BOM`: el texto con `'﻿'` delante se lee igual.
- `the same file reads to the same importKeys`: dos lecturas dan los mismos `importKey`.

- [ ] **Step 2: Correr y ver que fallan**

Run: `cd frontend && npx vitest run src/lib/import-routines.test.js`
Expected: FAIL, `parseImportFile` responde `unrecognised`.

- [ ] **Step 3: Implementar**

`parseOpenGymRoutines` junto a `parseLiftoffRoutines`, mismo uso de `routineResolver(OPENGYM_ROUTINES, opts.customEx, () => '', opts.matches)` y `R.finish(...)`, envuelto en `routinesOnly`. En `parseJson`, antes del chequeo de `opengym_plan`: `if (isObj(o) && (o.opengym_routines || (typeof o.title === 'string' && Array.isArray(o.sessions)))) return parseOpenGymRoutines(o, opts)`. Los errores de validación devuelven `{ error: 'routines', detail }` sin pasar por `routinesOnly`.

- [ ] **Step 4: Correr este test y todas las de importación**

Run: `cd frontend && npx vitest run src/lib/import`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/lib/import-apps.js frontend/src/lib/import-routines.test.js
git commit -m "import: read routines from a JSON file by exercise name"
```

---

### Task 5: Semana, pantallas y documentación de la importación

**Files:**
- Modify: `frontend/src/lib/import-apps.js` (`mergeImportedRoutines`)
- Modify: `frontend/src/sheets.jsx` (`ImportSummary`, `importFromApp`, `importPlanFile`)
- Modify: locales en `frontend/src/locales/*.js` según lo que pidan los checks
- Create: `docs/examples/rutinas-ejemplo.json`
- Modify: `docs/DATA_IMPORTS.md` (sección "Your own routines (JSON)", y cambiar la frase "Writing a plan file by hand is possible but fiddly…" para apuntar a ella)
- Test: `frontend/src/lib/import-routines.test.js` (casos de merge), `frontend/src/sheets.import-routines.test.jsx`

**Interfaces:**
- Consumes: `parseOpenGymRoutines` y la forma de rutina con `day` (Task 4).
- Produces: `mergeImportedRoutines(S, parsed, { schedule = false } = {}) -> { added, skipped, scheduled }`. Con `schedule`, cada rutina agregada con `day` hace `S.week[day] = [nuevoId]`. Solo toca los días nombrados. Una rutina saltada por `importKey` no programa nada. Sin `schedule` el comportamiento es el de hoy, así que Liftosaur y Liftoff no cambian.

- [ ] **Step 1: Tests de merge que fallan**

En `import-routines.test.js`:
- `schedule puts each new routine on its day and leaves other days alone`: estado con `week: { 1: ['old'], 5: ['keep'] }`, archivo con rutina en `day: 1`. Tras merge con `schedule: true`, `week[1]` es `[id nuevo]`, `week[5]` sigue `['keep']`, `scheduled === 1`.
- `without schedule the week is untouched`.
- `a second import adds nothing and schedules nothing`: segunda llamada con `schedule: true` da `added: 0, scheduled: 0` y `week` igual que tras la primera.

- [ ] **Step 2: Correr y ver que fallan**

Run: `cd frontend && npx vitest run src/lib/import-routines.test.js`
Expected: FAIL en los tres casos nuevos.

- [ ] **Step 3: Implementar el merge**

- [ ] **Step 4: Pantallas**

- `importFromApp`: nuevo caso `if (parsed.error === 'routines') { toast(t('Nothing was imported. {0}', parsed.detail)); return }` antes del caso genérico. El `detail` sale en inglés desde la librería; dejarlo así y anotarlo como pendiente de traducción en el commit.
- `ImportSummary`: si `plans?.source === OPENGYM_ROUTINES` y alguna rutina trae `day`, mostrar un interruptor `t('Put them on their days')`, apagado por defecto, con la línea `t('Replaces only the days named in the file.')`. Su valor pasa como `{ schedule }` a `mergeImportedRoutines`. Añadir `scheduled` al toast con `tn('{0} day scheduled', '{0} days scheduled', n)`. Usar el mismo componente de interruptor que ya use la hoja.
- `importPlanFile`: si `parsePlan` lanza `not-plan` y el texto se parsea como objeto con `opengym_routines` o `sessions`, llamar `importFromApp(f, onRead)` en vez del toast de error.

`frontend/src/sheets.import-routines.test.jsx`, siguiendo `sheets.plan-import-toast.test.jsx`: importar un archivo con `day` muestra el interruptor, y uno sin `day` no lo muestra.

- [ ] **Step 5: Ejemplo y documentación**

`docs/examples/rutinas-ejemplo.json`: el JSON del spec ampliado a una semana de torso y pierna, cuatro días, con nombres del catálogo en inglés que `matchExercise` resuelva (verificar con un test rápido o en la consola de vitest). `docs/DATA_IMPORTS.md`: dónde se importa (los dos botones), cada campo, que los nombres no encontrados pasan a revisión, que no lleva pesos, y el ejemplo enlazado.

- [ ] **Step 6: Correr todo lo de frontend y los checks de cadenas**

Run: `cd frontend && npm test && node scripts/check-locales.mjs && node scripts/check-source-strings.mjs --strict`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add frontend/src docs/examples/rutinas-ejemplo.json docs/DATA_IMPORTS.md
git commit -m "import: schedule imported routines on their days, docs and example"
```

---

### Task 6: Verificación final y comparación con un modelo real

**Files:**
- Create: `docs/superpowers/plans/2026-11-23-goal-aware-coach-results.md`

- [ ] **Step 1: Todos los checks del CI**

Run desde la raíz, tras `npm ci`:
`cd api && npm test && cd ../mcp && npm test && cd ../frontend && npm test && node scripts/check-locales.mjs && node scripts/check-source-strings.mjs --strict && cd .. && node scripts/catalogue/build.mjs --check && node scripts/build-coach-assets.mjs --check && node scripts/build-api-docs.mjs --check`
Expected: todo en verde.

- [ ] **Step 2: Antes y después con un proveedor real**

Con `api/coach/fixture-cli.mjs` (leer su ayuda primero), correr `create` para cuatro perfiles (muscle new, muscle regular, strength new, strength regular, 3 a 4 días, equipo completo) contra el proveedor que Rodrigo tenga disponible (Ollama local en su PC o una API key), en `main` y en esta rama. Registrar por perfil si hizo falta reparación, si el plan final pasó, reps y política de los principales, y un extracto del `why`.

- [ ] **Step 3: Escribir el resultado**

Tabla en `2026-11-23-goal-aware-coach-results.md`. Si los planes de la rama necesitan reparación en más de la mitad de los casos o fallan más que en `main`, anotar qué regla los rompe y proponer aflojarla, sin cambiarla en esta tarea.

- [ ] **Step 4: Commit**

```bash
git add docs/superpowers/plans/2026-11-23-goal-aware-coach-results.md
git commit -m "docs: before and after comparison of the goal-aware Coach"
```
