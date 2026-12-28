import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Mail,
  Search,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  ProgressBar,
  ProgressRing,
  Select,
  StatCard,
  SurahNumberBadge,
  Tabs,
} from '../components/ui';

const colorSwatches = [
  { name: 'Canvas Ivory', token: '--color-canvas', hex: '#F3F5F0' },
  { name: 'Surface White', token: '--color-surface', hex: '#FFFFFF', bordered: true },
  { name: 'Surface Tinted', token: '--color-surface-tinted', hex: '#EAF1EC' },
  { name: 'Surface Inset', token: '--color-surface-inset', hex: '#F4F6F3' },
  { name: 'Primary Emerald', token: '--color-primary', hex: '#3E8A63', lightText: true },
  { name: 'Secondary Sage', token: '--color-secondary', hex: '#68A080', lightText: true },
  { name: 'Accent Blue', token: '--color-accent-blue', hex: '#527E9D', lightText: true },
  { name: 'Accent Amber', token: '--color-accent-amber', hex: '#C9854C', lightText: true },
  { name: 'Accent Violet', token: '--color-accent-violet', hex: '#7B6EA6', lightText: true },
  { name: 'Text Charcoal', token: '--color-text', hex: '#1C2620', lightText: true },
  { name: 'Text Secondary', token: '--color-text-secondary', hex: '#5D6A62', lightText: true },
  { name: 'Text Muted', token: '--color-text-muted', hex: '#839087', lightText: true },
];

