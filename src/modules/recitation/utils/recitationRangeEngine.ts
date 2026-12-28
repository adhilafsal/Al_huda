import { TOTAL_AYAHS, TOTAL_JUZS, TOTAL_PAGES, TOTAL_SURAHS } from '../../quran/constants';
import type { QuranMetadataEngine } from '../../quran/utils';
import type {
  JuzPositionOption,
  OfficialCoverageStats,
  OverlapAnalysis,
  RecitationRangeInput,
  RecitationRecord,
  ResolvedRecitationRange,
} from '../types';

function invalidRange(error: string, fieldErrors: string[] = []): ResolvedRecitationRange {
  return {
    valid: false,
    error,
    fieldErrors,
    startPosition: 0,
    endPosition: 0,
    startSurah: 0,
    startAyah: 0,
    endSurah: 0,
    endAyah: 0,
    startPage: 0,
    endPage: 0,
    startJuz: 0,
    endJuz: 0,
    totalAyahs: 0,
    pageCount: 0,
    isCrossSurah: false,
    isCrossJuz: false,
    isSingleAyah: false,
    derivedFields: [],
  };
}

function resolveJuzEdgeGlobalAyah(
  engine: QuranMetadataEngine,
  juzNumber: number,
  edge: 'start' | 'end',
  position: JuzPositionOption = 'full',
  ayahOffset?: number,
): { globalAyah: number | null; error?: string } {
  if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > TOTAL_JUZS) {
    return { globalAyah: null, error: `Juz number must be between 1 and ${TOTAL_JUZS}.` };
  }

  const bounds = engine.getJuzBoundaries(juzNumber);
  if (!bounds) {
    return { globalAyah: null, error: `Unable to find boundaries for Juz ${juzNumber}.` };
  }

  if (position === 'custom_ayah') {
    if (
      ayahOffset === undefined ||
      !Number.isInteger(ayahOffset) ||
      ayahOffset < 1 ||
      ayahOffset > bounds.ayahCount
    ) {
      return {
        globalAyah: null,
        error: `Ayah position in Juz ${juzNumber} must be between 1 and ${bounds.ayahCount}.`,
      };
    }
    return { globalAyah: bounds.startGlobalAyah + ayahOffset - 1 };
  }

  if (position === 'full') {
    return { globalAyah: edge === 'start' ? bounds.startGlobalAyah : bounds.endGlobalAyah };
  }

  const quarterIndexMap: Record<
    Exclude<JuzPositionOption, 'full' | 'custom_ayah'>,
    [number, number]
  > = {
    quarter_1: [0, 1],
    quarter_2: [2, 3],
    quarter_3: [4, 5],
    quarter_4: [6, 7],
  };
  const [startOffsetQ, endOffsetQ] = quarterIndexMap[position];
  const baseQuarter = (juzNumber - 1) * 8 + 1;
  const startQuarter = engine.getHizbQuarterBoundaries(baseQuarter + startOffsetQ);
  const endQuarter = engine.getHizbQuarterBoundaries(baseQuarter + endOffsetQ);
  if (!startQuarter || !endQuarter) {
    return { globalAyah: edge === 'start' ? bounds.startGlobalAyah : bounds.endGlobalAyah };
  }

  return { globalAyah: edge === 'start' ? startQuarter.startGlobalAyah : endQuarter.endGlobalAyah };
}

/**
 * Resolves Page, Surah/Ayah, Juz, or Combined inputs to a single canonical
 * inclusive Quran range using the verified 604-page Madani Mushaf engine.
 */
