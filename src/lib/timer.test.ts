import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMER } from '../services/settings';
import { adjust, isFinished, pause, progress, remainingMs, reset, resume, start, stop } from './timer';

describe('temporizador basado en hora de fin', () => {
  const t0 = 1_000_000;
  it('calcula el restante tras una suspensión de la app', () => {
    const t = start(90, t0);
    // iOS suspende 60 s: no hay ticks, pero el restante es correcto al volver
    expect(remainingMs(t, t0 + 60_000)).toBe(30_000);
    expect(isFinished(t, t0 + 95_000)).toBe(true);
    expect(remainingMs(t, t0 + 95_000)).toBe(0);
  });
  it('pausa y reanuda conservando el restante', () => {
    let t = start(60, t0);
    t = pause(t, t0 + 20_000);
    expect(remainingMs(t, t0 + 999_999)).toBe(40_000);
    t = resume(t, t0 + 100_000);
    expect(remainingMs(t, t0 + 110_000)).toBe(30_000);
  });
  it('suma, resta, reinicia y detiene', () => {
    let t = start(60, t0);
    t = adjust(t, 15, t0);
    expect(remainingMs(t, t0)).toBe(75_000);
    t = adjust(t, -30, t0);
    expect(remainingMs(t, t0)).toBe(45_000);
    t = adjust(t, -100, t0);
    expect(remainingMs(t, t0)).toBe(0);
    t = reset(start(60, t0), t0 + 30_000);
    expect(remainingMs(t, t0 + 30_000)).toBe(60_000);
    expect(progress(t, t0 + 60_000)).toBeCloseTo(0.5);
    t = stop(t);
    expect(remainingMs(t, t0)).toBe(0);
    expect(DEFAULT_TIMER.endsAt).toBeNull();
  });
});
