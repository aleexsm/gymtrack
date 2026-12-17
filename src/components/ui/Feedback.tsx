import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, CircleExclamationPoint, Info } from 'lucide-react';
import { Button } from './Button';
import { Sheet } from './Sheet';

type ToastTone = 'success' | 'error' | 'info';
interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
}

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

interface FeedbackApi {
  toast: (message: string, tone?: ToastTone, action?: Toast['action']) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
}

const Ctx = createContext<FeedbackApi | null>(null);

export function useFeedback(): FeedbackApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('FeedbackProvider ausente');
  return c;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const nextId = useRef(1);

  const toast = useCallback<FeedbackApi['toast']>((message, tone = 'success', action) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-2), { id, message, tone, action }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 5000 : 3000);
  }, []);

  const confirm = useCallback<FeedbackApi['confirm']>((opts) => new Promise<boolean>((resolve) => setConfirmState({ ...opts, resolve })), []);

  const close = (v: boolean) => {
    confirmState?.resolve(v);
    setConfirmState(null);
  };

  const api = useMemo(() => ({ toast, confirm }), [toast, confirm]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <Sheet open={!!confirmState} onClose={() => close(false)} title={confirmState?.title}>
        {confirmState?.message && <div className="text-[15px] leading-relaxed text-ink-2">{confirmState.message}</div>}
        <div className="mt-5 flex flex-col gap-2.5">
          <Button variant={confirmState?.danger ? 'danger' : 'primary'} size="lg" block onClick={() => close(true)}>
            {confirmState?.confirmLabel ?? 'Confirmar'}
          </Button>
          <Button variant="secondary" size="lg" block onClick={() => close(false)}>
            {confirmState?.cancelLabel ?? 'Cancelar'}
          </Button>
        </div>
      </Sheet>
      {createPortal(
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+10px)]">
          {toasts.map((t) => (
            <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} className="anim-in pointer-events-auto flex max-w-[440px] items-center gap-2.5 rounded-2xl border border-line-strong bg-surface-2/95 px-4 py-3 text-[15px] shadow-card backdrop-blur-md">
              {t.tone === 'success' && <Check size={18} className="shrink-0 text-success" aria-hidden />}
              {t.tone === 'error' && <CircleExclamationPoint size={18} className="shrink-0 text-danger" aria-hidden />}
              {t.tone === 'info' && <Info size={18} className="shrink-0 text-info" aria-hidden />}
              <span className="text-ink">{t.message}</span>
              {t.action && (
                <button
                  type="button"
                  className="ml-1 h-8 rounded-lg px-2 text-[14px] font-semibold text-accent-text"
                  onClick={() => {
                    t.action?.onClick();
                    setToasts((x) => x.filter((y) => y.id !== t.id));
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}

/** Ejecuta una operación asíncrona mostrando error si falla (nunca la presenta como guardada si falla). */
export function useSafeAction() {
  const { toast } = useFeedback();
  return useCallback(
    async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
      try {
        const r = await fn();
        if (success) toast(success, 'success');
        return r;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Se produjo un error inesperado.';
        toast(/quota|QuotaExceeded/i.test(msg) ? 'No hay espacio de almacenamiento suficiente. No se ha guardado el cambio.' : msg, 'error');
        return undefined;
      }
    },
    [toast],
  );
}
