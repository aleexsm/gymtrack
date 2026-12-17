import { Minus, Pause, Play, Plus, RotateCcw, Square, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { useSettings } from '../../hooks/useSettings';
import { cn } from '../../lib/cn';
import { formatClock, formatRest, parseIntSafe } from '../../lib/format';
import { progress } from '../../lib/timer';
import { updateSettings } from '../../services/settings';
import { Button, IconButton } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { useRestTimer } from './TimerProvider';

export function ProgressRing({ value, size = 240, stroke = 12, children, done }: { value: number; size?: number; stroke?: number; children?: React.ReactNode; done?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={done ? 'var(--success)' : 'var(--accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value)}
          style={{ transition: 'stroke-dashoffset 0.25s linear' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function RestTimerSheet() {
  const t = useRestTimer();
  const settings = useSettings();
  const [custom, setCustom] = useState('');
  const presets = settings.restPresets;
  const remaining = t.remainingMs;
  const done = t.active && remaining === 0;

  const startCustom = () => {
    const parts = custom.split(':');
    const sec = parts.length === 2 ? (parseIntSafe(parts[0]) ?? 0) * 60 + (parseIntSafe(parts[1]) ?? 0) : parseIntSafe(custom);
    if (sec && sec >= 5 && sec <= 3600) {
      t.start(sec, { workoutId: t.state.workoutId, setId: t.state.setId });
      setCustom('');
    }
  };

  return (
    <Sheet open={t.sheetOpen} onClose={t.closeSheet} title="Descanso">
      <div className="flex flex-col items-center pt-2">
        <ProgressRing value={t.active ? 1 - progress(t.state, t.now) : 1} done={done}>
          <span className={cn('tabular text-[56px] leading-none font-bold tracking-tight', done && 'text-success')} aria-live="polite">
            {t.active ? formatClock(remaining + 999) : formatRest(settings.defaultRestSec)}
          </span>
          <span className="mt-2 text-[14px] text-ink-3">{done ? '¡Descanso terminado!' : t.paused ? 'En pausa' : t.running ? `de ${formatRest(t.state.durationSec)}` : 'Listo para empezar'}</span>
        </ProgressRing>

        <div className="mt-6 flex w-full items-center justify-center gap-3">
          <Button variant="secondary" size="lg" onClick={() => t.adjust(-15)} disabled={!t.active} icon={<Minus size={18} />} aria-label="Restar 15 segundos">
            15 s
          </Button>
          {t.running && !done ? (
            <IconButton label="Pausar" variant="primary" size="lg" className="h-16 w-16 rounded-full" onClick={t.pause}>
              <Pause size={28} fill="currentColor" />
            </IconButton>
          ) : t.paused ? (
            <IconButton label="Reanudar" variant="primary" size="lg" className="h-16 w-16 rounded-full" onClick={t.resume}>
              <Play size={28} fill="currentColor" />
            </IconButton>
          ) : (
            <IconButton label="Iniciar" variant="primary" size="lg" className="h-16 w-16 rounded-full" onClick={() => t.start(t.active ? t.state.durationSec : settings.defaultRestSec, { workoutId: t.state.workoutId, setId: t.state.setId })}>
              <Play size={28} fill="currentColor" />
            </IconButton>
          )}
          <Button variant="secondary" size="lg" onClick={() => t.adjust(15)} disabled={!t.active} icon={<Plus size={18} />} aria-label="Sumar 15 segundos">
            15 s
          </Button>
        </div>
        <div className="mt-3 flex gap-2">
          <Button variant="ghost" size="sm" onClick={t.reset} disabled={!t.active} icon={<RotateCcw size={16} />}>
            Reiniciar
          </Button>
          <Button variant="ghost" size="sm" onClick={() => t.stop()} disabled={!t.active} icon={<Square size={14} />}>
            Detener
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void updateSettings({ timerSound: !settings.timerSound })} icon={settings.timerSound ? <Volume2 size={16} /> : <VolumeX size={16} />} aria-pressed={settings.timerSound}>
            {settings.timerSound ? 'Sonido' : 'Silencio'}
          </Button>
        </div>
      </div>

      <h3 className="mt-6 mb-2 px-1 text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-3">Duración</h3>
      <div className="grid grid-cols-4 gap-2">
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => t.start(p, { workoutId: t.state.workoutId, setId: t.state.setId })}
            className={cn('press tabular h-12 rounded-2xl border text-[15px] font-semibold', t.active && t.state.durationSec === p ? 'border-accent bg-accent-soft text-accent-text' : 'border-line bg-surface-2 text-ink')}
          >
            {formatRest(p)}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          type="text"
          inputMode="numeric"
          placeholder="Personalizado (s o m:ss)"
          aria-label="Duración personalizada en segundos o minutos:segundos"
          value={custom}
          onChange={(e) => setCustom(e.target.value.replace(/[^0-9:]/g, ''))}
          onKeyDown={(e) => e.key === 'Enter' && startCustom()}
          className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
        />
        <Button variant="secondary" size="lg" onClick={startCustom} disabled={!custom}>
          Iniciar
        </Button>
      </div>
      <p className="mt-4 px-1 text-[12px] leading-relaxed text-ink-3">
        El temporizador guarda la hora de finalización: si bloqueas el iPhone o cambias de app, al volver verás el tiempo correcto. Safari no permite garantizar avisos con la app cerrada o en segundo plano.
      </p>
    </Sheet>
  );
}

/** Píldora flotante con el descanso en curso. */
export function RestTimerPill({ className }: { className?: string }) {
  const t = useRestTimer();
  if (!t.active) return null;
  const done = t.remainingMs === 0;
  return (
    <button
      type="button"
      onClick={t.openSheet}
      className={cn('press flex h-12 items-center gap-2.5 rounded-full border pr-4 pl-1.5 shadow-card backdrop-blur-xl', done ? 'border-success/40 bg-success/15' : 'border-line-strong bg-surface-2/95', className)}
      aria-label={`Descanso: ${formatClock(t.remainingMs + 999)}. Abrir temporizador`}
    >
      <span className="relative h-9 w-9">
        <svg viewBox="0 0 36 36" className="-rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-3)" strokeWidth="4" />
          <circle cx="18" cy="18" r="15" fill="none" stroke={done ? 'var(--success)' : 'var(--accent)'} strokeWidth="4" strokeLinecap="round" strokeDasharray={94.25} strokeDashoffset={94.25 * progress(t.state, t.now)} />
        </svg>
      </span>
      <span className={cn('tabular text-[17px] font-bold', done ? 'text-success' : 'text-ink', t.paused && 'text-ink-2')}>{done ? '¡Listo!' : formatClock(t.remainingMs + 999)}</span>
    </button>
  );
}
