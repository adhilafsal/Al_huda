import * as XLSX from 'xlsx';
import type { UserAccount } from '../../../types';
import { computeStudentSequentialProgress } from '../../progress/utils';
import type { QuranMetadataEngine } from '../../quran/utils';
import type { RecitationRecord } from '../../recitation/types';
import {
  rowsToCsvString,
  sanitizeSpreadsheetCell,
} from '../../students/utils/studentImportUtils';
import {
  COMPETITION_STATUS_LABELS,
  type CompetitionConfig,
  type CompetitionGroupPerformanceRow,
} from '../types/competition';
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

function escapePdfText(raw: string): string {
  // Restrict to safe printable ASCII for Helvetica Type1 font
  const ascii = raw.replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function truncateLine(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

/**
 * Zero-dependency standards-compliant PDF 1.4 generator for institutional reports.
 * Supports multiple pages, Darul Hasanath header branding, and clean tabular text.
 * Works identically in Node automated tests and browser downloads.
 */
export function buildSimplePdfBytes(payload: ExportTablePayload): Uint8Array {
  const pageWidth = 842; // A4 landscape pt
  const pageHeight = 595;
  const marginX = 40;
  const topY = 550;
  const lineHeight = 14;
  const maxLinesPerPage = 32;
  const maxChars = 118;

  const contentLines: string[] = [];
  contentLines.push(payload.headers.map((h) => String(h)).join(' | '));
  contentLines.push('-'.repeat(Math.min(maxChars, 110)));
  for (const row of payload.rows) {
    contentLines.push(truncateLine(row.map((c) => sanitizeSpreadsheetCell(c)).join(' | '), maxChars));
  }
  if (payload.rows.length === 0) {
    contentLines.push('No records match the selected filters.');
  }

  const chunks: string[][] = [];
  for (let i = 0; i < contentLines.length; i += maxLinesPerPage) {
    chunks.push(contentLines.slice(i, i + maxLinesPerPage));
  }
  if (chunks.length === 0) chunks.push(['No records available.']);

  // Build PDF object graph:
  // 1: Catalog, 2: Pages, 3: Font (Helvetica), 4: Font (Helvetica-Bold), then per page: Page + Content
  const objects: string[] = [];
  objects.push(''); // 1 placeholder
  objects.push(''); // 2 placeholder
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  const pageObjNums: number[] = [];
  const generatedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

  chunks.forEach((lines, pageIndex) => {
    const contentObjNum = 5 + pageIndex * 2 + 1;
    const pageObjNum = 5 + pageIndex * 2;
    pageObjNums.push(pageObjNum);

    const streamOps: string[] = [];
    // Header brand & title
    streamOps.push('BT');
    streamOps.push('/F2 13 Tf');
    streamOps.push(`1 0 0 1 ${marginX} ${topY} Tm`);
    streamOps.push(`(${escapePdfText(`Darul Hasanath - ${payload.title}`)}) Tj`);
    streamOps.push('ET');

    streamOps.push('BT');
    streamOps.push('/F1 9 Tf');
    streamOps.push(`1 0 0 1 ${marginX} ${topY - 16} Tm`);
    const sub = payload.subtitle
      ? `${payload.subtitle}  |  Generated: ${generatedAt} UTC  |  Page ${pageIndex + 1}/${chunks.length}`
      : `Ramadan Quran Tracker  |  Generated: ${generatedAt} UTC  |  Page ${pageIndex + 1}/${chunks.length}`;
    streamOps.push(`(${escapePdfText(truncateLine(sub, maxChars))}) Tj`);
    streamOps.push('ET');

    // Body rows
    streamOps.push('BT');
    streamOps.push('/F1 8.5 Tf');
    let y = topY - 40;
    for (const line of lines) {
      streamOps.push(`1 0 0 1 ${marginX} ${y} Tm`);
      streamOps.push(`(${escapePdfText(line)}) Tj`);
      y -= lineHeight;
    }
    streamOps.push('ET');

    const stream = streamOps.join('\n');
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj`,
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`,
    );
  });

  objects[0] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj';
  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new TextEncoder().encode(pdf);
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
      'Time',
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
      `${r.startTime}-${r.endTime}`,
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
      'Time',
      'Start (Surah:Ayah)',
      'End (Surah:Ayah)',
      'Pages',
      'Ayahs',
      'Flag',
      'Notes',
    ],
    rows: stuRecords.map((r) => [
      r.date,
      `${r.startTime}-${r.endTime}`,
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
