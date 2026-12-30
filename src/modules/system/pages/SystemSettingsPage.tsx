import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  History,
  Lock,
  Settings,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../../components/layout';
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
import { useAuth } from '../../../context/AuthContext';
import type { AccountActorContext } from '../../../types';
import { systemSettingsService } from '../services/systemSettingsService';
import type {
  SystemSettings,
  SystemSettingsAuditLog,
  SystemSettingsSection,
} from '../types/settings';

export function SystemSettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<SystemSettingsAuditLog[]>([]);
  const [section, setSection] = useState<SystemSettingsSection>('institution');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [confirmSave, setConfirmSave] = useState(false);
  const [saveReason, setSaveReason] = useState('');
  const [saving, setSaving] = useState(false);

  const actor = useMemo<AccountActorContext | null>(
    () => (user ? { actorId: user.id, actorName: user.fullName, actorRole: user.role } : null),
    [user],
  );

  const loadAll = useCallback(async () => {
    const [nextSettings, nextLogs] = await Promise.all([
      systemSettingsService.getSettings(),
      systemSettingsService.listAuditLogs(),
    ]);
    setSettings(nextSettings);
    setAuditLogs(nextLogs);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    window.setTimeout(() => setFeedback(null), 4500);
  };

  const handleSaveConfirmed = async () => {
    if (!settings || !actor) return;
    setSaving(true);
    try {
      const updated = await systemSettingsService.updateSection(
        section,
        settings[section],
        actor,
        saveReason,
      );
      setSettings(updated);
      setConfirmSave(false);
      setSaveReason('');
      await loadAll();
      showNotice('success', `Saved ${section} settings and logged change to audit history.`);
    } catch (err) {
      setConfirmSave(false);
      showNotice('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (section === 'accountSecurity') {
      setConfirmSave(true);
    } else {
      void handleSaveConfirmed();
    }
  };

  if (!settings) {
    return (
      <Card>
        <p className="text-sm text-ink-muted py-8 text-center">Loading system settings...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        subtitle="Darul Hasanath · Global configuration restricted exclusively to Super Administrators"
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => navigate('/admin/system')}
          >
            Back to System
          </Button>
        }
      />

      {feedback && (
        <div
          role="status"
          className={[
            'flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-sm font-medium',
            feedback.type === 'success'
              ? 'border-[#c6ded3] bg-primary-soft text-primary'
              : 'border-[#ecc9c5] bg-accent-danger-soft text-accent-danger',
          ].join(' ')}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <Card padding="sm" className="bg-surface-tinted border-[#cfe0d8]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong>Active runtime settings:</strong> Session duration is read directly by{' '}
              <code>mockAuthService</code> on login. Local persistence is for development only
              (Supabase in Phase 7).
            </span>
          </div>
          <Badge variant="violet">super_admin only</Badge>
        </div>
      </Card>

      {/* Section Tabs */}
      <div className="inline-flex flex-wrap gap-1 rounded-[14px] bg-surface p-1 border border-border card-shadow">
        {(
          [
            { id: 'institution', label: 'Institution', icon: Building2 },
            { id: 'competitionDefaults', label: 'Ramadan & Competition', icon: Trophy },
            { id: 'accountSecurity', label: 'Account Security', icon: Lock },
            { id: 'application', label: 'Application', icon: Settings },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={[
                'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold cursor-pointer transition-colors',
                section === tab.id
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink hover:bg-surface-inset',
              ].join(' ')}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Settings Form */}
      <Card>
        <form onSubmit={handleFormSubmit} className="space-y-5">
          {section === 'institution' && (
            <>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Institution Settings</CardTitle>
                  <CardDescription>
                    Official institutional metadata. Leave optional contact fields blank rather
                    than inventing values.
                  </CardDescription>
                </div>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Institution Name"
                  required
                  value={settings.institution.institutionName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, institutionName: e.target.value },
                    })
                  }
                />
                <Input
                  label="Application Name"
                  required
                  value={settings.institution.applicationName}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, applicationName: e.target.value },
                    })
                  }
                />
                <Input
                  label="Logo Monogram"
                  maxLength={4}
                  value={settings.institution.logoLabel}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, logoLabel: e.target.value },
                    })
                  }
                />
                <Input
                  label="Academic / Institutional Year"
                  value={settings.institution.academicYear}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, academicYear: e.target.value },
                    })
                  }
                />
                <Select
                  label="Default Time Zone"
                  value={settings.institution.timeZone}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, timeZone: e.target.value },
                    })
                  }
                  options={[
                    { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST)' },
                    { value: 'Asia/Riyadh', label: 'Asia/Riyadh (AST)' },
                    { value: 'Asia/Dubai', label: 'Asia/Dubai (GST)' },
                    { value: 'UTC', label: 'UTC' },
                  ]}
                />
                <Input
                  label="Contact Information (optional)"
                  value={settings.institution.contactInfo}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, contactInfo: e.target.value },
                    })
                  }
                  placeholder="Optional institutional contact"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-ink-secondary">Description</label>
                <textarea
                  rows={2}
                  value={settings.institution.description}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      institution: { ...settings.institution, description: e.target.value },
                    })
                  }
                  className="w-full rounded-[10px] border border-border-strong bg-surface px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:border-primary"
                />
              </div>
            </>
          )}

          {section === 'competitionDefaults' && (
            <>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Ramadan & Competition Defaults</CardTitle>
                  <CardDescription>
                    Default template values for new competitions. Individual competitions remain
                    independently configurable.
                  </CardDescription>
                </div>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Input
                  label="Daily Target (Juz / day)"
                  type="number"
                  min={1}
                  max={30}
                  hint={`1 Khatm ≈ ${Math.ceil(30 / Math.max(1, settings.competitionDefaults.dailyJuzTarget || 3))} days at target rate`}
                  value={settings.competitionDefaults.dailyJuzTarget}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      competitionDefaults: {
                        ...settings.competitionDefaults,
                        dailyJuzTarget: Number(e.target.value),
                      },
                    })
                  }
                />
                <Input
                  label="Default Duration (days)"
                  type="number"
                  min={1}
                  max={365}
                  value={settings.competitionDefaults.defaultDurationDays}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      competitionDefaults: {
                        ...settings.competitionDefaults,
                        defaultDurationDays: Number(e.target.value),
                      },
                    })
                  }
                />
                <Input
                  label="Default Khatm Target"
                  type="number"
                  min={1}
                  value={settings.competitionDefaults.defaultKhatmTarget}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      competitionDefaults: {
                        ...settings.competitionDefaults,
                        defaultKhatmTarget: Number(e.target.value),
                      },
                    })
                  }
                />
                <Select
                  label="Default Participation"
                  value={settings.competitionDefaults.defaultParticipationMode}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      competitionDefaults: {
                        ...settings.competitionDefaults,
                        defaultParticipationMode: e.target
                          .value as SystemSettings['competitionDefaults']['defaultParticipationMode'],
                      },
                    })
                  }
                  options={[
                    { value: 'all_active', label: 'All Active Students' },
                    { value: 'selected_groups', label: 'Selected Groups' },
                    { value: 'selected_students', label: 'Selected Students' },
                  ]}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.competitionDefaults.notifyOnKhatmCompletion}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      competitionDefaults: {
                        ...settings.competitionDefaults,
                        notifyOnKhatmCompletion: e.target.checked,
                      },
                    })
                  }
                  className="accent-primary"
                />
                <span>Show completion notification banner when a student finishes a Khatm</span>
              </label>
            </>
          )}

          {section === 'accountSecurity' && (
            <>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Account Security Settings</CardTitle>
                  <CardDescription>
                    Sensitive changes require confirmation and are logged to the immutable audit
                    trail. Protections cannot be weakened below safe minimums.
                  </CardDescription>
                </div>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Session Duration (hours, 1–24)"
                  type="number"
                  min={1}
                  max={24}
                  value={settings.accountSecurity.sessionDurationHours}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      accountSecurity: {
                        ...settings.accountSecurity,
                        sessionDurationHours: Number(e.target.value),
                      },
                    })
                  }
                  hint="Applied on next login"
                />
                <Input
                  label="Min Password Length (6–32)"
                  type="number"
                  min={6}
                  max={32}
                  value={settings.accountSecurity.minPasswordLength}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      accountSecurity: {
                        ...settings.accountSecurity,
                        minPasswordLength: Number(e.target.value),
                      },
                    })
                  }
                />
                <Select
                  label="Default New Account Status"
                  value={settings.accountSecurity.defaultAccountStatus}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      accountSecurity: {
                        ...settings.accountSecurity,
                        defaultAccountStatus: e.target.value as 'active' | 'inactive',
                      },
                    })
                  }
                  options={[
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive (review before enabling)' },
                  ]}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.accountSecurity.requireLetterAndNumber}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      accountSecurity: {
                        ...settings.accountSecurity,
                        requireLetterAndNumber: e.target.checked,
                      },
                    })
                  }
                  className="accent-primary"
                />
                <span>Require both letters and numbers for newly provisioned passwords</span>
              </label>
            </>
          )}

          {section === 'application' && (
            <>
              <CardHeader>
                <div>
                  <CardTitle className="text-base">Application Preferences</CardTitle>
                  <CardDescription>
                    Formatting and display defaults persisted across browser reloads.
                  </CardDescription>
                </div>
              </CardHeader>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Select
                  label="Default Language"
                  value={settings.application.defaultLanguage}
                  onChange={() => undefined}
                  options={[{ value: 'en', label: 'English (Arabic Quran Reader preserved)' }]}
                />
                <Select
                  label="Date Format"
                  value={settings.application.dateFormat}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      application: {
                        ...settings.application,
                        dateFormat: e.target.value as SystemSettings['application']['dateFormat'],
                      },
                    })
                  }
                  options={[
                    { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                    { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                    { value: 'MMM D, YYYY', label: 'MMM D, YYYY' },
                  ]}
                />
                <Select
                  label="Time Format"
                  value={settings.application.timeFormat}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      application: {
                        ...settings.application,
                        timeFormat: e.target.value as '12h' | '24h',
                      },
                    })
                  }
                  options={[
                    { value: '12h', label: '12-hour (AM/PM)' },
                    { value: '24h', label: '24-hour' },
                  ]}
                />
                <Select
                  label="Default Table Page Size"
                  value={String(settings.application.dashboardDefaultPageSize)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      application: {
                        ...settings.application,
                        dashboardDefaultPageSize: Number(e.target.value) as 10 | 20 | 50,
                      },
                    })
                  }
                  options={[
                    { value: '10', label: '10 rows' },
                    { value: '20', label: '20 rows' },
                    { value: '50', label: '50 rows' },
                  ]}
                />
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-border">
            <span className="text-xs text-ink-muted">
              Last updated: {new Date(settings.updatedAt).toLocaleString()}
            </span>
            <Button
              variant="primary"
              type="submit"
              disabled={saving}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Settings Audit Trail */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-ink-muted" />
            Settings Audit History
          </CardTitle>
        </CardHeader>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-ink-muted">No settings modifications logged yet.</p>
        ) : (
          <ul className="divide-y divide-border text-xs">
            {auditLogs.map((log) => (
              <li key={log.id} className="py-2.5 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="violet">{log.section}</Badge>
                    <span className="font-semibold text-ink">{log.actorName}</span>
                    <span className="text-ink-muted">({log.actorRole})</span>
                  </div>
                  <span className="text-ink-muted tabular-nums">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
                {log.reason && <p className="text-ink-secondary">{log.reason}</p>}
                <p className="text-[11px] text-ink-muted">{log.newSummary}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Confirm Sensitive Security Change */}
      {confirmSave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-[20px] bg-surface border border-border shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">Confirm Security Policy Change?</h3>
            <p className="text-xs text-ink-secondary">
              Updating Account Security settings affects new logins and password policies across
              Darul Hasanath. This change is permanently recorded in the audit log.
            </p>
            <Input
              label="Change Reason (optional)"
              value={saveReason}
              onChange={(e) => setSaveReason(e.target.value)}
              placeholder="Document why this security policy changed"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button variant="secondary" onClick={() => setConfirmSave(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleSaveConfirmed()}
                disabled={saving}
              >
                {saving ? 'Applying...' : 'Confirm & Save'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
