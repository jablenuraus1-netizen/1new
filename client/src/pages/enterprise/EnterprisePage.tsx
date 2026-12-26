import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { CRUD_MODULES } from '../../lib/crudSchemas';
import { lazyNamed } from '../../lib/lazyNamed';
const CrudModulePage = lazyNamed(() => import('../../components/ui/CrudModule'), 'CrudModulePage');
const SmartDataView = lazyNamed(() => import('../../components/ui/SmartDataView'), 'SmartDataView');
const RcmPage = lazyNamed(() => import('../finance/RcmPage'), 'RcmPage');
const ArApPage = lazyNamed(() => import('../finance/ArApPage'), 'ArApPage');
const CostBudgetingPage = lazyNamed(() => import('../finance/CostBudgetingPage'), 'CostBudgetingPage');
const FixedAssetsPage = lazyNamed(() => import('../finance/FixedAssetsPage'), 'FixedAssetsPage');
const TaxCompliancePage = lazyNamed(() => import('../finance/TaxCompliancePage'), 'TaxCompliancePage');
const PayerContractsPage = lazyNamed(() => import('../finance/PayerContractsPage'), 'PayerContractsPage');
const RecruitmentPage = lazyNamed(() => import('../workforce/RecruitmentPage'), 'RecruitmentPage');
const TrainingPage = lazyNamed(() => import('../workforce/TrainingPage'), 'TrainingPage');
const CredentialingPage = lazyNamed(() => import('../workforce/CredentialingPage'), 'CredentialingPage');
const WorkforceAnalyticsPage = lazyNamed(() => import('../workforce/WorkforceAnalyticsPage'), 'WorkforceAnalyticsPage');
const QualityPage = lazyNamed(() => import('../governance/QualityPage'), 'QualityPage');
const ConsentsPage = lazyNamed(() => import('../governance/ConsentsPage'), 'ConsentsPage');
const GrievancesPage = lazyNamed(() => import('../governance/GrievancesPage'), 'GrievancesPage');
const ClinicalAuditPage = lazyNamed(() => import('../governance/ClinicalAuditPage'), 'ClinicalAuditPage');
const StatutoryPage = lazyNamed(() => import('../governance/StatutoryPage'), 'StatutoryPage');
const InteropPage = lazyNamed(() => import('../interop/InteropPage'), 'InteropPage');
const MpiPage = lazyNamed(() => import('../interop/MpiPage'), 'MpiPage');
const DmsPage = lazyNamed(() => import('../interop/DmsPage'), 'DmsPage');
const MobilePwaPage = lazyNamed(() => import('../interop/MobilePwaPage'), 'MobilePwaPage');
const AiPlatformPage = lazyNamed(() => import('../interop/AiPlatformPage'), 'AiPlatformPage');
const IotPage = lazyNamed(() => import('../interop/IotPage'), 'IotPage');
const CrmPage = lazyNamed(() => import('../engagement/CrmPage'), 'CrmPage');
const PatientEducationPage = lazyNamed(() => import('../engagement/PatientEducationPage'), 'PatientEducationPage');
const ReferralsPage = lazyNamed(() => import('../engagement/ReferralsPage'), 'ReferralsPage');
const HealthPackagesPage = lazyNamed(() => import('../engagement/HealthPackagesPage'), 'HealthPackagesPage');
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
