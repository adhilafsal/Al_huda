import { ArrowLeft, Flame, Target, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../components/layout';
import { Button, Card, CardDescription, CardHeader, CardTitle, StatCard } from '../components/ui';
import { useAppData } from '../context/AppDataContext';

/**
 * Analytics foundation wired with Recharts using the exact serene emerald palette.
 */
export function AnalyticsPage() {
  const { dailyAnalytics, stats } = useAppData();
  const navigate = useNavigate();

  const totalWeekAyahs = dailyAnalytics.reduce((sum, pt) => sum + pt.ayahs, 0);
  const avgPerDay = Math.round(totalWeekAyahs / Math.max(1, dailyAnalytics.filter((p) => p.ayahs > 0).length));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recitation Analytics"
        subtitle="Gentle insights into your daily consistency and Ramadan pace"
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

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <StatCard
          featured
          label="Daily Average"
          value={`${avgPerDay}`}
          tone="sage"
          progress={Math.min(100, Math.round((avgPerDay / (stats?.dailyGoalAyahs ?? 120)) * 100))}
          icon={<TrendingUp className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Daily Goal"
          value={`${stats?.dailyGoalAyahs ?? 120}`}
          tone="blue"
          subtitle="ayahs / day"
          icon={<Target className="w-4.5 h-4.5" />}
        />
        <StatCard
          label="Current Streak"
          value={`${stats?.streakDays ?? 0} days`}
          tone="amber"
          icon={<Flame className="w-4.5 h-4.5" />}
        />
      </div>

      <Card padding="lg">
        <CardHeader>
          <div>
            <CardTitle>First Week Recitation Pace</CardTitle>
            <CardDescription>Daily ayahs read vs. your target benchmark (dashed line)</CardDescription>
          </div>
        </CardHeader>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={dailyAnalytics} margin={{ top: 12, right: 12, left: -16, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ece0d9" vertical={false} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8b7c75', fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#8b7c75', fontSize: 12 }}
              />
              <Tooltip
                cursor={{ fill: '#fdf5f2' }}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#ece0d9',
                  borderRadius: 12,
                  boxShadow: '0 4px 16px -4px rgba(38,31,28,0.08)',
                  fontSize: 12,
                }}
              />
              <ReferenceLine
                y={stats?.dailyGoalAyahs ?? 120}
                stroke="#e08a65"
                strokeDasharray="4 4"
              />
              <Bar dataKey="ayahs" name="Ayahs Read" fill="#d16337" radius={[8, 8, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
