import { ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '../components/ui';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../utils/rbac';

export function StudentProfilePage() {
  const { user } = useAuth();
  const { profile, updateDailyGoal } = useAppData();
  const navigate = useNavigate();

  const [dailyGoal, setDailyGoal] = useState(String(profile?.dailyGoalAyahs ?? 120));
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(1, Number(dailyGoal) || 1);
    await updateDailyGoal(numeric);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile Settings"
        subtitle="View your account details and adjust your personal daily recitation target"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/student')}
          >
            Back to Journey
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card padding="lg" className="lg:col-span-6 space-y-4">
          <CardHeader className="mb-1">
            <div>
              <CardTitle>Account Information</CardTitle>
              <CardDescription>Managed by your Darul Hasanath administrator</CardDescription>
            </div>
          </CardHeader>

          <div className="space-y-3 text-sm">
            {[
              { label: 'Institution', value: 'Darul Hasanath' },
              { label: 'Full Name', value: user?.fullName ?? profile?.fullName ?? '—' },
              { label: 'Username', value: `@${user?.username ?? profile?.username ?? '—'}` },
              { label: 'Student ID', value: user?.studentId ?? profile?.studentId ?? 'N/A' },
              { label: 'Group', value: user?.groupName || 'Unassigned' },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-4 rounded-[12px] bg-surface-inset border border-border/60 px-3.5 py-2.5"
              >
                <span className="text-xs font-medium text-ink-muted">{row.label}</span>
                <span className="text-xs font-semibold text-ink">{row.value}</span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 rounded-[12px] bg-surface-inset border border-border/60 px-3.5 py-2.5">
              <span className="text-xs font-medium text-ink-muted">Role & Status</span>
              <div className="flex items-center gap-1.5">
                {user && <Badge variant="emerald">{ROLE_LABELS[user.role]}</Badge>}
                <Badge variant="sage">{user?.status ?? 'active'}</Badge>
              </div>
            </div>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-6">
          <CardHeader>
            <div>
              <CardTitle>Personal Reading Target</CardTitle>
              <CardDescription>Permitted self-service preference</CardDescription>
            </div>
          </CardHeader>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <Input
              label="Daily Goal (Ayahs per day)"
              type="number"
              min={1}
              max={6236}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
              hint="Used to visualize your benchmark on the Recitation Analytics chart."
              required
            />

            {saved && (
              <div className="flex items-center gap-2 rounded-[10px] bg-primary-soft border border-[#c6ded3] px-3 py-2 text-xs font-medium text-primary">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Daily reading goal updated.</span>
              </div>
            )}

            <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
              Save Preferences
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
