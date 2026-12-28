import { useEffect, useState } from 'react';
import { quranDataService } from '../services';
import type { QuranMetadataEngine } from '../utils';

export function useQuranMetadata() {
  const [engine, setEngine] = useState<QuranMetadataEngine | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    quranDataService
      .loadMetadataEngine()
      .then((loaded) => {
        if (!active) return;
        setEngine(loaded);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load Quran metadata.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { engine, isLoading, error };
}
