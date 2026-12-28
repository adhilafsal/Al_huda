import { BookOpen, Bookmark, LayoutGrid, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Card,
  EmptyState,
  Input,
  ProgressBar,
  Select,
  SurahNumberBadge,
  Tabs,
} from '../components/ui';
import { useAppData } from '../context/AppDataContext';
import { SURAHS } from '../data/surahs';

export function SurahsPage() {
  const { surahProgress, bookmarks } = useAppData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const progressMap = useMemo(() => {
    const map = new Map(surahProgress.map((item) => [item.surahNumber, item]));
    return map;
  }, [surahProgress]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SURAHS.filter((surah) => {
      const progress = progressMap.get(surah.number);
      const status = progress?.status ?? 'not_started';
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return (
        surah.name.toLowerCase().includes(q) ||
        surah.englishTranslation.toLowerCase().includes(q) ||
        String(surah.number).includes(q)
      );
    });
  }, [query, statusFilter, progressMap]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="All Surahs"
        subtitle="Browse all 114 surahs and track your completion status"
      />

      <Tabs
        activeId="surahs"
        items={[
          { id: 'overview', label: 'Overview', icon: <LayoutGrid className="w-3.5 h-3.5" />, to: '/student' },
          { id: 'surahs', label: 'All Surahs', icon: <BookOpen className="w-3.5 h-3.5" />, to: '/student/surahs' },
          {
            id: 'bookmarks',
            label: 'Bookmarks',
            icon: <Bookmark className="w-3.5 h-3.5" />,
            badge: bookmarks.length,
            to: '/student/bookmarks',
          },
        ]}
      />

      <Card padding="md">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8">
            <Input
              placeholder="Search by surah name, translation, or number…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leftIcon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="sm:col-span-4">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Statuses (114)' },
                { value: 'completed', label: 'Completed' },
                { value: 'in_progress', label: 'In Progress' },
                { value: 'not_started', label: 'Not Started' },
              ]}
            />
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Search className="w-5 h-5" />}
          title="No matching surahs"
          description="Try clearing your search term or switching the status filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((surah) => {
            const prog = progressMap.get(surah.number) ?? {
              surahNumber: surah.number,
              ayahsRead: 0,
              totalAyahs: surah.ayahCount,
              percentComplete: 0,
              status: 'not_started' as const,
            };

            return (
              <Card
                key={surah.number}
                padding="sm"
                interactive
                onClick={() => navigate(`/student/log?surah=${surah.number}`)}
                className="flex flex-col gap-2.5"
              >
                <div className="flex items-center gap-3">
                  <SurahNumberBadge number={surah.number} status={prog.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink truncate">{surah.name}</span>
                      <span className="font-arabic text-base text-primary shrink-0">
                        {surah.arabicName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-ink-muted">
                      <span className="truncate">{surah.englishTranslation}</span>
                      <span>•</span>
                      <span>Juz {surah.juzStart}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <ProgressBar value={prog.percentComplete} tone="auto" size="xs" />
                  <span className="text-[11px] font-semibold text-ink-secondary tabular-nums whitespace-nowrap">
                    {prog.ayahsRead}/{prog.totalAyahs}
                  </span>
                  {prog.status === 'completed' && <Badge variant="emerald">Done</Badge>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
