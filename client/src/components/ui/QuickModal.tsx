import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '../../store/auth.store';
import { useLanguage } from '../../i18n/LanguageContext';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE } from '../../motion';
import { Button } from './Primitives';

export function QuickModal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnBackdrop?: boolean;
}) {
  const { t } = useLanguage();
  const widths = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.22 } }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
      onClick={() => {
        if (closeOnBackdrop) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t(title)}
        initial={{ opacity: 0, y: 12, scale: 0.96, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.35, ease: EASE } }}
        exit={{ opacity: 0, y: 8, scale: 0.97, filter: 'blur(4px)', transition: { duration: 0.2, ease: EASE } }}
        onClick={(e) => e.stopPropagation()}
        className={`bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full ${widths[size]} max-h-[92dvh] flex flex-col overflow-hidden`}
      >
        <div className="shrink-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {t(title)}
            </h2>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {t(subtitle)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 h-8 w-8 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label={t('Close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto hms-scroll overscroll-contain p-4 sm:p-6">
          {children}
        </div>
        {footer && (
          <div className="shrink-0 flex flex-wrap items-center justify-end gap-2 px-4 sm:px-6 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            {footer}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function ConfirmDialog({
  open = true,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant,
  danger,
  loading,
  busy,
  onConfirm,
  onCancel,
  onClose,
}: {
  open?: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  danger?: boolean;
  loading?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
}) {
  const handleDismiss = onCancel ?? onClose ?? (() => undefined);
  const resolvedVariant = variant ?? (danger === false ? 'primary' : 'danger');
  const isLoading = Boolean(loading ?? busy);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleDismiss]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="confirm-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.2 } }}
          exit={{ opacity: 0, transition: { duration: 0.16 } }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          onClick={handleDismiss}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 12, scale: 0.96, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.3, ease: EASE } }}
            exit={{ opacity: 0, y: 8, scale: 0.97, filter: 'blur(4px)', transition: { duration: 0.18, ease: EASE } }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span
                className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
                  resolvedVariant === 'danger'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
                <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">{message}</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={handleDismiss} disabled={isLoading}>
                {cancelLabel}
              </Button>
              <Button
                type="button"
                variant={resolvedVariant === 'danger' ? 'danger' : 'primary'}
                onClick={onConfirm}
                disabled={isLoading}
              >
                {isLoading ? 'Processing…' : confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
