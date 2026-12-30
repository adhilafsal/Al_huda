import { Eye, EyeOff, Save, UserPlus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Button, Input, Select } from '../../../components/ui';
import { CLASS_NAMES, compareClassNames } from '../../groups/services/groupService';
import type {
  AccountStatus,
  CreateStudentInput,
  UpdateStudentInput,
  UserAccount,
} from '../../../types';

export interface StudentFormModalProps {
  mode: 'create' | 'edit';
  initialStudent?: UserAccount;
  existingGroups: string[];
  onClose: () => void;
  onCreate?: (input: CreateStudentInput) => Promise<void>;
  onUpdate?: (id: string, input: UpdateStudentInput) => Promise<void>;
}

export function StudentFormModal({
  mode,
  initialStudent,
  existingGroups,
  onClose,
  onCreate,
  onUpdate,
}: StudentFormModalProps) {
  const [fullName, setFullName] = useState(initialStudent?.fullName ?? '');
  const [username, setUsername] = useState(initialStudent?.username ?? '');
  const [studentId, setStudentId] = useState(initialStudent?.studentId ?? '');
  const classOptions = Array.from(
    new Set([...CLASS_NAMES, ...existingGroups.filter(Boolean), initialStudent?.groupName ?? ''].filter(Boolean)),
  ).sort(compareClassNames);

  const [groupName, setGroupName] = useState(
    initialStudent?.groupName ?? classOptions[0] ?? 'Class 1',
  );
  const [status, setStatus] = useState<AccountStatus>(initialStudent?.status ?? 'active');
  const [initialPassword, setInitialPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setError('');
  }, [mode, initialStudent?.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');

    if (!fullName.trim() || !username.trim() || !studentId.trim() || !groupName.trim()) {
      setError('Please complete all required student fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'create' && onCreate) {
        await onCreate({
          fullName,
          username,
          studentId,
          groupName,
          status,
          initialPassword: initialPassword.trim() || undefined,
        });
      } else if (mode === 'edit' && initialStudent && onUpdate) {
        await onUpdate(initialStudent.id, {
          fullName,
          username,
          studentId,
          groupName,
          reason: reason.trim() || undefined,
        });
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save student account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Create student account' : 'Edit student account'}
    >
      <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
          <div>
            <h2 className="text-lg font-bold text-ink tracking-[-0.015em]">
              {mode === 'create' ? 'Add Student' : `Edit ${initialStudent?.fullName ?? 'Student'}`}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {mode === 'create'
                ? 'Creates a student account without requiring recitation approval.'
                : 'Historical recitation records and completed Khatms are preserved.'}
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

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <Input
            label="Full Name"
            placeholder="e.g., Bilal Hassan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <Input
              label="Username"
              placeholder="e.g., student04"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              hint="Lowercase, 3–32 chars"
              required
            />
            <Input
              label="Student ID"
              placeholder="e.g., STU-0004"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              required
            />
          </div>

          <Select
            label="Class"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            options={classOptions.map((c) => ({ value: c, label: c }))}
            required
          />

          {mode === 'create' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Select
                label="Account Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AccountStatus)}
                options={[
                  { value: 'active', label: 'Active' },
                  { value: 'inactive', label: 'Inactive' },
                  { value: 'suspended', label: 'Suspended' },
                ]}
              />
              <Input
                label="Initial Dev Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Optional (min 6 chars)"
                value={initialPassword}
                onChange={(e) => setInitialPassword(e.target.value)}
                hint="Blank uses default dev password"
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
            </div>
          )}

          {mode === 'edit' && (
            <Input
              label="Audit Note (optional)"
              placeholder="Reason for updating student details"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[10px] bg-accent-danger-soft border border-[#ecc9c5] px-3 py-2 text-xs text-accent-danger font-medium"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border/70">
            <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={isSubmitting}
              leftIcon={mode === 'create' ? <UserPlus className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            >
              {mode === 'create' ? 'Create Student' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
