import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, CheckCircle2, Clock, FileDown, TrendingUp, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, TableSkeleton } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { downloadCsvFile, fmtCurrency, fmtEnum, fmtPlural } from '../../lib/utils';
import { motion } from 'framer-motion';
import { Item, NumberTicker, rowVariants, Stagger } from '../../motion';

export function RcmPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const qs = new URLSearchParams();
  if (from) qs.set('from', from);
  if (to) qs.set('to', to);
  const queryStr = qs.toString() ? `?${qs.toString()}` : '';

  const { data, isLoading, refetch } = useQuery<any>({
    queryKey: ['enterprise', 'rcm', from, to],
    queryFn: () => apiFetch(`/enterprise/rcm${queryStr}`),
  });

  const totals = data?.totals ?? {
    totalInvoices: 0,
    totalClaims: 0,
    totalBilled: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    totalClaimed: 0,
    totalApproved: 0,
    daysInAr: 0,
    cleanClaimRate: 100,
    denialRate: 0,
    collectionRate: 0,
  };
  const invoiceBuckets: any[] = data?.invoices ?? [];
  const claimBuckets: any[] = data?.claims ?? [];
  const chargeCapture: any[] = data?.chargeCapture ?? [];
  const arAging: any[] = data?.arAging ?? [];

  const handleExport = () => {
    downloadCsvFile(
      'rcm-summary.csv',
      ['Section', 'Category / Status', 'Item Count', 'Amount / Paid (৳)'],
      [
        ...invoiceBuckets.map((b) => ['Invoices', b.status, b._count, Number(b._sum?.totalAmount ?? 0).toFixed(2)]),
        ...claimBuckets.map((b) => ['Claims', b.status, b._count, Number(b._sum?.claimedAmount ?? 0).toFixed(2)]),
        ...chargeCapture.map((c) => ['Charge Capture', c.category, c.count, Number(c.amount).toFixed(2)]),
        ...arAging.map((a) => ['AR Aging', a.bucket, a.count, Number(a.amount).toFixed(2)]),
      ],
    );
  };

  return (
    <Stagger className="space-y-5">
      <Item>
        <PageHeader
          title="Revenue Cycle Management (RCM)"
          description="Charge capture, claims rollup, clean claim metrics, and AR aging buckets."
          actions={
            <>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full sm:w-36" title="From date" />
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full sm:w-36" title="To date" />
              {(from || to) && <Button variant="ghost" size="sm" onClick={() => { setFrom(''); setTo(''); }}>Clear</Button>}
              <Button variant="secondary" onClick={() => refetch()}>Refresh</Button>
              <Button variant="secondary" onClick={handleExport}><FileDown className="h-4 w-4" /> Export CSV</Button>
            </>
          }
        />
      </Item>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item>
          <KpiCard
            title="Total Billed"
            value={<NumberTicker value={Number(totals.totalBilled)} prefix="৳" decimals={2} />}
            icon={Wallet}
            tone="sky"
            loading={isLoading}
            meta={`Collected: ${fmtCurrency(totals.totalCollected)}`}
            subtitle={`${totals.collectionRate}% collection rate`}
            progress={Number(totals.collectionRate ?? 0)}
            trendIcon="up"
          />
        </Item>
        <Item>
          <KpiCard
            title="Days in AR"
            value={<NumberTicker value={Number(totals.daysInAr)} suffix="d" />}
            icon={Clock}
            tone="butter"
            loading={isLoading}
            subtitle={`Open AR: ${fmtCurrency(totals.totalOutstanding)}`}
            badge={Number(totals.daysInAr ?? 0) > 45 ? { tone: 'warning', label: 'Slow AR' } : { tone: 'ok', label: 'Healthy' }}
            trendIcon="none"
          />
        </Item>
        <Item>
          <KpiCard
            title="Clean Claim Rate"
            value={<NumberTicker value={Number(totals.cleanClaimRate)} suffix="%" decimals={Number.isInteger(Number(totals.cleanClaimRate)) ? 0 : 1} />}
            icon={CheckCircle2}
            tone="lime"
            loading={isLoading}
            subtitle={fmtPlural(Number(totals.totalClaims ?? 0), 'total claim')}
            progress={Number(totals.cleanClaimRate ?? 0)}
            trendIcon="up"
          />
        </Item>
        <Item>
          <KpiCard
            title="Denial Rate"
            value={<NumberTicker value={Number(totals.denialRate)} suffix="%" decimals={Number.isInteger(Number(totals.denialRate)) ? 0 : 1} />}
            icon={Activity}
            tone="aqua"
            loading={isLoading}
            subtitle={`Approved: ${fmtCurrency(totals.totalApproved)}`}
            badge={Number(totals.denialRate ?? 0) > 10 ? { tone: 'critical', label: 'High' } : { tone: 'ok', label: 'Low' }}
            trendIcon="none"
          />
        </Item>
      </div>

      {isLoading ? (
        <Item><Card className="overflow-hidden"><TableSkeleton rows={5} cols={5} /></Card></Item>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Item>
              <Card className="p-4 space-y-3 h-full">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold">Invoices by Status</h2>
                    <Badge tone="blue">{totals.totalInvoices}</Badge>
                  </div>
                  <Link to="/billing" className="text-xs font-medium text-emerald-600 hover:underline inline-flex items-center gap-1">Drill into Invoices <ArrowRight className="h-3.5 w-3.5" /></Link>
                </div>
                <div className="w-full overflow-x-auto hms-scroll">
                  <table className="w-full text-[13px] ">
                    <thead><tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"><th className="px-3.5 py-2.5 text-left">Status</th><th className="px-3.5 py-2.5 text-right">Count</th><th className="px-3.5 py-2.5 text-right">Billed</th><th className="px-3.5 py-2.5 text-right">Collected</th></tr></thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                      {invoiceBuckets.map((row, idx) => (
                        <motion.tr key={row.status} variants={rowVariants} initial="hidden" animate="show" custom={idx} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                          <td className="px-3.5 py-2.5"><Badge tone={row.status === 'PAID' ? 'emerald' : row.status === 'PARTIAL' ? 'amber' : row.status === 'VOID' ? 'neutral' : 'rose'}>{fmtEnum(row.status)}</Badge></td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{row._count}</td>
                          <td className="px-3.5 py-2.5 text-right">{fmtCurrency(Number(row._sum?.totalAmount ?? 0))}</td>
                          <td className="px-3.5 py-2.5 text-right text-emerald-700 dark:text-emerald-400">{fmtCurrency(Number(row._sum?.paidAmount ?? 0))}</td>
                        </motion.tr>
                      ))}
                      {invoiceBuckets.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-xs text-slate-400">No invoices in selected range.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </Card>
            </Item>

            <Item>
              <Card className="p-4 space-y-3 h-full">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold">Insurance Claims by Status</h2>
                    <Badge tone="indigo">{totals.totalClaims}</Badge>
                  </div>
                  <Link to="/insurance" className="text-xs font-medium text-emerald-600 hover:underline inline-flex items-center gap-1">Drill into Claims <ArrowRight className="h-3.5 w-3.5" /></Link>
                </div>
                <div className="w-full overflow-x-auto hms-scroll">
                  <table className="w-full text-[13px] ">
                    <thead><tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"><th className="px-3.5 py-2.5 text-left">Status</th><th className="px-3.5 py-2.5 text-right">Count</th><th className="px-3.5 py-2.5 text-right">Claimed</th><th className="px-3.5 py-2.5 text-right">Approved</th></tr></thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                      {claimBuckets.map((row, idx) => (
                        <motion.tr key={row.status} variants={rowVariants} initial="hidden" animate="show" custom={idx} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                          <td className="px-3.5 py-2.5"><Badge tone={row.status === 'APPROVED' || row.status === 'PAID' ? 'emerald' : row.status === 'REJECTED' ? 'rose' : row.status === 'PARTIAL' ? 'teal' : 'amber'}>{fmtEnum(row.status)}</Badge></td>
                          <td className="px-3.5 py-2.5 text-right font-mono font-semibold">{row._count}</td>
                          <td className="px-3.5 py-2.5 text-right">{fmtCurrency(Number(row._sum?.claimedAmount ?? 0))}</td>
                          <td className="px-3.5 py-2.5 text-right text-emerald-700 dark:text-emerald-400">{fmtCurrency(Number(row._sum?.approvedAmount ?? 0))}</td>
                        </motion.tr>
                      ))}
                      {claimBuckets.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-xs text-slate-400">No claims in selected range.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </Card>
            </Item>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Item>
              <Card className="p-4 space-y-3 h-full">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-emerald-600" /><h2 className="font-semibold">AR Aging Buckets</h2></div>
                  <Link to="/ar-ap" className="text-xs font-medium text-emerald-600 hover:underline inline-flex items-center gap-1">Open AR / AP Ledger <ArrowRight className="h-3.5 w-3.5" /></Link>
                </div>
                <div className="h-52 min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={arAging}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.25)" />
                      <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v: any) => fmtCurrency(Number(v))} />
                      <Bar dataKey="amount" name="Outstanding (৳)" fill="#059669" radius={[6, 6, 0, 0]} animationDuration={900} animationEasing="ease-out" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {arAging.map((b) => (
                    <div key={b.bucket} className="rounded-lg bg-slate-50 dark:bg-slate-900 p-2.5 border border-slate-200 dark:border-slate-800">
                      <p className="text-slate-500">{b.bucket}</p>
                      <p className="font-bold text-sm">{fmtCurrency(Number(b.amount))}</p>
                      <p className="text-[11px] text-slate-400">{fmtPlural(Number(b.count ?? 0), 'invoice')}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </Item>

            <Item>
              <Card className="p-4 space-y-3 h-full">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">Charge Capture Summary</h2>
                  <Badge tone="emerald">{fmtPlural(chargeCapture.reduce((s, c) => s + Number(c.count), 0), 'unit')}</Badge>
                </div>
                <div className="w-full overflow-x-auto hms-scroll">
                  <table className="w-full text-[13px] ">
                    <thead><tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"><th className="px-3.5 py-2.5 text-left">Service Category</th><th className="px-3.5 py-2.5 text-right">Units</th><th className="px-3.5 py-2.5 text-right">Captured Charges</th><th className="px-3.5 py-2.5 text-right">Share</th></tr></thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                      {chargeCapture.map((c, idx) => {
                        const sumCap = chargeCapture.reduce((s, x) => s + Number(x.amount), 0) || 1;
                        const pct = ((Number(c.amount) / sumCap) * 100).toFixed(1);
                        return (
                          <motion.tr key={c.category} variants={rowVariants} initial="hidden" animate="show" custom={idx} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                            <td className="px-3.5 py-2.5 font-medium">{fmtEnum(c.category)}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono">{c.count}</td>
                            <td className="px-3.5 py-2.5 text-right font-medium">{fmtCurrency(Number(c.amount))}</td>
                            <td className="px-3.5 py-2.5 text-right text-xs text-slate-500">{pct}%</td>
                          </motion.tr>
                        );
                      })}
                      {chargeCapture.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-xs text-slate-400">No charge capture items yet.</td></tr>}
                    </tbody>
                  </table>
                </div>
              </Card>
            </Item>
          </div>
        </>
      )}
    </Stagger>
  );
}
