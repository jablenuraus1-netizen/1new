import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, CreditCard, FileDown, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, Select, TableSkeleton } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { QuickModal } from '../../components/ui/QuickModal';
import { downloadCsvFile, fmtCurrency, fmtDateOnly, fmtEnum, fmtPlural } from '../../lib/utils';
import { motion } from "framer-motion";
import { Item, Stagger, rowVariants } from "../../motion";

export function ArApPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'ar' | 'ap'>('all');
  const [arTarget, setArTarget] = useState<any | null>(null);
  const [arForm, setArForm] = useState({ amount: '', method: 'BANK_TRANSFER', reference: '' });
  const [apTarget, setApTarget] = useState<any | null>(null);
  const [apForm, setApForm] = useState({ amount: '', reference: '' });

  const { data, isLoading } = useQuery<any>({ queryKey: ['enterprise', 'ar-ap'], queryFn: () => apiFetch('/enterprise/ar-ap') });

  const receivables: any[] = data?.receivables ?? [];
  const payables: any[] = (data?.payables ?? []).filter((p: any) => p.status !== 'DRAFT' && p.status !== 'CANCELLED');

  const arMut = useMutation({
    mutationFn: () =>
      apiFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({ invoiceId: arTarget.id, amount: Number(arForm.amount), method: arForm.method, reference: arForm.reference || undefined }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enterprise', 'ar-ap'] });
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['payments'] });
      toast.success('Receivable payment recorded');
      setArTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const apMut = useMutation({
    mutationFn: () =>
      apiFetch('/enterprise/ar-ap/settle-payable', {
        method: 'POST',
        body: JSON.stringify({ poId: apTarget.id, amount: Number(apForm.amount), reference: apForm.reference || undefined }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['enterprise', 'ar-ap'] });
      toast.success('Vendor payable settled');
      setApTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const q = search.trim().toLowerCase();
  const filteredAr = useMemo(
    () => receivables.filter((r) => !q || `${r.invoiceCode} ${r.patientName ?? ''} ${r.patient?.firstName ?? ''} ${r.patient?.lastName ?? ''}`.toLowerCase().includes(q)),
    [receivables, q],
  );
  const filteredAp = useMemo(
    () => payables.filter((p) => !q || `${p.poNumber} ${p.supplierName ?? ''} ${p.supplier?.name ?? ''}`.toLowerCase().includes(q)),
    [payables, q],
  );

  const totalAr = receivables.reduce((s, r) => s + Number(r.balanceDue ?? Math.max(0, r.totalAmount - r.paidAmount)), 0);
  const totalAp = payables.reduce((s, p) => s + Number(p.balanceDue ?? Math.max(0, p.totalCost - (p.paidAmount ?? 0))), 0);
  const overdueAr = receivables.filter((r) => Number(r.daysOld ?? 0) > 30).length;

  const handleExport = () => {
    downloadCsvFile(
      'ar-ap-ledger.csv',
      ['Type', 'Reference', 'Party Name', 'Due Date', 'Aging', 'Total (৳)', 'Paid (৳)', 'Balance Due (৳)', 'Status'],
      [
        ...filteredAr.map((r) => ['AR', r.invoiceCode, r.patientName ?? `${r.patient?.firstName ?? ''} ${r.patient?.lastName ?? ''}`.trim(), fmtDateOnly(r.dueDate), `${r.agingBucket}d`, Number(r.totalAmount).toFixed(2), Number(r.paidAmount).toFixed(2), Number(r.balanceDue).toFixed(2), r.status]),
        ...filteredAp.map((p) => ['AP', p.poNumber, p.supplierName ?? p.supplier?.name ?? '', fmtDateOnly(p.dueDate), `${p.agingBucket}d`, Number(p.totalCost).toFixed(2), Number(p.paidAmount ?? 0).toFixed(2), Number(p.balanceDue).toFixed(2), p.payableStatus ?? p.status]),
      ],
    );
  };

  const agingTone = (b: string) => (b === '90+' ? 'rose' : b === '61-90' ? 'orange' : b === '31-60' ? 'amber' : 'emerald');

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        title="AR / AP Ledger"
        description="Open patient receivables and approved/received vendor payables (DRAFT POs excluded)."
        actions={<Button variant="secondary" onClick={handleExport}><FileDown className="h-4 w-4" /> Export CSV</Button>}
      /></Item>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title="Open Receivables (AR)"
          value={fmtCurrency(totalAr)}
          icon={ArrowDownLeft}
          tone="lime"
          loading={isLoading}
          subtitle={fmtPlural(receivables.length, 'invoice')}
          trendIcon="up"
          onClick={() => setTab('ar')}
        /></Item>
        <Item><KpiCard
          title="Open Payables (AP)"
          value={fmtCurrency(totalAp)}
          icon={ArrowUpRight}
          tone="butter"
          loading={isLoading}
          subtitle={fmtPlural(payables.length, 'approved/received PO', 'approved/received POs')}
          trendIcon="down"
          onClick={() => setTab('ap')}
        /></Item>
        <Item><KpiCard
          title="Net Working Position"
          value={fmtCurrency(totalAr - totalAp)}
          icon={CreditCard}
          tone="sky"
          loading={isLoading}
          subtitle="AR minus AP balance"
          badge={totalAr - totalAp >= 0 ? { tone: 'ok', label: 'Positive' } : { tone: 'warning', label: 'Deficit' }}
          trendIcon="none"
          onClick={() => setTab('all')}
        /></Item>
        <Item><KpiCard
          title="AR Over 30 Days"
          value={overdueAr}
          icon={AlertCircle}
          tone="aqua"
          loading={isLoading}
          subtitle="Aged invoices needing follow-up"
          badge={overdueAr > 0 ? { tone: 'warning', label: 'Aged' } : { tone: 'ok', label: 'Current' }}
          trendIcon="none"
          onClick={() => setTab('ar')}
        /></Item>
      </div>

      <Item><div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="overflow-x-auto max-w-full hms-scroll">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 p-1">
            {([
              ['all', 'All Ledger'],
              ['ar', `Receivables (${filteredAr.length})`],
              ['ap', `Payables (${filteredAp.length})`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 ${
                  tab === key
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, patient, supplier..." className="pl-8" />
        </div>
      </div></Item>

      <Item>{isLoading ? (
        <Card className="overflow-hidden"><TableSkeleton rows={5} cols={5} /></Card>
      ) : (
        <div className="space-y-4">
          {(tab === 'all' || tab === 'ar') && (
            <Card className="p-4 space-y-3">
              <div className="flex items-center gap-2"><h2 className="font-semibold">Accounts Receivable (Patients)</h2><Badge tone="emerald">{filteredAr.length}</Badge></div>
              <div className="w-full overflow-x-auto hms-scroll">
                <table className="w-full text-[13px] text-left">
                  <thead><tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/90 dark:bg-slate-900/80 whitespace-nowrap"><th className="px-3.5 py-2.5">Patient</th><th className="px-3.5 py-2.5">Due Date</th><th className="px-3.5 py-2.5">Aging</th><th className="px-3.5 py-2.5 text-right">Total</th><th className="px-3.5 py-2.5 text-right">Balance Due</th><th className="px-3.5 py-2.5">Status</th><th className="px-3.5 py-2.5 text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                    {filteredAr.map((r, _rowIdx: number) => (
                      <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={r.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-medium">{r.patientName ?? `${r.patient?.firstName ?? ''} ${r.patient?.lastName ?? ''}`}</td>
                        <td className="px-3.5 py-2.5 text-xs whitespace-nowrap">{fmtDateOnly(r.dueDate)}</td>
                        <td className="px-3.5 py-2.5"><Badge tone={agingTone(r.agingBucket)}>{r.agingBucket}d</Badge></td>
                        <td className="px-3.5 py-2.5 text-right">{fmtCurrency(Number(r.totalAmount))}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold text-rose-600">{fmtCurrency(Number(r.balanceDue))}</td>
                        <td className="px-3.5 py-2.5"><Badge tone={r.status === 'PARTIAL' ? 'amber' : 'rose'}>{fmtEnum(r.status)}</Badge></td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap"><Button size="sm" onClick={() => { setArTarget(r); setArForm({ amount: Number(r.balanceDue).toFixed(2), method: 'BANK_TRANSFER', reference: '' }); }}>Record Payment</Button></td>
                      </motion.tr>
                    ))}
                    {filteredAr.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-xs text-slate-400">No open receivables.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {(tab === 'all' || tab === 'ap') && (
            <Card className="p-4 space-y-3">
              <div className="flex items-center gap-2"><h2 className="font-semibold">Accounts Payable (Vendors)</h2><Badge tone="blue">{filteredAp.length}</Badge></div>
              <div className="w-full overflow-x-auto hms-scroll">
                <table className="w-full text-[13px] text-left">
                  <thead><tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/90 dark:bg-slate-900/80 whitespace-nowrap"><th className="px-3.5 py-2.5">Supplier</th><th className="px-3.5 py-2.5">PO Status</th><th className="px-3.5 py-2.5">Due Date</th><th className="px-3.5 py-2.5">Aging</th><th className="px-3.5 py-2.5 text-right">Total</th><th className="px-3.5 py-2.5 text-right">Balance Due</th><th className="px-3.5 py-2.5 text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                    {filteredAp.map((p, _rowIdx: number) => (
                      <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-medium">{p.supplierName ?? p.supplier?.name ?? '—'}</td>
                        <td className="px-3.5 py-2.5"><Badge tone={p.status === 'RECEIVED' ? 'emerald' : 'blue'}>{fmtEnum(p.status)}</Badge></td>
                        <td className="px-3.5 py-2.5 text-xs whitespace-nowrap">{fmtDateOnly(p.dueDate)}</td>
                        <td className="px-3.5 py-2.5"><Badge tone={agingTone(p.agingBucket)}>{p.agingBucket}d</Badge></td>
                        <td className="px-3.5 py-2.5 text-right">{fmtCurrency(Number(p.totalCost))}</td>
                        <td className={`px-3.5 py-2.5 text-right font-semibold ${Number(p.balanceDue) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{fmtCurrency(Number(p.balanceDue))}</td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          {Number(p.balanceDue) > 0 ? (
                            <Button variant="secondary" size="sm" onClick={() => { setApTarget(p); setApForm({ amount: Number(p.balanceDue).toFixed(2), reference: '' }); }}>Settle Payable</Button>
                          ) : (
                            <Badge tone="emerald">Settled</Badge>
                          )}
                        </td>
                      </motion.tr>
                    ))}
                    {filteredAp.length === 0 && <tr><td colSpan={7} className="py-6 text-center text-xs text-slate-400">No open approved/received payables.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}</Item>

      {arTarget && (
        <QuickModal title={`Record Receivable Payment — ${arTarget.invoiceCode}`} onClose={() => setArTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); arMut.mutate(); }}>
            <div className="text-xs text-slate-500">Patient: <strong>{arTarget.patientName}</strong> • Balance Due: <strong>{fmtCurrency(Number(arTarget.balanceDue))}</strong></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Amount (৳) *</label><Input required type="number" step="0.01" min={0.01} value={arForm.amount} onChange={(e) => setArForm({ ...arForm, amount: e.target.value })} /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Method</label><Select value={arForm.method} onChange={(e) => setArForm({ ...arForm, method: e.target.value })}><option value="BANK_TRANSFER">Bank Transfer</option><option value="CARD">Card</option><option value="CASH">Cash</option><option value="INSURANCE">Insurance</option></Select></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Reference</label><Input value={arForm.reference} onChange={(e) => setArForm({ ...arForm, reference: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={() => setArTarget(null)}>Cancel</Button><Button type="submit" disabled={arMut.isPending}>Save Payment</Button></div>
          </form>
        </QuickModal>
      )}

      {apTarget && (
        <QuickModal title={`Settle Vendor Payable — ${apTarget.poNumber}`} onClose={() => setApTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); apMut.mutate(); }}>
            <div className="text-xs text-slate-500">Supplier: <strong>{apTarget.supplierName}</strong> • Balance Due: <strong>{fmtCurrency(Number(apTarget.balanceDue))}</strong></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Settlement Amount (৳) *</label><Input required type="number" step="0.01" min={0.01} max={Number(apTarget.balanceDue)} value={apForm.amount} onChange={(e) => setApForm({ ...apForm, amount: e.target.value })} /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Payment Reference</label><Input value={apForm.reference} onChange={(e) => setApForm({ ...apForm, reference: e.target.value })} placeholder="WIRE-..." /></div>
            <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="secondary" onClick={() => setApTarget(null)}>Cancel</Button><Button type="submit" disabled={apMut.isPending}>Settle Payable</Button></div>
          </form>
        </QuickModal>
      )}
    </Stagger>
  );
}
