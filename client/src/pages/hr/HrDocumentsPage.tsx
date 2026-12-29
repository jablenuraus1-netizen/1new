import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  FileDown,
  FileText,
  Languages,
  Printer,
  Send,
  ShieldAlert,
  Sparkles,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadAuthedFile } from '../../lib/api';
import { Badge, Button, Card, Input, PageHeader, Select, Textarea } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { MasterColumn, MasterRowAction, MasterTable } from '../../components/ui/MasterTable';
import { QuickModal } from '../../components/ui/QuickModal';
import { fmtDateOnly, fmtEnum } from '../../lib/utils';
import { Item, Stagger } from "../../motion";

const docStatusTone = (s: string): 'emerald' | 'blue' | 'amber' | 'rose' | 'neutral' => {
  if (s === 'ISSUED') return 'emerald';
  if (s === 'APPROVED') return 'blue';
  if (s === 'PENDING_APPROVAL') return 'amber';
  if (s === 'REJECTED' || s === 'CANCELLED') return 'rose';
  return 'neutral';
};

const LANG_MODES = [
  { id: 'BN', label: 'বাংলা (Bangla)' },
  { id: 'EN', label: 'English' },
  { id: 'BILINGUAL', label: 'বাংলা + English' },
] as const;

const PLACEHOLDERS = [
  '{{employee_name}}',
  '{{employee_id}}',
  '{{designation}}',
  '{{department}}',
  '{{joining_date}}',
  '{{termination_date}}',
  '{{last_working_day}}',
  '{{letter_date}}',
  '{{reference_number}}',
  '{{authorized_signatory}}',
];

