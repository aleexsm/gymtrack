import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Dumbbell, RefreshCw } from 'lucide-react';
import { db } from './db/database';
import { ensureCatalog } from './db/seed';
import { match, navigate, usePath } from './router';
import { useSettings } from './hooks/useSettings';
import { useActiveWorkout } from './hooks/useData';
import { useApplyTheme } from './hooks/useTheme';
import { useNow } from './hooks/useNow';
import { useWakeLock } from './hooks/useWakeLock';
import { requestPersistence } from './services/storage';
import { getSettings } from './services/settings';
import { formatClock } from './lib/format';
import { workoutDurationMs } from './lib/stats';
import { FeedbackProvider } from './components/ui/Feedback';
import { TabBar, type TabKey } from './components/TabBar';
import { TimerProvider } from './components/timer/TimerProvider';
import { RestTimerSheet } from './components/timer/RestTimerSheet';
import { Button } from './components/ui/Button';
import { Sheet } from './components/ui/Sheet';
import { Onboarding } from './screens/Onboarding';
import { HomeScreen } from './screens/HomeScreen';
import { TrainScreen } from './screens/TrainScreen';
import { RoutinesScreen } from './screens/RoutinesScreen';
import { RoutineDetailScreen } from './screens/RoutineDetailScreen';
import { RoutineEditorScreen } from './screens/RoutineEditorScreen';
import { MoreScreen } from './screens/MoreScreen';
import { LibraryScreen } from './screens/LibraryScreen';
import { ExerciseDetailScreen } from './screens/ExerciseDetailScreen';
import { ExerciseEditorScreen } from './screens/ExerciseEditorScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { WorkoutDetailScreen } from './screens/WorkoutDetailScreen';
import { WorkoutEditScreen } from './screens/WorkoutEditScreen';
import { CalendarScreen } from './screens/CalendarScreen';
import { BackupScreen } from './screens/BackupScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { InstallScreen } from './screens/InstallScreen';
import { NotFoundScreen } from './screens/NotFoundScreen';

// Las pantallas con gráficos se cargan aparte para acelerar el arranque.
const ProgressScreen = lazy(() => import('./screens/ProgressScreen'));
const ExerciseStatsScreen = lazy(() => import('./screens/ExerciseStatsScreen'));

type BootState = { status: 'loading' } | { status: 'ready'; onboarded: boolean } | { status: 'error'; message: string };

