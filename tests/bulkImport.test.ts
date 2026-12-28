import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';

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

import { computeStudentSequentialProgress } from '../src/modules/progress/utils';
import { recitationRecordService } from '../src/modules/recitation/services/recitationRecordService';
import {
  buildErrorReportCsv,
  buildImportReportCsv,
  buildStudentsExportCsv,
  buildStudentsExportWorkbook,
  buildTemplateCsvString,
  buildTemplateWorkbook,
  executeBulkStudentImport,
  parseImportBuffer,
  sanitizeSpreadsheetCell,
  validateImportRows,
} from '../src/modules/students/utils/studentImportUtils';
import { mockAccountService } from '../src/services/mock/accountService';

const adminActor = {
  actorId: 'usr-admin-1',
  actorName: 'Fatima Zahra',
  actorRole: 'admin' as const,
};

const studentActor = {
  actorId: 'student-1',
  actorName: 'Amina Rahman',
  actorRole: 'student' as const,
};

function toArrayBuffer(str: string): ArrayBuffer {
  return new TextEncoder().encode(str).buffer;
}

test('valid CSV template parses, validates, and imports cleanly', async () => {
  memoryStore.clear();
  const csv = buildTemplateCsvString();
  const raw = parseImportBuffer('students.csv', toArrayBuffer(csv));
  assert.equal(raw.length, 3);

  const existing = await mockAccountService.listAccounts();
  const { rows, summary } = validateImportRows(raw, existing);
  assert.equal(summary.validCount, 3);
  assert.equal(summary.invalidCount, 0);

  const result = await executeBulkStudentImport({
    fileName: 'students.csv',
    rows,
    accountService: mockAccountService,
    actor: adminActor,
  });

  assert.equal(result.importedCount, 3);
  assert.equal(result.failedCount, 0);
  const allStudents = await mockAccountService.listAccounts({ role: 'student' });
  assert.equal(allStudents.length, 6); // 3 initial + 3 imported
});

test('valid XLSX template parses and imports cleanly', async () => {
  memoryStore.clear();
  const wb = buildTemplateWorkbook();
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const raw = parseImportBuffer('students.xlsx', bytes);
  assert.equal(raw.length, 3);

  const existing = await mockAccountService.listAccounts();
  const { rows, summary } = validateImportRows(raw, existing);
  assert.equal(summary.validCount, 3);

  const result = await executeBulkStudentImport({
    fileName: 'students.xlsx',
    rows,
    accountService: mockAccountService,
    actor: adminActor,
  });
  assert.equal(result.importedCount, 3);
});

test('detects missing required fields, invalid statuses, invalid file types, and duplicates (DB + in-file)', async () => {
  memoryStore.clear();
  assert.throws(
    () => parseImportBuffer('bad.pdf', toArrayBuffer('nope')),
    /Unsupported file type/i,
  );

  const csv = [
    'Student Name,Username,Student ID,Group,Initial Password,Account Status',
    ',missinguser,STU-0010,Group A,Secret12,active', // missing name
    'Bad Status,badstatus,STU-0011,Group A,Secret12,banned', // invalid status
    'Dup DB User,student01,STU-0012,Group A,Secret12,active', // dup DB username
    'Dup DB ID,newuser12,STU-0002,Group A,Secret12,active', // dup DB ID
    'In File 1,sameuser,STU-0013,Group A,Secret12,active', // dup in file
    'In File 2,sameuser,STU-0014,Group A,Secret12,active', // dup in file
    'Valid New,validnew,STU-0015,Group A,Secret12,active', // valid new
  ].join('\n');

  const raw = parseImportBuffer('mixed.csv', toArrayBuffer(csv));
  const existing = await mockAccountService.listAccounts();
  const { rows, summary } = validateImportRows(raw, existing);

  assert.equal(summary.totalRows, 7);
  assert.equal(summary.missingRequiredCount, 1);
  assert.equal(summary.invalidStatusCount, 1);
  assert.ok(summary.duplicateUsernameCount >= 2);
  assert.ok(summary.duplicateStudentIdCount >= 1);
  assert.equal(summary.duplicateInFileCount, 2);

  // Partial import failure safety: valid row imports, invalid fail, duplicates skip
  const result = await executeBulkStudentImport({
    fileName: 'mixed.csv',
    rows,
    accountService: mockAccountService,
    actor: adminActor,
  });
  assert.equal(result.importedCount, 1);
  assert.equal(result.skippedCount, 4); // 2 DB dups (skip default) + 2 in-file dups
  assert.equal(result.failedCount, 2); // missing name + bad status

  // Ensure error & import reports NEVER leak passwords
  const errCsv = buildErrorReportCsv(rows);
  const reportCsv = buildImportReportCsv(result);
  assert.equal(errCsv.includes('Secret12'), false);
  assert.equal(reportCsv.includes('Secret12'), false);
});

