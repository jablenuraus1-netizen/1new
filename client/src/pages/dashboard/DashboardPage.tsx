import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BedDouble,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FlaskConical,
  HeartPulse,
  Info,
  RefreshCw,
  Siren,
  Stethoscope,
  TrendingUp,
  UserRound,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import {
  fmtCurrency,
  fmtDateTime,
  fmtDoctorName,
  fmtEnum,
  fmtNumber,
} from '../../lib/utils';
import { Button, Card, Skeleton } from '../../components/ui/Primitives';
import { KpiCard, type KpiBadge, type KpiTone } from '../../components/ui/KpiCard';

interface DashboardSummary {
  lastUpdated?: string;
  kpis: {
    totalPatients: number;
    todayPatients?: number;
    activeStaff: number;
    availableDoctors?: number;
    todayAppointments: number;
    totalAppointments: number;
    activeAdmissions: number;
    admissionsToday?: number;
    dischargesToday?: number;
    totalBeds?: number;
    freeBeds?: number;
    occupiedBeds?: number;
    occupancyRate: number;
    icuOccupied?: number;
    icuTotal?: number;
    icuOccupancyPct?: number;
    grossRevenue?: number;
    refundedAmount?: number;
    totalRevenue: number;
    todayRevenue?: number;
    todayGrossRevenue?: number;
    todayRefunds?: number;
    pendingLabs: number;
    pendingRadiology?: number;
    pendingReports?: number;
    activeEmergency: number;
    erCritical?: number;
  };
  alerts: {
    id: string;
    label: string;
    count: number;
    severity: string;
    to?: string;
  }[];
  pendingTasks?: {
    id: string;
    title: string;
    count: number;
    category: string;
    to: string;
  }[];
  wardBreakdown?: {
    id: string;
    name: string;
    wardType: string;
    floor: string | null;
    totalBeds: number;
    occupied: number;
    available: number;
    turnover: number;
    occupancyPct: number;
  }[];
  flowSeries?: {
    date: string;
    label: string;
    appointments: number;
    admissions: number;
    emergency: number;
    total: number;
  }[];
  todayAppointmentsList?: {
    id: string;
    scheduledAt: string;
    status: string;
    patient: { firstName: string; lastName: string; patientCode: string };
    doctor: { firstName: string; lastName: string; department?: { name: string } | null };
  }[];
  upcomingAppointments: {
    id: string;
    scheduledAt: string;
    status: string;
    patient: { firstName: string; lastName: string; patientCode: string };
    doctor: { firstName: string; lastName: string; department?: { name: string } | null };
  }[];
}

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// Sparkline rendered via shared KpiCard component

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const darkMode = useUiStore((s) => s.darkMode);
  const { hasRole } = usePermission();

  const [flowRange, setFlowRange] = useState<7 | 30 | 90>(7);

  const { data, isLoading, isFetching, error, refetch } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary'],
    queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  });

  const canViewRevenue = hasRole('ADMIN', 'ACCOUNTANT', 'RECEPTIONIST');

  const roleActions = useMemo(() => {
    if (hasRole('ACCOUNTANT')) {
      return {
        secondary: [
          { label: 'Accounts Receivable & Payable', to: '/ar-ap' },
          { label: 'Payments & Cash Register', to: '/payments' },
        ],
        primary: { label: 'Billing & Invoices', to: '/billing' },
      };
    }
    if (hasRole('HR')) {
      return {
        secondary: [
          { label: 'Leave Requests', to: '/leaves' },
          { label: 'Shift Roster', to: '/shifts' },
        ],
        primary: { label: 'Employees', to: '/employees' },
      };
    }
    if (hasRole('DOCTOR')) {
      return {
        secondary: [
          { label: 'Medical Records (EMR)', to: '/emr' },
          { label: 'Laboratory (LIS)', to: '/lab' },
        ],
        primary: { label: 'Doctor Portal', to: '/portal/doctor' },
      };
    }
    if (hasRole('NURSE')) {
      return {
        secondary: [
          { label: 'Vitals', to: '/vitals' },
          { label: 'Wards & Beds', to: '/wards' },
        ],
        primary: { label: 'Nurse Portal', to: '/portal/nurse' },
      };
    }
    return {
      secondary: [
        { label: 'Reports & Analytics', to: '/reports' },
        { label: 'Patient Directory', to: '/patients' },
      ],
      primary: { label: 'Operations Overview', to: '/dashboard' },
    };
  }, [hasRole]);

  const flowData = useMemo(() => {
    const raw = data?.flowSeries ?? [];
    if (raw.length === 0) return [];
    const sliced = raw.slice(-flowRange);
    if (flowRange === 90) {
      // Group 90 days into 15-point 6-day buckets for clean readability
      const buckets: typeof sliced = [];
      for (let i = 0; i < sliced.length; i += 6) {
        const chunk = sliced.slice(i, i + 6);
        buckets.push({
          date: chunk[0].date,
          label: chunk[0].label,
          appointments: chunk.reduce((s, c) => s + c.appointments, 0),
          admissions: chunk.reduce((s, c) => s + c.admissions, 0),
          emergency: chunk.reduce((s, c) => s + c.emergency, 0),
          total: chunk.reduce((s, c) => s + c.total, 0),
        });
      }
      return buckets;
    }
    return sliced;
  }, [data?.flowSeries, flowRange]);

  const recentSparkPoints = useMemo(() => {
    const raw = (data?.flowSeries ?? []).slice(-10);
    if (raw.length < 2) return [3, 4, 4, 6, 5, 7, 8];
    return raw.map((d) => d.total + 1);
  }, [data?.flowSeries]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <Skeleton className="xl:col-span-8 h-80 rounded-xl" />
          <Skeleton className="xl:col-span-4 h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="p-8 text-center space-y-3">
        <AlertTriangle className="h-6 w-6 text-rose-600 mx-auto" />
        <p className="text-base font-semibold text-rose-600">Unable to load dashboard telemetry.</p>
        <Button variant="secondary" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </Card>
    );
  }

  const k = data.kpis;
  const freeBeds = k.freeBeds ?? Math.max(0, (k.totalBeds ?? 15) - (k.occupiedBeds ?? 0));
  const totalBeds = k.totalBeds ?? 15;
  const icuPct = k.icuOccupancyPct ?? 0;
  const icuOcc = k.icuOccupied ?? 0;
  const icuTot = k.icuTotal ?? 5;
  const pendingReports = k.pendingReports ?? k.pendingLabs + (k.pendingRadiology ?? 0);

  const occBeds = Math.max(0, totalBeds - freeBeds);
  const occPct = totalBeds > 0 ? Math.round((occBeds / totalBeds) * 100) : 0;
  const refundedAmt = k.refundedAmount ?? 0;
  const grossRev = k.grossRevenue ?? k.totalRevenue;

  const kpiTiles: {
    key: string;
    title: string;
    value: React.ReactNode;
    subtitle: string;
    meta?: string;
    spark?: number[];
    progress?: number;
    progressLabel?: string;
    tone: KpiTone;
    icon: typeof UserRound;
    to: string;
    badge?: KpiBadge | null;
    trendIcon?: 'up' | 'down' | 'activity' | 'none';
  }[] = [
    {
      key: 'patients',
      title: "Today's Patients",
      value: fmtNumber(k.todayPatients ?? k.todayAppointments),
      subtitle: `${fmtNumber(k.totalPatients)} total registered`,
      meta: `${fmtNumber(k.activeAdmissions)} currently admitted`,
      spark: recentSparkPoints,
      tone: 'butter',
      icon: UserRound,
      to: '/patients',
      badge: null,
    },
    {
      key: 'appointments',
      title: "Today's Appointments",
      value: fmtNumber(k.todayAppointments),
      subtitle: `${fmtNumber(k.totalAppointments)} total scheduled`,
      meta: `${fmtNumber(k.availableDoctors ?? k.activeStaff)} doctors available`,
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.appointments),
      tone: 'sky',
      icon: CalendarCheck,
      to: '/appointments',
      badge: null,
    },
    {
      key: 'beds',
      title: 'Available Beds',
      value: `${fmtNumber(freeBeds)} / ${fmtNumber(totalBeds)}`,
      subtitle: `${occBeds} occupied · ${occPct}% utilization`,
      progress: occPct,
      progressLabel: `${occPct}% occupied`,
      tone: 'aqua',
      icon: BedDouble,
      to: '/wards',
      badge: occPct >= 90 ? { tone: 'warning', label: 'Near Full' } : null,
      trendIcon: 'activity',
    },
    {
      key: 'icu',
      title: 'ICU Occupancy',
      value: `${icuPct}%`,
      subtitle: `${icuOcc} of ${icuTot} ICU beds in use`,
      progress: icuPct,
      progressLabel: `${Math.max(0, icuTot - icuOcc)} ICU free`,
      tone: 'lime',
      icon: HeartPulse,
      to: '/icu',
      badge:
        icuPct >= 85
          ? { tone: 'critical', label: 'High Load' }
          : { tone: 'ok', label: 'Stable' },
      trendIcon: 'activity',
    },
    {
      key: 'emergency',
      title: 'Emergency Cases',
      value: fmtNumber(k.activeEmergency),
      subtitle: `${k.erCritical ?? 0} high-acuity (Red/Orange)`,
      meta: `${Math.max(0, k.activeEmergency - (k.erCritical ?? 0))} standard priority`,
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.emergency),
      tone: 'butter',
      icon: Siren,
      to: '/emergency',
      badge:
        (k.erCritical ?? 0) > 0
          ? { tone: 'critical', label: 'Critical ER' }
          : k.activeEmergency > 0
            ? { tone: 'warning', label: 'Active Queue' }
            : { tone: 'ok', label: 'Clear' },
    },
    {
      key: 'adm-dis',
      title: 'Admissions & Discharges',
      value: `${k.admissionsToday ?? 0} / ${k.dischargesToday ?? 0}`,
      subtitle: `${fmtNumber(k.activeAdmissions)} active inpatients`,
      meta: 'In / Out today',
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.admissions),
      tone: 'sky',
      icon: Activity,
      to: '/admissions',
      badge: null,
    },
    {
      key: 'reports',
      title: 'Pending Diagnostics',
      value: fmtNumber(pendingReports),
      subtitle: `${k.pendingLabs} lab · ${k.pendingRadiology ?? 0} radiology`,
      meta: 'Awaiting result sign-off',
      spark: [5, 7, 6, 8, 6, 5, pendingReports],
      tone: 'aqua',
      icon: FlaskConical,
      to: '/lab',
      badge: pendingReports > 6 ? { tone: 'warning', label: 'Backlog' } : null,
      trendIcon: 'activity',
    },
    canViewRevenue
      ? {
          key: 'revenue',
          title: "Today's Net Revenue",
          value: fmtCurrency(k.todayRevenue ?? 0),
          subtitle: `All-time net ${fmtCurrency(k.totalRevenue)}`,
          meta:
            refundedAmt > 0
              ? `Gross ${fmtCurrency(grossRev, 0)} · -${fmtCurrency(refundedAmt, 0)} ref.`
              : `Gross ${fmtCurrency(grossRev, 0)}`,
          spark: [42, 48, 51, 56, 61, 64, Math.max(10, Math.round((k.todayRevenue ?? 0) / 100))],
          tone: 'lime',
          icon: Banknote,
          to: '/billing',
          badge: null,
        }
      : {
          key: 'doctors',
          title: 'Available Doctors',
          value: fmtNumber(k.availableDoctors ?? k.activeStaff),
          subtitle: `${fmtNumber(k.activeStaff)} total active staff`,
          spark: [6, 7, 7, 8, 8, 8, k.availableDoctors ?? 8],
          tone: 'lime',
          icon: Stethoscope,
          to: '/doctors',
          badge: null,
        },
  ];

  const appointmentsList = (data.todayAppointmentsList ?? data.upcomingAppointments ?? []).slice(0, 7);
  const wards = data.wardBreakdown ?? [];
  const tasks = data.pendingTasks ?? [];

  const gridLineColor = darkMode ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.07)';
  const tickTextColor = darkMode ? '#94A3B8' : '#64748B';

  return (
    <div className="space-y-6">
      {/* Greeting Bar & Role Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-1">
        <div className="min-w-0 space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {getTimeGreeting()}, {user?.firstName || 'Doctor'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {fmtNumber(k.activeAdmissions)} active inpatients · {fmtNumber(freeBeds)} beds available ·{' '}
            {fmtNumber(k.activeEmergency)} ER cases in queue · {fmtNumber(pendingReports)} pending diagnostics
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Updated {data.lastUpdated ? fmtDateTime(data.lastUpdated) : 'just now'}
            </span>
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 font-medium transition-colors"
            >
              <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {roleActions.secondary.map((act) => (
            <Button key={act.to} variant="secondary" onClick={() => navigate(act.to)}>
              {act.label}
            </Button>
          ))}
          <Button onClick={() => navigate(roleActions.primary.to)}>
            {roleActions.primary.label}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Quick Actions</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Jump directly into common hospital workflows</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/patients')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
            >
              <UserRound className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              Register Patient
            </button>
            <button
              type="button"
              onClick={() => navigate('/appointments')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => navigate('/emergency')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-rose-500/50 hover:text-rose-700 dark:hover:text-rose-300 transition-colors"
            >
              <Siren className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
              Emergency Triage
            </button>
            <button
              type="button"
              onClick={() => navigate('/wards')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500/60 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
            >
              <BedDouble className="h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
              Beds &amp; Wards
            </button>
          </div>
        </div>
      </Card>

      {/* Eight Clickable KPI Tiles (2 rows of 4) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiTiles.map((tile) => (
          <KpiCard
            key={tile.key}
            title={tile.title}
            value={tile.value}
            icon={tile.icon}
            tone={tile.tone}
            subtitle={tile.subtitle}
            meta={tile.meta}
            sparkData={tile.spark}
            progress={tile.progress}
            progressLabel={tile.progressLabel}
            badge={tile.badge}
            trendIcon={tile.trendIcon}
            onClick={() => navigate(tile.to)}
          />
        ))}
      </div>

      {/* Main Split Grid: Left Two-Thirds + Right One-Third */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Two-Thirds */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Patient Flow Chart (7 / 30 / 90 days) */}
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Patient Flow
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily outpatient appointments, inpatient admissions, and emergency arrivals.
                </p>
              </div>
              <div
                role="group"
                aria-label="Patient flow timeframe"
                className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1"
              >
                {([7, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setFlowRange(days)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      flowRange === days
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mb-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-teal-600" /> Appointments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-sky-600" /> Admissions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-500" /> Emergency
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={flowData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridLineColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickTextColor }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickTextColor }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                      borderColor: darkMode ? '#334155' : '#E2E8F0',
                      borderRadius: '10px',
                      color: darkMode ? '#F1F5F9' : '#0F172A',
                      fontSize: '12px',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="appointments"
                    name="Appointments"
                    stroke="#0D9488"
                    strokeWidth={2}
                    fill="#0D9488"
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="admissions"
                    name="Admissions"
                    stroke="#0284C7"
                    strokeWidth={2}
                    fill="#0284C7"
                    fillOpacity={0.12}
                  />
                  <Area
                    type="monotone"
                    dataKey="emergency"
                    name="Emergency"
                    stroke="#D97706"
                    strokeWidth={2}
                    fill="#D97706"
                    fillOpacity={0.1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Bed Occupancy by Ward */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Bed Occupancy by Ward
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time ward capacity synced with Admissions &amp; ICU.
                </p>
              </div>
              <Button variant="secondary" onClick={() => navigate('/wards')}>
                Manage Wards
              </Button>
            </div>

            {wards.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No wards configured.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {wards.map((w) => {
                  const isHigh = w.occupancyPct >= 85;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => navigate(w.wardType === 'ICU' ? '/icu' : '/wards')}
                      className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 hover:border-teal-500/60 transition-colors space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate">{w.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {w.floor || 'Main Wing'} · {fmtEnum(w.wardType)}
                          </p>
                        </div>
                        {isHigh ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-900 px-2 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                            <AlertTriangle className="h-3 w-3" /> {w.occupancyPct}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 px-2 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                            {w.occupancyPct}%
                          </span>
                        )}
                      </div>

                      <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${isHigh ? 'bg-rose-500' : 'bg-teal-600 dark:bg-teal-500'}`}
                          style={{ width: `${Math.min(100, w.occupancyPct)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{w.occupied} occupied</span>
                        <span>{w.available} free of {w.totalBeds}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Today's Appointments */}
          <Card className="p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Today&apos;s Appointments
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upcoming and in-progress patient consultations.
                </p>
              </div>
              <Button variant="secondary" onClick={() => navigate('/appointments')}>
                Full Schedule
              </Button>
            </div>

            {appointmentsList.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No appointments scheduled for today.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] ">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      <th className="py-2.5 pr-3">Patient</th>
                      <th className="py-2.5 pr-3">Doctor</th>
                      <th className="py-2.5 pr-3">Scheduled</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 tabular-nums">
                    {appointmentsList.map((a) => {
                      const isCritical = a.status === 'CANCELLED' || a.status === 'NO_SHOW';
                      const isWarning = a.status === 'CHECKED_IN';
                      return (
                        <tr
                          key={a.id}
                          onClick={() => navigate('/appointments')}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {a.patient.firstName} {a.patient.lastName}
                            </div>
                            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                              {a.patient.patientCode}
                            </div>
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-medium text-slate-800 dark:text-slate-200">{fmtDoctorName(a.doctor)}</div>
                            {a.doctor.department?.name && (
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {a.doctor.department.name}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                            {fmtDateTime(a.scheduledAt)}
                          </td>
                          <td className="py-3 text-right">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
                                isCritical
                                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                  : isWarning
                                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                    : 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                              }`}
                            >
                              {isCritical ? (
                                <AlertTriangle className="h-3 w-3" />
                              ) : isWarning ? (
                                <Clock className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {fmtEnum(a.status)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right One-Third: Urgent Alerts + Pending Tasks */}
        <div className="xl:col-span-4 space-y-5 min-w-0">
          {/* Urgent Alerts */}
          <Card className="p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Urgent Alerts
              </h2>
              <Button variant="ghost" className="text-xs px-2.5 py-1" onClick={() => navigate('/notifications')}>
                View All
              </Button>
            </div>

            <div className="space-y-2.5">
              {data.alerts.map((alert) => {
                const isCritical = alert.severity === 'critical';
                const isWarning = alert.severity === 'warning';
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => navigate(alert.to || '/notifications')}
                    className={`w-full text-left rounded-xl p-3.5 border transition-colors flex items-start justify-between gap-3 ${
                      isCritical
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/70 hover:border-rose-400'
                        : isWarning
                          ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60 hover:border-amber-400'
                          : 'bg-sky-50/60 dark:bg-sky-950/25 border-sky-200 dark:border-sky-900/60 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {isCritical ? (
                        <Siren className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      ) : isWarning ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <span
                          className={`inline-block text-[11px] font-semibold mb-0.5 ${
                            isCritical
                              ? 'text-rose-700 dark:text-rose-300'
                              : isWarning
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {isCritical ? 'Critical' : isWarning ? 'Warning' : 'Notice'}
                        </span>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {alert.label}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums shrink-0 ${
                        isCritical
                          ? 'bg-rose-600 text-white'
                          : isWarning
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      }`}
                    >
                      {alert.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Pending Tasks */}
          <Card className="p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Pending Tasks
              </h2>
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                <ClipboardCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                {tasks.reduce((s, t) => s + t.count, 0)} open
              </span>
            </div>

            <div className="space-y-2">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => navigate(task.to)}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 hover:border-teal-500/60 p-3.5 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {task.category}
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {task.title}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0 ${
                      task.count > 0
                        ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
                        : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {task.count}
                  </span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
