import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Baby, CalendarPlus, Plus, Search, Stethoscope } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, Select, TableSkeleton } from '../../components/ui/Primitives';
import { KpiCard, buildSeriesFromDates } from '../../components/ui/KpiCard';
import { QuickModal } from '../../components/ui/QuickModal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { fmtDateOnly, fmtEnum, sortByNameAsc } from '../../lib/utils';
import { motion } from "framer-motion";
import { Item, Stagger, rowVariants } from "../../motion";

function addDaysIso(dateStr: string, days: number): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const STATUS_TONE: Record<string, 'emerald' | 'blue' | 'amber' | 'rose' | 'neutral'> = {
  ACTIVE: 'blue',
  DELIVERED: 'emerald',
  HIGH_RISK: 'rose',
  CLOSED: 'neutral',
};

export function MaternityPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedPregId, setSelectedPregId] = useState<string>('ALL');
  const [openPreg, setOpenPreg] = useState(false);
  const [openVisit, setOpenVisit] = useState(false);
  const [deliveryTarget, setDeliveryTarget] = useState<any | null>(null);

  const defaultLmp = new Date(Date.now() - 150 * 86400000).toISOString().slice(0, 10);
  const [pregForm, setPregForm] = useState({
    patientId: '',
    lmpDate: defaultLmp,
    eddDate: addDaysIso(defaultLmp, 280),
    gravida: '1',
    para: '0',
    highRisk: false,
    riskFactors: '',
    ultrasoundLog: '',
  });

  const [visitForm, setVisitForm] = useState({
    pregnancyRecordId: '',
    gestationWeeks: '24',
    weightKg: '65',
    bloodPressure: '118/76',
    fetalHeartRate: '142',
    fundalHeightCm: '24',
    presentation: 'Cephalic',
    urineProtein: 'Negative',
    notes: '',
  });

  const [deliveryForm, setDeliveryForm] = useState({
    deliveryMode: 'Normal Vaginal Delivery',
    apgar1: '8',
    apgar5: '9',
    birthWeightKg: '3.2',
    deliveredAt: new Date().toISOString().slice(0, 10),
  });

  const { data, isLoading } = useQuery<{ pregnancies: any[]; visits: any[] }>({
    queryKey: ['specialty', 'maternity'],
    queryFn: () => apiFetch('/specialty/maternity'),
  });

  const pregnancies = data?.pregnancies ?? [];
  const visits = data?.visits ?? [];

  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ['patients-picker'],
    queryFn: async () => {
      const r = await apiFetch<any>('/patients?limit=100');
      return Array.isArray(r) ? r : r?.items ?? [];
    },
  });

  const filteredPreg = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pregnancies;
    return pregnancies.filter((p) =>
      [p.patientName, p.patientCode, p.riskFactors, p.ultrasoundLog, p.status].filter(Boolean).join(' ').toLowerCase().includes(q),
    );
  }, [pregnancies, search]);

  const filteredVisits = useMemo(() => {
    const list = selectedPregId === 'ALL' ? visits : visits.filter((v) => v.pregnancyRecordId === selectedPregId);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((v) =>
      [v.patientName, v.patientCode, v.presentation, v.notes].filter(Boolean).join(' ').toLowerCase().includes(q),
    );
  }, [visits, selectedPregId, search]);

  const patientOptions = useMemo(
    () =>
      sortByNameAsc(
        patients.map((p: any) => ({
          value: p.id,
          label: `${p.firstName} ${p.lastName}`,
          sublabel: [p.gender, p.phone].filter(Boolean).join(' · ') || 'Patient',
        })),
        (x) => x.label,
      ),
    [patients],
  );

  const pregnancyOptions = useMemo(
    () =>
      sortByNameAsc(
        pregnancies.map((p: any) => ({
          value: p.id,
          label: p.patientName,
          sublabel: `G${p.gravida}P${p.para} · ${p.gestationWeeksNow} wks`,
        })),
        (x) => x.label,
      ),
    [pregnancies],
  );

  const pregMut = useMutation({
    mutationFn: () => apiFetch('/specialty/maternity/pregnancies', { method: 'POST', body: JSON.stringify(pregForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['specialty', 'maternity'] });
      setOpenPreg(false);
      toast.success('Pregnancy record created with auto-calculated EDD.');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save pregnancy record'),
  });

  const visitMut = useMutation({
    mutationFn: () => apiFetch('/specialty/maternity/visits', { method: 'POST', body: JSON.stringify(visitForm) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['specialty', 'maternity'] });
      setOpenVisit(false);
      toast.success('Antenatal visit recorded.');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save antenatal visit'),
  });

  const deliveryMut = useMutation({
    mutationFn: () =>
      apiFetch(`/specialty/maternity/pregnancies/${deliveryTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...deliveryForm, status: 'DELIVERED' }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['specialty', 'maternity'] });
      setDeliveryTarget(null);
      toast.success('Delivery and APGAR scores saved.');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save delivery record'),
  });

  const selectedPreg = pregnancies.find((p) => p.id === selectedPregId) ?? null;

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        eyebrow="Specialty Care"
        title="Maternity / Antenatal Care"
        subtitle="Auto-calculated EDD from LMP (+280 days), high-risk flags, linked antenatal visits, ultrasound logs, and delivery APGAR records."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={pregnancies.length === 0}
              onClick={() => {
                setVisitForm({ ...visitForm, pregnancyRecordId: selectedPregId !== 'ALL' ? selectedPregId : pregnancies[0]?.id ?? '' });
                setOpenVisit(true);
              }}
              className="whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="h-4 w-4" /> Log Antenatal Visit
            </Button>
            <Button onClick={() => { setPregForm({ ...pregForm, patientId: patients[0]?.id ?? '' }); setOpenPreg(true); }} className="whitespace-nowrap shrink-0">
              <Plus className="h-4 w-4" /> New Pregnancy Record
            </Button>
          </div>
        }
      /></Item>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title="Total Pregnancies"
          value={pregnancies.length}
          icon={Baby}
          tone="sky"
          loading={isLoading}
          subtitle={`${pregnancies.filter((p) => p.status !== 'DELIVERED' && p.status !== 'CLOSED').length} active cases`}
          trendIcon="none"
        /></Item>
        <Item><KpiCard
          title="High-Risk Cases"
          value={pregnancies.filter((p) => p.highRisk).length}
          icon={AlertTriangle}
          tone="butter"
          loading={isLoading}
          subtitle="Close obstetric follow-up"
          badge={pregnancies.some((p) => p.highRisk) ? { tone: 'critical', label: 'High Risk' } : { tone: 'ok', label: 'Routine' }}
          trendIcon="activity"
        /></Item>
        <Item><KpiCard
          title="Antenatal Visits"
          value={visits.length}
          icon={Stethoscope}
          tone="aqua"
          loading={isLoading}
          subtitle="Logged clinical checkups"
          sparkData={buildSeriesFromDates(visits, (v: any) => v.visitDate ?? v.createdAt)}
          trendIcon="up"
        /></Item>
        <Item><KpiCard
          title="Delivered"
          value={pregnancies.filter((p) => p.status === 'DELIVERED').length}
          icon={CalendarPlus}
          tone="lime"
          loading={isLoading}
          subtitle="APGAR & birth recorded"
          progress={
            pregnancies.length > 0
              ? Math.round((pregnancies.filter((p) => p.status === 'DELIVERED').length / pregnancies.length) * 100)
              : 0
          }
          trendIcon="none"
        /></Item>
      </div>

      {/* Search */}
      <Item><Card className="p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] sm:max-w-sm">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patient, risk factors, ultrasound..." className="pl-9" />
        </div>
        {selectedPreg && (
          <div className="flex items-center gap-2 text-xs">
            <Badge tone="blue">Viewing visits for: {selectedPreg.patientName}</Badge>
            <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => setSelectedPregId('ALL')}>Show All Visits</Button>
          </div>
        )}
      </Card></Item>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Master: Pregnancy Records */}
        <Item className="xl:col-span-5"><Card className="xl:col-span-5 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-slate-50 dark:bg-[#0F172A]/70">
            <Baby className="h-4 w-4 text-emerald-600" />
            <h2 className="text-sm font-semibold">Pregnancy Registry ({filteredPreg.length})</h2>
          </div>
          {isLoading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[540px] overflow-y-auto hms-scroll overscroll-contain">
              {filteredPreg.map((p: any) => {
                const active = selectedPregId === p.id;
                const visitCount = visits.filter((v) => v.pregnancyRecordId === p.id).length;
                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPregId(active ? 'ALL' : p.id)}
                    className={`p-4 cursor-pointer transition ${active ? 'bg-teal-50/80 dark:bg-teal-950/35 ring-1 ring-inset ring-teal-500/40' : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/60'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{p.patientName}</div>
                        <div className="text-xs text-slate-500">G{p.gravida}P{p.para} · {visitCount} visit{visitCount === 1 ? '' : 's'}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge tone={STATUS_TONE[p.status] ?? 'neutral'}>{fmtEnum(p.status)}</Badge>
                        {p.highRisk && <Badge tone="rose"><AlertTriangle className="h-3 w-3 mr-1" /> High Risk</Badge>}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 mt-2.5 text-xs bg-slate-50 dark:bg-[#0F172A]/60 rounded-lg p-2">
                      <div><span className="text-slate-500 block text-[10px] uppercase">LMP</span><span className="font-medium">{fmtDateOnly(p.lmpDate)}</span></div>
                      <div><span className="text-slate-500 block text-[10px] uppercase">EDD</span><span className="font-medium text-emerald-700 dark:text-emerald-400">{fmtDateOnly(p.eddDate)}</span></div>
                      <div><span className="text-slate-500 block text-[10px] uppercase">Gestation</span><span className="font-semibold">{p.gestationWeeksNow} wks</span></div>
                    </div>
                    {p.riskFactors && <p className="text-xs text-rose-700 dark:text-rose-400 mt-2"><strong>Risk:</strong> {p.riskFactors}</p>}
                    {p.ultrasoundLog && <p className="text-xs text-slate-600 dark:text-slate-400 mt-1"><strong>Ultrasound:</strong> {p.ultrasoundLog}</p>}
                    {p.status === 'DELIVERED' ? (
                      <div className="mt-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1.5 text-xs text-emerald-800 dark:text-emerald-300">
                        <strong>{p.deliveryMode ?? 'Delivered'}</strong> · APGAR {p.apgar1 ?? '—'}/{p.apgar5 ?? '—'} · {p.birthWeightKg ? `${p.birthWeightKg} kg` : '—'}
                      </div>
                    ) : (
                      <div className="mt-2.5 flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="secondary"
                          className="px-2.5 py-1 text-xs"
                          onClick={() => { setDeliveryTarget(p); }}
                        >
                          Record Delivery / APGAR
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredPreg.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No pregnancy records found.</p>}
            </div>
          )}
        </Card></Item>

        {/* Detail: Antenatal Visits */}
        <Item className="xl:col-span-7"><Card className="xl:col-span-7 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-[#0F172A]/70">
            <div className="flex items-center gap-2">
              <Stethoscope className="h-4 w-4 text-emerald-600" />
              <h2 className="text-sm font-semibold">Antenatal Visits ({filteredVisits.length})</h2>
            </div>
            {selectedPreg && <span className="text-xs text-slate-500">Filtered to {selectedPreg.patientName}</span>}
          </div>
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full min-w-[640px] text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/90 dark:bg-slate-900/80 whitespace-nowrap">
                  <th className="px-3.5 py-2.5">Patient</th>
                  <th className="px-3.5 py-2.5">Date / GA</th>
                  <th className="px-3.5 py-2.5">Vitals / FHR</th>
                  <th className="px-3.5 py-2.5">Fundal / Pres.</th>
                  <th className="px-3.5 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredVisits.map((v: any, _rowIdx: number) => (
                  <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={v.id} className="align-top hover:bg-slate-100/80 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-2.5 leading-tight whitespace-nowrap">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{v.patientName}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] leading-tight whitespace-nowrap tabular-nums">
                      <div className="font-medium">{fmtDateOnly(v.visitDate)}</div>
                      <Badge tone="teal" className="mt-1 text-[10px] px-1.5 py-0">{v.gestationWeeks}w</Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] font-mono leading-tight whitespace-nowrap tabular-nums">
                      <div>BP {v.bloodPressure ?? '—'}</div>
                      <div className="text-slate-500">Wt {v.weightKg ?? '—'} kg</div>
                      <div className="text-emerald-700 dark:text-emerald-400">FHR {v.fetalHeartRate ?? '—'}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] leading-tight whitespace-nowrap tabular-nums">
                      <div>FH <strong>{v.fundalHeightCm ? `${v.fundalHeightCm} cm` : '—'}</strong></div>
                      <div className="text-slate-500">{v.presentation ?? 'Cephalic'}</div>
                      <div className="text-slate-500">Prot: {v.urineProtein ?? 'Neg'}</div>
                    </td>
                    <td className="px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed min-w-[180px]">
                      {v.notes || 'Routine antenatal assessment completed.'}
                    </td>
                  </motion.tr>
                ))}
                {filteredVisits.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-500">No antenatal visits logged yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card></Item>
      </div>

      {/* New Pregnancy Modal */}
      {openPreg && (
        <QuickModal title="New Pregnancy Record" onClose={() => setOpenPreg(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); pregMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Patient *</label>
              <SearchableSelect
                required
                value={pregForm.patientId}
                onChange={(val) => setPregForm({ ...pregForm, patientId: val })}
                options={patientOptions}
                placeholder="Select patient..."
                searchPlaceholder="Search patient name..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">LMP Date *</label>
                <Input
                  type="date"
                  required
                  value={pregForm.lmpDate}
                  onChange={(e) => {
                    const lmp = e.target.value;
                    setPregForm({ ...pregForm, lmpDate: lmp, eddDate: addDaysIso(lmp, 280) });
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Auto-Calculated EDD (+280d)</label>
                <Input type="date" value={pregForm.eddDate} onChange={(e) => setPregForm({ ...pregForm, eddDate: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Gravida (G)</label><Input type="number" min={1} value={pregForm.gravida} onChange={(e) => setPregForm({ ...pregForm, gravida: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Para (P)</label><Input type="number" min={0} value={pregForm.para} onChange={(e) => setPregForm({ ...pregForm, para: e.target.value })} /></div>
            </div>
            <label className="flex items-center gap-2 text-sm text-rose-700 dark:text-rose-400">
              <input type="checkbox" checked={pregForm.highRisk} onChange={(e) => setPregForm({ ...pregForm, highRisk: e.target.checked })} />
              Flag as High-Risk Pregnancy
            </label>
            {pregForm.highRisk && (
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Risk Factors</label><Input value={pregForm.riskFactors} onChange={(e) => setPregForm({ ...pregForm, riskFactors: e.target.value })} placeholder="e.g. Gestational diabetes, prior C-section" /></div>
            )}
            <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Ultrasound Log</label><Input value={pregForm.ultrasoundLog} onChange={(e) => setPregForm({ ...pregForm, ultrasoundLog: e.target.value })} placeholder="e.g. 20wk anomaly scan normal, anterior placenta" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpenPreg(false)}>Cancel</Button>
              <Button type="submit" disabled={pregMut.isPending}>Save Pregnancy</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {/* New Antenatal Visit Modal */}
      {openVisit && (
        <QuickModal title="Log Antenatal Visit" onClose={() => setOpenVisit(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); visitMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Patient / Pregnancy *</label>
              <SearchableSelect
                required
                value={visitForm.pregnancyRecordId}
                onChange={(val) => setVisitForm({ ...visitForm, pregnancyRecordId: val })}
                options={pregnancyOptions}
                placeholder="Select patient..."
                searchPlaceholder="Search patient name..."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Gestation (wks)</label><Input type="number" required value={visitForm.gestationWeeks} onChange={(e) => setVisitForm({ ...visitForm, gestationWeeks: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Fundal Ht (cm)</label><Input type="number" step="0.5" value={visitForm.fundalHeightCm} onChange={(e) => setVisitForm({ ...visitForm, fundalHeightCm: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Weight (kg)</label><Input type="number" step="0.1" value={visitForm.weightKg} onChange={(e) => setVisitForm({ ...visitForm, weightKg: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">BP (mmHg)</label><Input value={visitForm.bloodPressure} onChange={(e) => setVisitForm({ ...visitForm, bloodPressure: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">FHR (bpm)</label><Input type="number" value={visitForm.fetalHeartRate} onChange={(e) => setVisitForm({ ...visitForm, fetalHeartRate: e.target.value })} /></div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Presentation</label>
                <Select value={visitForm.presentation} onChange={(e) => setVisitForm({ ...visitForm, presentation: e.target.value })}>
                  <option>Breech</option>
                  <option>Cephalic</option>
                  <option>Oblique</option>
                  <option>Transverse</option>
                </Select>
              </div>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Urine Protein</label><Select value={visitForm.urineProtein} onChange={(e) => setVisitForm({ ...visitForm, urineProtein: e.target.value })}><option>1+</option><option>2+</option><option>3+</option><option>Negative</option><option>Trace</option></Select></div>
            <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Notes</label><Input value={visitForm.notes} onChange={(e) => setVisitForm({ ...visitForm, notes: e.target.value })} placeholder="Fetal movement, edema check, supplements..." /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpenVisit(false)}>Cancel</Button>
              <Button type="submit" disabled={visitMut.isPending}>Save Visit</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {/* Delivery & APGAR Modal */}
      {deliveryTarget && (
        <QuickModal title={`Delivery & APGAR · ${deliveryTarget.patientName}`} onClose={() => setDeliveryTarget(null)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); deliveryMut.mutate(); }}>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Delivery Mode</label>
              <Select value={deliveryForm.deliveryMode} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveryMode: e.target.value })}>
                <option>Assisted Vaginal (Vacuum/Forceps)</option>
                <option>Lower Segment Cesarean Section (LSCS)</option>
                <option>Normal Vaginal Delivery</option>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">APGAR (1 min)</label><Input type="number" min={0} max={10} value={deliveryForm.apgar1} onChange={(e) => setDeliveryForm({ ...deliveryForm, apgar1: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">APGAR (5 min)</label><Input type="number" min={0} max={10} value={deliveryForm.apgar5} onChange={(e) => setDeliveryForm({ ...deliveryForm, apgar5: e.target.value })} /></div>
              <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Birth Wt (kg)</label><Input type="number" step="0.05" value={deliveryForm.birthWeightKg} onChange={(e) => setDeliveryForm({ ...deliveryForm, birthWeightKg: e.target.value })} /></div>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Delivery Date</label><Input type="date" value={deliveryForm.deliveredAt} onChange={(e) => setDeliveryForm({ ...deliveryForm, deliveredAt: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setDeliveryTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={deliveryMut.isPending}>Save Delivery Record</Button>
            </div>
          </form>
        </QuickModal>
      )}
    </Stagger>
  );
}