export function App() {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await db.open();
        await ensureCatalog(db);
        const s = await getSettings();
        void requestPersistence();
        if (!cancelled) setBoot({ status: 'ready', onboarded: s.onboarded });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!cancelled) setBoot({ status: 'error', message: msg });
      } finally {
        const el = document.getElementById('boot');
        if (el) {
          el.style.opacity = '0';
          window.setTimeout(() => el.remove(), 320);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (boot.status === 'loading') return null;
  if (boot.status === 'error') return <BootError message={boot.message} />;

  return (
    <FeedbackProvider>
      <TimerProvider>
        <Shell initiallyOnboarded={boot.onboarded} />
      </TimerProvider>
    </FeedbackProvider>
  );
}

function BootError({ message }: { message: string }) {
  return (
    <div className="pt-safe mx-auto flex min-h-dvh max-w-[480px] flex-col justify-center px-6 text-center">
      <h1 className="text-[22px] font-bold">No se pudo abrir la base de datos</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
        GYMTRACK guarda tus datos en el almacenamiento local del navegador (IndexedDB) y no ha podido acceder a él. Esto puede ocurrir en modo de navegación privada o si el almacenamiento está lleno.
      </p>
      <p className="mt-3 rounded-xl bg-surface-2 p-3 text-left font-mono text-[12px] text-ink-3">{message}</p>
      <Button variant="primary" size="lg" className="mt-6" onClick={() => window.location.reload()}>
        Reintentar
      </Button>
    </div>
  );
}

function tabFor(path: string): TabKey {
  if (path.startsWith('/train') || path.startsWith('/workout')) return 'train';
  if (path.startsWith('/routines')) return 'routines';
  if (path.startsWith('/progress')) return 'progress';
  if (path === '/' || path === '') return 'home';
  return 'more';
}

function Shell({ initiallyOnboarded }: { initiallyOnboarded: boolean }) {
  const settings = useSettings();
  const [onboarded, setOnboarded] = useState(initiallyOnboarded);
  const path = usePath();
  const active = useActiveWorkout();
  useApplyTheme(settings.theme, settings.simpleMode);
  useWakeLock(!!active && settings.keepAwake && path.startsWith('/train'));

  // Al abrir la app con una sesión sin finalizar, avisar una vez.
  const [pendingShown, setPendingShown] = useState(false);
  const [pendingOpen, setPendingOpen] = useState(false);
  useEffect(() => {
    if (active === undefined || pendingShown) return;
    setPendingShown(true);
    if (active && !path.startsWith('/train')) setPendingOpen(true);
  }, [active, pendingShown, path]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);

  const barVisible = !!active && tabFor(path) !== 'train';
  useEffect(() => {
    document.documentElement.style.setProperty('--active-bar', barVisible ? '64px' : '0px');
  }, [barVisible]);

  if (!onboarded)
    return (
      <>
        <Onboarding onDone={() => setOnboarded(true)} />
        <UpdatePrompt />
      </>
    );

  const tab = tabFor(path);
  const showActiveBar = !!active && tab !== 'train';

  return (
    <>
      <Suspense fallback={<div className="min-h-dvh" />}>
        <Routes path={path} />
      </Suspense>
      {showActiveBar && <ActiveWorkoutBar name={active.name} workout={active} />}
      <TabBar active={tab} workoutActive={!!active} />
      <RestTimerSheet />
      <UpdatePrompt />
      <Sheet open={pendingOpen} onClose={() => setPendingOpen(false)} title="Tienes un entrenamiento pendiente">
        <p className="text-[15px] leading-relaxed text-ink-2">
          «{active?.name}» no se finalizó. Todo lo que registraste está guardado: puedes continuar exactamente donde lo dejaste.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <Button
            variant="primary"
            size="lg"
            block
            icon={<Dumbbell size={18} />}
            onClick={() => {
              setPendingOpen(false);
              navigate('/train');
            }}
          >
            Continuar entrenamiento
          </Button>
          <Button variant="secondary" size="lg" block onClick={() => setPendingOpen(false)}>
            Más tarde
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function ActiveWorkoutBar({ name, workout }: { name: string; workout: NonNullable<ReturnType<typeof useActiveWorkout>> }) {
  const now = useNow(1000);
  const paused = workout.pausedAt !== null;
  return (
    <button
      type="button"
      onClick={() => navigate('/train')}
      className="press fixed inset-x-3 z-40 mx-auto flex h-14 max-w-[616px] items-center gap-3 rounded-2xl bg-accent px-4 text-accent-ink shadow-card"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 66px)' }}
    >
      <span className="relative flex h-2.5 w-2.5">
        {!paused && <span className="anim-pulse absolute inline-flex h-full w-full rounded-full bg-accent-ink/40" />}
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-ink" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-semibold">{name}</span>
        <span className="block text-[12px] font-medium opacity-70">{paused ? 'En pausa' : 'En curso'} · toca para continuar</span>
      </span>
      <span className="tabular text-[17px] font-bold">{formatClock(workoutDurationMs(workout, now))}</span>
    </button>
  );
}

function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Comprueba actualizaciones cada hora mientras la app está abierta.
      if (reg) window.setInterval(() => void reg.update().catch(() => undefined), 60 * 60 * 1000);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    const id = window.setTimeout(() => setOfflineReady(false), 5000);
    return () => window.clearTimeout(id);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;
  return (
    <div className="pt-safe fixed inset-x-0 top-0 z-[55] px-3">
      <div role="status" className="anim-in mx-auto mt-2 flex max-w-[560px] items-center gap-3 rounded-2xl border border-line-strong bg-surface-2/95 p-3 pl-4 shadow-card backdrop-blur-xl">
        {needRefresh ? (
          <>
            <span className="flex-1 text-[14px] leading-snug">
              <strong className="block text-[15px]">Nueva versión disponible</strong>
              <span className="text-ink-2">Tus datos y el entrenamiento en curso se conservan.</span>
            </span>
            <Button variant="ghost" size="sm" onClick={() => setNeedRefresh(false)}>
              Luego
            </Button>
            <Button variant="primary" size="sm" icon={<RefreshCw size={15} />} onClick={() => void updateServiceWorker(true)}>
              Actualizar
            </Button>
          </>
        ) : (
          <span className="flex-1 text-[14px]">GYMTRACK está lista para usarse sin conexión.</span>
        )}
      </div>
    </div>
  );
}

function Routes({ path }: { path: string }): ReactNode {
  const p = path.split('?')[0];
  const table: [string, (params: Record<string, string>) => ReactNode][] = [
    ['/', () => <HomeScreen />],
    ['/train', () => <TrainScreen />],
    ['/routines', () => <RoutinesScreen />],
    ['/routines/new', () => <RoutineEditorScreen />],
    ['/routines/:id', ({ id }) => <RoutineDetailScreen id={id} />],
    ['/routines/:id/edit', ({ id }) => <RoutineEditorScreen id={id} />],
    ['/progress', () => <ProgressScreen />],
    ['/progress/exercise/:id', ({ id }) => <ExerciseStatsScreen id={id} />],
    ['/more', () => <MoreScreen />],
    ['/library', () => <LibraryScreen />],
    ['/library/new', () => <ExerciseEditorScreen />],
    ['/library/:id', ({ id }) => <ExerciseDetailScreen id={id} />],
    ['/library/:id/edit', ({ id }) => <ExerciseEditorScreen id={id} />],
    ['/history', () => <HistoryScreen />],
    ['/history/:id', ({ id }) => <WorkoutDetailScreen id={id} />],
    ['/history/:id/edit', ({ id }) => <WorkoutEditScreen id={id} />],
    ['/calendar', () => <CalendarScreen />],
    ['/backup', () => <BackupScreen />],
    ['/settings', () => <SettingsScreen />],
    ['/install', () => <InstallScreen />],
  ];
  for (const [pattern, render] of table) {
    const m = match(pattern, p);
    if (m) return <div key={pattern + JSON.stringify(m.params)}>{render(m.params)}</div>;
  }
  return <NotFoundScreen />;
}
