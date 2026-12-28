import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import { Badge, Button, Card, CardDescription, CardHeader, CardTitle } from '../components/ui';

export function AdminSystemPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Configuration"
        subtitle="Restricted to Super Administrators only"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/admin')}
          >
            Back to Dashboard
          </Button>
        }
      />

      <Card variant="tinted" padding="lg">
        <CardHeader className="mb-2">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-full bg-accent-violet-soft text-accent-violet flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle>Super Admin Security Zone</CardTitle>
                <Badge variant="violet">super_admin only</Badge>
              </div>
              <CardDescription className="mt-1">
                Standard Admin and Student roles are automatically blocked from this URL by{' '}
                <code>RequireRole</code> route guards.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card padding="lg">
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />
            <span>Authentication Provider</span>
          </CardTitle>
          <CardDescription className="mt-1.5">
            Current mode: <strong>local mock</strong> (<code>mockAuthService</code>). Swap to
            Supabase Auth via <code>src/services/index.ts</code> during the final integration phase.
          </CardDescription>
        </Card>

        <Card padding="lg">
          <CardTitle>Administrator Management</CardTitle>
          <CardDescription className="mt-1.5">
            Full administrator provisioning, role audits, and system configuration controls will be
            implemented in the dedicated administration phase.
          </CardDescription>
        </Card>
      </div>
    </div>
  );
}
