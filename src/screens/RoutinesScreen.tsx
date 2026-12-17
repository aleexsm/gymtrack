import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowDown, ArrowUp, ChevronRight, ListChecks, Plus, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { db } from '../db/database';
import { Button, IconButton } from '../components/ui/Button';
import { Chip } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { useSafeAction } from '../components/ui/Feedback';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { formatRelativeDay, plural } from '../lib/format';
import { ROUTINE_CATEGORY_LABEL } from '../lib/labels';
import { navigate } from '../router';
import { moveRoutine, toggleRoutineFavorite } from '../services/routines';
import { ROUTINE_CATEGORIES, type RoutineCategory } from '../types/models';

export function RoutinesScreen() {
  const routines = useLiveQuery(() => db.routines.orderBy('order').toArray(), []);
  const [cat, setCat] = useState<RoutineCategory | 'all' | 'fav'>('all');
  const [reorder, setReorder] = useState(false);
  const safe = useSafeAction();

  const list = useMemo(() => {
    const all = routines ?? [];
    if (cat === 'all') return all;
    if (cat === 'fav') return all.filter((r) => r.favorite);
    return all.filter((r) => r.category === cat);
  }, [routines, cat]);

  const usedCats = new Set((routines ?? []).map((r) => r.category));

  return (
    <Screen>
      <ScreenHeader
        title="Rutinas"
        subtitle={routines ? `${routines.length} rutina${routines.length === 1 ? '' : 's'}` : undefined}
        actions={
          <>
            {(routines?.length ?? 0) > 1 && (
              <Button variant="ghost" size="sm" onClick={() => setReorder((r) => !r)} aria-pressed={reorder}>
                {reorder ? 'Hecho' : 'Ordenar'}
              </Button>
            )}
            <IconButton label="Nueva rutina" variant="primary" onClick={() => navigate('/routines/new')}>
              <Plus size={22} />
            </IconButton>
          </>
        }
      />
      {routines && routines.length > 0 && (
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>Todas</Chip>
          <Chip active={cat === 'fav'} onClick={() => setCat('fav')}>
            <Star size={14} /> Favoritas
          </Chip>
          {ROUTINE_CATEGORIES.filter((c) => usedCats.has(c)).map((c) => (
            <Chip key={c} active={cat === c} onClick={() => setCat(c)}>
              {ROUTINE_CATEGORY_LABEL[c]}
            </Chip>
          ))}
        </div>
      )}
      {routines && routines.length === 0 && (
        <EmptyState
          icon={<ListChecks size={26} />}
          title="Crea tu primera rutina"
          action={
            <Button variant="primary" size="lg" icon={<Plus size={18} />} onClick={() => navigate('/routines/new')}>
              Nueva rutina
            </Button>
          }
        >
          Guarda tus entrenamientos habituales (Torso, Pierna, Empuje, Tirón…) con sus series y repeticiones objetivo para empezarlos con un toque.
        </EmptyState>
      )}
      {routines && routines.length > 0 && list.length === 0 && <p className="py-10 text-center text-[15px] text-ink-3">No hay rutinas en esta categoría.</p>}
      <ul className="space-y-2.5">
        {list.map((r, i) => (
          <li key={r.id} className="anim-in flex items-stretch gap-2">
            <button type="button" onClick={() => navigate(`/routines/${r.id}`)} className="press flex min-h-[76px] min-w-0 flex-1 items-center gap-3 rounded-[20px] border border-line bg-surface p-4 text-left hover:bg-surface-2">
              <span className="min-w-0 flex-1">
                <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{ROUTINE_CATEGORY_LABEL[r.category]}</span>
                <span className="mt-0.5 block truncate text-[17px] font-semibold">{r.name}</span>
                <span className="mt-0.5 block truncate text-[13px] text-ink-3">
                  {plural(r.exercises.length, 'ejercicio', 'ejercicios')} · {plural(r.exercises.reduce((n, e) => n + e.targetSets, 0), 'serie', 'series')}
                  {r.lastUsedAt ? ` · usada ${formatRelativeDay(r.lastUsedAt).toLowerCase()}` : ''}
                </span>
              </span>
              <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
            </button>
            {reorder ? (
              <div className="flex flex-col gap-1">
                <IconButton label={`Subir ${r.name}`} variant="secondary" size="sm" className="flex-1" disabled={cat !== 'all' || i === 0} onClick={() => void safe(() => moveRoutine(r.id, -1))}>
                  <ArrowUp size={16} />
                </IconButton>
                <IconButton label={`Bajar ${r.name}`} variant="secondary" size="sm" className="flex-1" disabled={cat !== 'all' || i === list.length - 1} onClick={() => void safe(() => moveRoutine(r.id, 1))}>
                  <ArrowDown size={16} />
                </IconButton>
              </div>
            ) : (
              <IconButton
                label={r.favorite ? `Quitar ${r.name} de favoritas` : `Marcar ${r.name} como favorita`}
                aria-pressed={r.favorite === 1}
                className="h-auto w-12 self-stretch rounded-[20px] border border-line bg-surface"
                onClick={() => void safe(() => toggleRoutineFavorite(r.id))}
              >
                <Star size={20} className={r.favorite ? 'fill-current text-accent-text' : 'text-ink-3'} />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {reorder && cat !== 'all' && <p className="mt-3 text-center text-[13px] text-ink-3">Para reordenar, muestra «Todas».</p>}
    </Screen>
  );
}
