import React, { useMemo } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Skeleton } from './Primitives';
import { useLanguage } from '../../i18n/LanguageContext';
import { fmtCurrency, fmtDateOnly, fmtEnum, fmtNumber, isEnumLikeString, isRawCuid } from '../../lib/utils';
import { MasterColumn, MasterTable } from './MasterTable';
import { Item, NumberTicker, Stagger } from '../../motion';

const MONEY_KEY_RE = /(price|cost|amount|budget|salary|fee|balance|revenue|allocated|spent|paid|dailyRate|unitPrice|netWorth|nbv)$/i;

function humanize(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
}

function formatScalar(val: unknown, key?: string): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'number') {
    if (key && MONEY_KEY_RE.test(key)) return fmtCurrency(val);
    return Number.isInteger(val) ? fmtNumber(val) : fmtNumber(val, 2);
  }
  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val) || /^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return fmtDateOnly(val);
    }
    if (isRawCuid(val)) return '—';
    if (isEnumLikeString(val)) return fmtEnum(val);
    return val;
  }
  if (Array.isArray(val)) return `${val.length} item${val.length === 1 ? '' : 's'}`;
  return 'Details';
}

function statusTone(val: string): 'emerald' | 'blue' | 'amber' | 'rose' | 'neutral' {
  const u = val.toUpperCase();
  if (['ACTIVE', 'COMPLETED', 'APPROVED', 'PAID', 'ONLINE', 'SYNCED', 'READY', 'OK', 'NORMAL', 'LOW', 'AVAILABLE', 'VERIFIED', 'PASS', 'TRUE', 'YES'].includes(u)) return 'emerald';
  if (['PENDING', 'WAITING', 'SCHEDULED', 'PROCESSING', 'IN_PROGRESS', 'PARTIAL', 'MEDIUM', 'WARNING', 'DRAFT', 'OPEN', 'RESERVED'].includes(u)) return 'amber';
  if (['CRITICAL', 'HIGH', 'EXPIRED', 'FAILED', 'ERROR', 'OVERDUE', 'CANCELLED', 'REJECTED', 'DENIED', 'OFFLINE', 'FALSE', 'NO'].includes(u)) return 'rose';
  if (['INFO', 'OPD', 'IPD', 'TELEHEALTH'].includes(u)) return 'blue';
  return 'neutral';
}

function isStatusKey(key: string): boolean {
  return /status|state|severity|priority|risk|level|compatible|enabled|active|synced|online/i.test(key);
}

