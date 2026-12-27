import { apiFetch } from '../../lib/api';
import { getCurrentLang } from '../../i18n/langState';
import { toBnDigits } from '../../i18n/bn';
import {
  AiAction,
  AiBadgeTone,
  AiBookingSlot,
  AiCardItem,
  AiMessage,
  AiQueryResult,
  AiSettings,
  AiStructuredBlock,
} from './aiTypes';

interface WardBed {
  id: string;
  bedNumber: string;
  status: string;
  activeAdmission?: {
    patient?: { id: string; firstName: string; lastName: string; patientCode: string } | null;
  } | null;
}

interface WardRow {
  id: string;
  name: string;
  wardType: string;
  floor: string;
  capacity: number;
  dailyRate: number;
  beds: WardBed[];
}

interface EmployeeRow {
  id: string;
  firstName: string;
  lastName: string;
  employeeCode: string;
  designation: string;
  specialization?: string | null;
  status: string;
  consultationFee?: number | null;
  followUpFee?: number | null;
  department?: { id: string; name: string } | null;
  shifts?: Array<{ date: string; shiftType: string; startTime: string; endTime: string; status: string }>;
}

interface LeaveRow {
  id: string;
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  status: string;
  employee?: {
    id: string;
    firstName: string;
    lastName: string;
    designation?: string;
    department?: { name: string } | null;
  } | null;
}

interface ShiftRow {
  id: string;
  employeeId: string;
  date: string;
  shiftType: string;
  startTime: string;
  endTime: string;
  status: string;
  hasLeaveConflict?: boolean;
}

interface AppointmentRow {
  id: string;
  scheduledAt: string;
  durationMin?: number;
  visitType: string;
  status: string;
  reason?: string | null;
  queueNumber?: number | null;
  patient?: { id: string; firstName: string; lastName: string; patientCode: string } | null;
  doctor?: { id: string; firstName: string; lastName: string; specialization?: string | null } | null;
}

interface EmergencyRow {
  id: string;
  patientId?: string | null;
  patientName: string;
  triageLevel: string;
  chiefComplaint: string;
  bedRef?: string | null;
  status: string;
  arrivedAt: string;
  assignedDoctor?: { id: string; firstName: string; lastName: string; designation?: string } | null;
  patient?: { id: string; firstName: string; lastName: string; patientCode: string } | null;
}

interface PatientListRow {
  id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  gender?: string;
  bloodGroup?: string | null;
  phone?: string;
  ageYears?: number | null;
  isAdmitted?: boolean;
  currentBed?: string | null;
  department?: string | null;
  doctorName?: string | null;
  dueAmount?: number;
  statusLabel?: string;
}

interface PatientDetailRow {
  id: string;
  patientCode: string;
  firstName: string;
  lastName: string;
  bloodGroup?: string | null;
  allergies?: Array<{ allergen: string; severity?: string | null }>;
  vitals?: Array<{
    bpSystolic?: number | null;
    bpDiastolic?: number | null;
    heartRate?: number | null;
    spo2?: number | null;
    temperature?: number | null;
    respiratoryRate?: number | null;
    recordedAt?: string;
  }>;
  admissions?: Array<{ status: string; bed?: { bedNumber: string; ward?: { name: string } } | null }>;
}

interface IcuCrudRow {
  id: string;
  patientId: string;
  patientName?: string;
  patientCode?: string;
  news2Score?: number;
  sofaScore?: number;
}

interface MedicineRow {
  id: string;
  code: string;
  name: string;
  genericName?: string;
  category?: string;
  dosageForm?: string;
  strength?: string;
  unitPrice?: number;
  reorderLevel: number;
  batches: Array<{ id: string; batchNumber: string; quantity: number; expiryDate: string }>;
}

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: number;
  paidAmount: number;
  balanceDue?: number;
  dueDate?: string;
  patient?: { firstName: string; lastName: string; patientCode: string } | null;
}

interface LabOrderRow {
  id: string;
  orderCode: string;
  priority: string;
  status: string;
  orderedAt: string;
  orderingDoctorName?: string | null;
  patient?: { firstName: string; lastName: string; patientCode: string } | null;
  items: Array<{ result?: string | null; isAbnormal?: boolean; labTest?: { name: string } | null }>;
}

interface RadiologyRow {
  id: string;
  orderCode?: string;
  modality: string;
  studyName: string;
  priority?: string;
  status: string;
  createdAt: string;
  patient?: { firstName: string; lastName: string; patientCode: string } | null;
  studies?: any[];
}

interface SurgeryRow {
  id: string;
  procedureName: string;
  scheduledAt: string;
  durationMin?: number;
  status: string;
  patient?: { firstName: string; lastName: string; patientCode: string } | null;
  theater?: { name: string; specialty?: string } | null;
  surgeon?: { firstName: string; lastName: string } | null;
}

interface AmbulanceRow {
  id: string;
  plateNumber: string;
  vehicleType: string;
  status: string;
  driverName?: string | null;
  activeTrip?: { patientName?: string; pickup?: string; destination?: string; eta?: string } | null;
}

interface DashboardSummary {
  kpis?: Record<string, number>;
  alerts?: Record<string, number>;
  pendingTasks?: {
    pendingLabs?: number;
    pendingRadiology?: number;
    pendingLeaves?: number;
    activeEmergency?: number;
  };
}

function detectResponseLang(query: string, settings: AiSettings): 'en' | 'bn' {
  if (settings.language === 'bn') return 'bn';
  if (settings.language === 'en') return 'en';
  if (/[\u0980-\u09FF]/.test(query)) return 'bn';
  return getCurrentLang() === 'bn' ? 'bn' : 'en';
}

function n(val: number | string, isBn: boolean): string {
  return isBn ? toBnDigits(val) : String(val);
}

function fmtBdt(amount: number, isBn: boolean, decimals = 0): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-BD', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(safe));
  const prefix = safe < 0 ? '-৳' : '৳';
  return `${prefix}${isBn ? toBnDigits(formatted) : formatted}`;
}

function fmtShortTime(iso: string, isBn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const s = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
  return isBn ? toBnDigits(s) : s;
}

