import { Ban, CheckCircle2, Flag } from 'lucide-react';
import { RECITATION_FLAG_LABELS, type RecitationFlag } from '../types';

export function FlagBadge({ flag }: { flag: RecitationFlag }) {
  const styles: Record<RecitationFlag, string> = {
    normal: 'bg-primary-soft text-primary border-[#cde3d4]',
    flagged: 'bg-accent-amber-soft text-[#9a622e] border-[#eedbc9]',
    excluded: 'bg-[#f4ece9] text-[#8d4f3d] border-[#e4d0c9]',
  };

  const icons: Record<RecitationFlag, typeof CheckCircle2> = {
    normal: CheckCircle2,
    flagged: Flag,
    excluded: Ban,
  };

  const Icon = icons[flag];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap border ${styles[flag]}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{RECITATION_FLAG_LABELS[flag]}</span>
    </span>
  );
}

/** Alias kept clean for internal imports within recitation module. */
export const StatusBadge = FlagBadge;
