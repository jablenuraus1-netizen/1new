import React from 'react';
const useQuery = React.lazy(() => import('@tanstack/react-query').then((module) => ({ default: module.useQuery })));
const apiFetch = React.lazy(() => import('../../lib/api').then((module) => ({ default: module.apiFetch })));
const CrudModulePage = React.lazy(() => import('../../components/ui/CrudModule').then((module) => ({ default: module.CrudModulePage })));
const CRUD_MODULES = React.lazy(() => import('../../lib/crudSchemas').then((module) => ({ default: module.CRUD_MODULES })));
const SmartDataView = React.lazy(() => import('../../components/ui/SmartDataView').then((module) => ({ default: module.SmartDataView })));
const RcmPage = React.lazy(() => import('../finance/RcmPage').then((module) => ({ default: module.RcmPage })));
const ArApPage = React.lazy(() => import('../finance/ArApPage').then((module) => ({ default: module.ArApPage })));
const CostBudgetingPage = React.lazy(() => import('../finance/CostBudgetingPage').then((module) => ({ default: module.CostBudgetingPage })));
const FixedAssetsPage = React.lazy(() => import('../finance/FixedAssetsPage').then((module) => ({ default: module.FixedAssetsPage })));
const TaxCompliancePage = React.lazy(() => import('../finance/TaxCompliancePage').then((module) => ({ default: module.TaxCompliancePage })));
const PayerContractsPage = React.lazy(() => import('../finance/PayerContractsPage').then((module) => ({ default: module.PayerContractsPage })));
const RecruitmentPage = React.lazy(() => import('../workforce/RecruitmentPage').then((module) => ({ default: module.RecruitmentPage })));
const TrainingPage = React.lazy(() => import('../workforce/TrainingPage').then((module) => ({ default: module.TrainingPage })));
const CredentialingPage = React.lazy(() => import('../workforce/CredentialingPage').then((module) => ({ default: module.CredentialingPage })));
const WorkforceAnalyticsPage = React.lazy(() => import('../workforce/WorkforceAnalyticsPage').then((module) => ({ default: module.WorkforceAnalyticsPage })));
const QualityPage = React.lazy(() => import('../governance/QualityPage').then((module) => ({ default: module.QualityPage })));
const ConsentsPage = React.lazy(() => import('../governance/ConsentsPage').then((module) => ({ default: module.ConsentsPage })));
const GrievancesPage = React.lazy(() => import('../governance/GrievancesPage').then((module) => ({ default: module.GrievancesPage })));
const ClinicalAuditPage = React.lazy(() => import('../governance/ClinicalAuditPage').then((module) => ({ default: module.ClinicalAuditPage })));
const StatutoryPage = React.lazy(() => import('../governance/StatutoryPage').then((module) => ({ default: module.StatutoryPage })));
const InteropPage = React.lazy(() => import('../interop/InteropPage').then((module) => ({ default: module.InteropPage })));
const MpiPage = React.lazy(() => import('../interop/MpiPage').then((module) => ({ default: module.MpiPage })));
const DmsPage = React.lazy(() => import('../interop/DmsPage').then((module) => ({ default: module.DmsPage })));
const MobilePwaPage = React.lazy(() => import('../interop/MobilePwaPage').then((module) => ({ default: module.MobilePwaPage })));
const AiPlatformPage = React.lazy(() => import('../interop/AiPlatformPage').then((module) => ({ default: module.AiPlatformPage })));
const IotPage = React.lazy(() => import('../interop/IotPage').then((module) => ({ default: module.IotPage })));
const CrmPage = React.lazy(() => import('../engagement/CrmPage').then((module) => ({ default: module.CrmPage })));
const PatientEducationPage = React.lazy(() => import('../engagement/PatientEducationPage').then((module) => ({ default: module.PatientEducationPage })));
const ReferralsPage = React.lazy(() => import('../engagement/ReferralsPage').then((module) => ({ default: module.ReferralsPage })));
const HealthPackagesPage = React.lazy(() => import('../engagement/HealthPackagesPage').then((module) => ({ default: module.HealthPackagesPage })));
export function EnterprisePage({ title, endpoint, subtitle }: {
  title: string; endpoint: string; subtitle: string; pdfAction?: unknown;
}) {
  if (endpoint === 'rcm') return <RcmPage />;
  if (endpoint === 'ar-ap') return <ArApPage />;
  if (endpoint === 'cost-accounting') return <CostBudgetingPage />;
  if (endpoint === 'fixed-assets') return <FixedAssetsPage />;
  if (endpoint === 'tax-compliance') return <TaxCompliancePage />;
  if (endpoint === 'payer-contracts') return <PayerContractsPage />;
  if (endpoint === 'recruitment') return <RecruitmentPage />;
  if (endpoint === 'training') return <TrainingPage />;
  if (endpoint === 'credentialing') return <CredentialingPage />;
  if (endpoint === 'workforce-analytics') return <WorkforceAnalyticsPage />;
  if (endpoint === 'quality') return <QualityPage />;
  if (endpoint === 'consents') return <ConsentsPage />;
  if (endpoint === 'grievances') return <GrievancesPage />;
  if (endpoint === 'clinical-audit') return <ClinicalAuditPage />;
  if (endpoint === 'statutory') return <StatutoryPage />;
  if (endpoint === 'interop') return <InteropPage />;
  if (endpoint === 'mpi') return <MpiPage />;
  if (endpoint === 'dms') return <DmsPage />;
  if (endpoint === 'mobile-pwa') return <MobilePwaPage />;
  if (endpoint === 'ai-platform') return <AiPlatformPage />;
  if (endpoint === 'iot') return <IotPage />;
  if (endpoint === 'crm') return <CrmPage />;
  if (endpoint === 'patient-education') return <PatientEducationPage />;
  if (endpoint === 'referrals') return <ReferralsPage />;
  if (endpoint === 'health-packages') return <HealthPackagesPage />;

  const cfg = CRUD_MODULES[endpoint];
  if (cfg) {
    return <CrudModulePage title={cfg.title} subtitle={cfg.subtitle} resources={cfg.resources} />;
  }
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['enterprise', endpoint],
    queryFn: () => apiFetch<unknown>(`/enterprise/${endpoint}`),
  });
  return (
    <SmartDataView
      title={title}
      subtitle={subtitle}
      data={data}
      isLoading={isLoading}
      isError={isError}
      onRefresh={() => { refetch(); }}
      badgeLabel="Enterprise"
    />
  );
}
