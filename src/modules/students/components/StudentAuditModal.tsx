import { History, X } from 'lucide-react';
import { Badge } from '../../../components/ui';
import type { AccountAuditLog, UserAccount } from '../../../types';

export interface StudentAuditModalProps {
  student?: UserAccount;
  logs: AccountAuditLog[];
  onClose: () => void;
}

export function StudentAuditModal({ student, logs, onClose }: StudentAuditModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account audit log"
    >
      <div className="bg-surface border border-border rounded-[20px] card-shadow w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-surface-tinted text-primary flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">
                {student ? `Audit Log · ${student.fullName}` : 'Student Account Audit Log'}
              </h2>
              <p className="text-xs text-ink-muted">
                {student ? `@${student.username} · ` : ''}
                {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
              </p>
            </div>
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

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-2.5">
          {logs.length === 0 ? (
            <p className="text-xs text-ink-muted text-center py-8">
              No administrative account modifications recorded yet.
            </p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="rounded-[12px] bg-surface-inset border border-border/70 px-3.5 py-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant={log.action === 'suspended' ? 'danger' : 'sage'}>
                      {log.action.replace('_', ' ')}
                    </Badge>
                    <span className="font-semibold text-ink">@{log.username}</span>
                  </div>
                  <span className="text-[10.5px] text-ink-muted tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                <div className="text-[11px] text-ink-secondary">
                  By <strong>{log.actorName}</strong>
                  {log.reason ? ` — ${log.reason}` : ''}
                </div>
                {(log.previousSummary || log.newSummary) && (
                  <div className="text-[10.5px] text-ink-muted leading-relaxed">
                    {log.previousSummary ? `Previous: ${log.previousSummary}` : ''}
                    {log.previousSummary && log.newSummary ? ' → ' : ''}
                    {log.newSummary ? `Now: ${log.newSummary}` : ''}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
