import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ClipboardList,
  Clock,
  List,
  Paperclip,
  Pencil,
  Plus,
  Wallet,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui/Primitives';
import { KpiCard, buildSeriesFromDates } from '../../components/ui/KpiCard';
import { MasterColumn, MasterRowAction, MasterTable } from '../../components/ui/MasterTable';
import { QuickModal } from '../../components/ui/QuickModal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { fmtDateOnly, fmtEnum, fmtPlural, sortByNameAsc } from '../../lib/utils';
import { Item, Stagger } from "../../motion";

const LEAVE_TYPES = ['ANNUAL', 'SICK', 'EMERGENCY', 'MATERNITY', 'PATERNITY', 'UNPAID'];

const statusTone = (status: string) => {
  switch (String(status).toUpperCase()) {
    case 'APPROVED': return 'emerald';
    case 'REJECTED': return 'rose';
    case 'CANCELLED': return 'neutral';
    default: return 'amber';
  }
};

const typeTone = (type: string) => {
  switch (String(type).toUpperCase()) {
    case 'SICK': return 'rose';
    case 'MATERNITY':
    case 'PATERNITY': return 'indigo';
    case 'CASUAL': return 'teal';
    case 'UNPAID': return 'neutral';
    default: return 'blue';
  }
};

export function LeavesPage() {
  const qc = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState(today.slice(0, 7));

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState({
    employeeId: '',
    leaveType: 'ANNUAL',
    startDate: today,
    endDate: today,
    reason: '',
    attachment: '',
  });

  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [balanceTarget, setBalanceTarget] = useState<any | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery<any[]>({
    queryKey: ['leaves'],
    queryFn: () => apiFetch('/leaves'),
  });

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ['employees-min'],
    queryFn: async () => {
      const r = await apiFetch<any>('/employees?limit=500');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const departments = useMemo(() => {
    const names = new Set<string>();
    items.forEach((l) => {
      if (l.employee?.department?.name) names.add(l.employee.department.name);
    });
    return sortByNameAsc(Array.from(names));
  }, [items]);

  const sortedEmployees = useMemo(
    () => sortByNameAsc(employees, (e: any) => `${e.firstName ?? ''} ${e.lastName ?? ''}`.trim()),
    [employees],
  );

  const kpis = useMemo(() => {
    const pendingItems = items.filter((l) => l.status === 'PENDING');
    const approvedItems = items.filter((l) => l.status === 'APPROVED');
    const pending = pendingItems.length;
    const approved = approvedItems.length;
    const rejected = items.filter((l) => l.status === 'REJECTED').length;
    const conflicts = items.filter((l) => (l.shiftConflictCount ?? 0) > 0).length;
    const totalDays = items.reduce((s, l) => s + Number(l.days ?? 0), 0);
    const approvedDays = approvedItems.reduce((s, l) => s + Number(l.days ?? 0), 0);
    const approvedPct = items.length > 0 ? Math.round((approved / items.length) * 100) : 0;
    const requestSpark = buildSeriesFromDates(items, (l) => l.startDate);
    return {
      total: items.length,
      pending,
      approved,
      rejected,
      conflicts,
      totalDays,
      approvedDays,
      approvedPct,
      requestSpark,
    };
  }, [items]);

  const selectedEmpBalance = useMemo(() => {
    if (!form.employeeId) return [];
    const hit = items.find((l) => l.employeeId === form.employeeId && Array.isArray(l.balances) && l.balances.length > 0);
    return hit?.balances ?? [];
  }, [form.employeeId, items]);

  const calendarDays = useMemo(() => {
    const [yStr, mStr] = calendarMonth.split('-');
    const y = Number(yStr);
    const m = Number(mStr) - 1;
    const first = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0).getDate();
    const startPad = first.getDay();
    const cells: { day: number | null; dateStr: string; leaves: any[] }[] = [];
    for (let i = 0; i < startPad; i++) cells.push({ day: null, dateStr: '', leaves: [] });
    for (let d = 1; d <= lastDay; d++) {
      const dateObj = new Date(y, m, d);
      const ms = dateObj.setHours(12, 0, 0, 0);
      const dateStr = `${yStr}-${mStr}-${String(d).padStart(2, '0')}`;
      const leaves = items.filter((l) => {
        if (l.status === 'REJECTED' || l.status === 'CANCELLED') return false;
        const s = new Date(l.startDate).setHours(0, 0, 0, 0);
        const e = new Date(l.endDate).setHours(23, 59, 59, 999);
        return ms >= s && ms <= e;
      });
      cells.push({ day: d, dateStr, leaves });
    }
    return cells;
  }, [calendarMonth, items]);

  const saveMut = useMutation({
    mutationFn: () =>
      editing
        ? apiFetch(`/leaves/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              leaveType: form.leaveType,
              startDate: form.startDate,
              endDate: form.endDate,
              reason: form.reason,
              attachment: form.attachment || null,
            }),
          })
        : apiFetch('/leaves', {
            method: 'POST',
            body: JSON.stringify({
              ...form,
              attachment: form.attachment || undefined,
            }),
          }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setOpen(false);
      setEditing(null);
      if (res?.shiftConflictCount > 0) {
        toast.warning(`Leave saved with ${fmtPlural(res.shiftConflictCount, 'shift roster conflict')} flagged.`);
      } else {
        toast.success(editing ? 'Leave request updated.' : 'Leave request submitted.');
      }
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save leave request'),
  });

  const reviewMut = useMutation({
    mutationFn: ({ id, status, reviewNote }: { id: string; status: string; reviewNote: string }) =>
      apiFetch(`/leaves/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, reviewNote }),
      }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['leaves'] });
      setRejectTarget(null);
      setRejectReason('');
      toast.success(`Leave request ${fmtEnum(vars.status).toLowerCase()}.`);
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to review leave request'),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      employeeId: employees[0]?.id ?? '',
      leaveType: 'ANNUAL',
      startDate: today,
      endDate: today,
      reason: '',
      attachment: '',
    });
    setOpen(true);
  };

  const openEdit = (l: any) => {
    setEditing(l);
    setForm({
      employeeId: l.employeeId,
      leaveType: l.leaveType,
      startDate: new Date(l.startDate).toISOString().slice(0, 10),
      endDate: new Date(l.endDate).toISOString().slice(0, 10),
      reason: l.reason ?? '',
      attachment: l.attachment ?? '',
    });
    setOpen(true);
  };

  const columns: MasterColumn<any>[] = useMemo(() => [
    {
      id: 'employee',
      label: 'Employee',
      accessor: (r) => `${r.employee?.firstName ?? ''} ${r.employee?.lastName ?? ''}`.trim(),
      sortable: true,
      minWidth: 175,
      mobilePrimary: true,
      render: (r) => (
        <div className="leading-tight">
          <div className="font-medium text-slate-900 dark:text-slate-100">
            {r.employee?.firstName} {r.employee?.lastName}
          </div>
          {r.employee?.designation && (
            <div className="text-[11px] text-slate-500">{r.employee.designation}</div>
          )}
        </div>
      ),
    },
    {
      id: 'department',
      label: 'Department',
      accessor: (r) => r.employee?.department?.name ?? '—',
      sortable: true,
      filterType: 'select',
      filterOptions: departments.map((d) => ({ value: d, label: d })),
      minWidth: 130,
      render: (r) => <span className="text-xs text-slate-600 dark:text-slate-300">{r.employee?.department?.name ?? '—'}</span>,
    },
    {
      id: 'leaveType',
      label: 'Type',
      accessor: (r) => r.leaveType,
      sortable: true,
      filterType: 'select',
      filterOptions: sortByNameAsc(LEAVE_TYPES, fmtEnum).map((t) => ({ value: t, label: fmtEnum(t) })),
      render: (r) => <Badge tone={typeTone(r.leaveType)}>{fmtEnum(r.leaveType)}</Badge>,
    },
    {
      id: 'startDate',
      label: 'Dates',
      accessor: (r) => String(r.startDate ?? '').slice(0, 10),
      sortable: true,
      filterType: 'dateRange',
      minWidth: 135,
      mobileSecondary: true,
      render: (r) => (
        <div className="text-xs leading-tight whitespace-nowrap">
          <div>{fmtDateOnly(r.startDate)}</div>
          <div className="text-slate-400">– {fmtDateOnly(r.endDate)}</div>
        </div>
      ),
    },
    {
      id: 'days',
      label: 'Days',
      align: 'right',
      accessor: (r) => Number(r.days ?? 0),
      sortable: true,
      minWidth: 70,
      render: (r) => <span className="font-mono font-medium tabular-nums">{r.days}</span>,
    },
    {
        id: 'reason',
        label: 'Reason',
        defaultHidden: true,
        alwaysExport: true,
      accessor: (r) => r.reason ?? '',
      minWidth: 165,
      render: (r) => (
        <div className="max-w-[180px]">
          <div className="text-xs text-slate-700 dark:text-slate-300 truncate" title={r.reason}>
            {r.reason || '—'}
          </div>
          {r.attachment && (
            <div className="inline-flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5 truncate max-w-full">
              <Paperclip className="h-3 w-3 shrink-0" /> <span className="truncate">{r.attachment}</span>
            </div>
          )}
        </div>
      ),
    },
    {
        id: 'roster',
        label: 'Roster',
        defaultHidden: true,
        alwaysExport: true,
      accessor: (r) => (r.shiftConflictCount > 0 ? 'Conflict' : 'Clear'),
      sortable: true,
      render: (r) =>
        r.shiftConflictCount > 0 ? (
          <Badge tone="orange" className="gap-1">
            <AlertTriangle className="h-3 w-3" /> {fmtPlural(r.shiftConflictCount, 'Conflict')}
          </Badge>
        ) : (
          <Badge tone="emerald">Clear</Badge>
        ),
    },
    {
      id: 'status',
      label: 'Status',
      accessor: (r) => r.status,
      sortable: true,
      filterType: 'select',
      filterOptions: sortByNameAsc(['APPROVED', 'PENDING', 'REJECTED'], fmtEnum).map((st) => ({
        value: st,
        label: fmtEnum(st),
      })),
      render: (r) => <Badge tone={statusTone(r.status)}>{fmtEnum(r.status)}</Badge>,
    },
  ], [departments]);

  const rowActions: MasterRowAction<any>[] = [
    {
      id: 'balances',
      label: 'Leave Balances',
      icon: <Wallet className="h-3.5 w-3.5" />,
      onClick: (l) => setBalanceTarget(l),
    },
    {
      id: 'edit',
      label: 'Edit',
      icon: <Pencil className="h-3.5 w-3.5" />,
      hidden: (l) => l.status !== 'PENDING',
      onClick: openEdit,
    },
    {
      id: 'approve',
      label: 'Approve',
      icon: <CheckCircle2 className="h-3.5 w-3.5" />,
      variant: 'primary',
      hidden: (l) => l.status !== 'PENDING',
      onClick: (l) => reviewMut.mutate({ id: l.id, status: 'APPROVED', reviewNote: 'Approved by HR' }),
    },
    {
      id: 'reject',
      label: 'Reject',
      icon: <XCircle className="h-3.5 w-3.5" />,
      variant: 'danger',
      hidden: (l) => l.status !== 'PENDING',
      onClick: (l) => { setRejectTarget(l); setRejectReason(''); },
    },
  ];

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        eyebrow="Human Resources"
        title="Leave Requests"
        subtitle="Manage staff leave requests, check shift roster conflicts, inspect balances, and view the team calendar."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-0.5">
              <button
                type="button"
                onClick={() => setView('list')}
                className={`inline-flex items-center gap-1.5 rounded-md whitespace-nowrap shrink-0 px-3 py-1.5 text-xs font-medium transition ${
                  view === 'list' ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setView('calendar')}
                className={`inline-flex items-center gap-1.5 rounded-md whitespace-nowrap shrink-0 px-3 py-1.5 text-xs font-medium transition ${
                  view === 'calendar' ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                }`}
              >
                <CalendarIcon className="h-3.5 w-3.5" /> Team Calendar
              </button>
            </div>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Apply Leave
            </Button>
          </>
        }
      /></Item>

      {/* Pastel KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
        <Item><KpiCard
          tone="sky"
          title="Total Requests"
          value={kpis.total}
          icon={ClipboardList}
          sparkData={kpis.requestSpark}
          meta={`${fmtPlural(kpis.totalDays, 'day')} requested`}
          subtitle={fmtPlural(departments.length, 'department')}
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          tone="butter"
          title="Pending Review"
          value={kpis.pending}
          icon={Clock}
          subtitle="Awaiting HR decision"
          badge={
            kpis.pending > 0
              ? { tone: 'warning', label: 'Action Needed' }
              : { tone: 'ok', label: 'All Reviewed' }
          }
          trendIcon="activity"
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          tone="aqua"
          title="Approved"
          value={kpis.approved}
          icon={CheckCircle2}
          progress={kpis.approvedPct}
          progressLabel={`${kpis.approvedPct}% approval rate`}
          subtitle={`${fmtPlural(kpis.approvedDays, 'day')} granted`}
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          tone="lime"
          title="Rejected"
          value={kpis.rejected}
          icon={XCircle}
          subtitle={kpis.rejected > 0 ? 'Declined requests' : 'Zero rejections'}
          trendIcon="none"
          loading={isLoading}
        /></Item>
        <Item><KpiCard
          tone="butter"
          title="Shift Conflicts"
          value={kpis.conflicts}
          icon={AlertTriangle}
          subtitle="Overlaps scheduled roster"
          badge={
            kpis.conflicts > 0
              ? { tone: 'critical', label: `${kpis.conflicts} Conflict${kpis.conflicts === 1 ? '' : 's'}` }
              : { tone: 'ok', label: 'Roster Clear' }
          }
          trendIcon="none"
          loading={isLoading}
        /></Item>
      </div>

      <Item>{view === 'list' ? (
        <MasterTable
          tableId="leave-requests"
          persistInUrl={false}
          data={items}
          columns={columns}
          loading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          searchPlaceholder="Search staff, department, reason, type..."
          searchFields={(l) =>
            [l.employee?.firstName, l.employee?.lastName, l.employee?.employeeCode, l.employee?.department?.name, l.reason, l.leaveType]
              .filter(Boolean).join(' ')
          }
          rowActions={rowActions}
          pageSizeOptions={[15, 25, 50, 100]}
          defaultPageSize={15}
          initialSort={[{ id: 'startDate', dir: 'desc' }]}
          itemLabel={['request', 'requests']}
          exportFilename="evercare-leaves"
          emptyTitle="No leave requests found"
          emptyDescription="No leave requests match your active filters."
          drawerTitle={(l) => `${l.employee?.firstName ?? ''} ${l.employee?.lastName ?? ''} — ${fmtEnum(l.leaveType)}`}
          renderDrawer={(l, close) => (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {l.employee?.firstName} {l.employee?.lastName}
                  </p>
                  <p className="text-xs text-slate-500">{l.employee?.designation ?? 'Staff'} · {l.employee?.department?.name ?? 'General'}</p>
                </div>
                <Badge tone={statusTone(l.status)}>{fmtEnum(l.status)}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <p className="text-slate-500">Leave Type</p>
                  <div className="mt-1"><Badge tone={typeTone(l.leaveType)}>{fmtEnum(l.leaveType)}</Badge></div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
                  <p className="text-slate-500">Duration</p>
                  <p className="font-semibold mt-0.5">{fmtPlural(l.days, 'day')}</p>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 col-span-2">
                  <p className="text-slate-500">Dates</p>
                  <p className="font-semibold mt-0.5">{fmtDateOnly(l.startDate)} – {fmtDateOnly(l.endDate)}</p>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 mb-1">Reason</p>
                <p className="text-xs text-slate-700 dark:text-slate-300">{l.reason || '—'}</p>
                {l.attachment && (
                  <p className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 mt-1.5">
                    <Paperclip className="h-3.5 w-3.5" /> {l.attachment}
                  </p>
                )}
              </div>
              {l.shiftConflictCount > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{fmtPlural(l.shiftConflictCount, 'overlapping scheduled shift')} flagged on roster.</span>
                </div>
              )}
              {l.reviewNote && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
                  <strong>Review Note:</strong> {l.reviewNote}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                <Button variant="secondary" onClick={() => { close(); setBalanceTarget(l); }}>
                  <Wallet className="h-4 w-4" /> Balances
                </Button>
                {l.status === 'PENDING' && (
                  <>
                    <Button variant="secondary" onClick={() => { close(); openEdit(l); }}>
                      <Pencil className="h-4 w-4" /> Edit
                    </Button>
                    <Button onClick={() => { reviewMut.mutate({ id: l.id, status: 'APPROVED', reviewNote: 'Approved by HR' }); close(); }}>
                      <CheckCircle2 className="h-4 w-4" /> Approve
                    </Button>
                    <Button variant="danger" onClick={() => { close(); setRejectTarget(l); setRejectReason(''); }}>
                      <XCircle className="h-4 w-4" /> Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}
        />
      ) : (
        <Card className="p-4 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Team Leave Calendar</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Approved and pending leave overlays across the selected month.</p>
            </div>
            <Input
              type="month"
              value={calendarMonth}
              onChange={(e) => setCalendarMonth(e.target.value)}
              className="w-full sm:w-44"
            />
          </div>
          <div className="w-full overflow-x-auto hms-scroll">
            <div className="min-w-[640px] grid grid-cols-7 gap-px rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 text-xs">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="bg-slate-50 dark:bg-slate-900 px-2 py-1.5 font-semibold text-slate-500 dark:text-slate-400 text-center">
                  {d}
                </div>
              ))}
              {calendarDays.map((cell, idx) => (
                <div
                  key={idx}
                  className={`min-h-[84px] p-1.5 bg-white dark:bg-slate-950 ${cell.day === null ? 'opacity-40' : ''}`}
                >
                  {cell.day !== null && (
                    <>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">{cell.day}</div>
                      <div className="space-y-1">
                        {cell.leaves.slice(0, 3).map((lv: any) => (
                          <div
                            key={lv.id}
                            className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              lv.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                            title={`${lv.employee?.firstName} ${lv.employee?.lastName} (${fmtEnum(lv.leaveType)}) - ${fmtEnum(lv.status)}`}
                          >
                            {lv.employee?.firstName} · {fmtEnum(lv.leaveType)}
                          </div>
                        ))}
                        {cell.leaves.length > 3 && (
                          <div className="text-[10px] text-slate-500 font-medium">+{cell.leaves.length - 3} more</div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}</Item>

      {open && (
        <QuickModal title={editing ? 'Edit Pending Leave Request' : 'Apply Leave'} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            {!editing && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Employee</label>
                <SearchableSelect
                  required
                  value={form.employeeId}
                  onChange={(v) => setForm({ ...form, employeeId: v })}
                  placeholder="Select employee..."
                  searchPlaceholder="Search staff member..."
                  options={sortedEmployees.map((e: any) => ({
                    value: e.id,
                    label: `${e.firstName} ${e.lastName}`,
                    sublabel: e.department?.name || e.designation || 'General',
                  }))}
                />
              </div>
            )}

            {selectedEmpBalance.length > 0 && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5">
                <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-1">Current Year Leave Balances</div>
                <div className="flex flex-wrap gap-2 text-[11px] text-emerald-700 dark:text-emerald-200">
                  {selectedEmpBalance.map((b: any) => (
                    <span key={b.id} className="rounded bg-white/80 dark:bg-slate-900 px-2 py-0.5 border border-emerald-200 dark:border-emerald-800">
                      {fmtEnum(b.leaveType)}: <strong>{b.total - b.used}</strong> / {fmtPlural(b.total, 'day')} left
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Leave Type</label>
              <Select value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })}>
                {sortByNameAsc(LEAVE_TYPES, fmtEnum).map((t) => (
                  <option key={t} value={t}>{fmtEnum(t)}</option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Start Date</label><Input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">End Date</label><Input required type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Reason / Notes</label>
              <Textarea
                required
                rows={2}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="Provide reason for leave..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Medical Certificate / Attachment (optional)</label>
              <Input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setForm((prev) => ({ ...prev, attachment: f.name }));
                }}
              />
              {form.attachment && (
                <p className="text-[11px] text-emerald-700 mt-1 inline-flex items-center gap-1">
                  <Paperclip className="h-3 w-3" /> Attached: {form.attachment}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Submit Request'}
              </Button>
            </div>
          </form>
        </QuickModal>
      )}

      {rejectTarget && (
        <QuickModal title="Reject Leave Request" onClose={() => setRejectTarget(null)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              reviewMut.mutate({ id: rejectTarget.id, status: 'REJECTED', reviewNote: rejectReason.trim() || 'Rejected by HR' });
            }}
          >
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Provide a rejection reason for <strong>{rejectTarget.employee?.firstName} {rejectTarget.employee?.lastName}</strong> ({fmtEnum(rejectTarget.leaveType)}, {fmtDateOnly(rejectTarget.startDate)} – {fmtDateOnly(rejectTarget.endDate)}).
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Rejection Reason</label>
              <Textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Insufficient staffing coverage in Emergency Medicine on requested dates."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setRejectTarget(null)}>Cancel</Button>
              <Button type="submit" variant="danger" disabled={reviewMut.isPending}>Confirm Reject</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {balanceTarget && (
        <QuickModal title={`Leave Balances — ${balanceTarget.employee?.firstName} ${balanceTarget.employee?.lastName}`} onClose={() => setBalanceTarget(null)}>
          <div className="space-y-3">
            <div className="text-xs text-slate-500">{balanceTarget.employee?.department?.name ?? 'General'}</div>
            {(balanceTarget.balances ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No leave balance quotas initialized for the current year.</p>
            ) : (
              <div className="space-y-2">
                {(balanceTarget.balances ?? []).map((b: any) => {
                  const remaining = Math.max(0, b.total - b.used);
                  const pct = b.total > 0 ? Math.min(100, Math.round((b.used / b.total) * 100)) : 0;
                  return (
                    <div key={b.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium">{fmtEnum(b.leaveType)} Leave</span>
                        <span className="text-xs text-slate-500">
                          <strong className="text-emerald-600">{remaining}</strong> remaining · {b.used} used / {b.total} total
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-50 dark:bg-[#0F172A] overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {(balanceTarget.shiftConflicts ?? []).length > 0 && (
              <div className="rounded-xl border border-orange-200 dark:border-orange-900/60 bg-orange-50 dark:bg-orange-950/30 p-3 space-y-1.5">
                <div className="text-xs font-semibold text-orange-800 dark:text-orange-300 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Overlapping Scheduled Shifts
                </div>
                {balanceTarget.shiftConflicts.map((s: any) => (
                  <div key={s.id} className="text-xs text-orange-700 dark:text-orange-200">
                    {fmtDateOnly(s.date)} · {fmtEnum(s.shiftType)} ({s.startTime}–{s.endTime})
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end pt-1">
              <Button variant="secondary" onClick={() => setBalanceTarget(null)}>Close</Button>
            </div>
          </div>
        </QuickModal>
      )}
    </Stagger>
  );
}
