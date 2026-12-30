import * as XLSX from 'xlsx';
import type { IAccountService } from '../../../services/interfaces';
import type { AccountActorContext, AccountStatus, UserAccount } from '../../../types';
import {
  EXPORT_HEADERS,
  IMPORT_TEMPLATE_HEADERS,
  type DuplicateResolution,
  type ImportExecutionResult,
  type ImportRowResult,
  type ImportValidationSummary,
  type RawImportRow,
  type ValidatedImportRow,
} from '../types/importExport';

const VALID_STATUSES: readonly AccountStatus[] = ['active', 'inactive', 'suspended'];
const DEFAULT_GROUP = 'Class 1';
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

/**
 * Neutralizes spreadsheet formula injection (CSV/Excel Injection: CWE-1236).
 * Any value starting with =, +, -, @, TAB, or CR is prefixed with a single quote.
 */
export function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: unknown): string {
  const sanitized = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function rowsToCsvString(headers: readonly string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\r\n');
}

export function parseCsvString(csvText: string): string[][] {
  const text = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function isSupportedImportFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.endsWith('.csv') || lower.endsWith('.xlsx');
}

function mapMatrixToRawRows(matrix: string[][]): RawImportRow[] {
  if (matrix.length === 0) {
    throw new Error('The uploaded file appears to be empty.');
  }

  const headerRow = matrix[0].map((h) => h.trim().toLowerCase());
  const findCol = (aliases: string[]): number =>
    headerRow.findIndex((h) => aliases.some((a) => h === a));

  const nameIdx = findCol(['student name', 'full name', 'name']);
  const userIdx = findCol(['username', 'user name']);
  const idIdx = findCol(['student id', 'id']);
  const groupIdx = findCol(['class', 'group', 'study group', 'circle']);
  const passIdx = findCol(['password', 'pass', 'initial password']);
  const statusIdx = findCol(['account status', 'status']);

  if (nameIdx === -1 || userIdx === -1 || passIdx === -1) {
    throw new Error(
      'Missing required column headers. Please use the provided template (Student Name, Username, Password, Class).',
    );
  }

  const rawRows: RawImportRow[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const cells = matrix[i];
    if (!cells.some((c) => String(c ?? '').trim().length > 0)) continue;
    rawRows.push({
      rowNumber: i,
      fullName: String(cells[nameIdx] ?? '').trim(),
      username: String(cells[userIdx] ?? '').trim(),
      studentId: idIdx >= 0 ? String(cells[idIdx] ?? '').trim() : '',
      groupName: groupIdx >= 0 ? String(cells[groupIdx] ?? '').trim() : '',
      initialPassword: String(cells[passIdx] ?? '').trim(),
      accountStatus: statusIdx >= 0 ? String(cells[statusIdx] ?? '').trim() : '',
    });
  }

  if (rawRows.length === 0) {
    throw new Error('No student data rows found below the header row.');
  }

  return rawRows;
}

export function parseImportBuffer(fileName: string, buffer: ArrayBuffer): RawImportRow[] {
  if (!isSupportedImportFileName(fileName)) {
    throw new Error('Unsupported file type. Please upload a .xlsx or .csv file.');
  }

  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv')) {
    const decoded = new TextDecoder('utf-8').decode(buffer);
    return mapMatrixToRawRows(parseCsvString(decoded));
  }

  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('The Excel workbook contains no sheets.');
  }
  const sheet = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });
  return mapMatrixToRawRows(matrix.map((row) => row.map((v) => String(v ?? ''))));
}

