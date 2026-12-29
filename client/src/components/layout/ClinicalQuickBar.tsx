import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BedDouble,
  CalendarCheck,
  CreditCard,
  FileHeart,
  FileText,
  FlaskConical,
  HeartPulse,
  Package,
  Pill,
  Radio,
  Siren,
  Stethoscope,
  Syringe,
  UserRound,
} from 'lucide-react';

interface QuickTab {
  to: string;
  label: string;
  icon: any;
}

const WORKSPACE_SUITES: { prefixMatches: string[]; suiteLabel: string; tabs: QuickTab[] }[] = [
  {
    prefixMatches: ['/patients', '/appointments', '/emr', '/doctors', '/prescriptions', '/vitals'],
    suiteLabel: 'Clinical & OPD Directorate',
    tabs: [
      { to: '/patients', label: 'Patients', icon: UserRound },
      { to: '/appointments', label: 'Appointments', icon: CalendarCheck },
      { to: '/emr', label: 'Medical Records', icon: FileHeart },
      { to: '/doctors', label: 'Doctors', icon: Stethoscope },
      { to: '/prescriptions', label: 'Prescriptions', icon: FileText },
      { to: '/vitals', label: 'Vitals & Triage', icon: HeartPulse },
    ],
  },
  {
    prefixMatches: ['/admissions', '/wards', '/emergency', '/ambulances', '/surgery', '/icu'],
    suiteLabel: 'Inpatient, Emergency & Surgical Care',
    tabs: [
      { to: '/admissions', label: 'Admissions & IPD', icon: BedDouble },
      { to: '/wards', label: 'Ward Bed Census', icon: BedDouble },
      { to: '/emergency', label: 'Emergency & Trauma', icon: Siren },
      { to: '/ambulances', label: 'Ambulance Fleet', icon: Siren },
      { to: '/surgery', label: 'Operating Theaters', icon: Syringe },
      { to: '/icu', label: 'Critical Care ICU', icon: HeartPulse },
    ],
  },
  {
    prefixMatches: ['/lab', '/radiology', '/ris-pacs', '/lis-qc', '/blood-bank'],
    suiteLabel: 'Diagnostics & Pathology',
    tabs: [
      { to: '/lab', label: 'Pathology Lab', icon: FlaskConical },
      { to: '/radiology', label: 'Radiology & Imaging', icon: Radio },
      { to: '/ris-pacs', label: 'RIS-PACS DICOM', icon: Radio },
      { to: '/lis-qc', label: 'LIS Quality Control', icon: FlaskConical },
      { to: '/blood-bank', label: 'Blood Bank', icon: Syringe },
    ],
  },
  {
    prefixMatches: ['/pharmacy', '/inventory', '/suppliers'],
    suiteLabel: 'Pharmacy & Medical Supply Chain',
    tabs: [
      { to: '/pharmacy', label: 'Pharmacy Dispensary', icon: Pill },
      { to: '/inventory', label: 'Hospital Inventory', icon: Package },
      { to: '/suppliers', label: 'Medical Suppliers', icon: Package },
    ],
  },
  {
    prefixMatches: ['/billing', '/payments', '/insurance', '/rcm', '/ar-ap'],
    suiteLabel: 'Revenue Cycle & Financial Administration',
    tabs: [
      { to: '/billing', label: 'Billing Invoices', icon: CreditCard },
      { to: '/payments', label: 'Cash Register', icon: CreditCard },
      { to: '/insurance', label: 'Insurance Claims', icon: CreditCard },
      { to: '/rcm', label: 'RCM Analytics', icon: CreditCard },
      { to: '/ar-ap', label: 'Ledger AR/AP', icon: CreditCard },
    ],
  },
];

export function ClinicalQuickBar() {
  const location = useLocation();
  const navigate = useNavigate();

  const activeSuite = useMemo(() => {
    return WORKSPACE_SUITES.find((s) => s.prefixMatches.some((p) => location.pathname === p));
  }, [location.pathname]);

  if (!activeSuite) return null;

  return (
    <nav
      aria-label="Clinical workspace navigation"
      className="mb-5 p-1 rounded-2xl bg-slate-100/80 dark:bg-[#111822] border border-slate-200/80 dark:border-[rgba(148,163,184,0.14)]"
    >
      <div className="flex items-center gap-1 overflow-x-auto hms-scroll">
        {activeSuite.tabs.map((tab) => {
          const Icon = tab.icon;
          const active = location.pathname === tab.to;
          return (
            <button
              key={tab.to}
              type="button"
              onClick={() => navigate(tab.to)}
              className={`relative inline-flex items-center gap-2 px-3.5 py-1.5 text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 rounded-xl transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                active
                  ? 'text-[#0B1220] dark:text-[#F1F5F9] font-semibold'
                  : 'text-slate-600 dark:text-[#94A3B8] hover:text-[#0B1220] dark:hover:text-[#F1F5F9] hover:bg-white/60 dark:hover:bg-white/[0.04]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="quickbar-active-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-[#1E2A3A] shadow-sm"
                />
              )}
              <Icon className={`relative z-10 h-3.5 w-3.5 shrink-0 ${active ? 'text-[#2563EB] dark:text-[#38BDF8]' : 'text-slate-500 dark:text-[#8492A6]'}`} />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
