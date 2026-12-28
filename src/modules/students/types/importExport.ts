import type { AccountStatus } from '../../../types';

export const IMPORT_TEMPLATE_HEADERS = [
  'Student Name',
  'Username',
  'Student ID',
  'Group',
  'Initial Password',
  'Account Status',
] as const;

export const EXPORT_HEADERS = [
  'Student Name',
  'Username',
  'Student ID',
  'Group',
  'Account Status',
  'Completed Khatms',
  'Current Khatm',
  'Partial Progress (%)',
  'Registered Date',
] as const;

export type DuplicateResolution = 'skip' | 'update';

export interface RawImportRow {
  rowNumber: number; // 1-indexed data row (excluding header)
  fullName: string;
  username: string;
  studentId: string;
  groupName: string;
  initialPassword: string;
  accountStatus: string;
}

export interface ValidatedImportRow extends RawImportRow {
  normalizedUsername: string;
  normalizedStudentId: string;
  resolvedStatus: AccountStatus;
  resolvedGroup: string;
  errors: string[];
  duplicateInFile: boolean;
  duplicateUsernameInDb: boolean;
  duplicateStudentIdInDb: boolean;
  existingAccountId?: string;
  resolution: DuplicateResolution;
  isValid: boolean;
  isDuplicate: boolean;
}

export interface ImportValidationSummary {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateUsernameCount: number;
  duplicateStudentIdCount: number;
  duplicateInFileCount: number;
  missingRequiredCount: number;
  invalidStatusCount: number;
}

export interface ImportRowResult {
  rowNumber: number;
  studentName: string;
  username: string;
  studentId: string;
  outcome: 'imported' | 'updated' | 'skipped' | 'failed';
  message: string;
}

export interface ImportExecutionResult {
  fileName: string;
  executedAt: string;
  totalProcessed: number;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  failedCount: number;
  rows: ImportRowResult[];
}
