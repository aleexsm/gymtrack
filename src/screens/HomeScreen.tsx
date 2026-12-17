import { CalendarDays, ClockArrowLeft, Dumbbell, HardDrive, Layers, ListChecks, Play, Plus, Settings, Timer, Wifi, WifiOff, Zap } from 'lucide-react';
import { useMemo } from 'react';
import { Wordmark } from '../components/Logo';
import { StatTile } from '../components/StatTile';
import { WeekActivity } from '../components/WeekActivity';
import { WorkoutCard } from '../components/WorkoutCard';
import { Button, IconButton } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { Screen } from '../components/ui/ScreenHeader';
import { useBackupStatus } from '../hooks/useBackupStatus';
import { useActiveWorkout, useCompletedWorkouts, useExerciseMap } from '../hooks/useData';
import { useOnline } from '../hooks/useOnline';
import { useSettings } from '../hooks/useSettings';
import { capitalize, formatDuration, formatNumber, LOCALE } from '../lib/format';
import { dailyActivity, weekSummary } from '../lib/stats';
import { navigate } from '../router';
import { cn } from '../lib/cn';

function greeting(name: string): string {
  const h = new Date().getHours();
  const base = h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  return name ? `${base}, ${name}` : base;
}

export function HomeScreen() {
  const settings = useSettings();
  const online = useOnline();
  const workouts = useCompletedWorkouts();
  const active = useActiveWorkout();
  const exMap = useExerciseMap();
  const backup = useBackupStatus();

  const week = useMemo(() => (workouts ? weekSummary(workouts, exMap) : null), [workouts, exMap]);
  const days = useMemo(() => (workouts ? dailyActivity(workouts, exMap, 7) : []), [workouts, exMap]);
  const last = workouts?.[0];
  const loading = workouts === undefined;
  const empty = !loading && workouts.length === 0;

  return (
    <Screen>
      <header className="pt-safe">
        <div className="flex h-[52px] items-center justify-between pt-1.5">
          <Wordmark />
          <div className="flex items-center gap-1">
            <span
              className={cn('inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-semibold', online ? 'bg-surface-2 text-ink-2' : 'bg-warning-soft text-warning')}
              role="status"
              aria-label={online ? 'Con conexión' : 'Sin conexión: todo sigue funcionando'}
            >
              {online ? <Wifi size={14} aria-hidden /> : <WifiOff size={14} aria-hidden />}
              {online ? 'En línea' : 'Sin conexión'}
            </span>
            <IconButton label="Ajustes" onClick={() => navigate('/settings')}>
              <Settings size={22} />
            </IconButton>
          </div>
        </div>
        <div className="anim-in pt-4 pb-1">
          <p className="text-[15px] text-ink-3">{capitalize(new Date().toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
          <h1 className="mt-0.5 font-display text-[30px] leading-tight font-bold tracking-tight">{greeting(settings.userName)}</h1>
        </div>
      </header>

      {active && (
        <Card className="anim-in mt-5 overflow-hidden border-accent/30 bg-accent-soft p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-ink">
              <Dumbbell size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-accent-text">{active.pausedAt ? 'Entrenamiento en pausa' : 'Entrenamiento en curso'}</p>
              <p className="truncate text-[17px] font-semibold">{active.name}</p>
            </div>
          </div>
          <Button variant="primary" size="lg" block className="mt-4" icon={<Play size={18} fill="currentColor" />} onClick={() => navigate('/train')}>
            Continuar entrenamiento
          </Button>
        </Card>
      )}

      {empty && !active && (
        <Card className="anim-in mt-5 overflow-hidden p-6">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-ink">
            <Zap size={28} />
          </div>
          <h2 className="mt-5 font-display text-[24px] leading-tight font-bold tracking-tight">Tu primera sesión empieza aquí</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            Registra series, pesos y descansos. A medida que entrenes, aquí verás tu resumen semanal, tu actividad y tu último entrenamiento.
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Button variant="primary" size="xl" block icon={<Play size={20} fill="currentColor" />} onClick={() => navigate('/train')}>
              Empezar entrenamiento
            </Button>
            <Button variant="secondary" size="lg" block icon={<ListChecks size={18} />} onClick={() => navigate('/routines/new')}>
              Crear una rutina
            </Button>
          </div>
        </Card>
      )}

      {!empty && !loading && week && (
        <>
          <SectionTitle>Esta semana</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Entrenamientos" value={formatNumber(week.workouts)} icon={<Dumbbell size={14} />} />
            <StatTile label="Series completadas" value={formatNumber(week.completedSets)} icon={<Layers size={14} />} sub={`${formatNumber(week.workingSets)} de trabajo`} />
            <StatTile label="Tiempo entrenado" value={week.durationMs ? formatDuration(week.durationMs) : '0 min'} icon={<Timer size={14} />} />
            <StatTile label="Días con actividad" value={formatNumber(week.activeDays)} unit="de 7" icon={<CalendarDays size={14} />} />
          </div>

          <SectionTitle>Últimos 7 días</SectionTitle>
          <Card className="p-4 pt-5">
            <WeekActivity days={days} />
          </Card>

          {last && (
            <>
              <SectionTitle action={<button type="button" className="h-8 px-1 text-[14px] font-medium text-accent-text" onClick={() => navigate('/history')}>Ver historial</button>}>
                Último entrenamiento
              </SectionTitle>
              <WorkoutCard workout={last} exMap={exMap} onClick={() => navigate(`/history/${last.id}`)} highlight />
            </>
          )}
        </>
      )}

      {backup.due && (
        <button type="button" onClick={() => navigate('/backup')} className="press mt-5 flex w-full items-center gap-3 rounded-[20px] border border-warning/30 bg-warning-soft p-4 text-left">
          <HardDrive size={22} className="shrink-0 text-warning" aria-hidden />
          <span className="flex-1">
            <span className="block text-[15px] font-semibold text-ink">{backup.lastBackupAt ? 'Es buen momento para hacer una copia' : 'Aún no tienes ninguna copia de seguridad'}</span>
            <span className="block text-[13px] text-ink-2">
              {backup.sinceCount} entrenamiento{backup.sinceCount === 1 ? '' : 's'} sin copia. Tus datos solo están en este iPhone.
            </span>
          </span>
        </button>
      )}

      <SectionTitle>Acciones rápidas</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <QuickAction icon={active ? <Play size={20} fill="currentColor" /> : <Dumbbell size={20} />} label={active ? 'Continuar' : 'Entrenar'} detail={active ? 'Sesión en curso' : 'Empezar sesión'} primary onClick={() => navigate('/train')} />
        <QuickAction icon={<ListChecks size={20} />} label="Rutinas" detail="Tus plantillas" onClick={() => navigate('/routines')} />
        <QuickAction icon={<ClockArrowLeft size={20} />} label="Historial" detail="Sesiones pasadas" onClick={() => navigate('/history')} />
        <QuickAction icon={<Plus size={20} />} label="Ejercicio" detail="Crear nuevo" onClick={() => navigate('/library/new')} />
      </div>
    </Screen>
  );
}

function QuickAction({ icon, label, detail, onClick, primary }: { icon: React.ReactNode; label: string; detail: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cn('press flex min-h-[92px] flex-col justify-between rounded-[20px] border p-4 text-left', primary ? 'border-transparent bg-accent text-accent-ink' : 'border-line bg-surface hover:bg-surface-2')}>
      <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', primary ? 'bg-accent-ink/10' : 'bg-surface-2 text-ink-2')}>{icon}</span>
      <span>
        <span className="block text-[16px] font-semibold">{label}</span>
        <span className={cn('block text-[13px]', primary ? 'opacity-70' : 'text-ink-3')}>{detail}</span>
      </span>
    </button>
  );
}
