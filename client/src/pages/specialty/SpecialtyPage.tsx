import React from 'react';
const CrudModulePage = React.lazy(() => import('../../components/ui/CrudModule').then((module) => ({ default: module.CrudModulePage })));
const CRUD_MODULES = React.lazy(() => import('../../lib/crudSchemas').then((module) => ({ default: module.CRUD_MODULES })));
const IcuPage = React.lazy(() => import('./IcuPage').then((module) => ({ default: module.IcuPage })));
const NursingPage = React.lazy(() => import('./NursingPage').then((module) => ({ default: module.NursingPage })));
const BloodBankPage = React.lazy(() => import('./BloodBankPage').then((module) => ({ default: module.BloodBankPage })));
const DialysisPage = React.lazy(() => import('./DialysisPage').then((module) => ({ default: module.DialysisPage })));
const OncologyPage = React.lazy(() => import('./OncologyPage').then((module) => ({ default: module.OncologyPage })));
const MaternityPage = React.lazy(() => import('./MaternityPage').then((module) => ({ default: module.MaternityPage })));
const DentalPage = React.lazy(() => import('./DentalPage').then((module) => ({ default: module.DentalPage })));
const OphthalmologyPage = React.lazy(() => import('./OphthalmologyPage').then((module) => ({ default: module.OphthalmologyPage })));
const PhysioPage = React.lazy(() => import('./PhysioPage').then((module) => ({ default: module.PhysioPage })));
const DietaryPage = React.lazy(() => import('./DietaryPage').then((module) => ({ default: module.DietaryPage })));
const EndoscopyPage = React.lazy(() => import('./EndoscopyPage').then((module) => ({ default: module.EndoscopyPage })));
const CardiologyPage = React.lazy(() => import('./CardiologyPage').then((module) => ({ default: module.CardiologyPage })));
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
