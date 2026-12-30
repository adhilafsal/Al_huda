import { Bookmark, BookOpen, FileText, Printer, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../../components/layout';
import { Button, Card, EmptyState } from '../../../components/ui';
import { useAppData } from '../../../context/AppDataContext';
import { useAuth } from '../../../context/AuthContext';
import { useRecitation } from '../../../context/RecitationContext';
import { computeStudentSequentialProgress } from '../../progress/utils/sequentialKhatmEngine';
import { recitationRecordService } from '../../recitation/services';
import {
  buildAyahAudioUrl,
  getSavedReciterId,
  JuzSelector,
  QuranAudioBar,
  QuranPdfViewer,
  QuranReader,
  QuranReciterPicker,
  QuranToolbar,
  ReadingPreferences,
  saveReciterId,
  SurahSelector,
} from '../components';
import { TOTAL_JUZS, TOTAL_PAGES, TOTAL_SURAHS } from '../constants';
import { useQuranEdition, useQuranMetadata, useReadingPreferences } from '../hooks';
import { readerPreferencesService } from '../services';
import type { AyahMeta, LastOpenedPosition, NavigationMode, SurahMeta } from '../types';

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

  const [viewMode, setViewMode] = useState<'reader' | 'pdf'>('reader');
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

  // Audio recitation player state (powered by Islamic Network CDN)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [reciterId, setReciterId] = useState<string>(() => getSavedReciterId());
  const [audioActiveGlobal, setAudioActiveGlobal] = useState<number | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [isAudioLoading, setIsAudioLoading] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState<number>(0);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);

  // Sync URL query params (e.g., ?surah=2&ayah=255 or ?juz=30 or ?page=604)
  useEffect(() => {
    const paramSurah = Number(searchParams.get('surah'));
    const paramAyah = Number(searchParams.get('ayah'));
    const paramJuz = Number(searchParams.get('juz'));
    const paramPage = Number(searchParams.get('page'));

    if (paramJuz >= 1 && paramJuz <= TOTAL_JUZS) {
      setMode('juz');
      setJuzNumber(paramJuz);
    } else if (paramPage >= 1 && paramPage <= TOTAL_PAGES) {
      setMode('page');
      setPageNumber(paramPage);
    } else if (paramSurah >= 1 && paramSurah <= TOTAL_SURAHS) {
      setMode('surah');
      setSurahNumber(paramSurah);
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

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, []);

  const playGlobalAyah = useCallback(
    (globalNumber: number, nextReciterId = reciterId) => {
      setAudioError(null);
      setAudioActiveGlobal(globalNumber);
      setAudioProgress(0);
      setIsAudioLoading(true);

      const url = buildAyahAudioUrl(nextReciterId, globalNumber);
      if (!audioRef.current) {
        audioRef.current = new Audio();
      }
      const audio = audioRef.current;
      audio.src = url;
      audio.load();

      void audio
        .play()
        .then(() => {
          setIsAudioPlaying(true);
          setIsAudioLoading(false);
        })
        .catch(() => {
          setIsAudioPlaying(false);
          setIsAudioLoading(false);
          setAudioError('Audio unavailable — check internet connection.');
        });

      const targetMeta = engine?.getAyahByGlobal(globalNumber);
      if (targetMeta) {
        document
          .getElementById(`ayah-${targetMeta.surahNumber}-${targetMeta.ayahNumber}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [reciterId, engine],
  );

  // Sync audio element events for progress & auto-advance
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      if (audio.duration > 0) {
        setAudioProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    const onEnded = () => {
      setIsAudioPlaying(false);
      setAudioProgress(100);
      if (!autoAdvance || audioActiveGlobal === null) return;
      const idx = activeAyahs.findIndex((a) => a.globalNumber === audioActiveGlobal);
      if (idx >= 0 && idx < activeAyahs.length - 1) {
        playGlobalAyah(activeAyahs[idx + 1].globalNumber);
      }
    };
    const onError = () => {
      setIsAudioPlaying(false);
      setIsAudioLoading(false);
      setAudioError('Unable to stream ayah audio.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [audioActiveGlobal, autoAdvance, activeAyahs, playGlobalAyah]);

  const handleToggleAyahAudio = (meta: AyahMeta) => {
    const audio = audioRef.current;
    if (audioActiveGlobal === meta.globalNumber && audio) {
      if (isAudioPlaying) {
        audio.pause();
        setIsAudioPlaying(false);
      } else {
        void audio
          .play()
          .then(() => {
            setIsAudioPlaying(true);
            setAudioError(null);
          })
          .catch(() => playGlobalAyah(meta.globalNumber));
      }
      return;
    }
    playGlobalAyah(meta.globalNumber);
  };

  const handleCloseAudio = () => {
    audioRef.current?.pause();
    setIsAudioPlaying(false);
    setIsAudioLoading(false);
    setAudioActiveGlobal(null);
    setAudioProgress(0);
    setAudioError(null);
  };

  const handleAudioStep = (delta: -1 | 1) => {
    if (activeAyahs.length === 0) return;
    const idx = activeAyahs.findIndex((a) => a.globalNumber === audioActiveGlobal);
    const nextIdx =
      idx === -1 ? 0 : Math.max(0, Math.min(activeAyahs.length - 1, idx + delta));
    playGlobalAyah(activeAyahs[nextIdx].globalNumber);
  };

  const audioTrackLabel = useMemo(() => {
    if (audioActiveGlobal === null || !engine) return currentLabel;
    const meta = engine.getAyahByGlobal(audioActiveGlobal);
    if (!meta) return currentLabel;
    const s = surahMap.get(meta.surahNumber);
    return `${s?.name ?? `Surah ${meta.surahNumber}`} · ${meta.surahNumber}:${meta.ayahNumber}`;
  }, [audioActiveGlobal, engine, surahMap, currentLabel]);

  const handleReciterChange = (next: string) => {
    setReciterId(next);
    saveReciterId(next);
    if (audioActiveGlobal !== null) {
      playGlobalAyah(audioActiveGlobal, next);
    }
  };

  const handlePrintCurrentReader = () => {
    setViewMode('reader');
    window.setTimeout(() => window.print(), 180);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Read Quran"
        className="mb-1 print:hidden"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {/* Reader vs PDF toggle */}
            <div className="inline-flex items-center rounded-[11px] border border-border bg-surface p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('reader')}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-all cursor-pointer',
                  viewMode === 'reader'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink',
                ].join(' ')}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Reader</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pdf')}
                className={[
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold transition-all cursor-pointer',
                  viewMode === 'pdf'
                    ? 'bg-primary text-white shadow-xs'
                    : 'text-ink-secondary hover:text-ink',
                ].join(' ')}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>

            {viewMode === 'reader' && (
              <>
                <QuranReciterPicker
                  reciterId={reciterId}
                  onReciterChange={handleReciterChange}
                />
                <Button
                  size="sm"
                  variant={audioActiveGlobal !== null ? 'primary' : 'outline'}
                  leftIcon={<Volume2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    if (audioActiveGlobal !== null) {
                      const activeMeta = engine?.getAyahByGlobal(audioActiveGlobal);
                      if (activeMeta) handleToggleAyahAudio(activeMeta);
                    } else if (activeAyahs.length > 0) {
                      playGlobalAyah(activeAyahs[0].globalNumber);
                    }
                  }}
                >
                  {isAudioPlaying ? 'Pause' : 'Listen'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Printer className="w-3.5 h-3.5" />}
                  onClick={handlePrintCurrentReader}
                >
                  Save PDF
                </Button>
              </>
            )}

            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setViewMode('reader');
                handleJumpToSurahAyah(
                  seqProgress.nextExpectedSurah,
                  seqProgress.nextExpectedAyah,
                );
              }}
            >
              Go to Surah {seqProgress.nextExpectedSurah}:{seqProgress.nextExpectedAyah}
            </Button>
          </div>
        }
      />

      {viewMode === 'pdf' ? (
        <QuranPdfViewer
          initialPage={activeAyahs[0]?.page ?? pageNumber}
          currentLabel={currentLabel}
          onPrintCurrentReader={handlePrintCurrentReader}
        />
      ) : (
        <>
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
          audioActiveGlobal={audioActiveGlobal}
          isAudioPlaying={isAudioPlaying}
          canPrev={canPrev}
          canNext={canNext}
          prevLabel={prevLabel}
          nextLabel={nextLabel}
          onPrev={handlePrev}
          onNext={handleNext}
          onToggleBookmark={(sNum, aNum, sName) => void handleToggleBookmark(sNum, aNum, sName)}
          onSelectAyahForRange={handleSelectAyahForRange}
          onToggleAudio={handleToggleAyahAudio}
        />
      )}
        </>
      )}

      {audioActiveGlobal !== null && viewMode === 'reader' && (
        <QuranAudioBar
          reciterId={reciterId}
          onReciterChange={handleReciterChange}
          currentLabel={audioTrackLabel}
          isPlaying={isAudioPlaying}
          isLoading={isAudioLoading}
          error={audioError}
          progressPercent={audioProgress}
          autoAdvance={autoAdvance}
          onToggleAutoAdvance={() => setAutoAdvance((prev) => !prev)}
          onTogglePlay={() => {
            const activeMeta = engine?.getAyahByGlobal(audioActiveGlobal);
            if (activeMeta) handleToggleAyahAudio(activeMeta);
          }}
          onPrev={() => handleAudioStep(-1)}
          onNext={() => handleAudioStep(1)}
          onClose={handleCloseAudio}
        />
      )}
    </div>
  );
}
