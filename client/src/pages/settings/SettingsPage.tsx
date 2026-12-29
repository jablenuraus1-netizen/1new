import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  Lock,
  RefreshCw,
  Shield,
  Sliders,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, downloadAuthedFile } from '../../lib/api';
import { Badge, Button, Card, ErrorState, Input, ListSkeleton, PageHeader, Select } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { fmtDateTime } from '../../lib/utils';
import { useLanguage } from '../../i18n/LanguageContext';
import { motion } from "framer-motion";
import { Item, Stagger, rowVariants } from "../../motion";

const PERM_ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'approve', label: 'Approve' },
] as const;

export function SettingsPage() {
  const qc = useQueryClient();
  const { t, tn, isBn } = useLanguage();
  const [tab, setTab] = useState<'rbac' | 'profile' | 'security' | 'backups'>('rbac');
  const [selectedRole, setSelectedRole] = useState('Doctor');

  const { data, isLoading, isError, refetch } = useQuery<any>({
    queryKey: ['system-settings'],
    queryFn: () => apiFetch('/system/settings'),
  });

  const summary = data?.summary ?? {};
  const rbacMatrix = data?.rbacMatrix ?? { roles: [], modules: [], permissions: {} };
  const featureToggles: any[] = data?.featureToggles ?? [];
  const backups: any[] = data?.backups ?? [];

  const [profileForm, setProfileForm] = useState({
    hospitalName: '',
    address: '',
    phone: '',
    emergencyLine: '',
    email: '',
    timezone: 'Asia/Dhaka (UTC+6)',
    currency: 'BDT (৳)',
    licenseId: '',
    accreditation: '',
  });

  const [secForm, setSecForm] = useState({
    sessionTimeoutMin: 30,
    passwordMinLength: 10,
    maxLoginAttempts: 5,
    auditRetentionDays: 2555,
    mfaEnforcedRoles: 'Admin, Doctor, Billing',
    requireUppercase: true,
    requireNumber: true,
    requireSpecial: true,
  });

  useEffect(() => {
    if (data?.profile) setProfileForm(data.profile);
    if (data?.security) setSecForm(data.security);
  }, [data?.profile, data?.security]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['system-settings'] });

  const rbacMut = useMutation({
    mutationFn: (payload: { role: string; moduleKey: string; action: string; value: boolean }) =>
      apiFetch('/system/settings/rbac-matrix', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('Role permission updated.'));
    },
    onError: (e: any) => toast.error(e?.message || 'Unable to update permission'),
  });

  const profileMut = useMutation({
    mutationFn: () => apiFetch('/system/settings/profile', {
      method: 'PATCH',
      body: JSON.stringify(profileForm),
    }),
    onSuccess: () => {
      invalidate();
      toast.success(t('Hospital profile saved.'));
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save profile'),
  });

  const secMut = useMutation({
    mutationFn: () => apiFetch('/system/settings/security', {
      method: 'PATCH',
      body: JSON.stringify(secForm),
    }),
    onSuccess: () => {
      invalidate();
      toast.success(t('Security policy updated.'));
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to update security policy'),
  });

  const featMut = useMutation({
    mutationFn: ({ key, enabled }: { key: string; enabled: boolean }) =>
      apiFetch(`/system/settings/features/${encodeURIComponent(key)}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      }),
    onSuccess: () => {
      invalidate();
      toast.success(t('System feature updated.'));
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to toggle feature'),
  });

  const backupMut = useMutation({
    mutationFn: () => apiFetch('/system/backup', { method: 'POST' }),
    onSuccess: () => {
      invalidate();
      toast.success(t('Database backup completed.'));
    },
    onError: (e: any) => toast.error(e?.message || 'Backup failed'),
  });

  const [downloadingPkg, setDownloadingPkg] = useState(false);
  const handleDownloadPackage = async () => {
    setDownloadingPkg(true);
    try {
      await downloadAuthedFile('/system/download-package', 'EVERCARE-HMS-LOCAL-COMPLETE.zip');
      toast.success('Downloading EVERCARE-HMS-LOCAL-COMPLETE.zip');
    } catch (e: any) {
      toast.error(e?.message || 'Failed to download complete ZIP archive');
    } finally {
      setDownloadingPkg(false);
    }
  };

  const rolePerms = rbacMatrix.permissions?.[selectedRole] ?? {};

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        eyebrow="Administration & Governance"
        title="Settings & RBAC"
        subtitle="Role-permission governance, hospital profile details, session security policies, feature toggles, and database snapshots."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => window.location.hash = '#/super-admin-users'} className="whitespace-nowrap shrink-0">
              <Users className="h-4 w-4" /> Users &amp; Super Admins
            </Button>
            <Button variant="secondary" onClick={() => window.location.hash = '#/settings/hospital-profile'} className="whitespace-nowrap shrink-0">
              <Building2 className="h-4 w-4" /> Hospital Profile &amp; Branding
            </Button>
            <Button variant="secondary" onClick={handleDownloadPackage} disabled={downloadingPkg} className="whitespace-nowrap shrink-0">
              <Download className="h-4 w-4" /> {downloadingPkg ? 'Preparing ZIP...' : 'Download Local ZIP'}
            </Button>
            <Button variant="secondary" onClick={() => refetch()} className="whitespace-nowrap shrink-0">
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button
              onClick={() => backupMut.mutate()}
              disabled={backupMut.isPending}
              className="whitespace-nowrap shrink-0"
            >
              <Database className="h-4 w-4" /> {backupMut.isPending ? 'Backing up...' : 'Run Backup'}
            </Button>
          </div>
        }
      /></Item>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Item><KpiCard
          title={t('Configured Roles')}
          value={tn(summary.totalRoles ?? 0)}
          icon={Shield}
          tone="sky"
          loading={isLoading}
          subtitle={t(`${summary.totalUsersAssigned ?? 0} user assignments`)}
          meta={`${rbacMatrix.modules?.length ?? 0} controlled modules`}
          trendIcon="none"
          onClick={() => setTab('rbac')}
        /></Item>
        <Item><KpiCard
          title={t('Session Timeout')}
          value={`${tn(secForm.sessionTimeoutMin)} ${isBn ? 'মিনিট' : 'min'}`}
          icon={KeyRound}
          tone="butter"
          loading={isLoading}
          subtitle={t('Idle auto-lock')}
          meta={`Min pw ${secForm.passwordMinLength} chars · Max ${secForm.maxLoginAttempts} tries`}
          trendIcon="none"
          onClick={() => setTab('security')}
        /></Item>
        <Item><KpiCard
          title={t('System Features')}
          value={`${tn(summary.enabledFeatures ?? 0)}/${tn(summary.totalFeatures ?? 0)}`}
          icon={CheckCircle2}
          tone="lime"
          loading={isLoading}
          subtitle={t('Active toggles')}
          progress={
            (summary.totalFeatures ?? 0) > 0
              ? Math.round(((summary.enabledFeatures ?? 0) / (summary.totalFeatures ?? 1)) * 100)
              : 0
          }
          progressLabel={`${(summary.totalFeatures ?? 0) > 0 ? Math.round(((summary.enabledFeatures ?? 0) / (summary.totalFeatures ?? 1)) * 100) : 0}% enabled`}
          trendIcon="none"
          onClick={() => setTab('security')}
        /></Item>
        <Item><KpiCard
          title={t('Database Snapshots')}
          value={tn(summary.totalBackups ?? backups.length)}
          icon={Database}
          tone="aqua"
          loading={isLoading}
          subtitle={summary.lastBackupAt ? fmtDateTime(summary.lastBackupAt) : 'SQLite ready'}
          badge={(summary.totalBackups ?? backups.length) > 0 ? { tone: 'ok', label: 'Protected' } : { tone: 'warning', label: 'No Backup' }}
          trendIcon="none"
          onClick={() => setTab('backups')}
        /></Item>
      </div>

      {/* Tabs */}
      <Item><div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100/90 dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 max-w-full overflow-x-auto hms-scroll">
        {[
          { key: 'rbac', label: t('Role-Permission Matrix'), icon: Shield },
          { key: 'profile', label: t('Hospital Profile'), icon: Building2 },
          { key: 'security', label: t('Security & Features'), icon: Lock },
          { key: 'backups', label: t(`Backups (${backups.length})`), icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as any)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                active ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div></Item>

      <Item>{isError ? (
        <ErrorState
          title="Unable to load system settings."
          message="Check administrator access or try refreshing."
          onRetry={() => refetch()}
        />
      ) : isLoading ? (
        <Card><ListSkeleton rows={5} /></Card>
      ) : tab === 'rbac' ? (
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Access Matrix by Role</h2>
              <p className="text-xs text-slate-500">Select a role to toggle View, Create, Edit, Delete, and Approve privileges per module group.</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(rbacMatrix.roles ?? []).map((role: string) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedRole(role)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition whitespace-nowrap shrink-0 ${
                    selectedRole === role
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {t(role)}
                </button>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">{t(`Module Group (${selectedRole})`)}</th>
                  {PERM_ACTIONS.map((a) => (
                    <th key={a.key} className="px-3.5 py-2.5 text-center font-medium whitespace-nowrap">{t(a.label)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {(rbacMatrix.modules ?? []).map((mod: any, _rowIdx: number) => {
                  const p = rolePerms[mod.key] ?? {};
                  return (
                    <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={mod.key} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                      <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {t(mod.label)}
                      </td>
                      {PERM_ACTIONS.map((a) => {
                        const enabled = Boolean(p[a.key]);
                        return (
                          <td key={a.key} className="px-3 py-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              disabled={rbacMut.isPending}
                              onClick={() => rbacMut.mutate({ role: selectedRole, moduleKey: mod.key, action: a.key, value: !enabled })}
                              className={`px-2.5 py-1 rounded text-[11px] font-medium border transition whitespace-nowrap shrink-0 ${
                                enabled
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300'
                                  : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-800/50 dark:border-slate-700'
                              }`}
                            >
                              {enabled ? 'Allowed' : 'Denied'}
                            </button>
                          </td>
                        );
                      })}
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === 'profile' ? (
        <Card className="p-5">
          <form className="space-y-4 max-w-3xl" onSubmit={(e) => { e.preventDefault(); profileMut.mutate(); }}>
            <div>
              <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Hospital Profile &amp; Accreditation</h2>
              <p className="text-xs text-slate-500">Displayed on invoices, discharge summaries, lab reports, and regulatory filings.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Hospital Name</label>
                <Input value={profileForm.hospitalName} onChange={(e) => setProfileForm((f) => ({ ...f, hospitalName: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">License / Registration ID</label>
                <Input value={profileForm.licenseId} onChange={(e) => setProfileForm((f) => ({ ...f, licenseId: e.target.value }))} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Address</label>
                <Input value={profileForm.address} onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Primary Phone</label>
                <Input value={profileForm.phone} onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Emergency Hotline</label>
                <Input value={profileForm.emergencyLine} onChange={(e) => setProfileForm((f) => ({ ...f, emergencyLine: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Contact Email</label>
                <Input type="email" value={profileForm.email} onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Accreditation Status</label>
                <Input value={profileForm.accreditation} onChange={(e) => setProfileForm((f) => ({ ...f, accreditation: e.target.value }))} />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Timezone</label>
                <Select value={profileForm.timezone} onChange={(e) => setProfileForm((f) => ({ ...f, timezone: e.target.value }))}>
                  <option value="Asia/Dhaka (UTC+6)">Asia/Dhaka (UTC+6)</option>
                  <option value="UTC (UTC+0)">UTC (UTC+0)</option>
                  <option value="Asia/Kolkata (UTC+5:30)">Asia/Kolkata (UTC+5:30)</option>
                  <option value="Asia/Singapore (UTC+8)">Asia/Singapore (UTC+8)</option>
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Default Currency</label>
                <Select value={profileForm.currency} onChange={(e) => setProfileForm((f) => ({ ...f, currency: e.target.value }))}>
                  <option value="BDT (৳)">BDT (৳)</option>
                  <option value="EUR (€)">EUR (€)</option>
                  <option value="INR (₹)">INR (₹)</option>
                </Select>
              </div>
            </div>
            <div className="pt-2">
              <Button type="submit" disabled={profileMut.isPending} className="whitespace-nowrap shrink-0">
                {profileMut.isPending ? 'Saving...' : 'Save Hospital Profile'}
              </Button>
            </div>
          </form>
        </Card>
      ) : tab === 'security' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); secMut.mutate(); }}>
              <div>
                <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100">Session &amp; Password Policy</h2>
                <p className="text-xs text-slate-500">Controls idle timeouts, lockout thresholds, and audit log retention.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Session Timeout (min)</label>
                  <Input type="number" min="5" max="240" value={secForm.sessionTimeoutMin} onChange={(e) => setSecForm((f) => ({ ...f, sessionTimeoutMin: Number(e.target.value) }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Min Password Length</label>
                  <Input type="number" min="8" max="32" value={secForm.passwordMinLength} onChange={(e) => setSecForm((f) => ({ ...f, passwordMinLength: Number(e.target.value) }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Max Failed Logins</label>
                  <Input type="number" min="3" max="15" value={secForm.maxLoginAttempts} onChange={(e) => setSecForm((f) => ({ ...f, maxLoginAttempts: Number(e.target.value) }))} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Audit Retention (days)</label>
                  <Input type="number" min="90" max="3650" value={secForm.auditRetentionDays} onChange={(e) => setSecForm((f) => ({ ...f, auditRetentionDays: Number(e.target.value) }))} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">MFA Enforced Roles</label>
                <Input value={secForm.mfaEnforcedRoles} onChange={(e) => setSecForm((f) => ({ ...f, mfaEnforcedRoles: e.target.value }))} />
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                <label className="flex items-center gap-2"><input type="checkbox" checked={secForm.requireUppercase} onChange={(e) => setSecForm((f) => ({ ...f, requireUppercase: e.target.checked }))} /> Require uppercase letter</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={secForm.requireNumber} onChange={(e) => setSecForm((f) => ({ ...f, requireNumber: e.target.checked }))} /> Require numeric digit</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={secForm.requireSpecial} onChange={(e) => setSecForm((f) => ({ ...f, requireSpecial: e.target.checked }))} /> Require special symbol</label>
              </div>
              <Button type="submit" disabled={secMut.isPending} className="whitespace-nowrap shrink-0">
                {secMut.isPending ? 'Saving...' : 'Save Security Policy'}
              </Button>
            </form>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <div>
                <h2 className="font-semibold text-sm text-slate-900 dark:text-slate-100">System Feature Toggles</h2>
                <p className="text-xs text-slate-500">Enable or pause hospital-wide platform behaviors.</p>
              </div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {featureToggles.map((ft) => (
                <div key={ft.key} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-xs text-slate-900 dark:text-slate-100">{ft.label}</p>
                    <p className="text-[11px] text-slate-500">{ft.description}</p>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={featMut.isPending}
                    onClick={() => featMut.mutate({ key: ft.key, enabled: !ft.enabled })}
                    className={`text-xs px-2.5 py-1 whitespace-nowrap shrink-0 ${
                      ft.enabled ? 'text-emerald-700 border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30' : ''
                    }`}
                  >
                    {ft.enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="w-full overflow-x-auto hms-scroll">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50/90 dark:bg-slate-900/80 text-[11.5px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Snapshot File</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Size</th>
                  <th className="px-3.5 py-2.5 text-left font-medium">Status</th>
                  <th className="px-4 py-2.5 text-left font-medium">Completed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {backups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">No backups recorded yet. Click Run Backup to create one.</td>
                  </tr>
                ) : backups.map((b: any, _rowIdx: number) => (
                  <motion.tr variants={rowVariants} initial="hidden" animate="show" custom={_rowIdx} key={b.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-mono text-slate-800 dark:text-slate-200">{b.fileName}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {b.sizeBytes ? `${tn((b.sizeBytes / (1024 * 1024)).toFixed(2))} MB` : '—'}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <Badge tone={b.status === 'SUCCESS' ? 'emerald' : 'rose'}>{b.status === 'SUCCESS' ? 'Success' : 'Failed'}</Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums text-slate-500">{fmtDateTime(b.createdAt)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}</Item>
    </Stagger>
  );
}
