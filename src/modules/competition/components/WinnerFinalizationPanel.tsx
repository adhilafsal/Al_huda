import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  History,
  Lock,
  Scale,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../../components/ui';
import type { UserAccount } from '../../../types';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import { prizeAndRulesService } from '../services/prizeAndRulesService';
import type { CompetitionActor, CompetitionConfig } from '../types/competition';
import {
  PRIZE_TYPE_LABELS,
  TIE_BREAK_POLICY_LABELS,
  type CompetitionRulesConfig,
  type FinalizedCompetitionResults,
  type PrizeAndRulesAuditLog,
  type PrizeTier,
  type SpecialRecognitionAssignment,
  type TieGroup,
  type TieResolutionRecord,
} from '../types/prize';
import { calculateWinners } from '../utils/winnerEngine';

interface WinnerFinalizationPanelProps {
  competition: CompetitionConfig;
  rules: CompetitionRulesConfig;
  prizes: PrizeTier[];
  tieResolutions: TieResolutionRecord[];
  finalizedResults: FinalizedCompetitionResults | null;
  auditLogs: PrizeAndRulesAuditLog[];
  allStudents: UserAccount[];
  allRecords: RecitationRecord[];
  engine: QuranMetadataEngine | null;
  actor: CompetitionActor;
  onChanged: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function WinnerFinalizationPanel({
  competition,
  rules,
  prizes,
  tieResolutions,
  finalizedResults,
  auditLogs,
  allStudents,
  allRecords,
  engine,
  actor,
  onChanged,
  onError,
}: WinnerFinalizationPanelProps) {
  const [finalizeModalOpen, setFinalizeModalOpen] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  // Tie Resolution Modal
  const [activeTie, setActiveTie] = useState<TieGroup | null>(null);
  const [tieOrder, setTieOrder] = useState<string[]>([]);
  const [tieShared, setTieShared] = useState(true);
  const [tieNote, setTieNote] = useState('');

  // Special Recognition Assignments before finalizing
  const [specialAssignments, setSpecialAssignments] = useState<SpecialRecognitionAssignment[]>([]);
  const [srPrizeId, setSrPrizeId] = useState('');
  const [srStudentId, setSrStudentId] = useState('');
  const [srNote, setSrNote] = useState('');

  // Authorized Correction Modal
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [correctionReason, setCorrectionReason] = useState('');
  const [correcting, setCorrecting] = useState(false);

  const preview = useMemo(
    () =>
      calculateWinners({
        competition,
        rules,
        prizes,
        tieResolutions,
        allStudents,
        allRecords,
        engine: engine ?? undefined,
      }),
    [competition, rules, prizes, tieResolutions, allStudents, allRecords, engine],
  );

  const specialPrizes = useMemo(
    () => prizes.filter((p) => p.isSpecialRecognition && p.isActive),
    [prizes],
  );

  const displayedWinners = finalizedResults ? finalizedResults.winners : preview.winners;

  const openTieModal = (tie: TieGroup) => {
    setActiveTie(tie);
    setTieOrder(tie.resolutionOrder ? [...tie.resolutionOrder] : [...tie.studentIds]);
    setTieShared(tie.useSharedPosition);
    setTieNote(tie.resolutionNote ?? '');
  };

  const moveTieStudent = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= tieOrder.length) return;
    const copy = [...tieOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(next, 0, item);
    setTieOrder(copy);
  };

  const handleSaveTie = async () => {
    if (!activeTie) return;
    try {
      await prizeAndRulesService.saveTieResolution(
        {
          competitionId: competition.id,
          tieKey: activeTie.tieKey,
          orderedStudentIds: tieOrder,
          useSharedPosition: tieShared,
          note: tieNote,
        },
        actor,
      );
      setActiveTie(null);
      await onChanged('Tie resolution recorded in audit history.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to save tie resolution.');
    }
  };

