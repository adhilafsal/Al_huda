import type { ExportTablePayload } from './reportExportUtils';

// Huda & Darul Hasanath executive print palette (Obsidian & Burnished Gold)
const COLOR = {
  emeraldDark: '0.078 0.094 0.090', // #141817 obsidian
  emeraldMid: '0.133 0.161 0.153', // #222927 charcoal
  emeraldSoft: '0.945 0.933 0.902', // #f1eee6 warm ivory-gold
  emeraldBar: '0.776 0.604 0.231', // #c69a3b burnished gold
  gold: '0.776 0.604 0.231', // #c69a3b
  goldSoft: '0.973 0.953 0.898', // #f8f3e5
  goldBorder: '0.863 0.780 0.584', // #dcc795
  ivory: '0.976 0.973 0.961', // #f9f8f5
  white: '1 1 1',
  border: '0.827 0.812 0.776', // #d3cfc6
  borderStrong: '0.690 0.671 0.627', // #b0aba0
  rowRule: '0.902 0.890 0.867', // #e6e3dd
  trackBg: '0.898 0.914 0.902', // #e5e9e6
  ink: '0.094 0.125 0.110', // #18201c
  inkSecondary: '0.267 0.314 0.290', // #44504a
  inkMuted: '0.420 0.463 0.443', // #6b7671
  // Semantic status pill tones
  greenBg: '0.894 0.953 0.918',
  greenText: '0.067 0.345 0.204',
  amberBg: '0.988 0.945 0.867',
  amberText: '0.557 0.322 0.110',
  redBg: '0.984 0.914 0.910',
  redText: '0.620 0.165 0.145',
  violetBg: '0.933 0.914 0.976',
  violetText: '0.325 0.212 0.580',
  slateBg: '0.937 0.941 0.945',
  slateText: '0.329 0.357 0.380',
} as const;

const PAGE_WIDTH = 841.89; // A4 landscape (pt)
const PAGE_HEIGHT = 595.28;
const MARGIN_X = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2; // 769.89 pt
const FOOTER_Y = 24;

type CellAlign = 'left' | 'center' | 'right';

function normalizePdfText(raw: string): string {
  return String(raw ?? '')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2192]/g, '->')
    .replace(/[\u2190]/g, '<-')
    .replace(/[\u00B7\u2022]/g, '|')
    .replace(/[\u2265]/g, '>=')
    .replace(/[\u2264]/g, '<=')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();
}

function escapePdfLiteral(raw: string): string {
  return normalizePdfText(raw)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function charWidthFactor(ch: string): number {
  if ('iljtI.,:;|!\'`'.includes(ch)) return 0.27;
  if ('fr ()[]-/'.includes(ch)) return 0.33;
  if ('mwMW@%&'.includes(ch)) return 0.80;
  if (ch >= 'A' && ch <= 'Z') return 0.67;
  if (ch >= '0' && ch <= '9') return 0.56;
  return 0.53;
}

function estimateTextWidth(text: string, fontSize: number, bold = false): number {
  const normalized = normalizePdfText(text);
  let sum = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    sum += charWidthFactor(normalized[i]);
  }
  return sum * fontSize * (bold ? 1.07 : 1);
}

function truncateToWidth(text: string, maxWidth: number, fontSize: number, bold = false): string {
  const clean = normalizePdfText(text);
  if (!clean) return '';
  if (estimateTextWidth(clean, fontSize, bold) <= maxWidth) return clean;

  const ellipsis = '...';
  const ellW = estimateTextWidth(ellipsis, fontSize, bold);
  if (maxWidth <= ellW) return ellipsis;

  let out = '';
  for (let i = 0; i < clean.length; i += 1) {
    const next = out + clean[i];
    if (estimateTextWidth(next, fontSize, bold) + ellW > maxWidth) break;
    out = next;
  }
  return `${out.trimEnd()}${ellipsis}`;
}

