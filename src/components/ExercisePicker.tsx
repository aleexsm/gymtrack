import { Check, Plus, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useExercises } from '../hooks/useData';
import { cn } from '../lib/cn';
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../lib/labels';
import { normalize } from '../services/exercises';
import { navigate } from '../router';
import { MUSCLES, type Exercise, type Muscle } from '../types/models';
import { Button } from './ui/Button';
import { Chip } from './ui/Card';
import { Sheet } from './ui/Sheet';

type Filter = 'all' | 'favorites' | 'recent' | Muscle;

export function filterExercises(list: Exercise[], query: string, filter: Filter): Exercise[] {
  const q = normalize(query.trim());
  let out = list.filter((e) => !e.archived);
  if (filter === 'favorites') out = out.filter((e) => e.favorite);
  else if (filter === 'recent') out = out.filter((e) => e.lastUsedAt).sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0)).slice(0, 25);
  else if (filter !== 'all') out = out.filter((e) => e.primaryMuscle === filter || e.secondaryMuscles.includes(filter));
  if (q) out = out.filter((e) => normalize(e.name).includes(q) || normalize(MUSCLE_LABEL[e.primaryMuscle]).includes(q) || normalize(EQUIPMENT_LABEL[e.equipment]).includes(q));
  if (filter !== 'recent') out = [...out].sort((a, b) => b.favorite - a.favorite || a.name.localeCompare(b.name, 'es'));
  return out;
}

/** Selector de ejercicios (selección múltiple) en hoja modal. */
export function ExercisePicker({ open, onClose, onPick, title = 'Añadir ejercicios', excludeIds = [] }: { open: boolean; onClose: () => void; onPick: (ids: string[]) => void; title?: string; excludeIds?: string[] }) {
  const exercises = useExercises();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<string[]>([]);

  const list = useMemo(() => filterExercises(exercises ?? [], query, filter), [exercises, query, filter]);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const close = () => {
    setSelected([]);
    setQuery('');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      size="full"
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!selected.length}
          onClick={() => {
            onPick(selected);
            close();
          }}
        >
          {selected.length ? `Añadir ${selected.length} ejercicio${selected.length > 1 ? 's' : ''}` : 'Selecciona ejercicios'}
        </Button>
      }
    >
      <div className="sticky top-0 z-10 -mx-5 bg-surface px-5 pb-2">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ejercicio, músculo o material"
            aria-label="Buscar ejercicio"
            className="h-11 w-full rounded-2xl border border-line bg-surface-2 pr-4 pl-10 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
          />
        </div>
        <div className="no-scrollbar -mx-5 mt-2.5 flex gap-2 overflow-x-auto px-5 pb-1">
          <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</Chip>
          <Chip active={filter === 'favorites'} onClick={() => setFilter('favorites')}>
            <Star size={14} /> Favoritos
          </Chip>
          <Chip active={filter === 'recent'} onClick={() => setFilter('recent')}>Recientes</Chip>
          {MUSCLES.map((m) => (
            <Chip key={m} active={filter === m} onClick={() => setFilter(m)}>
              {MUSCLE_LABEL[m]}
            </Chip>
          ))}
        </div>
      </div>
      <ul className="mt-1 space-y-1.5">
        {list.map((e) => {
          const isSel = selected.includes(e.id);
          const already = excludeIds.includes(e.id);
          return (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => toggle(e.id)}
                aria-pressed={isSel}
                className={cn('press flex min-h-[60px] w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left', isSel ? 'border-accent/60 bg-accent-soft' : 'border-line bg-surface-2/60')}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[16px] font-medium">
                    <span className="truncate">{e.name}</span>
                    {e.favorite === 1 && <Star size={13} className="shrink-0 fill-current text-accent-text" aria-label="Favorito" />}
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-ink-3">
                    {MUSCLE_LABEL[e.primaryMuscle]} · {EQUIPMENT_LABEL[e.equipment]}
                    {already ? ' · ya añadido' : ''}
                  </span>
                </span>
                <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2', isSel ? 'border-accent bg-accent text-accent-ink' : 'border-line-strong')}>
                  {isSel && <Check size={16} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {exercises && list.length === 0 && <p className="py-10 text-center text-[15px] text-ink-3">No hay ejercicios que coincidan.</p>}
      <Button
        variant="ghost"
        size="md"
        block
        className="mt-3"
        icon={<Plus size={18} />}
        onClick={() => {
          close();
          navigate('/library/new');
        }}
      >
        Crear ejercicio personalizado
      </Button>
    </Sheet>
  );
}
