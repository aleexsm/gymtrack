import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { db } from '../db/database';
import { ChartEmpty, DataTable, LineSeries, type Point } from '../components/charts';
import { setSummary } from '../components/workout/SetRow';
import { StatTile } from '../components/StatTile';
import { IconButton } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { useSettings } from '../hooks/useSettings';
import { formatCompact, formatDate, formatDateShort, formatNumber, formatWeight, formatWeightValue, kgToUnit, LOCALE, round } from '../lib/format';
import { LOAD_TYPE_LABEL, MUSCLE_LABEL } from '../lib/labels';
import { exerciseRecords, exerciseSessions, hasComparableLoad, type ExerciseSession } from '../lib/stats';
import { navigate } from '../router';
import { NotFoundScreen } from './NotFoundScreen';

type Metric = 'weight' | 'reps' | 'volume' | 'time';

export default function ExerciseStatsScreen({ id }: { id: string }) {
  const ex = useLiveQuery(async () => (await db.exercises.get(id)) ?? null, [id]);
  const workouts = useLiveQuery(() => db.workouts.where('exerciseIds').equals(id).toArray(), [id]);
  const settings = useSettings();
  const unit = settings.unit;
  const usesLoad = !!ex && ex.loadType !== 'bodyweight' && ex.loadType !== 'none';
  const [metric, setMetric] = useState<Metric | null>(null);

  const sessions = useMemo(() => (ex && workouts ? exerciseSessions(workouts, ex) : []), [ex, workouts]);
  const rec = useMemo(() => (ex && workouts ? exerciseRecords(workouts, ex) : null), [ex, workouts]);

  if (ex === undefined || workouts === undefined) return <Screen />;
  if (ex === null) return <NotFoundScreen message="Este ejercicio ya no existe." back="/progress" />;

  const isTime = ex.trackType === 'time';
  const options: { value: Metric; label: string }[] = [
    ...(usesLoad ? [{ value: 'weight' as const, label: ex.loadType === 'assisted' ? 'Asistencia' : 'Carga' }] : []),
    ...(isTime ? [{ value: 'time' as const, label: 'Tiempo' }] : [{ value: 'reps' as const, label: 'Reps' }]),
    ...(hasComparableLoad(ex) ? [{ value: 'volume' as const, label: 'Volumen' }] : []),
  ];
  const m: Metric = metric && options.some((o) => o.value === metric) ? metric : options[0].value;

  const pointOf = (s: ExerciseSession): Point | null => {
    const d = new Date(s.date);
    const label = d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }).replace('.', '');
    const detail = formatDate(s.date, 'short');
    const key = s.workoutId;
    if (m === 'weight') {
      if (s.bestWeight === null) return null;
      const v = round(kgToUnit(s.bestWeight, unit), 1);
      return { key, label, detail, value: v, display: `${formatWeightValue(s.bestWeight, unit)} ${unit}${s.bestWeightReps ? ` × ${s.bestWeightReps}` : ''}` };
    }
    if (m === 'reps') return { key, label, detail, value: s.reps, display: `${s.reps} reps (máx. ${s.maxReps ?? 0} en una serie)` };
    if (m === 'time') return s.maxDurationSec === null ? null : { key, label, detail, value: s.maxDurationSec, display: `${s.maxDurationSec} s` };
    const v = Math.round(kgToUnit(s.volumeKg, unit));
    return { key, label, detail, value: v, display: `${formatNumber(v)} ${unit}` };
  };
  const data = sessions.map(pointOf).filter((p): p is Point => p !== null);
  const metricLabel = { weight: ex.loadType === 'assisted' ? `Asistencia mínima (${unit})` : `Mejor carga (${unit})`, reps: 'Repeticiones totales', volume: `Volumen (${unit})`, time: 'Mejor tiempo (s)' }[m];

  const last = sessions[sessions.length - 1];
  const prev = sessions[sessions.length - 2];

  return (
    <Screen>
      <ScreenHeader
        back="/progress"
        title={ex.name}
        subtitle={`${MUSCLE_LABEL[ex.primaryMuscle]} · ${LOAD_TYPE_LABEL[ex.loadType]}`}
        actions={
          <IconButton label="Ficha del ejercicio" onClick={() => navigate(`/library/${ex.id}`)}>
            <BookOpen size={20} />
          </IconButton>
        }
      />
      {sessions.length === 0 ? (
        <ChartEmpty>Aún no hay series de trabajo completadas de este ejercicio. Regístralo en un entrenamiento para ver su evolución.</ChartEmpty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            {usesLoad && rec?.bestWeight && <StatTile label={ex.loadType === 'assisted' ? 'Menor asistencia' : 'Mejor carga'} value={formatWeightValue(rec.bestWeight.weight, unit)} unit={unit} sub={`${rec.bestWeight.reps ? `× ${rec.bestWeight.reps} · ` : ''}${formatDateShort(rec.bestWeight.date)}`} />}
            {!isTime && rec?.bestReps && <StatTile label="Más reps en una serie" value={rec.bestReps.reps} sub={`${usesLoad && rec.bestReps.weight ? `con ${formatWeight(rec.bestReps.weight, unit)} · ` : ''}${formatDateShort(rec.bestReps.date)}`} />}
            {isTime && rec?.bestDurationSec && <StatTile label="Mejor tiempo" value={rec.bestDurationSec.sec} unit="s" sub={formatDateShort(rec.bestDurationSec.date)} />}
            {rec?.bestVolumeSession && <StatTile label="Mejor volumen en sesión" value={formatCompact(kgToUnit(rec.bestVolumeSession.volumeKg, unit))} unit={unit} sub={formatDateShort(rec.bestVolumeSession.date)} />}
            <StatTile label="Sesiones" value={sessions.length} sub={rec?.lastDate ? `Última: ${formatDateShort(rec.lastDate)}` : undefined} />
          </div>

          <SectionTitle>Evolución</SectionTitle>
          <Card className="p-4">
            {options.length > 1 && <Segmented<Metric> size="sm" label="Métrica" value={m} onChange={setMetric} options={options} />}
            <div className="mt-4">
              {data.length >= 2 ? (
                <LineSeries data={data} reversed={m === 'weight' && ex.loadType === 'assisted'} yFormatter={m === 'volume' ? (v) => formatCompact(v) : (v) => formatNumber(v, 1)} />
              ) : (
                <ChartEmpty>Necesitas al menos 2 sesiones con este dato para ver la evolución. Llevas {data.length}.</ChartEmpty>
              )}
            </div>
            {data.length > 0 && <DataTable data={[...data].reverse()} valueLabel={metricLabel} />}
            {m === 'weight' && ex.loadType === 'assisted' && <p className="mt-1 text-[12px] text-ink-3">Eje invertido: menos asistencia (más arriba) es mejor.</p>}
          </Card>

          {last && prev && (
            <>
              <SectionTitle>Última sesión frente a la anterior</SectionTitle>
              <Card className="divide-y divide-line">
                {usesLoad && <Compare label={ex.loadType === 'assisted' ? 'Asistencia' : 'Mejor carga'} a={prev.bestWeight} b={last.bestWeight} fmt={(v) => formatWeight(v, unit)} invert={ex.loadType === 'assisted'} />}
                {!isTime && <Compare label="Repeticiones totales" a={prev.reps} b={last.reps} fmt={(v) => formatNumber(v)} />}
                {isTime && <Compare label="Mejor tiempo" a={prev.maxDurationSec} b={last.maxDurationSec} fmt={(v) => `${v} s`} />}
                <Compare label="Series de trabajo" a={prev.workingSets} b={last.workingSets} fmt={(v) => formatNumber(v)} />
                {hasComparableLoad(ex) && <Compare label="Volumen" a={prev.volumeKg} b={last.volumeKg} fmt={(v) => `${formatNumber(Math.round(kgToUnit(v, unit)))} ${unit}`} />}
              </Card>
            </>
          )}

          {usesLoad && rec && rec.repsAtWeight.length > 0 && !isTime && (
            <>
              <SectionTitle>Mejores repeticiones por carga</SectionTitle>
              <Card className="p-4">
                <table className="w-full text-[15px]">
                  <thead>
                    <tr className="text-left text-[12px] text-ink-3">
                      <th className="pb-2 font-medium">Carga</th>
                      <th className="pb-2 font-medium">Máx. reps</th>
                      <th className="pb-2 text-right font-medium">Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rec.repsAtWeight.slice(0, 12).map((r) => (
                      <tr key={r.weight} className="border-t border-line">
                        <td className="tabular py-2">{formatWeight(r.weight, unit)}</td>
                        <td className="tabular py-2 font-semibold">{r.reps}</td>
                        <td className="py-2 text-right text-ink-3">{formatDateShort(r.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </>
          )}

          <SectionTitle>Registros</SectionTitle>
          <ul className="space-y-2.5">
            {[...sessions].reverse().slice(0, 30).map((s) => (
              <li key={s.workoutId}>
                <button type="button" onClick={() => navigate(`/history/${s.workoutId}`)} className="press w-full rounded-[20px] border border-line bg-surface p-4 text-left hover:bg-surface-2">
                  <p className="text-[13px] text-ink-3">
                    {formatDate(s.date, settings.dateFormat)} · {s.workoutName}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {s.sets
                      .filter((x) => x.completed)
                      .map((x) => (
                        <span key={x.id} className={`tabular rounded-lg px-2 py-1 text-[14px] ${x.type === 'warmup' ? 'bg-warning-soft text-warning' : 'bg-surface-2'}`}>
                          {setSummary(x, ex, unit)}
                        </span>
                      ))}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Screen>
  );
}

function Compare({ label, a, b, fmt, invert }: { label: string; a: number | null; b: number | null; fmt: (v: number) => string; invert?: boolean }) {
  const diff = a !== null && b !== null ? b - a : null;
  const better = diff === null || diff === 0 ? 0 : (diff > 0) !== !!invert ? 1 : -1;
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="flex-1 text-[14px] text-ink-2">{label}</span>
      <span className="tabular text-[14px] text-ink-3">{a !== null ? fmt(a) : '—'}</span>
      <span className="text-ink-3" aria-hidden>
        →
      </span>
      <span className="tabular text-[15px] font-semibold">{b !== null ? fmt(b) : '—'}</span>
      <span className={`flex w-6 justify-end ${better > 0 ? 'text-success' : better < 0 ? 'text-danger' : 'text-ink-3'}`} aria-label={better > 0 ? 'mejor' : better < 0 ? 'peor' : 'igual'}>
        {better > 0 ? <TrendingUp size={16} /> : better < 0 ? <TrendingDown size={16} /> : <Minus size={16} />}
      </span>
    </div>
  );
}