function wrapIntoTwoLines(
  text: string,
  maxWidth: number,
  fontSize: number,
  bold = true,
): string[] {
  const clean = normalizePdfText(text);
  if (!clean) return [''];
  if (estimateTextWidth(clean, fontSize, bold) <= maxWidth) return [clean];

  const words = clean.split(' ');
  if (words.length <= 1) {
    return [truncateToWidth(clean, maxWidth, fontSize, bold)];
  }

  let line1 = '';
  let splitIdx = 0;
  for (let i = 0; i < words.length; i += 1) {
    const candidate = line1 ? `${line1} ${words[i]}` : words[i];
    if (estimateTextWidth(candidate, fontSize, bold) <= maxWidth || !line1) {
      line1 = candidate;
      splitIdx = i + 1;
    } else {
      break;
    }
  }

  if (splitIdx >= words.length) {
    return [truncateToWidth(line1, maxWidth, fontSize, bold)];
  }

  const rest = words.slice(splitIdx).join(' ');
  return [
    truncateToWidth(line1, maxWidth, fontSize, bold),
    truncateToWidth(rest, maxWidth, fontSize, bold),
  ];
}

function isPercentColumn(header: string): boolean {
  const h = header.toLowerCase();
  return h.includes('%') || h.includes('percent');
}

function isRankColumn(header: string): boolean {
  const h = header.toLowerCase().trim();
  return h === 'rank' || h === '#';
}

function isSummableColumn(header: string): boolean {
  const h = header.toLowerCase();
  if (
    h.includes('%') ||
    h.includes('rank') ||
    h.includes('target') ||
    h.includes('streak') ||
    h.includes('date') ||
    h.includes('year') ||
    h.includes('id') ||
    h.includes('position') ||
    h.includes('remaining') ||
    h.includes('current khatm')
  ) {
    return false;
  }
  return (
    h.includes('ayah') ||
    h.includes('session') ||
    h.includes('completed khatm') ||
    h.includes('full juz') ||
    h.includes('juz read') ||
    h === 'students' ||
    h.includes('enrolled') ||
    h.includes('active reader') ||
    h.includes('achieved') ||
    h.includes('exceeded') ||
    h.includes('below') ||
    h.includes('not started')
  );
}

function getColumnAlignment(header: string, rows: (string | number)[][], colIdx: number): CellAlign {
  const h = header.toLowerCase().trim();

  if (
    isRankColumn(header) ||
    h === 'class' ||
    h === 'status' ||
    h === 'role' ||
    h === 'flag' ||
    h === 'year' ||
    h === 'date' ||
    h === 'last activity' ||
    h === 'current khatm' ||
    h === 'next position' ||
    h === 'period' ||
    h.includes('date')
  ) {
    return 'center';
  }

  if (
    h.includes('name') ||
    h.includes('username') ||
    h.includes('group') ||
    h.includes('note') ||
    h.includes('reason') ||
    h.includes('action') ||
    h.includes('actor') ||
    h.includes('prize') ||
    h.includes('award') ||
    h.includes('detail') ||
    h.includes('description') ||
    h.includes('summary')
  ) {
    return 'left';
  }

  if (
    isPercentColumn(header) ||
    h.includes('count') ||
    h.includes('khatm') ||
    h.includes('ayah') ||
    h.includes('juz') ||
    h.includes('session') ||
    h.includes('student') ||
    h.includes('achieved') ||
    h.includes('exceeded') ||
    h.includes('below') ||
    h.includes('not started') ||
    h.includes('streak')
  ) {
    return 'right';
  }

  if (rows.length === 0) return 'left';
  let numCount = 0;
  let checked = 0;
  for (const r of rows.slice(0, 20)) {
    const raw = r[colIdx];
    const s = String(raw ?? '').trim();
    if (!s || s === '-') continue;
    checked += 1;
    if (typeof raw === 'number' || /^-?\d+(\.\d+)?%?$/.test(s)) numCount += 1;
  }
  return checked > 0 && numCount / checked >= 0.8 ? 'right' : 'left';
}

function shouldFormatWithCommas(header: string): boolean {
  const h = header.toLowerCase();
  return (
    !h.includes('year') &&
    !h.includes('id') &&
    !h.includes('date') &&
    !h.includes('rank') &&
    !h.includes('position') &&
    (h.includes('ayah') ||
      h.includes('session') ||
      h.includes('student') ||
      h.includes('khatm') ||
      h.includes('count') ||
      h.includes('juz'))
  );
}

function formatCellValue(header: string, rawVal: string | number | null | undefined): string {
  if (rawVal === null || rawVal === undefined) return '-';
  const s = String(rawVal).trim();
  if (!s) return '-';

  if (shouldFormatWithCommas(header) && /^-?\d+$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n) && Math.abs(n) >= 1000) {
      return n.toLocaleString('en-US');
    }
  }
  return s;
}

