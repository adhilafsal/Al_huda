import assert from 'node:assert/strict';
import test from 'node:test';

// In-memory localStorage polyfill
const memoryStore = new Map<string, string>();
Object.defineProperty(globalThis, 'window', {
  value: {
    localStorage: {
      getItem: (key: string) => memoryStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memoryStore.set(key, value);
      },
      removeItem: (key: string) => {
        memoryStore.delete(key);
      },
      clear: () => {
        memoryStore.clear();
      },
    },
  },
  configurable: true,
});

import { DEV_TEST_CREDENTIALS } from '../src/data/devAccounts';
import {
  buildSafeCsvContent,
  buildSafeXlsxBuffer,
  buildSimplePdfBytes,
} from '../src/modules/competition/utils/reportExportUtils';
import {
  getSystemSettingsSync,
  systemSettingsService,
} from '../src/modules/system/services/systemSettingsService';
import {
  aggregateGlobalAuditLogs,
  buildGlobalAuditExportPayload,
  filterGlobalAuditLogs,
} from '../src/modules/system/utils/globalAudit';
import { createMockAuthService } from '../src/services/mock/mockAuthService';

const superAdmin = {
  actorId: 'usr-super-1',
  actorName: 'Yusuf Al-Huda',
  actorRole: 'super_admin' as const,
};

const admin = {
  actorId: 'usr-admin-1',
  actorName: 'Fatima Zahra',
  actorRole: 'admin' as const,
};

const student = {
  actorId: 'student-1',
  actorName: 'Amina Rahman',
  actorRole: 'student' as const,
};

test('system settings validate inputs, enforce super_admin only, persist, and log immutable audit', async () => {
  memoryStore.clear();

  const defaults = await systemSettingsService.getSettings();
  assert.equal(defaults.institution.institutionName, 'Darul Hasanath');
  assert.equal(defaults.accountSecurity.sessionDurationHours, 8);

  // Admin & Student are blocked
  await assert.rejects(
    systemSettingsService.updateSection(
      'institution',
      { ...defaults.institution, institutionName: 'Tampered' },
      admin,
    ),
    /Unauthorized/i,
  );
  await assert.rejects(
    systemSettingsService.updateSection(
      'accountSecurity',
      { ...defaults.accountSecurity, sessionDurationHours: 24 },
      student,
    ),
    /Unauthorized/i,
  );

  // Invalid session duration (<1 or >24) rejected
  await assert.rejects(
    systemSettingsService.updateSection(
      'accountSecurity',
      { ...defaults.accountSecurity, sessionDurationHours: 0 },
      superAdmin,
    ),
    /between 1 and 24 hours/i,
  );
  await assert.rejects(
    systemSettingsService.updateSection(
      'accountSecurity',
      { ...defaults.accountSecurity, sessionDurationHours: 48 },
      superAdmin,
    ),
    /between 1 and 24 hours/i,
  );

  // Weak password policy (<6) rejected
  await assert.rejects(
    systemSettingsService.updateSection(
      'accountSecurity',
      { ...defaults.accountSecurity, minPasswordLength: 4 },
      superAdmin,
    ),
    /between 6 and 32/i,
  );

  // Invalid competition duration rejected
  await assert.rejects(
    systemSettingsService.updateSection(
      'competitionDefaults',
      { ...defaults.competitionDefaults, defaultDurationDays: 0 },
      superAdmin,
    ),
    /between 1 and 365/i,
  );

  // Valid update persists and writes audit entry
  const updated = await systemSettingsService.updateSection(
    'accountSecurity',
    { ...defaults.accountSecurity, sessionDurationHours: 4, minPasswordLength: 8 },
    superAdmin,
    'Tightened session lifetime for Ramadan',
  );
  assert.equal(updated.accountSecurity.sessionDurationHours, 4);
  assert.equal(getSystemSettingsSync().accountSecurity.sessionDurationHours, 4);

  const logs = await systemSettingsService.listAuditLogs();
  assert.equal(logs.length, 1);
  assert.equal(logs[0].section, 'accountSecurity');
  assert.equal(logs[0].actorRole, 'super_admin');
});

test('mockAuthService enforces live sessionDurationHours configured in system settings', async () => {
  memoryStore.clear();
  const defaults = await systemSettingsService.getSettings();
  await systemSettingsService.updateSection(
    'accountSecurity',
    { ...defaults.accountSecurity, sessionDurationHours: 2 },
    superAdmin,
  );

  const auth = createMockAuthService({ latencyMs: 0 });
  const result = await auth.login({
    username: DEV_TEST_CREDENTIALS.student.username,
    password: DEV_TEST_CREDENTIALS.student.password,
  });
  assert.equal(result.success, true);
  if (result.success) {
    const ttlMs =
      new Date(result.session.expiresAt).getTime() - new Date(result.session.issuedAt).getTime();
    const ttlHours = Math.round(ttlMs / (60 * 60 * 1000));
    assert.equal(ttlHours, 2);
  }
});

test('global audit includes system_settings and exports safely to CSV, XLSX, and PDF', async () => {
  memoryStore.clear();
  const defaults = await systemSettingsService.getSettings();
  await systemSettingsService.updateSection(
    'institution',
    { ...defaults.institution, description: '=CMD|calc!A0' },
    superAdmin,
    'Audit export test',
  );
  const settingsLogs = await systemSettingsService.listAuditLogs();
  const entries = aggregateGlobalAuditLogs({
    accountLogs: [],
    recitationLogs: [],
    competitionLogs: [],
    prizeLogs: [],
    settingsLogs,
  });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].source, 'system_settings');
  assert.equal(filterGlobalAuditLogs(entries, { source: 'system_settings' }).length, 1);

  const payload = buildGlobalAuditExportPayload(entries);
  const csv = buildSafeCsvContent(payload);
  assert.ok(!csv.includes('password'));
  const xlsx = buildSafeXlsxBuffer(payload);
  assert.equal(xlsx[0], 0x50);
  assert.equal(xlsx[1], 0x4b);
  const pdf = new TextDecoder().decode(buildSimplePdfBytes(payload));
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.endsWith('%%EOF'));
});