  const addSpecialAward = () => {
    if (!srPrizeId || !srStudentId) return;
    const prize = specialPrizes.find((p) => p.id === srPrizeId);
    const stu = preview.winners.find((w) => w.studentId === srStudentId);
    if (!prize || !stu) return;
    setSpecialAssignments((prev) => [
      ...prev.filter((a) => !(a.prizeId === srPrizeId && a.studentId === srStudentId)),
      {
        prizeId: prize.id,
        prizeName: prize.name,
        studentId: stu.studentId,
        studentName: stu.studentName,
        note: srNote.trim() || undefined,
      },
    ]);
    setSrNote('');
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      await prizeAndRulesService.finalizeResults({
        competition,
        allStudents,
        allRecords,
        specialRecognitionAwards: specialAssignments,
        engine: engine ?? undefined,
        actor,
      });
      setFinalizeModalOpen(false);
      await onChanged(`Final results preserved and published in Admin for "${competition.name}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to finalize results.');
    } finally {
      setFinalizing(false);
    }
  };

  const handleCorrection = async () => {
    if (!correctionReason.trim()) {
      onError('A reason is required for any authorized result correction.');
      return;
    }
    setCorrecting(true);
    try {
      await prizeAndRulesService.correctFinalizedResults({
        competitionId: competition.id,
        reason: correctionReason,
        actor,
      });
      setCorrectionOpen(false);
      setCorrectionReason('');
      await onChanged('Authorized correction logged and snapshot updated.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to record correction.');
    } finally {
      setCorrecting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      {finalizedResults ? (
        <Card padding="sm" className="bg-surface-tinted border-[#ded8ca]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Lock className="h-4 w-4 text-primary" />
                <span className="text-sm font-bold text-ink">
                  Official Results Finalized (Admin Only)
                </span>
                <Badge variant="emerald">Snapshot Preserved</Badge>
                {finalizedResults.correctionCount > 0 && (
                  <Badge variant="amber">
                    Corrections: {finalizedResults.correctionCount}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-ink-secondary">
                Finalized by <strong>{finalizedResults.finalizedByActorName}</strong> on{' '}
                {new Date(finalizedResults.finalizedAt).toLocaleString()} · Policy:{' '}
                {TIE_BREAK_POLICY_LABELS[finalizedResults.tieBreakPolicy]}
              </p>
              {finalizedResults.lastCorrectionNote && (
                <p className="text-xs text-ink-muted">
                  Latest correction: {finalizedResults.lastCorrectionNote}
                </p>
              )}
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Edit3 className="h-3.5 w-3.5" />}
              onClick={() => setCorrectionOpen(true)}
            >
              Authorized Correction
            </Button>
          </div>
        </Card>
      ) : (
        <Card padding="sm" className="bg-surface border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-ink">
                Live Winner Preview — {competition.name}
              </div>
              <div className="text-xs text-ink-muted">
                Active Policy: {TIE_BREAK_POLICY_LABELS[rules.tieBreakPolicy]} ·{' '}
                {preview.tieGroups.length} tie group(s) detected
                {preview.unresolvedTiesCount > 0
                  ? ` (${preview.unresolvedTiesCount} awaiting admin review)`
                  : ''}
              </div>
            </div>
            <Button
              variant="primary"
              disabled={preview.unresolvedTiesCount > 0}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
              onClick={() => setFinalizeModalOpen(true)}
            >
              Finalize Results
            </Button>
          </div>
        </Card>
      )}

      {/* Tie Review Section (pre-finalization) */}
      {!finalizedResults && preview.tieGroups.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Scale className="h-4 w-4 text-accent-amber" />
                Detected Ties ({preview.tieGroups.length})
              </CardTitle>
              <CardDescription>
                Students with identical results never silently receive different ranks. Keep shared
                position or record an audited administrator resolution.
              </CardDescription>
            </div>
          </CardHeader>

          <div className="space-y-3">
            {preview.tieGroups.map((tie) => (
              <div
                key={tie.tieKey}
                className="rounded-[12px] border border-border bg-surface-inset p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">Rank #{tie.sharedRank} Tie</span>
                    <Badge variant={tie.isResolved ? 'emerald' : 'amber'}>
                      {tie.isResolved ? 'Reviewed' : 'Review Needed'}
                    </Badge>
                    <span className="text-ink-muted tabular-nums">
                      {tie.completedKhatms} Khatm(s) · {tie.partialAyahs} partial ayahs
                    </span>
                  </div>
                  <div className="text-ink-secondary">{tie.studentNames.join(', ')}</div>
                  {tie.resolutionNote && (
                    <div className="text-[11px] text-ink-muted">Note: {tie.resolutionNote}</div>
                  )}
                </div>
                <Button variant="secondary" size="sm" onClick={() => openTieModal(tie)}>
                  Review Tie
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Winners Table */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Trophy className="h-4 w-4 text-primary" />
              {finalizedResults ? 'Final Official Rankings (Private)' : 'Calculated Winner Preview (Private)'}
            </CardTitle>
            <CardDescription>
              Strictly derived from sequential Khatms (Phase 5 engine). Partial progress never
              counts as an additional completed Khatm. Students cannot access this table.
            </CardDescription>
          </div>
          <Badge variant="emerald">Admin Only</Badge>
        </CardHeader>

        {displayedWinners.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            No eligible students match this competition&apos;s participation criteria.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Rank</th>
                  <th className="py-2 pr-3 font-semibold">Student</th>
                  <th className="py-2 pr-3 font-semibold">Group</th>
                  <th className="py-2 pr-3 font-semibold text-right">Completed Khatms</th>
                  <th className="py-2 pr-3 font-semibold text-right">Partial (Secondary)</th>
                  <th className="py-2 pr-3 font-semibold">Eligibility</th>
                  <th className="py-2 font-semibold">Assigned Prize</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayedWinners.map((w) => (
                  <tr key={w.studentId}>
                    <td className="py-2.5 pr-3 font-bold tabular-nums whitespace-nowrap">
                      #{w.displayRank}{' '}
                      {w.isTied && (
                        <Badge variant="amber" className="ml-1">
                          Tied
                        </Badge>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-ink">{w.studentName}</div>
                      <div className="text-ink-muted">@{w.username}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-ink-secondary">{w.groupName}</td>
                    <td className="py-2.5 pr-3 text-right font-bold text-primary tabular-nums">
                      {w.completedKhatms}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-ink-secondary tabular-nums">
                      {w.partialPercent}% ({w.partialAyahs} ayahs)
                    </td>
                    <td className="py-2.5 pr-3">
                      {w.eligibleForPrize ? (
                        <Badge variant="emerald">Eligible</Badge>
                      ) : (
                        <span className="text-ink-muted" title={w.ineligibilityReason}>
                          <Badge variant="neutral">Ineligible</Badge>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5">
                      {w.assignedPrize ? (
                        <div>
                          <div className="font-semibold text-ink">{w.assignedPrize.name}</div>
                          <div className="text-[11px] text-ink-muted">
                            {PRIZE_TYPE_LABELS[w.assignedPrize.prizeType]}
                            {w.assignedPrize.prizeValue ? ` · ${w.assignedPrize.prizeValue}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Special Recognition Nomination */}
      {rules.allowSpecialRecognition && specialPrizes.length > 0 && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent-amber" />
                Special Recognition Awards
              </CardTitle>
              <CardDescription>
                Awarded separately and never alter official competition rankings.
              </CardDescription>
            </div>
          </CardHeader>

          {!finalizedResults && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-4">
              <Select
                label="Award"
                value={srPrizeId}
                onChange={(e) => setSrPrizeId(e.target.value)}
                placeholder="Choose award"
                options={specialPrizes.map((p) => ({ value: p.id, label: p.name }))}
              />
              <Select
                label="Student"
                value={srStudentId}
                onChange={(e) => setSrStudentId(e.target.value)}
                placeholder="Choose student"
                options={preview.winners.map((w) => ({
                  value: w.studentId,
                  label: `${w.studentName} (@${w.username})`,
                }))}
              />
              <Input
                label="Note (optional)"
                value={srNote}
                onChange={(e) => setSrNote(e.target.value)}
                placeholder="e.g., Daily Fajr consistency"
              />
              <div className="flex items-end">
                <Button variant="secondary" className="w-full" onClick={addSpecialAward}>
                  Assign Award
                </Button>
              </div>
            </div>
          )}

          {(finalizedResults?.specialRecognitionAwards ?? specialAssignments).length === 0 ? (
            <p className="text-xs text-ink-muted">No special recognition recipients assigned.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(finalizedResults?.specialRecognitionAwards ?? specialAssignments).map((a) => (
                <Badge key={`${a.prizeId}-${a.studentId}`} variant="amber">
                  {a.prizeName}: {a.studentName}
                  {a.note ? ` (${a.note})` : ''}
                </Badge>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Audit History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4 text-ink-muted" />
            Prizes, Rules & Results Audit Log
          </CardTitle>
        </CardHeader>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-ink-muted">No prize or rule changes logged yet.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {auditLogs.map((log) => (
              <li key={log.id} className="py-2.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="sage">{log.action.replace(/_/g, ' ')}</Badge>
                    <span className="font-semibold text-ink">{log.targetName}</span>
                    <span className="text-ink-muted">by {log.actorName}</span>
                  </div>
                  <span className="text-ink-muted tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                {log.newValues && <p className="text-ink-secondary">{log.newValues}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Tie Resolution Modal */}
      {activeTie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">
              Review Tie — Rank #{activeTie.sharedRank}
            </h3>
            <p className="text-xs text-ink-secondary">
              {activeTie.completedKhatms} Khatm(s) · {activeTie.partialAyahs} partial ayahs
            </p>
            <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={tieShared}
                onChange={(e) => setTieShared(e.target.checked)}
                className="accent-primary"
              />
              <span>Keep shared position (recommended for identical results)</span>
            </label>

            {!tieShared && (
              <div className="space-y-2 rounded-[12px] border border-border bg-surface-inset p-3">
                <div className="text-xs font-semibold text-ink">Manual Admin Order</div>
                {tieOrder.map((sid, idx) => {
                  const sIdx = activeTie.studentIds.indexOf(sid);
                  const sName = sIdx >= 0 ? activeTie.studentNames[sIdx] : sid;
                  return (
                    <div
                      key={sid}
                      className="flex items-center justify-between bg-surface rounded-[8px] px-3 py-1.5 text-xs border border-border"
                    >
                      <span className="font-medium text-ink">
                        #{activeTie.sharedRank + idx} {sName}
                      </span>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === 0}
                          onClick={() => moveTieStudent(idx, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={idx === tieOrder.length - 1}
                          onClick={() => moveTieStudent(idx, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <Input
              label={tieShared ? 'Note (optional)' : 'Justification Note (required)'}
              required={!tieShared}
              value={tieNote}
              onChange={(e) => setTieNote(e.target.value)}
              placeholder="Document review rationale for the audit log"
            />

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setActiveTie(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void handleSaveTie()}>
                Save Resolution
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Finalize Confirmation Modal */}
      {finalizeModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <AlertTriangle className="h-5 w-5 text-accent-amber" />
              <h3 className="text-base font-bold">Finalize Official Results?</h3>
            </div>
            <p className="text-sm text-ink-secondary">
              This preserves an immutable snapshot for <strong>{competition.name}</strong> (
              {preview.participantCount} participant(s), {preview.totalCompletedKhatms} total Khatms)
              visible only to authorized administrators. Future changes require an authorized
              correction with a documented reason.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                onClick={() => setFinalizeModalOpen(false)}
                disabled={finalizing}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleFinalize()}
                disabled={finalizing}
              >
                {finalizing ? 'Finalizing...' : 'Finalize & Publish'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Authorized Correction Modal */}
      {correctionOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Record Authorized Correction</h3>
            <p className="text-xs text-ink-secondary">
              This increments the correction count and permanently logs your identity, timestamp,
              and reason in the audit trail.
            </p>
            <Input
              label="Correction Reason"
              required
              value={correctionReason}
              onChange={(e) => setCorrectionReason(e.target.value)}
              placeholder="Explain why this finalized result is being corrected"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                onClick={() => setCorrectionOpen(false)}
                disabled={correcting}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleCorrection()}
                disabled={correcting}
              >
                {correcting ? 'Recording...' : 'Save Correction'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
