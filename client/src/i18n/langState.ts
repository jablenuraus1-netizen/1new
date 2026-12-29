export type AppLang = 'en' | 'bn';

const STORAGE_KEY = 'hms_lang';

function readStoredLang(): AppLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'bn' || saved === 'en') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'en';
}

let currentLang: AppLang = readStoredLang();

if (typeof document !== 'undefined') {
  document.documentElement.lang = currentLang;
}

const listeners = new Set<(lang: AppLang) => void>();

export function getCurrentLang(): AppLang {
  return currentLang;
}

export function setCurrentLang(lang: AppLang) {
  const next: AppLang = lang === 'bn' ? 'bn' : 'en';
  currentLang = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage restriction
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next;
  }
  listeners.forEach((fn) => fn(next));
}

export function subscribeLang(fn: (lang: AppLang) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
