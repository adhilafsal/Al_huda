import { BookOpen, Play } from 'lucide-react';
import { Button, Card } from '../../../components/ui';
import type { LastOpenedPosition, SurahMeta } from '../types';

export interface ContinueReadingProps {
  lastOpened: LastOpenedPosition;
  surah?: SurahMeta;
  onContinue: () => void;
}

/**
 * Displays the student's LAST OPENED reader position.
 * Explicitly labeled so it is never confused with confirmed recitation progress.
 */
export function ContinueReading({ lastOpened, surah, onContinue }: ContinueReadingProps) {
  return (
    <Card variant="tinted" padding="sm" className="sm:px-5 sm:py-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-ink-muted">
              Last opened in reader (navigation only — not confirmed reading)
            </p>
            <p className="text-sm font-semibold text-ink truncate">
              {surah ? `${surah.number}. ${surah.name}` : `Surah ${lastOpened.surahNumber}`}, Ayah{' '}
              {lastOpened.ayahNumber}{' '}
              <span className="text-ink-muted font-normal">
                · Juz {lastOpened.juz} · Page {lastOpened.page}
              </span>
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}
          onClick={onContinue}
          className="shrink-0"
        >
          Continue Reading
        </Button>
      </div>
    </Card>
  );
}
