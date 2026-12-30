export type PosterTemplateId =
  | 'crimson_wave'
  | 'emerald_gold'
  | 'warm_ivory'
  | 'midnight_gold'
  | 'royal_sapphire';

export type PosterFormatId = 'square' | 'story';

export type PosterLayoutMode = 'winner' | 'top3';

export type CustomTemplateFit = 'cover' | 'contain';

export type CustomTemplateTextTone = 'theme' | 'light' | 'dark';

export interface PosterTemplateMeta {
  id: PosterTemplateId;
  name: string;
  previewBg: string;
  previewAccent: string;
  previewText: string;
}

export const POSTER_TEMPLATES: PosterTemplateMeta[] = [
  {
    id: 'crimson_wave',
    name: 'Crimson Wave',
    previewBg: '#b71f4f',
    previewAccent: '#e2c16a',
    previewText: '#ffffff',
  },
  {
    id: 'emerald_gold',
    name: 'Emerald & Gold',
    previewBg: '#0e3b2e',
    previewAccent: '#c59a3f',
    previewText: '#f8f5ef',
  },
  {
    id: 'warm_ivory',
    name: 'Warm Ivory',
    previewBg: '#f7f5ef',
    previewAccent: '#0e4a38',
    previewText: '#16221c',
  },
  {
    id: 'midnight_gold',
    name: 'Midnight Gold',
    previewBg: '#0b1914',
    previewAccent: '#d9b057',
    previewText: '#f5efe2',
  },
  {
    id: 'royal_sapphire',
    name: 'Royal Sapphire',
    previewBg: '#16324f',
    previewAccent: '#c8a152',
    previewText: '#f5f2eb',
  },
];

export interface PosterEntry {
  rank: number;
  studentId: string;
  studentName: string;
  className: string;
  juzRead: number;
  fullJuzCompleted: number;
  ayahsRecited: number;
  streakDays: number;
  achievementPercent: number;
  avatarInitials: string;
}

export interface PosterConfig {
  template: PosterTemplateId;
  format: PosterFormatId;
  layoutMode: PosterLayoutMode;
  date: string;
  scopeLabel: string; // e.g. 'All Classes (1–10)' or 'Class 5'
  campaignName: string;
  badgeText: string;
  headline: string;
  footerText: string;
  duaNote: string;
  showClass: boolean;
  showAyahs: boolean;
  showStreak: boolean;
  showDate: boolean;
  showLogo: boolean;
  showTemplateFrame?: boolean;
  customTemplateFit?: CustomTemplateFit;
  customTemplateOverlayOpacity?: number; // 0..0.85
  customTemplateTextTone?: CustomTemplateTextTone;
  entries: PosterEntry[];
}
