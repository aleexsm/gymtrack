import { ChartLine, ChevronRight, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BarSeries, ChartEmpty, DataTable, HBarList, type Point } from '../components/charts';
import { StatTile } from '../components/StatTile';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { useCompletedWorkouts, useExerciseMap } from '../hooks/useData';
import { useSettings } from '../hooks/useSettings';
import { addDays, startOfDay } from '../lib/dates';
import { capitalize, formatCompact, formatDuration, formatNumber, kgToUnit, LOCALE } from '../lib/format';
import { MUSCLE_LABEL } from '../lib/labels';
import { generalStats, isWorkingSet, monthlyBuckets, muscleStats, summarizePeriod } from '../lib/stats';
import { navigate } from '../router';

type Range = 28 | 90 | 180 | 365 | 0;
type Metric = 'workouts' | 'sets' | 'volume' | 'hours';

export default function ProgressScreen() {
  const workouts = useCompletedWorkouts();
  const exMap = useExerciseMap();
  const settings = useSettings();
  const [range, setRange] = useState<Range>(90);
  const [metric, setMetric] = useState<Metric>('workouts');
  const [months, setMonths] = useState<6 | 12>(6);

  const now = Date.now();
  const from = range === 0 ? -Infinity : startOfDay(addDays(now, -range + 1));
  const list = workouts ?? [];

  const general = useMemo(() => generalStats(list, exMap), [list, exMap]);
  const period = useMemo(() => summarizePeriod(list, exMap, from, Infinity), [list, exMap, from]);
  const monthPeriod = useMemo(() => {
    const d = new Date();
    return summarizePeriod(list, exMap, new Date(d.getFullYear(), d.getMonth(), 1).getTime(), Infinity);
  }, [list, exMap]);
  const buckets = useMemo(() => monthlyBuckets(list, exMap, months), [list, exMap, months]);
  const muscles = useMemo(() => muscleStats(list, exMap, from, Infinity), [list, exMap, from]);

  const exerciseUsage = useMemo(() => {
    const m = new Map<string, { sessions: number; last: number; sets: number }>();
    for (const w of list) {
      if (w.startedAt < from) continue;
      for (const we of w.exercises) {
        const sets = we.sets.filter(isWorkingSet).length;
        if (!sets) continue;
        const cur = m.get(we.exerciseId) ?? { sessions: 0, last: 0, sets: 0 };
        cur.sessions++;
        cur.sets += sets;
        cur.last = Math.max(cur.last, w.startedAt);
        m.set(we.exerciseId, cur);
      }
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v, ex: exMap.get(id) })).filter((x) => x.ex).sort((a, b) => b.sessions - a.sessions || b.last - a.last);
  }, [list, exMap, from]);

  const unit = settings.unit;
  const chartData: Point[] = buckets.map((b) => {
    const d = new Date(b.ts);
    const label = d.toLocaleDateString(LOCALE, { month: 'short' }).replace('.', '');
    const detail = capitalize(d.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }));
    switch (metric) {
      case 'sets':
        return { key: b.key, label, detail, value: b.workingSets, display: `${formatNumber(b.workingSets)} series` };
      case 'volume': {
        const v = Math.round(kgToUnit(b.volumeKg, unit));
        return { key: b.key, label, detail, value: v, display: `${formatNumber(v)} ${unit}` };
      }
      case 'hours': {
        const h = Math.round((b.durationMs / 3_600_000) * 10) / 10;
        return { key: b.key, label, detail, value: h, display: formatDuration(b.durationMs) };
      }
      default:
        return { key: b.key, label, detail, value: b.workouts, display: `${b.workouts} entrenamiento${b.workouts === 1 ? '' : 's'}` };
    }
  });
  const metricLabel = { workouts: 'Entrenamientos', sets: 'Series de trabajo', volume: `Volumen (${unit})`, hours: 'Tiempo' }[metric];

  if (workouts && workouts.length === 0) {
    return (
      <Screen>
        <ScreenHeader title="Progreso" />
        <EmptyState icon={<ChartLine size={26} />} title="Aquí verás tu evolución" action={<Button variant="primary" size="lg" onClick={() => navigate('/train')}>Empezar entrenamiento</Button>}>
          Las estadísticas se calculan solo con tus entrenamientos reales. Completa al menos una sesión para ver totales; con dos o más sesiones de un ejercicio verás su evolución.
        </EmptyState>
        <Formulas />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader title="Progreso" subtitle={general.firstAt ? `Desde el ${new Date(general.firstAt).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })}` : undefined} />

      <SectionTitle className="mt-2">Totales</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Entrenamientos" value={formatNumber(general.totalWorkouts)} sub={`${formatNumber(monthPeriod.workouts)} este mes`} />
        <StatTile label="Frecuencia" value={formatNumber(general.perWeek, 1)} unit="/ semana" sub="media desde el primero" />
        <StatTile label="Series completadas" value={formatNumber(general.completedSets)} sub={`${formatNumber(general.workingSets)} trabajo · ${formatNumber(general.warmupSets)} calent.`} />
        <StatTile label="Repeticiones" value={formatCompact(general.reps)} sub="en series de trabajo" />
        <StatTile label="Tiempo total" value={formatDuration(general.durationMs)} sub={`Media ${formatDuration(general.avgDurationMs)}`} />
        <StatTile label="Volumen anotado" value={formatCompact(kgToUnit(general.volumeKg, unit))} unit={unit} sub="solo carga comparable" />
      </div>

      <SectionTitle>Evolución mensual</SectionTitle>
      <Card className="p-4">
        <Segmented<Metric> size="sm" label="Métrica" value={metric} onChange={setMetric} options={[{ value: 'workouts', label: 'Sesiones' }, { value: 'sets', label: 'Series' }, { value: 'volume', label: 'Volumen' }, { value: 'hours', label: 'Tiempo' }]} />
        <div className="mt-4">
          <BarSeries data={chartData} yFormatter={metric === 'volume' ? (v) => formatCompact(v) : undefined} />
        </div>
        <div className="mt-2 flex items-center justify-between">
          <DataTable data={chartData} valueLabel={metricLabel} labelHeader="Mes" />
          <button type="button" onClick={() => setMonths(months === 6 ? 12 : 6)} className="h-9 self-start px-1 text-[13px] font-medium text-accent-text">
            {months === 6 ? 'Ver 12 meses' : 'Ver 6 meses'}
          </button>
        </div>
      </Card>

      <div className="mt-7 mb-3">
        <Segmented<Range> size="sm" label="Periodo" value={range} onChange={setRange} options={[{ value: 28, label: '4 sem' }, { value: 90, label: '3 m' }, { value: 180, label: '6 m' }, { value: 365, label: '1 año' }, { value: 0, label: 'Todo' }]} />
      </div>
      <p className="px-1 text-[13px] text-ink-3">
        En este periodo: {period.workouts} entrenamientos · {period.workingSets} series de trabajo · {period.activeDays} días activos
      </p>

      <SectionTitle>Series por grupo muscular</SectionTitle>
      <Card className="p-4">
        {muscles.length ? (
          <HBarList items={muscles.map((m) => ({ key: m.muscle, label: MUSCLE_LABEL[m.muscle], value: m.workingSets, display: `${m.workingSets} series`, sub: `${m.sessions} ses.` }))} />
        ) : (
          <ChartEmpty>No hay series completadas en este periodo.</ChartEmpty>
        )}
        <p className="mt-4 text-[12px] text-ink-3">Series de trabajo completadas atribuidas al músculo principal de cada ejercicio. «ses.» = sesiones en que se trabajó.</p>
      </Card>

      <SectionTitle>Por ejercicio</SectionTitle>
      {exerciseUsage.length === 0 ? (
        <ChartEmpty>Sin ejercicios registrados en este periodo.</ChartEmpty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
          {exerciseUsage.slice(0, 30).map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => navigate(`/progress/exercise/${x.id}`)} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px]">{x.ex!.name}</span>
                  <span className="block text-[13px] text-ink-3">
                    {x.sessions} sesión{x.sessions === 1 ? '' : 'es'} · {x.sets} series · última {new Date(x.last).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Formulas />
    </Screen>
  );
}

function Formulas() {
  return (
    <details className="mt-7 rounded-[20px] border border-line bg-surface p-4 text-[14px] leading-relaxed text-ink-2">
      <summary className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
        <Info size={16} aria-hidden /> Cómo se calcula
      </summary>
      <ul className="mt-3 list-disc space-y-1.5 pl-5">
        <li>
          <strong>Series completadas:</strong> series marcadas con ✓. Las pendientes no cuentan.
        </li>
        <li>
          <strong>Series de trabajo:</strong> completadas de tipo «Trabajo» o «Descarga». Las de calentamiento se muestran aparte.
        </li>
        <li>
          <strong>Volumen anotado:</strong> peso × repeticiones de las series de trabajo, solo en ejercicios con carga comparable. Con mancuernas se multiplica por el nº de implementos; con lastre cuenta solo el lastre. Los ejercicios asistidos, de peso corporal, sin carga o por tiempo no suman volumen.
        </li>
        <li>
          <strong>Duración:</strong> fin − inicio, descontando las pausas.
        </li>
        <li>
          <strong>Frecuencia:</strong> entrenamientos ÷ semanas desde tu primer registro.
        </li>
        <li>Todos los datos son registros reales: no se hacen estimaciones (por ejemplo, no se calcula 1RM teórico).</li>
      </ul>
    </details>
  );
}