export function resolveRecitationRange(
  engine: QuranMetadataEngine,
  input: RecitationRangeInput,
): ResolvedRecitationRange {
  const fieldErrors: string[] = [];
  const derivedFields: string[] = [];

  const hasStartPage = input.startPage !== undefined && Number.isFinite(input.startPage);
  const hasEndPage = input.endPage !== undefined && Number.isFinite(input.endPage);
  const hasPage = hasStartPage || hasEndPage;

  const hasStartSurahAyah =
    input.startSurah !== undefined &&
    input.startAyah !== undefined &&
    Number.isFinite(input.startSurah) &&
    Number.isFinite(input.startAyah);
  const hasEndSurahAyah =
    input.endSurah !== undefined &&
    input.endAyah !== undefined &&
    Number.isFinite(input.endSurah) &&
    Number.isFinite(input.endAyah);
  const hasSurahAyah = hasStartSurahAyah || hasEndSurahAyah;

  const hasStartJuz = input.startJuz !== undefined && Number.isFinite(input.startJuz);
  const hasEndJuz = input.endJuz !== undefined && Number.isFinite(input.endJuz);
  const hasJuz = hasStartJuz || hasEndJuz;

  if (!hasPage && !hasSurahAyah && !hasJuz) {
    return invalidRange('Please provide at least one reference range (Page, Surah/Ayah, or Juz).');
  }

  let startGlobal: number | null = null;
  let endGlobal: number | null = null;

  if (hasPage) {
    if (!hasStartPage || !hasEndPage) {
      return invalidRange('Both starting and ending page numbers are required for page references.', [
        'page',
      ]);
    }
    const sp = input.startPage!;
    const ep = input.endPage!;
    if (!Number.isInteger(sp) || sp < 1 || sp > TOTAL_PAGES) {
      return invalidRange(`Starting page must be between 1 and ${TOTAL_PAGES}.`, ['startPage']);
    }
    if (!Number.isInteger(ep) || ep < 1 || ep > TOTAL_PAGES) {
      return invalidRange(`Ending page must be between 1 and ${TOTAL_PAGES}.`, ['endPage']);
    }
    if (sp > ep) {
      return invalidRange('Starting page cannot exceed ending page.', ['startPage', 'endPage']);
    }
  }

  if (hasSurahAyah) {
    if (!hasStartSurahAyah || !hasEndSurahAyah) {
      return invalidRange(
        'Starting and ending Surah and Ayah are both required for Surah/Ayah references.',
        ['surah_ayah'],
      );
    }
    const ss = input.startSurah!;
    const sa = input.startAyah!;
    const es = input.endSurah!;
    const ea = input.endAyah!;

    if (!Number.isInteger(ss) || ss < 1 || ss > TOTAL_SURAHS) {
      return invalidRange(`Starting Surah must be between 1 and ${TOTAL_SURAHS}.`, ['startSurah']);
    }
    if (!Number.isInteger(es) || es < 1 || es > TOTAL_SURAHS) {
      return invalidRange(`Ending Surah must be between 1 and ${TOTAL_SURAHS}.`, ['endSurah']);
    }

    const startMeta = engine.getAyahMeta(ss, sa);
    if (!startMeta) {
      const s = engine.getSurahByNumber(ss);
      return invalidRange(
        `Invalid starting Ayah: ${s?.name ?? `Surah ${ss}`} has ${s?.ayahCount ?? 0} ayahs.`,
        ['startAyah'],
      );
    }
    const endMeta = engine.getAyahMeta(es, ea);
    if (!endMeta) {
      const s = engine.getSurahByNumber(es);
      return invalidRange(
        `Invalid ending Ayah: ${s?.name ?? `Surah ${es}`} has ${s?.ayahCount ?? 0} ayahs.`,
        ['endAyah'],
      );
    }
    if (endMeta.globalNumber < startMeta.globalNumber) {
      return invalidRange('Ending Surah/Ayah must be at or after the starting Surah/Ayah.', [
        'startSurah',
        'endSurah',
      ]);
    }
    startGlobal = startMeta.globalNumber;
    endGlobal = endMeta.globalNumber;
  }

  if (hasJuz) {
    if (!hasStartJuz || !hasEndJuz) {
      return invalidRange('Both starting and ending Juz numbers are required for Juz references.', [
        'juz',
      ]);
    }
    const sj = input.startJuz!;
    const ej = input.endJuz!;
    if (!Number.isInteger(sj) || sj < 1 || sj > TOTAL_JUZS) {
      return invalidRange(`Starting Juz must be between 1 and ${TOTAL_JUZS}.`, ['startJuz']);
    }
    if (!Number.isInteger(ej) || ej < 1 || ej > TOTAL_JUZS) {
      return invalidRange(`Ending Juz must be between 1 and ${TOTAL_JUZS}.`, ['endJuz']);
    }
    if (sj > ej) {
      return invalidRange('Starting Juz cannot exceed ending Juz.', ['startJuz', 'endJuz']);
    }
  }

  if (startGlobal !== null && endGlobal !== null) {
    const startMeta = engine.getAyahByGlobal(startGlobal)!;
    const endMeta = engine.getAyahByGlobal(endGlobal)!;

    if (hasPage) {
      if (startMeta.page !== input.startPage) {
        fieldErrors.push(
          `Starting Page ${input.startPage} does not match ${engine.getSurahByNumber(startMeta.surahNumber)?.name} ${startMeta.surahNumber}:${startMeta.ayahNumber} (which is on Page ${startMeta.page}).`,
        );
      }
      if (endMeta.page !== input.endPage) {
        fieldErrors.push(
          `Ending Page ${input.endPage} does not match ${engine.getSurahByNumber(endMeta.surahNumber)?.name} ${endMeta.surahNumber}:${endMeta.ayahNumber} (which is on Page ${endMeta.page}).`,
        );
      }
    } else {
      derivedFields.push('page');
    }

    if (hasJuz) {
      if (startMeta.juz !== input.startJuz) {
        fieldErrors.push(
          `Starting Juz ${input.startJuz} does not match ${engine.getSurahByNumber(startMeta.surahNumber)?.name} ${startMeta.surahNumber}:${startMeta.ayahNumber} (which is in Juz ${startMeta.juz}).`,
        );
      }
      if (endMeta.juz !== input.endJuz) {
        fieldErrors.push(
          `Ending Juz ${input.endJuz} does not match ${engine.getSurahByNumber(endMeta.surahNumber)?.name} ${endMeta.surahNumber}:${endMeta.ayahNumber} (which is in Juz ${endMeta.juz}).`,
        );
      }
    } else {
      derivedFields.push('juz');
    }

    if (fieldErrors.length > 0) {
      return invalidRange(fieldErrors.join(' '), fieldErrors);
    }
  } else if (hasPage) {
    const startBounds = engine.getPageBoundaries(input.startPage!)!;
    const endBounds = engine.getPageBoundaries(input.endPage!)!;
    startGlobal = startBounds.startGlobalAyah;
    endGlobal = endBounds.endGlobalAyah;
    derivedFields.push('surah_ayah');

    if (hasJuz) {
      const startPageAyahs = engine.getAyahsOnPage(input.startPage!);
      const endPageAyahs = engine.getAyahsOnPage(input.endPage!);
      if (!startPageAyahs.some((a) => a.juz === input.startJuz)) {
        fieldErrors.push(
          `Starting Juz ${input.startJuz} is inconsistent with Page ${input.startPage} (Page ${input.startPage} is in Juz ${startPageAyahs[0]?.juz}).`,
        );
      }
      if (!endPageAyahs.some((a) => a.juz === input.endJuz)) {
        fieldErrors.push(
          `Ending Juz ${input.endJuz} is inconsistent with Page ${input.endPage} (Page ${input.endPage} is in Juz ${endPageAyahs[endPageAyahs.length - 1]?.juz}).`,
        );
      }
      if (fieldErrors.length > 0) {
        return invalidRange(fieldErrors.join(' '), fieldErrors);
      }
    } else {
      derivedFields.push('juz');
    }
  } else if (hasJuz) {
    const startRes = resolveJuzEdgeGlobalAyah(
      engine,
      input.startJuz!,
      'start',
      input.startJuzPosition ?? 'full',
      input.startJuzAyahOffset,
    );
    if (!startRes.globalAyah) {
      return invalidRange(startRes.error ?? 'Invalid starting Juz position.', ['startJuz']);
    }

    const endRes = resolveJuzEdgeGlobalAyah(
      engine,
      input.endJuz!,
      'end',
      input.endJuzPosition ?? 'full',
      input.endJuzAyahOffset,
    );
    if (!endRes.globalAyah) {
      return invalidRange(endRes.error ?? 'Invalid ending Juz position.', ['endJuz']);
    }

    if (endRes.globalAyah < startRes.globalAyah) {
      return invalidRange('Ending Juz position must be at or after the starting Juz position.', [
        'startJuz',
        'endJuz',
      ]);
    }

    startGlobal = startRes.globalAyah;
    endGlobal = endRes.globalAyah;
    derivedFields.push('surah_ayah', 'page');
  }

  if (startGlobal === null || endGlobal === null) {
    return invalidRange('Could not resolve a valid Quran range.');
  }

  const startMeta = engine.getAyahByGlobal(startGlobal)!;
  const endMeta = engine.getAyahByGlobal(endGlobal)!;

  return {
    valid: true,
    startPosition: startMeta.globalNumber,
    endPosition: endMeta.globalNumber,
    startSurah: startMeta.surahNumber,
    startAyah: startMeta.ayahNumber,
    endSurah: endMeta.surahNumber,
    endAyah: endMeta.ayahNumber,
    startPage: startMeta.page,
    endPage: endMeta.page,
    startJuz: startMeta.juz,
    endJuz: endMeta.juz,
    totalAyahs: endMeta.globalNumber - startMeta.globalNumber + 1,
    pageCount: endMeta.page - startMeta.page + 1,
    isCrossSurah: startMeta.surahNumber !== endMeta.surahNumber,
    isCrossJuz: startMeta.juz !== endMeta.juz,
    isSingleAyah: startMeta.globalNumber === endMeta.globalNumber,
    derivedFields,
  };
}

