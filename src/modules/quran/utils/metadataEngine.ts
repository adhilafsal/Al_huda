import {
  TOTAL_AYAHS,
  TOTAL_HIZB_QUARTERS,
  TOTAL_JUZS,
  TOTAL_PAGES,
  TOTAL_SURAHS,
} from '../constants';
import type {
  AyahMeta,
  BoundaryMeta,
  CompactAyahTuple,
  NormalizedQuranPosition,
  QuranMetaDataset,
  ReadingRangeInput,
  ReadingRangeValidation,
  RecitationHandoffPayload,
  SurahMeta,
} from '../types';

function tupleToAyahMeta(tuple: CompactAyahTuple): AyahMeta {
  const [globalNumber, surahNumber, ayahNumber, juz, page, hizbQuarter, manzil, ruku, sajda] =
    tuple;
  const hizb = Math.ceil(hizbQuarter / 4);
  const rubElHizb = ((hizbQuarter - 1) % 4) + 1;
  return {
    globalNumber,
    surahNumber,
    ayahNumber,
    juz,
    page,
    hizb,
    rubElHizb,
    hizbQuarter,
    manzil,
    ruku,
    sajda: sajda === 1,
  };
}

/**
 * Reusable Quran Metadata Engine backed by verified 604-page Madani Mushaf data.
 * Designed for direct reuse by Phase 3 Reader, Phase 4 Recitation Logging, and Phase 5 Supabase sync.
 */
export class QuranMetadataEngine {
  public readonly dataset: QuranMetaDataset;
  private readonly surahMap = new Map<number, SurahMeta>();
  private readonly ayahByGlobal = new Map<number, AyahMeta>();
  private readonly ayahByKey = new Map<string, AyahMeta>();

  constructor(dataset: QuranMetaDataset) {
    this.dataset = dataset;

    for (const surah of dataset.surahs) {
      this.surahMap.set(surah.number, surah);
    }

    for (const tuple of dataset.ayahs) {
      const meta = tupleToAyahMeta(tuple);
      this.ayahByGlobal.set(meta.globalNumber, meta);
      this.ayahByKey.set(`${meta.surahNumber}:${meta.ayahNumber}`, meta);
    }
  }

  getSurahByNumber(surahNumber: number): SurahMeta | undefined {
    return this.surahMap.get(surahNumber);
  }

  getAllSurahs(): SurahMeta[] {
    return this.dataset.surahs;
  }

  getAyahMeta(surahNumber: number, ayahNumber: number): AyahMeta | undefined {
    return this.ayahByKey.get(`${surahNumber}:${ayahNumber}`);
  }

  getAyahByGlobal(globalAyah: number): AyahMeta | undefined {
    return this.ayahByGlobal.get(globalAyah);
  }

  getJuzBoundaries(juzNumber: number): BoundaryMeta | undefined {
    if (juzNumber < 1 || juzNumber > TOTAL_JUZS) return undefined;
    return this.dataset.juzs[juzNumber - 1];
  }

  getAllJuzs(): BoundaryMeta[] {
    return this.dataset.juzs;
  }

  getPageBoundaries(pageNumber: number): BoundaryMeta | undefined {
    if (pageNumber < 1 || pageNumber > TOTAL_PAGES) return undefined;
    return this.dataset.pages[pageNumber - 1];
  }

  getHizbQuarterBoundaries(quarterNumber: number): BoundaryMeta | undefined {
    if (quarterNumber < 1 || quarterNumber > TOTAL_HIZB_QUARTERS) return undefined;
    return this.dataset.hizbQuarters[quarterNumber - 1];
  }

