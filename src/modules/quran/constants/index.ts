import type { ReaderPreferences, ReadingTheme, ReadingWidth } from '../types';

export const TOTAL_SURAHS = 114;
export const TOTAL_AYAHS = 6236;
export const TOTAL_JUZS = 30;
export const TOTAL_PAGES = 604;
export const TOTAL_HIZBS = 60;
export const TOTAL_HIZB_QUARTERS = 240;

export const MIN_ARABIC_FONT_SIZE = 22;
export const MAX_ARABIC_FONT_SIZE = 46;
export const DEFAULT_ARABIC_FONT_SIZE = 30;

export interface TranslationEditionInfo {
  identifier: string;
  label: string;
  translator: string;
  license: string;
  dataPath: string;
}

/**
 * Verified, public-domain English translations bundled locally.
 * No machine-generated translations are used.
 */
export const TRANSLATION_EDITIONS: TranslationEditionInfo[] = [
  {
    identifier: 'en.pickthall',
    label: 'Pickthall (1930)',
    translator: 'Mohammed Marmaduke William Pickthall',
    license: 'Public Domain',
    dataPath: '/data/quran/en.pickthall.json',
  },
  {
    identifier: 'en.yusufali',
    label: 'Yusuf Ali (1934)',
    translator: 'Abdullah Yusuf Ali',
    license: 'Public Domain',
    dataPath: '/data/quran/en.yusufali.json',
  },
];

export const QURAN_DATA_PATHS = {
  meta: '/data/quran/quran-meta.json',
  uthmani: '/data/quran/quran-uthmani.json',
} as const;

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  arabicFontSize: DEFAULT_ARABIC_FONT_SIZE,
  translationFontSize: 15,
  theme: 'white',
  width: 'comfortable',
  showTranslation: true,
  translationEdition: 'en.pickthall',
  showTransliteration: false,
};

export const READING_THEMES: Record<
  ReadingTheme,
  {
    label: string;
    containerClass: string;
    ayahBgClass: string;
    arabicTextClass: string;
    translationTextClass: string;
    borderClass: string;
    mutedClass: string;
  }
> = {
  white: {
    label: 'Pure White',
    containerClass: 'bg-surface border-border',
    ayahBgClass: 'border-border/70',
    arabicTextClass: 'text-[#16201a]',
    translationTextClass: 'text-ink-secondary',
    borderClass: 'border-border',
    mutedClass: 'text-ink-muted',
  },
  ivory: {
    label: 'Soft Ivory',
    containerClass: 'bg-[#f8f6f0] border-[#e6e1d3]',
    ayahBgClass: 'border-[#e8e2d4]',
    arabicTextClass: 'text-[#232018]',
    translationTextClass: 'text-[#5b5547]',
    borderClass: 'border-[#e6e1d3]',
    mutedClass: 'text-[#847d6c]',
  },
  sepia: {
    label: 'Warm Sepia',
    containerClass: 'bg-[#f2ead9] border-[#dfd3bc]',
    ayahBgClass: 'border-[#dfd3bc]',
    arabicTextClass: 'text-[#2a2216]',
    translationTextClass: 'text-[#5e513e]',
    borderClass: 'border-[#dfd3bc]',
    mutedClass: 'text-[#857761]',
  },
  night: {
    label: 'Calm Night',
    containerClass: 'bg-[#1a221e] border-[#2c3832]',
    ayahBgClass: 'border-[#2b3731]',
    arabicTextClass: 'text-[#edf2ee]',
    translationTextClass: 'text-[#b5c2b9]',
    borderClass: 'border-[#2c3832]',
    mutedClass: 'text-[#819288]',
  },
};

export const READING_WIDTH_CLASSES: Record<ReadingWidth, string> = {
  narrow: 'max-w-[660px]',
  comfortable: 'max-w-[820px]',
  wide: 'max-w-[1040px]',
};
