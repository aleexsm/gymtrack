import { BookOpen, CalendarDays, ClockArrowLeft, HardDrive, Settings, Smartphone } from 'lucide-react';
import { Badge } from '../components/ui/Card';
import { ListGroup, ListRow } from '../components/ui/List';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { useBackupStatus } from '../hooks/useBackupStatus';
import { isStandalone } from '../hooks/useStandalone';
import { formatRelativeDay } from '../lib/format';
import { navigate } from '../router';

export function MoreScreen() {
  const backup = useBackupStatus();
  const standalone = isStandalone();
  return (
    <Screen>
      <ScreenHeader title="Más" />
      <ListGroup>
        <ListRow icon={<BookOpen size={19} />} label="Biblioteca de ejercicios" detail="Catálogo, favoritos y ejercicios propios" onClick={() => navigate('/library')} />
        <ListRow icon={<ClockArrowLeft size={19} />} label="Historial" detail="Todas tus sesiones" onClick={() => navigate('/history')} />
        <ListRow icon={<CalendarDays size={19} />} label="Calendario" detail="Actividad por días" onClick={() => navigate('/calendar')} />
      </ListGroup>
      <ListGroup className="mt-5">
        <ListRow
          icon={<HardDrive size={19} />}
          iconTone={backup.due ? 'warning' : 'neutral'}
          label="Copias de seguridad"
          detail={backup.lastBackupAt ? `Última: ${formatRelativeDay(backup.lastBackupAt).toLowerCase()}` : 'Aún no has hecho ninguna copia'}
          trailing={backup.due ? <Badge tone="warning">Recomendada</Badge> : undefined}
          onClick={() => navigate('/backup')}
        />
        <ListRow icon={<Settings size={19} />} label="Ajustes" detail="Unidades, tema, temporizador…" onClick={() => navigate('/settings')} />
        {!standalone && <ListRow icon={<Smartphone size={19} />} iconTone="accent" label="Instalar en el iPhone" detail="Añadir a la pantalla de inicio" onClick={() => navigate('/install')} />}
      </ListGroup>
      <p className="mt-8 text-center text-[12px] leading-relaxed text-ink-3">
        GYMTRACK v{__APP_VERSION__} · Datos guardados solo en este dispositivo
        <br />
        Sin cuentas · Sin anuncios · Sin seguimiento
      </p>
    </Screen>
  );
}
