import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Lock,
  Send,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRecitation } from '../context/RecitationContext';
import { useStudentProgress } from '../modules/progress';
import {
  useQuranMetadata,
  type RecitationHandoffPayload,
} from '../modules/quran';
import {
  FlagBadge,
  recitationRecordService,
  resolveRecitationRange,
  type RecitationRecord,
} from '../modules/recitation';

interface LogLocationState {
  handoff?: RecitationHandoffPayload;
}

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function RecitationLogPage() {
  const { user } = useAuth();
  const { records, submitRecord, updateRecord } = useRecitation();
  const { engine, isLoading: metaLoading } = useQuranMetadata();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const editId = searchParams.get('edit');
  const editingRecord = useMemo(
    () => (editId ? records.find((r) => r.id === editId) ?? null : null),
    [editId, records],
  );

  const studentId = editingRecord?.studentId ?? user?.id ?? 'student-1';
  const progressSnapshot = useStudentProgress(studentId);
  const seq = progressSnapshot.sequential;

  const incomingHandoff = useMemo<RecitationHandoffPayload | null>(() => {
    const stateHandoff = ((location.state ?? {}) as LogLocationState).handoff;
    if (stateHandoff) return stateHandoff;
    if (!editId) {
      return recitationRecordService.loadReaderHandoffDraft<RecitationHandoffPayload>();
    }
    return null;
  }, [location.state, editId]);

  const [date, setDate] = useState(todayDate);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('06:30');
  const [notes, setNotes] = useState('');
  const [source, setSource] = useState<'manual' | 'quran_reader'>('manual');

  // Strict sequential starting position (locked to student cursor for new sessions!)
  const lockedStartSurah = editingRecord ? editingRecord.startSurah : seq.nextExpectedSurah || 1;
  const lockedStartAyah = editingRecord ? editingRecord.startAyah : seq.nextExpectedAyah || 1;
  const lockedStartPage = editingRecord ? editingRecord.startPage : seq.nextExpectedPage || 1;
  const lockedStartJuz = editingRecord ? editingRecord.startJuz : seq.nextExpectedJuz || 1;

  // Student ONLY chooses the ending position!
  const [endSurah, setEndSurah] = useState<string>('2');
  const [endAyah, setEndAyah] = useState<string>('60');

  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recordedResult, setRecordedResult] = useState<{
    record: RecitationRecord;
    completedKhatm: boolean;
  } | null>(null);

  // Initialize ending position cleanly from cursor, handoff, or edited record
  useEffect(() => {
    if (editingRecord) {
      setDate(editingRecord.date);
      setStartTime(editingRecord.startTime);
      setEndTime(editingRecord.endTime);
      setEndSurah(String(editingRecord.endSurah));
      setEndAyah(String(editingRecord.endAyah));
      setNotes(editingRecord.notes ?? '');
      setSource(editingRecord.source);
      return;
    }

    if (incomingHandoff) {
      setSource('quran_reader');
      setEndSurah(String(incomingHandoff.endSurah));
      setEndAyah(String(incomingHandoff.endAyah));
      setNotes((prev) =>
        prev || `Read via Quran Reader (ending at ${incomingHandoff.endSurah}:${incomingHandoff.endAyah})`,
      );
      return;
    }

    if (engine && seq.nextExpectedSurah > 0) {
      const sMeta = engine.getSurahByNumber(seq.nextExpectedSurah);
      setEndSurah(String(seq.nextExpectedSurah));
      setEndAyah(String(Math.min(sMeta?.ayahCount ?? 20, seq.nextExpectedAyah + 19)));
    }
  }, [editingRecord, incomingHandoff, engine, seq.nextExpectedSurah, seq.nextExpectedAyah]);

  const surahs = engine?.getAllSurahs() ?? [];
  const startSurahMeta = engine?.getSurahByNumber(lockedStartSurah);
  const endSurahMeta = engine?.getSurahByNumber(Number(endSurah));

  const resolvedRange = useMemo(() => {
    if (!engine) return null;
    return resolveRecitationRange(engine, {
      method: 'surah_ayah',
      startSurah: lockedStartSurah,
      startAyah: lockedStartAyah,
      endSurah: Number(endSurah),
      endAyah: Number(endAyah),
    });
  }, [engine, lockedStartSurah, lockedStartAyah, endSurah, endAyah]);

  const completesKhatm = Boolean(resolvedRange?.valid && resolvedRange.endPosition === 6236);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !resolvedRange) return;

    if (!date) {
      setSubmitError('Please select a recitation date.');
      return;
    }
    if (!resolvedRange.valid) {
      setSubmitError(resolvedRange.error ?? 'Please choose a valid ending Surah & Ayah.');
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);
    try {
      let result: RecitationRecord;
      if (editingRecord) {
        result = await updateRecord({
          recordId: editingRecord.id,
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          date,
          startTime,
          endTime,
          range: resolvedRange,
          referenceMethod: 'surah_ayah',
          notes,
        });
      } else {
        result = await submitRecord({
          studentId: user.id,
          studentName: user.fullName,
          username: user.username,
          date,
          startTime,
          endTime,
          range: resolvedRange,
          referenceMethod: 'surah_ayah',
          source,
          notes,
          enforceSequential: true,
        });
      }

      recitationRecordService.clearReaderHandoffDraft();
      setRecordedResult({
        record: result,
        completedKhatm: result.endPosition === 6236,
      });
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to record recitation.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAdminEditing =
    editingRecord &&
    (user?.role === 'admin' || user?.role === 'super_admin') &&
    editingRecord.studentId !== user.id;

  if (recordedResult) {
    const rec = recordedResult.record;
    const sName = engine?.getSurahByNumber(rec.startSurah)?.name ?? `Surah ${rec.startSurah}`;
    const eName = engine?.getSurahByNumber(rec.endSurah)?.name ?? `Surah ${rec.endSurah}`;

    return (
      <div className="max-w-xl mx-auto py-8 space-y-5">
        <Card padding="lg" className="text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center mx-auto">
            {recordedResult.completedKhatm ? (
              <Award className="w-6 h-6" />
            ) : (
              <CheckCircle2 className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <h1 className="text-xl font-bold text-ink tracking-[-0.02em]">
                {recordedResult.completedKhatm
                  ? 'MashaAllah! Khatm Completed!'
                  : editingRecord
                    ? 'Record Updated'
                    : 'Recitation Recorded'}
              </h1>
              <FlagBadge flag={rec.flag} />
            </div>
            <p className="text-sm text-ink-muted mt-1 leading-relaxed">
              {recordedResult.completedKhatm
                ? 'You completed the entire Quran sequentially through Surah 114:6. Your next expected position has been reset to Surah 1:1 for the next Khatm.'
                : 'Your recitation has been saved and your reading cursor advanced automatically.'}
            </p>
          </div>

          <div className="rounded-[14px] bg-surface-tinted border border-[#f2dcd3] p-4 text-xs text-left space-y-2 tabular-nums">
            <div className="flex justify-between">
              <span className="text-ink-muted">Recorded Range</span>
              <span className="font-semibold text-ink">
                {sName} {rec.startAyah} → {eName} {rec.endAyah}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Pages & Juz</span>
              <span className="font-semibold text-ink">
                p.{rec.startPage}–{rec.endPage} · Juz {rec.startJuz}–{rec.endJuz}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-muted">Total Ayahs</span>
              <span className="font-bold text-primary">{rec.totalAyahs} ayahs</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#d6e4d9]">
              <span className="text-ink-secondary font-medium">Next Expected Position</span>
              <span className="font-bold text-primary">
                Khatm #{seq.currentKhatmNumber} · Surah {seq.nextExpectedSurah}:{seq.nextExpectedAyah}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Button
              variant="primary"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate(isAdminEditing ? '/admin/records' : '/student/records')}
            >
              {isAdminEditing ? 'Back to Admin Records' : 'View My Records'}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setRecordedResult(null);
                setNotes('');
                setSource('manual');
                if (editingRecord) navigate(isAdminEditing ? '/admin/records' : '/student/log', { replace: true });
              }}
            >
              Continue Logging
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={editingRecord ? `Edit ${editingRecord.id}` : 'Log Recitation'}
        subtitle={`Khatm #${seq.currentKhatmNumber} · Strict sequential order starting from your current cursor`}
        actions={
          <Link to={isAdminEditing ? '/admin/records' : '/student/records'}>
            <Button variant="outline" size="sm" leftIcon={<ClipboardList className="w-3.5 h-3.5" />}>
              {isAdminEditing ? 'Admin Records' : 'My Records'}
            </Button>
          </Link>
        }
      />

      {seq.lastRangeLabel && !editingRecord && (
        <Card variant="tinted" padding="md">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              <span className="text-ink-secondary">
                Last recorded range: <strong className="text-ink">{seq.lastRangeLabel}</strong>
              </span>
            </div>
            <Badge variant="emerald">
              Next: Surah {seq.nextExpectedSurah}:{seq.nextExpectedAyah} · Page {seq.nextExpectedPage}
            </Badge>
          </div>
        </Card>
      )}

      {metaLoading || !engine ? (
        <Card padding="lg" className="py-12 text-center text-sm text-ink-muted">
          Loading verified 604-page Madani Mushaf metadata…
        </Card>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5">
            {/* Step 1: Date & Time */}
            <Card padding="lg" className="space-y-4">
              <CardHeader className="mb-1">
                <div>
                  <CardTitle>1. Session Date & Time</CardTitle>
                  <CardDescription>Record multiple sequential sessions per day as needed</CardDescription>
                </div>
              </CardHeader>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <Input
                  label="Recitation Date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
                <Input
                  label="Start Time"
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
                <Input
                  label="End Time"
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </Card>

            {/* Step 2: Locked Starting Position */}
            <Card padding="lg" className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-primary" />
                    <span>2. Starting Position (Auto-Filled)</span>
                  </CardTitle>
                  <CardDescription>
                    Locked to your next expected sequential Ayah so no Ayahs are skipped
                  </CardDescription>
                </div>
                <Badge variant="sage">Khatm #{seq.currentKhatmNumber}</Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-[12px] bg-surface-inset border border-border/80 px-3.5 py-2.5">
                  <div className="text-[10.5px] text-ink-muted">Starting Surah</div>
                  <div className="text-xs font-bold text-ink mt-0.5 truncate">
                    {lockedStartSurah}. {startSurahMeta?.name ?? ''}
                  </div>
                </div>
                <div className="rounded-[12px] bg-surface-inset border border-border/80 px-3.5 py-2.5">
                  <div className="text-[10.5px] text-ink-muted">Starting Ayah</div>
                  <div className="text-xs font-bold text-ink mt-0.5 tabular-nums">
                    Ayah {lockedStartAyah}
                  </div>
                </div>
                <div className="rounded-[12px] bg-surface-inset border border-border/80 px-3.5 py-2.5">
                  <div className="text-[10.5px] text-ink-muted">Starting Page</div>
                  <div className="text-xs font-bold text-ink mt-0.5 tabular-nums">
                    Page {lockedStartPage}
                  </div>
                </div>
                <div className="rounded-[12px] bg-surface-inset border border-border/80 px-3.5 py-2.5">
                  <div className="text-[10.5px] text-ink-muted">Starting Juz</div>
                  <div className="text-xs font-bold text-ink mt-0.5 tabular-nums">
                    Juz {lockedStartJuz}
                  </div>
                </div>
              </div>
            </Card>

            {/* Step 3: Select Ending Position */}
            <Card padding="lg" className="space-y-4">
              <CardHeader className="mb-1">
                <div>
                  <CardTitle>3. Where Did You Stop?</CardTitle>
                  <CardDescription>
                    Choose your ending Surah and Ayah — ending page and Juz are derived automatically
                  </CardDescription>
                </div>
              </CardHeader>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
                <div className="sm:col-span-8">
                  <Select
                    label="Ending Surah"
                    value={endSurah}
                    onChange={(e) => {
                      const next = e.target.value;
                      setEndSurah(next);
                      const m = engine.getSurahByNumber(Number(next));
                      if (m) setEndAyah(String(Math.min(m.ayahCount, Math.max(1, Number(endAyah) || m.ayahCount))));
                      setSubmitError('');
                    }}
                    options={surahs
                      .filter((s) => s.number >= lockedStartSurah)
                      .map((s) => ({
                        value: String(s.number),
                        label: `${s.number}. ${s.name} (${s.ayahCount} ayahs)`,
                      }))}
                  />
                </div>
                <div className="sm:col-span-4">
                  <Input
                    label="Ending Ayah"
                    type="number"
                    min={Number(endSurah) === lockedStartSurah ? lockedStartAyah : 1}
                    max={endSurahMeta?.ayahCount ?? 286}
                    value={endAyah}
                    onChange={(e) => {
                      setEndAyah(e.target.value);
                      setSubmitError('');
                    }}
                    required
                  />
                </div>
              </div>

              {endSurahMeta && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setEndAyah(String(endSurahMeta.ayahCount))}
                  >
                    End of {endSurahMeta.name} ({endSurahMeta.ayahCount})
                  </Button>
                </div>
              )}

              <Input
                label="Reflection / Notes (optional)"
                placeholder="e.g., Recited after Fajr"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </Card>
          </div>

          {/* Sticky Live Summary */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <Card padding="lg" variant={resolvedRange?.valid ? 'tinted' : 'default'} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Session Summary</CardTitle>
                {completesKhatm ? (
                  <Badge variant="emerald">Finishes Khatm #{seq.currentKhatmNumber}!</Badge>
                ) : resolvedRange?.valid ? (
                  <Badge variant="sage">Sequential</Badge>
                ) : (
                  <Badge variant="danger">Check Input</Badge>
                )}
              </div>

              {resolvedRange?.valid ? (
                <div className="space-y-3 text-xs">
                  <div className="rounded-[12px] bg-surface border border-border px-3.5 py-3 space-y-1.5 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Start</span>
                      <span className="font-semibold text-ink">
                        {startSurahMeta?.name} {resolvedRange.startSurah}:{resolvedRange.startAyah}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">End</span>
                      <span className="font-semibold text-ink">
                        {endSurahMeta?.name} {resolvedRange.endSurah}:{resolvedRange.endAyah}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Pages Covered</span>
                      <span className="font-semibold text-ink">
                        p.{resolvedRange.startPage}–{resolvedRange.endPage} ({resolvedRange.pageCount})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Juz Range</span>
                      <span className="font-semibold text-ink">
                        Juz {resolvedRange.startJuz === resolvedRange.endJuz
                          ? resolvedRange.startJuz
                          : `${resolvedRange.startJuz}–${resolvedRange.endJuz}`}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-border/70">
                      <span className="text-ink-muted font-medium">Total Ayahs</span>
                      <span className="text-base font-bold text-primary">
                        {resolvedRange.totalAyahs}
                      </span>
                    </div>
                  </div>

                  {completesKhatm && (
                    <div className="rounded-[11px] bg-primary-soft border border-[#f0cec0] p-3 text-[11px] text-primary font-medium">
                      Submitting this entry completes <strong>Khatm #{seq.currentKhatmNumber}</strong>{' '}
                      and automatically starts Khatm #{seq.currentKhatmNumber + 1} at Surah 1:1.
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-[12px] bg-accent-danger-soft border border-[#ecc9c5] p-3 text-xs text-accent-danger">
                  {resolvedRange?.error ?? 'Please choose an ending position at or after your starting position.'}
                </div>
              )}

              {submitError && (
                <p className="text-xs text-accent-danger font-medium">{submitError}</p>
              )}

              <Button
                type="submit"
                fullWidth
                size="lg"
                disabled={!resolvedRange?.valid}
                isLoading={isSubmitting}
                leftIcon={<Send className="w-4 h-4" />}
              >
                {completesKhatm
                  ? `Complete Khatm #${seq.currentKhatmNumber}`
                  : editingRecord
                    ? 'Save & Recalculate'
                    : 'Record Recitation'}
              </Button>
            </Card>
          </div>
        </form>
      )}
    </div>
  );
}
