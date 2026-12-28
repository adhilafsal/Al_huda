import { Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, EmptyState } from '../components/ui';

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="py-12">
      <EmptyState
        icon={<Compass className="w-6 h-6" />}
        title="Page not found"
        description="The page you were looking for doesn't exist yet in Phase 1."
        action={<Button onClick={() => navigate('/')}>Return Home</Button>}
      />
    </div>
  );
}
