import { AgentContextInfo } from './aiTypes';

export function getCurrentRouteContext(pathname: string, _userRoles: string[]): AgentContextInfo {
  let moduleName = 'Hospital Dashboard';
  let quickPrompts = ['Show emergency status', 'Available beds', 'Today appointments'];

  if (pathname.includes('/patients')) {
    moduleName = 'Patient Directory';
    quickPrompts = ['How to register a new patient', 'Search patient by MRN', 'Patient demographics'];
  } else if (pathname.includes('/appointments')) {
    moduleName = 'Appointments Calendar';
    quickPrompts = ['Book new OPD visit', 'Doctor schedules', 'Reschedule appointment'];
  } else if (pathname.includes('/emergency')) {
    moduleName = 'Emergency & Trauma Center';
    quickPrompts = ['Active ER queue', 'Critical acuity cases', 'Triage protocol'];
  } else if (pathname.includes('/wards') || pathname.includes('/icu')) {
    moduleName = 'Wards & Bed Census';
    quickPrompts = ['Available beds in ICU', 'Ward occupancy rate', 'Patient transfer workflow'];
  }

  return {
    moduleName,
    routePath: pathname,
    isAuthorized: true,
    quickPrompts,
  };
}

export function detectNavigationIntent(_query: string, _userRoles: string[]) {
  return {
    isNavigationIntent: false,
    isAuthorized: true,
    targetRoute: '',
  };
}
