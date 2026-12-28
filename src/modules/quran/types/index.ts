export type NavigationMode = 'surah' | 'juz' | 'page';
export type ReadingTheme = 'ivory' | 'white' | 'sepia' | 'night';
export type ReadingWidth = 'narrow' | 'comfortable' | 'wide';

export interface SurahMeta {
  number: number;
  name: string;
  arabicName: string;
  englishTranslation: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahCount: number;
  startGlobalAyah: number;
  endGlobalAyah: number;
  juzStart: number;
  pageStart: number;
  pageEnd: number;
}

export interface BoundaryMeta {
  number: number;
  startGlobalAyah: number;
  startSurah: number;
  startAyah: number;
  endGlobalAyah: number;
  endSurah: number;
  endAyah: number;
  ayahCount: number;
}

/**
 * Compact verified per-ayah tuple from public/data/quran/quran-meta.json:
 * [globalNumber, surah, ayah, juz, page, hizbQuarter, manzil, ruku, sajda]
 */
export type CompactAyahTuple = [number, number, number, number, number, number, number, number, number];

export interface AyahMeta {
  globalNumber: number;
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  page: number;
  hizb: number;
  rubElHizb: number; // 1..4 inside the Hizb
  hizbQuarter: number; // 1..240 across the Quran
  manzil: number;
  ruku: number;
  sajda: boolean;
}

export interface QuranMetaDataset {
  source: string;
  mushafReference: string;
  license: string;
  verifiedAt: string;
  totals: {
    surahs: number;
    ayahs: number;
    juzs: number;
    pages: number;
    hizbs: number;
    hizbQuarters: number;
  };
  surahs: SurahMeta[];
  juzs: BoundaryMeta[];
  pages: BoundaryMeta[];
  hizbQuarters: BoundaryMeta[];
  ayahs: CompactAyahTuple[];
}

export interface QuranEditionAyah {
  n: number; // global ayah number (1..6236)
  i: number; // ayah number in surah
  t: string; // exact verbatim text
  j: number; // juz
  p: number; // page (604-page Madani Mushaf)
  h: number; // hizbQuarter (1..240)
}

export interface QuranEditionDataset {
  identifier: string;
  name: string;
  englishName: string;
  language: string;
  attribution: string;
  surahs: Array<{
    number: number;
    ayahs: QuranEditionAyah[];
  }>;
}

/**
 * Normalized reading position used across Phase 3 Reader, Phase 4 Recitation
 * Recording, and Phase 5 Supabase synchronization.
 */
export interface NormalizedQuranPosition {
  globalAyah: number; // 1..6236
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  page: number; // 1..604 (Madani Mushaf)
  hizb: number; // 1..60
  rubElHizb: number; // 1..4
  hizbQuarter: number; // 1..240
  progressRatio: number; // 0..1 exact position across 6,236 ayahs
}

export interface ReadingRangeInput {
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
}

export interface ReadingRangeValidation {
  valid: boolean;
  error?: string;
  start?: NormalizedQuranPosition;
  end?: NormalizedQuranPosition;
  ayahCount: number;
  pageStart: number;
  pageEnd: number;
  pageCount: number;
  juzStart: number;
  juzEnd: number;
  isCrossSurah: boolean;
  isPartialJuz: boolean;
  estimatedPercentOfQuran: number;
}

/**
 * Shared contract handed from Quran Reader -> Phase 4 Recitation Logging.
 * Opening/scrolling never creates or approves a record automatically.
 */
export interface RecitationHandoffPayload {
  startSurah: number;
  startAyah: number;
  endSurah: number;
  endAyah: number;
  startPage: number;
  endPage: number;
  startJuz: number;
  endJuz: number;
  ayahCount: number;
  pageCount: number;
  isCrossSurah: boolean;
  source: 'quran_reader';
  preparedAt: string;
}

export interface ReaderPreferences {
  arabicFontSize: number; // px (22..46)
  translationFontSize: number; // px (13..20)
  theme: ReadingTheme;
  width: ReadingWidth;
  showTranslation: boolean;
  translationEdition: string;
  showTransliteration: boolean;
}

export interface LastOpenedPosition {
  mode: NavigationMode;
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  page: number;
  updatedAt: string;
}
