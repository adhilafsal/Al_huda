import * as XLSX from 'xlsx';
import type { UserAccount } from '../../../types';
import {
  computeStudentSequentialProgress,
  DAILY_TARGET_STATUS_LABELS,
  type AdminDailyCampaignSummary,
  type CampaignPeriodRow,
} from '../../progress/utils';
import type { QuranMetadataEngine } from '../../quran/utils';
import { formatRecitationTime, type RecitationRecord } from '../../recitation/types';
import {
  rowsToCsvString,
  sanitizeSpreadsheetCell,
} from '../../students/utils/studentImportUtils';
import {
  COMPETITION_STATUS_LABELS,
  type CompetitionConfig,
  type CompetitionGroupPerformanceRow,
} from '../types/competition';
import { renderInstitutionalPdf } from './pdfRenderer';
import {
  PRIZE_TYPE_LABELS,
  type CalculatedWinnerRow,
  type FinalizedCompetitionResults,
} from '../types/prize';

export interface ExportTablePayload {
  title: string;
  subtitle?: string;
  fileNameBase: string;
  headers: string[];
  rows: (string | number)[][];
}

function safeSlug(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'report'
  );
}

/**
 * Generates a formula-injection-safe CSV string (CWE-1236).
 */
export function buildSafeCsvContent(payload: ExportTablePayload): string {
  return rowsToCsvString(payload.headers, payload.rows);
}

/**
 * Generates a native Excel (.xlsx) workbook buffer with sanitized cells.
 */
