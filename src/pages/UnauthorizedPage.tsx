import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole, ROLE_LABELS } from '../utils/rbac';

export function UnauthorizedPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const homeRoute = user ? getHomeRouteForRole(user.role) : '/login';

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4 py-12">
      <Card padding="lg" className="max-w-md w-full text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-accent-amber-soft text-accent-amber flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-ink tracking-[-0.02em]">Access Restricted</h1>
          <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
            {user
              ? `Your current role (${ROLE_LABELS[user.role]}) does not have permission to view this page.`
              : 'Please sign in with an authorized account to continue.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Button
            variant="primary"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(homeRoute, { replace: true })}
          >
            Go to My Dashboard
          </Button>
          {user && (
            <Button
              variant="outline"
              onClick={() => {
                void logout().then(() => navigate('/login', { replace: true }));
              }}
            >
              Sign Out
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
