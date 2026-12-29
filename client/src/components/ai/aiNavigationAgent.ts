import { AgentContextInfo } from './aiTypes';

interface RouteMatch {
  match: (path: string) => boolean;
  moduleNameEn: string;
  moduleNameBn: string;
  promptsEn: string[];
  promptsBn: string[];
}

const ROUTE_CONTEXTS: RouteMatch[] = [
  {
    match: (p) => p.includes('/wards') || p.includes('/admissions') || p.includes('/icu'),
    moduleNameEn: 'Wards & Bed Census',
    moduleNameBn: 'ওয়ার্ড ও বেড সেন্সাস',
    promptsEn: ['Free beds by ward', 'ICU bed availability', 'Doctors today', 'ER status'],
    promptsBn: ['কোন ওয়ার্ডে কত বেড খালি?', 'ICU বেড অবস্থা', 'আজকের ডাক্তার', 'ইমার্জেন্সি অবস্থা'],
  },
  {
    match: (p) => p.includes('/emergency'),
    moduleNameEn: 'Emergency & Trauma',
    moduleNameBn: 'ইমার্জেন্সি ও ট্রমা',
    promptsEn: ['ER status & acuity', 'Free beds', 'Doctors today', 'Ambulance status'],
    promptsBn: ['ইমার্জেন্সি অবস্থা', 'খালি বেড কয়টা?', 'আজকের ডাক্তার', 'অ্যাম্বুলেন্স অবস্থা'],
  },
  {
    match: (p) => p.includes('/appointments') || p.includes('/doctors'),
    moduleNameEn: 'Doctors & Appointments',
    moduleNameBn: 'ডাক্তার ও অ্যাপয়েন্টমেন্ট',
    promptsEn: ['Doctors available today', 'Doctors tomorrow', 'Free beds', 'Unpaid bills'],
    promptsBn: ['আজকে কোন ডাক্তার আছেন?', 'কালকে কোন ডাক্তার বসবেন?', 'খালি বেড', 'বাকি বিল'],
  },
  {
    match: (p) => p.includes('/patients') || p.includes('/vitals') || p.includes('/emr'),
    moduleNameEn: 'Patients & Clinical',
    moduleNameBn: 'রোগী ও ক্লিনিক্যাল',
    promptsEn: ['Critical vitals & NEWS2', 'Admitted patients', 'Pending lab orders', 'Free beds'],
    promptsBn: ['ক্রিটিকাল রোগী ও NEWS2', 'ভর্তি রোগীর তালিকা', 'ল্যাব পেন্ডিং', 'খালি বেড'],
  },
  {
    match: (p) => p.includes('/pharmacy') || p.includes('/inventory'),
    moduleNameEn: 'Pharmacy & Inventory',
    moduleNameBn: 'ফার্মেসি ও স্টক',
    promptsEn: ['Low stock medicines', 'Expiring batches (FEFO)', 'Free beds', 'Unpaid bills'],
    promptsBn: ['কম স্টকের ওষুধ', 'মেয়াদোত্তীর্ণ ব্যাচ', 'খালি বেড', 'বাকি বিল'],
  },
  {
    match: (p) => p.includes('/billing') || p.includes('/payments') || p.includes('/insurance'),
    moduleNameEn: 'Billing & Revenue',
    moduleNameBn: 'বিলিং ও বকেয়া',
    promptsEn: ['Unpaid bills & dues', 'Today collection', 'Free beds', 'Doctors today'],
    promptsBn: ['বকেয়া বিল দেখান', 'আজকের আদায়', 'খালি বেড', 'আজকের ডাক্তার'],
  },
  {
    match: (p) => p.includes('/lab') || p.includes('/radiology'),
    moduleNameEn: 'Diagnostics (Lab & Rad)',
    moduleNameBn: 'ল্যাব ও রেডিওলজি',
    promptsEn: ['Pending lab orders', 'Radiology queue', 'ER status', 'Free beds'],
    promptsBn: ['ল্যাব পেন্ডিং অর্ডার', 'রেডিওলজি কিউ', 'ইমার্জেন্সি অবস্থা', 'খালি বেড'],
  },
  {
    match: (p) => p.includes('/surgery'),
    moduleNameEn: 'Surgery & OT',
    moduleNameBn: 'সার্জারি ও ওটি',
    promptsEn: ['Today OT schedule', 'Free beds', 'Doctors today', 'Pending labs'],
    promptsBn: ['আজকের ওটি শিডিউল', 'খালি বেড', 'আজকের ডাক্তার', 'ল্যাব অর্ডার'],
  },
  {
    match: (p) => p.includes('/ambulances'),
    moduleNameEn: 'Ambulance Fleet',
    moduleNameBn: 'অ্যাম্বুলেন্স ফ্লিট',
    promptsEn: ['Ambulance status', 'ER status', 'Free beds', 'Doctors today'],
    promptsBn: ['অ্যাম্বুলেন্স অবস্থা', 'ইমার্জেন্সি অবস্থা', 'খালি বেড', 'আজকের ডাক্তার'],
  },
  {
    match: (p) => p.includes('/leaves') || p.includes('/shifts') || p.includes('/employees') || p.includes('/payroll'),
    moduleNameEn: 'Staff & Rosters',
    moduleNameBn: 'স্টাফ ও রোস্টার',
    promptsEn: ['Pending leave requests', 'HR & payroll summary', 'Doctors today', 'Free beds'],
    promptsBn: ['পেন্ডিং ছুটির আবেদন', 'কর্মী ও পেরোল সারসংক্ষেপ', 'আজকের ডাক্তার', 'খালি বেড'],
  },
  {
    match: (p) => p.includes('/blood-bank') || p.includes('/dialysis') || p.includes('/oncology') || p.includes('/maternity') || p.includes('/cardiology'),
    moduleNameEn: 'Specialty Clinical Units',
    moduleNameBn: 'বিশেষায়িত ইউনিট',
    promptsEn: ['Blood bank stock', 'Specialty units summary', 'ICU bed availability', 'Free beds'],
    promptsBn: ['ব্লাড ব্যাংক মজুদ', 'বিশেষায়িত ইউনিট অবস্থা', 'ICU বেড অবস্থা', 'খালি বেড'],
  },
  {
    match: (p) => p.includes('/quality') || p.includes('/facility') || p.includes('/parking') || p.includes('/cssd') || p.includes('/biomedical'),
    moduleNameEn: 'Operations & Quality',
    moduleNameBn: 'অপারেশন ও কোয়ালিটি',
    promptsEn: ['Operations & quality summary', 'Open grievances & CAPAs', 'Free beds', 'Ambulance status'],
    promptsBn: ['অপারেশন ও কোয়ালিটি অবস্থা', 'অভিযোগ ও CAPA', 'খালি বেড', 'অ্যাম্বুলেন্স অবস্থা'],
  },
];

