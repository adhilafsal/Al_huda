import { useCallback, useEffect, useState } from 'react';
import { MAX_ARABIC_FONT_SIZE, MIN_ARABIC_FONT_SIZE } from '../constants';
import { readerPreferencesService } from '../services';
import type { ReaderPreferences } from '../types';

export function useReadingPreferences(userId: string) {
  const [preferences, setPreferences] = useState<ReaderPreferences>(() =>
    readerPreferencesService.getPreferences(userId),
  );

  useEffect(() => {
    setPreferences(readerPreferencesService.getPreferences(userId));
  }, [userId]);

  const updatePreferences = useCallback(
    (patch: Partial<ReaderPreferences>) => {
      setPreferences((prev) => {
        const next: ReaderPreferences = {
          ...prev,
          ...patch,
          arabicFontSize: Math.max(
            MIN_ARABIC_FONT_SIZE,
            Math.min(MAX_ARABIC_FONT_SIZE, patch.arabicFontSize ?? prev.arabicFontSize),
          ),
        };
        readerPreferencesService.savePreferences(userId, next);
        return next;
      });
    },
    [userId],
  );

  const increaseFontSize = useCallback(() => {
    setPreferences((prev) => {
      const next = {
        ...prev,
        arabicFontSize: Math.min(MAX_ARABIC_FONT_SIZE, prev.arabicFontSize + 2),
      };
      readerPreferencesService.savePreferences(userId, next);
      return next;
    });
  }, [userId]);

  const decreaseFontSize = useCallback(() => {
    setPreferences((prev) => {
      const next = {
        ...prev,
        arabicFontSize: Math.max(MIN_ARABIC_FONT_SIZE, prev.arabicFontSize - 2),
      };
      readerPreferencesService.savePreferences(userId, next);
      return next;
    });
  }, [userId]);

  return {
    preferences,
    updatePreferences,
    increaseFontSize,
    decreaseFontSize,
  };
}
