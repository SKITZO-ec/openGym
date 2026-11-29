# Traspaso: Coach por objetivo e importación de rutinas (rama goal-aware-coach)

Léelo al empezar. Resume el trabajo hecho en una sesión anterior y lo que queda.

## Contexto

- Repo base: openGym (DuarteSantos8/openGym, AGPL-3.0, ajeno). Yo (Rodrigo) trabajo en un fork.
- Uso personal. La app corre en mi PC Windows con Docker Desktop y se publica con Tailscale Serve.
  El Coach usa Ollama local como "OpenAI-compatible endpoint" (`http://host.docker.internal:11434`).
- Sigue la arquitectura y el estilo del repo (lee `CLAUDE.md` del repo). No apliques MVC aquí.

## Qué se hizo

- Diseño: `docs/superpowers/specs/2026-11-23-goal-aware-coach-design.md`
- Plan: `docs/superpowers/plans/2026-11-23-goal-aware-coach.md`
- Resultados y comparación pendiente: `docs/superpowers/plans/2026-11-23-goal-aware-coach-results.md`
- Playbooks con fuentes: `api/coach/knowledge/*.md`, generados a `api/coach/core/knowledge.js`
  con `node scripts/build-coach-assets.mjs`.
- Inyección al prompt: `api/coach/core/prompt.js` (`goalOf`, `playbookFor`).
- Reglas duras: `api/coach/core/goal-rules.js` (`checkGoalPlan`, `checkGoalReview`), usadas en
  `validate.js` y `pipeline.js`.
- Importar rutinas por JSON: `parseOpenGymRoutines` y `mergeImportedRoutines(S, parsed, { schedule })`
  en `frontend/src/lib/import-apps.js`. UI en `frontend/src/sheets.jsx`. Ejemplo en
  `docs/examples/rutinas-ejemplo.json`. Documentado en `docs/DATA_IMPORTS.md`.

## Decisiones tomadas (revisar si algo no convence)

1. Hipertrofia: principales de 5 a 15 reps, ningún ejercicio de reps bajo 5. Dos principales por rutina.
2. Fuerza: un principal por rutina, 1 a 8 reps, política linear, greyskull, undulating o steady.
3. Reps por lado se juzgan por lado.
4. Una revisión se juzga con todos sus cambios aplicados y solo por lo que ella rompe.
5. En el JSON, un rango sin `prog` usa `double`. Poner rutinas en sus días solo reemplaza esos días.
6. Nombres del JSON en inglés o en el idioma cargado de la app (pack de `exercise-names`).

## Pendientes, en orden sugerido

1. Correr la comparación antes y después con Ollama (pasos en el archivo de resultados) y ajustar
   `GOAL_RULES` si los planes fallan mucho.
2. `dayOf` usa `in`: usar `Object.hasOwn(DAY_NAMES, w)` para que "constructor" no pase como día.
3. Dos rutinas con el mismo `day` cuentan doble y la segunda pisa a la primera.
4. El mismo ejercicio dos veces en una rutina del JSON queda duplicado. Unir o rechazar.
5. `importKey` es `json|nombre`. Rutinas homónimas de archivos distintos chocan.
6. Alinear límites del JSON con los del Coach (sets hasta 10, sec desde 5, máximo 20 ejercicios)
   y aceptar `"5"`, `"8–10"` y `"8 a 10"`.
7. El detalle de error del JSON sale solo en inglés. Pasar las plantillas a `t()`.
8. `isRoutinesText` en `sheets.jsx` duplica `isRoutinesFile`. Exportar uno.
9. `policyOf` usa `linear` por defecto. La app usa `S.progDefault`.
10. Agregar prueba de paridad servidor y celular para las reglas.
11. Leer el `schedule` de los archivos de la biblioteca de rutinas.

## Cómo verificar

- `cd api && npm test` (1110 pasan)
- `cd frontend && npx vitest run` (10134 pasan, tarda unos 12 minutos)
- `cd frontend && node scripts/check-locales.mjs && node scripts/check-source-strings.mjs --strict`
- `node scripts/build-coach-assets.mjs --check`
- Reconstruir la app: `docker compose up -d --build`
