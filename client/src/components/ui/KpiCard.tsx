import React from 'react';
import {
  Activity,
  ArrowUpRight,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { AnimatedProgress, EASE, NumberTicker } from '../../motion';
import { cn } from '../../lib/utils';
import { Skeleton } from './Primitives';

export type KpiTone = 'butter' | 'sky' | 'aqua' | 'lime';
export type KpiNeon = 'emerald' | 'cyan' | 'rose' | 'amber' | 'violet';

export interface KpiBadge {
  tone: 'critical' | 'warning' | 'ok' | 'info';
  label: string;
}

export interface KpiCardProps {
  title: string;
  value: React.ReactNode;
  icon: LucideIcon;
  tone?: KpiTone;
  neon?: KpiNeon;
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

const STROKE_TONE: Record<KpiTone, string> = {
  butter: '#F59E0B',
  sky: '#38BDF8',
  aqua: '#0EA5E9',
  lime: '#34D399',
};

const NEON_FOR_TONE: Record<KpiTone, KpiNeon> = {
  butter: 'amber',
  sky: 'cyan',
  aqua: 'cyan',
  lime: 'emerald',
};

const BADGE_STYLE: Record<KpiBadge['tone'], string> = {
  critical: 'text-rose-600 dark:text-rose-400',
  warning: 'text-amber-600 dark:text-amber-400',
  ok: 'text-emerald-600 dark:text-emerald-400',
  info: 'text-slate-600 dark:text-[#B0BAC9]',
};

function MiniSparkline({ data, id, color }: { data: number[]; id: string; color: string }) {
  const safe = data.filter((n) => Number.isFinite(n));
  const points = safe.length >= 2 ? safe : safe.length === 1 ? [safe[0], safe[0]] : [];
  if (points.length < 2) return null;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const width = 76;
  const height = 30;
  const padX = 3;
  const padY = 5;

  const coords = points.map((v, idx) => {
    const x = padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - min) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height - 2} L${coords[0].x.toFixed(1)},${height - 2} Z`;
  const gradId = `kpi-grad-${id}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 block"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <motion.path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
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
  neon,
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
  const resolvedNeon = neon ?? NEON_FOR_TONE[tone];

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-slate-600 dark:text-[#B0BAC9] leading-snug">
          {title}
        </p>
        <span className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 neon-kpi-icon">
          <Icon className="h-4 w-4" />
        </span>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 min-w-0">
        <div className="min-w-0 flex-1">
          {loading ? (
            <Skeleton className="h-8 w-24 rounded-lg" />
          ) : (
            <div className="text-[26px] sm:text-[28px] font-bold tracking-tight tabular-nums leading-[1.2] text-[#0B1220] dark:text-[#F1F5F9]">
              {typeof value === 'number' && Number.isFinite(value) ? (
                <NumberTicker value={value} decimals={Number.isInteger(value) ? 0 : 1} />
              ) : (
                value
              )}
            </div>
          )}
          {meta && !loading && (
            <p className="mt-1.5 text-xs tabular-nums text-slate-500 dark:text-[#8492A6] leading-snug">
              {meta}
            </p>
          )}
        </div>
        {!loading && sparkData && sparkData.length >= 2 && (
          <div className="pb-0.5 shrink-0">
            <MiniSparkline data={sparkData} id={reactId} color={accentColor} />
          </div>
        )}
      </div>

      {clampedProgress !== undefined && !loading && (
        <div className="mt-3.5 space-y-1.5">
          <AnimatedProgress
            value={clampedProgress}
            className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/60"
            barClassName="rounded-full neon-progress-bar"
          />
          {progressLabel && (
            <p className="text-[11px] font-medium text-slate-500 dark:text-[#8492A6] tabular-nums text-right leading-none">
              {progressLabel}
            </p>
          )}
        </div>
      )}

      {(subtitle || badge || onClick) && (
        <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-700/40 flex items-center justify-between gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#94A3B8] leading-snug min-w-0">
            {TrendIcon && <TrendIcon className="h-3.5 w-3.5 shrink-0 opacity-75" />}
            {loading ? <Skeleton className="h-3.5 w-28 rounded" /> : <span className="truncate">{subtitle}</span>}
          </div>
          {badge && !loading ? (
            <span className={cn('text-[11px] font-semibold shrink-0 whitespace-nowrap', BADGE_STYLE[badge.tone])}>
              {badge.label}
            </span>
          ) : onClick ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#8492A6] group-hover:text-[#38BDF8] transition-colors shrink-0" />
          ) : null}
        </div>
      )}
    </>
  );

  const baseClass = cn(
    'neon-kpi neon-sheen rounded-2xl border bg-white dark:bg-[#111822] p-5 text-left flex flex-col justify-between h-full w-full min-h-[156px]',
    `neon-tone-${resolvedNeon}`,
    onClick &&
      'group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]',
    className,
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.99 }}
        transition={{ duration: 0.18, ease: EASE }}
        data-neon-fixed="true"
        className={baseClass}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <div data-neon-fixed="true" className={baseClass}>
      {content}
    </div>
  );
}
