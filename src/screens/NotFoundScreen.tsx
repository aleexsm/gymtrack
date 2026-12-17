import { Compass } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Screen, ScreenHeader } from '../components/ui/ScreenHeader';
import { navigate } from '../router';

export function NotFoundScreen({ message = 'Esta página no existe.', back = '/' }: { message?: string; back?: string }) {
  return (
    <Screen>
      <ScreenHeader back={back} title="No encontrado" compact />
      <EmptyState className="mt-8" icon={<Compass size={26} />} title={message} action={<Button variant="primary" onClick={() => navigate(back, { replace: true })}>Volver</Button>} />
    </Screen>
  );
}
