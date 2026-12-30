import { ArrowLeft, Check, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import { Button, Card, Input } from '../components/ui';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StudentProfilePage() {
  const { user } = useAuth();
  const { profile, updateDailyGoal } = useAppData();
  const navigate = useNavigate();

  const [dailyGoal, setDailyGoal] = useState(String(profile?.dailyGoalAyahs ?? 120));
  const [saved, setSaved] = useState(false);

  const fullName = user?.fullName ?? profile?.fullName ?? 'Student';
  const username = user?.username ?? profile?.username ?? '—';
  const studentId = user?.studentId ?? profile?.studentId ?? 'N/A';
  const className = user?.groupName || 'Unassigned';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(1, Number(dailyGoal) || 1);
    await updateDailyGoal(numeric);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Profile"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/student')}
          >
            Back
          </Button>
        }
      />

      {/* Identity & Account Details */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-6 py-6 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#141817] text-[#e6c97f] border border-[#c69a3b]/50 flex items-center justify-center text-lg font-bold tracking-tight shrink-0">
            {getInitials(fullName)}
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-[-0.015em] text-ink truncate">
              {fullName}
            </h2>
            <p className="text-sm text-ink-muted truncate mt-0.5">
              @{username} · {className}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 border-t border-border/70">
          {[
            { label: 'Institution', value: 'Darul Hasanath' },
            { label: 'Student ID', value: studentId },
            { label: 'Username', value: `@${username}` },
            { label: 'Class', value: className },
          ].map((item, idx) => (
            <div
              key={item.label}
              className={[
                'px-6 py-4 flex items-center justify-between gap-4 sm:block',
                idx >= 2 ? 'sm:border-t sm:border-border/70' : '',
                idx % 2 === 1 ? 'sm:border-l sm:border-border/70' : '',
              ].join(' ')}
            >
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                {item.label}
              </dt>
              <dd className="text-sm font-semibold text-ink sm:mt-1 tabular-nums">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      {/* Daily Reading Target */}
      <Card padding="lg">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="w-full sm:max-w-[260px]">
            <Input
              label="Daily Goal (Ayahs)"
              type="number"
              min={1}
              max={6236}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
              required
            />
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#186045]">
                <Check className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <Button type="submit" leftIcon={<Save className="w-4 h-4" />}>
              Save
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
