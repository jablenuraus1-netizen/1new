import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileDown,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadAuthedFile } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { MasterColumn, MasterRowAction, MasterTable } from '../../components/ui/MasterTable';
import { ConfirmDialog, QuickModal } from '../../components/ui/QuickModal';
import { Avatar } from '../../components/ui/Avatar';
import { PhotoUploader } from '../../components/ui/PhotoUploader';
import { fmtCurrency, fmtDateOnly, fmtEnum, sortByNameAsc } from '../../lib/utils';
import { Item, Stagger } from "../../motion";

const STATUS_OPTIONS = [
  'APPLIED',
  'ENROLLED',
  'ACTIVE',
  'EXTENDED',
  'COMPLETED',
  'WITHDRAWN',
  'TERMINATED',
  'CONVERTED',
] as const;

const statusTone = (s: string): 'emerald' | 'blue' | 'amber' | 'rose' => {
  if (s === 'ACTIVE' || s === 'CONVERTED') return 'emerald';
  if (s === 'COMPLETED' || s === 'ENROLLED') return 'blue';
  if (s === 'EXTENDED' || s === 'APPLIED') return 'amber';
  return 'rose';
};

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  gender: 'FEMALE',
  dateOfBirth: '',
  address: '',
  emergencyContact: '',
  avatarUrl: '',
  departmentId: '',
  trainingDesignation: 'Clinical Trainee',
  trainingProgram: 'Clinical Rotation & Hospital Operations',
  supervisorId: '',
  startDate: new Date().toISOString().slice(0, 10),
  endDate: '',
  durationMonths: '6',
  stipend: '8000',
  status: 'ENROLLED',
  notes: '',
};

