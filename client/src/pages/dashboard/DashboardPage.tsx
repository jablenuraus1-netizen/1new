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
  Layers,
  RefreshCw,
  Siren,
  Sparkles,
  Stethoscope,
  TrendingUp,
  UserPlus,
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
          { label: 'EMR Portal', to: '/emr' },
          { label: 'Diagnostics', to: '/lab' },
        ],
        primary: { label: 'Doctor Portal', to: '/portal/doctor' },
      };
    }
    if (hasRole('NURSE')) {
      return {
        secondary: [
          { label: 'Vitals Log', to: '/vitals' },
          { label: 'Wards & Beds', to: '/wards' },
        ],
        primary: { label: 'Nurse Portal', to: '/portal/nurse' },
      };
    }
    return {
      secondary: [
        { label: 'Analytics', to: '/reports' },
        { label: 'Patients', to: '/patients' },
      ],
      primary: { label: 'Operations Hub', to: '/dashboard' },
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
    if (raw.length < 2) return [];
    return raw.map((d) => d.total);
  }, [data?.flowSeries]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <Skeleton className="xl:col-span-8 h-96 rounded-2xl" />
          <Skeleton className="xl:col-span-4 h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Unable to load hospital telemetry"
        message="Live hospital operational telemetry could not be retrieved right now."
        onRetry={() => refetch()}
      />
    );
  }

  const k = data.kpis;
  const totalBeds = k.totalBeds ?? 0;
  const freeBeds = k.freeBeds ?? Math.max(0, totalBeds - (k.occupiedBeds ?? 0));
  const icuPct = k.icuOccupancyPct ?? 0;
  const icuOcc = k.icuOccupied ?? 0;
  const icuTot = k.icuTotal ?? 0;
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
          tone: 'lime',
          icon: Stethoscope,
          to: '/doctors',
          badge: null,
        },
  ];

  const appointmentsList = (data.todayAppointmentsList ?? data.upcomingAppointments ?? []).slice(0, 7);
  const wards = data.wardBreakdown ?? [];
  const tasks = data.pendingTasks ?? [];

  const gridLineColor = darkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
  const tickTextColor = darkMode ? '#A7A9B1' : '#64748B';

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Executive Command Hero Ribbon — Apple VisionOS Translucent Surface */}
      <div className="relative overflow-hidden rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-2xl p-5 sm:p-7 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
        {/* Subtle luminous ambient glow behind header */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-[#2997FF]/10 dark:bg-[#2997FF]/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-[#A78BFA]/10 dark:bg-[#A78BFA]/10 blur-3xl" />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#2997FF] tracking-wide uppercase text-[11px]">
                <span className="h-2 w-2 rounded-full bg-[#2997FF] animate-pulse" />
                Project Aurora · Command Center
              </span>
              <span className="text-black/20 dark:text-white/20 hidden sm:inline">/</span>
              <span className="text-slate-500 dark:text-[#A7A9B1] font-medium hidden sm:inline">
                Level 1 Trauma Center
              </span>
              <span className="text-black/20 dark:text-white/20 hidden sm:inline">/</span>
              <span className="text-slate-500 dark:text-[#A7A9B1] font-mono tabular-nums whitespace-nowrap">
                Day Shift 07:00–19:00
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F5F5F7]">
              {getTimeGreeting()}, {user?.firstName || 'Doctor'}
            </h1>

            <p className="text-xs sm:text-[13px] text-slate-500 dark:text-[#A7A9B1] tabular-nums font-normal">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{fmtNumber(k.activeAdmissions)}</span> inpatients ·{' '}
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{fmtNumber(freeBeds)}</span> beds free ({occPct}% census) ·{' '}
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{fmtNumber(k.activeEmergency)}</span> ER cases ·{' '}
              <span className="text-slate-700 dark:text-slate-300 font-semibold">{fmtNumber(pendingReports)}</span> pending diagnostics
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* Live sync pill */}
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              title="Refresh live telemetry"
              className="inline-flex items-center gap-2 rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-black/[0.03] dark:bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#D8DCE5] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-all whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-[#2997FF]' : 'text-slate-400 dark:text-[#A7A9B1]'}`} />
              <span className="tabular-nums font-mono text-[11.5px]">
                {isFetching
                  ? 'Syncing…'
                  : data.lastUpdated
                    ? new Date(data.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
                    : 'Live Sync'}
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

      {/* Fast Workflow Island — Apple Segmented Quick Action Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => navigate('/patients')}
          className="group text-left rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/70 backdrop-blur-xl p-4 hover:border-[#2997FF]/50 dark:hover:border-[#2997FF]/50 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_20px_rgba(41,151,255,0.08)] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#2997FF]/10 text-[#2997FF] flex items-center justify-center transition-transform group-hover:scale-105">
              <UserRound className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-[#A7A9B1] bg-black/[0.03] dark:bg-white/[0.05] rounded-md border border-black/[0.04] dark:border-white/[0.06]">
              P
            </kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] group-hover:text-[#2997FF] transition-colors">
            Register Patient
          </p>
          <p className="text-[11px] text-slate-500 dark:text-[#A7A9B1] truncate mt-0.5">
            Intake &amp; demographics
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/appointments')}
          className="group text-left rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/70 backdrop-blur-xl p-4 hover:border-[#2997FF]/50 dark:hover:border-[#2997FF]/50 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_20px_rgba(41,151,255,0.08)] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#A78BFA]/10 text-[#A78BFA] flex items-center justify-center transition-transform group-hover:scale-105">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-[#A7A9B1] bg-black/[0.03] dark:bg-white/[0.05] rounded-md border border-black/[0.04] dark:border-white/[0.06]">
              A
            </kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] group-hover:text-[#2997FF] transition-colors">
            Book Visit
          </p>
          <p className="text-[11px] text-slate-500 dark:text-[#A7A9B1] truncate mt-0.5">
            OPD &amp; clinician calendar
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/emergency')}
          className="group text-left rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/70 backdrop-blur-xl p-4 hover:border-[#FF453A]/50 dark:hover:border-[#FF453A]/50 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_20px_rgba(255,69,58,0.08)] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#FF453A]/10 text-[#FF453A] flex items-center justify-center transition-transform group-hover:scale-105">
              <Siren className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-[#A7A9B1] bg-black/[0.03] dark:bg-white/[0.05] rounded-md border border-black/[0.04] dark:border-white/[0.06]">
              E
            </kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] group-hover:text-[#FF453A] transition-colors">
            Emergency Triage
          </p>
          <p className="text-[11px] text-slate-500 dark:text-[#A7A9B1] truncate mt-0.5">
            Immediate acuity intake
          </p>
        </button>

        <button
          type="button"
          onClick={() => navigate('/wards')}
          className="group text-left rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/70 backdrop-blur-xl p-4 hover:border-[#2997FF]/50 dark:hover:border-[#2997FF]/50 transition-all shadow-[0_2px_12px_rgba(0,0,0,0.02)] hover:shadow-[0_4px_20px_rgba(41,151,255,0.08)] active:scale-[0.99]"
        >
          <div className="flex items-center justify-between mb-2.5">
            <div className="h-9 w-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] text-slate-700 dark:text-[#D8DCE5] flex items-center justify-center transition-transform group-hover:scale-105">
              <BedDouble className="h-4 w-4" />
            </div>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-[#A7A9B1] bg-black/[0.03] dark:bg-white/[0.05] rounded-md border border-black/[0.04] dark:border-white/[0.06]">
              W
            </kbd>
          </div>
          <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5F7] group-hover:text-[#2997FF] transition-colors">
            Wards &amp; Census
          </p>
          <p className="text-[11px] text-slate-500 dark:text-[#A7A9B1] truncate mt-0.5">
            {freeBeds} beds available
          </p>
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

      {/* Main Split Grid: Left 8-col & Right 4-col */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Two-Thirds (8-col) */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Patient Flow Velocity Chart */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-xl p-5 sm:p-6 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7] tracking-tight">
                  Patient Flow Velocity
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#A7A9B1] mt-0.5">
                  Daily outpatient visits, inpatient admissions, and emergency arrivals facility-wide.
                </p>
              </div>

              {/* Apple Segmented Control */}
              <div
                role="group"
                aria-label="Patient flow timeframe"
                className="inline-flex items-center rounded-xl bg-black/[0.04] dark:bg-white/[0.05] p-1 border border-black/[0.04] dark:border-white/[0.06]"
              >
                {([7, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setFlowRange(days)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                      flowRange === days
                        ? 'bg-white dark:bg-[#1C202B] text-slate-900 dark:text-[#F5F5F7] shadow-sm'
                        : 'text-slate-600 dark:text-[#A7A9B1] hover:text-slate-900 dark:hover:text-[#F5F5F7]'
                    }`}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-[#A7A9B1] mb-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#2997FF]" /> Outpatient Appointments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#A78BFA]" /> Inpatient Admissions
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF9F0A]" /> Emergency Triage
              </span>
            </div>

            <div className="h-68 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={flowData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradFlowAppointments" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2997FF" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2997FF" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradFlowAdmissions" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#A78BFA" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#A78BFA" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="gradFlowEmergency" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#FF9F0A" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#FF9F0A" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridLineColor} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: tickTextColor }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: tickTextColor }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: darkMode ? '#12141B' : '#FFFFFF',
                      borderColor: darkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                      borderRadius: '14px',
                      color: darkMode ? '#F5F5F7' : '#08090D',
                      fontSize: '12px',
                      boxShadow: '0 12px 30px rgba(0,0,0,0.15)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="appointments"
                    name="Appointments"
                    stroke="#2997FF"
                    strokeWidth={2.5}
                    fill="url(#gradFlowAppointments)"
                  />
                  <Area
                    type="monotone"
                    dataKey="admissions"
                    name="Admissions"
                    stroke="#A78BFA"
                    strokeWidth={2}
                    fill="url(#gradFlowAdmissions)"
                  />
                  <Area
                    type="monotone"
                    dataKey="emergency"
                    name="Emergency"
                    stroke="#FF9F0A"
                    strokeWidth={2}
                    fill="url(#gradFlowEmergency)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bed Occupancy by Ward */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-xl p-5 sm:p-6 space-y-4 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7] tracking-tight">
                  Bed Occupancy by Ward
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#A7A9B1]">
                  Real-time ward capacity synchronized with Admissions &amp; Critical Care.
                </p>
              </div>
              <Button variant="secondary" onClick={() => navigate('/wards')}>
                Manage Wards
              </Button>
            </div>

            {wards.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-[#A7A9B1] py-8 text-center">
                No wards currently registered.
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
                      className="text-left rounded-2xl border border-black/[0.05] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] p-4 hover:border-[#2997FF]/50 dark:hover:border-[#2997FF]/50 transition-all space-y-3 group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 dark:text-[#F5F5F7] truncate group-hover:text-[#2997FF] transition-colors">
                            {w.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-[#A7A9B1]">
                            {w.floor || 'Main Wing'} · {fmtEnum(w.wardType)}
                          </p>
                        </div>
                        {isHigh ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FF453A]/10 text-[#FF453A] border border-[#FF453A]/20 px-2.5 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                            <AlertTriangle className="h-3 w-3" /> {w.occupancyPct}%
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-[#2997FF]/10 text-[#2997FF] px-2.5 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                            {w.occupancyPct}%
                          </span>
                        )}
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isHigh ? 'bg-[#FF453A]' : 'bg-[#2997FF]'
                          }`}
                          style={{ width: `${Math.min(100, w.occupancyPct)}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#A7A9B1] tabular-nums font-mono">
                        <span>{w.occupied} occupied</span>
                        <span>{w.available} free of {w.totalBeds}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Today's Scheduled Appointments */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-xl p-5 sm:p-6 space-y-4 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7] tracking-tight">
                  Today&apos;s Appointments
                </h2>
                <p className="text-xs text-slate-500 dark:text-[#A7A9B1]">
                  Upcoming consultations and scheduled outpatient appointments.
                </p>
              </div>
              <Button variant="secondary" onClick={() => navigate('/appointments')}>
                Full Schedule
              </Button>
            </div>

            {appointmentsList.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-[#A7A9B1]">
                No appointments scheduled for today.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px] border-collapse">
                  <thead>
                    <tr className="border-b border-black/[0.06] dark:border-white/[0.06] text-[11.5px] font-semibold text-slate-500 dark:text-[#A7A9B1] whitespace-nowrap text-left">
                      <th className="py-2.5 pr-4">Patient</th>
                      <th className="py-2.5 pr-4">Doctor</th>
                      <th className="py-2.5 pr-4">Scheduled</th>
                      <th className="py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04] tabular-nums">
                    {appointmentsList.map((a) => {
                      const isCritical = a.status === 'CANCELLED' || a.status === 'NO_SHOW';
                      const isWarning = a.status === 'CHECKED_IN';
                      return (
                        <tr
                          key={a.id}
                          onClick={() => navigate('/appointments')}
                          className="cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                        >
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-slate-900 dark:text-[#F5F5F7]">
                              {a.patient.firstName} {a.patient.lastName}
                            </div>
                            <div className="text-xs font-mono text-slate-500 dark:text-[#A7A9B1]">
                              {a.patient.patientCode}
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {fmtDoctorName(a.doctor)}
                            </div>
                            {a.doctor.department?.name && (
                              <div className="text-xs text-slate-500 dark:text-[#A7A9B1]">
                                {a.doctor.department.name}
                              </div>
                            )}
                          </td>
                          <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-600 dark:text-[#A7A9B1] font-mono">
                            {fmtDateTime(a.scheduledAt)}
                          </td>
                          <td className="py-3 text-right">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
                                isCritical
                                  ? 'bg-[#FF453A]/10 text-[#FF453A]'
                                  : isWarning
                                    ? 'bg-[#FF9F0A]/10 text-[#FF9F0A]'
                                    : 'bg-[#2997FF]/10 text-[#2997FF]'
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
          </div>
        </div>

        {/* Right One-Third: Urgent Alerts & Pending Tasks */}
        <div className="xl:col-span-4 space-y-5 min-w-0">
          {/* Urgent Alerts Island */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-xl p-5 sm:p-6 space-y-3.5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7] tracking-tight">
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
                    className={`w-full text-left rounded-2xl p-3.5 border transition-all flex items-start justify-between gap-3 ${
                      isCritical
                        ? 'bg-[#FF453A]/5 border-[#FF453A]/20 hover:border-[#FF453A]/40'
                        : isWarning
                          ? 'bg-[#FF9F0A]/5 border-[#FF9F0A]/20 hover:border-[#FF9F0A]/40'
                          : 'bg-[#2997FF]/5 border-[#2997FF]/20 hover:border-[#2997FF]/40'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      {isCritical ? (
                        <Siren className="h-4 w-4 text-[#FF453A] shrink-0 mt-0.5" />
                      ) : isWarning ? (
                        <AlertTriangle className="h-4 w-4 text-[#FF9F0A] shrink-0 mt-0.5" />
                      ) : (
                        <Info className="h-4 w-4 text-[#2997FF] shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <span
                          className={`inline-block text-[11px] font-semibold mb-0.5 ${
                            isCritical
                              ? 'text-[#FF453A]'
                              : isWarning
                                ? 'text-[#FF9F0A]'
                                : 'text-[#2997FF]'
                          }`}
                        >
                          {isCritical ? 'Critical' : isWarning ? 'Warning' : 'Notice'}
                        </span>
                        <p className="text-sm font-medium text-slate-900 dark:text-[#F5F5F7] leading-snug">
                          {alert.label}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums shrink-0 ${
                        isCritical
                          ? 'bg-[#FF453A] text-white shadow-sm'
                          : isWarning
                            ? 'bg-[#FF9F0A] text-white shadow-sm'
                            : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      }`}
                    >
                      {alert.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pending Tasks Island */}
          <div className="rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-white/80 dark:bg-[#12141B]/80 backdrop-blur-xl p-5 sm:p-6 space-y-3.5 shadow-[0_4px_24px_rgba(0,0,0,0.02)] dark:shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-[#F5F5F7] tracking-tight">
                Pending Tasks
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.05] dark:border-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-[#D8DCE5] tabular-nums font-mono">
                <ClipboardCheck className="h-3.5 w-3.5 text-[#2997FF]" />
                {tasks.reduce((s, t) => s + t.count, 0)} open
              </span>
            </div>

            <div className="space-y-2">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => navigate(task.to)}
                  className="w-full text-left rounded-2xl border border-black/[0.04] dark:border-white/[0.06] bg-black/[0.02] dark:bg-white/[0.02] hover:border-[#2997FF]/40 p-3.5 transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-500 dark:text-[#A7A9B1]">
                      {task.category}
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#F5F5F7] truncate mt-0.5 group-hover:text-[#2997FF] transition-colors">
                      {task.title}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0 ${
                      task.count > 0
                        ? 'bg-[#2997FF] text-white'
                        : 'bg-black/[0.04] dark:bg-white/[0.05] text-slate-500 dark:text-[#A7A9B1]'
                    }`}
                  >
                    {task.count}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
