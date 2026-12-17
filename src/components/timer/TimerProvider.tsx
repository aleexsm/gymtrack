import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../../db/database';
import { useNow } from '../../hooks/useNow';
import { useSettings } from '../../hooks/useSettings';
import * as T from '../../lib/timer';
import { DEFAULT_TIMER, KV, saveTimer } from '../../services/settings';
import { playChime, unlockAudio, vibrate } from '../../services/sound';
import { recordRest } from '../../services/workouts';
import type { RestTimerState } from '../../types/models';

interface TimerApi {
  state: RestTimerState;
  now: number;
  remainingMs: number;
  running: boolean;
  paused: boolean;
  active: boolean;
  finished: boolean;
  start: (sec: number, ctx?: { workoutId?: string | null; setId?: string | null }) => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  adjust: (sec: number) => void;
  /** Detiene el descanso. `log: false` no registra el descanso (p. ej. al finalizar la sesión). */
  stop: (opts?: { log?: boolean }) => void;
  sheetOpen: boolean;
  openSheet: () => void;
  closeSheet: () => void;
}

const Ctx = createContext<TimerApi | null>(null);

export function useRestTimer(): TimerApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('TimerProvider ausente');
  return c;
}

export function TimerProvider({ children }: { children: ReactNode }) {
  const row = useLiveQuery(() => db.kv.get(KV.timer), []);
  const state: RestTimerState = useMemo(() => ({ ...DEFAULT_TIMER, ...((row?.value as Partial<RestTimerState>) ?? {}) }), [row]);
  const settings = useSettings();
  const running = T.isRunning(state);
  const now = useNow(250, running);
  const [sheetOpen, setSheetOpen] = useState(false);
  const openSheet = useCallback(() => setSheetOpen(true), []);
  const closeSheet = useCallback(() => setSheetOpen(false), []);

  // Desbloquea el audio de iOS con el primer gesto.
  useEffect(() => {
    const h = () => unlockAudio();
    window.addEventListener('touchend', h, { once: true });
    window.addEventListener('click', h, { once: true });
    return () => {
      window.removeEventListener('touchend', h);
      window.removeEventListener('click', h);
    };
  }, []);

  const persist = useCallback((next: RestTimerState) => {
    void saveTimer(next);
  }, []);

  const logRest = useCallback((s: RestTimerState, at: number) => {
    if (!s.workoutId || !s.setId || !s.startedAt) return;
    const sec = Math.round(Math.min(at - s.startedAt, s.durationSec * 1000 + 5 * 60_000) / 1000);
    if (sec > 0) void recordRest(s.workoutId, s.setId, sec).catch(() => undefined);
  }, []);

  const finished = T.isFinished(state, now);

  // Al terminar: aviso (una sola vez). Si la app estaba suspendida, avisa al volver.
  useEffect(() => {
    if (!finished || state.notified) return;
    if (document.visibilityState === 'visible') {
      if (settings.timerSound) playChime();
      if (settings.timerVibrate) vibrate();
    }
    logRest(state, state.endsAt ?? now);
    persist({ ...state, notified: true });
  }, [finished, state, settings.timerSound, settings.timerVibrate, persist, logRest, now]);

  const api: TimerApi = {
    state,
    now,
    remainingMs: T.remainingMs(state, now),
    running,
    paused: T.isPaused(state),
    active: T.isActive(state),
    finished,
    start: (sec, ctx) => persist(T.start(sec, Date.now(), ctx)),
    pause: () => persist(T.pause(state, Date.now())),
    resume: () => persist(T.resume(state, Date.now())),
    reset: () => persist(T.reset(state, Date.now())),
    adjust: (sec) => persist(T.adjust(state, sec, Date.now())),
    stop: (opts) => {
      if (!state.notified && opts?.log !== false) logRest(state, Date.now());
      persist(T.stop(state));
    },
    sheetOpen,
    openSheet,
    closeSheet,
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
