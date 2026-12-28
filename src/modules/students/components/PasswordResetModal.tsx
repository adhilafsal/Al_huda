import { Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Input } from '../../../components/ui';
import type { UserAccount } from '../../../types';

export interface PasswordResetModalProps {
  student: UserAccount;
  onClose: () => void;
  onConfirm: (newPassword: string, reason?: string) => Promise<void>;
}

export function PasswordResetModal({ student, onClose, onConfirm }: PasswordResetModalProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [reason, setReason] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (newPassword.trim().length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(newPassword, reason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Reset password for ${student.username}`}
    >
      <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-md overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
          <div>
            <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">Reset Password</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {student.fullName} (@{student.username}) · Mock dev auth only
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[9px] flex items-center justify-center text-ink-muted hover:bg-surface-hover cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="px-6 py-5 space-y-4">
          <Input
            label="New Development Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Minimum 6 characters"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            rightIcon={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />
          <Input
            label="Confirm New Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <Input
            label="Reason (optional)"
            placeholder="e.g., Student requested password reset"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          <p className="text-[11px] text-ink-muted bg-surface-inset border border-border/70 rounded-[10px] px-3 py-2">
            Updates local mock authentication only. The password value is never stored in the audit
            log. Recitation records and completed Khatms remain untouched.
          </p>

          {error && (
            <div
              role="alert"
              className="rounded-[10px] bg-accent-danger-soft border border-[#ecc9c5] px-3 py-2 text-xs text-accent-danger font-medium"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={submitting}
              leftIcon={<KeyRound className="w-3.5 h-3.5" />}
            >
              Reset Password
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