/**
 * Detects overlaps and exact duplicates against non-excluded records.
 * Repeated recitation is legitimate and NOT blocked — we distinguish
 * repeated ayahs from new unique Quran coverage.
 */
export function analyzeRangeOverlap(
  startPosition: number,
  endPosition: number,
  existingRecords: RecitationRecord[],
  excludeRecordId?: string,
): OverlapAnalysis {
  const totalInRange = Math.max(0, endPosition - startPosition + 1);
  const coveredAyahs = new Set<number>();
  const overlappingRecordIds: string[] = [];
  let isExactDuplicate = false;

  for (const record of existingRecords) {
    if (record.id === excludeRecordId) continue;
    if (record.flag === 'excluded') continue;

    const overlapStart = Math.max(startPosition, record.startPosition);
    const overlapEnd = Math.min(endPosition, record.endPosition);

    if (overlapStart <= overlapEnd) {
      overlappingRecordIds.push(record.id);
      if (record.startPosition === startPosition && record.endPosition === endPosition) {
        isExactDuplicate = true;
      }
      for (let g = overlapStart; g <= overlapEnd; g += 1) {
        coveredAyahs.add(g);
      }
    }
  }

  return {
    hasOverlap: overlappingRecordIds.length > 0,
    isExactDuplicate,
    overlappingRecordIds,
    overlappingAyahs: coveredAyahs.size,
    newUniqueAyahs: Math.max(0, totalInRange - coveredAyahs.size),
  };
}

