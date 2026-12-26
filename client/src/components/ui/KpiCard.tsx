import React from 'react';
import {
  Activity,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Skeleton } from './Primitives';

export type KpiTone = 'butter' | 'sky' | 'aqua' | 'lime';

export interface KpiBadge {
  tone: 'critical' | 'warning' | 'ok' | 'info';
  label: string;
}

export interface KpiCardProps {
  title: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: KpiTone;
  subtitle?: React.ReactNode;
  meta?: React.ReactNode;
  trendIcon?: 'up' | 'down' | 'activity' | 'none';
  sparkData?: number[];
  progress?: number;
  progressLabel?: string;
  badge?: KpiBadge | null;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

const ICON_TONE: Record<KpiTone, string> = {
  butter: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-400',
  aqua: 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-400',
  lime: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
};

const STROKE_TONE: Record<KpiTone, string> = {
  butter: '#D97706',
  sky: '#0284C7',
  aqua: '#0D9488',
  lime: '#059669',
};

const BADGE_STYLE: Record<KpiBadge['tone'], string> = {
  critical: 'text-rose-700 dark:text-rose-400',
  warning: 'text-amber-700 dark:text-amber-400',
  ok: 'text-emerald-700 dark:text-emerald-400',
  info: 'text-slate-600 dark:text-slate-400',
};

function MiniSparkline({ data, id, color }: { data: number[]; id: string; color: string }) {
  const safe = data.filter((n) => Number.isFinite(n));
  const points = safe.length >= 2 ? safe : safe.length === 1 ? [safe[0], safe[0]] : [];
  if (points.length < 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const width = 72;
  const height = 26;
  const padX = 2;
  const padY = 4;

  const coords = points.map((v, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;
  const gradId = `kpi-grad-${id}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.16" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Compute a real 7-bucket series from records having date fields.
 * Never fabricates data when there are no matching dates.
 */
export function buildSeriesFromDates<T>(
  items: T[],
  getDate: (item: T) => string | Date | null | undefined,
  buckets = 7,
  getValue?: (item: T) => number,
): number[] {
  if (!items || items.length === 0) return [];
  const counts = new Array<number>(buckets).fill(0);
  const now = new Date();
  now.setHours(23, 59, 59, 999);
  const dayMs = 86_400_000;

  let anyPlaced = false;
  for (const item of items) {
    const raw = getDate(item);
    if (!raw) continue;
    const d = typeof raw === 'string' ? new Date(raw) : raw;
    if (Number.isNaN(d.getTime())) continue;
    const diffDays = Math.floor((now.getTime() - d.getTime()) / dayMs);
    if (diffDays >= 0 && diffDays < buckets) {
      counts[buckets - 1 - diffDays] += getValue ? Number(getValue(item) || 0) : 1;
      anyPlaced = true;
    }
  }

  if (anyPlaced) return counts;

  const dated = items
    .map((item) => {
      const raw = getDate(item);
      const t = raw ? new Date(raw).getTime() : NaN;
      return { t, v: getValue ? Number(getValue(item) || 0) : 1 };
    })
    .filter((x) => Number.isFinite(x.t))
    .sort((a, b) => a.t - b.t);

  if (dated.length < 2) return [];
  const minT = dated[0].t;
  const maxT = dated[dated.length - 1].t;
  const span = maxT - minT || 1;
  const out = new Array<number>(buckets).fill(0);
  for (const d of dated) {
    const idx = Math.min(buckets - 1, Math.floor(((d.t - minT) / span) * buckets));
    out[idx] += d.v;
  }
  return out;
}

export function KpiCard({
  title,
  value,
  icon: Icon,
  tone = 'sky',
  subtitle,
  meta,
  trendIcon = 'up',
  sparkData,
  progress,
  progressLabel,
  badge,
  loading = false,
  onClick,
  className,
}: KpiCardProps) {
  const reactId = React.useId().replace(/:/g, '');
  const TrendIcon =
    trendIcon === 'down'
      ? TrendingDown
      : trendIcon === 'activity'
        ? Activity
        : trendIcon === 'none'
          ? null
          : TrendingUp;

  const clampedProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : undefined;

  const accentColor = STROKE_TONE[tone];

  const content = (
    <>
      <div className="flex items-start justify-between gap-2.5">
        <p className="text-[13px] font-medium text-slate-600 dark:text-slate-400 leading-snug">
          {title}
        </p>
        <span
          className={cn(
            'h-8 w-8 rounded-lg flex items-center justify-center shrink-0',
            ICON_TONE[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <Skeleton className="h-8 w-24" />
          ) : (
            <div className="text-2xl font-bold tracking-tight tabular-nums leading-tight text-slate-900 dark:text-slate-100 break-words">
              {value}
            </div>
          )}
          {meta && !loading && (
            <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-snug">
              {meta}
            </p>
          )}
        </div>
        {!loading && sparkData && sparkData.length >= 2 && (
          <MiniSparkline data={sparkData} id={reactId} color={accentColor} />
        )}
      </div>

      {clampedProgress !== undefined && !loading && (
        <div className="mt-3 space-y-1">
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${clampedProgress}%`, backgroundColor: accentColor }}
            />
          </div>
          {progressLabel && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums text-right">
              {progressLabel}
            </p>
          )}
        </div>
      )}

      {(subtitle || badge || onClick) && (
        <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 leading-snug min-w-0">
            {TrendIcon && <TrendIcon className="h-3.5 w-3.5 shrink-0 opacity-70" />}
            {loading ? <Skeleton className="h-3.5 w-28" /> : <span className="truncate">{subtitle}</span>}
          </div>
          {badge && !loading ? (
            <span className={cn('text-[11px] font-semibold shrink-0 whitespace-nowrap', BADGE_STYLE[badge.tone])}>
              {badge.label}
            </span>
          ) : onClick ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors shrink-0" />
          ) : null}
        </div>
      )}
    </>
  );

  const baseClass = cn(
    'rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 text-left flex flex-col justify-between h-full transition-all duration-150 shadow-[0_1px_3px_rgba(15,23,42,0.03)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.2)]',
    onClick &&
      'group cursor-pointer hover:border-teal-400/80 dark:hover:border-teal-600 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
    className,
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        {content}
      </button>
    );
  }

  return <div className={baseClass}>{content}</div>;
}
