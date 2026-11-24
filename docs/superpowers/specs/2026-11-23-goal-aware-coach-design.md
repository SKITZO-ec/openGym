# Coach con objetivo: hipertrofia o fuerza (diseño)

Fecha 2026-11-23. Estado: pendiente de aprobación. Tamaño: proyecto.

## Intención

Hoy el Coach recibe el objetivo del usuario (`coachProfile.goal`) como una palabra suelta y
ningún código cambia según su valor. Los prompts no tienen conocimiento de hipertrofia, fuerza ni
biomecánica. El motor de progresión (`frontend/src/lib/progression.js`) no sabe qué es un
objetivo.

Queremos que el Coach planee las progresiones con criterio distinto para hipertrofia y para
fuerza, con base en evidencia actual y citada. El código debe garantizar que el plan respete el
objetivo, y no solo confiar en que el modelo lo haga.

Quien lo pide es Rodrigo, que quiere partir de un repo existente (openGym, ajeno) y sumarle
agentes de IA que ayuden con las progresiones.

## Metas

- Un plan de hipertrofia y uno de fuerza salen distintos en reps, política de progresión,
  descansos y volumen, y cada decisión cita el motivo.
- Las reglas del objetivo viven en archivos que se editan sin tocar código ni reentrenar nada.
- Si el modelo rompe una regla dura, el validador lo rechaza y la ronda de reparación existente
  lo corrige.
- El conocimiento incluye biomecánica básica por patrón de movimiento (rango de movimiento,
  posición alargada, estabilidad, ángulo articular) para elegir y ajustar ejercicios.

- Cargar varias rutinas de una vez desde un archivo JSON escrito a mano o generado por una IA,
  con los ejercicios identificados por nombre y no por id.

## No metas

- No se toca `progression.js`. El motor sigue fijando las cargas, como exige la regla 4 de
  `common.md`.
- No hay fine-tuning ni vectores. El conocimiento es texto curado que va al prompt.
- No hay pantallas nuevas. La app ya muestra el resumen y el "por qué" de cada cambio.
- Los objetivos `general`, `fatloss` y `endurance` quedan como están en esta versión.
- No hay segundo agente auditor en esta versión (ver Enfoques).
- Nada médico. Las reglas de dolor existentes no cambian.

## Anti metas

- Un playbook que haga al modelo ignorar los datos del usuario (stalls, RIR, límites).
- Que suba la tasa de trabajos fallidos por validación demasiado estricta.
- Que el prompt crezca tanto que encarezca cada llamada o rompa la caché de prefijo de modelos
  locales.

## Restricciones

- El código de `api/coach/core/` lo comparten el servidor y la app móvil. Todo lo nuevo va ahí y
  debe correr en Node simple y bajo Vite, sin leer archivos en ejecución.
- Los prompts se editan en `api/coach/prompts/*.md` y se generan con
  `scripts/build-coach-assets.mjs`. El conocimiento sigue el mismo patrón y el mismo `--check`
  en CI.
- El prompt de sistema debe ser idéntico para todos los trabajos de la misma tarea y objetivo.
  No puede llevar nada del usuario ni del día.
- Estilo del repo: Node plano, sin TypeScript, sin linter. Se imita a mano.
- Licencia AGPL-3.0 y CLA para aportar al repo original. Mientras no haya fork con permiso de
  escritura, el trabajo queda local.

## Enfoques considerados

- **A. Solo playbooks.** Archivos por objetivo inyectados al prompt. Rápido, pero nada impide
  que el modelo los ignore. Descartado como versión final.
- **B. Playbooks más validador (elegido por Rodrigo).** A, más reglas duras en `validate.js`
  por objetivo. El modelo propone y el código garantiza.
- **C. Dos agentes.** Un planificador de bloques (mesociclo con deload y %1RM o RPE por semana)
  y un auditor que revisa contra el conocimiento. Más potente, más costo y más piezas. Queda
  para una segunda etapa sobre `plan.programmes`, que ya existe.

## Diseño

### 1. Conocimiento

Carpeta nueva `api/coach/knowledge/` con archivos markdown cortos, con fuentes al final de cada
regla.

- `hypertrophy.md` y `strength.md`: rangos de reps por tipo de ejercicio, cercanía al fallo (RIR),
  series semanales por grupo muscular según experiencia, frecuencia, descansos, cuándo usar cada
  política del motor, señales de deload.
- `biomechanics.md`: principios por patrón (empuje, tirón, sentadilla, bisagra, aislamiento).
  Se usa en todos los objetivos.

El script de assets genera `api/coach/core/knowledge.js` igual que `prompts.js`. Cada archivo no
pasa de unas 1.500 palabras.

### 2. Inyección en el prompt

`buildPromptParts` agrega al final del prompt de sistema el playbook que corresponde a
`payload.coachProfile.goal` (`muscle` o `strength`) más `biomechanics.md`. Sin objetivo o con
otro, no se agrega nada y todo queda como hoy. Las variantes del prompt de sistema pasan a ser
tarea por objetivo, un conjunto chico y estable, así que la caché de prefijo se conserva.
Aplica a crear, revisar, preguntar y adaptar. Debrief queda fuera.

### 3. Validador

Archivo nuevo `api/coach/core/goal-rules.js` con una tabla por objetivo y una función pura
`checkGoalRules(plan, goal, experience)` que devuelve una lista de errores en el mismo formato
que usa `validate.js`. `validatePlan` la llama y `pipeline.js` le pasa el objetivo. Los errores
entran en la única ronda de reparación que ya existe.

