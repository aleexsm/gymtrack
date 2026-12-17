import { CircleCheck, Download, FileBraces, FileSpreadsheet, HardDrive, TriangleExclamationPoint, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { db } from '../db/database';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { useFeedback } from '../components/ui/Feedback';
import { ListGroup, ListRow } from '../components/ui/List';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { Segmented } from '../components/ui/Segmented';
import { Sheet } from '../components/ui/Sheet';
import { useBackupStatus } from '../hooks/useBackupStatus';
import { validateBackup, type BackupFile } from '../lib/backupFormat';
import { exercisesToCsv, workoutsToSessionsCsv, workoutsToSetsCsv } from '../lib/csv';
import { formatDate, formatDateShort, formatRelativeDay, formatTime } from '../lib/format';
import { backupFileName, buildBackup, mergeBackup, previewImport, restoreBackup, type ImportPreview } from '../services/backup';
import { markBackupDone } from '../services/settings';
import { canShareFiles, readFileAsText, saveFile } from '../services/share';

export function BackupScreen() {
  const status = useBackupStatus();
  const { toast, confirm } = useFeedback();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [importState, setImportState] = useState<{ backup: BackupFile | null; preview: ImportPreview | null; errors: string[]; warnings: string[]; fileName: string } | null>(null);
  const [mode, setMode] = useState<'merge' | 'restore'>('merge');
  const shareable = canShareFiles();

  const exportJson = async () => {
    setBusy('json');
    try {
      const backup = await buildBackup();
      const outcome = await saveFile(JSON.stringify(backup, null, 1), backupFileName(), 'application/json');
      if (outcome === 'cancelled') toast('Exportación cancelada: no se ha guardado ninguna copia.', 'info');
      else {
        await markBackupDone();
        toast(outcome === 'shared' ? 'Copia exportada' : 'Copia descargada. Revisa la carpeta Descargas en Archivos.');
      }
    } catch (err) {
      toast(`No se pudo crear la copia: ${err instanceof Error ? err.message : 'error desconocido'}`, 'error');
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = async (kind: 'sets' | 'sessions' | 'exercises') => {
    setBusy(kind);
    try {
      const [workouts, exercises] = await Promise.all([db.workouts.toArray(), db.exercises.toArray()]);
      const exMap = new Map(exercises.map((e) => [e.id, e]));
      const content = kind === 'sets' ? workoutsToSetsCsv(workouts, exMap) : kind === 'sessions' ? workoutsToSessionsCsv(workouts) : exercisesToCsv(exercises.filter((e) => !e.archived));
      const name = backupFileName(Date.now(), 'csv', kind === 'sets' ? 'series' : kind === 'sessions' ? 'sesiones' : 'ejercicios');
      const outcome = await saveFile(content, name, 'text/csv');
      if (outcome !== 'cancelled') toast('CSV exportado');
    } catch (err) {
      toast(`No se pudo exportar: ${err instanceof Error ? err.message : 'error'}`, 'error');
    } finally {
      setBusy(null);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy('import');
    try {
      if (file.size > 50 * 1024 * 1024) throw new Error('El archivo es demasiado grande (máx. 50 MB).');
      const text = await readFileAsText(file);
      const v = validateBackup(text);
      const preview = v.backup ? await previewImport(v.backup) : null;
      setImportState({ backup: v.backup, preview, errors: v.errors, warnings: v.warnings, fileName: file.name });
      setMode('merge');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo leer el archivo.', 'error');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const runImport = async () => {
    if (!importState?.backup) return;
    if (mode === 'restore') {
      const ok = await confirm({
        title: '¿Restaurar y reemplazar todo?',
        message: 'Se borrarán TODOS los datos actuales de este dispositivo (entrenamientos, rutinas, ejercicios propios y ajustes) y se sustituirán por los de la copia. Te recomendamos exportar una copia antes.',
        confirmLabel: 'Restaurar copia',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy('apply');
    try {
      const r = mode === 'restore' ? await restoreBackup(importState.backup) : await mergeBackup(importState.backup);
      setImportState(null);
      if (mode === 'restore') toast(`Copia restaurada: ${r.added.workouts} entrenamientos, ${r.added.routines} rutinas.`);
      else toast(`Combinado: ${r.added.workouts} entrenamientos y ${r.added.routines} rutinas nuevos${r.updated.workouts + r.updated.routines ? `, ${r.updated.workouts + r.updated.routines} actualizados` : ''}${r.skipped ? `, ${r.skipped} omitido(s)` : ''}.`);
    } catch (err) {
      toast(`La importación falló y no se ha modificado nada: ${err instanceof Error ? err.message : 'error'}`, 'error');
    } finally {
      setBusy(null);
    }
  };

  const p = importState?.preview;

  return (
    <Screen>
      <ScreenHeader back="/more" title="Copias de seguridad" subtitle="Tus datos solo están en este dispositivo" />

      <Card className={status.due || !status.lastBackupAt ? 'border-warning/30 bg-warning-soft p-4' : 'p-4'}>
        <div className="flex items-start gap-3">
          {status.lastBackupAt && !status.due ? <CircleCheck size={24} className="mt-0.5 shrink-0 text-success" aria-hidden /> : <TriangleExclamationPoint size={24} className="mt-0.5 shrink-0 text-warning" aria-hidden />}
          <div>
            <p className="text-[16px] font-semibold">{status.lastBackupAt ? `Última copia: ${formatRelativeDay(status.lastBackupAt).toLowerCase()}` : 'Todavía no existe ninguna copia'}</p>
            <p className="mt-0.5 text-[14px] leading-snug text-ink-2">
              {status.lastBackupAt ? `${formatDate(status.lastBackupAt, 'short')} a las ${formatTime(status.lastBackupAt)} · ` : ''}
              {status.sinceCount === 0 ? 'No hay entrenamientos nuevos desde entonces.' : `${status.sinceCount} entrenamiento${status.sinceCount === 1 ? '' : 's'} sin copia.`}
            </p>
          </div>
        </div>
      </Card>

      <Button variant="primary" size="xl" block className="mt-4" icon={<Download size={20} />} onClick={() => void exportJson()} disabled={!!busy}>
        {busy === 'json' ? 'Preparando…' : 'Exportar copia completa (JSON)'}
      </Button>
      <Button variant="secondary" size="lg" block className="mt-2.5" icon={<Upload size={18} />} onClick={() => fileRef.current?.click()} disabled={!!busy}>
        {busy === 'import' ? 'Leyendo…' : 'Importar una copia'}
      </Button>
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} aria-hidden tabIndex={-1} />

      <SectionTitle>Cómo guardar la copia en el iPhone</SectionTitle>
      <Card className="space-y-2 p-4 text-[14px] leading-relaxed text-ink-2">
        {shareable ? (
          <>
            <p>1. Pulsa «Exportar copia completa». Se abrirá el menú Compartir de iOS.</p>
            <p>2. Elige «Guardar en Archivos» y selecciona una carpeta (por ejemplo, iCloud Drive o En mi iPhone).</p>
            <p>3. Para recuperarla, pulsa «Importar una copia» y elige el archivo desde Archivos.</p>
          </>
        ) : (
          <>
            <p>Tu navegador no permite compartir archivos, así que la copia se descargará.</p>
            <p>En iPhone: se guarda en Archivos → Descargas. Puedes moverla a iCloud Drive para mayor seguridad.</p>
          </>
        )}
        <p className="text-[12px] text-ink-3">La copia incluye entrenamientos, rutinas, ejercicios (con favoritos y notas) y ajustes. Guárdala fuera del iPhone si quieres protegerte ante pérdida del dispositivo.</p>
      </Card>

      <SectionTitle>Exportar a hoja de cálculo (CSV)</SectionTitle>
      <ListGroup>
        <ListRow icon={<FileSpreadsheet size={19} />} label="Series" detail="Una fila por serie: fecha, ejercicio, peso, reps…" onClick={() => void exportCsv('sets')} />
        <ListRow icon={<FileSpreadsheet size={19} />} label="Sesiones" detail="Una fila por entrenamiento" onClick={() => void exportCsv('sessions')} />
        <ListRow icon={<FileSpreadsheet size={19} />} label="Ejercicios" detail="Tu biblioteca de ejercicios" onClick={() => void exportCsv('exercises')} />
      </ListGroup>
      <p className="mt-2 px-1 text-[12px] text-ink-3">Separador «;» y coma decimal, compatibles con Excel y Numbers en español. Los pesos del CSV están en kg.</p>

      <Sheet
        open={!!importState}
        onClose={() => !busy && setImportState(null)}
        title="Importar copia"
        footer={
          importState?.backup ? (
            <div className="flex flex-col gap-2">
              <Button variant={mode === 'restore' ? 'danger' : 'primary'} size="lg" block onClick={() => void runImport()} disabled={!!busy}>
                {busy === 'apply' ? 'Importando…' : mode === 'restore' ? 'Restaurar copia' : 'Combinar con mis datos'}
              </Button>
              <Button variant="ghost" size="lg" block onClick={() => setImportState(null)} disabled={!!busy}>
                Cancelar
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="lg" block onClick={() => setImportState(null)}>
              Cerrar
            </Button>
          )
        }
      >
        <p className="flex items-center gap-2 text-[14px] text-ink-3">
          <FileBraces size={16} aria-hidden /> {importState?.fileName}
        </p>
        {importState && importState.errors.length > 0 && (
          <div role="alert" className="mt-3 rounded-2xl bg-danger-soft p-4 text-[14px] text-danger">
            <p className="font-semibold">No se puede importar este archivo</p>
            <ul className="mt-1 list-disc pl-5">
              {importState.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        {p && (
          <>
            <div className="mt-3 rounded-2xl bg-surface-2 p-4 text-[14px]">
              <p className="font-semibold text-ink">Resumen de la copia</p>
              <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1 text-ink-2">
                <dt>Creada</dt>
                <dd className="text-right text-ink">{p.exportedAt ? `${formatDateShort(p.exportedAt)} ${formatTime(p.exportedAt)}` : 'Desconocida'}</dd>
                <dt>Versión de GYMTRACK</dt>
                <dd className="text-right text-ink">{p.appVersion}</dd>
                <dt>Entrenamientos</dt>
                <dd className="text-right text-ink">{p.counts.workouts}</dd>
                <dt>Rutinas</dt>
                <dd className="text-right text-ink">{p.counts.routines}</dd>
                <dt>Ejercicios propios</dt>
                <dd className="text-right text-ink">{p.counts.customExercises}</dd>
                {p.firstWorkoutAt && (
                  <>
                    <dt>Periodo</dt>
                    <dd className="text-right text-ink">
                      {formatDateShort(p.firstWorkoutAt, 'short')} – {formatDateShort(p.lastWorkoutAt!, 'short')}
                    </dd>
                  </>
                )}
              </dl>
            </div>
            {importState?.warnings.map((w) => (
              <p key={w} className="mt-2 text-[13px] text-warning">
                {w}
              </p>
            ))}
            <div className="mt-4">
              <Segmented label="Modo de importación" value={mode} onChange={setMode} options={[{ value: 'merge', label: 'Combinar' }, { value: 'restore', label: 'Restaurar' }]} />
              <p className="mt-2 px-1 text-[13px] leading-relaxed text-ink-2">
                {mode === 'merge'
                  ? `Añade lo que no tienes sin duplicar (${p.newRecords.workouts} entrenamientos y ${p.newRecords.routines} rutinas nuevos). Si un registro existe en ambos, se conserva el más reciente. Tus ajustes no cambian.`
                  : 'Reemplaza todos los datos de este dispositivo por los de la copia.'}
              </p>
              {mode === 'merge' && p.localActive && p.backupHasActive && <p className="mt-2 px-1 text-[13px] text-warning">La copia contiene un entrenamiento en curso y ya tienes uno activo: se omitirá el de la copia.</p>}
              {mode === 'restore' && p.localActive && <p className="mt-2 px-1 text-[13px] text-warning">Tu entrenamiento en curso se perderá al restaurar.</p>}
            </div>
            <p className="mt-4 flex items-start gap-2 px-1 text-[12px] text-ink-3">
              <HardDrive size={14} className="mt-0.5 shrink-0" aria-hidden /> La importación se hace en una única transacción: si algo falla, tus datos actuales no se modifican.
            </p>
          </>
        )}
      </Sheet>
    </Screen>
  );
}