  getHizbBoundaries(hizbNumber: number): BoundaryMeta | undefined {
    if (hizbNumber < 1 || hizbNumber > 60) return undefined;
    const startQ = this.getHizbQuarterBoundaries((hizbNumber - 1) * 4 + 1);
    const endQ = this.getHizbQuarterBoundaries(hizbNumber * 4);
    if (!startQ || !endQ) return undefined;
    return {
      number: hizbNumber,
      startGlobalAyah: startQ.startGlobalAyah,
      startSurah: startQ.startSurah,
      startAyah: startQ.startAyah,
      endGlobalAyah: endQ.endGlobalAyah,
      endSurah: endQ.endSurah,
      endAyah: endQ.endAyah,
      ayahCount: endQ.endGlobalAyah - startQ.startGlobalAyah + 1,
    };
  }

  /** Converts a Surah/Ayah position into a normalized reading position. */
  toNormalizedPosition(surahNumber: number, ayahNumber: number): NormalizedQuranPosition | null {
    const meta = this.getAyahMeta(surahNumber, ayahNumber);
    if (!meta) return null;
    return {
      globalAyah: meta.globalNumber,
      surahNumber: meta.surahNumber,
      ayahNumber: meta.ayahNumber,
      juz: meta.juz,
      page: meta.page,
      hizb: meta.hizb,
      rubElHizb: meta.rubElHizb,
      hizbQuarter: meta.hizbQuarter,
      progressRatio: Number((meta.globalNumber / TOTAL_AYAHS).toFixed(6)),
    };
  }

  /** Converts a 604-page Madani Mushaf page number into its starting normalized position. */
  pageToNormalizedPosition(pageNumber: number): NormalizedQuranPosition | null {
    const bounds = this.getPageBoundaries(pageNumber);
    if (!bounds) return null;
    return this.toNormalizedPosition(bounds.startSurah, bounds.startAyah);
  }

  /** Converts a Juz number (1-30) into its starting normalized position. */
  juzToNormalizedPosition(juzNumber: number): NormalizedQuranPosition | null {
    const bounds = this.getJuzBoundaries(juzNumber);
    if (!bounds) return null;
    return this.toNormalizedPosition(bounds.startSurah, bounds.startAyah);
  }

  /** Returns all ayahs belonging to a specific Juz (exact boundaries, supports cross-Surah). */
  getAyahsInJuz(juzNumber: number): AyahMeta[] {
    const bounds = this.getJuzBoundaries(juzNumber);
    if (!bounds) return [];
    const result: AyahMeta[] = [];
    for (let g = bounds.startGlobalAyah; g <= bounds.endGlobalAyah; g += 1) {
      const meta = this.ayahByGlobal.get(g);
      if (meta) result.push(meta);
    }
    return result;
  }

  /** Returns all ayahs belonging to a specific Madani Mushaf page (1..604). */
  getAyahsOnPage(pageNumber: number): AyahMeta[] {
    const bounds = this.getPageBoundaries(pageNumber);
    if (!bounds) return [];
    const result: AyahMeta[] = [];
    for (let g = bounds.startGlobalAyah; g <= bounds.endGlobalAyah; g += 1) {
      const meta = this.ayahByGlobal.get(g);
      if (meta) result.push(meta);
    }
    return result;
  }

