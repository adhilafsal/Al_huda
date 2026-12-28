export type RevelationType = 'Meccan' | 'Medinan';

export interface Surah {
  number: number;
  name: string;
  arabicName: string;
  englishTranslation: string;
  ayahCount: number;
  juzStart: number;
  revelationType: RevelationType;
}

export interface SurahProgress {
  surahNumber: number;
  ayahsRead: number;
  totalAyahs: number;
  percentComplete: number;
  status: 'not_started' | 'in_progress' | 'completed';
  lastReadAt?: string;
}

export interface ReadingPosition {
  surahNumber: number;
  ayahNumber: number;
  updatedAt: string;
}

export interface RecitationLog {
  id: string;
  studentId: string;
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
  ayahsRead: number;
  ramadanDay?: number;
  note?: string;
  createdAt: string;
}

export interface Bookmark {
  id: string;
  studentId: string;
  surahNumber: number;
  ayahNumber: number;
  label: string;
  note?: string;
  createdAt: string;
}

export interface CreateRecitationLogInput {
  surahNumber: number;
  fromAyah: number;
  toAyah: number;
  ramadanDay?: number;
  note?: string;
}

export interface CreateBookmarkInput {
  surahNumber: number;
  ayahNumber: number;
  label: string;
  note?: string;
}
