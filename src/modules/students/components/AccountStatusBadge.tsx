import { Ban, CheckCircle2, PauseCircle } from 'lucide-react';
import type { AccountStatus } from '../../../types';

const STATUS_META: Record<
  AccountStatus,
  { label: string; className: string; icon: typeof CheckCircle2 }
> = {
  active: {
    label: 'Active',
    className: 'bg-primary-soft text-primary border-[#c6ded3]',
    icon: CheckCircle2,
  },
  inactive: {
    label: 'Inactive',
    className: 'bg-surface-inset text-ink-secondary border-border-strong',
    icon: PauseCircle,
  },
  suspended: {
    label: 'Suspended',
    className: 'bg-accent-danger-soft text-accent-danger border-[#ecc9c5]',
    icon: Ban,
  },
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap border ${meta.className}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
