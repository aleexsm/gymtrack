# CLAUDE.md — GYMTRACK

## Objetivo
GYMTRACK es un diario de gimnasio **personal y privado** para iPhone, distribuido como **PWA** (Safari → Añadir a pantalla de inicio). Registra entrenamientos, series, rutinas, historial, calendario y estadísticas. Funciona sin conexión tras la primera carga. Sin cuentas, sin servidores, sin telemetría.

## Restricciones innegociables
- **Coste 0 €**: nada de servidores, bases de datos remotas, APIs de pago, dominios, licencias ni suscripciones. Solo dependencias gratuitas y de código abierto.
- **iPhone primero**: todo se diseña para pantalla táctil de iPhone (safe areas, Dynamic Island, teclado iOS, objetivos ≥ 44 px).
- **Privacidad**: los datos solo viven en IndexedDB del dispositivo. Prohibido: analítica, publicidad, cookies, fuentes/imágenes externas, peticiones de red con datos del usuario.
- **Sin funciones falsas**: ningún botón decorativo ni datos inventados. Si iOS no permite algo, se explica (p. ej. no hay alarmas en segundo plano).

## Tecnologías
React 19 · TypeScript (estricto) · Vite · Tailwind CSS v4 · Lucide React · Recharts · Dexie.js (IndexedDB) · vite-plugin-pwa (Workbox, `generateSW`) · Vitest + fake-indexeddb.

## Arquitectura y estructura
```
src/
  main.tsx, App.tsx          Arranque, carga inicial, shell y enrutado
  router.ts                  Router por hash (#/ruta) → compatible con subrutas de GitHub Pages
  types/                     Modelos de dominio (models.ts)
  data/                      Catálogo inicial de ejercicios (estático, sin datos personales)
  db/                        Dexie: esquema, versiones/migraciones, semilla
  services/                  Lógica de negocio con acceso a BD (workouts, routines, exercises, backup, csv, settings, storage, share)
  lib/                       Funciones puras: formato es-ES, fechas, volumen/estadísticas, validación, ids
  hooks/                     Hooks de React (ajustes, conexión, temporizador, wake lock, standalone…)
  components/ui/             Componentes reutilizables (Button, Card, Sheet, Dialog, NumberField…)
  components/                Componentes de dominio (TabBar, RestTimer, ExercisePicker, charts…)
  screens/                   Pantallas
  styles/                    CSS global y tokens de diseño
  test/                      Configuración de pruebas
```
- Las pantallas **no** hablan con Dexie directamente para escribir: usan `services/`. Para leer usan `useLiveQuery`.
- Lógica de cálculo (estadísticas, volumen, formatos, validación de copias) en `lib/` como funciones puras y probadas.

## Reglas de almacenamiento
- Tablas: `exercises`, `routines`, `workouts`, `kv` (ajustes, estado del temporizador, metadatos de copias).
- Un entrenamiento es un documento con sus ejercicios y series embebidos → cada guardado es atómico. `exerciseIds` (multiEntry) permite filtrar por ejercicio.
- Solo un entrenamiento con `status: 'active'` a la vez. Autoguardado tras cada operación.
- **Pesos siempre en kg internamente**; la conversión a lb se hace solo al mostrar/introducir.
- Ejercicios integrados tienen ids estables (`ex-…`) para que importar/combinar no duplique. Un ejercicio usado en entrenamientos no se borra: se archiva.
- Cambios de esquema: añadir `db.version(n+1)` con `upgrade()` en `src/db/database.ts`; nunca modificar versiones anteriores. Añadir prueba de migración.
- Operaciones multi-tabla (importar, restaurar, borrar) siempre dentro de `db.transaction('rw', …)`.
- El Service Worker solo cachea recursos de la app; **jamás** borra IndexedDB.
- Nada destructivo sin diálogo de confirmación.

## Volumen y estadísticas (fórmulas)
- Serie contada = `completed === true`. Calentamiento se cuenta aparte y **no** entra en series de trabajo ni volumen.
- Volumen anotado de una serie = `peso × reps × implementos`, solo si el ejercicio tiene carga comparable (`loadType`: `total`, `per_implement`, `added`). Excluidos: `bodyweight`, `assisted`, `none`, ejercicios por tiempo.
- Ver `src/lib/stats.ts` y la sección «Cómo se calcula» en la pantalla Progreso.

## Diseño
- Oscuro por defecto: fondo #0A0B0D, superficies grises, acento verde lima #C6FF3D usado con moderación (acciones primarias, estados activos, progreso). Tema claro disponible.
- Tipografía del sistema (SF Pro en iPhone), números tabulares. Iconos Lucide/SVG locales.
- Inputs con `font-size ≥ 16px` (evita el zoom de Safari). Campos de peso aceptan coma decimal.
- `env(safe-area-inset-*)` en cabeceras, barra inferior y hojas modales. Respetar `prefers-reduced-motion`.
- No depender solo del color: iconos/texto acompañan los estados.

## Convenciones de código
- TypeScript estricto, sin `any` (usar `unknown` + validación). Componentes funcionales y hooks.
- Textos de interfaz en español de España. Formato con `Intl` `es-ES`.
- Nombres de archivo: componentes en PascalCase, resto en camelCase.

## Pruebas
- `npm test` (Vitest, entorno node + fake-indexeddb): formatos, estadísticas, servicios de entrenamientos/rutinas, autoguardado/recuperación, copias de seguridad, migraciones.
- `npm run build` debe pasar sin errores de tipos.
- Verificación manual en navegador de escritorio con viewport de iPhone + lista `docs/PRUEBAS_IPHONE.md` en dispositivo real. No afirmar pruebas en iPhone si no se han hecho.

## Publicación
GitHub Pages mediante `.github/workflows/deploy.yml` (define `BASE_PATH=/<repo>/`). Ver README.md.
