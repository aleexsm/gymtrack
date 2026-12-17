import { ChevronRight, Plus, Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { filterExercises } from '../components/ExercisePicker';
import { IconButton } from '../components/ui/Button';
import { Chip } from '../components/ui/Card';
import { useSafeAction } from '../components/ui/Feedback';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useExercises } from '../hooks/useData';
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../lib/labels';
import { navigate } from '../router';
import { toggleExerciseFavorite } from '../services/exercises';
import { EQUIPMENT, MUSCLES, type Equipment, type Muscle } from '../types/models';

export function LibraryScreen() {
  const exercises = useExercises();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'favorites' | 'recent' | 'custom' | 'archived' | Muscle>('all');
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all');
  const safe = useSafeAction();

  const list = useMemo(() => {
    const all = exercises ?? [];
    let out;
    if (filter === 'archived') out = all.filter((e) => e.archived);
    else if (filter === 'custom') out = filterExercises(all.filter((e) => e.isCustom), query, 'all');
    else out = filterExercises(all, query, filter);
    if (filter === 'archived' && query) out = filterExercises(out.map((e) => ({ ...e, archived: false })), query, 'all');
    if (equipment !== 'all') out = out.filter((e) => e.equipment === equipment);
    return out;
  }, [exercises, query, filter, equipment]);

  const grouped = useMemo(() => {
    if (filter === 'recent') return [['Recientes', list]] as const;
    const map = new Map<string, typeof list>();
    for (const e of list) {
      const k = MUSCLE_LABEL[e.primaryMuscle];
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [list, filter]);

  return (
    <Screen>
      <ScreenHeader
        back="/more"
        title="Ejercicios"
        subtitle={exercises ? `${exercises.filter((e) => !e.archived).length} en tu biblioteca` : undefined}
        actions={
          <IconButton label="Crear ejercicio" variant="primary" onClick={() => navigate('/library/new')}>
            <Plus size={22} />
          </IconButton>
        }
      />
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar" aria-label="Buscar ejercicio" className="h-11 w-full rounded-2xl border border-line bg-surface-2 pr-4 pl-10 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70" />
      </div>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        <Chip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</Chip>
        <Chip active={filter === 'favorites'} onClick={() => setFilter('favorites')}>
          <Star size={14} /> Favoritos
        </Chip>
        <Chip active={filter === 'recent'} onClick={() => setFilter('recent')}>Recientes</Chip>
        <Chip active={filter === 'custom'} onClick={() => setFilter('custom')}>Personalizados</Chip>
        {MUSCLES.map((m) => (
          <Chip key={m} active={filter === m} onClick={() => setFilter(m)}>
            {MUSCLE_LABEL[m]}
          </Chip>
        ))}
        <Chip active={filter === 'archived'} onClick={() => setFilter('archived')}>Archivados</Chip>
      </div>
      <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
        <Chip active={equipment === 'all'} onClick={() => setEquipment('all')} className="h-8 text-[13px]">Todo el material</Chip>
        {EQUIPMENT.map((q) => (
          <Chip key={q} active={equipment === q} onClick={() => setEquipment(q)} className="h-8 text-[13px]">
            {EQUIPMENT_LABEL[q]}
          </Chip>
        ))}
      </div>

      {exercises && list.length === 0 && <p className="py-12 text-center text-[15px] text-ink-3">{filter === 'favorites' ? 'Aún no tienes favoritos. Toca la estrella de un ejercicio.' : filter === 'recent' ? 'Todavía no has usado ejercicios.' : 'No hay ejercicios que coincidan.'}</p>}
      {grouped.map(([group, items]) => (
        <section key={group} className="mt-5">
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">
            {group} <span className="font-normal">· {items.length}</span>
          </h2>
          <ul className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
            {items.map((e) => (
              <li key={e.id} className="flex items-center">
                <button type="button" onClick={() => navigate(`/library/${e.id}`)} className="flex min-h-[60px] min-w-0 flex-1 items-center gap-2 py-2.5 pl-4 text-left hover:bg-surface-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px]">{e.name}</span>
                    <span className="block truncate text-[13px] text-ink-3">
                      {EQUIPMENT_LABEL[e.equipment]}
                      {e.isCustom ? ' · personalizado' : ''}
                    </span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
                </button>
                {!e.archived && (
                  <IconButton label={e.favorite ? `Quitar ${e.name} de favoritos` : `Añadir ${e.name} a favoritos`} aria-pressed={e.favorite === 1} onClick={() => void safe(() => toggleExerciseFavorite(e.id))} className="mr-1.5">
                    <Star size={20} className={e.favorite ? 'fill-current text-accent-text' : 'text-ink-3'} />
                  </IconButton>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Screen>
  );
}
