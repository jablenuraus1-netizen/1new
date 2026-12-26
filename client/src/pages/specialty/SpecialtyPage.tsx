import React from 'react';
import { CRUD_MODULES } from '../../lib/crudSchemas';
import { lazyNamed } from '../../lib/lazyNamed';
const CrudModulePage = lazyNamed(() => import('../../components/ui/CrudModule'), 'CrudModulePage');
const IcuPage = lazyNamed(() => import('./IcuPage'), 'IcuPage');
const NursingPage = lazyNamed(() => import('./NursingPage'), 'NursingPage');
const BloodBankPage = lazyNamed(() => import('./BloodBankPage'), 'BloodBankPage');
const DialysisPage = lazyNamed(() => import('./DialysisPage'), 'DialysisPage');
const OncologyPage = lazyNamed(() => import('./OncologyPage'), 'OncologyPage');
const MaternityPage = lazyNamed(() => import('./MaternityPage'), 'MaternityPage');
const DentalPage = lazyNamed(() => import('./DentalPage'), 'DentalPage');
const OphthalmologyPage = lazyNamed(() => import('./OphthalmologyPage'), 'OphthalmologyPage');
const PhysioPage = lazyNamed(() => import('./PhysioPage'), 'PhysioPage');
const DietaryPage = lazyNamed(() => import('./DietaryPage'), 'DietaryPage');
const EndoscopyPage = lazyNamed(() => import('./EndoscopyPage'), 'EndoscopyPage');
const CardiologyPage = lazyNamed(() => import('./CardiologyPage'), 'CardiologyPage');
export function SpecialtyPage({ endpoint }: { title: string; endpoint: string; subtitle: string }) {
  if (endpoint === 'icu') return <IcuPage />;
  if (endpoint === 'nursing') return <NursingPage />;
  if (endpoint === 'blood-bank') return <BloodBankPage />;
  if (endpoint === 'dialysis') return <DialysisPage />;
  if (endpoint === 'oncology') return <OncologyPage />;
  if (endpoint === 'maternity') return <MaternityPage />;
  if (endpoint === 'dental') return <DentalPage />;
  if (endpoint === 'ophthalmology') return <OphthalmologyPage />;
  if (endpoint === 'physio') return <PhysioPage />;
  if (endpoint === 'dietary') return <DietaryPage />;
  if (endpoint === 'endoscopy') return <EndoscopyPage />;
  if (endpoint === 'cardiology') return <CardiologyPage />;

  const cfg = CRUD_MODULES[endpoint];
  if (!cfg) return <div className="p-6 text-sm text-slate-500">Module config not found: {endpoint}</div>;
  return <CrudModulePage title={cfg.title} subtitle={cfg.subtitle} resources={cfg.resources} />;
}
