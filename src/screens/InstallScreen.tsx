import { CircleCheck, Share, SquarePlus, ToggleRight, Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, SectionTitle } from '../components/ui/Card';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { isIOS, isIOSSafari, isStandalone } from '../hooks/useStandalone';

const STEPS: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <span className="text-[15px] font-bold">1</span>, title: 'Abre GYMTRACK en Safari', text: 'Usa la dirección de la app en Safari (no en Chrome ni en otra app).' },
  { icon: <Share size={20} />, title: 'Pulsa Compartir', text: 'El icono del cuadrado con una flecha hacia arriba, en la barra inferior (o superior en iPad).' },
  { icon: <SquarePlus size={20} />, title: 'Añadir a pantalla de inicio', text: 'Desplázate por el menú y elige «Añadir a pantalla de inicio».' },
  { icon: <ToggleRight size={20} />, title: 'Abrir como app web', text: 'Si aparece la opción «Abrir como app web», déjala activada.' },
  { icon: <Check size={20} />, title: 'Confirma con «Añadir»', text: 'GYMTRACK aparecerá en tu pantalla de inicio y se abrirá a pantalla completa.' },
];

export function InstallScreen() {
  const standalone = isStandalone();
  const ios = isIOS();
  const safari = isIOSSafari();
  return (
    <Screen>
      <ScreenHeader back="/more" title="Instalar en el iPhone" subtitle="Sin App Store y sin coste" />
      {standalone ? (
        <Card className="flex items-center gap-3 border-accent/30 bg-accent-soft p-4">
          <CircleCheck size={26} className="shrink-0 text-accent-text" aria-hidden />
          <p className="text-[15px]">Ya estás usando GYMTRACK instalada como aplicación. No necesitas hacer nada más.</p>
        </Card>
      ) : (
        <>
          {ios && !safari && (
            <Card className="mb-4 border-warning/30 bg-warning-soft p-4 text-[14px] leading-relaxed">
              Estás en un navegador distinto de Safari. Para instalar GYMTRACK con todas sus funciones, abre esta misma dirección en <strong>Safari</strong>.
            </Card>
          )}
          {!ios && (
            <Card className="mb-4 p-4 text-[14px] leading-relaxed text-ink-2">
              Estás en un dispositivo que no es iPhone. Estas instrucciones son para Safari en iOS; en otros navegadores busca la opción «Instalar aplicación».
            </Card>
          )}
          <ol className="space-y-2.5">
            {STEPS.map((s, i) => (
              <li key={i} className="anim-in flex gap-3.5 rounded-[20px] border border-line bg-surface p-4" style={{ animationDelay: `${i * 60}ms` }}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-ink">{s.icon}</span>
                <span>
                  <span className="block text-[16px] font-semibold">
                    {i + 1}. {s.title}
                  </span>
                  <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
      <SectionTitle>Bueno saber</SectionTitle>
      <Card className="space-y-3 p-4 text-[14px] leading-relaxed text-ink-2">
        <p>• Tras la primera carga completa, GYMTRACK funciona sin conexión.</p>
        <p>• Los datos se guardan solo en este iPhone, dentro de la app instalada. Los datos de Safari y los de la app instalada son independientes.</p>
        <p>• Si borras la app de la pantalla de inicio o los datos de Safari, se borran tus entrenamientos. Haz copias de seguridad con regularidad.</p>
        <p>• iOS no permite garantizar alarmas ni notificaciones con la app cerrada: el temporizador se recalcula al volver a abrirla.</p>
      </Card>
    </Screen>
  );
}
