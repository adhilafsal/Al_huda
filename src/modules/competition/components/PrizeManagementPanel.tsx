import {
  ArrowDown,
  ArrowUp,
  Award,
  Edit3,
  Gift,
  Lock,
  Medal,
  Plus,
  Power,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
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
} from '../../../components/ui';
import { prizeAndRulesService } from '../services/prizeAndRulesService';
import type { CompetitionActor, CompetitionConfig } from '../types/competition';
import {
  PRIZE_TYPE_LABELS,
  WINNER_CATEGORY_LABELS,
  type PrizeTier,
  type PrizeType,
  type WinnerCategory,
} from '../types/prize';

interface PrizeManagementPanelProps {
  competition: CompetitionConfig;
  allCompetitions: CompetitionConfig[];
  prizes: PrizeTier[];
  isFinalized: boolean;
  actor: CompetitionActor;
  onChanged: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

function getPrizeIcon(prizeType: PrizeType, position: number, isSpecial: boolean) {
  if (isSpecial || prizeType === 'special_recognition') return <Sparkles className="h-5 w-5" />;
  if (prizeType === 'trophy' || position === 1) return <Trophy className="h-5 w-5" />;
  if (prizeType === 'gift') return <Gift className="h-5 w-5" />;
  if (prizeType === 'certificate') return <Medal className="h-5 w-5" />;
  return <Award className="h-5 w-5" />;
}

export function PrizeManagementPanel({
  competition,
  allCompetitions,
  prizes,
  isFinalized,
  actor,
  onChanged,
  onError,
}: PrizeManagementPanelProps) {
  const isLocked =
    isFinalized || competition.status === 'completed' || competition.status === 'archived';

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PrizeTier | null>(null);
  const [name, setName] = useState('');
  const [position, setPosition] = useState('1');
  const [winnerCategory, setWinnerCategory] = useState<WinnerCategory>('overall_champion');
  const [prizeType, setPrizeType] = useState<PrizeType>('trophy');
  const [prizeValue, setPrizeValue] = useState('');
  const [description, setDescription] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [isSpecial, setIsSpecial] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PrizeTier | null>(null);
  const [reassignTarget, setReassignTarget] = useState<{
    prize: PrizeTier;
    targetCompId: string;
  } | null>(null);

  const rankingPrizes = useMemo(
    () => prizes.filter((p) => !p.isSpecialRecognition).sort((a, b) => a.position - b.position),
    [prizes],
  );
  const specialPrizes = useMemo(
    () => prizes.filter((p) => p.isSpecialRecognition).sort((a, b) => a.position - b.position),
    [prizes],
  );
  const activePreviewPrizes = useMemo(() => prizes.filter((p) => p.isActive), [prizes]);

  const otherCompetitions = useMemo(
    () =>
      allCompetitions.filter(
        (c) => c.id !== competition.id && c.status !== 'completed' && c.status !== 'archived',
      ),
    [allCompetitions, competition.id],
  );

  const openCreate = (specialDefault = false) => {
    setEditing(null);
    const nextPos = specialDefault ? prizes.length + 1 : rankingPrizes.length + 1;
    setName('');
    setPosition(String(nextPos));
    setWinnerCategory(
      specialDefault
        ? 'special_recognition'
        : nextPos === 1
          ? 'overall_champion'
          : nextPos === 2
            ? 'second_position'
            : nextPos === 3
              ? 'third_position'
              : 'ranking_prize',
    );
    setPrizeType(specialDefault ? 'special_recognition' : nextPos === 1 ? 'trophy' : 'certificate');
    setPrizeValue('');
    setDescription('');
    setEligibility('Active Darul Hasanath student in good standing.');
    setIsSpecial(specialDefault);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (p: PrizeTier) => {
    setEditing(p);
    setName(p.name);
    setPosition(String(p.position));
    setWinnerCategory(p.winnerCategory);
    setPrizeType(p.prizeType);
    setPrizeValue(p.prizeValue ?? '');
    setDescription(p.description);
    setEligibility(p.eligibilityRequirements);
    setIsSpecial(p.isSpecialRecognition);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const posNum = Number(position);
    if (!name.trim()) {
      setFormError('Prize name is required.');
      return;
    }
    if (!Number.isInteger(posNum) || posNum < 1) {
      setFormError('Position must be a positive whole number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        position: posNum,
        winnerCategory,
        prizeType,
        prizeValue: prizeValue.trim() || undefined,
        description: description.trim(),
        eligibilityRequirements: eligibility.trim(),
        isSpecialRecognition: isSpecial || winnerCategory === 'special_recognition',
      };
      if (editing) {
        await prizeAndRulesService.updatePrize(editing.id, payload, actor);
        setFormOpen(false);
        await onChanged(`Updated prize "${payload.name}".`);
      } else {
        await prizeAndRulesService.createPrize(
          { ...payload, competitionId: competition.id, isActive: true },
          actor,
        );
        setFormOpen(false);
        await onChanged(`Added prize "${payload.name}".`);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save prize.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (p: PrizeTier) => {
    try {
      await prizeAndRulesService.togglePrizeActive(p.id, !p.isActive, actor);
      await onChanged(`"${p.name}" ${!p.isActive ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to toggle prize.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await prizeAndRulesService.deletePrize(deleteTarget.id, actor);
      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      await onChanged(`Deleted prize "${deletedName}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete prize.');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= rankingPrizes.length) return;
    const reordered = [...rankingPrizes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    try {
      await prizeAndRulesService.reorderPrizes(
        competition.id,
        reordered.map((r) => r.id),
        actor,
      );
      await onChanged('Prize positions reordered.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reorder prizes.');
    }
  };

  const handleReassign = async () => {
    if (!reassignTarget) return;
    try {
      await prizeAndRulesService.assignPrizeToCompetition(
        reassignTarget.prize.id,
        reassignTarget.targetCompId,
        actor,
      );
      const pname = reassignTarget.prize.name;
      setReassignTarget(null);
      await onChanged(`Reassigned "${pname}" to selected competition.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to reassign prize.');
    }
  };

  return (
    <div className="space-y-6">
      {isLocked && (
        <Card padding="sm" className="bg-surface-inset border-border">
          <div className="flex items-center gap-2 text-xs text-ink-secondary">
            <Lock className="h-4 w-4 text-ink-muted shrink-0" />
            <span>
              Prize configuration is locked because this competition is{' '}
              <strong>{isFinalized ? 'finalized' : competition.status}</strong>.
            </span>
          </div>
        </Card>
      )}

      {/* Visual Prize Preview */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-primary" />
              Darul Hasanath Prize Preview
            </CardTitle>
            <CardDescription>
              Visual overview of active prizes configured for {competition.name}. No monetary
              amounts are hardcoded.
            </CardDescription>
          </div>
          {!isLocked && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => openCreate(true)}
              >
                Add Special Award
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => openCreate(false)}
              >
                Add Ranking Prize
              </Button>
            </div>
          )}
        </CardHeader>

        {activePreviewPrizes.length === 0 ? (
          <EmptyState
            icon={<Award className="h-6 w-6" />}
            title="No active prizes configured"
            description="Add ranking prizes or special recognition awards for this Darul Hasanath competition."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {activePreviewPrizes.map((p) => {
              const isTop = !p.isSpecialRecognition && p.position === 1;
              return (
                <div
                  key={p.id}
                  className={[
                    'rounded-[18px] border p-5 flex flex-col gap-3 transition-shadow',
                    isTop
                      ? 'bg-surface-tinted border-[#c7dfd0] card-shadow'
                      : p.isSpecialRecognition
                        ? 'bg-[#f8faf7] border-border'
                        : 'bg-surface border-border card-shadow',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={[
                        'w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0',
                        isTop
                          ? 'bg-primary text-white'
                          : p.isSpecialRecognition
                            ? 'bg-accent-amber-soft text-accent-amber'
                            : 'bg-primary-soft text-primary',
                      ].join(' ')}
                    >
                      {getPrizeIcon(p.prizeType, p.position, p.isSpecialRecognition)}
                    </div>
                    <Badge variant={p.isSpecialRecognition ? 'amber' : isTop ? 'emerald' : 'sage'}>
                      {p.isSpecialRecognition ? 'Special Award' : `Position #${p.position}`}
                    </Badge>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-ink">{p.name}</h3>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <Badge variant="neutral">{PRIZE_TYPE_LABELS[p.prizeType]}</Badge>
                      <span className="text-[11px] text-ink-muted">
                        {WINNER_CATEGORY_LABELS[p.winnerCategory]}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-ink-secondary leading-relaxed flex-1">
                    {p.description || 'No description provided.'}
                  </p>

                  {p.prizeValue && (
                    <div className="rounded-[10px] bg-surface border border-border px-3 py-2 text-xs">
                      <span className="text-ink-muted">Configured Value: </span>
                      <span className="font-semibold text-ink">{p.prizeValue}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Manage Ranking Prizes */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">Ranking Prize Tiers</CardTitle>
            <CardDescription>
              Assigned strictly according to official sequential Khatm ranking.
            </CardDescription>
          </div>
          <Badge variant="emerald">{rankingPrizes.length} configured</Badge>
        </CardHeader>

        {rankingPrizes.length === 0 ? (
          <p className="text-xs text-ink-muted py-4 text-center">No ranking prizes added yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {rankingPrizes.map((p, idx) => (
              <div
                key={p.id}
                className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-[9px] bg-primary-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                    #{p.position}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{p.name}</span>
                      <Badge variant="neutral">{PRIZE_TYPE_LABELS[p.prizeType]}</Badge>
                      <Badge variant={p.isActive ? 'emerald' : 'neutral'}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {WINNER_CATEGORY_LABELS[p.winnerCategory]}
                      {p.prizeValue ? ` · Value: ${p.prizeValue}` : ''}
                    </p>
                  </div>
                </div>

                {!isLocked && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      aria-label={`Move ${p.name} up`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={idx === rankingPrizes.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      aria-label={`Move ${p.name} down`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleToggle(p)}
                      leftIcon={<Power className="h-3.5 w-3.5" />}
                    >
                      {p.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(p)}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>
                    {otherCompetitions.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setReassignTarget({ prize: p, targetCompId: otherCompetitions[0].id })
                        }
                      >
                        Move
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(p)}
                      className="text-accent-danger hover:bg-accent-danger-soft"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Special Recognition Awards */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="text-base">Special Recognition Awards</CardTitle>
            <CardDescription>
              Honors consistency or effort without ever altering official competition rankings.
            </CardDescription>
          </div>
          <Badge variant="amber">{specialPrizes.length} configured</Badge>
        </CardHeader>

        {specialPrizes.length === 0 ? (
          <p className="text-xs text-ink-muted py-4 text-center">
            No special recognition awards added yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {specialPrizes.map((p) => (
              <div
                key={p.id}
                className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{p.name}</span>
                    <Badge variant="amber">{PRIZE_TYPE_LABELS[p.prizeType]}</Badge>
                    <Badge variant={p.isActive ? 'emerald' : 'neutral'}>
                      {p.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-ink-muted mt-0.5">{p.description}</p>
                </div>

                {!isLocked && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <Button variant="ghost" size="sm" onClick={() => void handleToggle(p)}>
                      {p.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => openEdit(p)}
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(p)}
                      className="text-accent-danger hover:bg-accent-danger-soft"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Create / Edit Prize Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="text-lg font-bold text-ink">
                {editing ? 'Edit Prize Tier' : 'Add Prize Tier'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-[8px] text-ink-muted hover:text-ink hover:bg-surface-inset"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-[10px] border border-[#ecc9c5] bg-accent-danger-soft px-3 py-2 text-xs font-medium text-accent-danger">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <Input
                label="Prize Name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., First Prize"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Input
                  label="Position / Rank"
                  type="number"
                  required
                  min={1}
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                />
                <Select
                  label="Prize Type"
                  value={prizeType}
                  onChange={(e) => setPrizeType(e.target.value as PrizeType)}
                  options={Object.entries(PRIZE_TYPE_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                />
              </div>
              <Select
                label="Winner Category"
                value={winnerCategory}
                onChange={(e) => {
                  const val = e.target.value as WinnerCategory;
                  setWinnerCategory(val);
                  if (val === 'special_recognition') setIsSpecial(true);
                }}
                options={Object.entries(WINNER_CATEGORY_LABELS).map(([value, label]) => ({
                  value,
                  label,
                }))}
              />
              <Input
                label="Prize Value (optional)"
                value={prizeValue}
                onChange={(e) => setPrizeValue(e.target.value)}
                placeholder="Administrator-defined description or value (optional)"
              />
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-ink-secondary">Description</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-[10px] border border-border-strong bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:border-primary"
                />
              </div>
              <Input
                label="Eligibility Requirements"
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
              />
              <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSpecial || winnerCategory === 'special_recognition'}
                  onChange={(e) => setIsSpecial(e.target.checked)}
                  className="accent-primary"
                />
                <span>Special recognition award (does not alter official ranking)</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-border">
                <Button variant="secondary" type="button" onClick={() => setFormOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Prize'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Delete Prize Tier?</h3>
            <p className="text-sm text-ink-secondary">
              Remove <strong>{deleteTarget.name}</strong> from {competition.name}? This action is
              recorded in the audit log.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={() => void handleDelete()}>
                Delete Prize
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reassign Prize Modal */}
      {reassignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Assign Prize to Competition</h3>
            <p className="text-xs text-ink-secondary">
              Move <strong>{reassignTarget.prize.name}</strong> to another Darul Hasanath
              competition.
            </p>
            <Select
              label="Target Competition"
              value={reassignTarget.targetCompId}
              onChange={(e) =>
                setReassignTarget({ ...reassignTarget, targetCompId: e.target.value })
              }
              options={otherCompetitions.map((c) => ({ value: c.id, label: c.name }))}
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setReassignTarget(null)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void handleReassign()}>
                Move Prize
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
