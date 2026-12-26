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
import { Button, Card, ErrorState, Skeleton } from '../../components/ui/Primitives';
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
          { label: 'AR / AP', to: '/ar-ap' },
          { label: 'Cash Register', to: '/payments' },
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
          { label: 'EMR', to: '/emr' },
          { label: 'Lab (LIS)', to: '/lab' },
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
        { label: 'Reports', to: '/reports' },
        { label: 'Patients', to: '/patients' },
      ],
      primary: { label: 'Operations', to: '/dashboard' },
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
      <ErrorState
        title="Unable to load dashboard telemetry"
        message="Live hospital telemetry could not be retrieved right now."
        onRetry={() => refetch()}
      />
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
      meta: `${fmtNumber(k.activeAdmissions)} admitted`,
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
      subtitle: `${k.erCritical ?? 0} high-acuity`,
      meta: `${Math.max(0, k.activeEmergency - (k.erCritical ?? 0))} standard`,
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
      subtitle: `${k.pendingLabs} lab · ${k.pendingRadiology ?? 0} rad`,
      meta: 'Pending sign-off',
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
          subtitle:
            refundedAmt > 0
              ? `Gross ${fmtCurrency(grossRev, 0)} · -${fmtCurrency(refundedAmt, 0)} refund`
              : `All-time net ${fmtCurrency(k.totalRevenue)}`,
          meta: `All-time ${fmtCurrency(k.totalRevenue, 0)}`,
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
      {/* Executive Command Ribbon & Clinical Shift Status */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:px-5 shadow-xs">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3.5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Hospital Command Center
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">·</span>
              <span className="text-slate-500 dark:text-slate-400 font-medium hidden sm:inline">Level 1 Trauma</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">·</span>
              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums whitespace-nowrap">Day Shift 07:00–19:00</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {getTimeGreeting()}, {user?.firstName || 'Doctor'}
            </h1>
            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
              {fmtNumber(k.activeAdmissions)} inpatients · {fmtNumber(freeBeds)} beds free ({occPct}% census) · {fmtNumber(k.activeEmergency)} ER cases · {fmtNumber(pendingReports)} pending labs
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh live telemetry"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-teal-600' : 'text-slate-500'}`} />
              <span className="tabular-nums font-mono">
                {isFetching
                  ? 'Syncing'
                  : data.lastUpdated
                    ? new Date(data.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
                    : 'Live'}
              </span>
            </button>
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
      </div>

      {/* Fast Workflow Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="group text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 hover:border-teal-500/60 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="h-8 w-8 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center">
              <UserRound className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded">P</kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 transition-colors">Register Patient</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Intake &amp; demographics</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/appointments')}
          className="group text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 hover:border-sky-500/60 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="h-8 w-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded">A</kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 transition-colors">Book Visit</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">OPD &amp; doctor calendar</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/emergency')}
          className="group text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 hover:border-rose-500/60 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="h-8 w-8 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <Siren className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded">E</kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-rose-600 transition-colors">Emergency Triage</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">Immediate acuity intake</p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/wards')}
          className="group text-left rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 hover:border-teal-500/60 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
              <BedDouble className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-slate-100 dark:bg-slate-800 rounded">W</kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-teal-600 transition-colors">Wards &amp; Census</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{freeBeds} beds available</p>
        </button>
      </div>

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
                  Patient Flow Velocity
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily outpatient visits, inpatient admissions, and emergency arrivals across the facility.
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

            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-slate-400 mb-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-teal-600" /> Outpatient Appointments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-sky-600" /> Inpatient Admissions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-amber-500" /> Emergency Triage
              </span>
            </div>

            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={flowData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradFlowAppointments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D9488" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#0D9488" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradFlowAdmissions" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284C7" stopOpacity={0.24} />
                      <stop offset="95%" stopColor="#0284C7" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradFlowEmergency" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#D97706" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#D97706" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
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
                    fill="url(#gradFlowAppointments)"
                  />
                  <Area
                    type="monotone"
                    dataKey="admissions"
                    name="Admissions"
                    stroke="#0284C7"
                    strokeWidth={2}
                    fill="url(#gradFlowAdmissions)"
                  />
                  <Area
                    type="monotone"
                    dataKey="emergency"
                    name="Emergency"
                    stroke="#D97706"
                    strokeWidth={2}
                    fill="url(#gradFlowEmergency)"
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
