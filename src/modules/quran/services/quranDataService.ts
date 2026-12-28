import { QURAN_DATA_PATHS, TRANSLATION_EDITIONS } from '../constants';
import type { QuranEditionDataset, QuranMetaDataset } from '../types';
import { QuranMetadataEngine } from '../utils';

let cachedEngine: QuranMetadataEngine | null = null;
let enginePromise: Promise<QuranMetadataEngine> | null = null;

const editionCache = new Map<string, QuranEditionDataset>();
const editionPromises = new Map<string, Promise<QuranEditionDataset>>();

async function fetchJsonDataset<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to load verified Quran dataset (${response.status}): ${path}`);
  }
  return (await response.json()) as T;
}

/**
 * Modular local dataset provider.
 * Future Supabase integration can swap this implementation without modifying Reader UI components.
 */
export const quranDataService = {
  async loadMetadataEngine(): Promise<QuranMetadataEngine> {
    if (cachedEngine) return cachedEngine;
    if (!enginePromise) {
      enginePromise = fetchJsonDataset<QuranMetaDataset>(QURAN_DATA_PATHS.meta)
        .then((dataset) => {
          cachedEngine = new QuranMetadataEngine(dataset);
          return cachedEngine;
        })
        .catch((err) => {
          enginePromise = null;
          throw err;
        });
    }
    return enginePromise;
  },

  async loadUthmaniEdition(): Promise<QuranEditionDataset> {
    return this.loadEditionByPath('quran-uthmani', QURAN_DATA_PATHS.uthmani);
  },

  async loadTranslationEdition(identifier: string): Promise<QuranEditionDataset> {
    const info = TRANSLATION_EDITIONS.find((e) => e.identifier === identifier);
    if (!info) {
      throw new Error(`Unsupported translation edition: ${identifier}`);
    }
    return this.loadEditionByPath(info.identifier, info.dataPath);
  },

  async loadEditionByPath(cacheKey: string, path: string): Promise<QuranEditionDataset> {
    const existing = editionCache.get(cacheKey);
    if (existing) return existing;

    const inFlight = editionPromises.get(cacheKey);
    if (inFlight) return inFlight;

    const promise = fetchJsonDataset<QuranEditionDataset>(path)
      .then((dataset) => {
        editionCache.set(cacheKey, dataset);
        editionPromises.delete(cacheKey);
        return dataset;
      })
      .catch((err) => {
        editionPromises.delete(cacheKey);
        throw err;
      });

    editionPromises.set(cacheKey, promise);
    return promise;
  },
};
