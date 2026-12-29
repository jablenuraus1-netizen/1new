import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRightLeft,
  BedDouble,
  CheckCircle2,
  Edit2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { fmtCurrency, fmtEnum, fmtPlural, sortByNameAsc } from '../../lib/utils';
import { Badge, Button, Card, CardGridSkeleton, Input, PageHeader, Select } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { ConfirmDialog, QuickModal } from '../../components/ui/QuickModal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { Item, Stagger, NumberTicker } from "../../motion";

const BED_STATUS_STYLE: Record<
  string,
  { card: string; dot: string; tone: 'emerald' | 'rose' | 'amber' | 'blue' | 'neutral'; neon: string }
> = {
  AVAILABLE: { card: 'bg-emerald-50/45 dark:bg-emerald-950/20', dot: 'bg-emerald-500', tone: 'emerald', neon: 'neon-tone-emerald' },
  OCCUPIED: { card: 'bg-rose-50/45 dark:bg-rose-950/20', dot: 'bg-rose-500', tone: 'rose', neon: 'neon-tone-rose' },
  CLEANING: { card: 'bg-amber-50/45 dark:bg-amber-950/20', dot: 'bg-amber-500', tone: 'amber', neon: 'neon-tone-amber' },
  RESERVED: { card: 'bg-sky-50/45 dark:bg-sky-950/20', dot: 'bg-cyan-500', tone: 'blue', neon: 'neon-tone-cyan' },
  MAINTENANCE: { card: 'bg-violet-50/45 dark:bg-violet-950/20', dot: 'bg-violet-500', tone: 'neutral', neon: 'neon-tone-violet' },
};

const formatFloor = (floor: string) => {
  const cleaned = String(floor ?? '').replace(/^floor\s+/i, '').trim();
  if (!cleaned) return 'Floor —';
  return /floor/i.test(cleaned) ? cleaned : `${cleaned} Floor`;
};