export function TraineesPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [profileTab, setProfileTab] = useState<'overview' | 'attendance' | 'evaluations' | 'lifecycle' | 'documents'>('overview');
  const [delTarget, setDelTarget] = useState<any | null>(null);
  const [convertTarget, setConvertTarget] = useState<any | null>(null);
  const [convertForm, setConvertForm] = useState({ designation: '', employmentType: 'PROBATIONARY', baseSalary: '25000' });

  const [attForm, setAttForm] = useState({ date: new Date().toISOString().slice(0, 10), status: 'PRESENT', notes: '' });
  const [evalForm, setEvalForm] = useState({
    evaluatorId: '',
    evaluatorName: '',
    periodLabel: 'Mid-Program Review',
    technicalScore: '80',
    conductScore: '85',
    attendanceScore: '90',
    supervisorRemarks: '',
    recommendation: 'CONTINUE',
  });
  const [statusForm, setStatusForm] = useState({ status: 'ACTIVE', endDate: '', notes: '' });
  const [docForm, setDocForm] = useState({ title: '', docType: 'Academic Transcript', fileUrl: '' });

  const { data: trainees = [], isLoading, error, refetch } = useQuery<any[]>({
    queryKey: ['trainees'],
    queryFn: () => apiFetch('/trainees'),
  });
  const { data: summary } = useQuery<any>({
    queryKey: ['trainees-summary'],
    queryFn: () => apiFetch('/trainees/summary'),
  });
  const { data: departments = [] } = useQuery<any[]>({
    queryKey: ['departments'],
    queryFn: () => apiFetch('/departments'),
  });
  const { data: empRes } = useQuery<any>({
    queryKey: ['employees', 'all'],
    queryFn: () => apiFetch('/employees?limit=500&sortBy=name&sortDir=asc'),
  });
  const { data: profile, refetch: refetchProfile } = useQuery<any>({
    queryKey: ['trainee-profile', profileId],
    queryFn: () => apiFetch(`/trainees/${profileId}`),
    enabled: Boolean(profileId),
  });

  const employees: any[] = Array.isArray(empRes) ? empRes : (empRes?.items ?? []);
  const sortedDepartments = useMemo(() => sortByNameAsc(departments, (d: any) => d.name ?? ''), [departments]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ['trainees'] });
    qc.invalidateQueries({ queryKey: ['trainees-summary'] });
    if (profileId) refetchProfile();
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (t: any) => {
    setEditing(t);
    setForm({
      firstName: t.firstName ?? '',
      lastName: t.lastName ?? '',
      email: t.email ?? '',
      phone: t.phone ?? '',
      gender: t.gender ?? 'OTHER',
      dateOfBirth: t.dateOfBirth ? String(t.dateOfBirth).slice(0, 10) : '',
      address: t.address ?? '',
      emergencyContact: t.emergencyContact ?? '',
      avatarUrl: t.avatarUrl ?? '',
      departmentId: t.departmentId ?? '',
      trainingDesignation: t.trainingDesignation ?? '',
      trainingProgram: t.trainingProgram ?? '',
      supervisorId: t.supervisorId ?? '',
      startDate: t.startDate ? String(t.startDate).slice(0, 10) : '',
      endDate: t.endDate ? String(t.endDate).slice(0, 10) : '',
      durationMonths: String(t.durationMonths ?? 6),
      stipend: String(t.stipend ?? 0),
      status: t.status ?? 'APPLIED',
      notes: t.notes ?? '',
    });
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch(editing ? `/trainees/${editing.id}` : '/trainees', {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify({
          ...form,
          durationMonths: Number(form.durationMonths),
          stipend: Number(form.stipend),
          departmentId: form.departmentId || null,
          supervisorId: form.supervisorId || null,
          dateOfBirth: form.dateOfBirth || null,
          endDate: form.endDate || null,
          avatarUrl: form.avatarUrl.trim() || null,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success(editing ? 'Trainee updated' : 'Trainee registered');
      setModalOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/trainees/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Trainee removed');
      setDelTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const attMut = useMutation({
    mutationFn: () =>
      apiFetch(`/trainees/${profileId}/attendance`, {
        method: 'POST',
        body: JSON.stringify(attForm),
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Attendance recorded');
      setAttForm((f) => ({ ...f, notes: '' }));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const evalMut = useMutation({
    mutationFn: () =>
      apiFetch(`/trainees/${profileId}/evaluations`, {
        method: 'POST',
        body: JSON.stringify({
          ...evalForm,
          evaluatorId: evalForm.evaluatorId || null,
          technicalScore: Number(evalForm.technicalScore),
          conductScore: Number(evalForm.conductScore),
          attendanceScore: Number(evalForm.attendanceScore),
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Evaluation saved');
      setEvalForm((f) => ({ ...f, supervisorRemarks: '' }));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusMut = useMutation({
    mutationFn: () =>
      apiFetch(`/trainees/${profileId}/status`, {
        method: 'POST',
        body: JSON.stringify({
          status: statusForm.status,
          endDate: statusForm.endDate || null,
          notes: statusForm.notes || null,
        }),
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Trainee lifecycle status updated');
      setStatusForm((f) => ({ ...f, notes: '' }));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const docMut = useMutation({
    mutationFn: () =>
      apiFetch(`/trainees/${profileId}/documents`, {
        method: 'POST',
        body: JSON.stringify(docForm),
      }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Document linked');
      setDocForm({ title: '', docType: 'Academic Transcript', fileUrl: '' });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const convertMut = useMutation({
    mutationFn: () =>
      apiFetch(`/trainees/${convertTarget.id}/convert-to-employee`, {
        method: 'POST',
        body: JSON.stringify({
          designation: convertForm.designation || convertTarget.trainingDesignation,
          employmentType: convertForm.employmentType,
          baseSalary: Number(convertForm.baseSalary),
        }),
      }),
    onSuccess: (res: any) => {
      invalidateAll();
      qc.invalidateQueries({ queryKey: ['employees'] });
      toast.success(`Converted to employee ${res?.employee?.employeeCode ?? ''}`);
      setConvertTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const columns: MasterColumn<any>[] = useMemo(
    () => [
      {
        id: 'traineeCode',
        label: 'Trainee ID',
        accessor: (r) => r.traineeCode,
        sortable: true,
        minWidth: 105,
        render: (r) => <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">{r.traineeCode}</span>,
      },
      {
        id: 'name',
        label: 'Trainee',
        accessor: (r) => `${r.firstName} ${r.lastName}`.trim(),
        sortable: true,
        minWidth: 205,
        mobilePrimary: true,
        render: (r) => (
          <div className="flex items-center gap-2.5">
            <Avatar src={r.avatarUrl} name={`${r.firstName} ${r.lastName}`} size="sm" />
            <div className="min-w-0 leading-tight">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {r.firstName} {r.lastName}
              </div>
              <div className="text-xs text-slate-500">{r.email}</div>
            </div>
          </div>
        ),
      },
      {
        id: 'program',
        label: 'Program / Dept',
        accessor: (r) => `${r.trainingProgram} ${r.department?.name ?? ''}`,
        minWidth: 200,
        mobileSecondary: true,
        render: (r) => (
          <div className="text-xs leading-tight">
            <div className="font-medium text-slate-800 dark:text-slate-200">{r.trainingProgram}</div>
            <div className="text-slate-500">
              {r.trainingDesignation} · {r.department?.name ?? 'Unassigned'}
            </div>
          </div>
        ),
      },
      {
        id: 'supervisor',
        label: 'Supervisor',
        accessor: (r) => (r.supervisor ? `${r.supervisor.firstName} ${r.supervisor.lastName}` : 'Unassigned'),
        minWidth: 145,
        render: (r) => (
          <span className="text-xs text-slate-700 dark:text-slate-300">
            {r.supervisor ? `${r.supervisor.firstName} ${r.supervisor.lastName}` : '—'}
          </span>
        ),
      },
      {
        id: 'period',
        label: 'Period',
        accessor: (r) => r.startDate,
        sortable: true,
        minWidth: 130,
        render: (r) => (
          <div className="text-xs font-mono leading-tight text-slate-600 dark:text-slate-300">
            <div>{fmtDateOnly(r.startDate)}</div>
            <div className="text-slate-400">to {r.endDate ? fmtDateOnly(r.endDate) : '—'}</div>
          </div>
        ),
      },
      {
        id: 'stipend',
        label: 'Stipend',
        accessor: (r) => Number(r.stipend ?? 0),
        sortable: true,
        minWidth: 95,
        render: (r) => <span className="font-mono text-xs">{fmtCurrency(Number(r.stipend ?? 0))}</span>,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: (r) => r.status,
        sortable: true,
        filterType: 'select',
        filterOptions: STATUS_OPTIONS.map((s) => ({ value: s, label: fmtEnum(s) })),
        minWidth: 110,
        render: (r) => <Badge tone={statusTone(r.status)}>{fmtEnum(r.status)}</Badge>,
      },
    ],
    [],
  );

  const rowActions: MasterRowAction<any>[] = useMemo(
    () => [
      {
        id: 'view',
        label: 'Profile',
        icon: <Eye className="h-3.5 w-3.5" />,
        onClick: (t) => {
          setProfileId(t.id);
          setStatusForm({ status: t.status, endDate: t.endDate ? String(t.endDate).slice(0, 10) : '', notes: '' });
          setProfileTab('overview');
        },
      },
      {
        id: 'certificate',
        label: 'Letter',
        icon: <FileText className="h-3.5 w-3.5" />,
        onClick: (t) => navigate(`/hr-documents?tab=generator&recipientType=TRAINEE&traineeId=${t.id}`),
      },
      {
        id: 'edit',
        label: 'Edit',
        icon: <Pencil className="h-3.5 w-3.5" />,
        onClick: openEdit,
      },
      {
        id: 'convert',
        label: 'Convert',
        icon: <UserCheck className="h-3.5 w-3.5" />,
        hidden: (t) => t.status === 'CONVERTED' || Boolean(t.convertedEmployeeId),
        onClick: (t) => {
          setConvertTarget(t);
          setConvertForm({ designation: t.trainingDesignation, employmentType: 'PROBATIONARY', baseSalary: '25000' });
        },
      },
      {
        id: 'delete',
        label: 'Delete',
        variant: 'danger',
        icon: <Trash2 className="h-3.5 w-3.5" />,
        onClick: (t) => setDelTarget(t),
      },
    ],
    [navigate],
  );

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        title="Trainee Management"
        description="Dedicated trainee lifecycle tracking: enrollment, attendance, supervisor evaluations, completion certificates, and conversion to staff."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => downloadAuthedFile('/trainees/export/csv', 'trainees-export.csv').catch((e) => toast.error(e.message))}>
              <FileDown className="h-4 w-4" /> Export CSV
            </Button>
            <Button variant="secondary" onClick={() => navigate('/hr-documents?tab=generator&recipientType=TRAINEE')}>
              <Award className="h-4 w-4" /> Trainee Certificates
            </Button>
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" /> Register Trainee
            </Button>
          </div>
        }
      /></Item>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Item><KpiCard title="Total Trainees" value={summary?.total ?? trainees.length} icon={Users} tone="sky" subtitle="Registered records" loading={isLoading} /></Item>
        <Item><KpiCard title="Active Trainees" value={summary?.active ?? 0} icon={GraduationCap} tone="aqua" subtitle="Enrolled / Active" loading={isLoading} /></Item>
        <Item><KpiCard title="Completed" value={summary?.completed ?? 0} icon={CheckCircle2} tone="lime" subtitle="Finished / Converted" loading={isLoading} /></Item>
        <Item><KpiCard title="Due in 30 Days" value={summary?.upcomingCompletions ?? 0} icon={Clock} tone="butter" subtitle="Upcoming completion" loading={isLoading} /></Item>
        <Item><KpiCard
          title="Pending Reviews"
          value={summary?.pendingEvaluations ?? 0}
          icon={ClipboardList}
          tone="butter"
          subtitle={summary?.attendanceRatePct !== null && summary?.attendanceRatePct !== undefined ? `Attendance ${summary.attendanceRatePct}%` : 'No attendance yet'}
          loading={isLoading}
        /></Item>
      </div>

      <Item>{summary?.departmentBreakdown?.length > 0 && (
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5">Department Distribution</p>
          <div className="flex flex-wrap gap-2">
            {summary.departmentBreakdown.map((d: any) => (
              <div key={d.department} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-1.5 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">{d.department}:</span>{' '}
                <span className="font-mono font-bold text-teal-700 dark:text-teal-400">{d.count}</span>
              </div>
            ))}
          </div>
        </Card>
      )}</Item>

      <Item><MasterTable
        tableId="trainees"
        data={trainees}
        columns={columns}
        rowActions={rowActions}
        loading={isLoading}
        error={error ? (error as Error).message : null}
        onRetry={() => refetch()}
        searchPlaceholder="Search trainee ID, name, program, email..."
        searchFields={(r) =>
          [r.traineeCode, r.firstName, r.lastName, r.email, r.trainingProgram, r.trainingDesignation, r.department?.name]
            .filter(Boolean)
            .join(' ')
        }
        emptyTitle="No trainees registered yet"
        emptyDescription="Register your first trainee to manage rotations, evaluations, attendance, and completion certificates."
      /></Item>

      {modalOpen && (
        <QuickModal title={editing ? `Edit Trainee — ${editing.traineeCode}` : 'Register Trainee'} size="lg" onClose={() => setModalOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}>
            <PhotoUploader
              category="staff"
              label="Trainee Photo (optional)"
              shape="circle"
              compact
              fallbackName={`${form.firstName} ${form.lastName}`.trim() || 'Trainee'}
              value={form.avatarUrl}
              onChange={(url) => setForm((f) => ({ ...f, avatarUrl: url ?? '' }))}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block text-xs font-medium mb-1">First Name *</label><Input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Last Name *</label><Input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Email *</label><Input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Phone *</label><Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div>
                <label className="block text-xs font-medium mb-1">Gender</label>
                <Select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </Select>
              </div>
              <div><label className="block text-xs font-medium mb-1">Emergency Contact</label><Input value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })} placeholder="Name & phone" /></div>
              <div>
                <label className="block text-xs font-medium mb-1">Department</label>
                <Select value={form.departmentId} onChange={(e) => setForm({ ...form, departmentId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {sortedDepartments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Supervisor</label>
                <Select value={form.supervisorId} onChange={(e) => setForm({ ...form, supervisorId: e.target.value })}>
                  <option value="">Select supervisor...</option>
                  {employees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName} ({emp.employeeCode})
                    </option>
                  ))}
                </Select>
              </div>
              <div><label className="block text-xs font-medium mb-1">Training Designation *</label><Input required value={form.trainingDesignation} onChange={(e) => setForm({ ...form, trainingDesignation: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Training Program *</label><Input required value={form.trainingProgram} onChange={(e) => setForm({ ...form, trainingProgram: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Start Date *</label><Input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">End Date</label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Duration (Months)</label><Input type="number" min={1} max={60} value={form.durationMonths} onChange={(e) => setForm({ ...form, durationMonths: e.target.value })} /></div>
              <div><label className="block text-xs font-medium mb-1">Monthly Stipend (৳)</label><Input type="number" min={0} step="0.01" value={form.stipend} onChange={(e) => setForm({ ...form, stipend: e.target.value })} /></div>
              {!editing && (
                <div>
                  <label className="block text-xs font-medium mb-1">Initial Status</label>
                  <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {STATUS_OPTIONS.filter((s) => s !== 'CONVERTED').map((s) => <option key={s} value={s}>{fmtEnum(s)}</option>)}
                  </Select>
                </div>
              )}
              <div className="sm:col-span-2"><label className="block text-xs font-medium mb-1">Notes</label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saveMut.isPending}>Save Trainee</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {profileId && profile && (
        <QuickModal title={`Trainee Profile — ${profile.traineeCode}`} size="xl" onClose={() => setProfileId(null)}>
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <Avatar src={profile.avatarUrl} name={`${profile.firstName} ${profile.lastName}`} size="lg" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {profile.firstName} {profile.lastName}
                  </h3>
                  <p className="text-slate-500">{profile.trainingDesignation} · {profile.trainingProgram}</p>
                  <div className="mt-1"><Badge tone={statusTone(profile.status)}>{fmtEnum(profile.status)}</Badge></div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => navigate(`/hr-documents?tab=generator&recipientType=TRAINEE&traineeId=${profile.id}&docType=TRAINEE_APPOINTMENT_LETTER`)}
                >
                  Appointment Letter
                </Button>
                <Button
                  size="sm"
                  onClick={() => navigate(`/hr-documents?tab=generator&recipientType=TRAINEE&traineeId=${profile.id}&docType=TRAINEE_COMPLETION_CERTIFICATE`)}
                >
                  <Award className="h-3.5 w-3.5" /> Completion Certificate
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
              {(['overview', 'attendance', 'evaluations', 'lifecycle', 'documents'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setProfileTab(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    profileTab === tab
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <p className="font-semibold uppercase text-slate-500">Training Details</p>
                  <p>Department: <strong>{profile.department?.name ?? 'Unassigned'}</strong></p>
                  <p>Supervisor: <strong>{profile.supervisor ? `${profile.supervisor.firstName} ${profile.supervisor.lastName}` : 'Unassigned'}</strong></p>
                  <p>Period: <strong>{fmtDateOnly(profile.startDate)} → {profile.endDate ? fmtDateOnly(profile.endDate) : '—'}</strong></p>
                  <p>Duration: <strong>{profile.durationMonths} months</strong> · Stipend: <strong className="font-mono">{fmtCurrency(Number(profile.stipend ?? 0))}</strong></p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                  <p className="font-semibold uppercase text-slate-500">Contact &amp; Emergency</p>
                  <p>Email: <strong>{profile.email}</strong></p>
                  <p>Phone: <strong className="font-mono">{profile.phone}</strong></p>
                  <p>Emergency: <strong>{profile.emergencyContact ?? '—'}</strong></p>
                  <p>Address: <strong>{profile.address ?? '—'}</strong></p>
                </div>
                <div className="sm:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="font-semibold uppercase text-slate-500 mb-1.5">Issued HR Letters &amp; Certificates ({(profile.hrDocuments ?? []).length})</p>
                  {(profile.hrDocuments ?? []).length === 0 ? (
                    <p className="text-slate-400">No HR letters generated yet for this trainee.</p>
                  ) : (
                    (profile.hrDocuments ?? []).map((d: any) => (
                      <div key={d.id} className="flex items-center justify-between py-1.5 border-b border-slate-200 dark:border-slate-800 last:border-0">
                        <div>
                          <span className="font-mono font-semibold text-teal-700 dark:text-teal-400">{d.referenceNumber}</span> · {d.title} ({d.languageMode})
                        </div>
                        <Badge tone={d.status === 'ISSUED' ? 'emerald' : 'amber'}>{fmtEnum(d.status)}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {profileTab === 'attendance' && (
              <div className="space-y-3">
                <form className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end" onSubmit={(e) => { e.preventDefault(); attMut.mutate(); }}>
                  <div><label className="block mb-1 font-medium">Date</label><Input type="date" required value={attForm.date} onChange={(e) => setAttForm({ ...attForm, date: e.target.value })} /></div>
                  <div>
                    <label className="block mb-1 font-medium">Status</label>
                    <Select value={attForm.status} onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}>
                      <option value="PRESENT">Present</option>
                      <option value="ABSENT">Absent</option>
                      <option value="LATE">Late</option>
                      <option value="HALF_DAY">Half Day</option>
                      <option value="LEAVE">Leave</option>
                    </Select>
                  </div>
                  <div><label className="block mb-1 font-medium">Notes</label><Input value={attForm.notes} onChange={(e) => setAttForm({ ...attForm, notes: e.target.value })} /></div>
                  <Button type="submit" disabled={attMut.isPending}><CalendarCheck className="h-3.5 w-3.5" /> Record</Button>
                </form>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
                  {(profile.attendances ?? []).length === 0 ? (
                    <p className="p-3 text-slate-400">No attendance logged yet.</p>
                  ) : (
                    (profile.attendances ?? []).map((a: any) => (
                      <div key={a.id} className="flex items-center justify-between px-3 py-2">
                        <span className="font-mono">{fmtDateOnly(a.date)}</span>
                        <span className="text-slate-500">{a.notes ?? '—'}</span>
                        <Badge tone={a.status === 'PRESENT' ? 'emerald' : a.status === 'ABSENT' ? 'rose' : 'amber'}>{fmtEnum(a.status)}</Badge>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {profileTab === 'evaluations' && (
              <div className="space-y-3">
                <form className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2.5" onSubmit={(e) => { e.preventDefault(); evalMut.mutate(); }}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div><label className="block mb-1 font-medium">Evaluator Name *</label><Input required value={evalForm.evaluatorName} onChange={(e) => setEvalForm({ ...evalForm, evaluatorName: e.target.value })} /></div>
                    <div><label className="block mb-1 font-medium">Period Label *</label><Input required value={evalForm.periodLabel} onChange={(e) => setEvalForm({ ...evalForm, periodLabel: e.target.value })} /></div>
                    <div>
                      <label className="block mb-1 font-medium">Recommendation</label>
                      <Select value={evalForm.recommendation} onChange={(e) => setEvalForm({ ...evalForm, recommendation: e.target.value })}>
                        <option value="CONTINUE">Continue</option>
                        <option value="EXTEND">Extend</option>
                        <option value="COMPLETE">Complete</option>
                        <option value="CONVERT">Convert to Staff</option>
                        <option value="TERMINATE">Terminate</option>
                      </Select>
                    </div>
                    <div><label className="block mb-1 font-medium">Technical (0–100)</label><Input type="number" min={0} max={100} value={evalForm.technicalScore} onChange={(e) => setEvalForm({ ...evalForm, technicalScore: e.target.value })} /></div>
                    <div><label className="block mb-1 font-medium">Conduct (0–100)</label><Input type="number" min={0} max={100} value={evalForm.conductScore} onChange={(e) => setEvalForm({ ...evalForm, conductScore: e.target.value })} /></div>
                    <div><label className="block mb-1 font-medium">Attendance (0–100)</label><Input type="number" min={0} max={100} value={evalForm.attendanceScore} onChange={(e) => setEvalForm({ ...evalForm, attendanceScore: e.target.value })} /></div>
                  </div>
                  <Textarea rows={2} placeholder="Supervisor remarks..." value={evalForm.supervisorRemarks} onChange={(e) => setEvalForm({ ...evalForm, supervisorRemarks: e.target.value })} />
                  <div className="flex justify-end"><Button type="submit" disabled={evalMut.isPending}>Save Evaluation</Button></div>
                </form>
                <div className="space-y-2">
                  {(profile.evaluations ?? []).map((ev: any) => (
                    <div key={ev.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                      <div className="flex justify-between items-center">
                        <strong>{ev.periodLabel} — {ev.evaluatorName}</strong>
                        <Badge tone={ev.overallScore >= 70 ? 'emerald' : 'amber'}>{ev.overallScore}/100 ({fmtEnum(ev.rating)})</Badge>
                      </div>
                      <p className="text-slate-500 mt-1">Tech {ev.technicalScore} · Conduct {ev.conductScore} · Attendance {ev.attendanceScore} · Rec: {fmtEnum(ev.recommendation)}</p>
                      {ev.supervisorRemarks && <p className="mt-1 text-slate-700 dark:text-slate-300">{ev.supervisorRemarks}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {profileTab === 'lifecycle' && (
              <form className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-3" onSubmit={(e) => { e.preventDefault(); statusMut.mutate(); }}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block mb-1 font-medium">New Lifecycle Status</label>
                    <Select value={statusForm.status} onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}>
                      {STATUS_OPTIONS.filter((s) => s !== 'CONVERTED').map((s) => <option key={s} value={s}>{fmtEnum(s)}</option>)}
                    </Select>
                  </div>
                  <div><label className="block mb-1 font-medium">Updated End Date (if extended)</label><Input type="date" value={statusForm.endDate} onChange={(e) => setStatusForm({ ...statusForm, endDate: e.target.value })} /></div>
                </div>
                <Textarea rows={2} placeholder="Reason / remarks for status transition..." value={statusForm.notes} onChange={(e) => setStatusForm({ ...statusForm, notes: e.target.value })} />
                <div className="flex justify-end"><Button type="submit" disabled={statusMut.isPending}>Update Lifecycle Status</Button></div>
                {profile.notes && <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-2.5 whitespace-pre-wrap text-slate-600 dark:text-slate-300">{profile.notes}</div>}
              </form>
            )}

            {profileTab === 'documents' && (
              <div className="space-y-3">
                <form className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end" onSubmit={(e) => { e.preventDefault(); docMut.mutate(); }}>
                  <div><label className="block mb-1 font-medium">Title *</label><Input required value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} /></div>
                  <div><label className="block mb-1 font-medium">Type *</label><Input required value={docForm.docType} onChange={(e) => setDocForm({ ...docForm, docType: e.target.value })} /></div>
                  <div><label className="block mb-1 font-medium">File URL *</label><Input required placeholder="/uploads/..." value={docForm.fileUrl} onChange={(e) => setDocForm({ ...docForm, fileUrl: e.target.value })} /></div>
                  <Button type="submit" disabled={docMut.isPending}>Attach</Button>
                </form>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800">
                  {(profile.documents ?? []).length === 0 ? (
                    <p className="p-3 text-slate-400">No supporting documents attached yet.</p>
                  ) : (
                    (profile.documents ?? []).map((d: any) => (
                      <div key={d.id} className="flex items-center justify-between px-3 py-2">
                        <div><strong>{d.title}</strong> · <span className="text-slate-500">{d.docType}</span></div>
                        <span className="font-mono text-slate-500">{fmtDateOnly(d.uploadedAt)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </QuickModal>
      )}

      {convertTarget && (
        <QuickModal title={`Convert Trainee to Employee — ${convertTarget.traineeCode}`} onClose={() => setConvertTarget(null)}>
          <form className="space-y-3 text-xs" onSubmit={(e) => { e.preventDefault(); convertMut.mutate(); }}>
            <p className="text-slate-600 dark:text-slate-300">
              Create a permanent/staff employee record for <strong>{convertTarget.firstName} {convertTarget.lastName}</strong> and mark this trainee as Converted.
            </p>
            <div><label className="block font-medium mb-1">Designation</label><Input required value={convertForm.designation} onChange={(e) => setConvertForm({ ...convertForm, designation: e.target.value })} /></div>
            <div>
              <label className="block font-medium mb-1">Employment Category</label>
              <Select value={convertForm.employmentType} onChange={(e) => setConvertForm({ ...convertForm, employmentType: e.target.value })}>
                <option value="PROBATIONARY">Probationary</option>
                <option value="PERMANENT">Permanent</option>
                <option value="CONTRACTUAL">Contractual</option>
                <option value="TEMPORARY">Temporary</option>
                <option value="CONSULTANT">Consultant</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div><label className="block font-medium mb-1">Starting Monthly Salary (৳)</label><Input type="number" min={0} step="0.01" value={convertForm.baseSalary} onChange={(e) => setConvertForm({ ...convertForm, baseSalary: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setConvertTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={convertMut.isPending}>Convert to Employee</Button>
            </div>
          </form>
        </QuickModal>
      )}

      <Item><ConfirmDialog
        open={Boolean(delTarget)}
        title="Delete Trainee"
        message={delTarget ? `Remove trainee ${delTarget.firstName} ${delTarget.lastName} (${delTarget.traineeCode})?` : ''}
        confirmLabel="Delete"
        loading={delMut.isPending}
        onCancel={() => setDelTarget(null)}
        onConfirm={() => delTarget && delMut.mutate(delTarget.id)}
      /></Item>
    </Stagger>
  );
}
