import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Edit3,
  Flag,
  History,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge, Button } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { getSurahByNumber } from '../../../data/surahs';
import type {
  OverlapAnalysis,
  RecitationAuditLog,
  RecitationFlag,
  RecitationRecord,
} from '../types';
import { formatRecitationTime, REFERENCE_METHOD_LABELS } from '../types';
import { FlagBadge } from './StatusBadge';

export interface RecordDetailModalProps {
  record: RecitationRecord;
  auditLogs: RecitationAuditLog[];
  overlap?: OverlapAnalysis;
  mode: 'student' | 'admin';
  onClose: () => void;
  onAdminSetFlag?: (flag: RecitationFlag, reason: string) => Promise<void>;
  onEditRecord?: (record: RecitationRecord) => void;
  onDeleteRecord?: (record: RecitationRecord, reason?: string) => Promise<void>;
  onViewStudentHistory?: (studentId: string) => void;
}

function formatSurahRef(surahNum: number, ayahNum: number): string {
  const s = getSurahByNumber(surahNum);
  return `${s?.name ?? `Surah ${surahNum}`} (${surahNum}:${ayahNum})`;
}

export function RecordDetailModal({
  record,
  auditLogs,
  overlap,
  mode,
  onClose,
  onAdminSetFlag,
  onEditRecord,
  onDeleteRecord,
  onViewStudentHistory,
}: RecordDetailModalProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setReason('');
    setError('');
  }, [record.id]);

  const handleFlagChange = async (nextFlag: RecitationFlag) => {
    if (!onAdminSetFlag) return;
    if ((nextFlag === 'flagged' || nextFlag === 'excluded') && !reason.trim()) {
      setError('Please enter a brief reason before flagging or excluding this record.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onAdminSetFlag(nextFlag, reason.trim());
      setReason('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update flag.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!onDeleteRecord) return;
    setSubmitting(true);
    setError('');
    try {
      await onDeleteRecord(record, reason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#121514]/45 backdrop-blur-[2px] p-3 sm:p-4 animate-backdrop-enter"
      role="dialog"
      aria-modal="true"
      aria-label={`Record ${record.id} details`}
      onClick={onClose}
    >
      <div
        className="bg-surface border border-border rounded-[20px] dropdown-shadow w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-border/80">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">{record.id}</h2>
              <FlagBadge flag={record.flag} />
              {record.source === 'quran_reader' && <Badge variant="sage">From Reader</Badge>}
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              {record.studentName ?? record.studentId}
              {record.username ? ` (@${record.username})` : ''} · Recorded{' '}
              {new Date(record.createdAt).toLocaleString()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover hover:text-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Canonical Range Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-[12px] bg-surface-inset border border-border/70 p-3.5">
              <div className="text-[11px] font-medium text-ink-muted">Canonical Quran Range</div>
              <div className="text-sm font-semibold text-ink mt-1">
                {formatSurahRef(record.startSurah, record.startAyah)}
              </div>
              <div className="text-xs text-ink-secondary mt-0.5">
                → {formatSurahRef(record.endSurah, record.endAyah)}
              </div>
            </div>

            <div className="rounded-[12px] bg-surface-inset border border-border/70 p-3.5">
              <div className="text-[11px] font-medium text-ink-muted">Session Details</div>
              <div className="text-sm font-semibold text-ink mt-1 tabular-nums">
                {record.date} · {formatRecitationTime(record)}
              </div>
              <div className="text-xs text-ink-secondary mt-0.5">
                Method: {REFERENCE_METHOD_LABELS[record.referenceMethod]}
              </div>
            </div>

            <div className="rounded-[12px] bg-surface-inset border border-border/70 p-3.5">
              <div className="text-[11px] font-medium text-ink-muted">Madani Mushaf Coordinates</div>
              <div className="text-sm font-semibold text-ink mt-1 tabular-nums">
                Page{' '}
                {record.startPage === record.endPage
                  ? record.startPage
                  : `${record.startPage}–${record.endPage}`}
                {' · '}Juz{' '}
                {record.startJuz === record.endJuz
                  ? record.startJuz
                  : `${record.startJuz}–${record.endJuz}`}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5 tabular-nums">
                Global Ayah #{record.startPosition} → #{record.endPosition}
              </div>
            </div>

            <div className="rounded-[12px] bg-surface-tinted border border-[#e3dccb] p-3.5">
              <div className="text-[11px] font-medium text-ink-secondary">Reading Volume</div>
              <div className="text-xl font-bold text-primary mt-0.5 tabular-nums">
                {record.totalAyahs} {record.totalAyahs === 1 ? 'ayah' : 'ayahs'}
              </div>
              <div className="text-[11px] text-ink-muted mt-0.5">
                {record.flag === 'excluded'
                  ? 'Excluded from official calculations'
                  : 'Counted in unique Quran coverage'}
              </div>
            </div>
          </div>

          {/* Overlap Notice */}
          {overlap?.hasOverlap && (
            <div className="flex items-start gap-2.5 rounded-[12px] bg-accent-amber-soft border border-[#e6d2a2] px-3.5 py-2.5 text-xs text-[#8f5b29]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">
                  {overlap.isExactDuplicate
                    ? 'Repeated exact range:'
                    : 'Overlaps existing record(s):'}
                </span>{' '}
                {overlap.overlappingAyahs} ayahs overlap with{' '}
                {overlap.overlappingRecordIds.join(', ')}. Repeated ayahs are saved but never
                double-counted in unique coverage ({overlap.newUniqueAyahs} new unique ayahs).
              </div>
            </div>
          )}

          {/* Notes & Admin Flag Reason */}
          {record.notes && (
            <div className="rounded-[12px] border border-border/80 px-4 py-3">
              <div className="text-[11px] font-semibold text-ink-muted mb-1">Student Notes</div>
              <p className="text-xs text-ink-secondary leading-relaxed">{record.notes}</p>
            </div>
          )}

          {record.flagReason && (
            <div className="rounded-[12px] bg-[#f8ede9] border border-[#ebd2c9] px-4 py-3">
              <div className="text-[11px] font-semibold text-[#9a4d36] mb-1">
                Admin Note ({record.flag}) {record.flaggedBy ? `· ${record.flaggedBy}` : ''}
              </div>
              <p className="text-xs text-[#6d3727] leading-relaxed">{record.flagReason}</p>
            </div>
          )}

          {/* Admin Exception Controls (NO approval workflow!) */}
          {mode === 'admin' && isAdmin && onAdminSetFlag && (
            <div className="rounded-[14px] bg-surface-inset border border-border p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  <ShieldAlert className="w-4 h-4 text-primary" />
                  <span>Exception Controls & Corrections</span>
                </div>
                {onViewStudentHistory && (
                  <button
                    type="button"
                    onClick={() => onViewStudentHistory(record.studentId)}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                  >
                    View Student History
                  </button>
                )}
              </div>

              <p className="text-[11px] text-ink-muted">
                Flagged records remain counted. Only explicit exclusion removes a record from
                official progress calculations.
              </p>

              <textarea
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Reason / note (required when flagging or excluding)…"
                rows={2}
                className="w-full rounded-[10px] border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
              />

              {error && <p className="text-xs text-accent-danger font-medium">{error}</p>}

              <div className="flex flex-wrap items-center gap-2">
                {record.flag !== 'normal' && (
                  <Button
                    size="sm"
                    variant="primary"
                    isLoading={submitting}
                    leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                    onClick={() => void handleFlagChange('normal')}
                  >
                    Restore Normal
                  </Button>
                )}
                {record.flag !== 'flagged' && (
                  <Button
                    size="sm"
                    variant="secondary"
                    isLoading={submitting}
                    leftIcon={<Flag className="w-3.5 h-3.5" />}
                    onClick={() => void handleFlagChange('flagged')}
                  >
                    Flag Record
                  </Button>
                )}
                {record.flag !== 'excluded' && (
                  <Button
                    size="sm"
                    variant="danger"
                    isLoading={submitting}
                    leftIcon={<Ban className="w-3.5 h-3.5" />}
                    onClick={() => void handleFlagChange('excluded')}
                  >
                    Exclude from Progress
                  </Button>
                )}
                {onEditRecord && (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                    onClick={() => onEditRecord(record)}
                  >
                    Correct Range
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Student Edit / Delete Actions */}
          {mode === 'student' && record.flag !== 'excluded' && (
            <div className="flex flex-wrap items-center gap-2">
              {onEditRecord && (
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                  onClick={() => onEditRecord(record)}
                >
                  Edit Record
                </Button>
              )}
              {onDeleteRecord && (
                <Button
                  size="sm"
                  variant="danger"
                  isLoading={submitting}
                  leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => void handleDelete()}
                >
                  Delete Record
                </Button>
              )}
            </div>
          )}

          {mode === 'student' && record.flag === 'excluded' && (
            <div className="rounded-[12px] bg-surface-inset border border-border px-4 py-3 text-xs text-ink-secondary">
              This record was excluded by an administrator and does not count toward your official
              progress. Contact an administrator if you believe this was in error.
            </div>
          )}

          {/* Immutable Audit History */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-ink">
              <History className="w-3.5 h-3.5 text-ink-muted" />
              <span>Audit History ({auditLogs.length})</span>
            </div>
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-[11px] bg-surface-inset border border-border/60 px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-ink capitalize">
                      <span>{log.action}</span>
                      {log.newFlag && <FlagBadge flag={log.newFlag} />}
                    </div>
                    <span className="text-[10.5px] text-ink-muted tabular-nums">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-secondary">
                    By <strong>{log.actorName ?? log.actorId}</strong>
                    {log.reason ? ` — ${log.reason}` : ''}
                  </div>
                  {(log.previousSummary || log.newSummary) && (
                    <div className="text-[10.5px] text-ink-muted tabular-nums">
                      {log.previousSummary ? `Previous: ${log.previousSummary}` : ''}
                      {log.previousSummary && log.newSummary ? ' → ' : ''}
                      {log.newSummary ? `Now: ${log.newSummary}` : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