function fmtWaitMinutes(iso: string, isBn: boolean): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return isBn ? `${toBnDigits(mins)} মি.` : `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return isBn ? `${toBnDigits(hrs)}ঘ ${toBnDigits(rem)}মি` : `${hrs}h ${rem}m`;
}

function sameLocalDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

function parseTargetDate(query: string): { date: Date; labelEn: string; labelBn: string } {
  const q = query.toLowerCase();
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (/(tomorrow|kalke|kal\b|আগামীকাল|কালকে|কাল\b)/i.test(q)) {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    return { date: d, labelEn: 'Tomorrow', labelBn: 'আগামীকাল' };
  }

  const weekdays: Array<{ idx: number; re: RegExp; en: string; bn: string }> = [
    { idx: 0, re: /(sunday|\bsun\b|robibar|রবিবার)/i, en: 'Sunday', bn: 'রবিবার' },
    { idx: 1, re: /(monday|\bmon\b|sombar|সোমবার)/i, en: 'Monday', bn: 'সোমবার' },
    { idx: 2, re: /(tuesday|\btue\b|mongolbar|মঙ্গলবার)/i, en: 'Tuesday', bn: 'মঙ্গলবার' },
    { idx: 3, re: /(wednesday|\bwed\b|budhbar|বুধবার)/i, en: 'Wednesday', bn: 'বুধবার' },
    { idx: 4, re: /(thursday|\bthu\b|brihospotibar|বৃহস্পতিবার)/i, en: 'Thursday', bn: 'বৃহস্পতিবার' },
    { idx: 5, re: /(friday|\bfri\b|shukrobar|শুক্রবার)/i, en: 'Friday', bn: 'শুক্রবার' },
    { idx: 6, re: /(saturday|\bsat\b|shonibar|শনিবার)/i, en: 'Saturday', bn: 'শনিবার' },
  ];

  for (const w of weekdays) {
    if (w.re.test(q)) {
      const diff = (w.idx - base.getDay() + 7) % 7;
      const d = new Date(base);
      d.setDate(d.getDate() + diff);
      const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        date: d,
        labelEn: diff === 0 ? `Today (${w.en})` : `${w.en}, ${dateStr}`,
        labelBn: diff === 0 ? `আজ (${w.bn})` : `${w.bn}, ${toBnDigits(dateStr)}`,
      };
    }
  }

  return { date: base, labelEn: 'Today', labelBn: 'আজ' };
}

function isDoctorEmployee(emp: EmployeeRow): boolean {
  const txt = `${emp.designation ?? ''} ${emp.specialization ?? ''}`.toLowerCase();
  return /(doctor|consultant|physician|surgeon|cardiologist|neurologist|pediatrician|internist|gynecologist|orthopedic|oncologist|dermatologist|psychiatrist|anesthetist|radiologist|urologist|ent|ophthalmologist|resident)/i.test(
    txt,
  );
}

const SPECIALTY_FILTERS: Array<{ re: RegExp; match: RegExp; labelEn: string; labelBn: string }> = [
  { re: /(cardio|heart|হৃদরোগ|কার্ডিও)/i, match: /(cardio|heart)/i, labelEn: 'Cardiology', labelBn: 'কার্ডিওলজি' },
  { re: /(neuro|brain|নিউরো)/i, match: /(neuro)/i, labelEn: 'Neurology', labelBn: 'নিউরোলজি' },
  { re: /(ortho|bone|অর্থো|হাড়)/i, match: /(ortho)/i, labelEn: 'Orthopedics', labelBn: 'অর্থোপেডিকস' },
  { re: /(pediat|child|শিশু|পেডি)/i, match: /(pediat|child)/i, labelEn: 'Pediatrics', labelBn: 'শিশু বিভাগ' },
  { re: /(gyne|obstet|ম্যাটার|গাইনি)/i, match: /(gyne|obstet|matern)/i, labelEn: 'Gynecology', labelBn: 'গাইনি' },
  { re: /(surg|সার্জার)/i, match: /(surg)/i, labelEn: 'Surgery', labelBn: 'সার্জারি' },
  { re: /(emergency|trauma|ইমার্জেন্সি)/i, match: /(emerg|trauma)/i, labelEn: 'Emergency', labelBn: 'ইমার্জেন্সি' },
  { re: /(medicine|internal|মেডিসিন)/i, match: /(medicine|internal|physician)/i, labelEn: 'Internal Medicine', labelBn: 'মেডিসিন' },
];

async function safeGet<T>(path: string): Promise<T | null> {
  try {
    return await apiFetch<T>(path);
  } catch {
    return null;
  }
}

function buildDoctorSlots(
  doc: EmployeeRow,
  targetDate: Date,
  shiftsForDoc: ShiftRow[],
  apptsForDoc: AppointmentRow[],
  isBn: boolean,
): AiBookingSlot[] {
  const now = new Date();
  const isToday = sameLocalDay(targetDate, now);

  let hours = [9, 10, 11, 12, 15, 16, 17];
  const activeShift = shiftsForDoc[0];
  if (activeShift) {
    if (activeShift.shiftType === 'MORNING') hours = [9, 10, 11, 12, 14, 15];
    else if (activeShift.shiftType === 'EVENING') hours = [16, 17, 18, 19, 20];
    else if (activeShift.shiftType === 'NIGHT') hours = [21, 22, 23];
  }

  const slots: AiBookingSlot[] = [];
  for (const hr of hours) {
    for (const min of [0, 30]) {
      const candidate = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate(),
        hr,
        min,
        0,
        0,
      );
      if (isToday && candidate.getTime() < now.getTime() + 15 * 60000) continue;

      const conflict = apptsForDoc.some((a) => {
        if (['CANCELLED', 'NO_SHOW'].includes(String(a.status).toUpperCase())) return false;
        const t = new Date(a.scheduledAt).getTime();
        const dur = (a.durationMin ?? 30) * 60000;
        return Math.abs(t - candidate.getTime()) < dur;
      });

      if (!conflict) {
        const hh = String(hr).padStart(2, '0');
        const mm = String(min).padStart(2, '0');
        const docName = `Dr. ${doc.firstName} ${doc.lastName}`.replace(/^Dr\.\s+Dr\./i, 'Dr.');
        slots.push({
          doctorId: doc.id,
          doctorName: docName,
          specialty: doc.specialization || doc.designation || 'Consultant',
          isoDateTime: candidate.toISOString(),
          label: isBn ? toBnDigits(`${hh}:${mm}`) : `${hh}:${mm}`,
          consultationFee: doc.consultationFee ?? undefined,
        });
      }
      if (slots.length >= 4) return slots;
    }
  }
  return slots;
}

async function handleBedsQuery(query: string, isBn: boolean): Promise<AiQueryResult> {
  const wards = await safeGet<WardRow[]>('/wards');
  if (!wards) {
    return {
      content: isBn
        ? 'ওয়ার্ড ও বেড তথ্য লোড করা যায়নি। অনুগ্রহ করে লগইন সেশন যাচাই করুন।'
        : 'Unable to read live ward data right now. Please verify your active session.',
      engineUsed: 'live-db',
      tablesRead: ['wards', 'beds'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'ওয়ার্ড ও বেড দেখুন' : 'View Wards & Census', actionType: 'navigate', target: '/wards' }],
    };
  }

  const allBeds = wards.flatMap((w) => w.beds.map((b) => ({ ...b, wardName: w.name, wardType: w.wardType })));
  const totalBeds = allBeds.length;
  const availableBeds = allBeds.filter((b) => b.status === 'AVAILABLE').length;
  const occupiedBeds = allBeds.filter((b) => b.status === 'OCCUPIED').length;
  const cleaningBeds = allBeds.filter((b) => b.status === 'CLEANING').length;
  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const focusIcu = /\bicu\b|আইসিইউ|critical/i.test(query);
  const sortedWards = [...wards].sort((a, b) => {
    if (focusIcu) {
      const aIcu = /icu/i.test(`${a.name} ${a.wardType}`) ? 0 : 1;
      const bIcu = /icu/i.test(`${b.name} ${b.wardType}`) ? 0 : 1;
      if (aIcu !== bIcu) return aIcu - bIcu;
    }
    const aFree = a.beds.filter((bed) => bed.status === 'AVAILABLE').length;
    const bFree = b.beds.filter((bed) => bed.status === 'AVAILABLE').length;
    return bFree - aFree;
  });

  const wardItems: AiCardItem[] = sortedWards.slice(0, 6).map((w) => {
    const free = w.beds.filter((b) => b.status === 'AVAILABLE');
    const occ = w.beds.filter((b) => b.status === 'OCCUPIED').length;
    const cln = w.beds.filter((b) => b.status === 'CLEANING').length;
    const freeCodes = free.map((b) => b.bedNumber).join(', ');

    const badgeTone: AiBadgeTone = free.length > 0 ? 'emerald' : cln > 0 ? 'sky' : 'amber';
    const badgeLabel = isBn
      ? `${toBnDigits(free.length)} খালি`
      : `${free.length} Free`;

    const subtitle = free.length > 0
      ? isBn
        ? `খালি বেড: ${freeCodes}`
        : `Free: ${freeCodes}`
      : isBn
        ? 'এই মুহূর্তে কোনো বেড খালি নেই'
        : 'No free beds right now';

    const metaParts = [
      isBn ? `ভর্তি ${toBnDigits(occ)}/${toBnDigits(w.beds.length)}` : `${occ}/${w.beds.length} occupied`,
    ];
    if (cln > 0) metaParts.push(isBn ? `ক্লিনিং ${toBnDigits(cln)}` : `${cln} cleaning`);
    metaParts.push(`${fmtBdt(w.dailyRate, isBn)}/${isBn ? 'দিন' : 'day'}`);

    return {
      title: `${w.name}${w.floor ? ` · ${w.floor}` : ''}`,
      subtitle,
      meta: metaParts.join(' · '),
      badge: { label: badgeLabel, tone: badgeTone },
    };
  });

  const summaryLine = isBn
    ? `**মোট ${toBnDigits(totalBeds)}টি বেডের মধ্যে ${toBnDigits(availableBeds)}টি খালি** (${toBnDigits(occupiedBeds)}টি দখল · ${toBnDigits(occupancyPct)}%, ${toBnDigits(cleaningBeds)}টি ক্লিনিংয়ে — ক্লিনিং বেড দখলে ধরা হয়নি)।`
    : `**${availableBeds} Available / ${totalBeds} Total Beds** (${occupiedBeds} Occupied · ${occupancyPct}%, ${cleaningBeds} Cleaning — cleaning beds excluded from occupied).`;

  const blocks: AiStructuredBlock[] = [
    {
      type: 'metrics',
      items: [
        { label: isBn ? 'খালি বেড' : 'Available', value: n(availableBeds, isBn), tone: availableBeds > 0 ? 'emerald' : 'rose' },
        { label: isBn ? 'ভর্তি (দখল)' : 'Occupied', value: `${n(occupiedBeds, isBn)} (${n(occupancyPct, isBn)}%)`, tone: 'amber' },
        { label: isBn ? 'ক্লিনিং' : 'Cleaning', value: n(cleaningBeds, isBn), tone: 'sky' },
      ],
    },
    {
      type: 'list',
      title: isBn ? 'ওয়ার্ড অনুযায়ী বেড অবস্থা' : 'Ward-by-Ward Breakdown',
      items: wardItems,
    },
  ];

  return {
    content: summaryLine,
    engineUsed: 'live-db',
    blocks,
    tablesRead: ['wards', 'beds', 'admissions'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'ওয়ার্ড ও বেড দেখুন' : 'View Wards & Census', actionType: 'navigate', target: '/wards' },
    ],
  };
}

async function handleDoctorsQuery(query: string, isBn: boolean): Promise<AiQueryResult> {
  const [empRes, leaves, appointments, shifts] = await Promise.all([
    safeGet<{ items: EmployeeRow[] }>('/employees?limit=250'),
    safeGet<LeaveRow[]>('/leaves'),
    safeGet<AppointmentRow[]>('/appointments'),
    safeGet<ShiftRow[]>('/shifts'),
  ]);

  if (!empRes?.items) {
    return {
      content: isBn ? 'ডাক্তারদের লাইভ তালিকা লোড করা যায়নি।' : 'Could not fetch live doctor roster.',
      engineUsed: 'live-db',
      tablesRead: ['employees'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'অ্যাপয়েন্টমেন্ট দেখুন' : 'View Appointments', actionType: 'navigate', target: '/appointments' }],
    };
  }

  const target = parseTargetDate(query);
  const dayStart = new Date(target.date.getFullYear(), target.date.getMonth(), target.date.getDate(), 0, 0, 0, 0).getTime();
  const dayEnd = new Date(target.date.getFullYear(), target.date.getMonth(), target.date.getDate(), 23, 59, 59, 999).getTime();

  let doctors = empRes.items.filter((e) => e.status === 'ACTIVE' && isDoctorEmployee(e));

  const specMatch = SPECIALTY_FILTERS.find((sf) => sf.re.test(query));
  if (specMatch) {
    const filtered = doctors.filter((d) =>
      specMatch.match.test(`${d.specialization ?? ''} ${d.designation ?? ''} ${d.department?.name ?? ''}`),
    );
    if (filtered.length > 0) doctors = filtered;
  }

  // Filter by specific doctor name if mentioned
  const cleanTokens = query
    .toLowerCase()
    .replace(/dr\.?/g, ' ')
    .split(/[\s,?।]+/)
    .filter((t) => t.length >= 3 && !['doctor', 'doc', 'available', 'today', 'tomorrow', 'schedule', 'slot', 'slots', 'show', 'which', 'ডাক্তার', 'আজকে', 'কালকে', 'কোন', 'আছেন', 'বসবেন', 'শিডিউল'].includes(t));

  const nameMatches = doctors.filter((d) => {
    const full = `${d.firstName} ${d.lastName}`.toLowerCase();
    return cleanTokens.some((tok) => full.includes(tok));
  });
  if (nameMatches.length > 0) doctors = nameMatches;

  const approvedLeaves = (leaves ?? []).filter((l) => l.status === 'APPROVED');
  const allAppts = appointments ?? [];
  const allShifts = shifts ?? [];

  const availableList: Array<{ doc: EmployeeRow; slots: AiBookingSlot[]; dayApptCount: number; shiftLabel: string }> = [];
  const onLeaveDocs: EmployeeRow[] = [];

  for (const doc of doctors) {
    const hasLeave = approvedLeaves.some((l) => {
      if (l.employeeId !== doc.id) return false;
      const s = new Date(l.startDate).setHours(0, 0, 0, 0);
      const e = new Date(l.endDate).setHours(23, 59, 59, 999);
      return s <= dayEnd && e >= dayStart;
    });

    if (hasLeave) {
      onLeaveDocs.push(doc);
      continue;
    }

    const docShifts = allShifts.filter(
      (s) => s.employeeId === doc.id && s.status !== 'CANCELLED' && sameLocalDay(new Date(s.date), target.date),
    );
    const docAppts = allAppts.filter(
      (a) => a.doctor?.id === doc.id && sameLocalDay(new Date(a.scheduledAt), target.date),
    );
    const slots = buildDoctorSlots(doc, target.date, docShifts, docAppts, isBn);
    const shiftLabel = docShifts[0]
      ? `${docShifts[0].startTime}–${docShifts[0].endTime}`
      : isBn
        ? 'OPD ০৯:০০–১৭:০০'
        : 'OPD 09:00–17:00';

    availableList.push({ doc, slots, dayApptCount: docAppts.length, shiftLabel });
  }

  const cards: AiCardItem[] = availableList.slice(0, 5).map(({ doc, slots, dayApptCount, shiftLabel }) => {
    const fullName = `Dr. ${doc.firstName} ${doc.lastName}`.replace(/^Dr\.\s+Dr\./i, 'Dr.');
    const spec = doc.specialization || doc.designation || 'Consultant';
    const fee = doc.consultationFee ? fmtBdt(doc.consultationFee, isBn) : '';

    return {
      title: fullName,
      subtitle: `${spec}${doc.department?.name ? ` · ${doc.department.name}` : ''}`,
      meta: `${shiftLabel} · ${isBn ? `বুকড ${toBnDigits(dayApptCount)}` : `${dayApptCount} booked`}${fee ? ` · ${fee}` : ''}`,
      badge: {
        label: slots.length > 0 ? (isBn ? `${toBnDigits(slots.length)} স্লট খালি` : `${slots.length} Open`) : (isBn ? 'ব্যস্ত' : 'Full'),
        tone: slots.length > 0 ? 'emerald' : 'amber',
      },
      slots: slots.length > 0 ? slots : undefined,
    };
  });

  if (cards.length === 0 && onLeaveDocs.length > 0) {
    for (const doc of onLeaveDocs.slice(0, 4)) {
      cards.push({
        title: `Dr. ${doc.firstName} ${doc.lastName}`,
        subtitle: doc.specialization || doc.designation,
        badge: { label: isBn ? 'ছুটিতে' : 'On Leave', tone: 'rose' },
      });
    }
  }

  const specNote = specMatch ? ` (${isBn ? specMatch.labelBn : specMatch.labelEn})` : '';
  const summary = isBn
    ? `**${target.labelBn}${specNote}:** ${toBnDigits(availableList.length)} জন ডাক্তার ডিউটিতে আছেন${onLeaveDocs.length > 0 ? ` (${toBnDigits(onLeaveDocs.length)} জন অনুমোদিত ছুটিতে)` : ''}। সরাসরি বুক করতে নিচের যেকোনো সবুজ টাইম-স্লটে ক্লিক করুন।`
    : `**${target.labelEn}${specNote}:** ${availableList.length} doctor${availableList.length === 1 ? '' : 's'} available${onLeaveDocs.length > 0 ? ` (${onLeaveDocs.length} on approved leave)` : ''}. Click any green time slot below to quick-book.`;

  const blocks: AiStructuredBlock[] = [
    {
      type: 'metrics',
      items: [
        { label: isBn ? 'উপস্থিত ডাক্তার' : 'Available Docs', value: n(availableList.length, isBn), tone: availableList.length > 0 ? 'emerald' : 'rose' },
        { label: isBn ? 'ছুটিতে' : 'On Leave', value: n(onLeaveDocs.length, isBn), tone: onLeaveDocs.length > 0 ? 'amber' : 'neutral' },
        {
          label: isBn ? 'খালি স্লট' : 'Open Slots Shown',
          value: n(availableList.reduce((sum, x) => sum + x.slots.length, 0), isBn),
          tone: 'sky',
        },
      ],
    },
    ...(cards.length > 0
      ? [
          {
            type: 'list' as const,
            title: isBn ? 'ডাক্তার ও খোলা টাইম-স্লট' : 'Doctors & Bookable Slots',
            items: cards,
          },
        ]
      : []),
  ];

  return {
    content: summary,
    engineUsed: 'live-db',
    blocks,
    tablesRead: ['employees', 'leaves', 'appointments', 'shifts'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'অ্যাপয়েন্টমেন্ট ক্যালেন্ডার' : 'View Appointments', actionType: 'navigate', target: '/appointments' },
    ],
  };
}

async function handleEmergencyQuery(isBn: boolean): Promise<AiQueryResult> {
  const cases = await safeGet<EmergencyRow[]>('/emergency');
  if (!cases) {
    return {
      content: isBn ? 'ইমার্জেন্সি ডাটা লোড করা যায়নি।' : 'Unable to fetch live emergency queue.',
      engineUsed: 'live-db',
      tablesRead: ['emergency_cases'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'ইমার্জেন্সি দেখুন' : 'Open Emergency Triage', actionType: 'navigate', target: '/emergency' }],
    };
  }

  const active = cases.filter((c) => ['WAITING', 'TRIAGED', 'IN_TREATMENT'].includes(c.status));
  const redCount = active.filter((c) => c.triageLevel === 'RED').length;
  const orangeCount = active.filter((c) => c.triageLevel === 'ORANGE').length;
  const yellowCount = active.filter((c) => c.triageLevel === 'YELLOW').length;
  const greenCount = active.filter((c) => c.triageLevel === 'GREEN').length;

  const toneForTriage = (lvl: string): AiBadgeTone => {
    if (lvl === 'RED') return 'rose';
    if (lvl === 'ORANGE' || lvl === 'YELLOW') return 'amber';
    if (lvl === 'GREEN') return 'emerald';
    return 'neutral';
  };

  const listItems: AiCardItem[] = active.slice(0, 6).map((c) => {
    const pName = c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : c.patientName;
    const doc = c.assignedDoctor ? `Dr. ${c.assignedDoctor.firstName} ${c.assignedDoctor.lastName}` : (isBn ? 'ডাক্তার অনির্ধারিত' : 'Unassigned');
    return {
      title: pName,
      subtitle: c.chiefComplaint,
      meta: `${c.bedRef || 'Triage Bay'} · ${doc} · ${isBn ? 'অপেক্ষা' : 'Wait'} ${fmtWaitMinutes(c.arrivedAt, isBn)}`,
      badge: { label: c.triageLevel, tone: toneForTriage(c.triageLevel) },
    };
  });

  const summary = isBn
    ? `**সক্রিয় ইমার্জেন্সি রোগী: ${toBnDigits(active.length)} জন** — ${toBnDigits(redCount)} ক্রিটিকাল (RED), ${toBnDigits(orangeCount + yellowCount)} মাঝারি/জরুরি, ${toBnDigits(greenCount)} সাধারণ।`
    : `**${active.length} Active ER Cases** — ${redCount} Critical (RED), ${orangeCount} Emergent (ORANGE), ${yellowCount} Urgent (YELLOW), ${greenCount} Standard (GREEN).`;

  return {
    content: summary,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'সক্রিয় কেস' : 'Active ER', value: n(active.length, isBn), tone: active.length > 0 ? 'amber' : 'emerald' },
          { label: 'RED', value: n(redCount, isBn), tone: redCount > 0 ? 'rose' : 'neutral' },
          { label: 'ORANGE / YELLOW', value: n(orangeCount + yellowCount, isBn), tone: orangeCount + yellowCount > 0 ? 'amber' : 'neutral' },
        ],
      },
      ...(listItems.length > 0
        ? [{ type: 'list' as const, title: isBn ? 'সক্রিয় ট্রায়াজ কিউ' : 'Live Triage Queue', items: listItems }]
        : []),
    ],
    tablesRead: ['emergency_cases', 'employees'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'ইমার্জেন্সি ট্রায়াজ খুলুন' : 'Open Emergency Triage', actionType: 'navigate', target: '/emergency' },
    ],
  };
}

async function handlePatientsVitalsQuery(query: string, isBn: boolean): Promise<AiQueryResult> {
  const mrnMatch = query.match(/\bPAT-\d+\b/i);
  const searchCandidate = mrnMatch
    ? mrnMatch[0].toUpperCase()
    : query
        .replace(
          /(patient|patients|vitals|vital|news2|sofa|critical|admitted|active|all|list|show|check|record|records|history|allergy|allergies|latest|recent|score|scores|status|for|of|the|and|with|রোগী|রোগীর|ভাইটাল|ভাইটালস|অ্যালার্জি|ভর্তি|ক্রিটিকাল|তালিকা|দেখান|তথ্য|অবস্থা)/gi,
          ' ',
        )
        .replace(/[&?,.:;।()]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

  const searchTerm = searchCandidate.length >= 2 && searchCandidate.length <= 40 ? searchCandidate : '';
  const listUrl = searchTerm ? `/patients?search=${encodeURIComponent(searchTerm)}&limit=15` : '/patients?limit=30';

  const [patientsRes, icuRows] = await Promise.all([
    safeGet<{ items: PatientListRow[]; total: number }>(listUrl),
    safeGet<IcuCrudRow[]>('/crud/icuRecords'),
  ]);

  const patients = patientsRes?.items ?? [];
  const icuMap = new Map<string, IcuCrudRow>();
  for (const r of icuRows ?? []) {
    if (!icuMap.has(r.patientId)) icuMap.set(r.patientId, r);
  }

  // Pull detailed vitals & allergies for top 3 matched patients
  const focusList = searchTerm
    ? patients.slice(0, 3)
    : patients.filter((p) => p.isAdmitted || icuMap.has(p.id)).slice(0, 3);
  const detailTargets = focusList.length > 0 ? focusList : patients.slice(0, 3);

  const details = await Promise.all(
    detailTargets.map((p) => safeGet<PatientDetailRow>(`/patients/${p.id}`)),
  );
  const detailMap = new Map<string, PatientDetailRow>();
  for (const d of details) {
    if (d?.id) detailMap.set(d.id, d);
  }

  const displayList = (detailTargets.length > 0 ? detailTargets : patients.slice(0, 5));
  const items: AiCardItem[] = displayList.map((p) => {
    const det = detailMap.get(p.id);
    const latestVital = det?.vitals?.[0];
    const icu = icuMap.get(p.id);
    const allergyText = det?.allergies?.length
      ? det.allergies.map((a) => a.allergen).join(', ')
      : isBn
        ? 'কোনো অ্যালার্জি নথিভুক্ত নেই'
        : 'NKDA / No documented allergies';

    const vitalStr = latestVital
      ? `BP ${latestVital.bpSystolic ?? '—'}/${latestVital.bpDiastolic ?? '—'} · HR ${latestVital.heartRate ?? '—'} · SpO₂ ${latestVital.spo2 ?? '—'}% · ${latestVital.temperature ?? '—'}°C`
      : isBn
        ? 'সাম্প্রতিক ভাইটাল রেকর্ড নেই'
        : 'No vitals recorded yet';

    const newsScore = icu?.news2Score;
    let badgeTone: AiBadgeTone = p.isAdmitted ? 'sky' : 'emerald';
    let badgeLabel = p.isAdmitted ? (isBn ? 'ভর্তি' : 'Admitted') : (isBn ? 'সক্রিয়' : 'Active');
    if (typeof newsScore === 'number') {
      badgeTone = newsScore >= 7 ? 'rose' : newsScore >= 4 ? 'amber' : 'emerald';
      badgeLabel = `NEWS2 ${n(newsScore, isBn)}`;
    }

    return {
      title: `${p.firstName} ${p.lastName} (${p.patientCode})`,
      subtitle: vitalStr,
      meta: `${p.currentBed || (isBn ? 'আউটপেশেন্ট' : 'Outpatient')} · ${isBn ? 'অ্যালার্জি' : 'Allergies'}: ${allergyText}`,
      badge: { label: badgeLabel, tone: badgeTone },
    };
  });

  const criticalIcu = (icuRows ?? []).filter((r) => (r.news2Score ?? 0) >= 7).length;
  const totalCount = patientsRes?.total ?? patients.length;

  const summary = searchTerm
    ? isBn
      ? `**" ${searchTerm} " অনুসন্ধানে ${toBnDigits(patients.length)} জন রোগী পাওয়া গেছে** (মোট নিবন্ধিত: ${toBnDigits(totalCount)} জন)।`
      : `Found **${patients.length} matching patient${patients.length === 1 ? '' : 's'}** for "${searchTerm}" (Total directory: ${totalCount}).`
    : isBn
      ? `**নিবন্ধিত রোগী: ${toBnDigits(totalCount)} জন** · ভর্তি ও ক্রিটিকাল পর্যবেক্ষণে থাকা রোগীদের সর্বশেষ ভাইটাল এবং অ্যালার্জি নিচে দেখানো হলো।`
      : `**${totalCount} Registered Patients** — showing latest vitals, bed location, allergies, and NEWS2 scores from live records.`;

  return {
    content: summary,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট রোগী' : 'Directory', value: n(totalCount, isBn), tone: 'sky' },
          { label: isBn ? 'ভর্তি রোগী' : 'Admitted', value: n(patients.filter((p) => p.isAdmitted).length, isBn), tone: 'amber' },
          { label: 'NEWS2 ≥ 7', value: n(criticalIcu, isBn), tone: criticalIcu > 0 ? 'rose' : 'emerald' },
        ],
      },
      ...(items.length > 0
        ? [{ type: 'list' as const, title: isBn ? 'রোগী ও ক্লিনিক্যাল তথ্য' : 'Patient Clinical Cards', items }]
        : []),
    ],
    tablesRead: ['patients', 'vitals', 'allergies', 'icu_records'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'রোগী ডিরেক্টরি খুলুন' : 'Open Patient Directory', actionType: 'navigate', target: '/patients' },
      { label: isBn ? 'ভাইটালস ও NEWS2' : 'Open Vitals', actionType: 'navigate', target: '/vitals' },
    ],
  };
}

async function handlePharmacyQuery(isBn: boolean): Promise<AiQueryResult> {
  const meds = await safeGet<MedicineRow[]>('/pharmacy/medicines');
  if (!meds) {
    return {
      content: isBn ? 'ফার্মেসি স্টক ডাটা পাওয়া যায়নি।' : 'Unable to fetch live pharmacy inventory.',
      engineUsed: 'live-db',
      tablesRead: ['medicines', 'medicine_batches'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'ফার্মেসি দেখুন' : 'Open Pharmacy', actionType: 'navigate', target: '/pharmacy' }],
    };
  }

  const nowMs = Date.now();
  const ninetyDaysMs = nowMs + 90 * 86400000;

  const analyzed = meds.map((m) => {
    const stock = m.batches.reduce((sum, b) => sum + Number(b.quantity ?? 0), 0);
    const activeBatches = m.batches
      .filter((b) => Number(b.quantity ?? 0) > 0)
      .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
    const earliest = activeBatches[0] ?? null;
    const isExpiring = earliest ? new Date(earliest.expiryDate).getTime() <= ninetyDaysMs : false;
    const isExpired = earliest ? new Date(earliest.expiryDate).getTime() < nowMs : false;
    const isOut = stock <= 0;
    const isLow = stock > 0 && stock <= m.reorderLevel;
    return { med: m, stock, earliest, isExpiring, isExpired, isOut, isLow };
  });

  const outCount = analyzed.filter((x) => x.isOut).length;
  const lowCount = analyzed.filter((x) => x.isLow).length;
  const expCount = analyzed.filter((x) => x.isExpiring).length;

  const attention = analyzed
    .filter((x) => x.isOut || x.isLow || x.isExpiring)
    .sort((a, b) => (a.isOut ? -2 : a.isLow ? -1 : 0) - (b.isOut ? -2 : b.isLow ? -1 : 0))
    .slice(0, 6);

  const cards: AiCardItem[] = (attention.length > 0 ? attention : analyzed.slice(0, 5)).map((x) => {
    const tone: AiBadgeTone = x.isOut || x.isExpired ? 'rose' : x.isLow || x.isExpiring ? 'amber' : 'emerald';
    const badgeLabel = x.isOut
      ? isBn ? 'স্টক শেষ' : 'Out of Stock'
      : x.isExpired
        ? isBn ? 'মেয়াদোত্তীর্ণ' : 'Expired'
        : x.isLow
          ? isBn ? 'কম স্টক' : 'Low Stock'
          : x.isExpiring
            ? isBn ? 'শীঘ্রই মেয়াদ শেষ' : 'Expiring ≤90d'
            : isBn ? 'পর্যাপ্ত' : 'In Stock';

    const expDate = x.earliest ? new Date(x.earliest.expiryDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '—';
    return {
      title: `${x.med.name} ${x.med.strength ?? ''}`.trim(),
      subtitle: `${x.med.genericName || x.med.category || ''} · ${x.med.dosageForm ?? ''}`,
      meta: isBn
        ? `স্টক: ${toBnDigits(x.stock)} (রিঅর্ডার ${toBnDigits(x.med.reorderLevel)}) · FEFO মেয়াদ: ${expDate}`
        : `Stock: ${x.stock} (Reorder ${x.med.reorderLevel}) · FEFO Exp: ${expDate}`,
      badge: { label: badgeLabel, tone },
    };
  });

  const summary = isBn
    ? `**ফার্মেসিতে মোট ${toBnDigits(meds.length)}টি ওষুধ:** ${toBnDigits(outCount)}টি স্টক-আউট, ${toBnDigits(lowCount)}টি কম স্টক এবং ${toBnDigits(expCount)}টি ব্যাচ ৯০ দিনের মধ্যে মেয়াদোত্তীর্ণ হবে (FEFO অনুযায়ী)।`
    : `**${meds.length} Pharmacy SKUs:** ${outCount} Out of Stock, ${lowCount} Low Stock (≤ reorder level), and ${expCount} with batches expiring within 90 days (FEFO sorted).`;

  return {
    content: summary,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট ওষুধ' : 'Total SKUs', value: n(meds.length, isBn), tone: 'sky' },
          { label: isBn ? 'কম / শেষ স্টক' : 'Low / Out', value: n(lowCount + outCount, isBn), tone: lowCount + outCount > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'মেয়াদ ≤৯০ দিন' : 'Expiring ≤90d', value: n(expCount, isBn), tone: expCount > 0 ? 'amber' : 'emerald' },
        ],
      },
      { type: 'list', title: isBn ? 'স্টক ও FEFO সতর্কতা' : 'Inventory & FEFO Watchlist', items: cards },
    ],
    tablesRead: ['medicines', 'medicine_batches'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'ফার্মেসি ও স্টক দেখুন' : 'Open Pharmacy Stock', actionType: 'navigate', target: '/pharmacy' },
    ],
  };
}

async function handleBillingQuery(isBn: boolean): Promise<AiQueryResult> {
  const invoices = await safeGet<InvoiceRow[]>('/billing/invoices');
  if (!invoices) {
    return {
      content: isBn ? 'বিলিং তথ্য লোড করা যায়নি।' : 'Unable to load live billing records.',
      engineUsed: 'live-db',
      tablesRead: ['invoices'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'বিলিং দেখুন' : 'Open Billing', actionType: 'navigate', target: '/billing' }],
    };
  }

  const valid = invoices.filter((i) => i.status !== 'VOID');
  const openInvoices = valid.filter((i) => {
    const bal = typeof i.balanceDue === 'number' ? i.balanceDue : Math.max(0, Number(i.totalAmount) - Number(i.paidAmount));
    return bal > 0 && i.status !== 'PAID';
  });

  const totalDue = openInvoices.reduce(
    (sum, i) => sum + (typeof i.balanceDue === 'number' ? i.balanceDue : Math.max(0, Number(i.totalAmount) - Number(i.paidAmount))),
    0,
  );
  const totalCollected = valid.reduce((sum, i) => sum + Number(i.paidAmount ?? 0), 0);
  const overdueCount = openInvoices.filter((i) => i.status === 'OVERDUE').length;

  const cards: AiCardItem[] = openInvoices.slice(0, 6).map((inv) => {
    const bal = typeof inv.balanceDue === 'number' ? inv.balanceDue : Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
    const pName = inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName} (${inv.patient.patientCode})` : 'Patient';
    const tone: AiBadgeTone = inv.status === 'OVERDUE' ? 'rose' : inv.status === 'PARTIAL' ? 'amber' : 'sky';
    return {
      title: `${inv.invoiceNumber} · ${pName}`,
      subtitle: isBn
        ? `বকেয়া: ${fmtBdt(bal, isBn, 2)} (মোট ${fmtBdt(Number(inv.totalAmount), isBn, 2)})`
        : `Balance Due: ${fmtBdt(bal, isBn, 2)} (Total ${fmtBdt(Number(inv.totalAmount), isBn, 2)})`,
      meta: inv.dueDate ? `${isBn ? 'শেষ তারিখ' : 'Due'}: ${new Date(inv.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : undefined,
      badge: { label: inv.status, tone },
    };
  });

  const summary = isBn
    ? `**মোট বকেয়া বিল: ${fmtBdt(totalDue, isBn, 2)}** (${toBnDigits(openInvoices.length)}টি অপরিশোধিত/আংশিক ইনভয়েস, যার মধ্যে ${toBnDigits(overdueCount)}টি ওভারডিউ)। মোট আদায়: ${fmtBdt(totalCollected, isBn, 2)}।`
    : `**Outstanding Receivables: ${fmtBdt(totalDue, isBn, 2)}** across ${openInvoices.length} open invoice${openInvoices.length === 1 ? '' : 's'} (${overdueCount} overdue). Total collected: ${fmtBdt(totalCollected, isBn, 2)}.`;

  return {
    content: summary,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট বকেয়া' : 'Total Due', value: fmtBdt(totalDue, isBn), tone: totalDue > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'বাকি ইনভয়েস' : 'Open Bills', value: n(openInvoices.length, isBn), tone: 'amber' },
          { label: isBn ? 'মোট আদায়' : 'Collected', value: fmtBdt(totalCollected, isBn), tone: 'emerald' },
        ],
      },
      ...(cards.length > 0
        ? [{ type: 'list' as const, title: isBn ? 'অপরিশোধিত ও আংশিক বিল' : 'Unpaid & Partial Invoices', items: cards }]
        : []),
    ],
    tablesRead: ['invoices', 'payments'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'বিলিং ও ইনভয়েস দেখুন' : 'Open Billing & Invoices', actionType: 'navigate', target: '/billing' },
    ],
  };
}

async function handleDiagnosticsQuery(isRad: boolean, isBn: boolean): Promise<AiQueryResult> {
  if (isRad) {
    const radOrders = await safeGet<RadiologyRow[]>('/radiology');
    const list = radOrders ?? [];
    const pending = list.filter((r) => !['COMPLETED', 'REPORTED', 'CANCELLED'].includes(r.status));
    const cards: AiCardItem[] = (pending.length > 0 ? pending : list).slice(0, 6).map((r) => ({
      title: `${r.orderCode || r.modality} · ${r.studyName}`,
      subtitle: r.patient ? `${r.patient.firstName} ${r.patient.lastName} (${r.patient.patientCode})` : 'Patient',
      meta: `${r.modality} · ${r.studies?.length ?? 0} ${isBn ? 'স্টাডি' : 'studies'}`,
      badge: {
        label: r.status,
        tone: r.status === 'ORDERED' ? 'amber' : r.status === 'COMPLETED' ? 'emerald' : 'sky',
      },
    }));

    return {
      content: isBn
        ? `**রেডিওলজি কিউ:** মোট ${toBnDigits(list.length)}টি অর্ডারের মধ্যে ${toBnDigits(pending.length)}টি রিপোর্টিং/স্ক্যানিং অপেক্ষমান।`
        : `**Radiology Queue:** ${pending.length} pending out of ${list.length} imaging orders.`,
      engineUsed: 'live-db',
      blocks: [
        {
          type: 'metrics',
          items: [
            { label: isBn ? 'অপেক্ষমান' : 'Pending', value: n(pending.length, isBn), tone: pending.length > 0 ? 'amber' : 'emerald' },
            { label: isBn ? 'মোট অর্ডার' : 'Total Orders', value: n(list.length, isBn), tone: 'sky' },
          ],
        },
        ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'সাম্প্রতিক ইমেজিং অর্ডার' : 'Imaging Orders', items: cards }] : []),
      ],
      tablesRead: ['radiology_orders', 'imaging_studies'],
      responseLang: isBn ? 'bn' : 'en',
      suggestedActions: [{ label: isBn ? 'রেডিওলজি দেখুন' : 'Open Radiology', actionType: 'navigate', target: '/radiology' }],
    };
  }

  const labOrders = await safeGet<LabOrderRow[]>('/lab/orders');
  const list = labOrders ?? [];
  const pending = list.filter((o) => ['ORDERED', 'COLLECTED', 'PROCESSING'].includes(o.status));
  const statCount = pending.filter((o) => o.priority === 'STAT' || o.priority === 'URGENT').length;
  const abnormalCount = list.filter((o) => o.items?.some((it) => it.isAbnormal)).length;

  const cards: AiCardItem[] = (pending.length > 0 ? pending : list).slice(0, 6).map((o) => {
    const tests = o.items?.map((it) => it.labTest?.name).filter(Boolean).join(', ') || 'Lab Panel';
    const hasAbn = o.items?.some((it) => it.isAbnormal);
    return {
      title: `${o.orderCode} · ${o.patient ? `${o.patient.firstName} ${o.patient.lastName}` : 'Patient'}`,
      subtitle: tests,
      meta: `${o.priority} · ${o.orderingDoctorName || ''}`,
      badge: {
        label: hasAbn ? (isBn ? 'অস্বাভাবিক ফলাফল' : 'Abnormal') : o.status,
        tone: hasAbn || o.priority === 'STAT' ? 'rose' : o.status === 'COMPLETED' ? 'emerald' : 'amber',
      },
    };
  });

  return {
    content: isBn
      ? `**ল্যাবরেটরি কিউ:** ${toBnDigits(pending.length)}টি টেস্ট পেন্ডিং (${toBnDigits(statCount)}টি STAT/জরুরি) · ${toBnDigits(abnormalCount)}টি রিপোর্টে অস্বাভাবিক মান পাওয়া গেছে।`
      : `**Laboratory Queue:** ${pending.length} pending orders (${statCount} STAT/Urgent) · ${abnormalCount} orders flagged with abnormal results.`,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'পেন্ডিং ল্যাব' : 'Pending', value: n(pending.length, isBn), tone: pending.length > 0 ? 'amber' : 'emerald' },
          { label: 'STAT / Urgent', value: n(statCount, isBn), tone: statCount > 0 ? 'rose' : 'neutral' },
          { label: isBn ? 'অস্বাভাবিক' : 'Abnormal', value: n(abnormalCount, isBn), tone: abnormalCount > 0 ? 'rose' : 'emerald' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'ল্যাব অর্ডার তালিকা' : 'Lab Orders', items: cards }] : []),
    ],
    tablesRead: ['lab_orders', 'lab_order_items'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [{ label: isBn ? 'ল্যাব অর্ডার খুলুন' : 'Open Lab Orders', actionType: 'navigate', target: '/lab' }],
  };
}

async function handleSurgeryQuery(isBn: boolean): Promise<AiQueryResult> {
  const surgeries = await safeGet<SurgeryRow[]>('/surgery');
  const list = surgeries ?? [];
  const active = list.filter((s) => !['COMPLETED', 'CANCELLED'].includes(s.status));

  const cards: AiCardItem[] = (active.length > 0 ? active : list).slice(0, 6).map((s) => ({
    title: s.procedureName,
    subtitle: s.patient ? `${s.patient.firstName} ${s.patient.lastName} (${s.patient.patientCode})` : 'Patient',
    meta: `${s.theater?.name || 'OT'} · ${fmtShortTime(s.scheduledAt, isBn)}${s.surgeon ? ` · Dr. ${s.surgeon.firstName} ${s.surgeon.lastName}` : ''}`,
    badge: {
      label: s.status,
      tone: s.status === 'IN_PROGRESS' ? 'rose' : s.status === 'COMPLETED' ? 'emerald' : 'sky',
    },
  }));

  return {
    content: isBn
      ? `**সার্জারি ও ওটি শিডিউল:** ${toBnDigits(active.length)}টি নির্ধারিত/চলমান অপারেশন (মোট রেকর্ড: ${toBnDigits(list.length)}টি)।`
      : `**Surgery & OT Schedule:** ${active.length} active/scheduled procedures (${list.length} total logged).`,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'নির্ধারিত/চলমান' : 'Scheduled / Active', value: n(active.length, isBn), tone: active.length > 0 ? 'sky' : 'emerald' },
          { label: isBn ? 'সম্পন্ন' : 'Completed', value: n(list.filter((s) => s.status === 'COMPLETED').length, isBn), tone: 'emerald' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'অপারেশন থিয়েটার তালিকা' : 'OT Procedures', items: cards }] : []),
    ],
    tablesRead: ['surgeries', 'operating_theaters'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [{ label: isBn ? 'ওটি শিডিউল খুলুন' : 'Open OT Schedule', actionType: 'navigate', target: '/surgery' }],
  };
}

async function handleAmbulanceQuery(isBn: boolean): Promise<AiQueryResult> {
  const fleet = await safeGet<AmbulanceRow[]>('/ambulances');
  const list = fleet ?? [];
  const available = list.filter((a) => a.status === 'AVAILABLE').length;
  const dispatched = list.filter((a) => a.status === 'DISPATCHED').length;

  const cards: AiCardItem[] = list.slice(0, 6).map((a) => ({
    title: `${a.plateNumber} (${a.vehicleType})`,
    subtitle: a.activeTrip
      ? `${a.activeTrip.patientName || 'Patient'} → ${a.activeTrip.destination || 'Hospital'}`
      : a.driverName || (isBn ? 'ড্রাইভার স্ট্যান্ডবাই' : 'Driver on standby'),
    meta: a.activeTrip?.eta ? `ETA: ${a.activeTrip.eta}` : undefined,
    badge: {
      label: a.status,
      tone: a.status === 'AVAILABLE' ? 'emerald' : a.status === 'DISPATCHED' ? 'amber' : 'rose',
    },
  }));

  return {
    content: isBn
      ? `**অ্যাম্বুলেন্স ফ্লিট:** ${toBnDigits(available)}টি প্রস্তুত, ${toBnDigits(dispatched)}টি রাস্তায়/ডিসপ্যাচড (মোট ${toBnDigits(list.length)}টি)।`
      : `**Ambulance Fleet:** ${available} Available, ${dispatched} Dispatched (${list.length} total units).`,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'প্রস্তুত' : 'Available', value: n(available, isBn), tone: available > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'ডিসপ্যাচড' : 'Dispatched', value: n(dispatched, isBn), tone: dispatched > 0 ? 'amber' : 'neutral' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'অ্যাম্বুলেন্স ইউনিট' : 'Fleet Status', items: cards }] : []),
    ],
    tablesRead: ['ambulances'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [{ label: isBn ? 'অ্যাম্বুলেন্স দেখুন' : 'Open Ambulance Fleet', actionType: 'navigate', target: '/ambulances' }],
  };
}

async function handleLeavesQuery(isBn: boolean): Promise<AiQueryResult> {
  const leaves = await safeGet<LeaveRow[]>('/leaves');
  const list = leaves ?? [];
  const pending = list.filter((l) => l.status === 'PENDING');
  const approved = list.filter((l) => l.status === 'APPROVED');

  const cards: AiCardItem[] = (pending.length > 0 ? pending : list).slice(0, 6).map((l) => ({
    title: l.employee ? `${l.employee.firstName} ${l.employee.lastName}` : 'Staff Member',
    subtitle: `${l.leaveType} · ${new Date(l.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(l.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    meta: l.employee?.department?.name || l.employee?.designation,
    badge: {
      label: l.status,
      tone: l.status === 'PENDING' ? 'amber' : l.status === 'APPROVED' ? 'emerald' : 'rose',
    },
  }));

  return {
    content: isBn
      ? `**ছুটির আবেদন:** ${toBnDigits(pending.length)}টি অনুমোদনের অপেক্ষায়, ${toBnDigits(approved.length)}টি অনুমোদিত।`
      : `**Leave Requests:** ${pending.length} pending approval, ${approved.length} approved.`,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'অপেক্ষমান' : 'Pending', value: n(pending.length, isBn), tone: pending.length > 0 ? 'amber' : 'emerald' },
          { label: isBn ? 'অনুমোদিত' : 'Approved', value: n(approved.length, isBn), tone: 'emerald' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'ছুটির তালিকা' : 'Leave Applications', items: cards }] : []),
    ],
    tablesRead: ['leave_requests', 'employees'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [{ label: isBn ? 'ছুটির তালিকা খুলুন' : 'Open Leave Requests', actionType: 'navigate', target: '/leaves' }],
  };
}

