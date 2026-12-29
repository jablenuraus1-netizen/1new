import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Edit2,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { fmtDateTime } from '../../lib/utils';
import { Badge, Button, Input, PageHeader, Select } from '../../components/ui/Primitives';
import { KpiCard } from '../../components/ui/KpiCard';
import { MasterColumn, MasterRowAction, MasterTable } from '../../components/ui/MasterTable';
import { ConfirmDialog, QuickModal } from '../../components/ui/QuickModal';
import { Avatar } from '../../components/ui/Avatar';
import { useLanguage } from '../../i18n/LanguageContext';
import { useAuthStore } from '../../store/auth.store';
import { Item, Stagger } from "../../motion";

const AVAILABLE_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'DOCTOR',
  'NURSE',
  'PHARMACIST',
  'LAB_TECH',
  'RADIOLOGIST',
  'BILLING_CLERK',
  'ACCOUNTANT',
  'HR',
  'RECEPTIONIST',
  'BLOOD_BANK_TECH',
  'CSSD_TECH',
  'QUALITY_OFFICER',
  'STAFF',
];

export function SuperAdminUsersPage() {
  const qc = useQueryClient();
  const { t, tn } = useLanguage();
  const currentUser = useAuthStore((s) => s.user);
  const isCurrentSuperAdmin = currentUser?.roles?.includes('SUPER_ADMIN') ?? false;

  const [roleFilter, setRoleFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [err, setErr] = useState('');

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    roles: ['STAFF'] as string[],
    twoFactorEnabled: false,
    isActive: true,
  });

  const { data: users = [], isLoading, isError, error, refetch } = useQuery<any[]>({
    queryKey: ['super-admin-users-list'],
    queryFn: () => apiFetch('/system/users'),
  });

  const superAdminCount = useMemo(
    () => users.filter((u) => u.userRoles?.some((ur: any) => ur.role?.name === 'SUPER_ADMIN')).length,
    [users],
  );

  const adminCount = useMemo(
    () => users.filter((u) => u.userRoles?.some((ur: any) => ur.role?.name === 'ADMIN')).length,
    [users],
  );

  const mfaCount = useMemo(() => users.filter((u) => u.twoFactorEnabled).length, [users]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL') {
        const hasR = u.userRoles?.some((ur: any) => ur.role?.name === roleFilter);
        if (!hasR) return false;
      }
      return true;
    });
  }, [users, roleFilter]);

  const openAdd = () => {
    setEditingUser(null);
    setErr('');
    setForm({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      roles: isCurrentSuperAdmin ? ['SUPER_ADMIN'] : ['STAFF'],
      twoFactorEnabled: true,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: any) => {
    setEditingUser(u);
    setErr('');
    const currentRoles = u.userRoles?.map((ur: any) => ur.role?.name).filter(Boolean) ?? ['STAFF'];
    setForm({
      firstName: u.firstName ?? '',
      lastName: u.lastName ?? '',
      email: u.email ?? '',
      phone: u.phone ?? '',
      password: '',
      roles: currentRoles.length > 0 ? currentRoles : ['STAFF'],
      twoFactorEnabled: Boolean(u.twoFactorEnabled),
      isActive: u.isActive !== false,
    });
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password ? form.password : undefined,
        roles: form.roles.length > 0 ? form.roles : ['STAFF'],
        twoFactorEnabled: form.twoFactorEnabled,
        isActive: form.isActive,
      };
      if (editingUser) {
        return apiFetch(`/system/users/${editingUser.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/system/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-users-list'] });
      toast.success(editingUser ? t('User account updated successfully.') : t('New user account created.'));
      setModalOpen(false);
    },
    onError: (e: any) => {
      setErr(e?.message || 'Failed to save user account');
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/system/users/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-users-list'] });
      toast.success(t('User account deleted.'));
      setDeleteTarget(null);
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to delete user'),
  });

  const columns: MasterColumn<any>[] = useMemo(
    () => [
      {
        id: 'user',
        label: 'User Account',
        sortable: true,
        mobilePrimary: true,
        accessor: (u) => `${u.firstName ?? ''} ${u.lastName ?? ''} ${u.email ?? ''}`.trim(),
        render: (u) => {
          const isSuper = u.userRoles?.some((ur: any) => ur.role?.name === 'SUPER_ADMIN');
          return (
            <div className="flex items-center gap-3">
              <Avatar name={`${u.firstName ?? ''} ${u.lastName ?? ''}`} src={u.avatarUrl} size="md" />
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-1.5">
                  <span>{u.firstName} {u.lastName}</span>
                  {isSuper && (
                    <Badge tone="amber" className="text-[10px] font-bold">
                      SUPER ADMIN
                    </Badge>
                  )}
                  {u.id === currentUser?.id && (
                    <Badge tone="teal" className="text-[10px]">
                      You
                    </Badge>
                  )}
                </div>
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" /> {u.email}</span>
                  {u.phone && (
                    <>
                      <span className="text-slate-300">·</span>
                      <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {u.phone}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        id: 'roles',
        label: 'Assigned Roles',
        mobileSecondary: true,
        accessor: (u) => u.userRoles?.map((ur: any) => ur.role?.name).join(', ') ?? '',
        render: (u) => (
          <div className="flex flex-wrap gap-1">
            {u.userRoles?.map((ur: any) => {
              const rName = ur.role?.name ?? 'STAFF';
              const isSuper = rName === 'SUPER_ADMIN';
              const isAdmin = rName === 'ADMIN';
              return (
                <Badge
                  key={ur.id || rName}
                  tone={isSuper ? 'rose' : isAdmin ? 'blue' : 'neutral'}
                  className="text-[11px]"
                >
                  {rName.replace(/_/g, ' ')}
                </Badge>
              );
            })}
          </div>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        sortable: true,
        accessor: (u) => (u.isActive !== false ? 'Active' : 'Inactive'),
        render: (u) => (
          <Badge tone={u.isActive !== false ? 'emerald' : 'neutral'}>
            {u.isActive !== false ? 'Active' : 'Inactive'}
          </Badge>
        ),
      },
      {
        id: 'security',
        label: 'Security / Last Login',
        accessor: (u) => (u.twoFactorEnabled ? 'TOTP 2FA' : 'Password'),
        render: (u) => (
          <div className="space-y-1">
            {u.twoFactorEnabled ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="h-3.5 w-3.5" /> TOTP 2FA Enforced
              </span>
            ) : (
              <span className="text-xs text-slate-400">Standard Password</span>
            )}
            <div className="text-[11px] text-slate-400">
              Last Login: {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}
            </div>
          </div>
        ),
      },
    ],
    [currentUser?.id],
  );

  const rowActions: MasterRowAction<any>[] = useMemo(
    () => [
      {
        id: 'edit',
        label: 'Edit',
        icon: <Edit2 className="h-3.5 w-3.5" />,
        hidden: (u) => {
          const targetIsSuper = u.userRoles?.some((ur: any) => ur.role?.name === 'SUPER_ADMIN');
          return Boolean(targetIsSuper && !isCurrentSuperAdmin);
        },
        onClick: (u) => openEdit(u),
      },
      {
        id: 'delete',
        label: 'Delete',
        variant: 'danger',
        icon: <Trash2 className="h-3.5 w-3.5" />,
        hidden: (u) => {
          if (u.id === currentUser?.id) return true;
          const targetIsSuper = u.userRoles?.some((ur: any) => ur.role?.name === 'SUPER_ADMIN');
          return Boolean(targetIsSuper && !isCurrentSuperAdmin);
        },
        onClick: (u) => setDeleteTarget(u),
      },
    ],
    [currentUser?.id, isCurrentSuperAdmin],
  );

  return (
    <Stagger className="space-y-5">
      <Item><PageHeader
        eyebrow="System Administration"
        title="Super Admin & System Users"
        subtitle="Master directory of all platform accounts, including Super Admin accounts, role assignments, and authentication security."
        actions={
          <>
            <Button variant="secondary" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" /> Add User / Super Admin
            </Button>
          </>
        }
      /></Item>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Item><KpiCard
          title={t('Total System Users')}
          value={tn(users.length)}
          icon={Users}
          tone="sky"
          loading={isLoading}
          subtitle={t('Registered accounts')}
          onClick={() => setRoleFilter('ALL')}
        /></Item>
        <Item><KpiCard
          title={t('Super Admins')}
          value={tn(superAdminCount)}
          icon={ShieldAlert}
          tone="butter"
          loading={isLoading}
          subtitle={t('Highest privilege level')}
          onClick={() => setRoleFilter('SUPER_ADMIN')}
        /></Item>
        <Item><KpiCard
          title={t('Administrators')}
          value={tn(adminCount)}
          icon={Shield}
          tone="aqua"
          loading={isLoading}
          subtitle={t('Hospital management role')}
          onClick={() => setRoleFilter('ADMIN')}
        /></Item>
        <Item><KpiCard
          title={t('MFA Secured')}
          value={tn(mfaCount)}
          icon={ShieldCheck}
          tone="lime"
          loading={isLoading}
          subtitle={t('TOTP 2FA enabled')}
        /></Item>
      </div>

      <Item><MasterTable
        tableId="super-admin-users"
        columns={columns}
        data={filteredUsers}
        rowActions={rowActions}
        loading={isLoading}
        error={isError ? (error as any)?.message || 'Failed to load users' : null}
        onRetry={() => refetch()}
        searchPlaceholder="Search by name, email, phone, or role..."
        searchFields={(u) =>
          `${u.firstName ?? ''} ${u.lastName ?? ''} ${u.email ?? ''} ${u.phone ?? ''} ${u.userRoles?.map((ur: any) => ur.role?.name).join(' ') ?? ''}`
        }
        headerActions={
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full sm:w-48 text-xs"
            aria-label="Filter by role"
          >
            <option value="ALL">All Roles ({users.length})</option>
            {AVAILABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r.replace(/_/g, ' ')}
              </option>
            ))}
          </Select>
        }
        emptyTitle="No users found"
        emptyDescription="No system users or Super Admin accounts match the current filters."
        exportFilename="evercare-system-users"
      /></Item>

      {/* Add / Edit User Modal */}
      {modalOpen && (
        <QuickModal
          onClose={() => setModalOpen(false)}
          title={editingUser ? 'Edit User & Permissions' : 'Create New User / Super Admin'}
          size="lg"
        >
          <div className="space-y-4">
            {err && (
              <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 p-3 rounded-lg text-xs">
                {err}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">First Name *</label>
                <Input
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                  placeholder="e.g. Tanvir"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Last Name *</label>
                <Input
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  placeholder="e.g. Ahmed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Email Address *</label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="super_admin@hospital.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Phone Number</label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+880 1700..."
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {editingUser ? 'New Password (leave blank to keep current)' : 'Password *'}
              </label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Minimum 6 characters"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Assigned System Roles</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                {AVAILABLE_ROLES.map((r) => {
                  const checked = form.roles.includes(r);
                  const disabled = r === 'SUPER_ADMIN' && !isCurrentSuperAdmin;
                  return (
                    <label
                      key={r}
                      className={`flex items-center gap-2 text-xs select-none ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setForm({ ...form, roles: [...form.roles, r] });
                          } else {
                            setForm({ ...form, roles: form.roles.filter((x) => x !== r) });
                          }
                        }}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className={r === 'SUPER_ADMIN' ? 'font-bold text-rose-700 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}>
                        {r.replace(/_/g, ' ')}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.twoFactorEnabled}
                  onChange={(e) => setForm({ ...form, twoFactorEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Enforce TOTP 2FA Authentication
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                Account Active
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => saveMut.mutate()} disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : editingUser ? 'Update Account' : 'Create Account'}
              </Button>
            </div>
          </div>
        </QuickModal>
      )}

      <Item><ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Account"
        message={deleteTarget ? `Delete account ${deleteTarget.firstName} ${deleteTarget.lastName} (${deleteTarget.email})? This action is permanent and cannot be undone.` : ''}
        confirmLabel="Confirm Delete"
        loading={deleteMut.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      /></Item>
    </Stagger>
  );
}