function SmartMasterSection({ title, rows }: { title: string; rows: Record<string, unknown>[] }) {
  const { t } = useLanguage();

  const normalized = useMemo(
    () =>
      rows.map((r, idx) => ({
        ...r,
        id: String(r.id ?? `${title}-${idx}`),
      })),
    [rows, title],
  );

  const columns = useMemo<MasterColumn<Record<string, unknown> & { id: string }>[]>(() => {
    const seen = new Set<string>();
    for (const r of rows.slice(0, 20)) {
      for (const k of Object.keys(r)) {
        if (k === 'id' || k === 'updatedAt' || (k.endsWith('Id') && `${k.slice(0, -2)}Name` in r)) continue;
        const v = r[k];
        if (v !== null && typeof v === 'object' && !Array.isArray(v)) continue;
        if (typeof v === 'string' && isRawCuid(v)) continue;
        seen.add(k);
        if (seen.size >= 10) break;
      }
      if (seen.size >= 10) break;
    }

    return Array.from(seen).map((key, idx) => {
      const sampleVals = Array.from(
        new Set(rows.map((r) => r[key]).filter((v) => v !== null && v !== undefined && v !== '').map((v) => String(v))),
      );
      const isEnumSelect = (isStatusKey(key) || sampleVals.length <= 8) && sampleVals.length >= 2 && sampleVals.every((s) => s.length <= 32);
      const isMoney = MONEY_KEY_RE.test(key);
      const isDate = sampleVals.some((s) => /^\d{4}-\d{2}-\d{2}/.test(s));

      return {
        id: key,
        label: t(humanize(key)),
        accessor: (row) => {
          const v = row[key];
          if (typeof v === 'number' || typeof v === 'string') return v;
          if (typeof v === 'boolean') return v ? 'Yes' : 'No';
          return formatScalar(v, key);
        },
        exportValue: (row) => formatScalar(row[key], key),
        render: (row) => {
          const raw = row[key];
          const text = formatScalar(raw, key);
          if (isStatusKey(key) && text !== '—') {
            return <Badge tone={statusTone(String(raw ?? text))}>{fmtEnum(text)}</Badge>;
          }
          return (
            <span className={isMoney ? 'font-mono text-xs font-semibold tabular-nums' : 'text-xs tabular-nums'}>
              {text}
            </span>
          );
        },
        filterType: isDate ? 'dateRange' : isMoney ? 'numberRange' : isEnumSelect ? 'select' : 'text',
        filterOptions: isEnumSelect
          ? sampleVals.slice(0, 15).map((v) => ({ value: v, label: formatScalar(v, key) }))
          : undefined,
        align: isMoney ? 'right' : 'left',
        defaultHidden: idx >= 7,
        mobilePrimary: idx === 0,
        mobileSecondary: idx === 1,
      };
    });
  }, [rows, t]);

  return (
    <MasterTable
      tableId={`smart-${title.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
      title={t(humanize(title))}
      data={normalized}
      columns={columns}
      persistInUrl={false}
      defaultPageSize={25}
      pageSizeOptions={[15, 25, 50, 100]}
      exportFilename={title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
      drawerTitle={(row) => `${t(humanize(title))} Details`}
      renderDrawer={(row) => (
        <div className="space-y-2.5 text-xs">
          {Object.entries(row)
            .filter(([k]) => k !== 'id')
            .map(([k, v]) => (
              <div key={k} className="border-b border-slate-200 dark:border-slate-800 pb-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t(humanize(k))}
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-0.5 break-words tabular-nums">
                  {formatScalar(v, k)}
                </p>
              </div>
            ))}
        </div>
      )}
    />
  );
}

export function SmartDataView({
  title,
  subtitle,
  data,
  isLoading,
  isError,
  onRefresh,
  badgeLabel = 'Live Data',
}: {
  title: string;
  subtitle: string;
  data: unknown;
  isLoading?: boolean;
  isError?: boolean;
  onRefresh?: () => void;
  badgeLabel?: string;
}) {
  const { t } = useLanguage();
  const { scalars, tables, nestedObjects, stringLists } = useMemo(() => {
    const scalars: Array<[string, unknown]> = [];
    const tables: Array<[string, Record<string, unknown>[]]> = [];
    const nestedObjects: Array<[string, Record<string, unknown>]> = [];
    const stringLists: Array<[string, string[]]> = [];

    if (Array.isArray(data)) {
      if (data.length > 0 && typeof data[0] === 'object' && data[0] !== null) {
        tables.push([title, data as Record<string, unknown>[]]);
      } else {
        stringLists.push([title, data.map((v) => formatScalar(v))]);
      }
      return { scalars, tables, nestedObjects, stringLists };
    }

    if (data && typeof data === 'object') {
      for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
        if (Array.isArray(v)) {
          if (v.length === 0 || (typeof v[0] === 'object' && v[0] !== null)) {
            tables.push([k, v as Record<string, unknown>[]]);
          } else {
            stringLists.push([k, v.map((x) => formatScalar(x))]);
          }
        } else if (v !== null && typeof v === 'object') {
          nestedObjects.push([k, v as Record<string, unknown>]);
        } else {
          scalars.push([k, v]);
        }
      }
    }
    return { scalars, tables, nestedObjects, stringLists };
  }, [data, title]);

  return (
    <Stagger className="space-y-5">
      <Item>
        <PageHeader
          title={t(title)}
          subtitle={`${t(subtitle)}${badgeLabel ? ` · ${badgeLabel}` : ''}`}
          actions={
            onRefresh ? (
              <Button type="button" variant="secondary" onClick={onRefresh}>
                <RefreshCw className="h-4 w-4" />
                {t('Refresh')}
              </Button>
            ) : undefined
          }
        />
      </Item>

      {isLoading && (
        <Item className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </Item>
      )}

      {isError && (
        <Item>
          <ErrorState
            title={t('Unable to load data')}
            message={t('Failed to load module data. Please try refreshing.')}
            onRetry={onRefresh}
          />
        </Item>
      )}

      {!isLoading && !isError && scalars.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {scalars.map(([k, v]) => {
            const text = formatScalar(v, k);
            const isNumeric = typeof v === 'number' && Number.isFinite(v) && !isStatusKey(k);
            const isMoney = MONEY_KEY_RE.test(k);
            return (
              <Item key={k}>
                <Card className="p-4 h-full">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t(humanize(k))}</p>
                  <div className="mt-1.5">
                    {isStatusKey(k) && text !== '—' ? (
                      <Badge tone={statusTone(String(v ?? text))}>{fmtEnum(text)}</Badge>
                    ) : isNumeric ? (
                      <p className="text-xl font-bold text-slate-900 dark:text-slate-100 break-words tabular-nums">
                        <NumberTicker
                          value={v}
                          decimals={isMoney ? 2 : Number.isInteger(v) ? 0 : 2}
                          prefix={isMoney ? '৳' : ''}
                        />
                      </p>
                    ) : (
                      <p className="text-xl font-bold text-slate-900 dark:text-slate-100 break-words tabular-nums">
                        {t(text)}
                      </p>
                    )}
                  </div>
                </Card>
              </Item>
            );
          })}
        </div>
      )}

      {!isLoading && !isError && nestedObjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {nestedObjects.map(([k, obj]) => (
            <Item key={k}>
              <Card className="p-4 space-y-2.5 h-full">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t(humanize(k))}</h2>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(obj).map(([subK, subV]) => {
                    const text = formatScalar(subV, subK);
                    return (
                      <div key={subK} className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 rounded-lg px-3 py-2">
                        <p className="text-xs text-slate-500 dark:text-slate-400">{t(humanize(subK))}</p>
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate tabular-nums" title={text}>{t(text)}</p>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </Item>
          ))}
        </div>
      )}

      {!isLoading && !isError && stringLists.map(([k, items]) => (
        <Item key={k}>
          <Card className="p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t(humanize(k))}</h2>
              <Badge tone="neutral">{items.length}</Badge>
            </div>
            <ul className="flex flex-wrap gap-2">
              {items.map((item, i) => (
                <li key={i} className="px-2.5 py-1 text-xs font-medium rounded-md bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  {t(item)}
                </li>
              ))}
            </ul>
          </Card>
        </Item>
      ))}

      {!isLoading && !isError && tables.map(([k, rows]) => (
        <Item key={k}>
          <SmartMasterSection title={k} rows={rows} />
        </Item>
      ))}

      {!isLoading && !isError && scalars.length === 0 && tables.length === 0 && nestedObjects.length === 0 && stringLists.length === 0 && (
        <Item>
          <Card>
            <EmptyState
              title={t('No records available')}
              description={t('No data available for this module yet.')}
            />
          </Card>
        </Item>
      )}
    </Stagger>
  );
}