async function handleOverviewQuery(query: string, isBn: boolean): Promise<AiQueryResult> {
  const [summary, wards, er] = await Promise.all([
    safeGet<DashboardSummary>('/dashboard/summary'),
    safeGet<WardRow[]>('/wards'),
    safeGet<EmergencyRow[]>('/emergency'),
  ]);

  const allBeds = (wards ?? []).flatMap((w) => w.beds);
  const freeBeds = allBeds.filter((b) => b.status === 'AVAILABLE').length;
  const occupiedBeds = allBeds.filter((b) => b.status === 'OCCUPIED').length;
  const cleaningBeds = allBeds.filter((b) => b.status === 'CLEANING').length;
  const activeEr = (er ?? []).filter((c) => ['WAITING', 'TRIAGED', 'IN_TREATMENT'].includes(c.status));
  const redEr = activeEr.filter((c) => c.triageLevel === 'RED').length;
  const todayAppts = summary?.kpis?.todayAppointments ?? 0;
  const pendingLabs = summary?.pendingTasks?.pendingLabs ?? 0;
  const availableDocs = summary?.kpis?.availableDoctors ?? 0;

  const isGreeting = /^(hi|hello|hey|assalamu|হ্যালো|হাই|সালাম)/i.test(query.trim());
  const headline = isGreeting
    ? isBn
      ? `আসসালামু আলাইকুম! **এভারকেয়ার লাইভ হাসপাতাল অবস্থা:** ${toBnDigits(freeBeds)}টি বেড খালি, ${toBnDigits(activeEr.length)} জন ইমার্জেন্সিতে, এবং ${toBnDigits(availableDocs)} জন ডাক্তার অ্যাক্টিভ।`
      : `**Live Hospital Pulse:** ${freeBeds} Free Beds (${occupiedBeds} occupied, ${cleaningBeds} cleaning), ${activeEr.length} Active ER cases${redEr > 0 ? ` (${redEr} RED)` : ''}, and ${availableDocs} active doctors.`
    : isBn
      ? `**লাইভ অপারেশন সারসংক্ষেপ:** ${toBnDigits(freeBeds)}টি খালি বেড · ${toBnDigits(activeEr.length)}টি সক্রিয় ইমার্জেন্সি · আজকের OPD ${toBnDigits(todayAppts)} · পেন্ডিং ল্যাব ${toBnDigits(pendingLabs)}টি।`
      : `**Live Operations Snapshot:** ${freeBeds} free beds (${allBeds.length} total), ${activeEr.length} active ER cases, ${todayAppts} OPD visits today, and ${pendingLabs} pending lab orders.`;

  return {
    content: headline,
    engineUsed: 'live-db',
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'খালি বেড' : 'Free Beds', value: `${n(freeBeds, isBn)}/${n(allBeds.length, isBn)}`, tone: freeBeds > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'সক্রিয় ER' : 'Active ER', value: n(activeEr.length, isBn), tone: redEr > 0 ? 'rose' : 'amber' },
          { label: isBn ? 'আজকের OPD' : 'Today OPD', value: n(todayAppts, isBn), tone: 'sky' },
          { label: isBn ? 'পেন্ডিং ল্যাব' : 'Pending Labs', value: n(pendingLabs, isBn), tone: pendingLabs > 0 ? 'amber' : 'emerald' },
        ],
      },
    ],
    tablesRead: ['wards', 'beds', 'emergency_cases', 'appointments', 'lab_orders'],
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'খালি বেড বিস্তারিত' : 'Check Free Beds', actionType: 'prompt', target: isBn ? 'কোন ওয়ার্ডে কত বেড খালি?' : 'Free beds by ward' },
      { label: isBn ? 'আজকের ডাক্তার' : 'Doctors Today', actionType: 'prompt', target: isBn ? 'আজকে কোন ডাক্তার আছেন?' : 'Which doctors are available today?' },
    ],
  };
}