  /**
   * Validates any Surah/Ayah range (including cross-Surah and partial Juz ranges)
   * and calculates exact reading volume metrics.
   */
  validateReadingRange(input: ReadingRangeInput): ReadingRangeValidation {
    const empty: ReadingRangeValidation = {
      valid: false,
      ayahCount: 0,
      pageStart: 0,
      pageEnd: 0,
      pageCount: 0,
      juzStart: 0,
      juzEnd: 0,
      isCrossSurah: false,
      isPartialJuz: false,
      estimatedPercentOfQuran: 0,
    };

    if (
      input.startSurah < 1 ||
      input.startSurah > TOTAL_SURAHS ||
      input.endSurah < 1 ||
      input.endSurah > TOTAL_SURAHS
    ) {
      return { ...empty, error: 'Surah numbers must be between 1 and 114.' };
    }

    const startPos = this.toNormalizedPosition(input.startSurah, input.startAyah);
    if (!startPos) {
      const s = this.getSurahByNumber(input.startSurah);
      return {
        ...empty,
        error: `Invalid starting ayah. Surah ${input.startSurah} has ${s?.ayahCount ?? 0} ayahs.`,
      };
    }

    const endPos = this.toNormalizedPosition(input.endSurah, input.endAyah);
    if (!endPos) {
      const s = this.getSurahByNumber(input.endSurah);
      return {
        ...empty,
        error: `Invalid ending ayah. Surah ${input.endSurah} has ${s?.ayahCount ?? 0} ayahs.`,
      };
    }

    if (endPos.globalAyah < startPos.globalAyah) {
      return {
        ...empty,
        error: 'Ending position must be at or after the starting position.',
      };
    }

    const ayahCount = endPos.globalAyah - startPos.globalAyah + 1;
    const pageCount = endPos.page - startPos.page + 1;
    const juzBounds = this.getJuzBoundaries(startPos.juz);
    const isPartialJuz =
      startPos.juz === endPos.juz &&
      Boolean(
        juzBounds &&
          (startPos.globalAyah !== juzBounds.startGlobalAyah ||
            endPos.globalAyah !== juzBounds.endGlobalAyah),
      );

    return {
      valid: true,
      start: startPos,
      end: endPos,
      ayahCount,
      pageStart: startPos.page,
      pageEnd: endPos.page,
      pageCount,
      juzStart: startPos.juz,
      juzEnd: endPos.juz,
      isCrossSurah: startPos.surahNumber !== endPos.surahNumber,
      isPartialJuz,
      estimatedPercentOfQuran: Number(((ayahCount / TOTAL_AYAHS) * 100).toFixed(2)),
    };
  }

  /**
   * Builds a clean Phase 4 recitation handoff payload.
   * Requires student review and submission; never auto-approved.
   */
  createRecitationHandoff(input: ReadingRangeInput): RecitationHandoffPayload | null {
    const validated = this.validateReadingRange(input);
    if (!validated.valid || !validated.start || !validated.end) return null;

    return {
      startSurah: validated.start.surahNumber,
      startAyah: validated.start.ayahNumber,
      endSurah: validated.end.surahNumber,
      endAyah: validated.end.ayahNumber,
      startPage: validated.pageStart,
      endPage: validated.pageEnd,
      startJuz: validated.juzStart,
      endJuz: validated.juzEnd,
      ayahCount: validated.ayahCount,
      pageCount: validated.pageCount,
      isCrossSurah: validated.isCrossSurah,
      source: 'quran_reader',
      preparedAt: new Date().toISOString(),
    };
  }

  /** Parses ayah reference strings like "2:255", "18:1", "36" */
  parseReferenceQuery(raw: string): { surahNumber: number; ayahNumber: number } | null {
    const trimmed = raw.trim();
    const refMatch = trimmed.match(/^(\d{1,3})\s*[:.]\s*(\d{1,3})$/);
    if (refMatch) {
      const s = Number(refMatch[1]);
      const a = Number(refMatch[2]);
      if (this.getAyahMeta(s, a)) {
        return { surahNumber: s, ayahNumber: a };
      }
      return null;
    }

    const numMatch = trimmed.match(/^(\d{1,3})$/);
    if (numMatch) {
      const s = Number(numMatch[1]);
      if (s >= 1 && s <= TOTAL_SURAHS) {
        return { surahNumber: s, ayahNumber: 1 };
      }
    }

    return null;
  }

  /** Searches surahs by English name, translation, Arabic name, or number. */
  searchSurahs(query: string): SurahMeta[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.dataset.surahs;
    return this.dataset.surahs.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.englishTranslation.toLowerCase().includes(q) ||
        s.arabicName.includes(query.trim()) ||
        String(s.number) === q ||
        String(s.number).startsWith(q),
    );
  }
}
