import { SERVICE_CONFIG } from './config';

/**
 * Safe typed localStorage wrapper used by Phase 1 mock services.
 * All keys are version-prefixed so future migrations remain predictable.
 */
export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${SERVICE_CONFIG.storagePrefix}${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(`${SERVICE_CONFIG.storagePrefix}${key}`, JSON.stringify(value));
  } catch {
    // Storage quota or privacy mode fallback — fail silently in Phase 1
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(`${SERVICE_CONFIG.storagePrefix}${key}`);
  } catch {
    // Ignore storage errors
  }
}