export function buildSafeXlsxBuffer(payload: ExportTablePayload): Uint8Array {
  const safeHeaders = payload.headers.map((h) => sanitizeSpreadsheetCell(h));
  const safeRows = payload.rows.map((row) =>
    row.map((cell) => (typeof cell === 'number' ? cell : sanitizeSpreadsheetCell(cell))),
  );
  const sheet = XLSX.utils.aoa_to_sheet([safeHeaders, ...safeRows]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, payload.title.slice(0, 31) || 'Report');
  const out = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

/**
 * Zero-dependency standards-compliant PDF 1.4 generator for institutional reports.
 * Delegates to `renderInstitutionalPdf` (Tharteel emerald & gold theme, structured
 * multi-column tables, zebra striping, semantic status pills, metadata header & footer).
 * Works identically in Node automated tests and browser downloads.
 */
export function buildSimplePdfBytes(payload: ExportTablePayload): Uint8Array {
  return renderInstitutionalPdf(payload);
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadExportReport(
  payload: ExportTablePayload,
  format: 'csv' | 'xlsx' | 'pdf',
): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const base = `${safeSlug(payload.fileNameBase)}-${stamp}`;

  if (format === 'csv') {
    const csv = buildSafeCsvContent(payload);
    triggerBrowserDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${base}.csv`);
  } else if (format === 'xlsx') {
    const bytes = buildSafeXlsxBuffer(payload);
    triggerBrowserDownload(
      new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `${base}.xlsx`,
    );
  } else {
    const pdfBytes = buildSimplePdfBytes(payload);
    triggerBrowserDownload(
      new Blob(
        [pdfBytes.buffer.slice(pdfBytes.byteOffset, pdfBytes.byteOffset + pdfBytes.byteLength) as ArrayBuffer],
        { type: 'application/pdf' },
      ),
      `${base}.pdf`,
    );
  }
}

/**
 * Downloads a separate individual PDF file for each payload (e.g., Class 1..Class 10)
 * with a short delay between downloads so browsers save every file reliably.
 */
export async function downloadSeparateClassPdfs(
  payloads: ExportTablePayload[],
  onProgress?: (done: number, total: number, currentTitle: string) => void,
): Promise<number> {
  let count = 0;
  for (let i = 0; i < payloads.length; i += 1) {
    const payload = payloads[i];
    onProgress?.(i + 1, payloads.length, payload.title);
    downloadExportReport(payload, 'pdf');
    count += 1;
    if (i < payloads.length - 1) {
      await new Promise((resolve) => window.setTimeout(resolve, 220));
    }
  }
  return count;
}

/* -------------------------------------------------------------------------- */
/*                     7 Export Dataset Builders (No Passwords)               */
/* -------------------------------------------------------------------------- */

export function buildLeaderboardExportData(
  competition: CompetitionConfig,
  winners: CalculatedWinnerRow[],
  studentById: Map<string, UserAccount>,
  isFinalized: boolean,
): ExportTablePayload {
  return {
    title: `${competition.name} - Leaderboard`,
    subtitle: isFinalized ? 'FINALIZED SNAPSHOT (Admin Only)' : 'PROVISIONAL RANKINGS (Admin Only)',
    fileNameBase: `${competition.name}-leaderboard`,
    headers: [
      'Rank',
      'Tied',
      'Student Name',
      'Student ID',
      'Username',
      'Group',
      'Completed Khatms',
      'Partial Progress (%)',
      'Partial Ayahs',
      'Prize Eligibility',
      'Assigned Prize',
    ],
    rows: winners.map((w) => [
      w.displayRank,
      w.isTied ? 'Yes' : 'No',
      w.studentName,
      studentById.get(w.studentId)?.studentId ?? 'N/A',
      w.username,
      w.groupName,
      w.completedKhatms,
      w.partialPercent,
      w.partialAyahs,
      w.eligibleForPrize ? 'Eligible' : 'Ineligible',
      w.assignedPrize ? w.assignedPrize.name : '',
    ]),
  };
}

export function buildGroupReportExportData(
  competition: CompetitionConfig,
  groupRows: CompetitionGroupPerformanceRow[],
): ExportTablePayload {
  return {
    title: `${competition.name} - Group Report`,
    subtitle: 'Institution: Darul Hasanath | Sequential Khatm Aggregation',
    fileNameBase: `${competition.name}-groups`,
    headers: [
      'Rank',
      'Group Name',
      'Participating Students',
      'Total Completed Khatms',
      'Combined Partial Ayahs',
      'Avg Partial Progress (%)',
      'Group Target',
      'Target Progress (%)',
    ],
    rows: groupRows.map((g, idx) => [
      idx + 1,
      g.groupName,
      g.memberCount,
      g.totalCompletedKhatms,
      g.combinedPartialAyahs,
      g.averagePartialPercent,
      g.groupTarget ?? '',
      g.targetProgressPercent ?? '',
    ]),
  };
}

export function buildCompetitionSummaryExportData(
  competitions: CompetitionConfig[],
): ExportTablePayload {
  return {
    title: 'Darul Hasanath - Competition Summary',
    subtitle: 'All historical, active, scheduled, and draft competitions',
    fileNameBase: 'darul-hasanath-competitions',
    headers: [
      'Competition Name',
      'Year',
      'Start Date',
      'End Date',
      'Status',
      'Participation Mode',
      'Individual Target',
      'Group Target',
      'Final Snapshot Khatms',
    ],
    rows: competitions.map((c) => [
      c.name,
      c.year,
      c.startDate,
      c.endDate,
      COMPETITION_STATUS_LABELS[c.status],
      c.participationMode,
      c.individualKhatmTarget,
      c.groupKhatmTarget ?? '',
      c.finalResultsSnapshot?.totalCompletedKhatms ?? '',
    ]),
  };
}

export function buildKhatmHistoryExportData(
  students: UserAccount[],
  allRecords: RecitationRecord[],
  engine?: QuranMetadataEngine,
): ExportTablePayload {
  const rows: (string | number)[][] = [];
  for (const stu of students) {
    const progress = computeStudentSequentialProgress(stu.id, allRecords, engine);
    for (const cycle of progress.allCycles) {
      rows.push([
        stu.fullName,
        stu.studentId ?? 'N/A',
        stu.groupName || 'Unassigned',
        cycle.khatmNumber,
        cycle.status === 'completed' ? 'Completed' : 'In Progress',
        cycle.ayahsCompleted,
        cycle.startDate ?? '',
        cycle.completionDate ?? '',
      ]);
    }
  }
  return {
    title: 'Darul Hasanath - Khatm Completion History',
    subtitle: 'Sequential Quran Khatm Cycles (Surah 1:1 to 114:6)',
    fileNameBase: 'darul-hasanath-khatm-history',
    headers: [
      'Student Name',
      'Student ID',
      'Group',
      'Khatm #',
      'Status',
      'Ayahs Covered',
      'Start Date',
      'Completion Date',
    ],
    rows,
  };
}

export function buildRecitationRecordsExportData(
  records: RecitationRecord[],
): ExportTablePayload {
  return {
    title: 'Darul Hasanath - Recitation Records',
    subtitle: 'Automatic recording history (passwords and credentials excluded)',
    fileNameBase: 'darul-hasanath-recitation-records',
    headers: [
      'Record ID',
      'Date',
      'Prayer Time',
      'Student Name',
      'Username',
      'Start (Surah:Ayah)',
      'End (Surah:Ayah)',
      'Pages',
      'Total Ayahs',
      'Flag',
    ],
    rows: records.map((r) => [
      r.id,
      r.date,
      formatRecitationTime(r),
      r.studentName ?? r.studentId,
      r.username ?? '',
      `${r.startSurah}:${r.startAyah}`,
      `${r.endSurah}:${r.endAyah}`,
      `${r.startPage}-${r.endPage}`,
      r.totalAyahs,
      r.flag,
    ]),
  };
}

export function buildStudentReportExportData(
  student: UserAccount,
  allRecords: RecitationRecord[],
  engine?: QuranMetadataEngine,
): ExportTablePayload {
  const progress = computeStudentSequentialProgress(student.id, allRecords, engine);
  const stuRecords = allRecords
    .filter((r) => r.studentId === student.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  return {
    title: `Student Report - ${student.fullName}`,
    subtitle: `ID: ${student.studentId ?? 'N/A'} | Group: ${student.groupName || 'Unassigned'} | Completed Khatms: ${progress.completedKhatms} | Current: ${progress.currentKhatmPercentage}%`,
    fileNameBase: `student-report-${student.username}`,
    headers: [
      'Date',
      'Prayer Time',
      'Start (Surah:Ayah)',
      'End (Surah:Ayah)',
      'Pages',
      'Ayahs',
      'Flag',
      'Notes',
    ],
    rows: stuRecords.map((r) => [
      r.date,
      formatRecitationTime(r),
      `${r.startSurah}:${r.startAyah}`,
      `${r.endSurah}:${r.endAyah}`,
      `${r.startPage}-${r.endPage}`,
      r.totalAyahs,
      r.flag,
      r.notes ?? '',
    ]),
  };
}

export function buildWinnerListExportData(
  competition: CompetitionConfig,
  winners: CalculatedWinnerRow[],
  finalizedResults: FinalizedCompetitionResults | null,
): ExportTablePayload {
  const sourceWinners = finalizedResults ? finalizedResults.winners : winners;
  const rows: (string | number)[][] = sourceWinners
    .filter((w) => w.assignedPrize || w.displayRank <= 3)
    .map((w) => [
      w.displayRank,
      w.isTied ? 'Shared' : 'Solo',
      w.studentName,
      w.username,
      w.groupName,
      w.completedKhatms,
      `${w.partialPercent}%`,
      w.assignedPrize ? w.assignedPrize.name : 'Ranking Award Slot',
      w.assignedPrize ? PRIZE_TYPE_LABELS[w.assignedPrize.prizeType] : '',
      w.assignedPrize?.prizeValue ?? '',
    ]);

  if (finalizedResults) {
    for (const sr of finalizedResults.specialRecognitionAwards) {
      rows.push([
        'Special',
        'Award',
        sr.studentName,
        '',
        '',
        '-',
        '-',
        sr.prizeName,
        'Special Recognition',
        sr.note ?? '',
      ]);
    }
  }

  return {
    title: `${competition.name} - Winner List`,
    subtitle: finalizedResults
      ? `FINALIZED SNAPSHOT (${finalizedResults.finalizedAt.slice(0, 10)}) - Admin Only`
      : 'PROVISIONAL WINNER PREVIEW - Admin Only',
    fileNameBase: `${competition.name}-winners`,
    headers: [
      'Rank',
      'Standing',
      'Student Name',
      'Username',
      'Group',
      'Completed Khatms',
      'Partial Progress',
      'Prize / Award',
      'Prize Type',
      'Value / Note',
    ],
    rows,
  };
}

export function buildDailyCampaignExportData(
  summary: AdminDailyCampaignSummary,
  classLabel?: string,
  statusFilter?: string,
): ExportTablePayload {
  const scopePrefix = classLabel && classLabel !== 'all' ? `${classLabel} — ` : '';
  const statusSuffix =
    statusFilter && statusFilter !== 'all'
      ? ` (${DAILY_TARGET_STATUS_LABELS[statusFilter as keyof typeof DAILY_TARGET_STATUS_LABELS] ?? statusFilter})`
      : '';
  const filteredRows = summary.studentRows.filter((r) => {
    if (classLabel && classLabel !== 'all' && r.groupName !== classLabel) return false;
    if (statusFilter && statusFilter !== 'all' && r.daily.status !== statusFilter) return false;
    return true;
  });
  const achievedCount = filteredRows.filter(
    (r) => r.daily.status === 'target_achieved' || r.daily.status === 'target_exceeded',
  ).length;
  const totalJuz = Math.round(filteredRows.reduce((s, r) => s + r.daily.juzReadToday, 0) * 100) / 100;
  const hitPct =
    filteredRows.length > 0 ? Number(((achievedCount / filteredRows.length) * 100).toFixed(1)) : 0;

  const statusSlug =
    statusFilter && statusFilter !== 'all' ? `-${safeSlug(statusFilter)}` : '';

  return {
    title: `${scopePrefix}Daily Performance Report${statusSuffix} (${summary.date})`,
    subtitle: `Target: ${summary.dailyTarget} Juz/day | Enrolled: ${filteredRows.length} | Achieved: ${achievedCount} (${hitPct}%) | Total Juz Read: ${totalJuz}`,
    fileNameBase:
      classLabel && classLabel !== 'all'
        ? `huda-daily-performance-${safeSlug(classLabel)}${statusSlug}-${summary.date}`
        : `huda-daily-performance${statusSlug}-${summary.date}`,
    headers: [
      'Student Name',
      'Username',
      'Class',
      'Date',
      'Juz Read',
      'Daily Target',
      'Remaining Juz',
      'Full Juz Completed',
      'Ayahs Recited',
      'Achievement %',
      'Total Juz Completed',
      'Target Streak (days)',
    ],
    rows: filteredRows.map((row) => [
      row.studentName,
      row.username,
      row.groupName,
      row.daily.date,
      row.daily.juzReadToday,
      row.daily.dailyTarget,
      row.daily.remainingJuz,
      row.daily.completedJuzs,
      row.daily.totalAyahsRecited,
      `${row.daily.achievementPercent}%`,
      row.totalJuzCompleted,
      row.targetStreakDays,
    ]),
  };
}

export function buildDailyGroupExportData(
  summary: AdminDailyCampaignSummary,
): ExportTablePayload {
  return {
    title: `Daily Class-wise Target Report (${summary.date})`,
    subtitle: `Target: ${summary.dailyTarget} Juz/day | Timezone: ${summary.timeZone} | Classes: ${summary.groupRows.length}`,
    fileNameBase: `huda-daily-classes-${summary.date}`,
    headers: [
      'Class',
      'Enrolled Students',
      'Achieved Target',
      'Exceeded Target',
      'Below Target',
      'Not Started',
      'Full Juz Completed',
      'Total Juz Read',
      'Total Ayahs',
      'Achievement %',
    ],
    rows: summary.groupRows.map((g) => [
      g.groupName,
      g.studentCount,
      g.achievedCount,
      g.exceededCount,
      g.belowTargetCount,
      g.notStartedCount,
      g.totalJuzCompleted,
      g.totalJuzRead,
      g.totalAyahs,
      `${g.achievementPercent}%`,
    ]),
  };
}

export interface ClassOverallAnalysisRow {
  className: string;
  studentCount: number;
  activeStudents: number;
  totalKhatms: number;
  avgKhatmPercent: number;
  totalAyahs: number;
  totalSessions: number;
}

export function buildClassOverallAnalysisExportData(
  rows: ClassOverallAnalysisRow[],
  options?: { dateFrom?: string; dateTo?: string },
): ExportTablePayload {
  const rangeNote =
    options?.dateFrom || options?.dateTo
      ? ` | Period: ${options.dateFrom || 'Start'} to ${options.dateTo || 'Today'}`
      : '';
  const totalStudents = rows.reduce((s, r) => s + r.studentCount, 0);
  const totalKhatms = rows.reduce((s, r) => s + r.totalKhatms, 0);

  return {
    title: 'Class-wise Overall & Khatm Analysis',
    subtitle: `Darul Hasanath | Classes: ${rows.length} | Total Students: ${totalStudents} | Completed Khatms: ${totalKhatms}${rangeNote}`,
    fileNameBase: 'huda-class-overall-analysis',
    headers: [
      'Class',
      'Students',
      'Active Readers',
      'Completed Khatms',
      'Avg Current Khatm %',
      'Total Ayahs Recited',
      'Total Sessions',
    ],
    rows: rows.map((r) => [
      r.className,
      r.studentCount,
      r.activeStudents,
      r.totalKhatms,
      `${r.avgKhatmPercent}%`,
      r.totalAyahs,
      r.totalSessions,
    ]),
  };
}

export function buildClassStudentAnalysisExportData(
  rows: Array<{
    studentName: string;
    username: string;
    groupName: string;
    completedCyclesCount: number;
    currentCycleNumber: number;
    activeCyclePercent: number;
    totalAyahsRecited: number;
    totalSessions: number;
    nextExpectedSurah: number;
    nextExpectedAyah: number;
    lastActivityDate: string | null;
  }>,
  classLabel: string,
  options?: { dateFrom?: string; dateTo?: string },
): ExportTablePayload {
  const scope = classLabel === 'all' ? 'All Classes' : classLabel;
  const rangeNote =
    options?.dateFrom || options?.dateTo
      ? ` | Period: ${options.dateFrom || 'Start'} to ${options.dateTo || 'Today'}`
      : '';
  const totalKhatms = rows.reduce((s, r) => s + r.completedCyclesCount, 0);

  return {
    title: `${scope} — Student Khatm Analysis`,
    subtitle: `Darul Hasanath | Students: ${rows.length} | Completed Khatms: ${totalKhatms}${rangeNote}`,
    fileNameBase: `huda-analysis-${safeSlug(scope)}`,
    headers: [
      'Rank',
      'Student Name',
      'Username',
      'Class',
      'Completed Khatms',
      'Current Khatm',
      'Progress %',
      'Next Position',
      'Total Ayahs',
      'Sessions',
      'Last Activity',
    ],
    rows: rows.map((r, idx) => [
      idx + 1,
      r.studentName,
      r.username,
      r.groupName,
      r.completedCyclesCount,
      `#${r.currentCycleNumber}`,
      `${r.activeCyclePercent}%`,
      `${r.nextExpectedSurah}:${r.nextExpectedAyah}`,
      r.totalAyahsRecited,
      r.totalSessions,
      r.lastActivityDate ?? '-',
    ]),
  };
}

