import { Award, Calendar, Flame, Trophy, Users } from 'lucide-react';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  ProgressBar,
  StatCard,
} from '../components/ui';
import { useAppData } from '../context/AppDataContext';

export function CompetitionPage() {
  const { competition, leaderboard } = useAppData();

  if (!competition) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completion Competition"
        subtitle="Administrator-managed Ramadan Khatam challenge for your study circle"
      />

      <Card variant="tinted" padding="lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Badge variant="emerald">Active Challenge</Badge>
            <h2 className="text-xl font-bold text-ink tracking-[-0.02em]">{competition.title}</h2>
            <p className="text-sm text-ink-secondary max-w-2xl leading-relaxed">
              {competition.description}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-secondary bg-surface border border-border rounded-[12px] px-3.5 py-2.5 shrink-0">
            <Calendar className="w-4 h-4 text-primary" />
            <span>
              {competition.startDate} → {competition.endDate}
            </span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          label="Participants"
          value={competition.participantCount}
          tone="blue"
          icon={<Users className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Khatam Target"
          value={`${competition.targetKhatams}×`}
          tone="emerald"
          subtitle="Full Quran completion"
          icon={<Trophy className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Your Rank"
          value={`#${leaderboard.find((e) => e.isCurrentUser)?.rank ?? '-'}`}
          tone="amber"
          icon={<Award className="w-4.5 h-4.5" />}
        />
      </div>

      <Card padding="lg">
        <CardHeader>
          <div>
            <CardTitle>Circle Leaderboard</CardTitle>
            <CardDescription>
              Preview standings (mock data — ready for admin-managed Supabase sync)
            </CardDescription>
          </div>
        </CardHeader>

        <div className="space-y-2.5">
          {leaderboard.map((entry) => (
            <div
              key={entry.studentId}
              className={[
                'flex flex-col sm:flex-row sm:items-center gap-3 rounded-[14px] px-4 py-3 border',
                entry.isCurrentUser
                  ? 'bg-primary-soft/65 border-[#c7dfd0]'
                  : 'bg-surface-inset border-border/70',
              ].join(' ')}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  className={[
                    'w-7 h-7 rounded-[8px] text-xs font-bold flex items-center justify-center tabular-nums shrink-0',
                    entry.rank === 1
                      ? 'bg-accent-amber-soft text-[#a66733]'
                      : entry.rank <= 3
                        ? 'bg-primary text-white'
                        : 'bg-canvas-subtle text-ink-secondary',
                  ].join(' ')}
                >
                  {entry.rank}
                </span>

                <span className="w-8 h-8 rounded-full bg-surface border border-border text-[11px] font-bold text-primary flex items-center justify-center shrink-0">
                  {entry.avatarInitials}
                </span>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink truncate">{entry.fullName}</span>
                    {entry.isCurrentUser && <Badge variant="emerald">You</Badge>}
                  </div>
                  <div className="text-[11px] text-ink-muted flex items-center gap-2">
                    <span>{entry.groupName}</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Flame className="w-3 h-3 text-accent-amber" />
                      {entry.streakDays}d streak
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 sm:w-56 shrink-0">
                <ProgressBar value={entry.percentComplete} tone="emerald" size="xs" />
                <div className="text-right tabular-nums shrink-0 w-18">
                  <div className="text-xs font-bold text-ink">{entry.ayahsRead.toLocaleString()}</div>
                  <div className="text-[10px] text-ink-muted">{entry.percentComplete}%</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
