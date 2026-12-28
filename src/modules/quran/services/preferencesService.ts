import { readStorage, writeStorage } from '../../../services/storage';
import {
  DEFAULT_READER_PREFERENCES,
  MAX_ARABIC_FONT_SIZE,
  MIN_ARABIC_FONT_SIZE,
} from '../constants';
import type { LastOpenedPosition, ReaderPreferences } from '../types';

function prefsKey(userId: string): string {
  return `quran_prefs_${userId}`;
}

function lastPosKey(userId: string): string {
  return `quran_last_opened_${userId}`;
}

export const readerPreferencesService = {
  getPreferences(userId = 'anonymous'): ReaderPreferences {
    const saved = readStorage<Partial<ReaderPreferences>>(prefsKey(userId), {});
    return {
      ...DEFAULT_READER_PREFERENCES,
      ...saved,
      arabicFontSize: Math.max(
        MIN_ARABIC_FONT_SIZE,
        Math.min(
          MAX_ARABIC_FONT_SIZE,
          saved.arabicFontSize ?? DEFAULT_READER_PREFERENCES.arabicFontSize,
        ),
      ),
    };
  },

  savePreferences(userId: string, prefs: ReaderPreferences): void {
    writeStorage(prefsKey(userId), prefs);
  },

  /**
   * Tracks only the reader's LAST OPENED navigation location.
   * This is NEVER counted as confirmed recitation or admin-approved reading.
   */
  getLastOpenedPosition(userId = 'anonymous'): LastOpenedPosition | null {
    return readStorage<LastOpenedPosition | null>(lastPosKey(userId), null);
  },

  saveLastOpenedPosition(userId: string, position: LastOpenedPosition): void {
    writeStorage(lastPosKey(userId), position);
  },
};
