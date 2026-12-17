# GYMTRACK

**Tu entrenamiento. Tu evolución. Tus datos.**

Diario de gimnasio personal para iPhone, distribuido como Progressive Web App (PWA). Se instala desde Safari en la pantalla de inicio, funciona sin conexión y guarda todos los datos solo en el dispositivo. Coste: 0 €.

## Funciones

- Entrenamientos con registro rápido de series (peso con coma decimal, repeticiones o tiempo, tipo de serie, RPE/RIR, notas), referencia a la última sesión, reordenación, duplicado y autoguardado tras cada cambio.
- Recuperación de sesiones interrumpidas («Tienes un entrenamiento pendiente») y pausa/reanudación.
- Temporizador de descanso basado en la hora de fin: sobrevive al bloqueo del iPhone y a recargas.
- Rutinas (crear, editar, duplicar, favoritas, reordenar, empezar, guardar sesión como rutina).
- Biblioteca de ~95 ejercicios con músculos, equipamiento, instrucciones y tipo de carga; ejercicios propios.
- Historial con filtros (periodo, grupo muscular, rutina, ejercicio), edición y borrado con confirmación.
- Calendario mensual, estadísticas generales, por ejercicio y por grupo muscular con gráficos.
- Copias de seguridad JSON (exportar, validar, restaurar o combinar sin duplicar) y exportación CSV.
- Tema oscuro/claro, kg/lb, modo simplificado para el gimnasio, guía de instalación.

## Requisitos

- Node.js 20 o superior (probado con Node 26) y npm.

## Ejecutar en local

```powershell
npm install
npm run dev
```

Abre `http://localhost:5173`. Para probarla desde el iPhone en la misma red Wi‑Fi: `npm run dev -- --host` y abre la IP del ordenador. Nota: el Service Worker y la instalación requieren HTTPS (o `localhost`), así que la instalación real se prueba con la versión publicada.

## Pruebas

```powershell
npm test
```

Vitest con IndexedDB simulada (fake-indexeddb): formatos es-ES, estadísticas y fórmulas de volumen, temporizador, servicios de entrenamientos y rutinas, autoguardado y recuperación, copias de seguridad (validación, restauración atómica, combinación sin duplicados), CSV y migraciones de la base de datos.

Lista de comprobación manual en un iPhone real: [docs/PRUEBAS_IPHONE.md](docs/PRUEBAS_IPHONE.md).

## Construir

```powershell
npm run build
npm run preview
```

La salida queda en `dist/`. Para una subruta (GitHub Pages) se usa la variable `BASE_PATH` (p. ej. `/gymtrack/`); el workflow la define automáticamente.

## Publicar gratis en GitHub Pages

1. Crea un repositorio **público** en GitHub (por ejemplo `gymtrack`). GitHub Pages es gratuito para repositorios públicos.
2. Sube el proyecto:
   ```powershell
   git remote add origin https://github.com/<tu-usuario>/gymtrack.git
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. El workflow `.github/workflows/deploy.yml` prueba, construye y publica en cada push a `main`. La app quedará en `https://<tu-usuario>.github.io/gymtrack/` (HTTPS incluido, sin dominio propio).

El repositorio solo contiene código: ningún dato personal. Los entrenamientos viven en el navegador del iPhone. **No subas copias de seguridad al repositorio** (el `.gitignore` excluye `gymtrack-*.json/csv`).

Alternativas gratuitas con HTTPS si GitHub Pages no encaja: Cloudflare Pages o Netlify (plan gratuito, sitio estático: comando `npm run build`, carpeta `dist`, `BASE_PATH=/`).

## Instalar en el iPhone

1. Abre la dirección de GYMTRACK en **Safari**.
2. Pulsa **Compartir**.
3. Elige **Añadir a pantalla de inicio**.
4. Activa **Abrir como app web** si aparece la opción.
5. Confirma con **Añadir**.

Ábrela una vez con conexión para que se descarguen todos los recursos; después funciona sin Internet.

## Limitaciones conocidas de iOS (sin solución gratuita)

- **Avisos en segundo plano**: Safari no permite garantizar sonidos ni alarmas con la app cerrada o el iPhone bloqueado. El temporizador guarda la hora de fin y recalcula el tiempo al volver; el sonido suena si la app está abierta.
- **Vibración**: Safari en iOS no implementa la API de vibración.
- **Persistencia**: iOS puede borrar datos de webs que no se usan en semanas. Instalar la app y hacer copias de seguridad reduce el riesgo, pero no hay garantía absoluta. La app muestra recordatorios de copia.
- **Datos separados**: los datos de Safari y los de la app instalada son independientes.
- **Mantener pantalla encendida**: Screen Wake Lock solo existe en iOS 16.4+; si no está disponible, la app funciona igual.

## Arquitectura

React 19 + TypeScript + Vite + Tailwind CSS 4 + Dexie (IndexedDB) + Recharts + Lucide + vite-plugin-pwa (Workbox). Detalles, convenciones y reglas de datos en [CLAUDE.md](CLAUDE.md).

## Privacidad

Sin cuentas, sin servidores, sin analítica, sin publicidad, sin cookies y sin peticiones de red con tus datos. Fuentes e iconos son locales.