function getBadgeStyle(raw: string): { bg: string; fg: string } | null {
  const v = normalizePdfText(raw).toLowerCase();
  if (!v) return null;
  if (['target achieved', 'eligible', 'completed', 'active', 'finalized', 'normal', 'yes'].includes(v)) {
    return { bg: COLOR.greenBg, fg: COLOR.greenText };
  }
  if (['target exceeded', 'shared', 'super_admin'].includes(v)) {
    return { bg: COLOR.violetBg, fg: COLOR.violetText };
  }
  if (['in progress', 'flagged', 'scheduled', 'paused', 'provisional'].includes(v)) {
    return { bg: COLOR.amberBg, fg: COLOR.amberText };
  }
  if (['excluded', 'ineligible', 'suspended'].includes(v)) {
    return { bg: COLOR.redBg, fg: COLOR.redText };
  }
  if (['not started', 'inactive', 'archived', 'draft', 'no'].includes(v)) {
    return { bg: COLOR.slateBg, fg: COLOR.slateText };
  }
  return null;
}

function computeColumnWidths(
  headers: string[],
  rows: (string | number)[][],
  totalWidth: number,
  bodyFontSize: number,
  headerFontSize: number,
): number[] {
  const colCount = headers.length;
  if (colCount === 0) return [];

  const sampleRows = rows.slice(0, 60);
  const desired = headers.map((h, idx) => {
    const hLower = h.toLowerCase();
    // Compact fixed-proportion feel for Rank & short tag columns
    if (isRankColumn(h)) return 38;
    if (hLower === 'class') return 54;
    if (hLower === 'status') return 82;
    if (isPercentColumn(h)) return 76;

    const words = normalizePdfText(h).split(' ');
    const longestWord = words.reduce((a, b) => (b.length > a.length ? b : a), '');
    const headerMinW = Math.max(
      estimateTextWidth(longestWord, headerFontSize, true) + 14,
      estimateTextWidth(h, headerFontSize, true) * 0.68 + 14,
    );
    let maxBodyW = 0;
    for (const r of sampleRows) {
      const val = formatCellValue(h, r[idx]);
      const w = estimateTextWidth(val, bodyFontSize, false) + 14;
      if (w > maxBodyW) maxBodyW = w;
    }

    // Give primary name/label columns slightly more generous breathing room
    const isNameCol = hLower.includes('name') || hLower.includes('student name');
    const minW = isNameCol ? 110 : 48;
    const maxW = isNameCol ? 200 : 165;
    return Math.max(minW, Math.min(maxW, Math.max(headerMinW, Math.min(maxW, maxBodyW))));
  });

  const sumDesired = desired.reduce((a, b) => a + b, 0);
  if (sumDesired <= 0) {
    return headers.map(() => totalWidth / colCount);
  }

  const scale = totalWidth / sumDesired;
  return desired.map((w) => w * scale);
}

interface KpiCardItem {
  label: string;
  value: string;
  accent?: 'emerald' | 'gold';
}

function buildKpiCards(subtitle: string | undefined, totalRecords: number): KpiCardItem[] {
  const cards: KpiCardItem[] = [];
  if (subtitle) {
    const parts = normalizePdfText(subtitle)
      .split('|')
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (/^darul hasanath$/i.test(part)) continue;
      const match = /^([^:]{2,26}):\s*(.+)$/.exec(part);
      if (match) {
        cards.push({
          label: match[1].trim().toUpperCase(),
          value: match[2].trim(),
          accent: cards.length === 0 ? 'emerald' : 'gold',
        });
      }
      if (cards.length >= 4) break;
    }
  }

  if (cards.length < 4 && !cards.some((c) => /record|student/i.test(c.label))) {
    cards.unshift({
      label: 'TOTAL RECORDS',
      value: totalRecords.toLocaleString('en-US'),
      accent: 'emerald',
    });
  }

  return cards.slice(0, 4);
}

function parsePercentValue(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/%$/, '');
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(100, n));
}

function rectFill(x: number, y: number, w: number, h: number, rgb: string): string {
  return `q ${rgb} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`;
}

function rectStroke(
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: string,
  lineWidth = 0.6,
): string {
  return `q ${rgb} RG ${lineWidth.toFixed(2)} w ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`;
}