export function validateImportRows(
  rawRows: RawImportRow[],
  existingAccounts: UserAccount[],
  previousResolutions?: Map<number, DuplicateResolution>,
): { rows: ValidatedImportRow[]; summary: ImportValidationSummary } {
  const existingByUsername = new Map<string, UserAccount>();
  const existingByStudentId = new Map<string, UserAccount>();

  for (const acc of existingAccounts) {
    existingByUsername.set(acc.username.toLowerCase(), acc);
    if (acc.studentId) {
      existingByStudentId.set(acc.studentId.toLowerCase(), acc);
    }
  }

  const seenUsernames = new Map<string, number>();
  const seenIds = new Map<string, number>();

  for (const row of rawRows) {
    const u = row.username.trim().toLowerCase();
    const s = row.studentId.trim().toLowerCase();
    if (u) seenUsernames.set(u, (seenUsernames.get(u) ?? 0) + 1);
    if (s) seenIds.set(s, (seenIds.get(s) ?? 0) + 1);
  }

  let validCount = 0;
  let invalidCount = 0;
  let duplicateUsernameCount = 0;
  let duplicateStudentIdCount = 0;
  let duplicateInFileCount = 0;
  let missingRequiredCount = 0;
  let invalidStatusCount = 0;

  const validated: ValidatedImportRow[] = rawRows.map((row) => {
    const errors: string[] = [];
    const normalizedUsername = row.username.trim().toLowerCase();
    const normalizedStudentId = row.studentId.trim().toUpperCase();
    const rawStatus = row.accountStatus.trim().toLowerCase();

    let missingRequired = false;
    if (!row.fullName.trim()) {
      errors.push('Missing Student Name');
      missingRequired = true;
    }
    if (!normalizedUsername) {
      errors.push('Missing Username');
      missingRequired = true;
    } else if (!USERNAME_RE.test(normalizedUsername)) {
      errors.push('Invalid username format (3–32 chars, a–z, 0–9, . _ -)');
    }
    if (!row.initialPassword.trim()) {
      errors.push('Missing Password');
      missingRequired = true;
    } else if (row.initialPassword.trim().length < 6) {
      errors.push('Password must be at least 6 characters');
    }
    if (missingRequired) missingRequiredCount += 1;

    let resolvedStatus: AccountStatus = 'active';
    if (rawStatus) {
      if ((VALID_STATUSES as readonly string[]).includes(rawStatus)) {
        resolvedStatus = rawStatus as AccountStatus;
      } else {
        errors.push(`Invalid status "${row.accountStatus}" (use active, inactive, or suspended)`);
        invalidStatusCount += 1;
      }
    }

    const dupUserInFile = Boolean(normalizedUsername && (seenUsernames.get(normalizedUsername) ?? 0) > 1);
    const dupIdInFile = Boolean(
      normalizedStudentId && (seenIds.get(normalizedStudentId.toLowerCase()) ?? 0) > 1,
    );
    const duplicateInFile = dupUserInFile || dupIdInFile;

    const matchByUser = normalizedUsername ? existingByUsername.get(normalizedUsername) : undefined;
    const matchById = normalizedStudentId
      ? existingByStudentId.get(normalizedStudentId.toLowerCase())
      : undefined;

    const duplicateUsernameInDb = Boolean(matchByUser);
    const duplicateStudentIdInDb = Boolean(matchById);

    if (duplicateUsernameInDb || dupUserInFile) duplicateUsernameCount += 1;
    if (duplicateStudentIdInDb || dupIdInFile) duplicateStudentIdCount += 1;
    if (duplicateInFile) duplicateInFileCount += 1;

    // Only allow updating if match points to a SINGLE existing student account
    const conflictingDbMatches =
      matchByUser && matchById && matchByUser.id !== matchById.id;
    if (conflictingDbMatches) {
      errors.push('Username and Student ID match two different existing accounts');
    }

    const existingMatch = matchByUser ?? matchById;
    const isDuplicate = duplicateInFile || duplicateUsernameInDb || duplicateStudentIdInDb;
    const resolution: DuplicateResolution =
      !existingMatch || duplicateInFile || existingMatch.role !== 'student'
        ? 'skip'
        : previousResolutions?.get(row.rowNumber) ?? 'skip';

    const isValid = errors.length === 0;
    if (isValid) validCount += 1;
    else invalidCount += 1;

    return {
      ...row,
      normalizedUsername,
      normalizedStudentId,
      resolvedStatus,
      resolvedGroup: row.groupName.trim() || DEFAULT_GROUP,
      errors,
      duplicateInFile,
      duplicateUsernameInDb,
      duplicateStudentIdInDb,
      existingAccountId: existingMatch?.id,
      resolution,
      isValid,
      isDuplicate,
    };
  });

  return {
    rows: validated,
    summary: {
      totalRows: validated.length,
      validCount,
      invalidCount,
      duplicateUsernameCount,
      duplicateStudentIdCount,
      duplicateInFileCount,
      missingRequiredCount,
      invalidStatusCount,
    },
  };
}

