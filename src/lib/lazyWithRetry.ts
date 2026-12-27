import { lazy, type ComponentType } from 'react';

const RELOAD_GUARD_KEY = 'uc_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? `${error.name} ${error.message}` : String(error || '');
  return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|chunkloaderror|loading chunk \d+ failed/i.test(
    msg,
  );
}

/**
 * Wraps React.lazy with automatic retries and a single guarded reload
 * if a lazy-loaded route module fails due to a transient network blip
 * or a fresh server restart / deploy.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    const delays = [0, 400, 900];
    let lastError: unknown;

    for (let i = 0; i < delays.length; i += 1) {
      if (delays[i] > 0) {
        await new Promise((resolve) => setTimeout(resolve, delays[i]));
      }
      try {
        const mod = await importer();
        // Clear guard on success so future real updates can reload once
        try {
          sessionStorage.removeItem(RELOAD_GUARD_KEY);
        } catch {
          // ignore
        }
        return mod;
      } catch (err) {
        lastError = err;
        if (!isDynamicImportError(err)) {
          throw err;
        }
      }
    }

    // Attempt a single guarded page reload to pick up fresh module URLs
    try {
      const lastReload = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
      if (Date.now() - lastReload > RELOAD_COOLDOWN_MS) {
        sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
        window.location.reload();
        // Keep Suspense pending while browser reloads
        return await new Promise<{ default: T }>(() => {});
      }
    } catch {
      // ignore sessionStorage issues
    }

    throw lastError;
  });
}
