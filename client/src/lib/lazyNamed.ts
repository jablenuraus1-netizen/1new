import React from 'react';

const RELOAD_KEY = 'evercare_chunk_reload_ts';

export function lazyNamed<
  TModule extends Record<string, unknown>,
  TKey extends keyof TModule,
>(
  loader: () => Promise<TModule | undefined>,
  exportName: TKey,
) {
  return React.lazy(async (): Promise<{ default: React.ComponentType<any> }> => {
    try {
      const mod = await loader();
      const comp = mod?.[exportName];
      if (comp) {
        return { default: comp as React.ComponentType<any> };
      }
      throw new Error(`Lazy module missing export "${String(exportName)}"`);
    } catch (err) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const retryMod = await loader();
        const retryComp = retryMod?.[exportName];
        if (retryComp) {
          return { default: retryComp as React.ComponentType<any> };
        }
      } catch {
        // fall through to reload check
      }

      try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || '0');
        if (Date.now() - last > 10_000) {
          sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
          window.location.reload();
          return new Promise(() => {});
        }
      } catch {
        // ignore storage restrictions
      }
      throw err;
    }
  });
}
