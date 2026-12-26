import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { CRUD_MODULES } from '../../lib/crudSchemas';
import { lazyNamed } from '../../lib/lazyNamed';
const CrudModulePage = lazyNamed(() => import('../../components/ui/CrudModule'), 'CrudModulePage');
const SmartDataView = lazyNamed(() => import('../../components/ui/SmartDataView'), 'SmartDataView');
const CpoePage = lazyNamed(() => import('./CpoePage'), 'CpoePage');
const CdssPage = lazyNamed(() => import('./CdssPage'), 'CdssPage');
const RisPacsPage = lazyNamed(() => import('./RisPacsPage'), 'RisPacsPage');
const LisQcPage = lazyNamed(() => import('./LisQcPage'), 'LisQcPage');
const BiomedicalPage = lazyNamed(() => import('./BiomedicalPage'), 'BiomedicalPage');
const CodingPage = lazyNamed(() => import('./CodingPage'), 'CodingPage');
const FacilityPage = lazyNamed(() => import('./FacilityPage'), 'FacilityPage');
const TransportPage = lazyNamed(() => import('./TransportPage'), 'TransportPage');
const CafeteriaPage = lazyNamed(() => import('./CafeteriaPage'), 'CafeteriaPage');
const ParkingPage = lazyNamed(() => import('./ParkingPage'), 'ParkingPage');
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
