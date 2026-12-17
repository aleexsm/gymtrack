import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { WorkoutCard } from '../components/WorkoutCard';
import { IconButton } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useCompletedWorkouts, useExerciseMap } from '../hooks/useData';
import { addMonths, dayKey, endOfMonth, monthGrid, startOfMonth, WEEKDAYS_SHORT } from '../lib/dates';
import { capitalize, LOCALE } from '../lib/format';
import { navigate } from '../router';
import { cn } from '../lib/cn';
import type { Workout } from '../types/models';

export function CalendarScreen() {
  const workouts = useCompletedWorkouts();
  const exMap = useExerciseMap();
  const [month, setMonth] = useState(() => startOfMonth(Date.now()));
  const [selected, setSelected] = useState<string>(() => dayKey(Date.now()));

  const byDay = useMemo(() => {
    const m = new Map<string, Workout[]>();
    for (const w of workouts ?? []) m.set(dayKey(w.startedAt), [...(m.get(dayKey(w.startedAt)) ?? []), w]);
    return m;
  }, [workouts]);

  const grid = monthGrid(month);
  const monthLabel = capitalize(new Date(month).toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }));
  const inMonth = (workouts ?? []).filter((w) => w.startedAt >= month && w.startedAt <= endOfMonth(month));
  const daysActive = new Set(inMonth.map((w) => dayKey(w.startedAt))).size;
  const todayKey = dayKey(Date.now());
  const selectedList = byDay.get(selected) ?? [];
  const selectedDate = (() => {
    const [y, m, d] = selected.split('-').map(Number);
    return new Date(y, m - 1, d);
  })();

  return (
    <Screen>
      <ScreenHeader back="/more" title="Calendario" subtitle={`${inMonth.length} entrenamiento${inMonth.length === 1 ? '' : 's'} en ${daysActive} día${daysActive === 1 ? '' : 's'} este mes`} />
      <Card className="p-3">
        <div className="flex items-center justify-between px-1 pb-2">
          <IconButton label="Mes anterior" onClick={() => setMonth(addMonths(month, -1))}>
            <ChevronLeft size={22} />
          </IconButton>
          <h2 className="text-[17px] font-semibold" aria-live="polite">
            {monthLabel}
          </h2>
          <IconButton label="Mes siguiente" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={22} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 text-center text-[12px] font-semibold text-ink-3" aria-hidden>
          {WEEKDAYS_SHORT.map((d) => (
            <span key={d} className="py-1.5">
              {d}
            </span>
          ))}
        </div>
        <div role="grid" aria-label={monthLabel} className="grid grid-cols-7 gap-1">
          {grid.flat().map((ts) => {
            const k = dayKey(ts);
            const outside = new Date(ts).getMonth() !== new Date(month).getMonth();
            const count = byDay.get(k)?.length ?? 0;
            const isSel = k === selected;
            return (
              <button
                key={k}
                type="button"
                role="gridcell"
                aria-selected={isSel}
                aria-label={`${new Date(ts).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}${count ? `, ${count} entrenamiento${count > 1 ? 's' : ''}` : ''}`}
                onClick={() => {
                  setSelected(k);
                  if (outside) setMonth(startOfMonth(ts));
                }}
                className={cn(
                  'press relative flex aspect-square min-h-[44px] flex-col items-center justify-center rounded-2xl text-[15px] font-medium tabular',
                  outside && 'opacity-35',
                  isSel ? 'bg-ink text-bg' : count ? 'bg-accent-soft text-ink' : 'text-ink-2 hover:bg-surface-2',
                  k === todayKey && !isSel && 'ring-1 ring-line-strong',
                )}
              >
                {new Date(ts).getDate()}
                {count > 0 && (
                  <span className="absolute bottom-1.5 flex gap-0.5" aria-hidden>
                    {Array.from({ length: Math.min(count, 3) }).map((_, i) => (
                      <span key={i} className={cn('h-1.5 w-1.5 rounded-full', isSel ? 'bg-accent' : 'bg-[var(--chart)]')} />
                    ))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Card>
      <h2 className="mt-6 mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">{capitalize(selectedDate.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>
      {selectedList.length === 0 ? (
        <p className="rounded-[20px] border border-line bg-surface px-4 py-5 text-center text-[15px] text-ink-3">Sin entrenamientos registrados este día.</p>
      ) : (
        <div className="space-y-2.5">
          {selectedList.map((w) => (
            <div key={w.id}>
              <WorkoutCard workout={w} exMap={exMap} onClick={() => navigate(`/history/${w.id}`)} />
              {w.routineName && <p className="mt-1 px-2 text-[12px] text-ink-3">Rutina: {w.routineName}</p>}
            </div>
          ))}
        </div>
      )}
    </Screen>
  );
}
