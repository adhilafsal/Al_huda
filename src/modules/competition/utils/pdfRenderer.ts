import type { ExportTablePayload } from './reportExportUtils';

// Tharteel brand palette (matched to official emerald & gold logo)
const COLOR = {
  emeraldDark: '0.055 0.231 0.180', // #0e3b2e
  emeraldMid: '0.086 0.294 0.231', // #164b3b
  gold: '0.773 0.604 0.247', // #c59a3f
  goldSoft: '0.961 0.933 0.859', // #f5eedb
  ivory: '0.973 0.961 0.937', // #f8f5ef
  white: '1 1 1',
  border: '0.847 0.812 0.753', // #d8cfc0
  rowRule: '0.902 0.878 0.839', // #e6e0d6
  ink: '0.102 0.141 0.122', // #1a241f
  inkMuted: '0.369 0.420 0.392', // #5e6b64
  inkLight: '0.839 0.878 0.859', // #d6e0db
  // Subtle semantic badge tones
  greenBg: '0.902 0.957 0.922',
  greenText: '0.075 0.369 0.220',
  amberBg: '0.988 0.949 0.878',
  amberText: '0.569 0.337 0.149',
  redBg: '0.984 0.914 0.910',
  redText: '0.620 0.165 0.145',
  violetBg: '0.937 0.918 0.980',
  violetText: '0.345 0.224 0.600',
  slateBg: '0.945 0.949 0.953',
  slateText: '0.349 0.376 0.400',
} as const;

const PAGE_WIDTH = 841.89; // A4 landscape (pt)
const PAGE_HEIGHT = 595.28;
const MARGIN_X = 34;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FOOTER_Y = 26;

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
  if (ch >= 'A' && ch <= 'Z') return 0.66;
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

function isNumericHeader(header: string): boolean {
  const h = header.toLowerCase();
  return (
    h === 'rank' ||
    h === 'year' ||
    h === 'ayahs' ||
    h.includes('count') ||
    h.includes('khatm') ||
    h.includes('ayah') ||
    h.includes('juz') ||
    h.includes('target') ||
    h.includes('student') && (h.includes('enrolled') || h.includes('total')) ||
    h.includes('achieved') ||
    h.includes('exceeded') ||
    h.includes('below') ||
    h.includes('not started') ||
    h.includes('%') ||
    h.includes('streak')
  ) && !h.includes('name') && !h.includes('id') && !h.includes('range') && !h.includes('start') && !h.includes('end') && !h.includes('history');
}

function isNumericColumn(header: string, rows: (string | number)[][], colIdx: number): boolean {
  if (header.toLowerCase().includes('name') || header.toLowerCase().includes('id') || header.toLowerCase().includes('group')) {
    return false;
  }
  if (isNumericHeader(header)) return true;
  if (rows.length === 0) return false;
  let numCount = 0;
  let checked = 0;
  for (const r of rows.slice(0, 20)) {
    const raw = r[colIdx];
    const s = String(raw ?? '').trim();
    if (!s || s === '-') continue;
    checked += 1;
    if (typeof raw === 'number' || /^-?\d+(\.\d+)?%?$/.test(s)) numCount += 1;
  }
  return checked > 0 && numCount / checked >= 0.8;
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
    const words = normalizePdfText(h).split(' ');
    const longestWord = words.reduce((a, b) => (b.length > a.length ? b : a), '');
    const headerMinW = Math.max(
      estimateTextWidth(longestWord, headerFontSize, true) + 12,
      estimateTextWidth(h, headerFontSize, true) * 0.62 + 12,
    );
    let maxBodyW = 0;
    for (const r of sampleRows) {
      const val = String(r[idx] ?? '');
      const w = estimateTextWidth(val, bodyFontSize, false) + 12;
      if (w > maxBodyW) maxBodyW = w;
    }
    const clampedBody = Math.min(185, maxBodyW);
    return Math.max(38, Math.min(190, Math.max(headerMinW, clampedBody)));
  });

  const sumDesired = desired.reduce((a, b) => a + b, 0);
  if (sumDesired <= 0) {
    return headers.map(() => totalWidth / colCount);
  }

  const scale = totalWidth / sumDesired;
  return desired.map((w) => w * scale);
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

function cleanDisplayTitle(rawTitle: string): string {
  const cleaned = normalizePdfText(rawTitle);
  // Avoid duplicating "Darul Hasanath - Darul Hasanath ..."
  return cleaned.replace(/^Darul Hasanath\s*[-|:]\s*Darul Hasanath\s+/i, 'Darul Hasanath ');
}

