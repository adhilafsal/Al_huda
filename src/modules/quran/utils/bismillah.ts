/**
 * Safe visual splitter for Tanzil Uthmani Bismillah text.
 *
 * Verified facts from public/data/quran/quran-uthmani.json:
 * - Surah 1 (Al-Fatihah), Ayah 1 IS Bismillah (never duplicated as a header).
 * - Surah 9 (At-Tawbah) has NO Bismillah.
 * - Surahs 2-8 and 10-114 embed Bismillah as the first 4 space-separated words
 *   of Ayah 1 (note: Surahs 95 & 97 use `بِّسْمِ` with shadda in Tanzil encoding).
 *
 * The underlying dataset is NEVER mutated; this only separates the header line for display.
 */
const EXACT_BISMILLAH_VARIANTS = [
  'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
  'بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
] as const;

export function stripLeadingBom(text: string): string {
  return text.startsWith('\uFEFF') ? text.slice(1) : text;
}

export function shouldShowSurahBismillahHeader(surahNumber: number): boolean {
  return surahNumber !== 1 && surahNumber !== 9;
}

export function splitAyahBismillah(
  surahNumber: number,
  ayahNumber: number,
  rawText: string,
): { bismillah: string | null; text: string } {
  const cleaned = stripLeadingBom(rawText);

  if (ayahNumber !== 1 || !shouldShowSurahBismillahHeader(surahNumber)) {
    return { bismillah: null, text: cleaned };
  }

  for (const prefix of EXACT_BISMILLAH_VARIANTS) {
    if (cleaned.startsWith(`${prefix} `)) {
      return {
        bismillah: prefix,
        text: cleaned.slice(prefix.length + 1),
      };
    }
  }

  return { bismillah: null, text: cleaned };
}

export const DISPLAY_BISMILLAH = EXACT_BISMILLAH_VARIANTS[0];
