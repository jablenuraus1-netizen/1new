import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  GitMerge,
  History,
  Search,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, TableSkeleton } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { QuickModal } from '../../components/ui/QuickModal';
import { fmtDateTime, fmtEnum } from '../../lib/utils';
import { motion } from "framer-motion";
import { Item, Stagger, rowVariants } from "../../motion";

const STATUS_TONE: Record<string, 'amber' | 'emerald' | 'neutral'> = {
  PENDING: 'amber',
  MERGED: 'emerald',
  DISMISSED: 'neutral',
};

const MATCH_TONE: Record<string, 'emerald' | 'amber' | 'neutral'> = {
  MATCH: 'emerald',
  PARTIAL: 'amber',
  DIFF: 'neutral',
};

export function MpiPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'candidates' | 'audit'>('candidates');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selected, setSelected] = useState<any | null>(null);
  const [survivorId, setSurvivorId] = useState<string>('');
  const [decisionNote, setDecisionNote] = useState('');

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: ['enterprise', 'mpi'],
    queryFn: () => apiFetch('/enterprise/mpi'),
  });

  const candidates: any[] = data?.candidates ?? [];
  const auditTrail: any[] = data?.auditTrail ?? [];
  const summary = data?.summary ?? {};

  const invalidate = () => qc.invalidateQueries({ queryKey: ['enterprise', 'mpi'] });

  const mergeMut = useMutation({
    mutationFn: ({ id, chosenSurvivorId, note }: { id: string; chosenSurvivorId: string; note: string }) =>
      apiFetch(`/enterprise/mpi/${id}/merge`, {
        method: 'POST',
        body: JSON.stringify({ survivorId: chosenSurvivorId, note }),
      }),
    onSuccess: (res: any) => {
      invalidate();
      setSelected(null);
      toast.success(`Merged ${res?.duplicateCode ?? 'duplicate'} into master ${res?.survivorCode ?? 'record'}.`);
    },
    onError: (e: any) => toast.error(e?.message || 'Merge failed'),
  });

  const dismissMut = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      apiFetch(`/enterprise/mpi/${id}/dismiss`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      }),
    onSuccess: () => {
      invalidate();
      setSelected(null);
      toast.success('Candidate pair dismissed as distinct patients.');
    },
    onError: (e: any) => toast.error(e?.message || 'Dismiss failed'),
  });

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (!q) return true;
      return [
        c.caseCode,
        c.patientA?.fullName,
        c.patientA?.patientCode,
        c.patientA?.phone,
        c.patientB?.fullName,
        c.patientB?.patientCode,
        c.patientB?.phone,
      ].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [candidates, search, statusFilter]);

  const openCompare = (c: any) => {
    setSelected(c);
    setSurvivorId(c.patientA.id);
    setDecisionNote('');
  };

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        eyebrow="Identity Governance"
        title="Master Patient Index (MPI)"
        subtitle="Duplicate identity candidate matching, side-by-side demographic comparison, safe non-destructive merge workflow, and merge audit trail."
      /></Item>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title="Pending Review"
          value={summary.pending ?? 0}
          icon={AlertTriangle}
          tone="butter"
          subtitle={`Of ${summary.totalCandidates ?? 0} candidate ${summary.totalCandidates === 1 ? 'pair' : 'pairs'}`}
          badge={
            (summary.pending ?? 0) > 0
              ? { tone: 'warning', label: 'Review' }
              : { tone: 'ok', label: 'Clear' }
          }
          onClick={() => { setTab('candidates'); setStatusFilter('PENDING'); }}
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          title="High Confidence (≥80%)"
          value={summary.highConfidence ?? 0}
          icon={UserCheck}
          tone="sky"
          subtitle="Priority steward review"
          onClick={() => { setTab('candidates'); setStatusFilter('ALL'); }}
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          title="Safely Merged"
          value={summary.merged ?? 0}
          icon={GitMerge}
          tone="aqua"
          subtitle="Linked with no silent deletes"
          onClick={() => { setTab('candidates'); setStatusFilter('MERGED'); }}
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          title="Dismissed Pairs"
          value={summary.dismissed ?? 0}
          icon={XCircle}
          tone="lime"
          subtitle="Confirmed distinct patients"
          onClick={() => { setTab('candidates'); setStatusFilter('DISMISSED'); }}
          loading={isLoading}
        /></Item>
      </div>

      {/* Tabs & Filters */}
      <Item><div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex max-w-full overflow-x-auto hms-scroll items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('candidates')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 ${
              tab === 'candidates' ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Duplicate Candidates ({candidates.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 ${
              tab === 'audit' ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Merge Audit Trail ({auditTrail.length})
          </button>
        </div>

        {tab === 'candidates' && (
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-52">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, MRN, phone..."
                className="pl-8 py-1.5 text-xs"
              />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full sm:w-32 py-1.5 text-xs">
              <option value="ALL">All Statuses</option>
              <option value="DISMISSED">Dismissed</option>
              <option value="MERGED">Merged</option>
              <option value="PENDING">Pending</option>
            </Select>
          </div>
        )}
      </div></Item>

      <Item>{isError ? (
        <ErrorState
          title="Unable to load MPI candidates"
          message="The identity matching queue could not be retrieved."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card className="overflow-hidden"><TableSkeleton rows={5} cols={5} /></Card>
      ) : tab === 'candidates' ? (
        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px] ">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-xs text-slate-500 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Case</th>
                  <th className="px-3 py-3 text-left font-medium">Record A</th>
                  <th className="px-3 py-3 text-left font-medium">Record B</th>
                  <th className="px-3 py-3 text-left font-medium">Confidence Score</th>
                  <th className="px-3 py-3 text-left font-medium">Matched Fields</th>
                  <th className="px-3 py-3 text-left font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-0">
                      <EmptyState
                        icon={UserCheck}
                        title="No duplicate patient candidates match your filters"
                        description="Adjust the status filter or search terms to review historical or pending identity pairs."
                      />
                    </td>
                  </tr>
                ) : filteredCandidates.map((c, _rowIdx: number) => (
                  <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={c.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 whitespace-nowrap font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {c.caseCode}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{c.patientA.fullName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">DOB {c.patientA.dateOfBirth}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{c.patientB.fullName}</p>
                      <p className="text-xs text-slate-500 tabular-nums">DOB {c.patientB.dateOfBirth}</p>
                    </td>
                    <td className="px-3 py-3 min-w-[130px]">
                      <div className="flex items-center justify-between text-xs tabular-nums mb-1">
                        <span className={`font-semibold ${c.confidencePct >= 80 ? 'text-rose-600' : c.confidencePct >= 65 ? 'text-amber-600' : 'text-slate-600'}`}>
                          {c.confidencePct}%
                        </span>
                        <span className="text-slate-400">{c.confidencePct >= 80 ? 'High' : c.confidencePct >= 65 ? 'Medium' : 'Low'}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-50 dark:bg-[#0F172A] overflow-hidden">
                        <div
                          className={c.confidencePct >= 80 ? 'bg-rose-500 h-full' : c.confidencePct >= 65 ? 'bg-amber-500 h-full' : 'bg-slate-400 h-full'}
                          style={{ width: `${Math.min(100, c.confidencePct)}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {(c.matchedFields ?? []).length > 0 ? c.matchedFields.join(', ') : 'Partial demographic'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge tone={STATUS_TONE[c.status] ?? 'amber'}>{fmtEnum(c.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Button
                        variant={c.status === 'PENDING' ? 'primary' : 'secondary'}
                        onClick={() => openCompare(c)}
                        className="text-xs px-2.5 py-1 whitespace-nowrap shrink-0"
                      >
                        {c.status === 'PENDING' ? 'Compare' : 'View'}
                      </Button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px] ">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-xs text-slate-500 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Case &amp; Action</th>
                  <th className="px-3 py-3 text-left font-medium">Master / Record A</th>
                  <th className="px-3 py-3 text-left font-medium">Archived / Record B</th>
                  <th className="px-3 py-3 text-left font-medium">Reviewer &amp; Time</th>
                  <th className="px-4 py-3 text-left font-medium">Decision Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {auditTrail.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-0">
                      <EmptyState
                        icon={History}
                        title="No merge or dismissal decisions recorded yet"
                        description="Completed non-destructive patient merges and dismissals will appear here for compliance auditing."
                      />
                    </td>
                  </tr>
                ) : auditTrail.map((entry, _rowIdx: number) => (
                  <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={entry.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <History className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">{entry.caseCode}</span>
                        <Badge tone={entry.action === 'MERGED' ? 'emerald' : 'neutral'}>{fmtEnum(entry.action)}</Badge>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{entry.survivorName}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{entry.duplicateName}</p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs">
                      <p className="text-slate-800 dark:text-slate-200">{entry.performedBy}</p>
                      <p className="text-slate-500 tabular-nums">{fmtDateTime(entry.performedAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{entry.note}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}</Item>

      {/* Side-by-Side Comparison & Safe Merge Modal */}
      {selected && (
        <QuickModal title={`Identity Comparison — ${selected.caseCode} (${selected.confidencePct}% match)`} onClose={() => setSelected(null)} size="lg">
          <div className="space-y-4 text-sm">
            {selected.status === 'PENDING' && (
              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                Select which patient record should remain the <strong>Master Record</strong>. Merging is non-destructive: the secondary record is archived and linked to the surviving master record, never silently deleted.
              </div>
            )}

            <div className="w-full overflow-x-auto hms-scroll border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-[13px] ">
                <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-slate-500 whitespace-nowrap">
                  <tr>
                    <th className="px-3.5 py-2.5 text-left font-medium w-32">Field</th>
                    <th className="px-3.5 py-2.5 text-left font-medium">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-900 dark:text-slate-100">
                        {selected.status === 'PENDING' && (
                          <input
                            type="radio"
                            name="survivor"
                            checked={survivorId === selected.patientA.id}
                            onChange={() => setSurvivorId(selected.patientA.id)}
                          />
                        )}
                        <span>{selected.patientA.fullName} (Master A)</span>
                      </label>
                    </th>
                    <th className="px-3.5 py-2.5 text-left font-medium">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-900 dark:text-slate-100">
                        {selected.status === 'PENDING' && (
                          <input
                            type="radio"
                            name="survivor"
                            checked={survivorId === selected.patientB.id}
                            onChange={() => setSurvivorId(selected.patientB.id)}
                          />
                        )}
                        <span>{selected.patientB.fullName} (Candidate B)</span>
                      </label>
                    </th>
                    <th className="px-3.5 py-2.5 text-left font-medium w-24">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(selected.fieldComparisons ?? []).map((row: any, _rowIdx: number) => (
                    <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={row.field}>
                      <td className="px-3.5 py-2.5 font-medium text-slate-500">{row.field}</td>
                      <td className="px-3.5 py-2.5 text-slate-900 dark:text-slate-100 tabular-nums">{row.valueA}</td>
                      <td className="px-3.5 py-2.5 text-slate-900 dark:text-slate-100 tabular-nums">{row.valueB}</td>
                      <td className="px-3.5 py-2.5">
                        <Badge tone={MATCH_TONE[row.match] ?? 'neutral'}>{fmtEnum(row.match)}</Badge>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selected.status === 'PENDING' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Steward Verification Note</label>
                  <Input
                    value={decisionNote}
                    onChange={(e) => setDecisionNote(e.target.value)}
                    placeholder="Record verification evidence (e.g., ID check, phone confirmation)..."
                  />
                </div>
                <div className="flex flex-wrap justify-between items-center gap-2 pt-2">
                  <Button
                    variant="secondary"
                    disabled={dismissMut.isPending}
                    onClick={() => dismissMut.mutate({ id: selected.id, note: decisionNote })}
                    className="whitespace-nowrap shrink-0"
                  >
                    <XCircle className="h-4 w-4" /> Dismiss as Distinct
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="secondary" onClick={() => setSelected(null)}>Cancel</Button>
                    <Button
                      disabled={mergeMut.isPending}
                      onClick={() => mergeMut.mutate({ id: selected.id, chosenSurvivorId: survivorId, note: decisionNote })}
                      className="whitespace-nowrap shrink-0"
                    >
                      <GitMerge className="h-4 w-4" /> {mergeMut.isPending ? 'Merging...' : 'Confirm Safe Merge'}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  <span>{selected.decisionNote ?? `Reviewed by ${selected.reviewedBy ?? 'MPI Steward'}`}</span>
                </div>
                <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
              </div>
            )}
          </div>
        </QuickModal>
      )}
    </Stagger>
  );
}
