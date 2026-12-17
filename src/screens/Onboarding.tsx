import { useState } from 'react';
import { ArrowRight, ChartLine, Dumbbell, ShieldCheck, Timer, WifiOff } from 'lucide-react';
import { LogoMark } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { Segmented } from '../components/ui/Segmented';
import { Toggle } from '../components/ui/Toggle';
import { formatRest } from '../lib/format';
import { navigate } from '../router';
import { updateSettings } from '../services/settings';
import type { Theme, WeightUnit } from '../types/models';
import { useSafeAction } from '../components/ui/Feedback';

const FEATURES = [
  { icon: <Dumbbell size={20} />, title: 'Registra cada serie', text: 'Peso, repeticiones y descansos con muy pocos toques.' },
  { icon: <ChartLine size={20} />, title: 'Mide tu evolución', text: 'Historial, calendario y estadísticas reales de tus datos.' },
  { icon: <WifiOff size={20} />, title: 'Funciona sin conexión', text: 'Pensada para el gimnasio, incluso sin cobertura.' },
  { icon: <ShieldCheck size={20} />, title: 'Privada de verdad', text: 'Sin cuentas ni servidores: tus datos se quedan en tu iPhone.' },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<0 | 1>(0);
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [theme, setTheme] = useState<Theme>('dark');
  const [rest, setRest] = useState(90);
  const [autoRest, setAutoRest] = useState(true);
  const [prefill, setPrefill] = useState(true);
  const [name, setName] = useState('');
  const safe = useSafeAction();

  const finish = async () => {
    const ok = await safe(() => updateSettings({ unit, theme, defaultRestSec: rest, autoStartRest: autoRest, prefillFromLast: prefill, userName: name.trim().slice(0, 40), onboarded: true }));
    if (ok) {
      navigate('/', { replace: true });
      onDone();
    }
  };

  if (step === 0) {
    return (
      <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-[520px] flex-col px-6">
        <div className="anim-in flex flex-1 flex-col justify-center pt-10">
          <LogoMark size={72} className="shadow-[0_16px_48px_rgba(198,255,61,0.18)]" />
          <h1 className="mt-8 text-[15px] font-extrabold tracking-[0.28em] text-ink-2">GYMTRACK</h1>
          <p className="mt-3 font-display text-[38px] leading-[1.05] font-bold tracking-tight">
            Tu entrenamiento.
            <br />
            Tu evolución.
            <br />
            <span className="text-accent-text">Tus datos.</span>
          </p>
          <ul className="mt-9 space-y-4">
            {FEATURES.map((f, i) => (
              <li key={f.title} className="anim-in flex gap-3.5" style={{ animationDelay: `${120 + i * 70}ms` }}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent-text">{f.icon}</span>
                <span>
                  <span className="block text-[16px] font-semibold">{f.title}</span>
                  <span className="block text-[14px] leading-snug text-ink-2">{f.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="py-6">
          <Button variant="primary" size="xl" block onClick={() => setStep(1)}>
            Empezar <ArrowRight size={20} />
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="pt-safe pb-safe mx-auto flex min-h-dvh max-w-[520px] flex-col px-5">
      <div className="anim-in flex-1 pt-8">
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent-text">Configuración inicial</p>
        <h1 className="mt-2 font-display text-[30px] leading-tight font-bold tracking-tight">Ajusta GYMTRACK a tu manera</h1>
        <p className="mt-2 text-[15px] text-ink-2">Podrás cambiarlo cuando quieras en Ajustes.</p>

        <div className="mt-7 space-y-6">
          <TextField label="¿Cómo quieres que te saludemos?" hint="Opcional" placeholder="Tu nombre o apodo" value={name} maxLength={40} autoComplete="off" onChange={(e) => setName(e.target.value)} />
          <section>
            <h2 className="mb-2 px-1 text-[13px] font-medium text-ink-2">Unidades de peso</h2>
            <Segmented label="Unidades de peso" value={unit} onChange={setUnit} options={[{ value: 'kg', label: 'Kilogramos (kg)' }, { value: 'lb', label: 'Libras (lb)' }]} />
          </section>
          <section>
            <h2 className="mb-2 px-1 text-[13px] font-medium text-ink-2">Tema visual</h2>
            <Segmented label="Tema" value={theme} onChange={setTheme} options={[{ value: 'dark', label: 'Oscuro' }, { value: 'light', label: 'Claro' }, { value: 'system', label: 'Sistema' }]} />
          </section>
          <section>
            <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[13px] font-medium text-ink-2">
              <Timer size={14} /> Descanso predeterminado
            </h2>
            <div className="grid grid-cols-4 gap-2">
              {[60, 90, 120, 180].map((s) => (
                <button key={s} type="button" aria-pressed={rest === s} onClick={() => setRest(s)} className={`press h-12 rounded-2xl border text-[15px] font-semibold ${rest === s ? 'border-accent bg-accent-soft text-accent-text' : 'border-line bg-surface-2 text-ink'}`}>
                  {formatRest(s)}
                </button>
              ))}
            </div>
          </section>
          <section>
            <h2 className="mb-2 px-1 text-[13px] font-medium text-ink-2">Preferencias de registro</h2>
            <div className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
              <Toggle label="Iniciar descanso al completar serie" description="Arranca el temporizador automáticamente." checked={autoRest} onChange={setAutoRest} />
              <Toggle label="Rellenar con la última sesión" description="Propone el peso y las repeticiones de la vez anterior." checked={prefill} onChange={setPrefill} />
            </div>
          </section>
        </div>
      </div>
      <div className="flex gap-3 py-6">
        <Button variant="secondary" size="xl" onClick={() => setStep(0)}>
          Atrás
        </Button>
        <Button variant="primary" size="xl" className="flex-1" onClick={() => void finish()}>
          Listo
        </Button>
      </div>
    </main>
  );
}
