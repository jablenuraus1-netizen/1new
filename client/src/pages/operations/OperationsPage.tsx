import React from 'react';
const useQuery = React.lazy(() => import('@tanstack/react-query').then((module) => ({ default: module.useQuery })));
const apiFetch = React.lazy(() => import('../../lib/api').then((module) => ({ default: module.apiFetch })));
const CrudModulePage = React.lazy(() => import('../../components/ui/CrudModule').then((module) => ({ default: module.CrudModulePage })));
const CRUD_MODULES = React.lazy(() => import('../../lib/crudSchemas').then((module) => ({ default: module.CRUD_MODULES })));
const SmartDataView = React.lazy(() => import('../../components/ui/SmartDataView').then((module) => ({ default: module.SmartDataView })));
const CpoePage = React.lazy(() => import('./CpoePage').then((module) => ({ default: module.CpoePage })));
const CdssPage = React.lazy(() => import('./CdssPage').then((module) => ({ default: module.CdssPage })));
const RisPacsPage = React.lazy(() => import('./RisPacsPage').then((module) => ({ default: module.RisPacsPage })));
const LisQcPage = React.lazy(() => import('./LisQcPage').then((module) => ({ default: module.LisQcPage })));
const BiomedicalPage = React.lazy(() => import('./BiomedicalPage').then((module) => ({ default: module.BiomedicalPage })));
const CodingPage = React.lazy(() => import('./CodingPage').then((module) => ({ default: module.CodingPage })));
const FacilityPage = React.lazy(() => import('./FacilityPage').then((module) => ({ default: module.FacilityPage })));
const TransportPage = React.lazy(() => import('./TransportPage').then((module) => ({ default: module.TransportPage })));
const CafeteriaPage = React.lazy(() => import('./CafeteriaPage').then((module) => ({ default: module.CafeteriaPage })));
const ParkingPage = React.lazy(() => import('./ParkingPage').then((module) => ({ default: module.ParkingPage })));
export function OperationsPage({ title, endpoint, subtitle }: {
  title: string; endpoint: string; subtitle: string; pdfAction?: unknown;
}) {
  if (endpoint === 'cpoe') return <CpoePage />;
  if (endpoint === 'cdss') return <CdssPage />;
  if (endpoint === 'ris-pacs') return <RisPacsPage />;
  if (endpoint === 'lis-qc') return <LisQcPage />;
  if (endpoint === 'biomedical') return <BiomedicalPage />;
  if (endpoint === 'coding') return <CodingPage />;
  if (endpoint === 'facility') return <FacilityPage />;
  if (endpoint === 'transport') return <TransportPage />;
  if (endpoint === 'cafeteria') return <CafeteriaPage />;
  if (endpoint === 'parking') return <ParkingPage />;

  const cfg = CRUD_MODULES[endpoint];
  if (cfg) {
    return <CrudModulePage title={cfg.title} subtitle={cfg.subtitle} resources={cfg.resources} />;
  }
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['ops', endpoint],
    queryFn: () => apiFetch<unknown>(`/ops/${endpoint}`),
  });
  return (
    <SmartDataView
      title={title}
      subtitle={subtitle}
      data={data}
      isLoading={isLoading}
      isError={isError}
      onRefresh={() => { refetch(); }}
      badgeLabel="Operations"
    />
  );
}
