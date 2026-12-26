import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  FileHeart,
  FileText,
  HeartPulse,
  Stethoscope,
  UserRound,
} from 'lucide-react';

const CLINICAL_ROUTES = [
  { to: '/patients', label: 'Patients', icon: UserRound },
  { to: '/appointments', label: 'Appointments', icon: CalendarCheck },
  { to: '/emr', label: 'Medical Records', icon: FileHeart },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope },
  { to: '/prescriptions', label: 'Prescriptions', icon: FileText },
  { to: '/vitals', label: 'Vitals', icon: HeartPulse },
];

export function ClinicalQuickBar() {
  const location = useLocation();
  const navigate = useNavigate();

  const isClinicalRoute = CLINICAL_ROUTES.some((r) => location.pathname === r.to);
  if (!isClinicalRoute) return null;

  return (
    <nav
      aria-label="Clinical workspace navigation"
      className="mb-5 border-b border-slate-200 dark:border-slate-800"
    >
      <div className="flex items-center gap-1 overflow-x-auto hms-scroll -mb-px">
        {CLINICAL_ROUTES.map((route) => {
          const Icon = route.icon;
          const active = location.pathname === route.to;
          return (
            <button
              key={route.to}
              type="button"
              onClick={() => navigate(route.to)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 ${
                active
                  ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-300 font-semibold'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{route.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