export function WardsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [wardFilter, setWardFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [wardModal, setWardModal] = useState(false);
  const [editingWard, setEditingWard] = useState<any | null>(null);
  const [deleteWardTarget, setDeleteWardTarget] = useState<any | null>(null);
  const [addBedWard, setAddBedWard] = useState<any | null>(null);
  const [newBedForm, setNewBedForm] = useState({ bedNumber: '', dailyRate: 150 });
  const [transferSource, setTransferSource] = useState<{ bed: any; wardName: string } | null>(null);
  const [transferForm, setTransferForm] = useState({ toBedId: '', reason: '' });

  const [form, setForm] = useState({ name: '', wardType: 'GENERAL', floor: '1st Floor', capacity: 10, dailyRate: 150, initialBeds: 4 });

  const { data: wards = [], isLoading } = useQuery<any[]>({
    queryKey: ['wards'],
    queryFn: () => apiFetch('/wards'),
  });

  const sortedWards = useMemo(() => sortByNameAsc(wards, (w: any) => w.name ?? ''), [wards]);
  const allBeds = useMemo(
    () => sortedWards.flatMap((w) => (w.beds ?? []).map((b: any) => ({ ...b, wardName: w.name, wardId: w.id }))),
    [sortedWards],
  );
  const availableBeds = useMemo(
    () => sortByNameAsc(allBeds.filter((b) => b.status === 'AVAILABLE'), (b: any) => `${b.wardName} ${b.bedNumber}`),
    [allBeds],
  );

  const kpis = useMemo(() => {
    const total = allBeds.length;
    const occupied = allBeds.filter((b) => b.status === 'OCCUPIED').length;
    const available = allBeds.filter((b) => b.status === 'AVAILABLE').length;
    const cleaning = allBeds.filter((b) => b.status === 'CLEANING').length;
    const reserved = allBeds.filter((b) => b.status === 'RESERVED').length;
    const maintenance = allBeds.filter((b) => b.status === 'MAINTENANCE').length;
    const rate = total > 0 ? Math.round((occupied / total) * 100) : 0;
    const availPct = total > 0 ? Math.round((available / total) * 100) : 0;
    return { total, occupied, available, cleaning, reserved, maintenance, rate, availPct };
  }, [allBeds]);

  const filteredWards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return wards
      .filter((w) => !wardFilter || w.id === wardFilter)
      .map((w) => {
        const beds = (w.beds ?? []).filter((b: any) => {
          if (statusFilter && b.status !== statusFilter) return false;
          if (!q) return true;
          const pt = b.activeAdmission?.patient;
          const hay = `${w.name} ${w.wardType} ${b.bedNumber} ${pt?.firstName ?? ''} ${pt?.lastName ?? ''} ${pt?.patientCode ?? ''}`.toLowerCase();
          return hay.includes(q);
        });
        return { ...w, filteredBeds: beds };
      })
      .filter((w) => {
        if (q || statusFilter) return w.filteredBeds.length > 0;
        return true;
      });
  }, [wards, wardFilter, statusFilter, search]);

  const saveWardMut = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        capacity: Number(form.capacity),
        dailyRate: Number(form.dailyRate),
        initialBeds: Number(form.initialBeds),
      };
      return editingWard
        ? apiFetch(`/wards/${editingWard.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/wards', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      setWardModal(false);
      setEditingWard(null);
      toast.success(editingWard ? 'Ward updated' : 'Ward created');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save ward'),
  });

  const deleteWardMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/wards/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      setDeleteWardTarget(null);
      toast.success('Ward deleted');
    },
    onError: (e: any) => toast.error(e?.message || 'Cannot delete ward'),
  });

  const addBedMut = useMutation({
    mutationFn: () =>
      apiFetch(`/wards/${addBedWard.id}/beds`, {
        method: 'POST',
        body: JSON.stringify({ bedNumber: newBedForm.bedNumber.trim() || undefined, dailyRate: Number(newBedForm.dailyRate) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      setAddBedWard(null);
      setNewBedForm({ bedNumber: '', dailyRate: 150 });
      toast.success('Bed added');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to add bed'),
  });

  const removeBedMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/wards/beds/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      toast.success('Bed removed');
    },
    onError: (e: any) => toast.error(e?.message || 'Cannot remove bed'),
  });

  const bedMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/wards/beds/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      toast.success('Bed status updated');
    },
    onError: (e: any) => toast.error(e?.message || 'Status update failed'),
  });

  const transferMut = useMutation({
    mutationFn: () =>
      apiFetch('/wards/beds/transfer', {
        method: 'POST',
        body: JSON.stringify({
          admissionId: transferSource!.bed.activeAdmission.id,
          toBedId: transferForm.toBedId,
          reason: transferForm.reason,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wards'] });
      qc.invalidateQueries({ queryKey: ['admissions'] });
      setTransferSource(null);
      setTransferForm({ toBedId: '', reason: '' });
      toast.success('Patient transferred to new bed');
    },
    onError: (e: any) => toast.error(e?.message || 'Transfer failed'),
  });

  const openAddWard = () => {
    setEditingWard(null);
    setForm({ name: '', wardType: 'GENERAL', floor: '1st Floor', capacity: 10, dailyRate: 150, initialBeds: 4 });
    setWardModal(true);
  };

  const openEditWard = (w: any) => {
    setEditingWard(w);
    setForm({ name: w.name, wardType: w.wardType, floor: formatFloor(w.floor), capacity: w.capacity, dailyRate: Number(w.dailyRate), initialBeds: 0 });
    setWardModal(true);
  };

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        title="Wards & Beds"
        description="Manage wards, beds, patient occupancy, real-time status updates, and bed transfers."
        actions={
          <Button type="button" onClick={openAddWard}>
            <Plus className="h-4 w-4" />
            Add Ward
          </Button>
        }
      /></Item>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 hms-kpi-grid">
        <Item><KpiCard
          title="Total Beds"
          value={kpis.total}
          icon={BedDouble}
          tone="sky"
          neon="cyan"
          loading={isLoading}
          subtitle={`Across ${fmtPlural(wards.length, 'ward', 'wards')}`}
          meta={kpis.reserved > 0 || kpis.maintenance > 0 ? `${kpis.reserved} reserved · ${kpis.maintenance} maintenance` : undefined}
          trendIcon="none"
          onClick={() => setStatusFilter('')}
        /></Item>
        <Item><KpiCard
          title="Occupied"
          value={kpis.occupied}
          icon={BedDouble}
          tone="butter"
          neon="rose"
          loading={isLoading}
          subtitle={`${kpis.rate}% of bed capacity`}
          progress={kpis.rate}
          badge={kpis.rate >= 90 ? { tone: 'critical', label: 'Near Full' } : kpis.rate >= 75 ? { tone: 'warning', label: 'High Load' } : undefined}
          trendIcon="activity"
          onClick={() => setStatusFilter('OCCUPIED')}
        /></Item>
        <Item><KpiCard
          title="Available"
          value={kpis.available}
          icon={CheckCircle2}
          tone="lime"
          neon="emerald"
          loading={isLoading}
          subtitle="Ready for admission"
          progress={kpis.availPct}
          badge={kpis.available > 0 ? { tone: 'ok', label: 'Open' } : { tone: 'critical', label: 'No Beds' }}
          trendIcon="none"
          onClick={() => setStatusFilter('AVAILABLE')}
        /></Item>
        <Item><KpiCard
          title="Cleaning"
          value={kpis.cleaning}
          icon={Sparkles}
          tone="aqua"
          neon="amber"
          loading={isLoading}
          subtitle="Turnover queue"
          badge={kpis.cleaning > 0 ? { tone: 'warning', label: 'Turnover' } : undefined}
          trendIcon="none"
          onClick={() => setStatusFilter('CLEANING')}
        /></Item>
        <Item><KpiCard
          title="Occupancy Rate"
          value={<NumberTicker value={Number(kpis.rate ?? 0)} suffix="%" />}
          icon={TrendingUp}
          tone="sky"
          neon="violet"
          loading={isLoading}
          subtitle={`${kpis.occupied} of ${kpis.total} beds filled`}
          progress={kpis.rate}
          trendIcon="up"
        /></Item>
      </div>

      {/* Filters & Color Legend */}
      <Item><Card className="p-4 space-y-3 neon-tone-cyan">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative lg:col-span-2 hms-search-full">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ward, bed #, patient name or code..."
              className="pl-9"
            />
          </div>
          <Select value={wardFilter} onChange={(e) => setWardFilter(e.target.value)}>
            <option value="">All Wards</option>
            {sortedWards.map((w: any) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Bed Statuses</option>
            {sortByNameAsc(Object.keys(BED_STATUS_STYLE), fmtEnum).map((st) => (
              <option key={st} value={st}>{fmtEnum(st)}</option>
            ))}
          </Select>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300 pt-1">
          <span className="font-semibold text-slate-500 uppercase">Legend:</span>
          {Object.entries(BED_STATUS_STYLE).map(([st, cfg]) => (
            <span key={st} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${cfg.dot}`} />
              {fmtEnum(st)}
            </span>
          ))}
        </div>
      </Card></Item>

      <Item>{isLoading ? (
        <CardGridSkeleton count={4} />
      ) : filteredWards.length === 0 ? (
        <Card className="p-6 text-sm text-slate-400 text-center">No wards or beds match your current filters.</Card>
      ) : (
        <div className="space-y-4">
          {filteredWards.map((w: any) => (
            <Card key={w.id} className="p-4 space-y-3 neon-tone-cyan">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <BedDouble className="h-5 w-5 text-emerald-600" />
                    {w.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {fmtEnum(w.wardType)} &middot; {formatFloor(w.floor)} &middot; {fmtCurrency(Number(w.dailyRate))}/day &middot; Capacity {w.capacity}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 hms-action-strip">
                  <Badge tone="blue">{w.filteredBeds.length} / {(w.beds ?? []).length} Beds</Badge>
                  <Button
                    type="button"
                    variant="secondary"
                    className="px-2.5 py-1 text-xs"
                    onClick={() => {
                      setAddBedWard(w);
                      setNewBedForm({ bedNumber: '', dailyRate: Number(w.dailyRate) });
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Bed
                  </Button>
                  <Button type="button" variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => openEditWard(w)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    className="px-2.5 py-1 text-xs border-rose-200 text-rose-700 hover:bg-rose-50"
                    onClick={() => setDeleteWardTarget(w)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </div>

              <div className="hms-bed-grid">
                {w.filteredBeds.map((b: any) => {
                  const cfg = BED_STATUS_STYLE[b.status] ?? BED_STATUS_STYLE.AVAILABLE;
                  const adm = b.activeAdmission;
                  const pt = adm?.patient;
                  return (
                    <div
                      key={b.id}
                      className={`border rounded-xl p-3 space-y-2 neon-panel neon-sheen ${cfg.neon} ${cfg.card}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">{b.bedNumber}</span>
                        <Badge tone={cfg.tone}>{fmtEnum(b.status)}</Badge>
                      </div>

                      {b.status === 'OCCUPIED' && adm && pt ? (
                        <div className="rounded bg-white/80 dark:bg-slate-900/70 p-2 text-xs space-y-0.5 border border-rose-100 dark:border-rose-900/50">
                          <button
                            type="button"
                            onClick={() => navigate(`/admissions?admissionId=${adm.id}`)}
                            className="font-semibold text-slate-900 dark:text-slate-100 hover:text-emerald-700 hover:underline text-left block truncate w-full"
                          >
                            {pt.firstName} {pt.lastName}
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(`/emr?patientId=${pt.id}`)}
                            className="text-[11px] font-medium text-emerald-700 hover:underline"
                          >
                            View Clinical Record
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 py-1">
                          {fmtCurrency(Number(b.dailyRate ?? w.dailyRate))}/day
                        </p>
                      )}

                      <div className="flex items-center gap-1">
                        <Select
                          value={b.status}
                          onChange={(e) => bedMut.mutate({ id: b.id, status: e.target.value })}
                          className="flex-1 text-xs py-1 px-2"
                        >
                          {sortByNameAsc(Object.keys(BED_STATUS_STYLE), fmtEnum).map((st) => (
                            <option key={st} value={st}>{fmtEnum(st)}</option>
                          ))}
                        </Select>
                        {b.status === 'OCCUPIED' && adm && (
                          <button
                            type="button"
                            title="Transfer patient to another bed"
                            onClick={() => {
                              setTransferSource({ bed: b, wardName: w.name });
                              setTransferForm({ toBedId: availableBeds[0]?.id ?? '', reason: '' });
                            }}
                            className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {b.status !== 'OCCUPIED' && (
                          <button
                            type="button"
                            title="Remove bed"
                            onClick={() => removeBedMut.mutate(b.id)}
                            className="p-1 rounded border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}</Item>

      {/* Add / Edit Ward Modal */}
      {wardModal && (
        <QuickModal title={editingWard ? 'Edit Ward' : 'Add Ward'} onClose={() => setWardModal(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveWardMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium mb-1">Ward Name</label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Cardiac Step-Down Unit" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Type</label>
                <Select value={form.wardType} onChange={(e) => setForm({ ...form, wardType: e.target.value })}>
                  {sortByNameAsc(['GENERAL', 'ICU', 'MATERNITY', 'PEDIATRIC', 'PRIVATE', 'SURGICAL'], fmtEnum).map((wt) => (
                    <option key={wt} value={wt}>{wt === 'ICU' ? 'ICU' : fmtEnum(wt)}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Floor</label>
                <Input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="3rd Floor" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Capacity</label>
                <Input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Daily Rate (৳)</label>
                <Input type="number" min={0} value={form.dailyRate} onChange={(e) => setForm({ ...form, dailyRate: Number(e.target.value) })} />
              </div>
              {!editingWard && (
                <div>
                  <label className="block text-xs font-medium mb-1">Initial Beds</label>
                  <Input type="number" min={0} max={20} value={form.initialBeds} onChange={(e) => setForm({ ...form, initialBeds: Number(e.target.value) })} />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setWardModal(false)}>Cancel</Button>
              <Button type="submit" disabled={saveWardMut.isPending}>{editingWard ? 'Save Changes' : 'Create Ward'}</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {/* Add Bed Modal */}
      {addBedWard && (
        <QuickModal title={`Add Bed — ${addBedWard.name}`} onClose={() => setAddBedWard(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); addBedMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium mb-1">Bed Number (optional auto-name)</label>
              <Input value={newBedForm.bedNumber} onChange={(e) => setNewBedForm({ ...newBedForm, bedNumber: e.target.value })} placeholder="e.g. B-16" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Daily Rate (৳)</label>
              <Input type="number" min={0} value={newBedForm.dailyRate} onChange={(e) => setNewBedForm({ ...newBedForm, dailyRate: Number(e.target.value) })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setAddBedWard(null)}>Cancel</Button>
              <Button type="submit" disabled={addBedMut.isPending}>Add Bed</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {/* Bed Transfer Modal */}
      {transferSource && (
        <QuickModal title={`Transfer Bed — ${transferSource.bed.activeAdmission?.patient?.firstName ?? ''} (${transferSource.bed.bedNumber})`} onClose={() => setTransferSource(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); transferMut.mutate(); }}>
            <p className="text-xs text-slate-500">
              Current bed <strong>{transferSource.wardName} / {transferSource.bed.bedNumber}</strong> will be marked <strong>Cleaning</strong> after transfer.
            </p>
            <div>
              <label className="block text-xs font-medium mb-1">Destination Available Bed</label>
              <SearchableSelect
                required
                value={transferForm.toBedId}
                onChange={(v) => setTransferForm({ ...transferForm, toBedId: v })}
                placeholder="Select available bed..."
                searchPlaceholder="Search ward or bed..."
                options={availableBeds.map((ab: any) => ({
                  value: ab.id,
                  label: `${ab.wardName} — ${ab.bedNumber}`,
                  sublabel: `${fmtCurrency(Number(ab.dailyRate))}/day`,
                }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Reason for Transfer</label>
              <Input value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} placeholder="Step-down from ICU, isolation, patient preference..." />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setTransferSource(null)}>Cancel</Button>
              <Button type="submit" disabled={transferMut.isPending || !transferForm.toBedId}>Confirm Transfer</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {/* Delete Ward Confirmation */}
      {deleteWardTarget && (
        <ConfirmDialog
          open
          title="Delete Ward"
          message={
            <>
              Delete <strong>{deleteWardTarget.name}</strong>? Wards with active or historical admissions cannot be deleted.
            </>
          }
          confirmLabel="Delete Ward"
          variant="danger"
          loading={deleteWardMut.isPending}
          onConfirm={() => deleteWardMut.mutate(deleteWardTarget.id)}
          onCancel={() => setDeleteWardTarget(null)}
        />
      )}
    </Stagger>
  );
}