export function HrDocumentsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as 'register' | 'generator' | 'templates') || 'register';

  const [tab, setTab] = useState<'register' | 'generator' | 'templates'>(initialTab);
  const [previewDoc, setPreviewDoc] = useState<any | null>(null);
  const [statusModalDoc, setStatusModalDoc] = useState<any | null>(null);
  const [statusUpdate, setStatusUpdate] = useState({ targetStatus: 'TERMINATED', reason: '', confirm: false });
  const [clearanceTarget, setClearanceTarget] = useState<any | null>(null);
  const [clearanceStatus, setClearanceStatus] = useState('CLEARED');
  const [clearanceRemarks, setClearanceRemarks] = useState('');

  // Independent generator form state — switching language mode NEVER clears entered data!
  const [gen, setGen] = useState({
    docType: searchParams.get('docType') || 'APPOINTMENT_LETTER',
    recipientType: (searchParams.get('recipientType') as 'EMPLOYEE' | 'TRAINEE') || 'EMPLOYEE',
    employeeId: searchParams.get('employeeId') || '',
    traineeId: searchParams.get('traineeId') || '',
    languageMode: 'EN' as 'BN' | 'EN' | 'BILINGUAL',
    bilingualOrder: 'BN_FIRST' as 'BN_FIRST' | 'EN_FIRST',
    localizeDigits: true,
    letterDate: new Date().toISOString().slice(0, 10),
    effectiveDate: new Date().toISOString().slice(0, 10),
    terminationDate: '',
    lastWorkingDay: '',
    noticePeriod: '30 days',
    reason: '',
    remarks: '',
    authorizedSignatory: 'Director of Human Resources',
    signatoryDesignation: 'Head of Human Resources',
  });

  const [generatedDraft, setGeneratedDraft] = useState<{
    referenceNumber: string;
    title: string;
    subject: string;
    bodyContent: string;
    closingContent: string;
    secondaryTitle: string | null;
    secondarySubject: string | null;
    secondaryBody: string | null;
    secondaryClosing: string | null;
    requiresApproval: boolean;
  } | null>(null);

  const [editingTpl, setEditingTpl] = useState<any | null>(null);

  const { data: docs = [], isLoading, error, refetch } = useQuery<any[]>({
    queryKey: ['hr-documents'],
    queryFn: () => apiFetch('/hr-documents'),
  });
  const { data: catalog = [] } = useQuery<any[]>({
    queryKey: ['hr-doc-catalog'],
    queryFn: () => apiFetch('/hr-documents/catalog'),
  });
  const { data: empRes } = useQuery<any>({
    queryKey: ['employees', 'all'],
    queryFn: () => apiFetch('/employees?limit=500&sortBy=name&sortDir=asc'),
  });
  const { data: trainees = [] } = useQuery<any[]>({
    queryKey: ['trainees'],
    queryFn: () => apiFetch('/trainees'),
  });

  const employees: any[] = Array.isArray(empRes) ? empRes : (empRes?.items ?? []);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'generator' || t === 'templates' || t === 'register') setTab(t);
  }, [searchParams]);

  const previewMut = useMutation({
    mutationFn: () =>
      apiFetch<any>('/hr-documents/preview', {
        method: 'POST',
        body: JSON.stringify({
          ...gen,
          employeeId: gen.recipientType === 'EMPLOYEE' ? gen.employeeId || null : null,
          traineeId: gen.recipientType === 'TRAINEE' ? gen.traineeId || null : null,
          terminationDate: gen.terminationDate || null,
          lastWorkingDay: gen.lastWorkingDay || null,
        }),
      }),
    onSuccess: (res) => {
      setGeneratedDraft({
        referenceNumber: res.referenceNumber,
        title: res.title,
        subject: res.subject,
        bodyContent: res.bodyContent,
        closingContent: res.closingContent,
        secondaryTitle: res.secondaryTitle ?? null,
        secondarySubject: res.secondarySubject ?? null,
        secondaryBody: res.secondaryBody ?? null,
        secondaryClosing: res.secondaryClosing ?? null,
        requiresApproval: Boolean(res.requiresApproval),
      });
      toast.success('Preview updated from live record');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveDocMut = useMutation({
    mutationFn: (saveStatus: 'DRAFT' | 'PENDING_APPROVAL') =>
      apiFetch<any>('/hr-documents', {
        method: 'POST',
        body: JSON.stringify({
          ...gen,
          employeeId: gen.recipientType === 'EMPLOYEE' ? gen.employeeId || null : null,
          traineeId: gen.recipientType === 'TRAINEE' ? gen.traineeId || null : null,
          terminationDate: gen.terminationDate || null,
          lastWorkingDay: gen.lastWorkingDay || null,
          title: generatedDraft?.title,
          subject: generatedDraft?.subject,
          bodyContent: generatedDraft?.bodyContent,
          closingContent: generatedDraft?.closingContent,
          secondaryTitle: generatedDraft?.secondaryTitle,
          secondarySubject: generatedDraft?.secondarySubject,
          secondaryBody: generatedDraft?.secondaryBody,
          secondaryClosing: generatedDraft?.secondaryClosing,
          referenceNumber: generatedDraft?.referenceNumber,
          status: saveStatus,
        }),
      }),
    onSuccess: (doc) => {
      qc.invalidateQueries({ queryKey: ['hr-documents'] });
      toast.success(`Document ${doc.referenceNumber} saved (${fmtEnum(doc.status)})`);
      setGeneratedDraft(null);
      setPreviewDoc(doc);
      setTab('register');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const actionMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'submit' | 'approve' | 'reject' | 'issue' }) =>
      apiFetch(`/hr-documents/${id}/${action}`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['hr-documents'] });
      toast.success(`Document ${vars.action} completed`);
      setPreviewDoc(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const clearanceMut = useMutation({
    mutationFn: () =>
      apiFetch(`/hr-documents/${clearanceTarget.id}/clearance`, {
        method: 'POST',
        body: JSON.stringify({ clearanceStatus, remarks: clearanceRemarks || null }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-documents'] });
      toast.success('Clearance status updated');
      setClearanceTarget(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const statusChangeMut = useMutation({
    mutationFn: () =>
      apiFetch(`/hr-documents/${statusModalDoc.id}/apply-status-change`, {
        method: 'POST',
        body: JSON.stringify({
          confirmExplicit: true,
          targetStatus: statusUpdate.targetStatus,
          reason: statusUpdate.reason,
        }),
      }),
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ['hr-documents'] });
      qc.invalidateQueries({ queryKey: ['employees'] });
      qc.invalidateQueries({ queryKey: ['trainees'] });
      toast.success(`${fmtEnum(res.updatedType)} status explicitly updated to ${fmtEnum(res.status)}`);
      setStatusModalDoc(null);
      setStatusUpdate({ targetStatus: 'TERMINATED', reason: '', confirm: false });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateTplMut = useMutation({
    mutationFn: () =>
      apiFetch(`/hr-documents/templates/${editingTpl.docType}`, {
        method: 'PATCH',
        body: JSON.stringify({
          titleEn: editingTpl.titleEn,
          titleBn: editingTpl.titleBn,
          subjectEn: editingTpl.subjectEn,
          subjectBn: editingTpl.subjectBn,
          bodyEn: editingTpl.bodyEn,
          bodyBn: editingTpl.bodyBn,
          closingEn: editingTpl.closingEn,
          closingBn: editingTpl.closingBn,
          bilingualOrder: editingTpl.bilingualOrder,
          requiresApproval: Boolean(editingTpl.requiresApproval),
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['hr-doc-catalog'] });
      toast.success('Template saved (new version recorded)');
      setEditingTpl(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleOpenPdf = (doc: any) => {
    downloadAuthedFile(`/hr-documents/${doc.id}/pdf`, `${doc.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, '-')}-${doc.languageMode}.pdf`).catch(
      (e: Error) => toast.error(e.message),
    );
  };

  const kpis = useMemo(() => {
    const issued = docs.filter((d) => d.status === 'ISSUED').length;
    const pending = docs.filter((d) => d.status === 'PENDING_APPROVAL').length;
    const bilingual = docs.filter((d) => d.languageMode === 'BILINGUAL' || d.languageMode === 'BN').length;
    const sepPendingClearance = docs.filter((d) => d.clearanceRequired && d.clearanceStatus !== 'CLEARED').length;
    return { total: docs.length, issued, pending, bilingual, sepPendingClearance };
  }, [docs]);

  const isTerminationSelected = ['TERMINATION_LETTER', 'RESIGNATION_ACCEPTANCE', 'RETIREMENT_LETTER', 'RELIEVING_LETTER'].includes(gen.docType);

  const columns: MasterColumn<any>[] = useMemo(
    () => [
      {
        id: 'referenceNumber',
        label: 'Ref #',
        accessor: (r) => r.referenceNumber,
        sortable: true,
        minWidth: 120,
        render: (r) => <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">{r.referenceNumber}</span>,
      },
      {
        id: 'recipient',
        label: 'Employee / Trainee',
        accessor: (r) =>
          r.recipientType === 'TRAINEE'
            ? `${r.trainee?.firstName ?? ''} ${r.trainee?.lastName ?? ''} ${r.trainee?.traineeCode ?? ''}`
            : `${r.employee?.firstName ?? ''} ${r.employee?.lastName ?? ''} ${r.employee?.employeeCode ?? ''}`,
        minWidth: 160,
        mobilePrimary: true,
        render: (r) => {
          const person = r.recipientType === 'TRAINEE' ? r.trainee : r.employee;
          const code = r.recipientType === 'TRAINEE' ? person?.traineeCode : person?.employeeCode;
          return (
            <div className="text-xs leading-tight">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                {person ? `${person.firstName} ${person.lastName}` : '—'}
              </div>
              <div className="text-slate-500">
                {code ?? '—'} · {person?.department?.name ?? '—'}
              </div>
            </div>
          );
        },
      },
      {
        id: 'title',
        label: 'Document',
        accessor: (r) => `${r.title} ${r.docType}`,
        minWidth: 160,
        wrap: true,
        mobileSecondary: true,
        render: (r) => (
          <div className="text-xs leading-tight">
            <div className="font-medium text-slate-800 dark:text-slate-200">{r.title}</div>
            <div className="text-slate-500">{fmtEnum(r.category)}</div>
          </div>
        ),
      },
      {
        id: 'languageMode',
        label: 'Language',
        accessor: (r) => r.languageMode,
        minWidth: 85,
        render: (r) => (
          <Badge tone={r.languageMode === 'BILINGUAL' ? 'blue' : r.languageMode === 'BN' ? 'emerald' : 'neutral'}>
            {r.languageMode === 'BN' ? 'বাংলা' : r.languageMode === 'BILINGUAL' ? 'BN + EN' : 'EN'}
          </Badge>
        ),
      },
      {
        id: 'letterDate',
        label: 'Issue Date',
        accessor: (r) => r.letterDate,
        sortable: true,
        minWidth: 100,
        render: (r) => <span className="font-mono text-xs">{fmtDateOnly(r.letterDate)}</span>,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: (r) => r.status,
        sortable: true,
        filterType: 'select',
        filterOptions: ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'ISSUED', 'REJECTED'].map((s) => ({ value: s, label: fmtEnum(s) })),
        minWidth: 140,
        render: (r) => <Badge tone={docStatusTone(r.status)}>{fmtEnum(r.status)}</Badge>,
      },
    ],
    [],
  );

  const rowActions: MasterRowAction<any>[] = useMemo(
    () => [
      { id: 'preview', label: 'View', icon: <Eye className="h-3.5 w-3.5" />, onClick: (d) => setPreviewDoc(d) },
      { id: 'pdf', label: 'PDF', icon: <FileDown className="h-3.5 w-3.5" />, onClick: handleOpenPdf },
      {
        id: 'status',
        label: 'Clearance',
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        hidden: (d) => !d.clearanceRequired,
        onClick: (d) => {
          setClearanceTarget(d);
          setClearanceStatus(d.clearanceStatus || 'PENDING');
          setClearanceRemarks(d.remarks || '');
        },
      },
    ],
    [],
  );

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        title="HR Letters & Documents"
        description="Centralized document register, 27 formal HR letter types, full Bangla / English / Bilingual templates, approvals, and Unicode PDF generation."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => downloadAuthedFile('/hr-documents/export/csv', 'hr-documents-register.csv').catch((e) => toast.error(e.message))}>
              <FileDown className="h-4 w-4" /> Export Register
            </Button>
            <Button onClick={() => setTab('generator')}>
              <Sparkles className="h-4 w-4" /> Generate Letter
            </Button>
          </div>
        }
      /></Item>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Item><KpiCard title="Document Types" value={catalog.length || 27} icon={FileText} tone="sky" subtitle="Official templates" /></Item>
        <Item><KpiCard title="Total Records" value={kpis.total} icon={FileText} tone="aqua" subtitle="Saved HR letters" loading={isLoading} /></Item>
        <Item><KpiCard title="Pending Approval" value={kpis.pending} icon={Send} tone="butter" subtitle="Awaiting sign-off" loading={isLoading} /></Item>
        <Item><KpiCard title="Issued" value={kpis.issued} icon={CheckCircle2} tone="lime" subtitle="Finalized & released" loading={isLoading} /></Item>
        <Item><KpiCard title="Bangla / Bilingual" value={kpis.bilingual} icon={Languages} tone="sky" subtitle={`${kpis.sepPendingClearance} clearance open`} loading={isLoading} /></Item>
      </div>

      <Item><div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        {[
          { id: 'register', label: `Document Register (${docs.length})` },
          { id: 'generator', label: 'Letter Generator' },
          { id: 'templates', label: `Templates (${catalog.length || 27})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-teal-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div></Item>

      <Item>{tab === 'register' && (
        <MasterTable
          tableId="hr-documents"
          data={docs}
          columns={columns}
          rowActions={rowActions}
          loading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          searchPlaceholder="Search ref #, employee, trainee, title..."
          searchFields={(r) =>
            [
              r.referenceNumber,
              r.title,
              r.subject,
              r.employee?.firstName,
              r.employee?.lastName,
              r.employee?.employeeCode,
              r.trainee?.firstName,
              r.trainee?.lastName,
              r.trainee?.traineeCode,
            ]
              .filter(Boolean)
              .join(' ')
          }
          emptyTitle="No HR letters generated yet"
          emptyDescription="Use the Letter Generator tab to issue appointment, experience, salary, termination, or trainee certificates in Bangla, English, or Bilingual mode."
        />
      )}</Item>

      <Item>{tab === 'generator' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <Card className="p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Configure HR Document</h3>
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-900">
                {LANG_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGen((g) => ({ ...g, languageMode: m.id }))}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                      gen.languageMode === m.id
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {isTerminationSelected && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Separation Safeguard:</strong> Creating, previewing, approving, or issuing this letter will{' '}
                  <strong>NOT</strong> automatically terminate or deactivate the employee. Status changes require a separate, explicit HR action.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Recipient Type</label>
                <Select
                  value={gen.recipientType}
                  onChange={(e) => setGen((g) => ({ ...g, recipientType: e.target.value as 'EMPLOYEE' | 'TRAINEE' }))}
                >
                  <option value="EMPLOYEE">Employee</option>
                  <option value="TRAINEE">Trainee</option>
                </Select>
              </div>
              <div>
                <label className="block font-medium mb-1">
                  {gen.recipientType === 'TRAINEE' ? 'Select Trainee *' : 'Select Employee *'}
                </label>
                {gen.recipientType === 'TRAINEE' ? (
                  <Select value={gen.traineeId} onChange={(e) => setGen((g) => ({ ...g, traineeId: e.target.value }))}>
                    <option value="">Choose trainee...</option>
                    {trainees.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.firstName} {t.lastName} ({t.traineeCode})
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Select value={gen.employeeId} onChange={(e) => setGen((g) => ({ ...g, employeeId: e.target.value }))}>
                    <option value="">Choose employee...</option>
                    {employees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.employeeCode})
                      </option>
                    ))}
                  </Select>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Document Type (27 Supported)</label>
                <Select value={gen.docType} onChange={(e) => setGen((g) => ({ ...g, docType: e.target.value }))}>
                  {catalog.map((c: any) => (
                    <option key={c.docType} value={c.docType}>
                      {c.labelEn} — {c.labelBn} ({fmtEnum(c.category)})
                    </option>
                  ))}
                </Select>
              </div>

              {gen.languageMode === 'BILINGUAL' && (
                <div>
                  <label className="block font-medium mb-1">Bilingual Order</label>
                  <Select
                    value={gen.bilingualOrder}
                    onChange={(e) => setGen((g) => ({ ...g, bilingualOrder: e.target.value as 'BN_FIRST' | 'EN_FIRST' }))}
                  >
                    <option value="BN_FIRST">বাংলা প্রথম (Bangla First)</option>
                    <option value="EN_FIRST">English First</option>
                  </Select>
                </div>
              )}

              <div className="flex items-center gap-2 pt-5">
                <input
                  id="localizeDigits"
                  type="checkbox"
                  checked={gen.localizeDigits}
                  onChange={(e) => setGen((g) => ({ ...g, localizeDigits: e.target.checked }))}
                />
                <label htmlFor="localizeDigits" className="text-xs text-slate-600 dark:text-slate-300">
                  Localize Bengali digits &amp; dates (০–৯)
                </label>
              </div>

              <div><label className="block font-medium mb-1">Letter / Issue Date</label><Input type="date" value={gen.letterDate} onChange={(e) => setGen({ ...gen, letterDate: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">Effective Date</label><Input type="date" value={gen.effectiveDate} onChange={(e) => setGen({ ...gen, effectiveDate: e.target.value })} /></div>
              {isTerminationSelected && (
                <>
                  <div><label className="block font-medium mb-1">Termination Date</label><Input type="date" value={gen.terminationDate} onChange={(e) => setGen({ ...gen, terminationDate: e.target.value })} /></div>
                  <div><label className="block font-medium mb-1">Last Working Day</label><Input type="date" value={gen.lastWorkingDay} onChange={(e) => setGen({ ...gen, lastWorkingDay: e.target.value })} /></div>
                  <div><label className="block font-medium mb-1">Notice Period</label><Input value={gen.noticePeriod} onChange={(e) => setGen({ ...gen, noticePeriod: e.target.value })} placeholder="30 days / ৩০ দিন" /></div>
                </>
              )}
              <div><label className="block font-medium mb-1">Authorized Signatory</label><Input value={gen.authorizedSignatory} onChange={(e) => setGen({ ...gen, authorizedSignatory: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">Signatory Designation</label><Input value={gen.signatoryDesignation} onChange={(e) => setGen({ ...gen, signatoryDesignation: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className="block font-medium mb-1">Reason / Subject Note</label><Textarea rows={2} value={gen.reason} onChange={(e) => setGen({ ...gen, reason: e.target.value })} placeholder="Optional reason, increment note, or notice detail..." /></div>
              <div className="sm:col-span-2"><label className="block font-medium mb-1">Remarks</label><Input value={gen.remarks} onChange={(e) => setGen({ ...gen, remarks: e.target.value })} /></div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" onClick={() => previewMut.mutate()} disabled={previewMut.isPending}>
                <Eye className="h-4 w-4" /> Populate &amp; Preview
              </Button>
              {generatedDraft && (
                <>
                  <Button type="button" variant="secondary" onClick={() => saveDocMut.mutate('DRAFT')} disabled={saveDocMut.isPending}>
                    Save Draft
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => saveDocMut.mutate('PENDING_APPROVAL')} disabled={saveDocMut.isPending}>
                    <Send className="h-4 w-4" /> Submit for Approval
                  </Button>
                </>
              )}
            </div>
          </Card>

          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Editable Live Preview</h3>
              {generatedDraft && <span className="font-mono text-xs text-teal-700 dark:text-teal-400">{generatedDraft.referenceNumber}</span>}
            </div>
            {!generatedDraft ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                Select a recipient, document type, and language mode (<strong>বাংলা</strong>, <strong>English</strong>, or <strong>বাংলা + English</strong>), then click <strong>Populate &amp; Preview</strong>.
                <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {PLACEHOLDERS.slice(0, 6).map((ph) => (
                    <span key={ph} className="font-mono text-[10px] rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">{ph}</span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                <div><label className="block font-medium mb-1">Title</label><Input value={generatedDraft.title} onChange={(e) => setGeneratedDraft({ ...generatedDraft, title: e.target.value })} /></div>
                <div><label className="block font-medium mb-1">Subject</label><Input value={generatedDraft.subject} onChange={(e) => setGeneratedDraft({ ...generatedDraft, subject: e.target.value })} /></div>
                <div><label className="block font-medium mb-1">Body Content</label><Textarea rows={8} value={generatedDraft.bodyContent} onChange={(e) => setGeneratedDraft({ ...generatedDraft, bodyContent: e.target.value })} /></div>
                <div><label className="block font-medium mb-1">Closing &amp; Signature</label><Textarea rows={3} value={generatedDraft.closingContent} onChange={(e) => setGeneratedDraft({ ...generatedDraft, closingContent: e.target.value })} /></div>
                {gen.languageMode === 'BILINGUAL' && (
                  <div className="pt-2 border-t border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                    <p className="font-semibold text-teal-700 dark:text-teal-400">Secondary Language Block</p>
                    <Input value={generatedDraft.secondaryTitle ?? ''} onChange={(e) => setGeneratedDraft({ ...generatedDraft, secondaryTitle: e.target.value })} />
                    <Input value={generatedDraft.secondarySubject ?? ''} onChange={(e) => setGeneratedDraft({ ...generatedDraft, secondarySubject: e.target.value })} />
                    <Textarea rows={6} value={generatedDraft.secondaryBody ?? ''} onChange={(e) => setGeneratedDraft({ ...generatedDraft, secondaryBody: e.target.value })} />
                    <Textarea rows={3} value={generatedDraft.secondaryClosing ?? ''} onChange={(e) => setGeneratedDraft({ ...generatedDraft, secondaryClosing: e.target.value })} />
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}</Item>

      <Item>{tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {catalog.map((c: any) => (
            <Card key={c.docType} className="p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{c.labelEn}</p>
                    <p className="text-xs text-teal-700 dark:text-teal-400">{c.labelBn}</p>
                  </div>
                  <Badge tone="neutral">v{c.template?.version ?? 1}</Badge>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {fmtEnum(c.category)} · {c.requiresApproval ? 'Approval Required' : 'Direct Issue'}
                </p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditingTpl({ ...c.template, labelEn: c.labelEn })}>
                  Edit Template
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setGen((g) => ({
                      ...g,
                      docType: c.docType,
                      recipientType: c.recipientHint === 'TRAINEE' ? 'TRAINEE' : 'EMPLOYEE',
                    }));
                    setTab('generator');
                  }}
                >
                  Use
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}</Item>

      {previewDoc && (
        <QuickModal title={`${previewDoc.referenceNumber} — ${previewDoc.title}`} size="xl" onClose={() => setPreviewDoc(null)}>
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={docStatusTone(previewDoc.status)}>{fmtEnum(previewDoc.status)}</Badge>
                <Badge tone="blue">{previewDoc.languageMode}</Badge>
                {previewDoc.clearanceRequired && <Badge tone={previewDoc.clearanceStatus === 'CLEARED' ? 'emerald' : 'amber'}>Clearance: {fmtEnum(previewDoc.clearanceStatus)}</Badge>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleOpenPdf(previewDoc)}>
                  <FileDown className="h-3.5 w-3.5" /> Download PDF
                </Button>
                <Button size="sm" variant="secondary" onClick={() => window.print()}>
                  <Printer className="h-3.5 w-3.5" /> Print
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 space-y-3 whitespace-pre-wrap leading-relaxed text-sm text-slate-800 dark:text-slate-100">
              <h4 className="text-center font-bold text-base border-b border-teal-600/40 pb-1.5">{previewDoc.title}</h4>
              <p className="font-semibold text-teal-800 dark:text-teal-300">{previewDoc.subject}</p>
              <p>{previewDoc.bodyContent}</p>
              <p className="pt-4 font-semibold">{previewDoc.closingContent}</p>
              {previewDoc.secondaryBody && (
                <div className="mt-4 pt-4 border-t border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                  <h4 className="text-center font-bold text-base">{previewDoc.secondaryTitle}</h4>
                  <p className="font-semibold text-teal-800 dark:text-teal-300">{previewDoc.secondarySubject}</p>
                  <p>{previewDoc.secondaryBody}</p>
                  <p className="pt-3 font-semibold">{previewDoc.secondaryClosing}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                {(previewDoc.status === 'DRAFT' || previewDoc.status === 'REJECTED') && (
                  <Button size="sm" variant="secondary" onClick={() => actionMut.mutate({ id: previewDoc.id, action: 'submit' })}>
                    Submit Approval
                  </Button>
                )}
                {(previewDoc.status === 'DRAFT' || previewDoc.status === 'PENDING_APPROVAL') && (
                  <>
                    <Button size="sm" onClick={() => actionMut.mutate({ id: previewDoc.id, action: 'approve' })}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => actionMut.mutate({ id: previewDoc.id, action: 'reject' })}>
                      Reject
                    </Button>
                  </>
                )}
                {previewDoc.status === 'APPROVED' && (
                  <Button size="sm" onClick={() => actionMut.mutate({ id: previewDoc.id, action: 'issue' })}>
                    <Send className="h-3.5 w-3.5" /> Issue Document
                  </Button>
                )}
              </div>

              {previewDoc.status === 'ISSUED' &&
                ['TERMINATION_LETTER', 'SUSPENSION_LETTER', 'RESIGNATION_ACCEPTANCE'].includes(previewDoc.docType) && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      setStatusModalDoc(previewDoc);
                      setPreviewDoc(null);
                      setStatusUpdate({
                        targetStatus: previewDoc.docType === 'SUSPENSION_LETTER' ? 'SUSPENDED' : 'TERMINATED',
                        reason: '',
                        confirm: false,
                      });
                    }}
                  >
                    <UserX className="h-3.5 w-3.5" /> Update Employment Status (Separate Step)
                  </Button>
                )}
            </div>
          </div>
        </QuickModal>
      )}

      {statusModalDoc && (
        <QuickModal title={`Explicit Status Update — ${statusModalDoc.referenceNumber}`} onClose={() => setStatusModalDoc(null)}>
          <form className="space-y-3 text-xs" onSubmit={(e) => { e.preventDefault(); statusChangeMut.mutate(); }}>
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 p-3 text-rose-800 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Issuing letter <strong>{statusModalDoc.referenceNumber}</strong> did not change the person&apos;s employment status. Only submit this separate action when authorized to update the live HR record.
              </span>
            </div>
            <div>
              <label className="block font-medium mb-1">New Status</label>
              <Select value={statusUpdate.targetStatus} onChange={(e) => setStatusUpdate({ ...statusUpdate, targetStatus: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="TERMINATED">Terminated</option>
              </Select>
            </div>
            <div><label className="block font-medium mb-1">Audit Reason *</label><Textarea required minLength={3} rows={2} value={statusUpdate.reason} onChange={(e) => setStatusUpdate({ ...statusUpdate, reason: e.target.value })} /></div>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={statusUpdate.confirm} onChange={(e) => setStatusUpdate({ ...statusUpdate, confirm: e.target.checked })} />
              I confirm this separate employment-status change is authorized.
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setStatusModalDoc(null)}>Cancel</Button>
              <Button type="submit" variant="danger" disabled={!statusUpdate.confirm || statusChangeMut.isPending}>
                Apply Status Change
              </Button>
            </div>
          </form>
        </QuickModal>
      )}

      {clearanceTarget && (
        <QuickModal title={`Clearance — ${clearanceTarget.referenceNumber}`} onClose={() => setClearanceTarget(null)}>
          <form className="space-y-3 text-xs" onSubmit={(e) => { e.preventDefault(); clearanceMut.mutate(); }}>
            <div>
              <label className="block font-medium mb-1">Clearance Status</label>
              <Select value={clearanceStatus} onChange={(e) => setClearanceStatus(e.target.value)}>
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="CLEARED">Cleared</option>
                <option value="NOT_APPLICABLE">Not Applicable</option>
              </Select>
            </div>
            <div><label className="block font-medium mb-1">Remarks</label><Textarea rows={3} value={clearanceRemarks} onChange={(e) => setClearanceRemarks(e.target.value)} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setClearanceTarget(null)}>Cancel</Button>
              <Button type="submit" disabled={clearanceMut.isPending}>Save Clearance</Button>
            </div>
          </form>
        </QuickModal>
      )}

      {editingTpl && (
        <QuickModal title={`Edit Template — ${editingTpl.labelEn} (v${editingTpl.version})`} size="xl" onClose={() => setEditingTpl(null)}>
          <form className="space-y-3 text-xs" onSubmit={(e) => { e.preventDefault(); updateTplMut.mutate(); }}>
            <div className="flex flex-wrap gap-1.5">
              {PLACEHOLDERS.map((ph) => (
                <span key={ph} className="font-mono text-[10px] rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5">{ph}</span>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label className="block font-medium mb-1">Title (English)</label><Input required value={editingTpl.titleEn} onChange={(e) => setEditingTpl({ ...editingTpl, titleEn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">শিরোনাম (বাংলা)</label><Input required value={editingTpl.titleBn} onChange={(e) => setEditingTpl({ ...editingTpl, titleBn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">Subject (English)</label><Input required value={editingTpl.subjectEn} onChange={(e) => setEditingTpl({ ...editingTpl, subjectEn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">বিষয় (বাংলা)</label><Input required value={editingTpl.subjectBn} onChange={(e) => setEditingTpl({ ...editingTpl, subjectBn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">Body (English)</label><Textarea required rows={7} value={editingTpl.bodyEn} onChange={(e) => setEditingTpl({ ...editingTpl, bodyEn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">মূল বক্তব্য (বাংলা)</label><Textarea required rows={7} value={editingTpl.bodyBn} onChange={(e) => setEditingTpl({ ...editingTpl, bodyBn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">Closing (English)</label><Textarea required rows={2} value={editingTpl.closingEn} onChange={(e) => setEditingTpl({ ...editingTpl, closingEn: e.target.value })} /></div>
              <div><label className="block font-medium mb-1">সমাপ্তি (বাংলা)</label><Textarea required rows={2} value={editingTpl.closingBn} onChange={(e) => setEditingTpl({ ...editingTpl, closingBn: e.target.value })} /></div>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={Boolean(editingTpl.requiresApproval)} onChange={(e) => setEditingTpl({ ...editingTpl, requiresApproval: e.target.checked })} />
              Requires HR/Admin approval before issuing
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setEditingTpl(null)}>Cancel</Button>
              <Button type="submit" disabled={updateTplMut.isPending}>Save New Version</Button>
            </div>
          </form>
        </QuickModal>
      )}
    </Stagger>
  );
}
