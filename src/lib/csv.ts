import type { Exercise, Workout } from '../types/models';
import { LOAD_TYPE_LABEL, MUSCLE_LABEL, SET_TYPE_LABEL } from './labels';
import { formatDuration } from './format';
import { workoutDurationMs } from './stats';

/** Escapa un campo CSV (separador `;`, habitual en Excel en España). */
export function csvField(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : v;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  // BOM para que Excel/Numbers detecten UTF-8 (tildes y ñ).
  return '﻿' + rows.map((r) => r.map(csvField).join(';')).join('\r\n');
}

const iso = (ts: number) => {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** Una fila por serie: el formato más útil para hojas de cálculo. Pesos en kg. */
export function workoutsToSetsCsv(workouts: Workout[], exMap: Map<string, Exercise>): string {
  const rows: (string | number | null)[][] = [
    ['Fecha', 'Entrenamiento', 'Rutina', 'Ejercicio', 'Grupo muscular', 'Tipo de carga', 'Serie', 'Tipo de serie', 'Peso (kg)', 'Repeticiones', 'Tiempo (s)', 'RPE', 'RIR', 'Completada', 'Notas'],
  ];
  const sorted = workouts.filter((w) => w.status === 'completed').sort((a, b) => a.startedAt - b.startedAt);
  for (const w of sorted) {
    for (const we of w.exercises) {
      const ex = exMap.get(we.exerciseId);
      we.sets.forEach((s, i) => {
        rows.push([
          iso(w.startedAt),
          w.name,
          w.routineName ?? '',
          ex?.name ?? we.name,
          ex ? MUSCLE_LABEL[ex.primaryMuscle] : '',
          ex ? LOAD_TYPE_LABEL[ex.loadType] : '',
          i + 1,
          SET_TYPE_LABEL[s.type],
          s.weight,
          s.reps,
          s.durationSec,
          s.rpe,
          s.rir,
          s.completed ? 'Sí' : 'No',
          s.notes,
        ]);
      });
    }
  }
  return toCsv(rows);
}

/** Una fila por entrenamiento. */
export function workoutsToSessionsCsv(workouts: Workout[]): string {
  const rows: (string | number | null)[][] = [['Fecha inicio', 'Fecha fin', 'Entrenamiento', 'Rutina', 'Duración', 'Duración (min)', 'Ejercicios', 'Series completadas', 'Notas']];
  const sorted = workouts.filter((w) => w.status === 'completed').sort((a, b) => a.startedAt - b.startedAt);
  for (const w of sorted) {
    const ms = workoutDurationMs(w);
    rows.push([
      iso(w.startedAt),
      w.endedAt ? iso(w.endedAt) : '',
      w.name,
      w.routineName ?? '',
      formatDuration(ms),
      Math.round(ms / 60000),
      w.exercises.map((e) => e.name).join(', '),
      w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.completed).length, 0),
      w.notes,
    ]);
  }
  return toCsv(rows);
}

export function exercisesToCsv(exercises: Exercise[]): string {
  const rows: (string | number | null)[][] = [['Nombre', 'Grupo principal', 'Secundarios', 'Equipamiento', 'Tipo de carga', 'Personalizado', 'Favorito', 'Notas']];
  for (const e of [...exercises].sort((a, b) => a.name.localeCompare(b.name, 'es'))) {
    rows.push([e.name, MUSCLE_LABEL[e.primaryMuscle], e.secondaryMuscles.map((m) => MUSCLE_LABEL[m]).join(', '), e.equipment, LOAD_TYPE_LABEL[e.loadType], e.isCustom ? 'Sí' : 'No', e.favorite ? 'Sí' : 'No', e.notes]);
  }
  return toCsv(rows);
}
