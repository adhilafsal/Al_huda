import { Bookmark, BookOpen, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../../components/layout';
import { Button, Card, EmptyState } from '../../../components/ui';
import { useAppData } from '../../../context/AppDataContext';
import { useAuth } from '../../../context/AuthContext';
import { useRecitation } from '../../../context/RecitationContext';
import { computeStudentSequentialProgress } from '../../progress/utils/sequentialKhatmEngine';
import { recitationRecordService } from '../../recitation/services';
import {
  ContinueReading,
  JuzSelector,
  QuranReader,
  QuranToolbar,
  ReadingPreferences,
  SurahSelector,
} from '../components';
import { TOTAL_JUZS, TOTAL_PAGES, TOTAL_SURAHS } from '../constants';
import { useQuranEdition, useQuranMetadata, useReadingPreferences } from '../hooks';
import { readerPreferencesService } from '../services';
import type { LastOpenedPosition, NavigationMode, SurahMeta } from '../types';

export function QuranReaderPage() {
  const { user } = useAuth();
  const userId = user?.id ?? 'anonymous';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { bookmarks, addBookmark, removeBookmark } = useAppData();
  const { records } = useRecitation();

  const { engine, isLoading: metaLoading, error: metaError } = useQuranMetadata();
  const seqProgress = useMemo(
    () => computeStudentSequentialProgress(userId, records, engine ?? undefined),
    [userId, records, engine],
  );
  const { preferences, updatePreferences, increaseFontSize, decreaseFontSize } =
    useReadingPreferences(userId);
  const {
    uthmani,
    translation,
    isLoading: editionLoading,
    error: editionError,
  } = useQuranEdition(preferences.translationEdition, preferences.showTranslation);

  const [mode, setMode] = useState<NavigationMode>('surah');
  const [surahNumber, setSurahNumber] = useState<number>(1);
  const [juzNumber, setJuzNumber] = useState<number>(1);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const [showIndex, setShowIndex] = useState(false);
  const [showBookmarksPanel, setShowBookmarksPanel] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [indexTab, setIndexTab] = useState<'surah' | 'juz'>('surah');

  // Optional range selection inside reader for clean handoff to Log Recitation (Phase 4 ready)
  const [rangeAnchor, setRangeAnchor] = useState<number | null>(null);
  const [rangeEnd, setRangeEnd] = useState<number | null>(null);

  const [lastOpened, setLastOpened] = useState<LastOpenedPosition | null>(() =>
    readerPreferencesService.getLastOpenedPosition(userId),
  );
  const [showContinueBanner, setShowContinueBanner] = useState<boolean>(true);

  // Sync URL query params (e.g., ?surah=2&ayah=255 or ?juz=30 or ?page=604)
  useEffect(() => {
    const paramSurah = Number(searchParams.get('surah'));
    const paramAyah = Number(searchParams.get('ayah'));
    const paramJuz = Number(searchParams.get('juz'));
    const paramPage = Number(searchParams.get('page'));

    if (paramJuz >= 1 && paramJuz <= TOTAL_JUZS) {
      setMode('juz');
      setJuzNumber(paramJuz);
      setShowContinueBanner(false);
    } else if (paramPage >= 1 && paramPage <= TOTAL_PAGES) {
      setMode('page');
      setPageNumber(paramPage);
      setShowContinueBanner(false);
    } else if (paramSurah >= 1 && paramSurah <= TOTAL_SURAHS) {
      setMode('surah');
      setSurahNumber(paramSurah);
      setShowContinueBanner(false);
      if (paramAyah >= 1) {
        setHighlightedKey(`${paramSurah}:${paramAyah}`);
      }
    }
  }, [searchParams]);

  const surahMap = useMemo(() => {
    const map = new Map<number, SurahMeta>();
    if (!engine) return map;
    for (const s of engine.getAllSurahs()) {
      map.set(s.number, s);
    }
    return map;
  }, [engine]);

  const activeAyahs = useMemo(() => {
    if (!engine) return [];
    if (mode === 'juz') return engine.getAyahsInJuz(juzNumber);
    if (mode === 'page') return engine.getAyahsOnPage(pageNumber);

    const surah = engine.getSurahByNumber(surahNumber);
    if (!surah) return [];
    const list = [];
    for (let g = surah.startGlobalAyah; g <= surah.endGlobalAyah; g += 1) {
      const m = engine.getAyahByGlobal(g);
      if (m) list.push(m);
    }
    return list;
  }, [engine, mode, surahNumber, juzNumber, pageNumber]);

  // Persist last OPENED reader location (never counts as confirmed recitation!)
  useEffect(() => {
    if (!engine || activeAyahs.length === 0) return;
    const first = activeAyahs[0];
    const nextPos: LastOpenedPosition = {
      mode,
      surahNumber: first.surahNumber,
      ayahNumber: first.ayahNumber,
      juz: first.juz,
      page: first.page,
      updatedAt: new Date().toISOString(),
    };
    readerPreferencesService.saveLastOpenedPosition(userId, nextPos);
    setLastOpened(nextPos);
  }, [engine, activeAyahs, mode, userId]);

  // Scroll to highlighted ayah after navigation
  useEffect(() => {
    if (!highlightedKey) return;
    const [s, a] = highlightedKey.split(':');
    const timer = window.setTimeout(() => {
      document.getElementById(`ayah-${s}-${a}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [highlightedKey, activeAyahs]);

  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => `${b.surahNumber}:${b.ayahNumber}`)),
    [bookmarks],
  );

  const selectedGlobalStart =
    rangeAnchor !== null && rangeEnd !== null ? Math.min(rangeAnchor, rangeEnd) : rangeAnchor;
  const selectedGlobalEnd =
    rangeAnchor !== null && rangeEnd !== null ? Math.max(rangeAnchor, rangeEnd) : rangeAnchor;

  const handleToggleBookmark = async (sNum: number, aNum: number, sName: string) => {
    const existing = bookmarks.find((b) => b.surahNumber === sNum && b.ayahNumber === aNum);
    if (existing) {
      await removeBookmark(existing.id);
    } else {
      await addBookmark({
        surahNumber: sNum,
        ayahNumber: aNum,
        label: `${sName} ${aNum}`,
        note: 'Saved from Quran Reader',
      });
    }
  };

  const handleSelectAyahForRange = (globalAyah: number) => {
    if (rangeAnchor === null || (rangeAnchor !== null && rangeEnd !== null)) {
      setRangeAnchor(globalAyah);
      setRangeEnd(null);
    } else {
      setRangeEnd(globalAyah);
    }
  };

  const handleJumpToSurahAyah = (sNum: number, aNum = 1) => {
    setMode('surah');
    setSurahNumber(sNum);
    setHighlightedKey(`${sNum}:${aNum}`);
    setShowIndex(false);
    setShowBookmarksPanel(false);
    setShowContinueBanner(false);
    setRangeAnchor(null);
    setRangeEnd(null);
  };

  const handleQuickJump = (query: string): boolean => {
    if (!engine) return false;
    const ref = engine.parseReferenceQuery(query);
    if (ref) {
      handleJumpToSurahAyah(ref.surahNumber, ref.ayahNumber);
      return true;
    }
    const matches = engine.searchSurahs(query);
    if (matches.length > 0) {
      handleJumpToSurahAyah(matches[0].number, 1);
      return true;
    }
    return false;
  };

  const handleRecordRecitation = () => {
    if (!engine || activeAyahs.length === 0) return;
    const startMeta = engine.getAyahByGlobal(seqProgress.nextExpectedPosition) ?? activeAyahs[0];
    const endMeta =
      selectedGlobalEnd !== null
        ? engine.getAyahByGlobal(selectedGlobalEnd)
        : activeAyahs[activeAyahs.length - 1];
    if (!startMeta || !endMeta) return;

    const safeEnd =
      endMeta.globalNumber >= startMeta.globalNumber ? endMeta : startMeta;

    const handoff = engine.createRecitationHandoff({
      startSurah: startMeta.surahNumber,
      startAyah: startMeta.ayahNumber,
      endSurah: safeEnd.surahNumber,
      endAyah: safeEnd.ayahNumber,
    });
    if (!handoff) return;

    recitationRecordService.saveReaderHandoffDraft(handoff);
    navigate('/student/log', { state: { handoff } });
  };

  const canPrev =
    mode === 'surah' ? surahNumber > 1 : mode === 'juz' ? juzNumber > 1 : pageNumber > 1;
  const canNext =
    mode === 'surah'
      ? surahNumber < TOTAL_SURAHS
      : mode === 'juz'
        ? juzNumber < TOTAL_JUZS
        : pageNumber < TOTAL_PAGES;

  const handlePrev = () => {
    setHighlightedKey(null);
    setRangeAnchor(null);
    setRangeEnd(null);
    if (mode === 'surah') setSurahNumber((n) => Math.max(1, n - 1));
    else if (mode === 'juz') setJuzNumber((n) => Math.max(1, n - 1));
    else setPageNumber((n) => Math.max(1, n - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    setHighlightedKey(null);
    setRangeAnchor(null);
    setRangeEnd(null);
    if (mode === 'surah') setSurahNumber((n) => Math.min(TOTAL_SURAHS, n + 1));
    else if (mode === 'juz') setJuzNumber((n) => Math.min(TOTAL_JUZS, n + 1));
    else setPageNumber((n) => Math.min(TOTAL_PAGES, n + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentLabel = useMemo(() => {
    if (mode === 'juz') return `Juz ${juzNumber} of ${TOTAL_JUZS}`;
    if (mode === 'page') return `Page ${pageNumber} of ${TOTAL_PAGES}`;
    const s = surahMap.get(surahNumber);
    return s ? `${s.number}. ${s.name}` : `Surah ${surahNumber}`;
  }, [mode, surahNumber, juzNumber, pageNumber, surahMap]);

  const prevLabel = mode === 'surah' ? 'Previous Surah' : mode === 'juz' ? 'Previous Juz' : 'Previous Page';
  const nextLabel = mode === 'surah' ? 'Next Surah' : mode === 'juz' ? 'Next Juz' : 'Next Page';

  const rangeSelectionLabel =
    selectedGlobalStart !== null && selectedGlobalEnd !== null
      ? `${selectedGlobalEnd - selectedGlobalStart + 1} ayahs`
      : undefined;

  if (metaError || editionError) {
    return (
      <div className="py-10">
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="Unable to load Quran dataset"
          description={metaError ?? editionError ?? 'Please verify public/data/quran files exist.'}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Read Quran"
        subtitle={`Khatm #${seqProgress.currentKhatmNumber} · Next expected: Surah ${seqProgress.nextExpectedSurah}:${seqProgress.nextExpectedAyah} (Page ${seqProgress.nextExpectedPage}, Juz ${seqProgress.nextExpectedJuz})`}
        className="mb-1"
        actions={
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              handleJumpToSurahAyah(seqProgress.nextExpectedSurah, seqProgress.nextExpectedAyah)
            }
          >
            Go to Surah {seqProgress.nextExpectedSurah}:{seqProgress.nextExpectedAyah}
          </Button>
        }
      />

      {/* Continue Reading Banner (shown when returning) */}
      {showContinueBanner && lastOpened && engine && (
        <ContinueReading
          lastOpened={lastOpened}
          surah={surahMap.get(lastOpened.surahNumber)}
          onContinue={() => {
            setMode(lastOpened.mode);
            if (lastOpened.mode === 'juz') setJuzNumber(lastOpened.juz);
            else if (lastOpened.mode === 'page') setPageNumber(lastOpened.page);
            else setSurahNumber(lastOpened.surahNumber);
            setHighlightedKey(`${lastOpened.surahNumber}:${lastOpened.ayahNumber}`);
            setShowContinueBanner(false);
          }}
        />
      )}

      {/* Main Toolbar */}
      <QuranToolbar
        mode={mode}
        onModeChange={(nextMode) => {
          setMode(nextMode);
          setHighlightedKey(null);
          setRangeAnchor(null);
          setRangeEnd(null);
          if (engine && activeAyahs[0]) {
            if (nextMode === 'juz') setJuzNumber(activeAyahs[0].juz);
            if (nextMode === 'page') setPageNumber(activeAyahs[0].page);
            if (nextMode === 'surah') setSurahNumber(activeAyahs[0].surahNumber);
          }
        }}
        currentLabel={currentLabel}
        pageNumber={pageNumber}
        totalPages={TOTAL_PAGES}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={handlePrev}
        onNext={handleNext}
        onJumpToPage={(p) => {
          setMode('page');
          setPageNumber(p);
          setHighlightedKey(null);
        }}
        onQuickJump={handleQuickJump}
        onToggleIndex={() => {
          setShowIndex((prev) => !prev);
          setShowBookmarksPanel(false);
          setShowPreferences(false);
        }}
        onToggleBookmarks={() => {
          setShowBookmarksPanel((prev) => !prev);
          setShowIndex(false);
          setShowPreferences(false);
        }}
        onTogglePreferences={() => {
          setShowPreferences((prev) => !prev);
          setShowIndex(false);
          setShowBookmarksPanel(false);
        }}
        onRecordRecitation={handleRecordRecitation}
        bookmarksCount={bookmarks.length}
        rangeSelectionLabel={rangeSelectionLabel}
      />

      {/* Reading Preferences Panel */}
      {showPreferences && (
        <ReadingPreferences
          preferences={preferences}
          onUpdate={updatePreferences}
          onIncreaseFont={increaseFontSize}
          onDecreaseFont={decreaseFontSize}
          onClose={() => setShowPreferences(false)}
        />
      )}

      {/* Surah & Juz Index Panel */}
      {showIndex && engine && (
        <Card padding="md" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center rounded-[10px] bg-surface-inset p-1 border border-border">
              <button
                type="button"
                onClick={() => setIndexTab('surah')}
                className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer ${
                  indexTab === 'surah' ? 'bg-primary text-white' : 'text-ink-secondary'
                }`}
              >
                All 114 Surahs
              </button>
              <button
                type="button"
                onClick={() => setIndexTab('juz')}
                className={`px-3 py-1.5 rounded-[7px] text-xs font-semibold cursor-pointer ${
                  indexTab === 'juz' ? 'bg-primary text-white' : 'text-ink-secondary'
                }`}
              >
                All 30 Juz
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowIndex(false)}
              aria-label="Close index"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {indexTab === 'surah' ? (
            <SurahSelector
              surahs={engine.getAllSurahs()}
              activeSurahNumber={surahNumber}
              onSelect={(num) => handleJumpToSurahAyah(num, 1)}
            />
          ) : (
            <JuzSelector
              juzs={engine.getAllJuzs()}
              surahs={engine.getAllSurahs()}
              activeJuzNumber={juzNumber}
              onSelect={(num) => {
                setMode('juz');
                setJuzNumber(num);
                setHighlightedKey(null);
                setShowIndex(false);
                setShowContinueBanner(false);
              }}
            />
          )}
        </Card>
      )}

      {/* Bookmarks Quick Panel */}
      {showBookmarksPanel && (
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink">Saved Bookmarks ({bookmarks.length})</h3>
            <button
              type="button"
              onClick={() => setShowBookmarksPanel(false)}
              aria-label="Close bookmarks"
              className="w-7 h-7 rounded-[8px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {bookmarks.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              No bookmarks yet. Tap the bookmark icon on any ayah while reading.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-2 rounded-[11px] bg-surface-inset border border-border/70 px-3 py-2"
                >
                  <button
                    type="button"
                    onClick={() => handleJumpToSurahAyah(bm.surahNumber, bm.ayahNumber)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-accent-amber fill-current shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-ink truncate">{bm.label}</div>
                      <div className="text-[10.5px] text-ink-muted">
                        Surah {bm.surahNumber}, Ayah {bm.ayahNumber}
                      </div>
                    </div>
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void removeBookmark(bm.id)}
                    aria-label="Remove bookmark"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Main Distraction-Free Reader Surface */}
      {metaLoading || editionLoading || !engine || !uthmani ? (
        <Card padding="lg" className="py-16 text-center">
          <div className="w-8 h-8 rounded-full border-2 border-primary-soft border-t-primary animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-ink-secondary">
            Loading verified Quran text and 604-page metadata…
          </p>
        </Card>
      ) : (
        <QuranReader
          ayahs={activeAyahs}
          uthmani={uthmani}
          translation={translation}
          surahMap={surahMap}
          preferences={preferences}
          bookmarkedKeys={bookmarkedKeys}
          highlightedKey={highlightedKey}
          selectedRangeGlobalStart={selectedGlobalStart}
          selectedRangeGlobalEnd={selectedGlobalEnd}
          canPrev={canPrev}
          canNext={canNext}
          prevLabel={prevLabel}
          nextLabel={nextLabel}
          onPrev={handlePrev}
          onNext={handleNext}
          onToggleBookmark={(sNum, aNum, sName) => void handleToggleBookmark(sNum, aNum, sName)}
          onSelectAyahForRange={handleSelectAyahForRange}
        />
      )}
    </div>
  );
}