function fmtMetaDate(d: Date): string {
  return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

/**
 * Generates an executive, standards-compliant multi-page PDF 1.4 document
 * styled with Tharteel's emerald & gold institutional theme.
 * Zero external dependencies — works identically in Browser and Node tests.
 */
export function renderInstitutionalPdf(payload: ExportTablePayload): Uint8Array {
  const headers = payload.headers.length > 0 ? payload.headers : ['Value'];
  const rows = payload.rows;
  const colCount = headers.length;

  const headerFontSize = colCount >= 11 ? 6.8 : colCount >= 8 ? 7.4 : 8.0;
  const bodyFontSize = colCount >= 11 ? 7.0 : colCount >= 8 ? 7.6 : 8.2;
  const colWidths = computeColumnWidths(headers, rows, CONTENT_WIDTH, bodyFontSize, headerFontSize);
  const colAlignRight = headers.map((h, i) => isNumericColumn(h, rows, i));

  const headerLinesByCol = headers.map((h, i) =>
    wrapIntoTwoLines(h, Math.max(20, colWidths[i] - 9), headerFontSize, true),
  );
  const maxHeaderLines = headerLinesByCol.reduce((m, ls) => Math.max(m, ls.length), 1);
  const tableHeaderH = maxHeaderLines > 1 ? 28 : 22;
  const rowH = 20;

  // Compute pagination: Page 1 has full letterhead + title + summary strip
  const p1TableTop = PAGE_HEIGHT - 166;
  const pNTableTop = PAGE_HEIGHT - 74;
  const tableBottomLimit = FOOTER_Y + 26;

  const p1RowsCap = Math.max(1, Math.floor((p1TableTop - tableHeaderH - tableBottomLimit) / rowH));
  const pNRowsCap = Math.max(1, Math.floor((pNTableTop - tableHeaderH - tableBottomLimit) / rowH));

  const pagesRows: (string | number)[][][] = [];
  if (rows.length === 0) {
    pagesRows.push([]);
  } else {
    pagesRows.push(rows.slice(0, p1RowsCap));
    let offset = p1RowsCap;
    while (offset < rows.length) {
      pagesRows.push(rows.slice(offset, offset + pNRowsCap));
      offset += pNRowsCap;
    }
  }

  const totalPages = pagesRows.length;
  const generatedLabel = fmtMetaDate(new Date());
  const displayTitle = cleanDisplayTitle(payload.title);
  const subtitleClean = payload.subtitle ? normalizePdfText(payload.subtitle) : 'Institutional Report';

  const objects: string[] = ['', ''];
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  const pageObjNums: number[] = [];

  pagesRows.forEach((pageRows, pageIndex) => {
    const pageObjNum = 5 + pageIndex * 2;
    const contentObjNum = pageObjNum + 1;
    pageObjNums.push(pageObjNum);

    const ops: string[] = [];

    if (pageIndex === 0) {
      // === Full Institutional Letterhead Banner (Page 1) ===
      const bannerH = 56;
      const bannerY = PAGE_HEIGHT - bannerH;
      ops.push(rectFill(0, bannerY, PAGE_WIDTH, bannerH, COLOR.emeraldDark));
      ops.push(rectFill(0, bannerY - 3, PAGE_WIDTH, 3, COLOR.gold));

      // Subtle gold emblem square with "T" monogram
      const badgeX = MARGIN_X;
      const badgeY = bannerY + 12;
      ops.push(rectFill(badgeX, badgeY, 32, 32, COLOR.emeraldMid));
      ops.push(rectStroke(badgeX, badgeY, 32, 32, COLOR.gold, 1.1));
      ops.push(drawText('T', badgeX + 10.8, badgeY + 10, 17, COLOR.gold, true));

      // Brand wordmark
      ops.push(drawText('THARTEEL', badgeX + 42, bannerY + 30, 15, COLOR.white, true));
      ops.push(drawText('QURAN COMPLETION CAMPAIGN', badgeX + 42, bannerY + 16, 7.6, COLOR.goldSoft, false));

      // Right institutional tag
      const rightOrg = 'DARUL HASANATH';
      const rightOrgW = estimateTextWidth(rightOrg, 9.5, true);
      ops.push(drawText(rightOrg, PAGE_WIDTH - MARGIN_X - rightOrgW, bannerY + 31, 9.5, COLOR.white, true));
      const rightTag = 'Official Institutional Report';
      const rightTagW = estimateTextWidth(rightTag, 7.5, false);
      ops.push(drawText(rightTag, PAGE_WIDTH - MARGIN_X - rightTagW, bannerY + 18, 7.5, COLOR.inkLight, false));

      // === Report Title Block ===
      const titleY = bannerY - 26;
      ops.push(drawText(truncateToWidth(displayTitle, CONTENT_WIDTH - 20, 14.5, true), MARGIN_X, titleY, 14.5, COLOR.ink, true));

      // === Metadata Summary Strip ===
      const stripH = 38;
      const stripY = titleY - 12 - stripH;
      ops.push(rectFill(MARGIN_X, stripY, CONTENT_WIDTH, stripH, COLOR.ivory));
      ops.push(rectStroke(MARGIN_X, stripY, CONTENT_WIDTH, stripH, COLOR.border, 0.7));
      // Left gold accent bar inside summary card
      ops.push(rectFill(MARGIN_X, stripY, 3.5, stripH, COLOR.gold));

      const metaCols = [
        { label: 'REPORT SCOPE', value: subtitleClean, width: CONTENT_WIDTH * 0.48 },
        { label: 'GENERATED', value: generatedLabel, width: CONTENT_WIDTH * 0.24 },
        { label: 'TOTAL RECORDS', value: `${rows.length}`, width: CONTENT_WIDTH * 0.14 },
        { label: 'COLUMNS', value: `${colCount}`, width: CONTENT_WIDTH * 0.14 },
      ];
      let mx = MARGIN_X + 12;
      metaCols.forEach((mc, idx) => {
        if (idx > 0) {
          ops.push(lineStroke(mx - 6, stripY + 7, mx - 6, stripY + stripH - 7, COLOR.border, 0.5));
        }
        ops.push(drawText(mc.label, mx, stripY + 24, 6.2, COLOR.inkMuted, true));
        ops.push(
          drawText(
            truncateToWidth(mc.value, mc.width - 14, 8.6, idx >= 2),
            mx,
            stripY + 11,
            8.6,
            COLOR.ink,
            idx >= 2,
          ),
        );
        mx += mc.width;
      });
    } else {
      // === Compact Running Header (Pages 2+) ===
      const runH = 40;
      const runY = PAGE_HEIGHT - runH;
      ops.push(rectFill(0, runY, PAGE_WIDTH, runH, COLOR.emeraldDark));
      ops.push(rectFill(0, runY - 2, PAGE_WIDTH, 2, COLOR.gold));
      ops.push(
        drawText(
          truncateToWidth(`THARTEEL  |  ${displayTitle}`, CONTENT_WIDTH - 120, 9.5, true),
          MARGIN_X,
          runY + 16,
          9.5,
          COLOR.white,
          true,
        ),
      );
      const contLabel = `Darul Hasanath  |  Page ${pageIndex + 1} of ${totalPages}`;
      const contW = estimateTextWidth(contLabel, 7.6, false);
      ops.push(drawText(contLabel, PAGE_WIDTH - MARGIN_X - contW, runY + 16, 7.6, COLOR.goldSoft, false));
    }

    // === Structured Table ===
    const tableTop = pageIndex === 0 ? p1TableTop : pNTableTop;
    const headerY = tableTop - tableHeaderH;

    // Header fill + gold bottom rule
    ops.push(rectFill(MARGIN_X, headerY, CONTENT_WIDTH, tableHeaderH, COLOR.emeraldMid));
    ops.push(rectFill(MARGIN_X, headerY, CONTENT_WIDTH, 1.8, COLOR.gold));

    let cx = MARGIN_X;
    for (let c = 0; c < colCount; c += 1) {
      const cw = colWidths[c];
      const hLines = headerLinesByCol[c];
      const alignRight = colAlignRight[c];

      // Subtle vertical separator between header columns
      if (c > 0) {
        ops.push(lineStroke(cx, headerY + 5, cx, headerY + tableHeaderH - 5, '0.180 0.396 0.329', 0.4));
      }

      if (hLines.length === 1) {
        const txt = hLines[0];
        const tx = alignRight
          ? cx + cw - 5 - estimateTextWidth(txt, headerFontSize, true)
          : cx + 5;
        ops.push(drawText(txt, Math.max(cx + 3, tx), headerY + (tableHeaderH - headerFontSize) / 2 + 1.5, headerFontSize, COLOR.white, true));
      } else {
        const lineGap = headerFontSize + 2.2;
        const firstY = headerY + tableHeaderH / 2 + lineGap / 2 - 1.5;
        hLines.forEach((txt, li) => {
          const tx = alignRight
            ? cx + cw - 5 - estimateTextWidth(txt, headerFontSize, true)
            : cx + 5;
          ops.push(drawText(txt, Math.max(cx + 3, tx), firstY - li * lineGap, headerFontSize, COLOR.white, true));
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
      ops.push(rectStroke(MARGIN_X, emptyY, CONTENT_WIDTH, emptyH, COLOR.border, 0.6));
      const msg = 'No records match the selected filters.';
      const msgW = estimateTextWidth(msg, 9.5, false);
      ops.push(drawText(msg, MARGIN_X + (CONTENT_WIDTH - msgW) / 2, emptyY + 18, 9.5, COLOR.inkMuted, false));
      currentTop = emptyY;
    } else {
      pageRows.forEach((row, rIdx) => {
        const ry = currentTop - rowH;
        const bg = rIdx % 2 === 1 ? COLOR.ivory : COLOR.white;
        ops.push(rectFill(MARGIN_X, ry, CONTENT_WIDTH, rowH, bg));

        let rx = MARGIN_X;
        for (let c = 0; c < colCount; c += 1) {
          const cw = colWidths[c];
          const rawVal = row[c] === null || row[c] === undefined ? '' : String(row[c]);
          const displayVal = rawVal.trim() === '' ? '-' : rawVal;
          const badge = getBadgeStyle(displayVal);
          const alignRight = colAlignRight[c];
          const cellBold = c === 0 && alignRight; // bold Rank column

          if (badge && cw >= 42) {
            const pillText = truncateToWidth(displayVal, cw - 14, bodyFontSize - 0.5, true);
            const pillW = Math.min(cw - 8, estimateTextWidth(pillText, bodyFontSize - 0.5, true) + 10);
            const pillH = 12.5;
            const pillX = alignRight ? rx + cw - 4 - pillW : rx + 4;
            const pillY = ry + (rowH - pillH) / 2;
            ops.push(rectFill(pillX, pillY, pillW, pillH, badge.bg));
            const tx = pillX + (pillW - estimateTextWidth(pillText, bodyFontSize - 0.5, true)) / 2;
            ops.push(drawText(pillText, tx, pillY + 3.8, bodyFontSize - 0.5, badge.fg, true));
          } else {
            const text = truncateToWidth(displayVal, cw - 9, bodyFontSize, cellBold);
            const textW = estimateTextWidth(text, bodyFontSize, cellBold);
            const tx = alignRight ? rx + cw - 5 - textW : rx + 5;
            const color = displayVal === '-' ? COLOR.inkMuted : COLOR.ink;
            ops.push(
              drawText(
                text,
                Math.max(rx + 3, tx),
                ry + (rowH - bodyFontSize) / 2 + 1.5,
                bodyFontSize,
                color,
                cellBold,
              ),
            );
          }

          rx += cw;
        }

        // Hairline row divider
        ops.push(lineStroke(MARGIN_X, ry, MARGIN_X + CONTENT_WIDTH, ry, COLOR.rowRule, 0.45));
        currentTop = ry;
      });
    }

    // Crisp outer table frame
    const totalTableH = tableTop - currentTop;
    ops.push(rectStroke(MARGIN_X, currentTop, CONTENT_WIDTH, totalTableH, COLOR.border, 0.75));

    // === Institutional Footer ===
    ops.push(lineStroke(MARGIN_X, FOOTER_Y + 12, PAGE_WIDTH - MARGIN_X, FOOTER_Y + 12, COLOR.gold, 0.8));
    ops.push(
      drawText(
        'Tharteel - Quran Completion Campaign  |  Darul Hasanath',
        MARGIN_X,
        FOOTER_Y,
        7.3,
        COLOR.inkMuted,
        false,
      ),
    );
    const centerText = 'Confidential - Internal Institutional Use';
    const centerW = estimateTextWidth(centerText, 7.1, false);
    ops.push(drawText(centerText, (PAGE_WIDTH - centerW) / 2, FOOTER_Y, 7.1, COLOR.inkMuted, false));

    const pageLabel = `Page ${pageIndex + 1} of ${totalPages}`;
    const pageW = estimateTextWidth(pageLabel, 7.5, true);
    ops.push(drawText(pageLabel, PAGE_WIDTH - MARGIN_X - pageW, FOOTER_Y, 7.5, COLOR.emeraldDark, true));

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
