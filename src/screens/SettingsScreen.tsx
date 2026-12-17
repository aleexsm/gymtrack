import { Eye, Gauge, Smartphone, Sun, Timer, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Card, SectionTitle } from '../components/ui/Card';
import { useSafeAction } from '../components/ui/Feedback';
import { TextField } from '../components/ui/Field';
import { ListGroup, ListRow } from '../components/ui/List';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { Toggle } from '../components/ui/Toggle';
import { useSettings } from '../hooks/useSettings';
import { isStandalone } from '../hooks/useStandalone';
import { cn } from '../lib/cn';
import { formatDate, formatRest, parseIntSafe } from '../lib/format';
import { navigate } from '../router';
import { getStorageInfo, formatBytes, requestPersistence, type StorageInfo } from '../services/storage';
import { updateSettings } from '../services/settings';
import type { Settings } from '../types/models';

const ALL_PRESETS = [15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 210, 240, 300];

export function SettingsScreen() {
  const s = useSettings();
  const safe = useSafeAction();
  const set = (p: Partial<Settings>) => void safe(() => updateSettings(p));
  const [name, setName] = useState(s.userName);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [customRest, setCustomRest] = useState('');
  useEffect(() => setName(s.userName), [s.userName]);
  useEffect(() => {
    void getStorageInfo().then(setStorage);
  }, []);

  const togglePreset = (p: number) => {
    const next = s.restPresets.includes(p) ? s.restPresets.filter((x) => x !== p) : [...s.restPresets, p].sort((a, b) => a - b);
    if (next.length >= 1 && next.length <= 12) set({ restPresets: next });
  };

  return (
    <Screen>
      <ScreenHeader back="/more" title="Ajustes" />

      <SectionTitle>General</SectionTitle>
      <Card className="space-y-4 p-4">
        <TextField label="Nombre para el saludo" hint="Opcional" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name !== s.userName && set({ userName: name.trim() })} />
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Unidades de peso</p>
          <Segmented label="Unidades de peso" value={s.unit} onChange={(unit) => set({ unit })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
          <p className="mt-1.5 px-1 text-[12px] text-ink-3">Los pesos se guardan internamente en kg: cambiar la unidad solo cambia cómo se muestran.</p>
        </div>
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Formato de fecha</p>
          <Segmented label="Formato de fecha" value={s.dateFormat} onChange={(dateFormat) => set({ dateFormat })} options={[{ value: 'long', label: formatDate(Date.now(), 'long').split(',')[0] + ', …' }, { value: 'short', label: formatDate(Date.now(), 'short') }]} />
        </div>
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Idioma</p>
          <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[15px]">Español (España)</p>
        </div>
      </Card>

      <SectionTitle>Apariencia</SectionTitle>
      <Card className="p-4">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-medium text-ink-2">
          <Sun size={14} /> Tema
        </p>
        <Segmented label="Tema" value={s.theme} onChange={(theme) => set({ theme })} options={[{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} />
      </Card>

      <SectionTitle>Entrenamiento</SectionTitle>
      <ListGroup>
        <Toggle icon={<Eye size={19} />} label="Modo simplificado" description="Botones más grandes, más contraste y menos información en la sesión." checked={s.simpleMode} onChange={(simpleMode) => set({ simpleMode })} />
        <Toggle icon={<Gauge size={19} />} label="Rellenar con la última sesión" description="Propone pesos y repeticiones de la vez anterior." checked={s.prefillFromLast} onChange={(prefillFromLast) => set({ prefillFromLast })} />
        <Toggle icon={<Smartphone size={19} />} label="Mantener pantalla encendida" description="Durante el entrenamiento, si el dispositivo lo permite (iOS 16.4+ en la app instalada)." checked={s.keepAwake} onChange={(keepAwake) => set({ keepAwake })} />
      </ListGroup>

      <SectionTitle>Temporizador de descanso</SectionTitle>
      <ListGroup>
        <Toggle icon={<Timer size={19} />} label="Iniciar al completar una serie" checked={s.autoStartRest} onChange={(autoStartRest) => set({ autoStartRest })} />
        <Toggle icon={<Volume2 size={19} />} label="Sonido al terminar" description="Solo suena con la app abierta y el iPhone sin modo silencio." checked={s.timerSound} onChange={(timerSound) => set({ timerSound })} />
        <Toggle label="Vibración al terminar" description="Safari en iPhone no permite vibrar desde la web; funciona en otros dispositivos." checked={s.timerVibrate} onChange={(timerVibrate) => set({ timerVibrate })} />
      </ListGroup>
      <Card className="mt-3 p-4">
        <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Descanso predeterminado</p>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {Array.from(new Set([...s.restPresets, s.defaultRestSec])).sort((a, b) => a - b).map((p) => (
            <button key={p} type="button" aria-pressed={s.defaultRestSec === p} onClick={() => set({ defaultRestSec: p })} className={cn('press tabular h-10 shrink-0 rounded-full border px-4 text-[14px] font-semibold', s.defaultRestSec === p ? 'border-accent bg-accent-soft text-accent-text' : 'border-line bg-surface-2')}>
              {formatRest(p)}
            </button>
          ))}
        </div>
        <p className="mt-5 mb-2 px-1 text-[13px] font-medium text-ink-2">Duraciones rápidas del temporizador</p>
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set([...ALL_PRESETS, ...s.restPresets])).sort((a, b) => a - b).map((p) => (
            <button key={p} type="button" aria-pressed={s.restPresets.includes(p)} onClick={() => togglePreset(p)} className={cn('press tabular h-9 rounded-full border px-3 text-[13px] font-medium', s.restPresets.includes(p) ? 'border-transparent bg-ink text-bg' : 'border-line bg-surface-2 text-ink-2')}>
              {formatRest(p)}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            value={customRest}
            onChange={(e) => setCustomRest(e.target.value.replace(/\D/g, ''))}
            placeholder="Descanso personalizado (s)"
            aria-label="Añadir descanso personalizado en segundos"
            className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
          />
          <button
            type="button"
            className="press h-11 rounded-2xl bg-surface-3 px-4 text-[15px] font-medium disabled:opacity-40"
            disabled={!customRest}
            onClick={() => {
              const v = parseIntSafe(customRest);
              if (v && v >= 5 && v <= 1800 && !s.restPresets.includes(v)) set({ restPresets: [...s.restPresets, v].sort((a, b) => a - b).slice(0, 12) });
              setCustomRest('');
            }}
          >
            Añadir
          </button>
        </div>
      </Card>

      <SectionTitle>Recordatorio de copias</SectionTitle>
      <Card className="space-y-4 p-4">
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Avisar tras días sin copia</p>
          <Segmented label="Días" size="sm" value={s.backupReminderDays} onChange={(backupReminderDays) => set({ backupReminderDays })} options={[{ value: 0, label: 'Nunca' }, { value: 7, label: '7' }, { value: 14, label: '14' }, { value: 30, label: '30' }]} />
        </div>
        <div>
          <p className="mb-2 px-1 text-[13px] font-medium text-ink-2">Avisar tras entrenamientos sin copia</p>
          <Segmented label="Entrenamientos" size="sm" value={s.backupReminderWorkouts} onChange={(backupReminderWorkouts) => set({ backupReminderWorkouts })} options={[{ value: 0, label: 'Nunca' }, { value: 4, label: '4' }, { value: 8, label: '8' }, { value: 16, label: '16' }]} />
        </div>
        <p className="px-1 text-[12px] text-ink-3">El aviso aparece dentro de la app (Inicio y Más). No se usan notificaciones push.</p>
      </Card>

      <SectionTitle>Almacenamiento</SectionTitle>
      <ListGroup>
        <ListRow
          label="Almacenamiento persistente"
          detail={storage?.persisted === true ? 'Concedido: el navegador intentará no borrar tus datos' : storage?.persisted === false ? 'No concedido. Haz copias de seguridad con regularidad.' : 'No disponible en este navegador'}
          trailing={
            storage?.persisted === false ? (
              <button
                type="button"
                className="h-9 rounded-xl bg-surface-3 px-3 text-[13px] font-medium"
                onClick={async () => {
                  await requestPersistence();
                  setStorage(await getStorageInfo());
                }}
              >
                Solicitar
              </button>
            ) : (
              <span />
            )
          }
        />
        <ListRow label="Espacio usado" detail={storage?.usage != null ? `${formatBytes(storage.usage)}${storage.quota ? ` de ${formatBytes(storage.quota)} disponibles` : ''}` : 'No disponible'} trailing={<span />} />
      </ListGroup>
      <p className="mt-2 px-1 text-[12px] leading-relaxed text-ink-3">iOS puede borrar datos de webs que no se usan durante semanas. Instalar la app en la pantalla de inicio y hacer copias de seguridad reduce el riesgo, pero no hay garantía absoluta.</p>

      <SectionTitle>Aplicación</SectionTitle>
      <ListGroup>
        {!isStandalone() && <ListRow label="Cómo instalar en el iPhone" onClick={() => navigate('/install')} />}
        <ListRow label="Copias de seguridad y exportación" onClick={() => navigate('/backup')} />
        <ListRow label="Versión" detail={`GYMTRACK ${__APP_VERSION__}`} trailing={<span />} />
      </ListGroup>
    </Screen>
  );
}
