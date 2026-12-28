import { useEffect, useState } from 'react';
import { quranDataService } from '../services';
import type { QuranEditionDataset } from '../types';

export function useQuranEdition(translationEdition: string, loadTranslation: boolean) {
  const [uthmani, setUthmani] = useState<QuranEditionDataset | null>(null);
  const [translation, setTranslation] = useState<QuranEditionDataset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);

    const tasks: [Promise<QuranEditionDataset>, Promise<QuranEditionDataset | null>] = [
      quranDataService.loadUthmaniEdition(),
      loadTranslation
        ? quranDataService.loadTranslationEdition(translationEdition)
        : Promise.resolve(null),
    ];

    Promise.all(tasks)
      .then(([arabicData, transData]) => {
        if (!active) return;
        setUthmani(arabicData);
        setTranslation(transData);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load Quran text.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [translationEdition, loadTranslation]);

  return { uthmani, translation, isLoading, error };
}