export function DesignSystemPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedJuz, setSelectedJuz] = useState('1');

  return (
    <div className="space-y-8">
      <PageHeader
        title="Design System"
        subtitle="Master visual tokens and reusable UI primitives inspired by the QuranZen reference"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/')}
          >
            Back to Journey
          </Button>
        }
      />

      {/* 1. Color Palette */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">Color Palette & CSS Tokens</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {colorSwatches.map((swatch) => (
            <div
              key={swatch.token}
              className="rounded-[14px] bg-surface border border-border overflow-hidden card-shadow"
            >
              <div
                className={`h-16 px-3 py-2 flex items-end ${swatch.bordered ? 'border-b border-border' : ''}`}
                style={{ backgroundColor: swatch.hex }}
              >
                <span
                  className={`text-[11px] font-semibold font-mono ${
                    swatch.lightText ? 'text-white/95' : 'text-ink/80'
                  }`}
                >
                  {swatch.hex}
                </span>
              </div>
              <div className="px-3 py-2.5">
                <div className="text-xs font-semibold text-ink">{swatch.name}</div>
                <code className="text-[10px] text-ink-muted">{swatch.token}</code>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Typography */}
      <Card padding="lg">
        <CardHeader>
          <div>
            <CardTitle>Typography</CardTitle>
            <CardDescription>Plus Jakarta Sans for serene UI clarity + Amiri for Arabic Surah titles</CardDescription>
          </div>
        </CardHeader>
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border/70">
            <span className="text-[28px] font-bold tracking-[-0.025em] text-ink">Your Journey</span>
            <span className="text-xs font-mono text-ink-muted">Heading / 28px Bold</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border/70">
            <span className="text-[19px] font-bold tracking-[-0.02em] text-ink">Your Progress</span>
            <span className="text-xs font-mono text-ink-muted">Section / 19px Bold</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-border/70">
            <span className="text-sm text-ink-secondary">
              Track your daily Quran recitation and join your circle for Ramadan.
            </span>
            <span className="text-xs font-mono text-ink-muted">Body / 14px Regular</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-arabic text-2xl text-primary">
              بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
            </span>
            <span className="text-xs font-mono text-ink-muted">Arabic / Amiri</span>
          </div>
        </div>
      </Card>

      {/* 3. Buttons */}
      <Card padding="lg">
        <CardHeader>
          <div>
            <CardTitle>Buttons</CardTitle>
            <CardDescription>Primary emerald, secondary sage, outline neutral, ghost, danger, and sizes</CardDescription>
          </div>
        </CardHeader>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Button variant="primary" leftIcon={<Share2 className="w-4 h-4" />}>
            Primary
          </Button>
          <Button variant="secondary" leftIcon={<Sparkles className="w-4 h-4" />}>
            Secondary
          </Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" isLoading>
            Saving
          </Button>
          <Button variant="outline" disabled>
            Disabled
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-border/70">
          <Button size="sm">Small Button</Button>
          <Button size="md">Medium Button</Button>
          <Button size="lg">Large Button</Button>
        </div>
      </Card>

      {/* 4. Inputs & Select Menus */}
      <Card padding="lg">
        <CardHeader>
          <div>
            <CardTitle>Inputs & Select Menus</CardTitle>
            <CardDescription>Accessible controls with labels, hints, icons, and validation states</CardDescription>
          </div>
        </CardHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Search Surahs"
            placeholder="Type name or number..."
            leftIcon={<Search className="w-4 h-4" />}
          />
          <Input
            label="Student Email"
            placeholder="student@alhuda.edu"
            leftIcon={<Mail className="w-4 h-4" />}
            hint="Used later for Supabase authentication."
          />
          <Select
            label="Select Juz"
            value={selectedJuz}
            onChange={(e) => setSelectedJuz(e.target.value)}
            options={Array.from({ length: 30 }, (_, i) => ({
              value: String(i + 1),
              label: `Juz ${i + 1}`,
            }))}
            hint={`Currently selected: Juz ${selectedJuz}`}
          />
          <Input
            label="Ayah Number (Error example)"
            defaultValue="999"
            error="Surah Al-Faatiha only has 7 ayahs."
          />
        </div>
      </Card>

      {/* 5. Statistics Cards */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">Statistics Cards</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          <StatCard
            featured
            label="Complete"
            value="6%"
            tone="sage"
            progress={6}
            icon={<Clock className="w-4.5 h-4.5" />}
            className="col-span-2 sm:col-span-1"
          />
          <StatCard label="Ayahs Read" value="343" tone="emerald" icon={<CheckCircle2 className="w-4.5 h-4.5" />} />
          <StatCard label="Surahs Done" value="3" tone="blue" icon={<BookOpen className="w-4.5 h-4.5" />} />
          <StatCard label="Bookmarks" value="2" tone="amber" icon={<Bookmark className="w-4.5 h-4.5" />} />
          <StatCard label="In Progress" value="9" tone="violet" icon={<Zap className="w-4.5 h-4.5" />} />
        </div>
      </section>

      {/* 6. Progress Indicators & Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card padding="lg" className="lg:col-span-5 flex flex-col items-center justify-center">
          <CardTitle className="self-start mb-4">Progress Ring</CardTitle>
          <ProgressRing value={42} size={172} strokeWidth={11} label="Ramadan Goal" />
        </Card>

        <Card padding="lg" className="lg:col-span-7 space-y-5">
          <div>
            <CardTitle>Linear Progress Bars</CardTitle>
            <CardDescription>Auto-tinted by completion or explicitly styled</CardDescription>
          </div>
          <div className="space-y-3.5">
            <ProgressBar label="Al-Baqara (Completed)" value={100} tone="emerald" showLabel />
            <ProgressBar label="Al-A'laa (In Progress)" value={53} tone="auto" showLabel />
            <ProgressBar label="Taa-Haa (Early Stage)" value={18} tone="auto" showLabel />
            <ProgressBar label="Weekly Circle Target" value={74} tone="blue" showLabel />
          </div>

          <div className="pt-4 border-t border-border/70">
            <CardTitle className="mb-3">Badges & Surah Index Pills</CardTitle>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge variant="emerald">Completed</Badge>
              <Badge variant="sage">On Track</Badge>
              <Badge variant="blue">Medinan</Badge>
              <Badge variant="amber">Needs Review</Badge>
              <Badge variant="violet">In Progress</Badge>
              <Badge variant="neutral">Not Started</Badge>
            </div>
            <div className="flex items-center gap-2.5">
              <SurahNumberBadge number={1} status="completed" />
              <SurahNumberBadge number={87} status="in_progress" />
              <SurahNumberBadge number={114} status="not_started" />
            </div>
          </div>
        </Card>
      </div>

      {/* 7. Tabs & Cards */}
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">Pill Tabs & Surface Cards</h2>
        <Tabs
          activeId={activeTab}
          onChange={setActiveTab}
          items={[
            { id: 'overview', label: 'Overview', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
            { id: 'surahs', label: 'All Surahs', icon: <BookOpen className="w-3.5 h-3.5" /> },
            { id: 'bookmarks', label: 'Bookmarks', icon: <Bookmark className="w-3.5 h-3.5" />, badge: 2 },
            { id: 'competition', label: 'Competition', icon: <Trophy className="w-3.5 h-3.5" /> },
          ]}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card variant="default">
            <CardTitle>Default Card</CardTitle>
            <CardDescription>Pure white card with subtle soft shadow and hairline border.</CardDescription>
          </Card>
          <Card variant="tinted">
            <CardTitle>Tinted Sage Card</CardTitle>
            <CardDescription>Used for highlighted progress summaries and gentle callouts.</CardDescription>
          </Card>
          <Card variant="inset">
            <CardTitle>Inset Surface</CardTitle>
            <CardDescription>Used for nested list rows like Recent Progress surah entries.</CardDescription>
          </Card>
        </div>

        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No recitation entries yet"
          description="Record your first Ramadan reading session to begin filling your progress ring and streak."
          action={<Button size="sm">Log First Session</Button>}
        />
      </div>
    </div>
  );
}