export function buildCampaignPeriodExportData(
  granularity: 'daily' | 'weekly' | 'monthly',
  rows: CampaignPeriodRow[],
  dailyTarget: number,
  scopeLabel?: string,
): ExportTablePayload {
  const scopePrefix = scopeLabel && scopeLabel !== 'all' ? `${scopeLabel} — ` : '';
  const titleLabel =
    granularity === 'daily'
      ? `${scopePrefix}Daily Campaign Report`
      : granularity === 'weekly'
        ? `${scopePrefix}Weekly Campaign Report`
        : `${scopePrefix}Monthly Campaign Report`;

  return {
    title: titleLabel,
    subtitle: `Huda Official Target: ${dailyTarget} Juz/day${scopeLabel && scopeLabel !== 'all' ? ` | Class: ${scopeLabel}` : ''}`,
    fileNameBase:
      scopeLabel && scopeLabel !== 'all'
        ? `huda-${granularity}-${safeSlug(scopeLabel)}-report`
        : `huda-${granularity}-campaign-report`,
    headers: [
      'Period',
      'Active Student-Days',
      'Target Achieved Days',
      'Full Juz Completed',
      'Total Juz Read',
      'Total Ayahs',
      'Achievement %',
    ],
    rows: rows.map((r) => [
      r.periodLabel,
      r.activeStudentDays,
      r.targetAchievedDays,
      r.totalJuzCompleted,
      r.totalJuzRead,
      r.totalAyahs,
      `${r.achievementPercent}%`,
    ]),
  };
}
