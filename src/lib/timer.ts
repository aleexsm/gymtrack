import type { RestTimerState } from '../types/models';

/**
 * Lógica pura del temporizador de descanso. Se basa en la hora de fin
 * (`endsAt`), no en contar ticks: si iOS suspende la app, al volver el
 * restante se recalcula comparando con la hora actual.
 */
export function remainingMs(t: RestTimerState, now: number): number {
  if (t.pausedRemainingMs !== null) return Math.max(0, t.pausedRemainingMs);
  if (t.endsAt === null) return 0;
  return Math.max(0, t.endsAt - now);
}

export function isRunning(t: RestTimerState): boolean {
  return t.endsAt !== null && t.pausedRemainingMs === null;
}

export function isPaused(t: RestTimerState): boolean {
  return t.pausedRemainingMs !== null;
}

export function isActive(t: RestTimerState): boolean {
  return t.endsAt !== null || t.pausedRemainingMs !== null;
}

export function isFinished(t: RestTimerState, now: number): boolean {
  return isRunning(t) && now >= (t.endsAt ?? 0);
}

export function start(durationSec: number, now: number, ctx: { workoutId?: string | null; setId?: string | null } = {}): RestTimerState {
  const d = clampDuration(durationSec);
  return { endsAt: now + d * 1000, durationSec: d, pausedRemainingMs: null, workoutId: ctx.workoutId ?? null, setId: ctx.setId ?? null, startedAt: now, notified: false };
}

export function pause(t: RestTimerState, now: number): RestTimerState {
  if (!isRunning(t)) return t;
  return { ...t, pausedRemainingMs: remainingMs(t, now), endsAt: null };
}

export function resume(t: RestTimerState, now: number): RestTimerState {
  if (!isPaused(t)) return t;
  return { ...t, endsAt: now + (t.pausedRemainingMs ?? 0), pausedRemainingMs: null };
}

export function reset(t: RestTimerState, now: number): RestTimerState {
  return { ...t, endsAt: now + t.durationSec * 1000, pausedRemainingMs: null, startedAt: now, notified: false };
}

/** Suma (o resta, con valor negativo) segundos. */
export function adjust(t: RestTimerState, deltaSec: number, now: number): RestTimerState {
  if (isPaused(t)) {
    const r = Math.max(0, (t.pausedRemainingMs ?? 0) + deltaSec * 1000);
    return { ...t, pausedRemainingMs: r, durationSec: clampDuration(t.durationSec + deltaSec) };
  }
  if (!isRunning(t)) return t;
  const endsAt = Math.max(now, (t.endsAt ?? now) + deltaSec * 1000);
  return { ...t, endsAt, durationSec: clampDuration(t.durationSec + deltaSec), notified: endsAt <= now ? t.notified : false };
}

export function stop(t: RestTimerState): RestTimerState {
  return { ...t, endsAt: null, pausedRemainingMs: null, notified: true };
}

export function clampDuration(sec: number): number {
  return Math.min(3600, Math.max(5, Math.round(sec)));
}

/** Progreso 0..1 del descanso (1 = terminado). */
export function progress(t: RestTimerState, now: number): number {
  if (!isActive(t)) return 0;
  const total = t.durationSec * 1000;
  return total > 0 ? Math.min(1, Math.max(0, 1 - remainingMs(t, now) / total)) : 1;
}
