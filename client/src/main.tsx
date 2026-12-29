import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'sonner';
import { LanguageProvider } from './i18n/LanguageContext';
import { FirebaseProvider } from './components/firebase/FirebaseProvider';
import App from './App';
import './index.css';

// Tier 1 Google Maps quota defense (before React render)
(window as any).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};
const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

// Auto-recover cleanly when a rebuild swaps lazy chunk hashes while a tab is open
window.addEventListener('vite:preloadError', () => {
  try {
    const key = 'evercare_chunk_reload_ts';
    const last = Number(sessionStorage.getItem(key) || '0');
    if (Date.now() - last > 10_000) {
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <FirebaseProvider>
          <MotionConfig reducedMotion="user">
            <App />
            <Toaster richColors position="top-right" />
          </MotionConfig>
        </FirebaseProvider>
      </LanguageProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