Reglas duras (valores iniciales, se confirman con fuentes en el paso de investigación):

- Hipertrofia. Los dos primeros ejercicios de cada rutina, con reps entre 5 y 12. Ningún
  ejercicio de reps con menos de 5. Política en `double`, `triple`, `steady` o `linear`.
- Fuerza. Los dos primeros ejercicios de cada rutina, con reps entre 1 y 8 y política en
  `linear`, `greyskull`, `undulating` o `steady`.
- Los cambios de una revisión que toquen `prog` o reps de esos ejercicios pasan por la misma
  tabla.

Regla blanda, solo en el prompt y sin rechazo: series semanales mínimas por músculo. El
validador solo ve 11 partes del cuerpo, demasiado grueso para rechazar por volumen.

### 4. Pruebas y control

- `api/test/coach-goal-rules.test.js` con `node --test`, casos que pasan y casos que fallan por
  objetivo y por experiencia.
- Prueba de paridad servidor y móvil, siguiendo `frontend/src/lib/coach-parity.test.js`.
- `node scripts/build-coach-assets.mjs --check` y las pruebas existentes de `api` y `frontend`
  deben seguir en verde.
- Con `api/coach/fixture-cli.mjs`, correr los mismos perfiles contra un proveedor real antes y
  después, y comparar cuántos planes necesitan reparación. Si sube de forma clara, se afloja
  la regla.

### 5. Importar rutinas desde un JSON simple

Hoy hay dos caminos y ninguno sirve para escribir un archivo a mano. El plan de openGym
(`parsePlan` en `frontend/src/lib/plan-share.js`) exige `opengym_plan` e ids exactos del
catálogo, y descarta sin avisar los ids que no existen. "Importar desde otra app"
(`parseImportFile` en `frontend/src/lib/import-apps.js`) solo reconoce formatos de otras apps.

Se agrega un formato propio que identifica los ejercicios por nombre:

```json
{
  "opengym_routines": 1,
  "unit": "kg",
  "routines": [
    {
      "name": "Torso A",
      "day": "lunes",
      "exercises": [
        { "name": "Press de banca con barra", "sets": 4, "reps": 6, "rest": 150, "prog": "linear" },
        { "name": "Remo con barra", "sets": 4, "reps": "8-10", "prog": "double" },
        { "name": "Plancha", "sets": 3, "sec": 40 }
      ]
    }
  ]
}
```

- `parseJson` reconoce `opengym_routines` y también el formato de la biblioteca
  (`routines/**/*.json`, con `sessions`). Cada ejercicio acepta `name` o `id`.
- Los nombres pasan por `matchExercise`, la misma búsqueda que usan las importaciones de Strong
  o Hevy, incluidos los alias que el usuario ya eligió antes.
- Lo que no coincide llega a la pantalla de revisión existente ("Check and choose before you
  import"). Ahí el usuario elige el ejercicio correcto o lo crea como propio. Nada se descarta
  sin avisar.
- `reps` acepta un número o un rango `"8-10"`, que se convierte en `repsMin` y `reps`. `prog` se
  valida contra `POLICIES_FOR`. Los números pasan por los mismos límites que `parsePlan`.
- `day` es opcional, en inglés o español, o como número 0 a 6. Si viene, la importación ofrece
  aplicar la semana, igual que el plan de openGym.
- Se guarda con `mergeImportedRoutines`. Nunca sobrescribe rutinas existentes, y el mismo archivo
  importado dos veces no duplica nada (`importKey`).
- Un archivo mal formado se rechaza completo con un mensaje que dice qué rutina y qué ejercicio
  fallaron. No se importa a medias.
- Entrada desde los dos botones que ya existen. No hay pantalla nueva.
- Un ejemplo en `docs/examples/rutinas-ejemplo.json` y una sección en `docs/DATA_IMPORTS.md`.

Pruebas en `frontend/src/lib/import-routines.test.js` con vitest: nombres exactos, nombres con
error de tipeo, ids, rango de reps, formato de biblioteca, archivo inválido, doble importación.

### 6. Documentación

Una sección nueva en `docs/AI_COACH.md` que explique los playbooks, cómo editarlos y cómo se
validan.

## Decisiones mías, a revisar

- Empezar solo con `muscle` y `strength`, y con las tres experiencias (`new`, `returning`,
  `regular`) afectando solo el volumen sugerido.
- "Dos primeros ejercicios" como definición de ejercicios principales, porque la regla del
  repo ya pide compuestos antes que accesorios.
- Escribir los playbooks en inglés, igual que los demás prompts. La respuesta al usuario sigue
  saliendo en su idioma por `meta.lang`.
- Seguir la estructura del repo y no Modelo Vista Controlador, porque es un proyecto existente
  con su propia arquitectura.
- El JSON nuevo no trae pesos iniciales. El motor los fija desde la primera sesión, igual que
  con un plan nuevo del Coach.
- Los rangos de la sección 3 son provisionales. Se fijan en la investigación con fuentes
  verificadas y Rodrigo los revisa antes de que entren al validador.

## Qué queda para quien construya

- Redacción final de los tres playbooks y su lista de fuentes.
- Valores exactos de la tabla de reglas.
- Dónde exactamente pasa el objetivo al validador de revisiones.
- Casos de prueba y perfiles para la comparación antes y después.
