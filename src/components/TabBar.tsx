import { ChartLine, Dumbbell, Ellipsis, House, ListChecks } from 'lucide-react';
import type { ReactNode } from 'react';
import { navigate } from '../router';
import { cn } from '../lib/cn';

export type TabKey = 'home' | 'train' | 'routines' | 'progress' | 'more';

const TABS: { key: TabKey; label: string; path: string; icon: ReactNode }[] = [
  { key: 'home', label: 'Inicio', path: '/', icon: <House size={24} /> },
  { key: 'train', label: 'Entrenar', path: '/train', icon: <Dumbbell size={24} /> },
  { key: 'routines', label: 'Rutinas', path: '/routines', icon: <ListChecks size={24} /> },
  { key: 'progress', label: 'Progreso', path: '/progress', icon: <ChartLine size={24} /> },
  { key: 'more', label: 'Más', path: '/more', icon: <Ellipsis size={24} /> },
];

export function TabBar({ active, workoutActive }: { active: TabKey; workoutActive: boolean }) {
  return (
    <nav aria-label="Navegación principal" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-[var(--tabbar)] backdrop-blur-xl">
      <ul className="mx-auto flex max-w-[640px] px-1">
        {TABS.map((t) => {
          const isActive = t.key === active;
          return (
            <li key={t.key} className="flex-1">
              <button
                type="button"
                onClick={() => navigate(t.path)}
                aria-current={isActive ? 'page' : undefined}
                className={cn('press relative flex h-[58px] w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium', isActive ? 'text-ink' : 'text-ink-3')}
              >
                <span className={cn('relative flex h-8 w-14 items-center justify-center rounded-full transition-colors', isActive && 'bg-accent-soft text-accent-text')}>
                  {t.icon}
                  {t.key === 'train' && workoutActive && (
                    <span className="anim-pulse absolute top-0.5 right-2.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg)] bg-accent" aria-label="Entrenamiento en curso" />
                  )}
                </span>
                {t.label}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