export async function processAiQuery({
  query,
  settings,
}: {
  query: string;
  conversationHistory: AiMessage[];
  currentRoute: string;
  userRoles: string[];
  settings: AiSettings;
}): Promise<AiQueryResult> {
  const q = query.toLowerCase();
  const isBn = detectResponseLang(query, settings) === 'bn';

  // Intent priority matching (English, Bangla, Banglish)
  if (/(bed|ward|icu|cabin|census|khali|বেড|ওয়ার্ড|আইসিইউ|খালি|সিট)/i.test(q) && !/(patient|রোগী|bill|বিল)/i.test(q)) {
    return handleBedsQuery(query, isBn);
  }

  if (
    /(doctor|\bdr\.?\b|\bdoc\b|cardiologist|neurologist|surgeon|pediatrician|gynecologist|orthopedic|schedule|slot|appointment|book|ডাক্তার|চিকিৎসক|কার্ডিওলজিস্ট|বসবেন|শিডিউল|স্লট|অ্যাপয়েন্টমেন্ট|bosben|kalke|mongolbar|robibar|sombar|budhbar|brihospotibar|shukrobar|shonibar)/i.test(
      q,
    )
  ) {
    return handleDoctorsQuery(query, isBn);
  }

  if (/(emergency|\ber\b|triage|trauma|acuity|critical case|ইমার্জেন্সি|জরুরি|ট্রায়াজ)/i.test(q)) {
    return handleEmergencyQuery(isBn);
  }

  if (/(bill|invoice|due|unpaid|overdue|payment|revenue|collection|টাকা|বিল|বকেয়া|বাকি|আয়|baki|taka)/i.test(q)) {
    return handleBillingQuery(isBn);
  }

  if (/(pharmacy|medicine|drug|stock|expir|fefo|reorder|ওষুধ|ফার্মেসি|স্টক|মেয়াদ|oshudh)/i.test(q)) {
    return handlePharmacyQuery(isBn);
  }

  if (/(radiology|xray|x-ray|\bmri\b|\bct\b|ultrasound|pacs|scan|রেডিওলজি|এক্স-রে|সিটি|এমআরআই)/i.test(q)) {
    return handleDiagnosticsQuery(true, isBn);
  }

  if (/(lab|test|cbc|specimen|pathology|ল্যাব|পরীক্ষা)/i.test(q)) {
    return handleDiagnosticsQuery(false, isBn);
  }

  if (/(surgery|\bot\b|operation|theater|theatre|সার্জারি|অপারেশন|ওটি)/i.test(q)) {
    return handleSurgeryQuery(isBn);
  }

  if (/(ambulance|fleet|dispatch|অ্যাম্বুলেন্স)/i.test(q)) {
    return handleAmbulanceQuery(isBn);
  }

  if (/(leave|holiday|ছুটি|chuti)/i.test(q)) {
    return handleLeavesQuery(isBn);
  }

  if (/(patient|\bmrn\b|pat-|vital|news2|sofa|allerg|admitted|রোগী|ভাইটাল|অ্যালার্জি|ভর্তি|rogi)/i.test(q)) {
    return handlePatientsVitalsQuery(query, isBn);
  }

  if (/(bed|ward|icu|বেড|ওয়ার্ড)/i.test(q)) {
    return handleBedsQuery(query, isBn);
  }

  return handleOverviewQuery(query, isBn);
}
