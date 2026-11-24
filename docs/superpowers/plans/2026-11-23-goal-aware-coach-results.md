# Resultados de verificación. Coach por objetivo e importación por JSON

Fecha 2026-11-23. Rama `goal-aware-coach`.

## Chequeos del CI

| Chequeo | Resultado |
| --- | --- |
| `api` `npm test` | 1104 pasan, 0 fallan (antes 1081) |
| `mcp` `npm test` | 152 pasan, 1 omitida (igual que antes) |
| `frontend` vitest completo | 900 archivos, 10.131 pasan (antes 898 y 10.101) |
| `check-locales` | 25 idiomas, 5.834 claves cada uno, sincronizados |
| `check-source-strings --strict` | todas las cadenas presentes |
| `catalogue/build.mjs --check` | al día |
| `build-coach-assets.mjs --check` | al día, incluye `knowledge.js` |
| `build-api-docs.mjs --check` | al día |

## Comparación antes y después con un modelo real

Pendiente. `api/coach/fixture-cli.mjs` es un proveedor falso que devuelve respuestas fijas, así
que no mide si un modelo real cumple las reglas. Hace falta un proveedor real, y en esta sesión no
hay ninguno.

Cómo correrla en la PC de Rodrigo, con Ollama y la app ya en Docker:

1. Admin dashboard, tarjeta AI Coach, proveedor "OpenAI-compatible endpoint", URL
   `http://host.docker.internal:11434`, sin key, modelo instalado en Ollama (por ejemplo
   `qwen2.5:7b` o `llama3.1:8b`).
2. Crear cuatro perfiles de prueba o reutilizar uno, y pedir al Coach un plan nuevo con estas
   combinaciones: muscle + new, muscle + regular, strength + new, strength + regular, 4 días,
   equipo completo.
3. En el registro del trabajo del Coach (admin dashboard) anotar por caso si hubo ronda de
   reparación y si el plan final pasó.
4. Hacer lo mismo con la imagen original de openGym (`main`) para comparar.

| Perfil | Rama | ¿Reparación? | ¿Pasó? | Reps y política de los principales |
| --- | --- | --- | --- | --- |
| muscle new | main | | | |
| muscle new | goal-aware-coach | | | |
| muscle regular | main | | | |
| muscle regular | goal-aware-coach | | | |
| strength new | main | | | |
| strength new | goal-aware-coach | | | |
| strength regular | main | | | |
| strength regular | goal-aware-coach | | | |

Criterio. Si en la rama más de la mitad de los planes necesitan reparación, o fallan más que en
`main`, anotar qué regla los rompe y proponer aflojarla en `api/coach/core/goal-rules.js`.