export async function executeBulkStudentImport(params: {
  fileName: string;
  rows: ValidatedImportRow[];
  accountService: IAccountService;
  actor: AccountActorContext;
  onProgress?: (completed: number, total: number) => void;
}): Promise<ImportExecutionResult> {
  if (params.actor.actorRole !== 'admin' && params.actor.actorRole !== 'super_admin') {
    throw new Error('Unauthorized: Only administrators may run bulk student imports.');
  }

  const existingAccounts = await params.accountService.listAccounts();
  const usedIds = new Set(
    existingAccounts
      .map((a) => a.studentId?.toUpperCase())
      .filter((id): id is string => Boolean(id)),
  );
  const existingById = new Map(existingAccounts.map((a) => [a.id, a]));
  let nextAutoSeq = existingAccounts.length + 1;
  const allocateStudentId = (): string => {
    while (true) {
      const candidate = `STU-${String(nextAutoSeq).padStart(4, '0')}`;
      nextAutoSeq += 1;
      if (!usedIds.has(candidate)) {
        usedIds.add(candidate);
        return candidate;
      }
    }
  };

  const results: ImportRowResult[] = [];
  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < params.rows.length; i += 1) {
    const row = params.rows[i];

    // Never silently import invalid rows
    if (!row.isValid) {
      failedCount += 1;
      results.push({
        rowNumber: row.rowNumber,
        studentName: row.fullName,
        username: row.normalizedUsername,
        studentId: row.normalizedStudentId,
        outcome: 'failed',
        message: row.errors.join('; '),
      });
      params.onProgress?.(i + 1, params.rows.length);
      continue;
    }

    // In-file duplicates are skipped safely to prevent accidental double imports
    if (row.duplicateInFile) {
      skippedCount += 1;
      results.push({
        rowNumber: row.rowNumber,
        studentName: row.fullName,
        username: row.normalizedUsername,
        studentId: row.normalizedStudentId,
        outcome: 'skipped',
        message: 'Duplicate row inside uploaded file.',
      });
      params.onProgress?.(i + 1, params.rows.length);
      continue;
    }

    // Existing account duplicate handling
    if (row.duplicateUsernameInDb || row.duplicateStudentIdInDb) {
      if (row.resolution === 'update' && row.existingAccountId) {
        try {
          const existingAcc = existingById.get(row.existingAccountId);
          const resolvedId =
            row.normalizedStudentId || existingAcc?.studentId || allocateStudentId();
          await params.accountService.updateStudent(
            row.existingAccountId,
            {
              fullName: row.fullName,
              username: row.normalizedUsername,
              studentId: resolvedId,
              groupName: row.resolvedGroup,
              reason: `Updated via bulk import (${params.fileName})`,
            },
            params.actor,
          );
          updatedCount += 1;
          results.push({
            rowNumber: row.rowNumber,
            studentName: row.fullName,
            username: row.normalizedUsername,
            studentId: resolvedId,
            outcome: 'updated',
            message: 'Updated existing student details (progress & Khatms preserved).',
          });
        } catch (err: unknown) {
          failedCount += 1;
          results.push({
            rowNumber: row.rowNumber,
            studentName: row.fullName,
            username: row.normalizedUsername,
            studentId: row.normalizedStudentId,
            outcome: 'failed',
            message: err instanceof Error ? err.message : 'Update failed.',
          });
        }
      } else {
        skippedCount += 1;
        results.push({
          rowNumber: row.rowNumber,
          studentName: row.fullName,
          username: row.normalizedUsername,
          studentId: row.normalizedStudentId,
          outcome: 'skipped',
          message: 'Skipped existing duplicate student.',
        });
      }
      params.onProgress?.(i + 1, params.rows.length);
      continue;
    }

    // New student creation
    try {
      const assignedId = row.normalizedStudentId || allocateStudentId();
      usedIds.add(assignedId.toUpperCase());
      await params.accountService.createStudent(
        {
          fullName: row.fullName,
          username: row.normalizedUsername,
          studentId: assignedId,
          groupName: row.resolvedGroup,
          status: row.resolvedStatus,
          initialPassword: row.initialPassword,
        },
        params.actor,
      );
      importedCount += 1;
      results.push({
        rowNumber: row.rowNumber,
        studentName: row.fullName,
        username: row.normalizedUsername,
        studentId: assignedId,
        outcome: 'imported',
        message: 'Student account created successfully.',
      });
    } catch (err: unknown) {
      failedCount += 1;
      results.push({
        rowNumber: row.rowNumber,
        studentName: row.fullName,
        username: row.normalizedUsername,
        studentId: row.normalizedStudentId,
        outcome: 'failed',
        message: err instanceof Error ? err.message : 'Creation failed.',
      });
    }

    params.onProgress?.(i + 1, params.rows.length);
  }

  return {
    fileName: params.fileName,
    executedAt: new Date().toISOString(),
    totalProcessed: params.rows.length,
    importedCount,
    updatedCount,
    skippedCount,
    failedCount,
    rows: results,
  };
}

