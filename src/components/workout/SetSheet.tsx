import { ArrowDown, ArrowUp, Copy, Trash } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SET_TYPE_LABEL } from '../../lib/labels';
import { SET_TYPES, type SetType, type WorkoutSet } from '../../types/models';
import { Button } from '../ui/Button';
import { DecimalInput, Label } from '../ui/Field';
import { Segmented } from '../ui/Segmented';
import { Sheet } from '../ui/Sheet';

export function SetSheet({ open, set, index, onClose, onChange, onDuplicate, onDelete, onMove, canUp, canDown }: { open: boolean; set: WorkoutSet | null; index: number; onClose: () => void; onChange: (p: Partial<WorkoutSet>) => void; onDuplicate: () => void; onDelete: () => void; onMove: (d: number) => void; canUp: boolean; canDown: boolean }) {
  const [notes, setNotes] = useState(set?.notes ?? '');
  useEffect(() => setNotes(set?.notes ?? ''), [set?.id, set?.notes]);
  if (!set) return null;
  return (
    <Sheet open={open} onClose={onClose} title={`Serie ${index + 1}`}>
      <div className="space-y-5">
        <div>
          <h3 className="mb-2 px-1 text-[13px] font-medium text-ink-2">Tipo de serie</h3>
          <Segmented<SetType> label="Tipo de serie" value={set.type} onChange={(type) => onChange({ type })} options={SET_TYPES.map((t) => ({ value: t, label: SET_TYPE_LABEL[t] }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="set-rpe" hint="1–10">
              RPE (opcional)
            </Label>
            <DecimalInput id="set-rpe" ariaLabel="RPE" value={set.rpe} min={1} max={10} onCommit={(rpe) => onChange({ rpe })} placeholder="—" className="h-12" />
          </div>
          <div>
            <Label htmlFor="set-rir" hint="0–10">
              RIR (opcional)
            </Label>
            <DecimalInput id="set-rir" ariaLabel="RIR" value={set.rir} allowDecimal={false} min={0} max={10} onCommit={(rir) => onChange({ rir })} placeholder="—" className="h-12" />
          </div>
        </div>
        <div>
          <Label htmlFor="set-notes">Notas (opcional)</Label>
          <input
            id="set-notes"
            value={notes}
            maxLength={200}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => notes !== set.notes && onChange({ notes })}
            placeholder="Técnica, sensaciones…"
            className="h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-ink outline-none placeholder:text-ink-3 focus:border-accent/70"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon={<ArrowUp size={16} />} disabled={!canUp} onClick={() => onMove(-1)}>
            Subir
          </Button>
          <Button variant="secondary" icon={<ArrowDown size={16} />} disabled={!canDown} onClick={() => onMove(1)}>
            Bajar
          </Button>
          <Button
            variant="secondary"
            icon={<Copy size={16} />}
            onClick={() => {
              onDuplicate();
              onClose();
            }}
          >
            Duplicar
          </Button>
          <Button
            variant="danger"
            icon={<Trash size={16} />}
            onClick={() => {
              onDelete();
              onClose();
            }}
          >
            Eliminar
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
