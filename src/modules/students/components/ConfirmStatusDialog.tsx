import { AlertTriangle, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/ui';
import type { AccountStatus, UserAccount } from '../../../types';

export interface ConfirmStatusDialogProps {
  student: UserAccount;
  targetStatus: AccountStatus;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void>;
}

const ACTION_COPY: Record<
  AccountStatus,
  { title: string; buttonLabel: string; description: string; variant: 'primary' | 'danger' }
> = {
  active: {
    title: 'Activate Account',
    buttonLabel: 'Confirm Activation',
    description: 'Allows this student to sign in again immediately. All Quran history stays intact.',
    variant: 'primary',
  },
  inactive: {
    title: 'Deactivate Account',
    buttonLabel: 'Confirm Deactivation',
    description:
      'Prevents login while keeping all recitation records, completed Khatms, and audit logs preserved.',
    variant: 'danger',
  },
  suspended: {
    title: 'Suspend Account',
    buttonLabel: 'Confirm Suspension',
    description:
      'Blocks login immediately and revokes active mock sessions on refresh. Quran progress is never deleted or reset.',
    variant: 'danger',
  },
};

export function ConfirmStatusDialog({
  student,
  targetStatus,
  onClose,
  onConfirm,
}: ConfirmStatusDialogProps) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isReactivation = student.status === 'suspended' && targetStatus === 'active';
  const copy = isReactivation
    ? {
        ...ACTION_COPY.active,
        title: 'Reactivate Account',
        buttonLabel: 'Confirm Reactivation',
      }
    : ACTION_COPY[targetStatus];

  const handleConfirm = async () => {
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(reason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update account status.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-md overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <span
              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                copy.variant === 'danger'
                  ? 'bg-accent-danger-soft text-accent-danger'
                  : 'bg-primary-soft text-primary'
              }`}
            >
              <AlertTriangle className="w-4.5 h-4.5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">{copy.title}</h2>
              <p className="text-xs text-ink-muted">
                {student.fullName} (@{student.username})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <p className="text-xs text-ink-secondary leading-relaxed">{copy.description}</p>

          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional audit note explaining this change…"
            rows={2}
            className="w-full rounded-[10px] border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
          />

          {error && <p className="text-xs text-accent-danger font-medium">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant={copy.variant}
              size="sm"
              isLoading={submitting}
              onClick={() => void handleConfirm()}
            >
              {copy.buttonLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
