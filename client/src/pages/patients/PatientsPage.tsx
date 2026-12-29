import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Archive,
  BedDouble,
  CalendarPlus,
  Droplets,
  Edit3,
  Eye,
  FileText,
  History,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { fmtCurrency, fmtDateOnly, fmtEnum, fmtPlural, sortByNameAsc } from '../../lib/utils';
import { BLOOD_GROUPS, GUARDIAN_RELATIONS } from '../../lib/options';
import { Badge, Button, Input, PageHeader, Select, Skeleton } from '../../components/ui/Primitives';
import { KpiCard, buildSeriesFromDates } from '../../components/ui/KpiCard';
import { QuickModal, downloadAuthFile } from '../../components/ui/QuickModal';
import { Avatar } from '../../components/ui/Avatar';
import { PhotoUploader } from '../../components/ui/PhotoUploader';
import {
  MasterBulkAction,
  MasterColumn,
  MasterRowAction,
  MasterTable,
} from '../../components/ui/MasterTable';
import { Item, Stagger } from "../../motion";

interface PatientRow {
  id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string | null;
  nationalId?: string | null;
  photoUrl?: string | null;
  gender: string;
  bloodGroup?: string | null;
  dateOfBirth?: string | null;
  ageYears?: number | null;
  city?: string | null;
  address?: string | null;
  department?: string | null;
  doctorId?: string | null;
  doctorName?: string | null;
  lastVisitAt?: string | null;
  dueAmount?: number;
  isAdmitted?: boolean;
  currentBed?: string | null;
  statusLabel?: string;
  isActive?: boolean;
  deletedAt?: string | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianPhone?: string | null;
  guardianNid?: string | null;
  guardianAddress?: string | null;
  guardianPhotoUrl?: string | null;
  createdAt?: string;
}

