import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { cn, humanizeBadgeText } from '../../lib/utils';
import { useLanguage } from '../../i18n/LanguageContext';
import { EASE, itemVariants } from '../../motion';

export const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
  }
>(({ className, variant = 'primary', size = 'md', disabled, ...props }, ref) => {
  const styles = {
    primary:
      'bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF] font-semibold shadow-sm',
    secondary:
      'border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#161F2C] text-slate-800 dark:text-[#E2E8F0] hover:bg-slate-50 dark:hover:bg-[#1E2A3A]',
    ghost:
      'text-slate-600 dark:text-[#B0BAC9] hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-[#F1F5F9]',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 font-semibold shadow-sm',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-xs sm:text-sm',
    lg: 'px-5 py-2.5 text-sm',
  };
  return (
    <motion.button
      ref={ref}
      disabled={disabled}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.12, ease: EASE }}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F6F9] dark:focus-visible:ring-offset-[#090D12] disabled:opacity-50 disabled:pointer-events-none',
        sizes[size],
        styles[variant],
        className,
      )}
      {...(props as any)}
    />
  );
});
Button.displayName = 'Button';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'min-w-0 rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] text-[#0B1220] dark:text-[#F1F5F9] neon-panel-static',
        className,
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0D131C] text-[#0B1220] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-[#8492A6] px-3.5 py-2 text-sm outline-none transition-all focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 disabled:opacity-60',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0D131C] text-[#0B1220] dark:text-[#F1F5F9] px-3.5 py-2 text-sm outline-none transition-all focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 disabled:opacity-60',
        className,
      )}
      {...props}
    />
  ),
);
Select.displayName = 'Select';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-[#0D131C] text-[#0B1220] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-[#8492A6] px-3.5 py-2 text-sm outline-none transition-all focus:border-[#3B82F6] focus:ring-2 focus:ring-[#3B82F6]/20 disabled:opacity-60',
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'emerald' | 'teal' | 'amber' | 'orange' | 'indigo' | 'rose' | 'blue' | 'neutral';
  className?: string;
}) {
  const { tn } = useLanguage();
  const map = {
    emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    teal: 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
    amber: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
    orange: 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
    indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300',
    rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
    blue: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
    neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
  const content =
    typeof children === 'string'
      ? humanizeBadgeText(children)
      : typeof children === 'number'
        ? tn(children)
        : children;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium',
        map[tone],
        className,
      )}
    >
      {content}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  description,
  eyebrow,
  badge,
  actions,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  const resolvedSubtitle = subtitle ?? description;
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 sm:gap-4', className)}>
      <div className="min-w-0 space-y-1">
        {eyebrow && (
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {title}
          </h1>
          {badge}
        </div>
        {resolvedSubtitle && (
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-3xl leading-relaxed">
            {resolvedSubtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full hms-action-strip no-print">
          {actions}
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className,
  bodyClassName,
  noPadding = false,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  noPadding?: boolean;
}) {
  return (
    <Card className={cn('overflow-hidden neon-sheen', className)}>
      {(title || subtitle || action) && (
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">{action}</div>}
        </div>
      )}
      <div className={cn(noPadding ? '' : 'p-4 sm:p-5', bodyClassName)}>{children}</div>
    </Card>
  );
}

export function FormField({
  label,
  required,
  hint,
  error,
  htmlFor,
  children,
  className,
}: {
  label: React.ReactNode;
  required?: boolean;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  htmlFor?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0 space-y-1.5', className)}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
      >
        {label}
        {required && <span className="text-rose-500 ml-0.5" aria-hidden="true">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode | React.ElementType;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const renderedIcon = icon
    ? React.isValidElement(icon)
      ? icon
      : React.createElement(icon as React.ComponentType<{ className?: string }>, { className: 'h-5 w-5' })
    : <Inbox className="h-5 w-5" />;

  return (
    <motion.div
      variants={itemVariants}
      initial="hidden"
      animate="show"
      className={cn('py-10 px-4 text-center space-y-2.5', className)}
    >
      <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500">
        {renderedIcon}
      </span>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
        {description && (
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action && <div className="pt-1 flex justify-center">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message = 'A temporary error occurred while retrieving records.',
  onRetry,
  className,
}: {
  title?: React.ReactNode;
  message?: React.ReactNode;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'p-6 sm:p-8 text-center space-y-3 border-rose-200 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20',
        className,
      )}
    >
      <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">{message}</p>
      </div>
      {onRetry && (
        <div className="pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}
    </Card>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-200/70 dark:bg-slate-800/80', className)} />;
}

export function TableSkeleton({
  rows = 5,
  cols = 5,
  className,
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  return (
    <div className={cn('p-4 space-y-3', className)} aria-busy="true" aria-label="Loading records">
      <div
        className="grid gap-3 pb-2 border-b border-slate-100 dark:border-slate-800"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((_, c) => (
          <Skeleton key={`h-${c}`} className="h-3.5 w-3/4 rounded" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={`r-${r}`}
          className="grid gap-3 items-center py-1.5"
          style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton
              key={`c-${r}-${c}`}
              className={cn(
                'h-4 rounded',
                c === 0 ? 'w-11/12' : c === cols - 1 ? 'w-16 ml-auto rounded-md' : 'w-4/5',
              )}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn('p-4 space-y-3', className)} aria-busy="true" aria-label="Loading items">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={`l-${i}`}
          className="flex items-center gap-3 rounded-lg border border-slate-100 dark:border-slate-800 p-3"
        >
          <Skeleton className="h-9 w-9 rounded-lg shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <Skeleton className="h-3.5 w-2/5 rounded" />
            <Skeleton className="h-3 w-3/4 rounded" />
          </div>
          <Skeleton className="h-6 w-16 rounded-md shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div
      className={cn('grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 hms-kpi-grid', className)}
      aria-busy="true"
      aria-label="Loading cards"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={`g-${i}`}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-1/2 rounded" />
            <Skeleton className="h-8 w-8 rounded-lg shrink-0" />
          </div>
          <Skeleton className="h-7 w-1/3 rounded" />
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-3 w-2/3 rounded" />
        </div>
      ))}
    </div>
  );
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center">
          <p className="text-base font-semibold text-rose-600">Something went wrong loading this page.</p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Reload Page
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