test('explicit update on existing student preserves recitation records and completed Khatms', async () => {
  memoryStore.clear();
  const beforeRecords = await recitationRecordService.listStudentRecords('student-2');
  const beforeProgress = computeStudentSequentialProgress('student-2', beforeRecords);
  assert.equal(beforeProgress.completedKhatms, 1);

  const csv = [
    'Student Name,Username,Student ID,Group,Initial Password,Account Status',
    'Mariam Updated,student02,STU-0002,Senior Honors,NewPass99,active',
  ].join('\n');

  const raw = parseImportBuffer('update.csv', toArrayBuffer(csv));
  const existing = await mockAccountService.listAccounts();
  const { rows } = validateImportRows(raw, existing, new Map([[1, 'update']]));
  assert.equal(rows[0].resolution, 'update');

  const result = await executeBulkStudentImport({
    fileName: 'update.csv',
    rows,
    accountService: mockAccountService,
    actor: adminActor,
  });
  assert.equal(result.updatedCount, 1);

  const afterStudent = await mockAccountService.getAccountById('student-2');
  assert.equal(afterStudent?.fullName, 'Mariam Updated');
  assert.equal(afterStudent?.groupName, 'Senior Honors');

  const afterRecords = await recitationRecordService.listStudentRecords('student-2');
  const afterProgress = computeStudentSequentialProgress('student-2', afterRecords);
  assert.equal(afterRecords.length, beforeRecords.length);
  assert.equal(afterProgress.completedKhatms, 1);
  assert.equal(afterProgress.currentKhatmAyahsCompleted, beforeProgress.currentKhatmAyahsCompleted);
});

test('export CSV/XLSX excludes passwords and protects against formula injection', () => {
  assert.equal(sanitizeSpreadsheetCell('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  assert.equal(sanitizeSpreadsheetCell('+cmd|"/C calc"!A0'), "'+cmd|\"/C calc\"!A0");
  assert.equal(sanitizeSpreadsheetCell('@malicious'), "'@malicious");
  assert.equal(sanitizeSpreadsheetCell('-1+2'), "'-1+2");
  assert.equal(sanitizeSpreadsheetCell('Normal Name'), 'Normal Name');

  const exportRows = [
    {
      fullName: '=HYPERLINK("http://evil.com","click")',
      username: 'safeuser',
      studentId: 'STU-0001',
      groupName: '+Group',
      status: 'active' as const,
      completedKhatms: 2,
      currentKhatmNumber: 3,
      currentKhatmPercentage: 45.5,
      createdAt: '2026-12-20T08:00:00Z',
    },
  ];

  const csv = buildStudentsExportCsv(exportRows);
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes("'+Group"));
  assert.equal(csv.toLowerCase().includes('password'), false);

  const wb = buildStudentsExportWorkbook(exportRows);
  assert.ok(wb.SheetNames.includes('Students Export'));
});

test('unauthorized student actors are blocked from executing bulk imports', async () => {
  await assert.rejects(
    executeBulkStudentImport({
      fileName: 'students.csv',
      rows: [],
      accountService: mockAccountService,
      actor: studentActor,
    }),
    /Unauthorized/i,
  );
});
