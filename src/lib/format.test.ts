import { describe, expect, it } from 'vitest';
import { formatClock, formatDuration, formatNumber, formatWeight, formatWeightValue, kgToUnit, parseDecimal, parseIntSafe, unitToKg } from './format';

describe('parseDecimal', () => {
  it('acepta coma y punto decimal', () => {
    expect(parseDecimal('27,5')).toBe(27.5);
    expect(parseDecimal('27.5')).toBe(27.5);
    expect(parseDecimal(' 100 ')).toBe(100);
    expect(parseDecimal('0,25')).toBe(0.25);
  });
  it('rechaza valores no numéricos', () => {
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('1,2,3')).toBeNull();
    expect(parseDecimal(',')).toBeNull();
  });
});

describe('parseIntSafe', () => {
  it('solo enteros positivos', () => {
    expect(parseIntSafe('12')).toBe(12);
    expect(parseIntSafe('1.5')).toBeNull();
    expect(parseIntSafe('-3')).toBeNull();
  });
});

describe('formato es-ES', () => {
  it('usa coma decimal', () => {
    expect(formatNumber(27.5)).toBe('27,5');
    expect(formatWeight(27.5, 'kg')).toBe('27,5 kg');
    expect(formatWeight(null, 'kg')).toBe('—');
  });
  it('convierte kg ↔ lb sin deriva', () => {
    const kg = unitToKg(45, 'lb');
    expect(kgToUnit(kg, 'lb')).toBeCloseTo(45, 10);
    expect(formatWeightValue(kg, 'lb')).toBe('45');
  });
  it('duraciones y relojes', () => {
    expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
    expect(formatDuration(42 * 60_000)).toBe('42 min');
    expect(formatClock(90_000)).toBe('01:30');
    expect(formatClock(3_725_000)).toBe('1:02:05');
  });
});