function lineStroke(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rgb: string,
  lineWidth = 0.5,
): string {
  return `q ${rgb} RG ${lineWidth.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`;
}

function drawText(
  text: string,
  x: number,
  y: number,
  size: number,
  rgb: string,
  bold = false,
): string {
  const font = bold ? '/F2' : '/F1';
  return `BT ${rgb} rg ${font} ${size.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapePdfLiteral(text)}) Tj ET`;
}

function drawAlignedText(
  text: string,
  cellX: number,
  cellW: number,
  baselineY: number,
  size: number,
  rgb: string,
  align: CellAlign,
  bold = false,
  padX = 6,
): string {
  const txt = truncateToWidth(text, Math.max(12, cellW - padX * 2), size, bold);
  const w = estimateTextWidth(txt, size, bold);
  let x = cellX + padX;
  if (align === 'right') x = cellX + cellW - padX - w;
  else if (align === 'center') x = cellX + (cellW - w) / 2;
  return drawText(txt, Math.max(cellX + 2, x), baselineY, size, rgb, bold);
}

function cleanDisplayTitle(rawTitle: string): string {
  const cleaned = normalizePdfText(rawTitle);
  return cleaned.replace(/^Darul Hasanath\s*[-|:]\s*Darul Hasanath\s+/i, 'Darul Hasanath ');
}

function fmtMetaDate(_d: Date): string {
  return '';
}

function buildReferenceId(_d: Date): string {
  return '';
}

/**
 * Generates an executive, standards-compliant multi-page PDF 1.4 document
 * styled with Darul Hasanath / Tharteel's official letterhead, KPI cards,
 * clean aligned tables, inline progress bars, totals row, and signature block.
 * Zero external dependencies — works identically in Browser and Node tests.
 */
