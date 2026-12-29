import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Activity,
  BedDouble,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartPulse,
  MessageSquarePlus,
  Pill,
  Plus,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { fmtDateOnly, fmtDateTime, fmtEnum, sortByNameAsc } from '../../lib/utils';
import { Badge, Button, Card, Input, Select, Skeleton, Textarea } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { QuickModal } from '../../components/ui/QuickModal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { Avatar } from '../../components/ui/Avatar';
import { useLanguage } from '../../i18n/LanguageContext';
import { Item, Stagger } from "../../motion";

function acuityTone(acuity: string | null | undefined) {
  switch (String(acuity ?? '').toUpperCase()) {
    case 'CRITICAL': return 'rose' as const;
    case 'HIGH': return 'amber' as const;
    case 'MODERATE': return 'blue' as const;
    case 'STABLE': return 'emerald' as const;
    default: return 'neutral' as const;
  }
}

export function NursePortalPage() {
  const qc = useQueryClient();
  const { t, tn, isBn } = useLanguage();
  const [selectedNurseId, setSelectedNurseId] = useState('');
  const [wardFilter, setWardFilter] = useState<string>('ALL');
  const [occupiedOnly, setOccupiedOnly] = useState(false);

  // Quick Modals
  const [vitalsOpen, setVitalsOpen] = useState(false);
  const [sbarOpen, setSbarOpen] = useState(false);
  const [carePlanOpen, setCarePlanOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [vitalsForm, setVitalsForm] = useState({
    patientId: '',
    temperatureC: '37.0',
    heartRate: '78',
    bpSystolic: '120',
    bpDiastolic: '80',
    respRate: '16',
    spo2: '98',
  });
  const [sbarForm, setSbarForm] = useState({
    shift: 'Morning → Evening',
    patientId: '',
    patientLabel: '',
    situation: '',
    background: '',
    assessment: '',
    recommendation: '',
  });
  const [careForm, setCareForm] = useState({ patientId: '', plan: '' });
  const [leaveForm, setLeaveForm] = useState({
    leaveType: 'ANNUAL',
    startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    reason: '',
  });

  const { data, isLoading, error } = useQuery<any>({
    queryKey: ['portal-nurse', selectedNurseId],
    queryFn: () => apiFetch(`/portals/nurse${selectedNurseId ? `?nurseId=${encodeURIComponent(selectedNurseId)}` : ''}`),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['portal-nurse'] });

  const vitalsMut = useMutation({
    mutationFn: () => apiFetch('/portals/nurse/vitals', { method: 'POST', body: JSON.stringify(vitalsForm) }),
    onSuccess: () => {
      toast.success(isBn ? 'ভাইটালস রেকর্ড এবং শয্যার তীব্রতা হালনাগাদ হয়েছে' : 'Vitals recorded and bed acuity updated');
      setVitalsOpen(false);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const marAdminMut = useMutation({
    mutationFn: (payload: { patientId: string; medication: string; dose: string; route?: string; frequency?: string; status: string }) =>
      apiFetch('/portals/nurse/mar', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.status === 'GIVEN'
          ? (isBn ? 'ওষুধ প্রয়োগ রেকর্ড করা হয়েছে' : 'Medication administered and charted')
          : (isBn ? 'ডোজ স্থগিত হিসেবে চিহ্নিত হয়েছে' : 'Dose marked Held'),
      );
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const marStatusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/portals/nurse/mar/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      toast.success(isBn ? 'MAR অবস্থা হালনাগাদ হয়েছে' : 'MAR status updated');
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const carePlanToggleMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/portals/nurse/care-plans/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => {
      toast.success(isBn ? 'পরিচর্যা পরিকল্পনা হালনাগাদ হয়েছে' : 'Care plan updated');
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const createCarePlanMut = useMutation({
    mutationFn: () => apiFetch('/portals/nurse/care-plans', { method: 'POST', body: JSON.stringify(careForm) }),
    onSuccess: () => {
      toast.success(isBn ? 'নার্সিং পরিচর্যা পরিকল্পনা যোগ হয়েছে' : 'Nursing care plan added');
      setCarePlanOpen(false);
      setCareForm((f) => ({ ...f, plan: '' }));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const sbarMut = useMutation({
    mutationFn: () => apiFetch('/portals/nurse/handover', { method: 'POST', body: JSON.stringify(sbarForm) }),
    onSuccess: () => {
      toast.success(isBn ? 'SBAR হস্তান্তর নোট সংরক্ষিত হয়েছে' : 'SBAR handover logged');
      setSbarOpen(false);
      setSbarForm((f) => ({ ...f, situation: '', background: '', assessment: '', recommendation: '' }));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const leaveMut = useMutation({
    mutationFn: () =>
      apiFetch('/portals/leave-request', {
        method: 'POST',
        body: JSON.stringify({ employeeId: data?.profile?.leaveEmployeeId, ...leaveForm }),
      }),
    onSuccess: () => {
      toast.success(isBn ? 'ছুটির আবেদন জমা হয়েছে' : 'Leave request submitted');
      setLeaveOpen(false);
      setLeaveForm((f) => ({ ...f, reason: '' }));
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const visibleBeds = useMemo(() => {
    const wards = data?.wards ?? [];
    return wards
      .filter((w: any) => wardFilter === 'ALL' || w.id === wardFilter)
      .flatMap((w: any) => w.beds ?? [])
      .filter((b: any) => (!occupiedOnly ? true : b.status === 'OCCUPIED'));
  }, [data?.wards, wardFilter, occupiedOnly]);

  const openVitalsModal = (patientId?: string) => {
    setVitalsForm({
      patientId: patientId || data?.patientOptions?.[0]?.id || '',
      temperatureC: '37.0',
      heartRate: '78',
      bpSystolic: '120',
      bpDiastolic: '80',
      respRate: '16',
      spo2: '98',
    });
    setVitalsOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-6 text-center space-y-2">
        <p className="text-sm font-medium text-rose-600">Unable to load Nurse Portal.</p>
        <p className="text-xs text-slate-500">{error instanceof Error ? error.message : 'Check role permissions.'}</p>
      </Card>
    );
  }

  const profile = data.profile;

  return (
    <Stagger className="space-y-5">
      {/* Nurse Profile Header */}
      <Item><Card className="p-5">
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <Avatar
                src={profile.avatarUrl}
                name={`${profile.firstName} ${profile.lastName}`}
                size="xl"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 break-words">
                    {profile.firstName} {profile.lastName}
                  </h1>
                  <Badge tone="teal">Nursing Station Portal</Badge>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                  {profile.designation} · {profile.department}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {profile.specialization} {profile.licenseNumber ? `· ${profile.licenseNumber}` : ''}
                </p>
              </div>
            </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
            {data.isAdminPreview && data.nurseOptions?.length > 0 && (
              <Select
                aria-label="Preview Nurse Profile"
                className="w-full sm:w-56 text-xs"
                value={selectedNurseId || profile.id}
                onChange={(e) => setSelectedNurseId(e.target.value)}
              >
                {sortByNameAsc(data.nurseOptions, (n: any) => n.name ?? '').map((n: any) => (
                  <option key={n.id} value={n.id}>
                    {n.name} · {n.designation}
                  </option>
                ))}
              </Select>
            )}
            <Button onClick={() => openVitalsModal()}>
              <HeartPulse className="h-4 w-4" /> Record Vitals
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                const firstPat = data.patientOptions?.[0];
                setSbarForm((f) => ({
                  ...f,
                  patientId: firstPat?.id ?? '',
                  patientLabel: firstPat ? `${firstPat.name} (${firstPat.bedLabel})` : 'General Ward',
                }));
                setSbarOpen(true);
              }}
            >
              <MessageSquarePlus className="h-4 w-4" /> SBAR Handover
            </Button>
            <Button variant="secondary" onClick={() => setLeaveOpen(true)}>
              <Calendar className="h-4 w-4" /> Leave Request
            </Button>
          </div>
          </div>
        </div>
      </Card></Item>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title={t('Ward Occupancy')}
          value={`${tn(data.kpis.occupiedBeds)} / ${tn(data.kpis.totalBeds)}`}
          icon={BedDouble}
          tone="sky"
          subtitle={t('Beds occupied')}
          progress={
            data.kpis.totalBeds > 0
              ? Math.round((data.kpis.occupiedBeds / data.kpis.totalBeds) * 100)
              : 0
          }
          progressLabel={`${data.kpis.totalBeds > 0 ? Math.round((data.kpis.occupiedBeds / data.kpis.totalBeds) * 100) : 0}% filled`}
          trendIcon="none"
          onClick={() => setOccupiedOnly((v) => !v)}
        /></Item>
        <Item><KpiCard
          title={t('High / Critical Acuity')}
          value={tn(data.kpis.criticalAcuity)}
          icon={Activity}
          tone="butter"
          subtitle={t('Requires closer monitoring')}
          badge={data.kpis.criticalAcuity > 0 ? { tone: 'critical', label: 'Monitor' } : { tone: 'ok', label: 'Stable' }}
          trendIcon="activity"
        /></Item>
        <Item><KpiCard
          title={t('MAR Doses Due')}
          value={tn(data.kpis.dueMedications)}
          icon={Pill}
          tone="aqua"
          subtitle={t('Scheduled this shift')}
          badge={data.kpis.dueMedications > 0 ? { tone: 'warning', label: 'Due Now' } : { tone: 'ok', label: 'Given' }}
          trendIcon="none"
        /></Item>
        <Item><KpiCard
          title={t('Active Care Plans')}
          value={tn(data.kpis.activeCarePlans)}
          icon={ClipboardList}
          tone="lime"
          subtitle={t(`${data.kpis.handoversCount} SBAR notes`)}
          trendIcon="none"
        /></Item>
      </div>

      {/* Assigned Ward & Bed Acuity Grid */}
      <Item><Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Assigned Ward & Bed Grid</h2>
            <p className="text-xs text-slate-500">Real-time bed status, clinical acuity, allergies, and latest vitals</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 overflow-x-auto max-w-full hms-scroll">
              <button
                type="button"
                onClick={() => setWardFilter('ALL')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition whitespace-nowrap ${
                  wardFilter === 'ALL' ? 'bg-white dark:bg-[#0F172A] shadow-sm text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                All Wards
              </button>
              {(data.wards ?? []).map((w: any) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setWardFilter(w.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition whitespace-nowrap ${
                    wardFilter === w.id ? 'bg-white dark:bg-[#0F172A] shadow-sm text-slate-900 dark:text-slate-100' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {w.name}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={occupiedOnly}
                onChange={(e) => setOccupiedOnly(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Occupied only
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {visibleBeds.map((bed: any) => {
            const p = bed.admission?.patient;
            const v = p?.latestVital;
            return (
              <div
                key={bed.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-3 bg-white dark:bg-[#0F172A]"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                      {bed.bedNumber} · <span className="font-normal text-slate-500">{bed.wardName}</span>
                    </span>
                    {bed.acuity ? (
                      <Badge tone={acuityTone(bed.acuity)}>{fmtEnum(bed.acuity)} Acuity</Badge>
                    ) : (
                      <Badge tone={bed.status === 'AVAILABLE' ? 'emerald' : 'amber'}>{fmtEnum(bed.status)}</Badge>
                    )}
                  </div>

                  {p ? (
                    <>
                      <div className="flex items-center gap-2.5">
                        <Avatar src={p.photoUrl} name={`${p.firstName} ${p.lastName}`} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {p.firstName} {p.lastName}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {p.bloodGroup ? `${t('Blood')} ${p.bloodGroup}` : t('Inpatient')}
                          </p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {isBn ? 'রোগ নির্ণয়:' : 'Dx:'} {bed.admission?.diagnosis || (isBn ? 'ভর্তি পরিচর্যা' : 'Inpatient Care')}
                      </p>
                      {p.allergies?.length > 0 && (
                        <p className="text-[11px] text-rose-600 font-medium truncate">
                          {isBn ? 'অ্যালার্জি:' : 'Allergy:'} {p.allergies.map((a: any) => a.allergen).join(', ')}
                        </p>
                      )}
                      {v ? (
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          BP {tn(v.bpSystolic ?? '—')}/{tn(v.bpDiastolic ?? '—')} · HR {tn(v.heartRate ?? '—')} · SpO2 {tn(v.spo2 ?? '—')}% · {tn(v.temperatureC ?? '—')}°C
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400">{t('No vitals charted yet')}</p>
                      )}
                    </>
                  ) : (
                    <p className="text-xs text-slate-400 py-4">Bed ready for admission</p>
                  )}
                </div>

                {p && (
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <Button variant="secondary" className="flex-1 px-2 py-1 text-xs" onClick={() => openVitalsModal(p.id)}>
                      Vitals
                    </Button>
                    <Button
                      variant="ghost"
                      className="flex-1 px-2 py-1 text-xs"
                      onClick={() => {
                        setCareForm({ patientId: p.id, plan: '' });
                        setCarePlanOpen(true);
                      }}
                    >
                      Care Task
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card></Item>

      {/* MAR Due-Now + Nursing Care Plans */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Item><Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">MAR Due-Now & Administration</h2>
              <p className="text-xs text-slate-500">Scheduled medication orders ready for administration</p>
            </div>
            <Badge tone="amber">{t(`${(data.dueMedications ?? []).length} Due`)}</Badge>
          </div>

          {(data.dueMedications ?? []).length > 0 && (
            <div className="space-y-2">
              {data.dueMedications.slice(0, 6).map((due: any) => (
                <div
                  key={due.key}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar src={due.photoUrl} name={due.patientName} size="sm" />
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {due.medication} · <span className="font-normal text-slate-600 dark:text-slate-300">{due.dose} ({due.route})</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {due.patientName} · {due.bedLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      className="px-2.5 py-1 text-xs"
                      onClick={() =>
                        marAdminMut.mutate({
                          patientId: due.patientId,
                          medication: due.medication,
                          dose: due.dose,
                          route: due.route,
                          frequency: due.frequency,
                          status: 'GIVEN',
                        })
                      }
                      disabled={marAdminMut.isPending}
                    >
                      Give Dose
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-2 py-1 text-xs"
                      onClick={() =>
                        marAdminMut.mutate({
                          patientId: due.patientId,
                          medication: due.medication,
                          dose: due.dose,
                          route: due.route,
                          frequency: due.frequency,
                          status: 'HELD',
                        })
                      }
                    >
                      Hold
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Recent MAR Entries</p>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {(data.marRecords ?? []).slice(0, 5).map((m: any) => (
                <div key={m.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{m.medication} · {m.dose} ({m.route})</p>
                    <p className="text-[11px] text-slate-500 truncate">{m.patientName} · {fmtDateTime(m.administeredAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={m.status === 'GIVEN' ? 'emerald' : m.status === 'HELD' ? 'amber' : 'blue'}>
                      {fmtEnum(m.status)}
                    </Badge>
                    {m.status !== 'GIVEN' && (
                      <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => marStatusMut.mutate({ id: m.id, status: 'GIVEN' })}>
                        Mark Given
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card></Item>

        {/* Active Care Plans & Due Tasks */}
        <Item><Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Active Nursing Care Plans</h2>
              <p className="text-xs text-slate-500">Bedside nursing interventions and shift due tasks</p>
            </div>
            <Button
              variant="secondary"
              className="px-2.5 py-1 text-xs"
              onClick={() => {
                setCareForm({ patientId: data.patientOptions?.[0]?.id ?? '', plan: '' });
                setCarePlanOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" /> Add Task
            </Button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(data.carePlans ?? []).slice(0, 8).map((cp: any) => (
              <div key={cp.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Avatar src={cp.photoUrl} name={cp.patientName} size="sm" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      {cp.patientName} <span className="font-normal text-slate-500">· {cp.bedLabel}</span>
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{cp.plan}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={cp.status === 'ACTIVE' ? 'amber' : 'emerald'}>{fmtEnum(cp.status)}</Badge>
                  <Button
                    variant="secondary"
                    className="px-2 py-1 text-xs"
                    onClick={() => carePlanToggleMut.mutate({ id: cp.id, status: cp.status === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE' })}
                  >
                    {cp.status === 'ACTIVE' ? (
                      <><CheckCircle2 className="h-3.5 w-3.5" /> Done</>
                    ) : 'Reopen'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card></Item>
      </div>

      {/* SBAR Handover Notes & Shift Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Item><Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">SBAR Shift Handover Notes</h2>
              <p className="text-xs text-slate-500">Synced live with Nursing Station handover feed</p>
            </div>
            <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => setSbarOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Log SBAR
            </Button>
          </div>
          <div className="space-y-2.5">
            {(data.handovers ?? []).slice(0, 5).map((h: any) => (
              <div key={h.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{h.patientLabel}</span>
                  <span className="text-[11px] text-slate-500">{h.shift} · {fmtDateTime(h.createdAt)}</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300"><span className="font-semibold">S:</span> {h.situation}</p>
                {h.assessment && <p className="text-slate-600 dark:text-slate-400"><span className="font-semibold">A:</span> {h.assessment}</p>}
                <p className="text-emerald-700 dark:text-emerald-400"><span className="font-semibold">R:</span> {h.recommendation}</p>
              </div>
            ))}
            {(data.handovers ?? []).length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">No SBAR handover notes recorded yet.</p>
            )}
          </div>
        </Card></Item>

        <Item><Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Nursing Shift Roster & Leave</h2>
              <p className="text-xs text-slate-500">Assigned ward shifts and self-service leave balance</p>
            </div>
            <Button variant="secondary" className="px-2.5 py-1 text-xs" onClick={() => setLeaveOpen(true)}>
              Request Leave
            </Button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {(data.shifts ?? []).slice(0, 6).map((sh: any) => (
              <div key={sh.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2.5">
                  <Avatar
                    src={sh.employee?.avatarUrl}
                    name={`${sh.employee?.firstName ?? ''} ${sh.employee?.lastName ?? ''}`}
                    size="sm"
                  />
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {sh.employee?.firstName} {sh.employee?.lastName} · <span className="font-normal text-slate-500">{sh.wardName || 'Ward'}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      <Clock className="inline h-3 w-3 mr-1" />{fmtDateOnly(sh.date)} · {sh.startTime}–{sh.endTime}
                    </p>
                  </div>
                </div>
                <Badge tone={sh.shiftType === 'NIGHT' ? 'indigo' : sh.shiftType === 'ON_CALL' ? 'amber' : 'teal'}>
                  {fmtEnum(sh.shiftType)}
                </Badge>
              </div>
            ))}
          </div>
          {(data.leaveBalances ?? []).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              {data.leaveBalances.slice(0, 3).map((lb: any) => (
                <div key={lb.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2 text-xs">
                  <p className="text-[11px] text-slate-500">{fmtEnum(lb.leaveType)}</p>
                  <p className="font-bold tabular-nums">{tn(lb.remaining)} / {tn(lb.allocated)}{isBn ? 'দিন' : 'd'}</p>
                </div>
              ))}
            </div>
          )}
        </Card></Item>
      </div>

      {/* Record Vitals Modal */}
      {vitalsOpen && (
      <QuickModal onClose={() => setVitalsOpen(false)} title="Record Bedside Vitals">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Patient</label>
            <SearchableSelect
              className="mt-1"
              value={vitalsForm.patientId}
              onChange={(v) => setVitalsForm((f) => ({ ...f, patientId: v }))}
              options={(data.patientOptions ?? []).map((p: any) => ({
                value: p.id,
                label: p.name,
                sublabel: p.bedLabel ?? undefined,
              }))}
              placeholder="Select patient..."
              searchPlaceholder="Search patient or bed..."
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Temp (°C)</label>
              <Input type="number" step="0.1" className="mt-1" value={vitalsForm.temperatureC} onChange={(e) => setVitalsForm((f) => ({ ...f, temperatureC: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Heart Rate</label>
              <Input type="number" className="mt-1" value={vitalsForm.heartRate} onChange={(e) => setVitalsForm((f) => ({ ...f, heartRate: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">SpO2 (%)</label>
              <Input type="number" className="mt-1" value={vitalsForm.spo2} onChange={(e) => setVitalsForm((f) => ({ ...f, spo2: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">BP Systolic</label>
              <Input type="number" className="mt-1" value={vitalsForm.bpSystolic} onChange={(e) => setVitalsForm((f) => ({ ...f, bpSystolic: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">BP Diastolic</label>
              <Input type="number" className="mt-1" value={vitalsForm.bpDiastolic} onChange={(e) => setVitalsForm((f) => ({ ...f, bpDiastolic: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Resp Rate</label>
              <Input type="number" className="mt-1" value={vitalsForm.respRate} onChange={(e) => setVitalsForm((f) => ({ ...f, respRate: e.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setVitalsOpen(false)}>Cancel</Button>
            <Button onClick={() => vitalsMut.mutate()} disabled={vitalsMut.isPending || !vitalsForm.patientId}>
              {vitalsMut.isPending ? 'Saving...' : 'Save Vitals'}
            </Button>
          </div>
        </div>
      </QuickModal>
      )}

      {/* SBAR Handover Modal */}
      {sbarOpen && (
      <QuickModal onClose={() => setSbarOpen(false)} title="Log SBAR Shift Handover" size="lg">
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Shift Transition</label>
              <Select className="mt-1" value={sbarForm.shift} onChange={(e) => setSbarForm((f) => ({ ...f, shift: e.target.value }))}>
                <option value="Evening → Night">Evening → Night</option>
                <option value="Morning → Evening">Morning → Evening</option>
                <option value="Night → Morning">Night → Morning</option>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Patient / Bed Label</label>
              <SearchableSelect
                className="mt-1"
                value={sbarForm.patientId}
                onChange={(val) => {
                  const p = (data.patientOptions ?? []).find((x: any) => x.id === val);
                  setSbarForm((f) => ({
                    ...f,
                    patientId: val,
                    patientLabel: p ? `${p.name} (${p.bedLabel})` : 'General Ward',
                  }));
                }}
                options={(data.patientOptions ?? []).map((p: any) => ({
                  value: p.id,
                  label: p.name,
                  sublabel: p.bedLabel ?? undefined,
                }))}
                placeholder="Select patient..."
                searchPlaceholder="Search patient or bed..."
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Situation</label>
            <Input className="mt-1" placeholder="Current clinical concern or status..." value={sbarForm.situation} onChange={(e) => setSbarForm((f) => ({ ...f, situation: e.target.value }))} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Background</label>
              <Input className="mt-1" placeholder="Admission diagnosis, allergies..." value={sbarForm.background} onChange={(e) => setSbarForm((f) => ({ ...f, background: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Assessment</label>
              <Input className="mt-1" placeholder="Vitals trend & clinical assessment..." value={sbarForm.assessment} onChange={(e) => setSbarForm((f) => ({ ...f, assessment: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Recommendation</label>
            <Input className="mt-1" placeholder="Pending labs, meds, escalation watch..." value={sbarForm.recommendation} onChange={(e) => setSbarForm((f) => ({ ...f, recommendation: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSbarOpen(false)}>Cancel</Button>
            <Button onClick={() => sbarMut.mutate()} disabled={sbarMut.isPending || !sbarForm.situation.trim() || !sbarForm.recommendation.trim()}>
              {sbarMut.isPending ? 'Saving...' : 'Save SBAR Note'}
            </Button>
          </div>
        </div>
      </QuickModal>
      )}

      {/* Add Care Task Modal */}
      {carePlanOpen && (
      <QuickModal onClose={() => setCarePlanOpen(false)} title="Add Nursing Care Task">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Patient</label>
            <SearchableSelect
              className="mt-1"
              value={careForm.patientId}
              onChange={(v) => setCareForm((f) => ({ ...f, patientId: v }))}
              options={(data.patientOptions ?? []).map((p: any) => ({
                value: p.id,
                label: p.name,
                sublabel: p.bedLabel ?? undefined,
              }))}
              placeholder="Select patient..."
              searchPlaceholder="Search patient or bed..."
            />
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Nursing Intervention / Task</label>
            <Textarea
              rows={3}
              className="mt-1"
              placeholder="e.g., Strict I/O monitoring q4h, surgical dressing check..."
              value={careForm.plan}
              onChange={(e) => setCareForm((f) => ({ ...f, plan: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCarePlanOpen(false)}>Cancel</Button>
            <Button onClick={() => createCarePlanMut.mutate()} disabled={createCarePlanMut.isPending || !careForm.patientId || !careForm.plan.trim()}>
              {createCarePlanMut.isPending ? 'Adding...' : 'Add Care Plan'}
            </Button>
          </div>
        </div>
      </QuickModal>
      )}

      {/* Quick Leave Modal */}
      {leaveOpen && (
      <QuickModal onClose={() => setLeaveOpen(false)} title="Submit Leave Request">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Leave Type</label>
            <Select className="mt-1" value={leaveForm.leaveType} onChange={(e) => setLeaveForm((f) => ({ ...f, leaveType: e.target.value }))}>
              {sortByNameAsc(
                [
                  { value: 'ANNUAL', label: t('Annual Leave') },
                  { value: 'EMERGENCY', label: t('Emergency Leave') },
                  { value: 'SICK', label: t('Sick Leave') },
                  { value: 'UNPAID', label: t('Unpaid Leave') },
                ],
                (l) => l.label,
              ).map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Start Date</label>
              <Input type="date" className="mt-1" value={leaveForm.startDate} onChange={(e) => setLeaveForm((f) => ({ ...f, startDate: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">End Date</label>
              <Input type="date" className="mt-1" value={leaveForm.endDate} onChange={(e) => setLeaveForm((f) => ({ ...f, endDate: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Reason</label>
            <Input className="mt-1" placeholder="Shift swap or leave details..." value={leaveForm.reason} onChange={(e) => setLeaveForm((f) => ({ ...f, reason: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLeaveOpen(false)}>Cancel</Button>
            <Button onClick={() => leaveMut.mutate()} disabled={leaveMut.isPending || leaveForm.reason.trim().length < 3}>
              {leaveMut.isPending ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </div>
      </QuickModal>
      )}
    </Stagger>
  );
}