/**
 * Computes official Quran completion coverage automatically from recorded sessions.
 * Rules:
 * - Both `normal` and `flagged` records count immediately.
 * - Only `excluded` records are removed from official calculations.
 * - Repeated ayahs across sessions are deduplicated in unique coverage.
 */
export function computeOfficialCoverage(
  records: RecitationRecord[],
  todayIso = new Date().toISOString().slice(0, 10),
): OfficialCoverageStats {
  const uniqueAyahs = new Set<number>();
  let countedSessions = 0;
  let excludedSessions = 0;
  let flaggedSessions = 0;
  let totalRecordedAyahs = 0;
  let todaySessions = 0;
  let todayAyahs = 0;

  for (const record of records) {
    if (record.flag === 'excluded') {
      excludedSessions += 1;
      continue;
    }

    countedSessions += 1;
    if (record.flag === 'flagged') {
      flaggedSessions += 1;
    }

    totalRecordedAyahs += record.totalAyahs;
    if (record.date === todayIso) {
      todaySessions += 1;
      todayAyahs += record.totalAyahs;
    }

    for (let g = record.startPosition; g <= record.endPosition; g += 1) {
      uniqueAyahs.add(g);
    }
  }

  const uniqueCount = uniqueAyahs.size;
  return {
    totalSessions: records.length,
    countedSessions,
    excludedSessions,
    flaggedSessions,
    totalRecordedAyahs,
    uniqueAyahsCovered: uniqueCount,
    repeatedAyahs: Math.max(0, totalRecordedAyahs - uniqueCount),
    completionPercent: Number(((uniqueCount / TOTAL_AYAHS) * 100).toFixed(1)),
    todaySessions,
    todayAyahs,
  };
}