export function renderInstitutionalPdf(payload: ExportTablePayload): Uint8Array {
  const headers = payload.headers.length > 0 ? payload.headers : ['Value'];
  const rows = payload.rows;
  const colCount = headers.length;

  const headerFontSize = colCount >= 11 ? 6.8 : colCount >= 8 ? 7.3 : 7.8;
  const bodyFontSize = colCount >= 11 ? 7.1 : colCount >= 8 ? 7.6 : 8.1;
  const colWidths = computeColumnWidths(headers, rows, CONTENT_WIDTH, bodyFontSize, headerFontSize);
  const colAligns = headers.map((h, i) => getColumnAlignment(h, rows, i));

  const headerLinesByCol = headers.map((h, i) =>
    wrapIntoTwoLines(h, Math.max(18, colWidths[i] - 10), headerFontSize, true),
  );
  const maxHeaderLines = headerLinesByCol.reduce((m, ls) => Math.max(m, ls.length), 1);
  const tableHeaderH = maxHeaderLines > 1 ? 29 : 23;
  const rowH = 22;

  // Determine optional totals row
  const summableMask = headers.map((h) => isSummableColumn(h));
  const hasTotalsRow = rows.length > 0 && summableMask.some(Boolean);
  const totalsRowH = hasTotalsRow ? 23 : 0;
  const totalsValues = headers.map((_, c) => {
    if (!summableMask[c]) return '';
    let sum = 0;
    let count = 0;
    for (const r of rows) {
      const n = Number(String(r[c] ?? '').replace(/,/g, '').trim());
      if (Number.isFinite(n)) {
        sum += n;
        count += 1;
      }
    }
    if (count === 0) return '';
    const rounded = Math.round(sum * 100) / 100;
    return Number.isInteger(rounded)
      ? rounded.toLocaleString('en-US')
      : rounded.toFixed(2);
  });

  // Vertical layout coordinates
  const signatureBlockH = 74;
  const p1TableTop = PAGE_HEIGHT - 178;
  const pNTableTop = PAGE_HEIGHT - 74;
  const tableBottomLimit = FOOTER_Y + 26;

  // Reserve space for totals + signatures nicely on single-page reports when possible
  const reserveLast = totalsRowH + signatureBlockH + 14;
  const p1SingleCap = Math.max(1, Math.floor((p1TableTop - tableHeaderH - tableBottomLimit - reserveLast) / rowH));
  const p1FullCap = Math.max(1, Math.floor((p1TableTop - tableHeaderH - tableBottomLimit) / rowH));
  const pNFullCap = Math.max(1, Math.floor((pNTableTop - tableHeaderH - tableBottomLimit) / rowH));

  const pagesRows: (string | number)[][][] = [];
  if (rows.length === 0) {
    pagesRows.push([]);
  } else if (rows.length <= p1SingleCap) {
    pagesRows.push(rows);
  } else {
    pagesRows.push(rows.slice(0, p1FullCap));
    let offset = p1FullCap;
    while (offset < rows.length) {
      pagesRows.push(rows.slice(offset, offset + pNFullCap));
      offset += pNFullCap;
    }
  }

  const now = new Date();
  void fmtMetaDate(now);
  void buildReferenceId(now);
  const displayTitle = cleanDisplayTitle(payload.title);
  const kpiCards = buildKpiCards(payload.subtitle, rows.length);
  const totalPages = pagesRows.length;

  // Check if final page has enough room for the signature block
  const lastPageRowsCount = pagesRows[pagesRows.length - 1].length || 1;
  const lastPageTableTop = totalPages === 1 ? p1TableTop : pNTableTop;
  const lastPageBottomAfterTable =
    lastPageTableTop - tableHeaderH - lastPageRowsCount * rowH - totalsRowH;
  const showSignaturesOnLastPage = lastPageBottomAfterTable >= tableBottomLimit + signatureBlockH;

  const objects: string[] = ['', ''];
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  const pageObjNums: number[] = [];

  pagesRows.forEach((pageRows, pageIndex) => {
    const pageObjNum = 5 + pageIndex * 2;
    const contentObjNum = pageObjNum + 1;
    const isFirstPage = pageIndex === 0;
    const isLastPage = pageIndex === totalPages - 1;
    pageObjNums.push(pageObjNum);

    const ops: string[] = [];

    // Crisp outer page hairline top stripe
    ops.push(rectFill(0, PAGE_HEIGHT - 5, PAGE_WIDTH, 5, COLOR.emeraldDark));
    ops.push(rectFill(0, PAGE_HEIGHT - 6.8, PAGE_WIDTH, 1.8, COLOR.gold));

    if (isFirstPage) {
      // === Clean Official White Letterhead (ink-friendly, executive standard) ===
      const headerTop = PAGE_HEIGHT - 22;
      const emblemSize = 36;
      const emblemY = headerTop - emblemSize;

      // Monogram Emblem
      ops.push(rectFill(MARGIN_X, emblemY, emblemSize, emblemSize, COLOR.emeraldDark));
      ops.push(rectStroke(MARGIN_X + 2.5, emblemY + 2.5, emblemSize - 5, emblemSize - 5, COLOR.gold, 0.9));
      ops.push(drawText('H', MARGIN_X + 11.4, emblemY + 11.5, 19, COLOR.gold, true));

      // Institution & Campaign title
      ops.push(drawText('DARUL HASANATH', MARGIN_X + 46, emblemY + 22, 13.5, COLOR.emeraldDark, true));
      ops.push(drawText('HUDA  |  QURAN COMPLETION CAMPAIGN', MARGIN_X + 46, emblemY + 9, 7.8, COLOR.gold, true));

      // Right-aligned Document Badge
      const pillLabel = 'OFFICIAL REPORT';
      const pillW = estimateTextWidth(pillLabel, 6.8, true) + 18;
      const pillH = 16;
      const pillX = PAGE_WIDTH - MARGIN_X - pillW;
      const pillY = emblemY + (emblemSize - pillH) / 2;
      ops.push(rectFill(pillX, pillY, pillW, pillH, COLOR.goldSoft));
      ops.push(rectStroke(pillX, pillY, pillW, pillH, COLOR.goldBorder, 0.7));
      ops.push(
        drawText(
          pillLabel,
          pillX + (pillW - estimateTextWidth(pillLabel, 6.8, true)) / 2,
          pillY + 5.3,
          6.8,
          COLOR.emeraldDark,
          true,
        ),
      );

      // Hairline divider beneath letterhead
      const ruleY = emblemY - 11;
      ops.push(lineStroke(MARGIN_X, ruleY, PAGE_WIDTH - MARGIN_X, ruleY, COLOR.border, 0.8));
      ops.push(lineStroke(MARGIN_X, ruleY, MARGIN_X + 92, ruleY, COLOR.gold, 2.0));

      // === Report Title ===
      const titleY = ruleY - 24;
      ops.push(
        drawText(
          truncateToWidth(displayTitle, CONTENT_WIDTH, 16, true),
          MARGIN_X,
          titleY,
          16,
          COLOR.ink,
          true,
        ),
      );

      // === Balanced Executive KPI Summary Cards Row (exact CONTENT_WIDTH) ===
      const cardsTop = titleY - 14;
      const cardH = 40;
      const cardY = cardsTop - cardH;
      const cardGap = 10;
      const count = Math.max(1, kpiCards.length);
      const cardW = (CONTENT_WIDTH - cardGap * (count - 1)) / count;

      kpiCards.forEach((kc, idx) => {
        const kx = MARGIN_X + idx * (cardW + cardGap);
        ops.push(rectFill(kx, cardY, cardW, cardH, COLOR.ivory));
        ops.push(rectStroke(kx, cardY, cardW, cardH, COLOR.border, 0.65));
        ops.push(
          rectFill(
            kx,
            cardY + cardH - 2.6,
            cardW,
            2.6,
            kc.accent === 'emerald' ? COLOR.emeraldDark : COLOR.gold,
          ),
        );
        ops.push(drawText(kc.label, kx + 10, cardY + 25.5, 6.2, COLOR.inkMuted, true));
        ops.push(
          drawText(
            truncateToWidth(kc.value, cardW - 20, 11.5, true),
            kx + 10,
            cardY + 10,
            11.5,
            COLOR.ink,
            true,
          ),
        );
      });
    } else {
      // === Compact Running Header (Pages 2+) ===
      const runY = PAGE_HEIGHT - 36;
      ops.push(drawText('DARUL HASANATH', MARGIN_X, runY, 8.5, COLOR.emeraldDark, true));
      const midTitle = truncateToWidth(displayTitle, CONTENT_WIDTH - 280, 9.0, true);
      ops.push(drawText(midTitle, MARGIN_X + 108, runY, 9.0, COLOR.ink, true));

      const rightCont = `Page ${pageIndex + 1} of ${totalPages}`;
      const rightW = estimateTextWidth(rightCont, 7.3, false);
      ops.push(drawText(rightCont, PAGE_WIDTH - MARGIN_X - rightW, runY, 7.3, COLOR.inkMuted, false));

      ops.push(lineStroke(MARGIN_X, runY - 10, PAGE_WIDTH - MARGIN_X, runY - 10, COLOR.border, 0.7));
      ops.push(lineStroke(MARGIN_X, runY - 10, MARGIN_X + 72, runY - 10, COLOR.gold, 1.8));
    }

    // === Structured Data Table ===
    const tableTop = isFirstPage ? p1TableTop : pNTableTop;
    const headerY = tableTop - tableHeaderH;

    // Clean Emerald Header Band + Gold Bottom Accent (no harsh vertical bars!)
    ops.push(rectFill(MARGIN_X, headerY, CONTENT_WIDTH, tableHeaderH, COLOR.emeraldDark));
    ops.push(rectFill(MARGIN_X, headerY, CONTENT_WIDTH, 1.8, COLOR.gold));

    let cx = MARGIN_X;
    for (let c = 0; c < colCount; c += 1) {
      const cw = colWidths[c];
      const hLines = headerLinesByCol[c];
      const align = colAligns[c];

      if (hLines.length === 1) {
        ops.push(
          drawAlignedText(
            hLines[0],
            cx,
            cw,
            headerY + (tableHeaderH - headerFontSize) / 2 + 1.5,
            headerFontSize,
            COLOR.white,
            align,
            true,
            6,
          ),
        );
      } else {
        const lineGap = headerFontSize + 2.2;
        const firstY = headerY + tableHeaderH / 2 + lineGap / 2 - 1.5;
        hLines.forEach((txt, li) => {
          ops.push(drawAlignedText(txt, cx, cw, firstY - li * lineGap, headerFontSize, COLOR.white, align, true, 6));
        });
      }

      cx += cw;
    }

    // Body rows
    let currentTop = headerY;
    if (pageRows.length === 0) {
      const emptyH = 44;
      const emptyY = currentTop - emptyH;
      ops.push(rectFill(MARGIN_X, emptyY, CONTENT_WIDTH, emptyH, COLOR.white));
      const msg = 'No records match the selected filters.';
      const msgW = estimateTextWidth(msg, 9.2, false);
      ops.push(drawText(msg, MARGIN_X + (CONTENT_WIDTH - msgW) / 2, emptyY + 18, 9.2, COLOR.inkMuted, false));
      currentTop = emptyY;
    } else {
      pageRows.forEach((row, rIdx) => {
        const ry = currentTop - rowH;
        const bg = rIdx % 2 === 1 ? COLOR.ivory : COLOR.white;
        ops.push(rectFill(MARGIN_X, ry, CONTENT_WIDTH, rowH, bg));

        let rx = MARGIN_X;
        for (let c = 0; c < colCount; c += 1) {
          const cw = colWidths[c];
          const header = headers[c];
          const displayVal = formatCellValue(header, row[c]);
          const badge = getBadgeStyle(displayVal);
          const align = colAligns[c];
          const isRank = isRankColumn(header);
          const isPct = isPercentColumn(header);

          if (isRank && (displayVal === '1' || displayVal === '2' || displayVal === '3')) {
            // Subtle medal pill for top 3 rank
            const pillW = 20;
            const pillH = 13.5;
            const pillX = rx + (cw - pillW) / 2;
            const pillY = ry + (rowH - pillH) / 2;
            ops.push(
              rectFill(
                pillX,
                pillY,
                pillW,
                pillH,
                displayVal === '1' ? COLOR.goldSoft : COLOR.slateBg,
              ),
            );
            ops.push(
              rectStroke(
                pillX,
                pillY,
                pillW,
                pillH,
                displayVal === '1' ? COLOR.gold : COLOR.border,
                0.6,
              ),
            );
            ops.push(
              drawAlignedText(
                displayVal,
                pillX,
                pillW,
                pillY + 4,
                bodyFontSize,
                displayVal === '1' ? COLOR.emeraldDark : COLOR.inkSecondary,
                'center',
                true,
                0,
              ),
            );
          } else if (badge && cw >= 42) {
            // Semantic status pill
            const pillText = truncateToWidth(displayVal, cw - 14, bodyFontSize - 0.5, true);
            const pillW = Math.min(cw - 8, estimateTextWidth(pillText, bodyFontSize - 0.5, true) + 12);
            const pillH = 13;
            const pillX =
              align === 'right'
                ? rx + cw - 5 - pillW
                : align === 'center'
                  ? rx + (cw - pillW) / 2
                  : rx + 5;
            const pillY = ry + (rowH - pillH) / 2;
            ops.push(rectFill(pillX, pillY, pillW, pillH, badge.bg));
            ops.push(
              drawAlignedText(
                pillText,
                pillX,
                pillW,
                pillY + 3.9,
                bodyFontSize - 0.5,
                badge.fg,
                'center',
                true,
                0,
              ),
            );
          } else if (isPct && cw >= 62) {
            // Clean mini inline progress bar + right-aligned percentage
            const pctNum = parsePercentValue(row[c]);
            const textLabel = displayVal;
            const textW = estimateTextWidth(textLabel, bodyFontSize, true);
            const labelAreaW = Math.max(28, textW + 4);
            const barW = Math.max(16, cw - labelAreaW - 14);
            const barH = 4.2;
            const barX = rx + 6;
            const barY = ry + (rowH - barH) / 2;
            ops.push(rectFill(barX, barY, barW, barH, COLOR.trackBg));
            if (pctNum !== null && pctNum > 0) {
              ops.push(rectFill(barX, barY, (barW * pctNum) / 100, barH, COLOR.emeraldBar));
            }
            ops.push(
              drawAlignedText(
                textLabel,
                rx,
                cw,
                ry + (rowH - bodyFontSize) / 2 + 1.5,
                bodyFontSize,
                COLOR.ink,
                'right',
                true,
                6,
              ),
            );
          } else {
            const isPrimaryCol = header.toLowerCase().includes('student name') || header.toLowerCase() === 'class';
            const color = displayVal === '-' ? COLOR.inkMuted : COLOR.ink;
            ops.push(
              drawAlignedText(
                displayVal,
                rx,
                cw,
                ry + (rowH - bodyFontSize) / 2 + 1.5,
                bodyFontSize,
                color,
                align,
                isPrimaryCol,
                6,
              ),
            );
          }

          rx += cw;
        }

        ops.push(lineStroke(MARGIN_X, ry, MARGIN_X + CONTENT_WIDTH, ry, COLOR.rowRule, 0.45));
        currentTop = ry;
      });
    }

    // === Summary / Totals Row on Final Page ===
    if (isLastPage && hasTotalsRow) {
      const ty = currentTop - totalsRowH;
      ops.push(rectFill(MARGIN_X, ty, CONTENT_WIDTH, totalsRowH, COLOR.emeraldSoft));
      ops.push(lineStroke(MARGIN_X, currentTop, MARGIN_X + CONTENT_WIDTH, currentTop, COLOR.emeraldDark, 1.1));

      let tx = MARGIN_X;
      let totalLabelPlaced = false;
      for (let c = 0; c < colCount; c += 1) {
        const cw = colWidths[c];
        const sumVal = totalsValues[c];
        const align = colAligns[c];

        if (!totalLabelPlaced && !summableMask[c] && cw >= 52 && !isRankColumn(headers[c])) {
          ops.push(
            drawAlignedText(
              'TOTAL / SUMMARY',
              tx,
              cw,
              ty + (totalsRowH - bodyFontSize) / 2 + 1.5,
              bodyFontSize,
              COLOR.emeraldDark,
              'left',
              true,
              6,
            ),
          );
          totalLabelPlaced = true;
        } else if (sumVal) {
          ops.push(
            drawAlignedText(
              sumVal,
              tx,
              cw,
              ty + (totalsRowH - bodyFontSize) / 2 + 1.5,
              bodyFontSize,
              COLOR.emeraldDark,
              align,
              true,
              6,
            ),
          );
        }
        tx += cw;
      }

      currentTop = ty;
    }

    // Crisp outer table frame
    ops.push(rectStroke(MARGIN_X, currentTop, CONTENT_WIDTH, tableTop - currentTop, COLOR.border, 0.75));

    // === Official Verification / Signature Block (Final Page) ===
    if (isLastPage && showSignaturesOnLastPage) {
      const sigBaseY = FOOTER_Y + 34;
      const sigGap = 36;
      const sigCount = 3;
      const sigW = (CONTENT_WIDTH - sigGap * (sigCount - 1)) / sigCount;
      const signers = [
        { role: 'Prepared By', sub: 'Huda Admin Portal' },
        { role: 'Verified By', sub: 'Class Teacher / Coordinator' },
        { role: 'Approved By', sub: 'Principal, Darul Hasanath' },
      ];

      signers.forEach((s, idx) => {
        const sx = MARGIN_X + idx * (sigW + sigGap);
        ops.push(lineStroke(sx, sigBaseY + 24, sx + sigW, sigBaseY + 24, COLOR.borderStrong, 0.65));
        ops.push(drawText(s.role, sx, sigBaseY + 11.5, 7.8, COLOR.ink, true));
        ops.push(drawText(s.sub, sx, sigBaseY + 1, 6.8, COLOR.inkMuted, false));
      });
    }

    // === Running Footer ===
    ops.push(lineStroke(MARGIN_X, FOOTER_Y + 12, PAGE_WIDTH - MARGIN_X, FOOTER_Y + 12, COLOR.gold, 0.75));
    ops.push(
      drawText(
        'Darul Hasanath  |  Confidential Institutional Record',
        MARGIN_X,
        FOOTER_Y,
        7.1,
        COLOR.inkMuted,
        false,
      ),
    );
    const centerText = 'Huda - Quran Completion Campaign';
    const centerW = estimateTextWidth(centerText, 7.1, false);
    ops.push(drawText(centerText, (PAGE_WIDTH - centerW) / 2, FOOTER_Y, 7.1, COLOR.inkMuted, false));

    const pageLabel = `Page ${pageIndex + 1} of ${totalPages}`;
    const pageW = estimateTextWidth(pageLabel, 7.4, true);
    ops.push(drawText(pageLabel, PAGE_WIDTH - MARGIN_X - pageW, FOOTER_Y, 7.4, COLOR.emeraldDark, true));

    const stream = ops.join('\n');
    const streamLen = new TextEncoder().encode(stream).byteLength;

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj`,
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${streamLen} >>\nstream\n${stream}\nendstream\nendobj`,
    );
  });

  objects[0] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj';
  objects[1] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj`;

  const encoder = new TextEncoder();
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdf).byteLength);
    pdf += `${obj}\n`;
  }
  const xrefPos = encoder.encode(pdf).byteLength;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (const off of offsets) {
    pdf += `${String(off).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return encoder.encode(pdf);
}
