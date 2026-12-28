import { BookOpen, Bookmark, ExternalLink, LayoutGrid, Plus, Trash2 } from 'lucide-react';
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
  EmptyState,
  Input,
  Select,
  Tabs,
} from '../components/ui';
import { useAppData } from '../context/AppDataContext';
import { SURAHS, getSurahByNumber } from '../data/surahs';

export function BookmarksPage() {
  const { bookmarks, addBookmark, removeBookmark } = useAppData();
  const navigate = useNavigate();
  const [surahNumber, setSurahNumber] = useState(2);
  const [ayahNumber, setAyahNumber] = useState('255');
  const [label, setLabel] = useState('');
  const [note, setNote] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    await addBookmark({
      surahNumber,
      ayahNumber: Math.max(1, Number(ayahNumber) || 1),
      label,
      note,
    });
    setLabel('');
    setNote('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bookmarks"
        subtitle="Keep meaningful ayahs and dua reminders close at hand"
      />

      <Tabs
        activeId="bookmarks"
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card padding="lg" className="lg:col-span-5">
          <CardHeader>
            <div>
              <CardTitle>Save Bookmark</CardTitle>
              <CardDescription>Mark an ayah for reflection or review</CardDescription>
            </div>
          </CardHeader>
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <Select
              label="Surah"
              value={surahNumber}
              onChange={(e) => setSurahNumber(Number(e.target.value))}
              options={SURAHS.map((s) => ({
                value: s.number,
                label: `${s.number}. ${s.name}`,
              }))}
            />
            <Input
              label="Ayah Number"
              type="number"
              min={1}
              value={ayahNumber}
              onChange={(e) => setAyahNumber(e.target.value)}
              required
            />
            <Input
              label="Label"
              placeholder="e.g., Ayat al-Kursi"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
            />
            <Input
              label="Note (optional)"
              placeholder="Why this ayah inspires you..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" fullWidth leftIcon={<Plus className="w-4 h-4" />}>
              Add Bookmark
            </Button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-3">
          {bookmarks.length === 0 ? (
            <EmptyState
              icon={<Bookmark className="w-5 h-5" />}
              title="No bookmarks saved"
              description="Use the form on the left to save favorite ayahs for your Ramadan reflection."
            />
          ) : (
            bookmarks.map((bm) => {
              const surah = getSurahByNumber(bm.surahNumber);
              return (
                <Card key={bm.id} padding="md" className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-accent-amber-soft text-accent-amber flex items-center justify-center shrink-0">
                      <Bookmark className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">{bm.label}</h3>
                        <Badge variant="amber">
                          {surah?.name ?? `Surah ${bm.surahNumber}`} · {bm.ayahNumber}
                        </Badge>
                      </div>
                      {bm.note && <p className="text-xs text-ink-muted mt-1">{bm.note}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/student/read-quran?surah=${bm.surahNumber}&ayah=${bm.ayahNumber}`,
                        )
                      }
                      aria-label="Open in Quran Reader"
                      title="Open in Quran Reader"
                      className="p-1.5 rounded-[8px] text-ink-muted hover:text-primary hover:bg-primary-soft transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeBookmark(bm.id)}
                      aria-label="Remove bookmark"
                      className="p-1.5 rounded-[8px] text-ink-muted hover:text-accent-danger hover:bg-accent-danger-soft transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
