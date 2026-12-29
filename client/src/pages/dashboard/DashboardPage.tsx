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
import { motion } from 'framer-motion';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/auth.store';
import { useUiStore } from '../../store/ui.store';
import { usePermission } from '../../hooks/usePermission';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  fmtCurrency,
  fmtDateTime,
  fmtDoctorName,
  fmtEnum,
  fmtNumber,
} from '../../lib/utils';
import { Button, ErrorState, Skeleton } from '../../components/ui/Primitives';
import { KpiCard, type KpiBadge, type KpiTone } from '../../components/ui/KpiCard';
import { AnimatedProgress, Item, NumberTicker, rowVariants, Stagger } from '../../motion';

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

const NAME_BN_MAP: Record<string, string> = {
  super: 'সুপার',
  admin: 'অ্যাডমিন',
  administrator: 'অ্যাডমিনিস্ট্রেটর',
  doctor: 'চিকিৎসক',
  nurse: 'নার্স',
  staff: 'কর্মকর্তা',
  user: 'ব্যবহারকারী',
};

function getLocalizedGreeting(isBn: boolean): string {
  const h = new Date().getHours();
  if (isBn) {
    if (h < 12) return 'সুপ্রভাত';
    if (h < 17) return 'শুভ অপরাহ্ণ';
    return 'শুভ সন্ধ্যা';
  }
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getDisplayName(firstName: string | undefined, isBn: boolean): string {
  const clean = (firstName || '').trim();
  if (!clean) return isBn ? 'চিকিৎসক' : 'Doctor';
  if (!isBn) return clean;
  const mapped = NAME_BN_MAP[clean.toLowerCase()];
  return mapped || clean;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const darkMode = useUiStore((s) => s.darkMode);
  const { hasRole } = usePermission();
  const { isBn, t, tn } = useLanguage();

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
          { label: isBn ? 'প্রাপ্য ও দেয় হিসাব' : 'AR / AP', to: '/ar-ap' },
          { label: isBn ? 'ক্যাশ রেজিস্টার' : 'Cash Register', to: '/payments' },
        ],
        primary: { label: isBn ? 'বিলিং ও ইনভয়েস' : 'Billing & Invoices', to: '/billing' },
      };
    }
    if (hasRole('HR')) {
      return {
        secondary: [
          { label: isBn ? 'ছুটির আবেদন' : 'Leave Requests', to: '/leaves' },
          { label: isBn ? 'শিফট রোস্টার' : 'Shift Roster', to: '/shifts' },
        ],
        primary: { label: isBn ? 'কর্মকর্তা তালিকা' : 'Employees', to: '/employees' },
      };
    }
    if (hasRole('DOCTOR')) {
      return {
        secondary: [
          { label: isBn ? 'ইএমআর পোর্টাল' : 'EMR Portal', to: '/emr' },
          { label: isBn ? 'ডায়াগনস্টিকস' : 'Diagnostics', to: '/lab' },
        ],
        primary: { label: isBn ? 'ডাক্তার পোর্টাল' : 'Doctor Portal', to: '/portal/doctor' },
      };
    }
    if (hasRole('NURSE')) {
      return {
        secondary: [
          { label: isBn ? 'ভাইটাল লগ' : 'Vitals Log', to: '/vitals' },
          { label: isBn ? 'ওয়ার্ড ও শয্যা' : 'Wards & Beds', to: '/wards' },
        ],
        primary: { label: isBn ? 'নার্স পোর্টাল' : 'Nurse Portal', to: '/portal/nurse' },
      };
    }
    return {
      secondary: [
        { label: isBn ? 'রিপোর্ট ও বিশ্লেষণ' : 'Analytics', to: '/reports' },
        { label: isBn ? 'রোগী তালিকা' : 'Patients', to: '/patients' },
      ],
      primary: { label: isBn ? 'বিলিং ও ইনভয়েস' : 'Billing & Invoices', to: '/billing' },
    };
  }, [hasRole, isBn]);

  const flowData = useMemo(() => {
    const raw = data?.flowSeries ?? [];
    if (raw.length === 0) return [];
    const sliced = raw.slice(-flowRange);
    const localized = sliced.map((pt) => {
      const d = new Date(pt.date);
      const label = Number.isNaN(d.getTime())
        ? tn(pt.label)
        : d.toLocaleDateString(isBn ? 'bn-BD' : 'en-US', {
            month: 'short',
            day: 'numeric',
          });
      return { ...pt, label };
    });

    if (flowRange === 90) {
      const buckets: typeof localized = [];
      for (let i = 0; i < localized.length; i += 6) {
        const chunk = localized.slice(i, i + 6);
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
    return localized;
  }, [data?.flowSeries, flowRange, isBn, tn]);

  const recentSparkPoints = useMemo(() => {
    const raw = (data?.flowSeries ?? []).slice(-10);
    if (raw.length < 2) return [];
    return raw.map((d) => d.total);
  }, [data?.flowSeries]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <div className="hms-kpi-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
        <div className="hms-dashboard-split">
          <Skeleton className="h-96 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        title={isBn ? 'হাসপাতালের তথ্য লোড করা যায়নি' : 'Unable to load hospital telemetry'}
        message={
          isBn
            ? 'এই মুহূর্তে লাইভ অপারেশনাল তথ্য পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Live hospital operational telemetry could not be retrieved right now.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  const k = data.kpis;
  const totalBeds = Math.max(0, k.totalBeds ?? 0);
  const rawFreeBeds = Math.max(0, k.freeBeds ?? Math.max(0, totalBeds - (k.occupiedBeds ?? 0)));
  const occBeds = Math.min(
    totalBeds,
    Math.max(0, typeof k.occupiedBeds === 'number' ? k.occupiedBeds : Math.max(0, totalBeds - rawFreeBeds)),
  );
  const freeBeds = Math.min(totalBeds, rawFreeBeds);
  const turnoverBeds = Math.max(0, totalBeds - occBeds - freeBeds);
  const occPct = totalBeds > 0 ? Math.round((occBeds / totalBeds) * 100) : 0;

  const icuTot = Math.max(0, k.icuTotal ?? 0);
  const icuOcc = Math.min(icuTot, Math.max(0, k.icuOccupied ?? 0));
  const icuFree = Math.max(0, icuTot - icuOcc);
  const icuPct = icuTot > 0 ? Math.round((icuOcc / icuTot) * 100) : 0;

  const pendingReports = k.pendingReports ?? k.pendingLabs + (k.pendingRadiology ?? 0);
  const refundedAmt = k.refundedAmount ?? 0;
  const grossRev = k.grossRevenue ?? k.totalRevenue;
  const erCrit = k.erCritical ?? 0;
  const erStandard = Math.max(0, k.activeEmergency - erCrit);

  const lastSyncLabel = isFetching
    ? isBn
      ? 'সিঙ্ক হচ্ছে…'
      : 'Syncing…'
    : data.lastUpdated
      ? tn(
          new Date(data.lastUpdated).toLocaleTimeString(isBn ? 'bn-BD' : 'en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }),
        )
      : isBn
        ? 'লাইভ সিঙ্ক'
        : 'Live Sync';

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
      title: isBn ? 'আজকের রোগী' : "Today's Patients",
      value: <NumberTicker value={k.todayPatients ?? k.todayAppointments} />,
      subtitle: isBn
        ? `${fmtNumber(k.totalPatients)} জন নিবন্ধিত`
        : `${fmtNumber(k.totalPatients)} total registered`,
      meta: isBn
        ? `${fmtNumber(k.activeAdmissions)} জন ভর্তি`
        : `${fmtNumber(k.activeAdmissions)} admitted`,
      spark: recentSparkPoints,
      tone: 'butter',
      icon: UserRound,
      to: '/patients',
      badge: null,
    },
    {
      key: 'appointments',
      title: isBn ? 'আজকের অ্যাপয়েন্টমেন্ট' : "Today's Appointments",
      value: <NumberTicker value={k.todayAppointments} />,
      subtitle: isBn
        ? `মোট ${fmtNumber(k.totalAppointments)} টি নির্ধারিত`
        : `${fmtNumber(k.totalAppointments)} total scheduled`,
      meta: isBn
        ? `${fmtNumber(k.availableDoctors ?? k.activeStaff)} জন চিকিৎসক উপলব্ধ`
        : `${fmtNumber(k.availableDoctors ?? k.activeStaff)} doctors available`,
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.appointments),
      tone: 'sky',
      icon: CalendarCheck,
      to: '/appointments',
      badge: null,
    },
    {
      key: 'beds',
      title: isBn ? 'উপলব্ধ শয্যা' : 'Available Beds',
      value: (
        <>
          <NumberTicker value={freeBeds} /> / <NumberTicker value={totalBeds} />
        </>
      ),
      subtitle: isBn
        ? turnoverBeds > 0
          ? `${fmtNumber(occBeds)} দখল · ${fmtNumber(turnoverBeds)} প্রস্তুত হচ্ছে`
          : `${fmtNumber(occBeds)} টি দখল · ${fmtNumber(occPct)}% ব্যবহার`
        : turnoverBeds > 0
          ? `${fmtNumber(occBeds)} occupied · ${fmtNumber(turnoverBeds)} turnover`
          : `${fmtNumber(occBeds)} occupied · ${fmtNumber(occPct)}% utilization`,
      progress: occPct,
      progressLabel: isBn ? `${fmtNumber(occPct)}% ব্যবহৃত` : `${fmtNumber(occPct)}% occupied`,
      tone: 'aqua',
      icon: BedDouble,
      to: '/wards',
      badge:
        occPct >= 90
          ? { tone: 'warning', label: isBn ? 'প্রায় পূর্ণ' : 'Near Full' }
          : null,
      trendIcon: 'activity',
    },
    {
      key: 'icu',
      title: isBn ? 'আইসিইউ দখল হার' : 'ICU Occupancy',
      value: <NumberTicker value={icuPct} suffix="%" />,
      subtitle: isBn
        ? `${fmtNumber(icuTot)} টির মধ্যে ${fmtNumber(icuOcc)} টি ব্যবহৃত`
        : `${fmtNumber(icuOcc)} of ${fmtNumber(icuTot)} ICU beds in use`,
      progress: icuPct,
      progressLabel: isBn
        ? `${fmtNumber(icuFree)} টি আইসিইউ খালি`
        : `${fmtNumber(icuFree)} ICU free`,
      tone: 'lime',
      icon: HeartPulse,
      to: '/icu',
      badge:
        icuPct >= 85
          ? { tone: 'critical', label: isBn ? 'উচ্চ চাপ' : 'High Load' }
          : { tone: 'ok', label: isBn ? 'স্থিতিশীল' : 'Stable' },
      trendIcon: 'activity',
    },
    {
      key: 'emergency',
      title: isBn ? 'জরুরি রোগী' : 'Emergency Cases',
      value: <NumberTicker value={k.activeEmergency} />,
      subtitle: isBn
        ? `${fmtNumber(erCrit)} জন অতি গুরুতর`
        : `${fmtNumber(erCrit)} high-acuity`,
      meta: isBn
        ? `${fmtNumber(erStandard)} জন সাধারণ`
        : `${fmtNumber(erStandard)} standard`,
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.emergency),
      tone: 'butter',
      icon: Siren,
      to: '/emergency',
      badge:
        erCrit > 0
          ? { tone: 'critical', label: isBn ? 'গুরুতর ইআর' : 'Critical ER' }
          : k.activeEmergency > 0
            ? { tone: 'warning', label: isBn ? 'সক্রিয় সারি' : 'Active Queue' }
            : { tone: 'ok', label: isBn ? 'স্বাভাবিক' : 'Clear' },
    },
    {
      key: 'adm-dis',
      title: isBn ? 'ভর্তি ও ছাড়পত্র' : 'Admissions & Discharges',
      value: (
        <>
          <NumberTicker value={k.admissionsToday ?? 0} /> /{' '}
          <NumberTicker value={k.dischargesToday ?? 0} />
        </>
      ),
      subtitle: isBn
        ? `${fmtNumber(k.activeAdmissions)} জন সক্রিয় ভর্তি রোগী`
        : `${fmtNumber(k.activeAdmissions)} active inpatients`,
      meta: isBn ? 'আজ ভর্তি / ছাড়পত্র' : 'In / Out today',
      spark: (data.flowSeries ?? []).slice(-7).map((d) => d.admissions),
      tone: 'sky',
      icon: Activity,
      to: '/admissions',
      badge: null,
    },
    {
      key: 'reports',
      title: isBn ? 'অপেক্ষমাণ ডায়াগনস্টিকস' : 'Pending Diagnostics',
      value: <NumberTicker value={pendingReports} />,
      subtitle: isBn
        ? `${fmtNumber(k.pendingLabs)} ল্যাব · ${fmtNumber(k.pendingRadiology ?? 0)} রেডিওলজি`
        : `${fmtNumber(k.pendingLabs)} lab · ${fmtNumber(k.pendingRadiology ?? 0)} rad`,
      meta: isBn ? 'অনুমোদনের অপেক্ষায়' : 'Pending sign-off',
      tone: 'aqua',
      icon: FlaskConical,
      to: '/lab',
      badge:
        pendingReports > 6
          ? { tone: 'warning', label: isBn ? 'জমে আছে' : 'Backlog' }
          : null,
      trendIcon: 'activity',
    },
    canViewRevenue
      ? {
          key: 'revenue',
          title: isBn ? 'আজকের নিট আয়' : "Today's Net Revenue",
          value: <NumberTicker value={k.todayRevenue ?? 0} prefix="৳" decimals={2} />,
          subtitle:
            refundedAmt > 0
              ? isBn
                ? `মোট ${fmtCurrency(grossRev, 0)} · -${fmtCurrency(refundedAmt, 0)} রিফান্ড`
                : `Gross ${fmtCurrency(grossRev, 0)} · -${fmtCurrency(refundedAmt, 0)} refund`
              : isBn
                ? `সর্বমোট নিট ${fmtCurrency(k.totalRevenue)}`
                : `All-time net ${fmtCurrency(k.totalRevenue)}`,
          meta: isBn
            ? `সর্বমোট ${fmtCurrency(k.totalRevenue, 0)}`
            : `All-time ${fmtCurrency(k.totalRevenue, 0)}`,
          tone: 'lime',
          icon: Banknote,
          to: '/billing',
          badge: null,
        }
      : {
          key: 'doctors',
          title: isBn ? 'উপলব্ধ চিকিৎসক' : 'Available Doctors',
          value: <NumberTicker value={k.availableDoctors ?? k.activeStaff} />,
          subtitle: isBn
            ? `মোট ${fmtNumber(k.activeStaff)} জন সক্রিয় কর্মী`
            : `${fmtNumber(k.activeStaff)} total active staff`,
          tone: 'lime',
          icon: Stethoscope,
          to: '/doctors',
          badge: null,
        },
  ];

  const quickActions = [
    {
      title: isBn ? 'রোগী নিবন্ধন' : 'Register Patient',
      subtitle: isBn ? 'ভর্তি ও রোগীর তথ্য' : 'Intake & demographics',
      to: '/patients',
      icon: UserRound,
      accent: 'text-sky-600 dark:text-sky-400 bg-sky-500/10 border-sky-500/20',
    },
    {
      title: isBn ? 'অ্যাপয়েন্টমেন্ট বুক' : 'Book Visit',
      subtitle: isBn ? 'বহির্বিভাগ ও চিকিৎসক সূচি' : 'OPD & clinician calendar',
      to: '/appointments',
      icon: CalendarCheck,
      accent: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
    },
    {
      title: isBn ? 'জরুরি ট্রায়াজ' : 'Emergency Triage',
      subtitle: isBn ? 'তাৎক্ষণিক জরুরি ভর্তি' : 'Immediate acuity intake',
      to: '/emergency',
      icon: Siren,
      accent: 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/20',
    },
    {
      title: isBn ? 'ওয়ার্ড ও শয্যা' : 'Wards & Census',
      subtitle: isBn
        ? `${fmtNumber(freeBeds)} টি শয্যা খালি`
        : `${fmtNumber(freeBeds)} beds available`,
      to: '/wards',
      icon: BedDouble,
      accent: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    },
  ];

  const appointmentsList = (data.todayAppointmentsList ?? data.upcomingAppointments ?? []).slice(0, 7);
  const wards = data.wardBreakdown ?? [];
  const tasks = data.pendingTasks ?? [];

  const gridLineColor = darkMode ? 'rgba(148,163,184,0.1)' : 'rgba(15,23,42,0.06)';
  const tickTextColor = darkMode ? '#94A3B8' : '#64748B';

  const seriesNames = {
    appointments: isBn ? 'বহির্বিভাগ অ্যাপয়েন্টমেন্ট' : 'Appointments',
    admissions: isBn ? 'ভর্তি রোগী' : 'Admissions',
    emergency: isBn ? 'জরুরি ট্রায়াজ' : 'Emergency',
  };

  return (
    <Stagger className="space-y-6">
      {/* Executive Command Hero Banner — Calm Dark Slate Surface */}
      <Item>
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-7 shadow-sm">
          {/* Very subtle top radial tint — no harsh neon orbs */}
          <div
            className="pointer-events-none absolute inset-0 opacity-70 dark:opacity-100"
            style={{
              background: darkMode
                ? 'radial-gradient(640px 220px at 88% -15%, rgba(56, 189, 248, 0.08), transparent 70%)'
                : 'radial-gradient(640px 220px at 88% -15%, rgba(37, 99, 235, 0.06), transparent 70%)',
            }}
          />

          <div className="relative z-10 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] dark:text-[#38BDF8] tracking-wide">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                  {isBn ? 'কমান্ড সেন্টার' : 'Command Center'}
                </span>
                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">•</span>
                <span className="text-slate-600 dark:text-[#B0BAC9] font-medium hidden sm:inline">
                  {isBn ? 'লেভেল-১ ট্রমা সেন্টার' : 'Level 1 Trauma Center'}
                </span>
                <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">•</span>
                <span className="text-slate-500 dark:text-[#8492A6] tabular-nums whitespace-nowrap">
                  {isBn ? 'দিবা শিফট ০৭:০০–১৯:০০' : 'Day Shift 07:00–19:00'}
                </span>
              </div>

              <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-[#0B1220] dark:text-[#F1F5F9] leading-tight">
                {getLocalizedGreeting(isBn)}, {getDisplayName(user?.firstName, isBn)}
              </h1>

              <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-[#94A3B8] tabular-nums leading-relaxed">
                {isBn ? (
                  <>
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(k.activeAdmissions)}
                    </span>{' '}
                    জন ভর্তি রোগী ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(freeBeds)}
                    </span>{' '}
                    টি শয্যা খালি ({fmtNumber(occPct)}% ব্যবহৃত) ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(k.activeEmergency)}
                    </span>{' '}
                    টি জরুরি কেস ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(pendingReports)}
                    </span>{' '}
                    টি অপেক্ষমাণ ডায়াগনস্টিকস
                  </>
                ) : (
                  <>
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(k.activeAdmissions)}
                    </span>{' '}
                    inpatients ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(freeBeds)}
                    </span>{' '}
                    beds free ({fmtNumber(occPct)}% occupancy) ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(k.activeEmergency)}
                    </span>{' '}
                    ER cases ·{' '}
                    <span className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                      {fmtNumber(pendingReports)}
                    </span>{' '}
                    pending diagnostics
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0 hms-action-strip">
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                title={isBn ? 'লাইভ তথ্য রিফ্রেশ করুন' : 'Refresh live telemetry'}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50 dark:bg-[#161F2C] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-[#CBD5E1] hover:bg-slate-100 dark:hover:bg-[#1E2A3A] transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${
                    isFetching
                      ? 'animate-spin text-[#38BDF8]'
                      : 'text-slate-500 dark:text-[#8492A6]'
                  }`}
                />
                <span className="tabular-nums text-xs">{lastSyncLabel}</span>
              </button>

              {roleActions.secondary.map((act) => (
                <Button key={act.to} variant="secondary" onClick={() => navigate(act.to)}>
                  {act.label}
                </Button>
              ))}

              <Button variant="primary" onClick={() => navigate(roleActions.primary.to)}>
                {roleActions.primary.label}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </Item>

      {/* Quick Clinical Action Strip — Clean Cards without Single-Letter Shortcut Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <Item key={act.to}>
              <button
                type="button"
                onClick={() => navigate(act.to)}
                className="w-full h-full group text-left rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-4 hover:border-slate-300 dark:hover:border-slate-600/70 hover:bg-slate-50/70 dark:hover:bg-[#161F2C] transition-all flex items-start gap-3.5"
              >
                <span
                  className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${act.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0B1220] dark:text-[#F1F5F9] leading-snug truncate">
                      {act.title}
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 dark:text-[#8492A6] group-hover:text-[#38BDF8] transition-colors shrink-0" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#8492A6] mt-0.5 leading-snug truncate">
                    {act.subtitle}
                  </p>
                </div>
              </button>
            </Item>
          );
        })}
      </div>

      {/* Eight Clickable KPI Tiles — Responsive auto-fit/minmax Grid with Uniform Heights */}
      <div className="hms-kpi-grid">
        {kpiTiles.map((tile) => (
          <Item key={tile.key} className="h-full">
            <KpiCard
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
          </Item>
        ))}
      </div>

      {/* Main Split Grid */}
      <div className="hms-dashboard-split">
        <div className="space-y-5 min-w-0">
          {/* Patient Flow Velocity Chart */}
          <Item>
            <section className="rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-[#0B1220] dark:text-[#F1F5F9] tracking-tight">
                    {isBn ? 'রোগী প্রবাহের গতি' : 'Patient Flow Velocity'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#8492A6] mt-1 leading-relaxed">
                    {isBn
                      ? 'প্রতিদিনের বহির্বিভাগ ভিজিট, ভর্তি এবং জরুরি রোগীর উপস্থিতি।'
                      : 'Daily outpatient visits, inpatient admissions, and emergency arrivals facility-wide.'}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label={isBn ? 'সময়সীমা নির্বাচন' : 'Patient flow timeframe'}
                  className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-[#0D131C] p-1 border border-slate-200/70 dark:border-slate-700/60"
                >
                  {([7, 30, 90] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setFlowRange(days)}
                      className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                        flowRange === days
                          ? 'text-[#0B1220] dark:text-[#F1F5F9]'
                          : 'text-slate-600 dark:text-[#8492A6] hover:text-[#0B1220] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {flowRange === days && (
                        <motion.span
                          layoutId="dashboard-flow-range"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-white dark:bg-[#1E2A3A] shadow-sm"
                        />
                      )}
                      <span className="relative z-10">
                        {isBn ? `${fmtNumber(days)} দিন` : `${days} Days`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 dark:text-[#B0BAC9] mb-4">
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
                  {seriesNames.appointments}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#818CF8]" />
                  {seriesNames.admissions}
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" />
                  {seriesNames.emergency}
                </span>
              </div>

              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={flowData} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                    <defs>
                      <linearGradient id="gradFlowAppointments" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="gradFlowAdmissions" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#818CF8" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#818CF8" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="gradFlowEmergency" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#FBBF24" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#FBBF24" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridLineColor} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: tickTextColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickFormatter={(v) => fmtNumber(v)}
                      tick={{ fontSize: 11, fill: tickTextColor }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value: any, name: any) => [fmtNumber(Number(value ?? 0)), String(name)]}
                      contentStyle={{
                        backgroundColor: darkMode ? '#161F2C' : '#FFFFFF',
                        borderColor: darkMode ? 'rgba(148,163,184,0.2)' : 'rgba(15,23,42,0.1)',
                        borderRadius: '12px',
                        color: darkMode ? '#F1F5F9' : '#0B1220',
                        fontSize: '12px',
                        boxShadow: '0 10px 28px rgba(0,0,0,0.25)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="appointments"
                      name={seriesNames.appointments}
                      stroke="#38BDF8"
                      strokeWidth={2.25}
                      fill="url(#gradFlowAppointments)"
                      animationDuration={900}
                      animationEasing="ease-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="admissions"
                      name={seriesNames.admissions}
                      stroke="#818CF8"
                      strokeWidth={2}
                      fill="url(#gradFlowAdmissions)"
                      animationDuration={900}
                      animationBegin={120}
                      animationEasing="ease-out"
                    />
                    <Area
                      type="monotone"
                      dataKey="emergency"
                      name={seriesNames.emergency}
                      stroke="#FBBF24"
                      strokeWidth={2}
                      fill="url(#gradFlowEmergency)"
                      animationDuration={900}
                      animationBegin={240}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          </Item>

          {/* Bed Occupancy by Ward */}
          <Item>
            <section className="rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#0B1220] dark:text-[#F1F5F9] tracking-tight">
                    {isBn ? 'ওয়ার্ড অনুযায়ী শয্যা দখল হার' : 'Bed Occupancy by Ward'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#8492A6] mt-0.5">
                    {isBn
                      ? 'ভর্তি ও ক্রিটিক্যাল কেয়ারের সাথে তাৎক্ষণিক সমন্বিত শয্যা তথ্য।'
                      : 'Real-time ward capacity synchronized with Admissions & Critical Care.'}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/wards')}>
                  {isBn ? 'ওয়ার্ড পরিচালনা' : 'Manage Wards'}
                </Button>
              </div>

              {wards.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-[#8492A6] py-8 text-center">
                  {isBn ? 'কোনো ওয়ার্ড নিবন্ধিত নেই।' : 'No wards currently registered.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {wards.map((w) => {
                    const safeTotal = Math.max(0, w.totalBeds);
                    const safeOcc = Math.min(safeTotal, Math.max(0, w.occupied));
                    const safeAvail = Math.min(safeTotal, Math.max(0, w.available));
                    const safePct = safeTotal > 0 ? Math.round((safeOcc / safeTotal) * 100) : 0;
                    const isHigh = safePct >= 85;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => navigate(w.wardType === 'ICU' ? '/icu' : '/wards')}
                        className="text-left rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-slate-50/70 dark:bg-[#161F2C]/60 hover:bg-slate-100/70 dark:hover:bg-[#161F2C] hover:border-slate-300 dark:hover:border-slate-600/70 p-4 space-y-3 transition-colors group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#0B1220] dark:text-[#F1F5F9] leading-snug truncate group-hover:text-[#38BDF8] transition-colors">
                              {t(w.name)}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-[#8492A6] mt-0.5 leading-snug">
                              {w.floor ? t(w.floor) : isBn ? 'মূল ভবন' : 'Main Wing'} · {fmtEnum(w.wardType)}
                            </p>
                          </div>
                          {isHigh ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 text-rose-600 dark:text-rose-400 border border-rose-500/20 px-2.5 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                              <AlertTriangle className="h-3 w-3" /> {fmtNumber(safePct)}%
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/20 px-2.5 py-0.5 text-xs font-semibold shrink-0 tabular-nums">
                              {fmtNumber(safePct)}%
                            </span>
                          )}
                        </div>

                        <AnimatedProgress
                          value={Math.min(100, safePct)}
                          className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-700/60"
                          barClassName={`rounded-full ${
                            isHigh ? 'bg-rose-500' : 'bg-[#38BDF8]'
                          }`}
                        />

                        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums">
                          <span>
                            {isBn
                              ? `${fmtNumber(safeOcc)} টি দখল`
                              : `${fmtNumber(safeOcc)} occupied`}
                          </span>
                          <span>
                            {isBn
                              ? `${fmtNumber(safeTotal)} টির মধ্যে ${fmtNumber(safeAvail)} টি খালি`
                              : `${fmtNumber(safeAvail)} free of ${fmtNumber(safeTotal)}`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </Item>

          {/* Today's Scheduled Appointments */}
          <Item>
            <section className="rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#0B1220] dark:text-[#F1F5F9] tracking-tight">
                    {isBn ? 'আজকের অ্যাপয়েন্টমেন্ট তালিকা' : "Today's Appointments"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-[#8492A6] mt-0.5">
                    {isBn
                      ? 'আসন্ন পরামর্শ ও নির্ধারিত বহির্বিভাগ সাক্ষাৎসমূহ।'
                      : 'Upcoming consultations and scheduled outpatient appointments.'}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => navigate('/appointments')}>
                  {isBn ? 'পূর্ণ সময়সূচি' : 'Full Schedule'}
                </Button>
              </div>

              {appointmentsList.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-[#8492A6]">
                  {isBn
                    ? 'আজ কোনো অ্যাপয়েন্টমেন্ট নির্ধারিত নেই।'
                    : 'No appointments scheduled for today.'}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200/80 dark:border-slate-700/50 text-xs font-semibold text-slate-500 dark:text-[#94A3B8] whitespace-nowrap text-left">
                        <th className="py-2.5 pr-4">{isBn ? 'রোগী' : 'Patient'}</th>
                        <th className="py-2.5 pr-4">{isBn ? 'চিকিৎসক' : 'Doctor'}</th>
                        <th className="py-2.5 pr-4">{isBn ? 'নির্ধারিত সময়' : 'Scheduled'}</th>
                        <th className="py-2.5 text-right">{isBn ? 'অবস্থা' : 'Status'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 tabular-nums">
                      {appointmentsList.map((a, idx) => {
                        const isCritical = a.status === 'CANCELLED' || a.status === 'NO_SHOW';
                        const isWarning = a.status === 'CHECKED_IN';
                        return (
                          <motion.tr
                            key={a.id}
                            variants={rowVariants}
                            initial="hidden"
                            animate="show"
                            custom={idx}
                            onClick={() => navigate('/appointments')}
                            className="cursor-pointer"
                          >
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-[#0B1220] dark:text-[#F1F5F9]">
                                {a.patient.firstName} {a.patient.lastName}
                              </div>
                              <div className="text-xs font-mono text-slate-500 dark:text-[#8492A6]">
                                {a.patient.patientCode}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="font-medium text-slate-800 dark:text-[#CBD5E1]">
                                {fmtDoctorName(a.doctor)}
                              </div>
                              {a.doctor.department?.name && (
                                <div className="text-xs text-slate-500 dark:text-[#8492A6]">
                                  {t(a.doctor.department.name)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 pr-4 whitespace-nowrap text-xs text-slate-600 dark:text-[#94A3B8]">
                              {fmtDateTime(a.scheduledAt)}
                            </td>
                            <td className="py-3 text-right">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
                                  isCritical
                                    ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                                    : isWarning
                                      ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                      : 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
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
                          </motion.tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </Item>
        </div>

        {/* Right Context Panel: Urgent Alerts & Pending Tasks */}
        <div className="hms-context-grid min-w-0">
          <Item>
            <section className="rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0B1220] dark:text-[#F1F5F9] tracking-tight">
                  {isBn ? 'জরুরি সতর্কতা' : 'Urgent Alerts'}
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/notifications')}
                >
                  {isBn ? 'সব দেখুন' : 'View All'}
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
                      className={`w-full text-left rounded-xl p-3.5 border flex items-start justify-between gap-3 transition-colors ${
                        isCritical
                          ? 'border-rose-500/25 bg-rose-500/[0.06] hover:bg-rose-500/[0.1]'
                          : isWarning
                            ? 'border-amber-500/25 bg-amber-500/[0.06] hover:bg-amber-500/[0.1]'
                            : 'border-sky-500/25 bg-sky-500/[0.06] hover:bg-sky-500/[0.1]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isCritical ? (
                          <Siren className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                        ) : isWarning ? (
                          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="h-4 w-4 text-sky-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <span
                            className={`inline-block text-[11px] font-semibold mb-0.5 ${
                              isCritical
                                ? 'text-rose-600 dark:text-rose-400'
                                : isWarning
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {isCritical
                              ? isBn
                                ? 'গুরুতর'
                                : 'Critical'
                              : isWarning
                                ? isBn
                                  ? 'সতর্কতা'
                                  : 'Warning'
                                : isBn
                                  ? 'বিজ্ঞপ্তি'
                                  : 'Notice'}
                          </span>
                          <p className="text-[13px] font-medium text-[#0B1220] dark:text-[#F1F5F9] leading-snug">
                            {t(alert.label)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums shrink-0 ${
                          isCritical
                            ? 'bg-rose-600 text-white'
                            : isWarning
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 dark:bg-slate-200 text-white dark:text-slate-900'
                        }`}
                      >
                        {fmtNumber(alert.count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </Item>

          <Item>
            <section className="rounded-2xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-white dark:bg-[#111822] p-5 sm:p-6 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[#0B1220] dark:text-[#F1F5F9] tracking-tight">
                  {isBn ? 'অপেক্ষমাণ কাজ' : 'Pending Tasks'}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-[#161F2C] border border-slate-200/80 dark:border-slate-700/60 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:text-[#CBD5E1] tabular-nums">
                  <ClipboardCheck className="h-3.5 w-3.5 text-amber-500" />
                  {isBn
                    ? `${fmtNumber(tasks.reduce((s, tItem) => s + tItem.count, 0))} টি খোলা`
                    : `${fmtNumber(tasks.reduce((s, tItem) => s + tItem.count, 0))} open`}
                </span>
              </div>

              <div className="space-y-2">
                {tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => navigate(task.to)}
                    className="w-full text-left rounded-xl border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)] bg-slate-50/70 dark:bg-[#161F2C]/60 hover:bg-slate-100/70 dark:hover:bg-[#161F2C] hover:border-slate-300 dark:hover:border-slate-600/70 p-3.5 flex items-center justify-between gap-3 group transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-500 dark:text-[#8492A6]">
                        {t(task.category)}
                      </p>
                      <p className="text-[13px] font-medium text-[#0B1220] dark:text-[#F1F5F9] leading-snug truncate mt-0.5 group-hover:text-[#38BDF8] transition-colors">
                        {t(task.title)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums shrink-0 ${
                        task.count > 0
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-slate-200/80 dark:bg-slate-700/60 text-slate-600 dark:text-[#94A3B8]'
                      }`}
                    >
                      {fmtNumber(task.count)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </Item>
        </div>
      </div>
    </Stagger>
  );
}
