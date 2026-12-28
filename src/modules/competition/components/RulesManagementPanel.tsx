import { CheckCircle2, ClipboardList, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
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
import { prizeAndRulesService } from '../services/prizeAndRulesService';
import type { CompetitionActor, CompetitionConfig } from '../types/competition';
import {
  TIE_BREAK_POLICY_DESCRIPTIONS,
  TIE_BREAK_POLICY_LABELS,
  type CompetitionRulesConfig,
  type PrizeTier,
  type TieBreakPolicy,
} from '../types/prize';
import { buildPreActivationRulesSummary } from '../utils/winnerEngine';

interface RulesManagementPanelProps {
  competition: CompetitionConfig;
  rules: CompetitionRulesConfig;
  prizes: PrizeTier[];
  actor: CompetitionActor;
  onSaved: (message: string) => Promise<void>;
  onError: (message: string) => void;
}

export function RulesManagementPanel({
  competition,
  rules,
  prizes,
  actor,
  onSaved,
  onError,
}: RulesManagementPanelProps) {
  const [tieBreakPolicy, setTieBreakPolicy] = useState<TieBreakPolicy>(rules.tieBreakPolicy);
  const [prizeEligibilityRule, setPrizeEligibilityRule] = useState(rules.prizeEligibilityRule);
  const [minKhatms, setMinKhatms] = useState(
    String(rules.requireMinCompletedKhatmsForPrize ?? 0),
  );
  const [finalizationConditions, setFinalizationConditions] = useState(
    rules.finalizationConditions,
  );
  const [allowSpecialRecognition, setAllowSpecialRecognition] = useState(
    rules.allowSpecialRecognition,
  );
  const [rulesNotes, setRulesNotes] = useState(rules.rulesNotes ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTieBreakPolicy(rules.tieBreakPolicy);
    setPrizeEligibilityRule(rules.prizeEligibilityRule);
    setMinKhatms(String(rules.requireMinCompletedKhatmsForPrize ?? 0));
    setFinalizationConditions(rules.finalizationConditions);
    setAllowSpecialRecognition(rules.allowSpecialRecognition);
    setRulesNotes(rules.rulesNotes ?? '');
  }, [rules]);

  const draftRules = useMemo<CompetitionRulesConfig>(
    () => ({
      ...rules,
      tieBreakPolicy,
      prizeEligibilityRule,
      requireMinCompletedKhatmsForPrize: Math.max(0, Number(minKhatms) || 0),
      finalizationConditions,
      allowSpecialRecognition,
      rulesNotes,
    }),
    [
      rules,
      tieBreakPolicy,
      prizeEligibilityRule,
      minKhatms,
      finalizationConditions,
      allowSpecialRecognition,
      rulesNotes,
    ],
  );

  const summaryItems = useMemo(
    () => buildPreActivationRulesSummary(competition, draftRules, prizes),
    [competition, draftRules, prizes],
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const parsedMin = Number(minKhatms);
    if (!Number.isInteger(parsedMin) || parsedMin < 0) {
      onError('Minimum completed Khatms requirement must be 0 or a positive integer.');
      return;
    }
    setSaving(true);
    try {
      await prizeAndRulesService.saveRulesConfig(
        competition.id,
        {
          tieBreakPolicy,
          prizeEligibilityRule,
          requireMinCompletedKhatmsForPrize: parsedMin,
          finalizationConditions,
          allowSpecialRecognition,
          rulesNotes,
        },
        actor,
      );
      await onSaved('Competition rules and tie-breaking policy saved.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save rules.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Editable Policy Form */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Competition Rules & Tie-Breaking Policy
            </CardTitle>
            <CardDescription>
              Configure official ranking tie handling, prize eligibility, and result finalization
              conditions. Sequential Quran validation remains mandatory and cannot be overridden.
            </CardDescription>
          </div>
        </CardHeader>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-2">
            <Select
              label="Tie-Breaking Policy"
              value={tieBreakPolicy}
              onChange={(e) => setTieBreakPolicy(e.target.value as TieBreakPolicy)}
              options={Object.entries(TIE_BREAK_POLICY_LABELS).map(([value, label]) => ({
                value,
                label,
              }))}
            />
            <p className="text-xs text-ink-muted bg-surface-inset border border-border rounded-[10px] px-3 py-2 leading-relaxed">
              {TIE_BREAK_POLICY_DESCRIPTIONS[tieBreakPolicy]}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Input
                label="Prize Eligibility Rule"
                value={prizeEligibilityRule}
                onChange={(e) => setPrizeEligibilityRule(e.target.value)}
              />
            </div>
            <Input
              label="Min Completed Khatms"
              type="number"
              min={0}
              value={minKhatms}
              onChange={(e) => setMinKhatms(e.target.value)}
              hint="0 = partial eligible"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-ink-secondary">
              Result Finalization Conditions
            </label>
            <textarea
              rows={2}
              value={finalizationConditions}
              onChange={(e) => setFinalizationConditions(e.target.value)}
              className="w-full rounded-[10px] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-ink-secondary">
              Additional Rules Notes
            </label>
            <textarea
              rows={2}
              value={rulesNotes}
              onChange={(e) => setRulesNotes(e.target.value)}
              className="w-full rounded-[10px] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-primary"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={allowSpecialRecognition}
              onChange={(e) => setAllowSpecialRecognition(e.target.checked)}
              className="accent-primary"
            />
            <span>Allow special recognition awards (never alter official ranking)</span>
          </label>

          <div className="flex justify-end pt-3 border-t border-border">
            <Button
              variant="primary"
              type="submit"
              disabled={saving}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              {saving ? 'Saving...' : 'Save Rules & Policy'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Pre-Activation Review Summary */}
      <Card className="lg:col-span-2 bg-surface-tinted border-[#f2dcd3]">
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-primary" />
              Pre-Activation Rules Summary
            </CardTitle>
            <CardDescription>
              Review before activating <strong>{competition.name}</strong>.
            </CardDescription>
          </div>
          <Badge variant="emerald">Darul Hasanath</Badge>
        </CardHeader>

        <dl className="divide-y divide-[#efd9d0] text-xs">
          {summaryItems.map((item) => (
            <div key={item.label} className="py-2.5 space-y-0.5">
              <dt className="font-semibold text-ink-secondary">{item.label}</dt>
              <dd className="text-ink leading-relaxed">{item.value}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
