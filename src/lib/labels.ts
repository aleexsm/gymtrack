import type { Equipment, LoadType, Muscle, RoutineCategory, SetType } from '../types/models';

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazos',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteos',
  calves: 'Gemelos',
  abs: 'Abdominales',
  fullbody: 'Cuerpo completo',
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  machine: 'Máquina',
  dumbbell: 'Mancuernas',
  barbell: 'Barra',
  cable: 'Polea',
  bodyweight: 'Peso corporal',
  band: 'Banda elástica',
  other: 'Otro',
};

export const LOAD_TYPE_LABEL: Record<LoadType, string> = {
  total: 'Peso total',
  per_implement: 'Por mancuerna / implemento',
  added: 'Peso corporal + lastre',
  assisted: 'Peso asistido',
  bodyweight: 'Solo peso corporal',
  none: 'Sin carga registrada',
};

export const LOAD_TYPE_HELP: Record<LoadType, string> = {
  total: 'Anota el peso total movido (barra con discos o placa de la máquina). Cuenta para el volumen.',
  per_implement: 'Anota el peso de cada mancuerna. El volumen se multiplica por el número de implementos.',
  added: 'Anota solo el lastre añadido a tu peso corporal. El volumen usa solo el lastre.',
  assisted: 'Anota el contrapeso de asistencia: menos peso significa más dificultad. No suma volumen.',
  bodyweight: 'Solo repeticiones. No se anota carga ni suma volumen.',
  none: 'Sin carga. Solo repeticiones o tiempo.',
};

export const SET_TYPE_LABEL: Record<SetType, string> = {
  warmup: 'Calentamiento',
  normal: 'Trabajo',
  drop: 'Descarga',
};

export const SET_TYPE_SHORT: Record<SetType, string> = {
  warmup: 'C',
  normal: '',
  drop: 'D',
};

export const ROUTINE_CATEGORY_LABEL: Record<RoutineCategory, string> = {
  upper: 'Torso',
  legs: 'Pierna',
  push: 'Empuje',
  pull: 'Tirón',
  fullbody: 'Cuerpo completo',
  custom: 'Personalizada',
};
