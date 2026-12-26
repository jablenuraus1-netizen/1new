import React from 'react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/auth.store';
import { useLanguage } from '../../i18n/LanguageContext';

export function QuickModal({
  title,
  onClose,
  children,
  size = 'md',
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
}) {
  const { t } = useLanguage();
  const widths = {
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(title)}
        className={`bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full ${widths[size]} max-h-[90dvh] flex flex-col overflow-hidden`}
      >
        <div className="shrink-0 z-10 flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t(title)}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xl leading-none h-8 w-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label={t('Close')}
          >
            &times;
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto hms-scroll overscroll-contain p-6">{children}</div>
      </div>
    </div>
  );
}

export async function downloadAuthFile(url: string, filename: string) {
  const token =
    useAuthStore.getState().accessToken ||
    localStorage.getItem('hms_access_token') ||
    localStorage.getItem('accessToken') ||
    '';
  try {
    const res = await fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      toast.error(`Download failed (HTTP ${res.status})`);
      return;
    }
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    toast.success(`Downloaded ${filename}`);
  } catch (err) {
    toast.error(err instanceof Error ? err.message : 'Download failed');
  }
}