function PatientDetailDrawer({
  patient,
  onEdit,
  onClose,
}: {
  patient: PatientRow;
  onEdit: (p: PatientRow) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const archived = Boolean(patient.deletedAt) || patient.isActive === false;

  const { data: detail, isLoading } = useQuery<any>({
    queryKey: ['patient-detail', patient.id],
    queryFn: () => apiFetch(`/patients/${patient.id}`),
    enabled: !archived,
  });

  const allergies: any[] = detail?.allergies ?? [];
  const appointments: any[] = detail?.appointments ?? [];
  const invoices: any[] = detail?.invoices ?? [];
  const vitals: any[] = detail?.vitals ?? [];
  const latestVital = vitals[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Header Profile */}
      <div className="flex items-start gap-4 rounded-xl bg-slate-50 dark:bg-[#0F172A] p-4">
        <Avatar
          src={patient.photoUrl}
          name={`${patient.firstName} ${patient.lastName}`}
          size="lg"
        />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {patient.firstName} {patient.lastName}
            </h3>
            <Badge tone={archived ? 'neutral' : patient.isAdmitted ? 'indigo' : 'emerald'}>
              {archived ? 'Archived' : patient.isAdmitted ? 'Admitted' : 'Active'}
            </Badge>
          </div>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {patient.patientCode}
            {patient.bloodGroup ? ` · Blood ${patient.bloodGroup}` : ''}
            {patient.ageYears != null ? ` · ${patient.ageYears} yrs` : ''}
            {` · ${fmtEnum(patient.gender)}`}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" />
              {patient.phone}
            </span>
            {patient.city && <span>{patient.city}</span>}
            {patient.currentBed && <span className="font-semibold">{patient.currentBed}</span>}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => {
            onClose();
            navigate(`/emr?patientId=${patient.id}`);
          }}
        >
          <History className="h-4 w-4" />
          Open EMR
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            onClose();
            navigate(`/appointments?new=1&patientId=${patient.id}`);
          }}
        >
          <CalendarPlus className="h-4 w-4" />
          Book Visit
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            onClose();
            onEdit(patient);
          }}
        >
          <Edit3 className="h-4 w-4" />
          Edit
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            downloadAuthFile(`/api/patients/${patient.id}/id-card`, `id-card-${patient.patientCode}.pdf`)
          }
        >
          <FileText className="h-4 w-4" />
          ID PDF
        </Button>
      </div>

      {/* Snapshot KPI Tiles */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200 p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">Due Balance</p>
          <p className="text-xl font-bold tabular-nums mt-0.5">{fmtCurrency(patient.dueAmount ?? 0)}</p>
        </div>
        <div className="rounded-xl bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200 p-3.5">
          <p className="text-[11px] font-bold uppercase tracking-wider opacity-75">Last Visit</p>
          <p className="text-sm font-bold mt-1">{patient.lastVisitAt ? fmtDateOnly(patient.lastVisitAt) : 'No visits yet'}</p>
        </div>
      </div>

      {/* Demographics & Care Team */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
        <h4 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Care Team &amp; Identity
        </h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Department</span>
            <span className="font-semibold">{patient.department || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Attending Doctor</span>
            <span className="font-semibold">{patient.doctorName || '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Date of Birth</span>
            <span className="font-semibold">{patient.dateOfBirth ? fmtDateOnly(patient.dateOfBirth) : '—'}</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">National ID</span>
            <span className="font-mono font-semibold">{patient.nationalId || '—'}</span>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500 dark:text-slate-400 block">Address</span>
            <span className="font-semibold">{patient.address || patient.city || '—'}</span>
          </div>
        </div>
      </div>

      {/* Guardian Details */}
      {patient.guardianName && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3 text-xs">
          <Avatar src={patient.guardianPhotoUrl} name={patient.guardianName} size="md" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Guardian / Next of Kin
            </p>
            <p className="font-bold text-sm text-slate-900 dark:text-slate-100">
              {patient.guardianName}
              {patient.guardianRelation ? ` (${patient.guardianRelation})` : ''}
            </p>
            <p className="text-slate-600 dark:text-slate-400 tabular-nums">
              {patient.guardianPhone || '—'}
              {patient.guardianNid ? ` · NID ${patient.guardianNid}` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Clinical Highlights from full detail fetch */}
      {!archived && (
        <div className="space-y-3">
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <>
              {allergies.length > 0 && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                    Allergies ({allergies.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {allergies.map((a) => (
                      <Badge key={a.id} tone="rose">
                        {a.allergen} · {fmtEnum(a.severity)}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {latestVital && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                  <h4 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Latest Vitals
                  </h4>
                  <div className="grid grid-cols-3 gap-2 tabular-nums">
                    <div>
                      <span className="opacity-60 block">BP</span>
                      <strong>
                        {latestVital.bpSystolic ?? '—'}/{latestVital.bpDiastolic ?? '—'}
                      </strong>
                    </div>
                    <div>
                      <span className="opacity-60 block">HR</span>
                      <strong>{latestVital.heartRate ? `${latestVital.heartRate} bpm` : '—'}</strong>
                    </div>
                    <div>
                      <span className="opacity-60 block">SpO₂</span>
                      <strong>{latestVital.spo2 ? `${latestVital.spo2}%` : '—'}</strong>
                    </div>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Recent Appointments ({appointments.length})
                </h4>
                {appointments.length === 0 ? (
                  <p className="text-slate-400 dark:text-slate-500">No appointments recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {appointments.slice(0, 4).map((a) => (
                      <div key={a.id} className="flex items-center justify-between gap-2 border-b border-slate-200/6 dark:border-slate-700/6 last:border-0 pb-1.5 last:pb-0">
                        <div className="min-w-0">
                          <p className="font-semibold truncate">
                            Dr. {a.doctor?.firstName} {a.doctor?.lastName}
                          </p>
                          <p className="opacity-60">{fmtDateOnly(a.scheduledAt)}</p>
                        </div>
                        <Badge tone={a.status === 'COMPLETED' ? 'emerald' : 'blue'}>{fmtEnum(a.status)}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                <h4 className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Recent Invoices ({invoices.length})
                </h4>
                {invoices.length === 0 ? (
                  <p className="text-slate-400 dark:text-slate-500">No invoices billed yet.</p>
                ) : (
                  <div className="space-y-2">
                    {invoices.slice(0, 4).map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between gap-2 border-b border-slate-200/6 dark:border-slate-700/6 last:border-0 pb-1.5 last:pb-0">
                        <div className="min-w-0">
                          <p className="font-mono font-semibold">{inv.invoiceCode}</p>
                          <p className="opacity-60">{fmtDateOnly(inv.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold tabular-nums">{fmtCurrency(inv.totalAmount)}</p>
                          <Badge tone={inv.status === 'PAID' ? 'emerald' : 'amber'}>{fmtEnum(inv.status)}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function PatientsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [includeArchived, setIncludeArchived] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PatientRow | null>(null);
  const [err, setErr] = useState('');
  const [dupMatches, setDupMatches] = useState<any[]>([]);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    nationalId: '',
    photoUrl: '',
    gender: 'MALE',
    bloodGroup: 'O+',
    dateOfBirth: '1990-01-01',
    city: '',
    address: '',
    guardianName: '',
    guardianRelation: 'Father',
    guardianPhone: '',
    guardianNid: '',
    guardianAddress: '',
    guardianPhotoUrl: '',
  });

  // Duplicate detection while registering/editing
  useEffect(() => {
    if (!open) {
      setDupMatches([]);
      return;
    }
    const hasKey =
      form.phone.trim().length >= 6 ||
      form.email.trim().includes('@') ||
      form.nationalId.trim().length >= 5 ||
      (form.firstName.trim().length >= 2 && form.lastName.trim().length >= 2 && Boolean(form.dateOfBirth));
    if (!hasKey) {
      setDupMatches([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams();
        if (form.firstName.trim()) qs.set('firstName', form.firstName.trim());
        if (form.lastName.trim()) qs.set('lastName', form.lastName.trim());
        if (form.phone.trim()) qs.set('phone', form.phone.trim());
        if (form.email.trim()) qs.set('email', form.email.trim());
        if (form.nationalId.trim()) qs.set('nationalId', form.nationalId.trim());
        if (form.dateOfBirth) qs.set('dateOfBirth', form.dateOfBirth);
        if (editing?.id) qs.set('excludeId', editing.id);
        const r = await apiFetch<{ hasDuplicate: boolean; matches: any[] }>(`/patients/check-duplicate?${qs.toString()}`);
        setDupMatches(r?.matches ?? []);
      } catch {
        setDupMatches([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [open, editing?.id, form.firstName, form.lastName, form.phone, form.email, form.nationalId, form.dateOfBirth]);

  const { data: res, isLoading, isError, error, refetch } = useQuery<any>({
    queryKey: ['patients-master', includeArchived],
    queryFn: () => {
      const qs = new URLSearchParams({ page: '1', limit: '500', sortBy: 'firstName', sortDir: 'asc' });
      if (includeArchived) qs.set('includeArchived', 'true');
      return apiFetch(`/patients?${qs.toString()}`);
    },
  });

  const rows: PatientRow[] = useMemo(
    () => (Array.isArray(res) ? res : res?.items ?? []),
    [res],
  );

  // Dynamic filter dropdown options derived from loaded records
  const filterOptions = useMemo(() => {
    const depts = sortByNameAsc(Array.from(new Set(rows.map((r) => r.department).filter(Boolean) as string[])));
    const docs = sortByNameAsc(Array.from(new Set(rows.map((r) => r.doctorName).filter(Boolean) as string[])));
    const cities = sortByNameAsc(Array.from(new Set(rows.map((r) => r.city).filter(Boolean) as string[])));
    return { depts, docs, cities };
  }, [rows]);

  const patientKpis = useMemo(() => {
    const total = rows.length;
    const activeCount = rows.filter((r) => !r.deletedAt && r.isActive !== false).length;
    const admitted = rows.filter((r) => r.isAdmitted).length;
    const withDues = rows.filter((r) => Number(r.dueAmount ?? 0) > 0).length;
    const totalDue = rows.reduce((sum, r) => sum + Number(r.dueAmount ?? 0), 0);
    const bloodGroups = new Set(rows.map((r) => r.bloodGroup).filter(Boolean)).size;
    const withBlood = rows.filter((r) => Boolean(r.bloodGroup)).length;
    const spark = buildSeriesFromDates(rows, (r) => r.lastVisitAt ?? r.dateOfBirth);
    return { total, activeCount, admitted, withDues, totalDue, bloodGroups, withBlood, spark };
  }, [rows]);

  const openAdd = () => {
    setEditing(null);
    setErr('');
    setDupMatches([]);
    setForm({
      firstName: '',
      lastName: '',
      phone: '',
      email: '',
      nationalId: '',
      photoUrl: '',
      gender: 'MALE',
      bloodGroup: 'O+',
      dateOfBirth: '1990-01-01',
      city: '',
      address: '',
      guardianName: '',
      guardianRelation: 'Father',
      guardianPhone: '',
      guardianNid: '',
      guardianAddress: '',
      guardianPhotoUrl: '',
    });
    setOpen(true);
  };

  const openEdit = (p: PatientRow) => {
    setEditing(p);
    setErr('');
    setDupMatches([]);
    setForm({
      firstName: p.firstName ?? '',
      lastName: p.lastName ?? '',
      phone: p.phone ?? '',
      email: p.email ?? '',
      nationalId: p.nationalId ?? '',
      photoUrl: p.photoUrl ?? '',
      gender: p.gender ?? 'MALE',
      bloodGroup: p.bloodGroup ?? 'O+',
      dateOfBirth: p.dateOfBirth ? String(p.dateOfBirth).slice(0, 10) : '1990-01-01',
      city: p.city ?? '',
      address: p.address ?? '',
      guardianName: p.guardianName ?? '',
      guardianRelation: p.guardianRelation ?? 'Father',
      guardianPhone: p.guardianPhone ?? '',
      guardianNid: p.guardianNid ?? '',
      guardianAddress: p.guardianAddress ?? '',
      guardianPhotoUrl: p.guardianPhotoUrl ?? '',
    });
    setOpen(true);
  };

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['patients-master'] });
    qc.invalidateQueries({ queryKey: ['patients'] });
    qc.invalidateQueries({ queryKey: ['patients-min'] });
    qc.invalidateQueries({ queryKey: ['emr-patients'] });
    qc.invalidateQueries({ queryKey: ['patient-cities'] });
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        ...form,
        email: form.email.trim() || undefined,
        nationalId: form.nationalId.trim() || null,
        photoUrl: form.photoUrl.trim() || null,
        guardianName: form.guardianName.trim() || null,
        guardianRelation: form.guardianName.trim() ? form.guardianRelation || 'Other' : null,
        guardianPhone: form.guardianPhone.trim() || null,
        guardianNid: form.guardianNid.trim() || null,
        guardianAddress: form.guardianAddress.trim() || null,
        guardianPhotoUrl: form.guardianName.trim() ? form.guardianPhotoUrl.trim() || null : null,
        dateOfBirth: form.dateOfBirth ? new Date(form.dateOfBirth).toISOString() : undefined,
      };
      return editing
        ? apiFetch(`/patients/${editing.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/patients', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      invalidateAll();
      setOpen(false);
      toast.success(editing ? 'Patient updated' : 'Patient registered');
    },
    onError: (e: any) => setErr(e?.message || 'Failed to save patient'),
  });

  const archiveMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/patients/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Patient archived');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to archive patient'),
  });

  const restoreMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/patients/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Patient restored');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to restore patient'),
  });

  // Clean, scannable default columns sized for desktop viewports without horizontal overflow.
  // Split fields remain available in the Filters drawer, Columns menu, and CSV/Excel/PDF exports.
  const columns = useMemo<MasterColumn<PatientRow>[]>(
    () => [
      {
        id: 'name',
        label: 'Patient',
        accessor: (r) => `${r.firstName} ${r.lastName}`.trim(),
        render: (r) => {
          const fullName = `${r.firstName} ${r.lastName}`.trim();
          const guardianLabel = r.guardianName
            ? `${r.guardianName}${r.guardianRelation ? ` (${r.guardianRelation})` : ''}`
            : null;
          return (
            <div className="flex items-center gap-2.5 max-w-[260px]">
              <Avatar src={r.photoUrl} name={fullName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[13px] leading-snug text-slate-900 dark:text-slate-100 truncate" title={fullName}>
                  {fullName}
                </p>
                <div className="flex items-center gap-1.5 min-w-0 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-slate-600 dark:text-teal-400 shrink-0">
                    {r.patientCode}
                  </span>
                  {guardianLabel && (
                    <span className="truncate" title={`Guardian: ${guardianLabel}`}>
                      · {guardianLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        },
        filterType: 'text',
        minWidth: 195,
        wrap: true,
        alwaysExport: true,
        exportLabel: 'Name',
        mobilePrimary: true,
      },
      {
        id: 'phone',
        label: 'Contact',
        accessor: (r) => r.phone,
        render: (r) => {
          const demo = [
            r.ageYears != null ? `${r.ageYears} yrs` : null,
            r.gender ? fmtEnum(r.gender) : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div className="leading-snug">
              <p className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {r.phone}
              </p>
              {demo && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {demo}
                </p>
              )}
            </div>
          );
        },
        filterType: 'text',
        minWidth: 122,
        alwaysExport: true,
        exportLabel: 'Phone',
        mobileSecondary: true,
      },
      {
        id: 'bloodGroup',
        label: 'Blood',
        accessor: (r) => r.bloodGroup ?? '',
        render: (r) =>
          r.bloodGroup ? (
            <Badge tone="blue" className="font-mono font-semibold px-2">
              {r.bloodGroup}
            </Badge>
          ) : (
            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
          ),
        filterType: 'select',
        filterOptions: sortByNameAsc([...BLOOD_GROUPS]).map((bg) => ({ value: bg, label: bg })),
        minWidth: 58,
        align: 'center',
        alwaysExport: true,
        exportLabel: 'Blood Group',
      },
      {
        id: 'department',
        label: 'Care Team',
        accessor: (r) => r.department ?? '',
        render: (r) => {
          const hasAny = Boolean(r.department || r.doctorName || r.lastVisitAt);
          if (!hasAny) {
            return <span className="text-xs text-slate-900/35 dark:text-slate-100/35">—</span>;
          }
          const sub = [
            r.doctorName || null,
            r.lastVisitAt ? fmtDateOnly(r.lastVisitAt) : null,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <div className="leading-snug max-w-[220px]">
              <p
                className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate"
                title={r.department || r.doctorName || undefined}
              >
                {r.department || 'General'}
              </p>
              {sub && (
                <p
                  className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums"
                  title={sub}
                >
                  {sub}
                </p>
              )}
            </div>
          );
        },
        filterType: 'select',
        filterOptions: filterOptions.depts.map((d) => ({ value: d, label: d })),
        minWidth: 155,
        wrap: true,
        alwaysExport: true,
        exportLabel: 'Department',
      },
      {
        id: 'status',
        label: 'Status',
        accessor: (r) => r.statusLabel ?? (r.deletedAt ? 'ARCHIVED' : 'ACTIVE'),
        render: (r) => {
          const archived = Boolean(r.deletedAt) || r.isActive === false;
          if (archived) return <Badge tone="neutral">Archived</Badge>;
          if (r.isAdmitted) return <Badge tone="indigo">Admitted</Badge>;
          return <Badge tone="emerald">Active</Badge>;
        },
        filterType: 'select',
        filterOptions: [
          { value: 'ACTIVE', label: 'Active' },
          { value: 'ADMITTED', label: 'Admitted' },
          ...(includeArchived ? [{ value: 'ARCHIVED', label: 'Archived' }] : []),
        ],
        minWidth: 80,
        align: 'center',
        alwaysExport: true,
      },
      {
        id: 'dueAmount',
        label: 'Due',
        accessor: (r) => Number(r.dueAmount ?? 0),
        render: (r) => {
          const due = Number(r.dueAmount ?? 0);
          return (
            <span
              className={`font-mono text-xs font-semibold tabular-nums ${
                due > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {fmtCurrency(due)}
            </span>
          );
        },
        exportValue: (r) => Number(r.dueAmount ?? 0).toFixed(2),
        filterType: 'numberRange',
        minWidth: 78,
        align: 'right',
        alwaysExport: true,
        exportLabel: 'Due Amount',
      },
      // Individual split columns remain hidden by default so the table fits cleanly,
      // but stay available in Filters, Columns picker, and Exports.
      {
        id: 'patientCode',
        label: 'ID',
        accessor: (r) => r.patientCode,
        render: (r) => (
          <span className="font-mono text-xs font-semibold text-slate-900 dark:text-teal-400">
            {r.patientCode}
          </span>
        ),
        filterType: 'text',
        filterPlaceholder: 'e.g. PAT-0001',
        minWidth: 105,
        defaultHidden: true,
        alwaysExport: true,
      },
      {
        id: 'age',
        label: 'Age',
        accessor: (r) => r.ageYears ?? '',
        render: (r) => (
          <span className="tabular-nums text-xs">
            {r.ageYears != null ? `${r.ageYears} yrs` : '—'}
          </span>
        ),
        sortValue: (r) => r.ageYears ?? -1,
        filterType: 'numberRange',
        minWidth: 80,
        align: 'right',
        defaultHidden: true,
        alwaysExport: true,
      },
      {
        id: 'gender',
        label: 'Gender',
        accessor: (r) => r.gender,
        render: (r) => <span className="text-xs">{fmtEnum(r.gender)}</span>,
        exportValue: (r) => fmtEnum(r.gender),
        filterType: 'select',
        filterOptions: [
          { value: 'MALE', label: 'Male' },
          { value: 'FEMALE', label: 'Female' },
          { value: 'OTHER', label: 'Other' },
        ],
        minWidth: 88,
        defaultHidden: true,
        alwaysExport: true,
      },
      {
        id: 'doctor',
        label: 'Doctor',
        accessor: (r) => r.doctorName ?? '',
        render: (r) => <span className="text-xs font-medium">{r.doctorName || '—'}</span>,
        filterType: 'select',
        filterOptions: filterOptions.docs.map((d) => ({ value: d, label: d })),
        minWidth: 160,
        defaultHidden: true,
        alwaysExport: true,
      },
      {
        id: 'lastVisit',
        label: 'Last Visit',
        accessor: (r) => r.lastVisitAt ?? '',
        render: (r) => (
          <span className="text-xs tabular-nums">
            {r.lastVisitAt ? fmtDateOnly(r.lastVisitAt) : '—'}
          </span>
        ),
        sortValue: (r) => (r.lastVisitAt ? new Date(r.lastVisitAt).getTime() : 0),
        filterType: 'dateRange',
        minWidth: 120,
        defaultHidden: true,
        alwaysExport: true,
      },
      {
        id: 'city',
        label: 'City',
        accessor: (r) => r.city ?? '',
        filterType: 'select',
        filterOptions: filterOptions.cities.map((c) => ({ value: c, label: c })),
        defaultHidden: true,
        minWidth: 115,
      },
    ],
    [filterOptions, includeArchived],
  );

  const rowActions = useMemo<MasterRowAction<PatientRow>[]>(
    () => [
      {
        id: 'emr',
        label: 'EMR',
        icon: <Eye className="h-3.5 w-3.5" />,
        variant: 'primary',
        onClick: (p) => navigate(`/emr?patientId=${p.id}`),
      },
      {
        id: 'edit',
        label: 'Edit',
        icon: <Edit3 className="h-3.5 w-3.5" />,
        roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'NURSE'],
        onClick: (p) => openEdit(p),
      },
      {
        id: 'id-card',
        label: 'ID PDF',
        icon: <FileText className="h-3.5 w-3.5" />,
        onClick: (p) => downloadAuthFile(`/api/patients/${p.id}/id-card`, `id-card-${p.patientCode}.pdf`),
      },
      {
        id: 'archive',
        label: 'Archive',
        icon: <Archive className="h-3.5 w-3.5" />,
        variant: 'danger',
        roles: ['ADMIN', 'RECEPTIONIST'],
        hidden: (p) => Boolean(p.deletedAt) || p.isActive === false,
        confirmTitle: 'Archive Patient',
        confirmMessage: (p) =>
          `Are you sure you want to deactivate and archive ${p.firstName} ${p.lastName} (${p.patientCode})? You can restore this record anytime by enabling "Show Archived".`,
        confirmLabel: 'Archive Patient',
        onClick: (p) => archiveMut.mutate(p.id),
      },
      {
        id: 'restore',
        label: 'Restore',
        icon: <RotateCcw className="h-3.5 w-3.5" />,
        roles: ['ADMIN', 'RECEPTIONIST'],
        hidden: (p) => !(Boolean(p.deletedAt) || p.isActive === false),
        onClick: (p) => restoreMut.mutate(p.id),
      },
    ],
    [navigate, archiveMut, restoreMut],
  );

  const bulkActions = useMemo<MasterBulkAction<PatientRow>[]>(
    () => [
      {
        id: 'bulk-archive',
        label: 'Archive Selected',
        icon: <Archive className="h-3.5 w-3.5" />,
        variant: 'danger',
        roles: ['ADMIN', 'RECEPTIONIST'],
        confirmTitle: 'Archive Selected Patients',
        confirmMessage: (selected) =>
          `Archive ${fmtPlural(selected.length, 'selected patient', 'selected patients')}? Records remain restorable via "Show Archived".`,
        onClick: async (selected, clearSelection) => {
          const active = selected.filter((p) => !p.deletedAt && p.isActive !== false);
          await Promise.all(active.map((p) => apiFetch(`/patients/${p.id}`, { method: 'DELETE' })));
          invalidateAll();
          clearSelection();
          toast.success(`Archived ${fmtPlural(active.length, 'patient', 'patients')}`);
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        title="Patients"
        subtitle="Click any patient row to open their clinical summary, appointments, and billing."
        actions={
          <>
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 min-h-[38px] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="rounded accent-teal-600 dark:accent-teal-500"
              />
              Show Archived
            </label>
            <Button type="button" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Patient
            </Button>
          </>
        }
      /></Item>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title="Total Patients"
          value={patientKpis.total}
          icon={Users}
          tone="sky"
          loading={isLoading}
          subtitle={`${patientKpis.activeCount} active profiles`}
          meta={includeArchived ? 'Including archived records' : undefined}
          sparkData={patientKpis.spark}
          trendIcon="up"
        /></Item>
        <Item><KpiCard
          title="Admitted Inpatients"
          value={patientKpis.admitted}
          icon={BedDouble}
          tone="aqua"
          loading={isLoading}
          subtitle={
            patientKpis.total > 0
              ? `${Math.round((patientKpis.admitted / patientKpis.total) * 100)}% currently in bed`
              : 'No active inpatients'
          }
          progress={patientKpis.total > 0 ? Math.round((patientKpis.admitted / patientKpis.total) * 100) : 0}
          badge={patientKpis.admitted > 0 ? { tone: 'info', label: 'IPD Active' } : undefined}
          trendIcon="activity"
          onClick={() => navigate('/admissions')}
        /></Item>
        <Item><KpiCard
          title="Outstanding Dues"
          value={fmtCurrency(patientKpis.totalDue)}
          icon={Wallet}
          tone="butter"
          loading={isLoading}
          subtitle={`Across ${fmtPlural(patientKpis.withDues, 'patient', 'patients')}`}
          badge={patientKpis.withDues > 0 ? { tone: 'warning', label: 'Pending AR' } : { tone: 'ok', label: 'All Clear' }}
          trendIcon="none"
          onClick={() => navigate('/billing')}
        /></Item>
        <Item><KpiCard
          title="Blood Profiles"
          value={patientKpis.withBlood}
          icon={Droplets}
          tone="lime"
          loading={isLoading}
          subtitle={`${fmtPlural(patientKpis.bloodGroups, 'blood group', 'blood groups')} tracked`}
          progress={patientKpis.total > 0 ? Math.round((patientKpis.withBlood / patientKpis.total) * 100) : 0}
          trendIcon="none"
        /></Item>
      </div>
      <Item><MasterTable<PatientRow>
        tableId="patients"
        data={rows}
        columns={columns}
        loading={isLoading}
        error={isError ? (error instanceof Error ? error.message : 'Failed to load patients') : null}
        onRetry={() => refetch()}
        searchPlaceholder="Search name, ID (PAT-), phone, blood group, doctor…"
        searchFields={(r) =>
          `${r.patientCode} ${r.firstName} ${r.lastName} ${r.phone} ${r.email ?? ''} ${r.bloodGroup ?? ''} ${r.city ?? ''} ${r.department ?? ''} ${r.doctorName ?? ''} ${r.guardianName ?? ''}`
        }
        rowActions={rowActions}
        bulkActions={bulkActions}
        stickyActions
        compactActions
        drawerTitle={(p) => `${p.firstName} ${p.lastName}`}
        renderDrawer={(p, close) => (
          <PatientDetailDrawer patient={p} onEdit={openEdit} onClose={close} />
        )}
        initialSort={[{ id: 'name', dir: 'asc' }]}
        pageSizeOptions={[15, 25, 50, 100]}
        defaultPageSize={25}
        exportFilename="evercare-patients"
        itemLabel={['patient', 'patients']}
      /></Item>

      {/* Register / Edit Patient Modal */}
      {open && (
        <QuickModal title={editing ? 'Edit Patient' : 'Register Patient'} size="lg" onClose={() => setOpen(false)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
          >
            {err && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{err}</span>
              </div>
            )}

            {dupMatches.length > 0 && !err && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-slate-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Possible duplicate patient record found
                </div>
                {dupMatches.slice(0, 3).map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>{m.name}</strong> (<span className="font-mono">{m.patientCode}</span>) — matched on{' '}
                      <span className="font-semibold">{(m.matchReasons ?? []).join(', ')}</span>
                      {m.isArchived ? ' · Archived' : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/emr?patientId=${m.id}`);
                      }}
                      className="underline font-semibold whitespace-nowrap"
                    >
                      Open Profile
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Patient Information
              </h4>
              <PhotoUploader
                category="patients"
                label="Patient Photo (optional)"
                shape="circle"
                compact
                enableCamera
                fallbackName={`${form.firstName} ${form.lastName}`.trim() || 'Patient'}
                value={form.photoUrl}
                onChange={(url) => setForm((f) => ({ ...f, photoUrl: url ?? '' }))}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">First Name *</label>
                  <Input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Last Name *</label>
                  <Input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Phone *</label>
                  <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+8801..." />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Email (optional)</label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">National ID / NID</label>
                  <Input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} placeholder="NID or Passport" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Gender</label>
                  <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Blood Group</label>
                  <Select value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}>
                    {sortByNameAsc([...BLOOD_GROUPS]).map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Date of Birth *</label>
                  <Input
                    required
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">City</label>
                  <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Address</label>
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-3">
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Guardian / Next of Kin Details
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Guardian Name</label>
                  <Input
                    value={form.guardianName}
                    onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    placeholder="Full name of guardian"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Relationship</label>
                  <Select
                    value={form.guardianRelation}
                    onChange={(e) => setForm({ ...form, guardianRelation: e.target.value })}
                  >
                    {sortByNameAsc([...GUARDIAN_RELATIONS]).map((rel) => (
                      <option key={rel} value={rel}>
                        {rel}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Guardian Phone</label>
                  <Input
                    value={form.guardianPhone}
                    onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                    placeholder="+8801..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Guardian NID / Passport</label>
                  <Input
                    value={form.guardianNid}
                    onChange={(e) => setForm({ ...form, guardianNid: e.target.value })}
                    placeholder="National ID or Passport"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Guardian Address</label>
                <Input
                  value={form.guardianAddress}
                  onChange={(e) => setForm({ ...form, guardianAddress: e.target.value })}
                  placeholder="House, road, area, city"
                />
              </div>
              <PhotoUploader
                category="guardians"
                label="Guardian Photo (optional)"
                shape="circle"
                compact
                enableCamera
                fallbackName={form.guardianName || 'Guardian'}
                value={form.guardianPhotoUrl}
                onChange={(url) => setForm((f) => ({ ...f, guardianPhotoUrl: url ?? '' }))}
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Register Patient'}
              </Button>
            </div>
          </form>
        </QuickModal>
      )}
    </Stagger>
  );
}