export const SAMPLE_TEMPLATE_ROWS: string[][] = [
  ['Bilal Hassan', 'student04', 'Ramadan!2026', 'Class 1'],
  ['Zainab Farooq', 'student05', 'Ramadan!2026', 'Class 2'],
  ['Yusuf Kareem', 'student06', 'Ramadan!2026', 'Class 3'],
];

export function buildTemplateWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const dataSheet = XLSX.utils.aoa_to_sheet([
    [...IMPORT_TEMPLATE_HEADERS],
    ...SAMPLE_TEMPLATE_ROWS,
  ]);
  dataSheet['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, dataSheet, 'Students');

  const instructionsSheet = XLSX.utils.aoa_to_sheet([
    ['Huda — Quran Completion Campaign — Bulk Student Import Instructions'],
    [''],
    ['Column', 'Required', 'Notes'],
    ['Student Name', 'Yes', 'Full display name of the student'],
    ['Username', 'Yes', 'Unique, 3–32 chars (a-z, 0-9, ., _, -). Stored lowercase.'],
    ['Password', 'Yes', 'Minimum 6 characters'],
    ['Class', 'Yes', 'Class 1 to Class 10 (defaults to Class 1 if blank)'],
    [''],
    ['Security Notice', '', 'Student ID is generated automatically and accounts default to active. Never share real production passwords in spreadsheets.'],
  ]);
  instructionsSheet['!cols'] = [{ wch: 22 }, { wch: 12 }, { wch: 58 }];
  XLSX.utils.book_append_sheet(wb, instructionsSheet, 'Instructions');
  return wb;
}

export function buildTemplateCsvString(): string {
  return rowsToCsvString(IMPORT_TEMPLATE_HEADERS, SAMPLE_TEMPLATE_ROWS);
}

export interface StudentExportRow {
  fullName: string;
  username: string;
  studentId?: string;
  groupName: string;
  status: AccountStatus;
  completedKhatms: number;
  currentKhatmNumber: number;
  currentKhatmPercentage: number;
  createdAt: string;
}

/**
 * Generates safe CSV export WITHOUT passwords or sensitive auth credentials,
 * protected against spreadsheet formula injection.
 */
export function buildStudentsExportCsv(students: StudentExportRow[]): string {
  const rows = students.map((s) => [
    s.fullName,
    s.username,
    s.studentId ?? '',
    s.groupName,
    s.status,
    s.completedKhatms,
    s.currentKhatmNumber,
    s.currentKhatmPercentage,
    s.createdAt.slice(0, 10),
  ]);
  return rowsToCsvString(EXPORT_HEADERS, rows);
}

export function buildStudentsExportWorkbook(students: StudentExportRow[]): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const rows = students.map((s) => [
    sanitizeSpreadsheetCell(s.fullName),
    sanitizeSpreadsheetCell(s.username),
    sanitizeSpreadsheetCell(s.studentId ?? ''),
    sanitizeSpreadsheetCell(s.groupName),
    s.status,
    s.completedKhatms,
    s.currentKhatmNumber,
    s.currentKhatmPercentage,
    s.createdAt.slice(0, 10),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([[...EXPORT_HEADERS], ...rows]);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Students Export');
  return wb;
}

/** Never includes passwords in error/import reports. */
export function buildImportReportCsv(result: ImportExecutionResult): string {
  const headers = ['Row', 'Student Name', 'Username', 'Student ID', 'Outcome', 'Message'];
  const rows = result.rows.map((r) => [
    r.rowNumber,
    r.studentName,
    r.username,
    r.studentId,
    r.outcome,
    r.message,
  ]);
  return rowsToCsvString(headers, rows);
}

export function buildErrorReportCsv(rows: ValidatedImportRow[]): string {
  const headers = ['Row', 'Student Name', 'Username', 'Student ID', 'Group', 'Account Status', 'Issues'];
  const errorRows = rows
    .filter((r) => !r.isValid || r.isDuplicate)
    .map((r) => {
      const issues = [...r.errors];
      if (r.duplicateInFile) issues.push('Duplicate within uploaded file');
      if (r.duplicateUsernameInDb) issues.push('Username already exists');
      if (r.duplicateStudentIdInDb) issues.push('Student ID already exists');
      return [
        r.rowNumber,
        r.fullName,
        r.username,
        r.studentId,
        r.groupName,
        r.accountStatus,
        issues.join('; '),
      ];
    });
  return rowsToCsvString(headers, errorRows);
}

export function triggerBlobDownload(content: string | ArrayBuffer, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadWorkbook(wb: XLSX.WorkBook, fileName: string): void {
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  triggerBlobDownload(
    out,
    fileName,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
}