export function getCurrentRouteContext(
  pathname: string,
  _userRoles: string[],
  lang: 'en' | 'bn' = 'en',
): AgentContextInfo {
  const matched = ROUTE_CONTEXTS.find((rc) => rc.match(pathname));
  if (matched) {
    return {
      moduleName: lang === 'bn' ? matched.moduleNameBn : matched.moduleNameEn,
      routePath: pathname,
      isAuthorized: true,
      quickPrompts: lang === 'bn' ? matched.promptsBn : matched.promptsEn,
    };
  }

  return {
    moduleName: lang === 'bn' ? 'হাসপাতাল কমান্ড' : 'Hospital Command',
    routePath: pathname,
    isAuthorized: true,
    quickPrompts:
      lang === 'bn'
        ? ['খালি বেড', 'আজকের ডাক্তার', 'ইমার্জেন্সি অবস্থা', 'বাকি বিল', 'কম স্টকের ওষুধ', 'ব্লাড ব্যাংক মজুদ']
        : ['Free beds by ward', 'Doctors today', 'ER status', 'Unpaid bills', 'Low stock medicines', 'Blood bank stock'],
  };
}

const NAV_TARGETS: Array<{ keywords: string[]; route: string; labelEn: string; labelBn: string }> = [
  { keywords: ['ward', 'bed', 'census', 'ওয়ার্ড', 'বেড'], route: '/wards', labelEn: 'View Wards & Census', labelBn: 'ওয়ার্ড ও বেড দেখুন' },
  { keywords: ['emergency', 'triage', 'er ', 'ইমার্জেন্সি', 'জরুরি'], route: '/emergency', labelEn: 'Open Emergency Center', labelBn: 'ইমার্জেন্সি দেখুন' },
  { keywords: ['appointment', 'doctor', 'schedule', 'অ্যাপয়েন্টমেন্ট', 'ডাক্তার'], route: '/appointments', labelEn: 'View Appointments', labelBn: 'অ্যাপয়েন্টমেন্ট দেখুন' },
  { keywords: ['patient', 'mrn', 'রোগী'], route: '/patients', labelEn: 'Open Patient Directory', labelBn: 'রোগী তালিকা দেখুন' },
  { keywords: ['pharmacy', 'medicine', 'drug', 'stock', 'ওষুধ', 'ফার্মেসি'], route: '/pharmacy', labelEn: 'Open Pharmacy Stock', labelBn: 'ফার্মেসি দেখুন' },
  { keywords: ['billing', 'invoice', 'due', 'payment', 'বিল', 'বকেয়া'], route: '/billing', labelEn: 'Open Billing & Invoices', labelBn: 'বিলিং দেখুন' },
  { keywords: ['lab', 'pathology', 'ল্যাব'], route: '/lab', labelEn: 'Open Lab Orders', labelBn: 'ল্যাব দেখুন' },
  { keywords: ['radiology', 'xray', 'mri', 'ct', 'রেডিওলজি'], route: '/radiology', labelEn: 'Open Radiology', labelBn: 'রেডিওলজি দেখুন' },
  { keywords: ['surgery', 'ot', 'operation', 'সার্জারি', 'ওটি'], route: '/surgery', labelEn: 'Open OT Schedule', labelBn: 'সার্জারি দেখুন' },
  { keywords: ['ambulance', 'অ্যাম্বুলেন্স'], route: '/ambulances', labelEn: 'Open Ambulance Fleet', labelBn: 'অ্যাম্বুলেন্স দেখুন' },
  { keywords: ['leave', 'ছুটি'], route: '/leaves', labelEn: 'Open Leave Requests', labelBn: 'ছুটির তালিকা দেখুন' },
  { keywords: ['vital', 'news2', 'ভাইটাল'], route: '/vitals', labelEn: 'Open Vitals & NEWS2', labelBn: 'ভাইটাল দেখুন' },
];

export function detectNavigationIntent(query: string, _userRoles: string[]) {
  const q = query.toLowerCase();
  const explicitNav =
    /(take me to|go to|open page|navigate to|নিয়ে যাও|খোলো|পেজে যাও)/i.test(q);
  if (!explicitNav) {
    return { isNavigationIntent: false, isAuthorized: true, targetRoute: '', label: '' };
  }
  const hit = NAV_TARGETS.find((t) => t.keywords.some((kw) => q.includes(kw)));
  if (hit) {
    return { isNavigationIntent: true, isAuthorized: true, targetRoute: hit.route, label: hit.labelEn };
  }
  return { isNavigationIntent: false, isAuthorized: true, targetRoute: '', label: '' };
}
