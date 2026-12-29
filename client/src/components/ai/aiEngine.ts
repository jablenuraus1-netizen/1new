import { toBnDigits } from '../../i18n/bn';
import { getCurrentLang } from '../../i18n/langState';
import {
  AiOfflineSnapshot,
  loadCachedSnapshot,
  syncAiDatabaseSnapshot,
} from './aiOfflineStore';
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

const DOCTOR_RE =
  /(doctor|consultant|physician|surgeon|cardiologist|neurologist|pediatrician|gynecologist|orthopedic|internist|specialist|anesthesiologist|radiologist|pathologist|dermatologist|psychiatrist|urologist|nephrologist|oncologist|ophthalmologist)/i;

const SPECIALTY_ALIASES: Array<{ keywords: string[]; label: string; bn: string }> = [
  { keywords: ['cardio', 'heart', 'কার্ডিও', 'হার্ট', 'হৃদ'], label: 'Cardiology', bn: 'কার্ডিওলজি' },
  { keywords: ['neuro', 'brain', 'নিউরো', 'মস্তিষ্ক', 'স্ট্রোক'], label: 'Neurology', bn: 'নিউরোলজি' },
  { keywords: ['ortho', 'bone', 'অর্থো', 'হাড়'], label: 'Orthopedics', bn: 'অর্থোপেডিকস' },
  { keywords: ['pediatr', 'child', 'shishu', 'শিশু', 'পেডিয়া'], label: 'Pediatrics', bn: 'শিশু রোগ' },
  { keywords: ['gyne', 'obg', 'obstet', 'গাইনি', 'প্রসূতি', 'মাতৃ'], label: 'Gynecology', bn: 'গাইনোকোলজি' },
  { keywords: ['surg', 'সার্জারি', 'অপারেশন'], label: 'Surgery', bn: 'সার্জারি' },
  { keywords: ['medicine', 'internal', 'মেডিসিন'], label: 'Medicine', bn: 'মেডিসিন' },
  { keywords: ['derma', 'skin', 'চর্ম', 'ত্বক'], label: 'Dermatology', bn: 'চর্মরোগ' },
  { keywords: ['eye', 'ophthal', 'চক্ষু', 'চোখ'], label: 'Ophthalmology', bn: 'চক্ষু' },
  { keywords: ['dental', 'tooth', 'দন্ত', 'দাঁত'], label: 'Dental', bn: 'দন্ত' },
  { keywords: ['ent', 'নাক', 'কান', 'গলা'], label: 'ENT', bn: 'ইএনটি' },
  { keywords: ['onco', 'cancer', 'chemo', 'ক্যান্সার', 'অনকো'], label: 'Oncology', bn: 'অনকোলজি' },
  { keywords: ['renal', 'kidney', 'dialysis', 'কিডনি', 'ডায়ালাইসিস'], label: 'Nephrology', bn: 'নেফ্রোলজি' },
];

function n(val: number | string, isBn: boolean): string {
  return isBn ? toBnDigits(val) : String(val);
}

function fmtMoney(amount: number, isBn: boolean): string {
  const num = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = num.toLocaleString('en-US');
  return isBn ? `৳${toBnDigits(formatted)}` : `৳${formatted}`;
}

function fmtShortDate(iso: string | Date | null | undefined, isBn: boolean): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const s = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return isBn ? toBnDigits(s) : s;
}

function fmtShortTime(iso: string | Date | null | undefined, isBn: boolean): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const s = d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return isBn ? toBnDigits(s) : s;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function detectResponseLang(query: string, settings: AiSettings): 'en' | 'bn' {
  if (settings.language === 'bn') return 'bn';
  if (settings.language === 'en') return 'en';
  if (/[\u0980-\u09FF]/.test(query)) return 'bn';
  if (/(kalke|ajke|aj|koyta|kotogula|khali|baki|taka|bosben|kobe|daktar|rogi|oshudh|chuti|robibar|sombar|mongolbar|budhbar|brihospotibar|shukrobar|shonibar)/i.test(query)) {
    return 'bn';
  }
  return getCurrentLang() === 'bn' ? 'bn' : 'en';
}

function parseTargetDate(q: string): { date: Date; labelEn: string; labelBn: string } {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (/(tomorrow|kalke|kal|আগামীকাল|কালকে|কাল)/i.test(q)) {
    const d = new Date(base);
    d.setDate(d.getDate() + 1);
    return { date: d, labelEn: 'Tomorrow', labelBn: 'আগামীকাল' };
  }
  const weekdays: Array<{ re: RegExp; day: number; en: string; bn: string }> = [
    { re: /(sunday|robibar|রবিবার)/i, day: 0, en: 'Sunday', bn: 'রবিবার' },
    { re: /(monday|sombar|সোমবার)/i, day: 1, en: 'Monday', bn: 'সোমবার' },
    { re: /(tuesday|mongolbar|মঙ্গলবার)/i, day: 2, en: 'Tuesday', bn: 'মঙ্গলবার' },
    { re: /(wednesday|budhbar|বুধবার)/i, day: 3, en: 'Wednesday', bn: 'বুধবার' },
    { re: /(thursday|brihospotibar|বৃহস্পতিবার)/i, day: 4, en: 'Thursday', bn: 'বৃহস্পতিবার' },
    { re: /(friday|shukrobar|শুক্রবার)/i, day: 5, en: 'Friday', bn: 'শুক্রবার' },
    { re: /(saturday|shonibar|শনিবার)/i, day: 6, en: 'Saturday', bn: 'শনিবার' },
  ];
  for (const w of weekdays) {
    if (w.re.test(q)) {
      const d = new Date(base);
      const diff = (w.day - base.getDay() + 7) % 7;
      d.setDate(d.getDate() + (diff === 0 ? 7 : diff));
      return { date: d, labelEn: w.en, labelBn: w.bn };
    }
  }
  return { date: base, labelEn: 'Today', labelBn: 'আজ' };
}

function computeDocSlots(
  doc: any,
  appointments: any[],
  targetDate: Date,
  isBn: boolean,
): AiBookingSlot[] {
  const taken = new Set(
    appointments
      .filter((a) => a.doctorId === doc.id && !['CANCELLED', 'NO_SHOW'].includes(a.status))
      .map((a) => {
        const d = new Date(a.scheduledAt);
        if (!isSameDay(d, targetDate)) return '';
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      })
      .filter(Boolean),
  );

  const candidates = ['09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '15:00', '16:00', '17:00'];
  const fullName = `${doc.firstName} ${doc.lastName}`.trim();
  const docName = /^dr\.?\s/i.test(fullName) ? fullName : `Dr. ${fullName}`;
  const slots: AiBookingSlot[] = [];
  for (const hhmm of candidates) {
    if (taken.has(hhmm)) continue;
    const [hh, mm] = hhmm.split(':').map(Number);
    const slotDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), hh, mm, 0);
    const label = slotDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    slots.push({
      doctorId: doc.id,
      doctorName: docName,
      specialty: doc.specialization || doc.designation || 'Specialist',
      isoDateTime: slotDate.toISOString(),
      label: isBn ? toBnDigits(label) : label,
      consultationFee: Number(doc.consultationFee ?? 0),
    });
    if (slots.length >= 3) break;
  }
  return slots;
}

function resultWithMeta(
  snap: AiOfflineSnapshot,
  isOnlineLive: boolean,
  isBn: boolean,
  base: Omit<AiQueryResult, 'engineUsed' | 'dataSource' | 'syncedAt' | 'responseLang'>,
): AiQueryResult {
  return {
    ...base,
    engineUsed: isOnlineLive ? 'synced-live-db' : 'offline-db-engine',
    dataSource: isOnlineLive ? 'live' : 'offline',
    syncedAt: snap.meta.syncedAt,
    responseLang: isBn ? 'bn' : 'en',
  };
}

function emptySnapshotFallback(isBn: boolean): AiQueryResult {
  return {
    content: isBn
      ? '**অফলাইন ডাটাবেস এখনো সিঙ্ক হয়নি।** একবার ইন্টারনেটে সংযুক্ত হয়ে সেটিংস থেকে **ডাটাবেস সিঙ্ক করুন** বাটনে চাপ দিলে সম্পূর্ণ হাসপাতালের তথ্য অফলাইনে সংরক্ষিত হবে।'
      : '**Offline database has not synced yet.** Connect once and click **Sync Database Now** in Settings so all hospital tables are cached for complete offline answers.',
    engineUsed: 'offline-db-engine',
    dataSource: 'offline',
    syncedAt: null,
    responseLang: isBn ? 'bn' : 'en',
    suggestedActions: [
      { label: isBn ? 'ড্যাশবোর্ড খুলুন' : 'Open Dashboard', actionType: 'navigate', target: '/' },
    ],
  };
}

async function resolveSnapshot(): Promise<{ snap: AiOfflineSnapshot | null; isLive: boolean }> {
  const cached = await loadCachedSnapshot();
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

  if (!isOnline) {
    return { snap: cached, isLive: false };
  }

  // If no cache or cache older than 2 min, refresh seamlessly in foreground
  const ageMs = cached?.meta?.syncedAt ? Date.now() - new Date(cached.meta.syncedAt).getTime() : Infinity;
  if (!cached || ageMs > 120_000) {
    const synced = await syncAiDatabaseSnapshot(!cached);
    if (synced) return { snap: synced, isLive: true };
    return { snap: cached, isLive: false };
  }

  // Keep memory fresh in background when moderately old (>30s)
  if (ageMs > 30_000) {
    void syncAiDatabaseSnapshot(false);
  }
  return { snap: cached, isLive: true };
}

function handleHospitalInfo(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const hp = s.meta.hospitalProfile;
  const branches = s.branches ?? [];
  if (!hp) {
    return resultWithMeta(s, isLive, isBn, {
      content: isBn
        ? `**এভারকেয়ার HMS:** মোট ${n(branches.length, isBn)}টি শাখা এবং ${n(s.departments.length, isBn)}টি বিভাগ সক্রিয়।`
        : `**Evercare HMS:** ${branches.length} branches and ${s.departments.length} departments active.`,
      tablesRead: ['branches', 'departments'],
      suggestedActions: [{ label: isBn ? 'হাসপাতাল প্রোফাইল' : 'Hospital Profile', actionType: 'navigate', target: '/settings/hospital-profile' }],
    });
  }

  const branchCards: AiCardItem[] = branches.slice(0, 5).map((b: any) => ({
    title: `${b.name} (${b.code})`,
    subtitle: b.city,
    badge: { label: b.isMain ? 'MAIN' : 'BRANCH', tone: b.isMain ? 'emerald' : 'sky' },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**${hp.hospitalNameBn || hp.hospitalNameEn}**\n- ঠিকানা: ${hp.address}, ${hp.city}\n- জরুরি হটলাইন: **${hp.emergencyHotline}** · অ্যাম্বুলেন্স: **${hp.ambulanceHotline}**\n- OPD সময়: ${hp.opdHours} · ভিজিটিং: ${hp.visitingHours}\n- লাইসেন্স: \`${hp.licenseNo}\``
      : `**${hp.hospitalNameEn}**\n- Address: ${hp.address}, ${hp.city}\n- Emergency Hotline: **${hp.emergencyHotline}** · Ambulance: **${hp.ambulanceHotline}**\n- OPD Hours: ${hp.opdHours} · Visiting: ${hp.visitingHours}\n- License: \`${hp.licenseNo}\``,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'জরুরি হটলাইন' : 'Emergency', value: hp.emergencyHotline || '-', tone: 'rose' },
          { label: isBn ? 'শাখা' : 'Branches', value: n(branches.length || 1, isBn), tone: 'sky' },
          { label: isBn ? 'বিভাগ' : 'Departments', value: n(s.departments.length, isBn), tone: 'emerald' },
        ],
      },
      ...(branchCards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'শাখাসমূহ' : 'Branches', items: branchCards }] : []),
    ],
    tablesRead: ['hospital_profile', 'branches'],
    suggestedActions: [{ label: isBn ? 'হাসপাতাল প্রোফাইল খুলুন' : 'Open Hospital Profile', actionType: 'navigate', target: '/settings/hospital-profile' }],
  });
}

function handleBeds(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const wards = s.wards ?? [];
  const wantsIcu = /\bicu\b|আইসিইউ|critical care|ventilator/i.test(query);
  const filteredWards = wantsIcu
    ? wards.filter((w) => /icu|critical/i.test(`${w.name} ${w.wardType}`))
    : wards;
  const targetWards = filteredWards.length > 0 ? filteredWards : wards;

  const allBeds = targetWards.flatMap((w) => (w.beds ?? []).map((b: any) => ({ ...b, wardName: w.name, wardType: w.wardType, floor: w.floor, wardRate: w.dailyRate })));
  const free = allBeds.filter((b) => b.status === 'AVAILABLE').length;
  const occ = allBeds.filter((b) => b.status === 'OCCUPIED').length;
  const clean = allBeds.filter((b) => b.status === 'CLEANING').length;
  const maint = allBeds.filter((b) => b.status === 'MAINTENANCE' || b.status === 'RESERVED').length;
  const occPct = allBeds.length > 0 ? Math.round((occ / allBeds.length) * 100) : 0;

  const cards: AiCardItem[] = targetWards.map((w) => {
    const beds = w.beds ?? [];
    const wFree = beds.filter((b: any) => b.status === 'AVAILABLE').length;
    const wOcc = beds.filter((b: any) => b.status === 'OCCUPIED').length;
    const freeNums = beds.filter((b: any) => b.status === 'AVAILABLE').slice(0, 5).map((b: any) => b.bedNumber).join(', ');
    return {
      title: `${w.name} (${w.wardType})`,
      subtitle: freeNums
        ? `${isBn ? 'খালি বেড' : 'Free beds'}: ${freeNums}`
        : isBn ? 'কোনো বেড খালি নেই' : 'Currently full',
      meta: `${isBn ? 'ফ্লোর' : 'Floor'} ${w.floor} · ${fmtMoney(w.dailyRate, isBn)}/day · ${n(wOcc, isBn)}/${n(beds.length, isBn)} ${isBn ? 'ভর্তি' : 'occupied'}`,
      badge: {
        label: `${n(wFree, isBn)} ${isBn ? 'খালি' : 'Free'}`,
        tone: wFree > 0 ? 'emerald' : 'rose',
      },
    };
  });

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**${wantsIcu ? 'আইসিইউ ' : ''}বেড সেন্সাস:** মোট ${n(allBeds.length, isBn)}টি বেডের মধ্যে **${n(free, isBn)}টি খালি**, ${n(occ, isBn)}টি ভর্তি (${n(occPct, isBn)}% অকুপ্যান্সি), ${n(clean, isBn)}টি পরিষ্কার হচ্ছে।`
      : `**${wantsIcu ? 'ICU ' : ''}Bed Census:** **${free} free** of ${allBeds.length} total beds (${occ} occupied, ${occPct}% occupancy, ${clean} cleaning${maint > 0 ? `, ${maint} maintenance/reserved` : ''}).`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'খালি' : 'Free', value: n(free, isBn), tone: free > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'ভর্তি' : 'Occupied', value: n(occ, isBn), tone: 'sky' },
          { label: isBn ? 'পরিষ্কার' : 'Cleaning', value: n(clean, isBn), tone: 'amber' },
          { label: isBn ? 'অকুপ্যান্সি' : 'Occupancy', value: `${n(occPct, isBn)}%`, tone: occPct >= 85 ? 'rose' : 'neutral' },
        ],
      },
      { type: 'list', title: isBn ? 'ওয়ার্ড অনুযায়ী বিস্তারিত' : 'By Ward', items: cards.slice(0, 8) },
    ],
    tablesRead: ['wards', 'beds', 'admissions'],
    suggestedActions: [
      { label: isBn ? 'ওয়ার্ড ও বেড খুলুন' : 'Open Wards & Beds', actionType: 'navigate', target: '/wards' },
      { label: isBn ? 'ভর্তি রোগী দেখুন' : 'Admitted Patients', actionType: 'prompt', target: isBn ? 'কোন রোগী ভর্তি আছেন?' : 'Show admitted patients' },
    ],
  });
}

function handleDoctors(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const q = query.toLowerCase();
  const target = parseTargetDate(q);
  const allDoctors = (s.employees ?? []).filter(
    (e) => Boolean(e.isDoctor) || DOCTOR_RE.test(`${e.designation || ''} ${e.specialization || ''}`),
  );

  // Detect specialty filter
  const matchedSpec = SPECIALTY_ALIASES.find((sp) => sp.keywords.some((kw) => q.includes(kw)));
  let docs = matchedSpec
    ? allDoctors.filter((d) =>
        `${d.specialization || ''} ${d.designation || ''} ${d.department?.name || ''}`.toLowerCase().includes(matchedSpec.label.toLowerCase().slice(0, 5)),
      )
    : allDoctors;

  // Name match filter (ignoring common keywords)
  const cleanedName = q
    .replace(/\b(doctor|doctors|dr|doc|available|today|tomorrow|schedule|slot|slots|book|appointment|show|list|find|who|which|are|is|in|on|at|the|for|of|ডাক্তার|আজকে|আজ|কালকে|কাল|বসবেন|শিডিউল|স্লট|অ্যাপয়েন্টমেন্ট|খুঁজুন)\b/gi, '')
    .trim();
  if (cleanedName.length >= 3 && !matchedSpec) {
    const byName = allDoctors.filter((d) =>
      `${d.firstName} ${d.lastName} ${d.employeeCode}`.toLowerCase().includes(cleanedName),
    );
    if (byName.length > 0) docs = byName;
  }

  const leaveEmpIds = new Set(
    (s.leaveRequests ?? [])
      .filter((l) => l.status === 'APPROVED' && new Date(l.startDate) <= target.date && new Date(l.endDate) >= target.date)
      .map((l) => l.employeeId),
  );

  const onDuty = docs.filter((d) => d.status === 'ACTIVE' && !leaveEmpIds.has(d.id));
  const onLeave = docs.filter((d) => leaveEmpIds.has(d.id) || d.status === 'ON_LEAVE');

  const cards: AiCardItem[] = (onDuty.length > 0 ? onDuty : docs).slice(0, 6).map((d) => {
    const full = `${d.firstName} ${d.lastName}`.trim();
    const isOff = leaveEmpIds.has(d.id) || d.status !== 'ACTIVE';
    return {
      title: /^dr\.?\s/i.test(full) ? full : `Dr. ${full}`,
      subtitle: `${d.specialization || d.designation}${d.department?.name ? ` · ${d.department.name}` : ''}`,
      meta: `${isBn ? 'ফি' : 'Fee'}: ${fmtMoney(Number(d.consultationFee ?? 0), isBn)}${d.phone ? ` · ${d.phone}` : ''}`,
      badge: {
        label: isOff ? (isBn ? 'ছুটিতে' : 'On Leave') : (isBn ? 'উপস্থিত' : 'Available'),
        tone: isOff ? 'amber' : 'emerald',
      },
      slots: isOff ? undefined : computeDocSlots(d, s.appointments ?? [], target.date, isBn),
    };
  });

  const dateLabel = isBn ? target.labelBn : target.labelEn;
  const specLabel = matchedSpec ? ` (${isBn ? matchedSpec.bn : matchedSpec.label})` : '';

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**ডাক্তার ও স্লট (${dateLabel})${specLabel}:** **${n(onDuty.length, isBn)} জন** উপস্থিত, ${n(onLeave.length, isBn)} জন ছুটিতে (মোট ${n(docs.length, isBn)} জন)। নিচের যেকোনো স্লটে চাপ দিয়ে সরাসরি বুকিং করুন।`
      : `**Doctors & Slots (${dateLabel})${specLabel}:** **${onDuty.length} available**, ${onLeave.length} on leave (${docs.length} matched). Tap any slot pill below to book quickly.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'উপস্থিত' : 'Available', value: n(onDuty.length, isBn), tone: 'emerald' },
          { label: isBn ? 'ছুটিতে' : 'On Leave', value: n(onLeave.length, isBn), tone: onLeave.length > 0 ? 'amber' : 'neutral' },
          { label: isBn ? 'মোট ডাক্তার' : 'Total Doctors', value: n(allDoctors.length, isBn), tone: 'sky' },
        ],
      },
      { type: 'list', title: isBn ? `${dateLabel}-এর ডাক্তার তালিকা` : `Doctor Schedule · ${dateLabel}`, items: cards },
    ],
    tablesRead: ['employees', 'appointments', 'leave_requests', 'shifts'],
    suggestedActions: [
      { label: isBn ? 'অ্যাপয়েন্টমেন্ট খুলুন' : 'Open Appointments', actionType: 'navigate', target: '/appointments' },
      { label: isBn ? 'ডাক্তার ডিরেক্টরি' : 'Doctor Directory', actionType: 'navigate', target: '/doctors' },
    ],
  });
}

function handleEmergency(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const cases = s.emergencyCases ?? [];
  const active = cases.filter((c) => ['WAITING', 'TRIAGED', 'IN_TREATMENT'].includes(c.status));
  const red = active.filter((c) => c.triageLevel === 'RED').length;
  const orange = active.filter((c) => c.triageLevel === 'ORANGE').length;
  const yellow = active.filter((c) => c.triageLevel === 'YELLOW').length;

  const cards: AiCardItem[] = (active.length > 0 ? active : cases).slice(0, 6).map((c) => ({
    title: c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : c.patientName,
    subtitle: c.chiefComplaint,
    meta: `${c.bedRef || 'Triage'} · ${fmtShortTime(c.arrivedAt, isBn)} · ${c.status}`,
    badge: {
      label: c.triageLevel,
      tone: c.triageLevel === 'RED' ? 'rose' : c.triageLevel === 'ORANGE' || c.triageLevel === 'YELLOW' ? 'amber' : 'emerald',
    },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**ইমার্জেন্সি ও ট্রমা:** **${n(active.length, isBn)}টি** সক্রিয় কেস (RED: ${n(red, isBn)}, ORANGE: ${n(orange, isBn)}, YELLOW: ${n(yellow, isBn)})। মোট নথিভুক্ত কেস: ${n(cases.length, isBn)}টি।`
      : `**Emergency & Trauma Queue:** **${active.length} active cases** (${red} RED, ${orange} ORANGE, ${yellow} YELLOW) out of ${cases.length} logged records.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'সক্রিয়' : 'Active', value: n(active.length, isBn), tone: active.length > 0 ? 'amber' : 'emerald' },
          { label: 'RED', value: n(red, isBn), tone: red > 0 ? 'rose' : 'emerald' },
          { label: 'ORANGE', value: n(orange, isBn), tone: orange > 0 ? 'amber' : 'neutral' },
          { label: 'YELLOW', value: n(yellow, isBn), tone: 'sky' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'সক্রিয় ইমার্জেন্সি তালিকা' : 'Emergency Cases', items: cards }] : []),
    ],
    tablesRead: ['emergency_cases'],
    suggestedActions: [
      { label: isBn ? 'ইমার্জেন্সি খুলুন' : 'Open Emergency', actionType: 'navigate', target: '/emergency' },
      { label: isBn ? 'অ্যাম্বুলেন্স অবস্থা' : 'Ambulance Fleet', actionType: 'prompt', target: isBn ? 'অ্যাম্বুলেন্স অবস্থা' : 'Ambulance status' },
    ],
  });
}

function handlePatients(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const q = query.toLowerCase();
  const patients = s.patients ?? [];
  const wantsAdmitted = /(admitted|inpatient|ভর্তি)/i.test(q);
  const bloodMatch = q.match(/\b(a|b|ab|o)[+-]\b/i);

  const searchToken = q
    .replace(/\b(patient|patients|find|search|lookup|show|list|details|info|vital|vitals|allergy|allergies|admitted|inpatient|news2|blood|group|রোগী|রোগীর|ভর্তি|ভাইটাল|অ্যালার্জি|খুঁজুন|তথ্য)\b/gi, '')
    .trim();

  let matched = patients;
  if (wantsAdmitted) {
    matched = patients.filter((p) => p.isAdmitted);
  } else if (bloodMatch) {
    matched = patients.filter((p) => (p.bloodGroup || '').toLowerCase() === bloodMatch[0].toLowerCase());
  } else if (searchToken.length >= 2) {
    const filtered = patients.filter((p) =>
      `${p.firstName} ${p.lastName} ${p.patientCode} ${p.phone || ''} ${p.bloodGroup || ''}`.toLowerCase().includes(searchToken),
    );
    if (filtered.length > 0) matched = filtered;
    else {
      return resultWithMeta(s, isLive, isBn, {
        content: isBn
          ? `**"${searchToken}"** অনুসন্ধানে কোনো রোগী পাওয়া যায়নি। মোট ইনডেক্সকৃত রোগী: ${n(patients.length, isBn)} জন।`
          : `No patients matched **"${searchToken}"**. Total indexed patients: ${patients.length}.`,
        tablesRead: ['patients'],
        suggestedActions: [{ label: isBn ? 'রোগী তালিকা খুলুন' : 'Open Patient Directory', actionType: 'navigate', target: '/patients' }],
      });
    }
  }

  const admittedCount = patients.filter((p) => p.isAdmitted).length;
  const allergyCount = patients.filter((p) => (p.allergies?.length ?? 0) > 0).length;

  const cards: AiCardItem[] = matched.slice(0, 6).map((p) => {
    const v = p.vitals?.[0];
    const vitalMeta = v
      ? `HR ${v.heartRate ?? '-'} · SpO2 ${v.spo2 ?? '-'}% · BP ${v.bpSystolic ?? '-'}/${v.bpDiastolic ?? '-'}`
      : isBn ? 'কোনো ভাইটাল নেই' : 'No vitals yet';
    const alg = p.allergies?.length ? ` · Allergies: ${p.allergies.map((a: any) => a.allergen).join(', ')}` : '';
    return {
      title: `${p.firstName} ${p.lastName} (${p.patientCode})`,
      subtitle: `${p.gender || ''} · ${p.bloodGroup || 'Unknown Blood'} · ${p.phone || '-'}${p.currentBed ? ` · ${p.currentBed}` : ''}`,
      meta: `${vitalMeta}${alg}`,
      badge: {
        label: p.isAdmitted ? (isBn ? 'ভর্তি' : 'Admitted') : 'OPD',
        tone: p.isAdmitted ? 'sky' : 'emerald',
      },
    };
  });

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**রোগী ও ক্লিনিক্যাল রেকর্ড:** ${n(matched.length, isBn)} জন রোগী মিলেছে (মোট: ${n(patients.length, isBn)}, ভর্তি: ${n(admittedCount, isBn)}, অ্যালার্জি চিহ্নিত: ${n(allergyCount, isBn)})।`
      : `**Patients & Clinical Records:** ${matched.length} matched (${patients.length} indexed, ${admittedCount} currently admitted, ${allergyCount} with allergy alerts).`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট রোগী' : 'Indexed', value: n(patients.length, isBn), tone: 'sky' },
          { label: isBn ? 'ভর্তি' : 'Admitted', value: n(admittedCount, isBn), tone: 'amber' },
          { label: isBn ? 'অ্যালার্জি' : 'Allergies', value: n(allergyCount, isBn), tone: allergyCount > 0 ? 'rose' : 'emerald' },
        ],
      },
      { type: 'list', title: isBn ? 'রোগীর তালিকা' : 'Patient Records', items: cards },
    ],
    tablesRead: ['patients', 'vitals', 'allergies', 'admissions'],
    suggestedActions: [
      { label: isBn ? 'রোগী তালিকা খুলুন' : 'Open Patients', actionType: 'navigate', target: '/patients' },
      { label: isBn ? 'ভাইটাল ও NEWS2' : 'Open Vitals', actionType: 'navigate', target: '/vitals' },
    ],
  });
}

function handlePharmacy(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const q = query.toLowerCase();
  const meds = s.medicines ?? [];
  const now = Date.now();
  const ninetyDays = now + 90 * 24 * 3600 * 1000;

  const enriched = meds.map((m) => {
    const batches = m.batches ?? [];
    const totalStock = batches.reduce((sum: number, b: any) => sum + Number(b.quantity || 0), 0);
    const soonestBatch = batches[0];
    const expMs = soonestBatch?.expiryDate ? new Date(soonestBatch.expiryDate).getTime() : Infinity;
    const isExpired = expMs < now;
    const isExpiringSoon = expMs >= now && expMs <= ninetyDays;
    return { ...m, totalStock, soonestExp: soonestBatch?.expiryDate, isExpired, isExpiringSoon };
  });

  const lowStock = enriched.filter((m) => m.totalStock <= Number(m.reorderLevel || 0));
  const outOfStock = enriched.filter((m) => m.totalStock === 0);
  const expiring = enriched.filter((m) => m.isExpired || m.isExpiringSoon);

  let list = enriched;
  let titleEn = 'Pharmacy Inventory';
  let titleBn = 'ফার্মেসি স্টক';
  if (/expir|fefo|মেয়াদ/i.test(q)) {
    list = expiring;
    titleEn = 'Expiring / Expired Batches (FEFO)';
    titleBn = 'মেয়াদোত্তীর্ণ / আসন্ন মেয়াদ';
  } else if (/low|out|reorder|কম|শেষ/i.test(q)) {
    list = lowStock;
    titleEn = 'Low & Out-of-Stock Alerts';
    titleBn = 'কম স্টক সতর্কতা';
  } else {
    const tok = q.replace(/\b(pharmacy|medicine|medicines|drug|drugs|stock|price|check|find|ওষুধ|ফার্মেসি|স্টক|দাম)\b/gi, '').trim();
    if (tok.length >= 2) {
      const hit = enriched.filter((m) => `${m.name} ${m.genericName} ${m.code} ${m.category}`.toLowerCase().includes(tok));
      if (hit.length > 0) list = hit;
    }
  }

  const cards: AiCardItem[] = list.slice(0, 6).map((m) => ({
    title: `${m.name} ${m.strength || ''}`.trim(),
    subtitle: `${m.genericName} · ${m.category || m.dosageForm}`,
    meta: `${isBn ? 'মূল্য' : 'Price'}: ${fmtMoney(Number(m.unitPrice || 0), isBn)} · ${isBn ? 'রিঅর্ডার' : 'Reorder'}: ${n(m.reorderLevel, isBn)}${m.soonestExp ? ` · Exp: ${fmtShortDate(m.soonestExp, isBn)}` : ''}`,
    badge: {
      label: `${n(m.totalStock, isBn)} ${isBn ? 'স্টক' : 'qty'}`,
      tone: m.totalStock === 0 || m.isExpired ? 'rose' : m.totalStock <= m.reorderLevel || m.isExpiringSoon ? 'amber' : 'emerald',
    },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**ফার্মেসি ও স্টক:** মোট ${n(meds.length, isBn)}টি ওষুধের মধ্যে **${n(lowStock.length, isBn)}টি কম স্টকে** (${n(outOfStock.length, isBn)}টি স্টক-আউট) এবং ${n(expiring.length, isBn)}টি ব্যাচের মেয়াদ শেষ বা ৯০ দিনের মধ্যে।`
      : `**Pharmacy Inventory:** Of ${meds.length} medicines, **${lowStock.length} are low stock** (${outOfStock.length} out of stock) and **${expiring.length} have expiring/expired batches** (90-day FEFO window).`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট ওষুধ' : 'Medicines', value: n(meds.length, isBn), tone: 'sky' },
          { label: isBn ? 'কম স্টক' : 'Low Stock', value: n(lowStock.length, isBn), tone: lowStock.length > 0 ? 'amber' : 'emerald' },
          { label: isBn ? 'স্টক শেষ' : 'Out of Stock', value: n(outOfStock.length, isBn), tone: outOfStock.length > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'মেয়াদ সতর্কতা' : 'Expiring', value: n(expiring.length, isBn), tone: expiring.length > 0 ? 'rose' : 'emerald' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? titleBn : titleEn, items: cards }] : []),
    ],
    tablesRead: ['medicines', 'medicine_batches', 'suppliers'],
    suggestedActions: [
      { label: isBn ? 'ফার্মেসি খুলুন' : 'Open Pharmacy', actionType: 'navigate', target: '/pharmacy' },
      { label: isBn ? 'সাপ্লায়ার দেখুন' : 'Suppliers & POs', actionType: 'navigate', target: '/suppliers' },
    ],
  });
}

function handleBilling(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const invoices = s.invoices ?? [];
  const payments = s.payments ?? [];
  const claims = s.insuranceClaims ?? [];
  const unpaid = invoices.filter((i) => ['UNPAID', 'PARTIAL', 'OVERDUE'].includes(i.status));
  const totalDue = unpaid.reduce((sum, i) => sum + Math.max(0, Number(i.totalAmount || 0) - Number(i.paidAmount || 0)), 0);
  const totalCollected = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCollected = payments
    .filter((p) => String(p.paidAt || '').slice(0, 10) === todayStr)
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const pendingClaims = claims.filter((c) => ['SUBMITTED', 'UNDER_REVIEW'].includes(c.status)).length;

  const cards: AiCardItem[] = (unpaid.length > 0 ? unpaid : invoices).slice(0, 6).map((i) => {
    const due = Math.max(0, Number(i.totalAmount || 0) - Number(i.paidAmount || 0));
    return {
      title: `${i.invoiceCode} · ${i.patient ? `${i.patient.firstName} ${i.patient.lastName}` : 'Patient'}`,
      subtitle: `${isBn ? 'মোট' : 'Total'}: ${fmtMoney(Number(i.totalAmount), isBn)} · ${isBn ? 'পরিশোধিত' : 'Paid'}: ${fmtMoney(Number(i.paidAmount), isBn)}`,
      meta: `${isBn ? 'বকেয়া' : 'Due'}: ${fmtMoney(due, isBn)} · ${fmtShortDate(i.createdAt, isBn)}`,
      badge: {
        label: i.status,
        tone: i.status === 'PAID' ? 'emerald' : i.status === 'OVERDUE' ? 'rose' : 'amber',
      },
    };
  });

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**বিলিং ও আয়:** মোট বকেয়া **${fmtMoney(totalDue, isBn)}** (${n(unpaid.length, isBn)}টি অসম্পূর্ণ ইনভয়েস)। আজকের আদায়: **${fmtMoney(todayCollected, isBn)}** · পেন্ডিং ইন্স্যুরেন্স ক্লেইম: ${n(pendingClaims, isBn)}টি।`
      : `**Billing & Revenue:** **${fmtMoney(totalDue, isBn)}** outstanding across ${unpaid.length} unpaid/overdue invoices. Today's collection: **${fmtMoney(todayCollected, isBn)}** · Pending insurance claims: ${pendingClaims}.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট বকেয়া' : 'Total Due', value: fmtMoney(totalDue, isBn), tone: totalDue > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'আজকের আদায়' : 'Today Paid', value: fmtMoney(todayCollected, isBn), tone: 'emerald' },
          { label: isBn ? 'মোট আদায়' : 'Collected', value: fmtMoney(totalCollected, isBn), tone: 'sky' },
          { label: isBn ? 'পেন্ডিং ক্লেইম' : 'Claims Open', value: n(pendingClaims, isBn), tone: pendingClaims > 0 ? 'amber' : 'neutral' },
        ],
      },
      { type: 'list', title: isBn ? 'বকেয়া ইনভয়েস তালিকা' : 'Outstanding Invoices', items: cards },
    ],
    tablesRead: ['invoices', 'payments', 'insurance_claims'],
    suggestedActions: [
      { label: isBn ? 'বিলিং খুলুন' : 'Open Billing', actionType: 'navigate', target: '/billing' },
      { label: isBn ? 'ইন্স্যুরেন্স ক্লেইম' : 'Insurance Claims', actionType: 'navigate', target: '/insurance' },
    ],
  });
}

function handleDiagnostics(isRadiology: boolean, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  if (isRadiology) {
    const orders = s.radiologyOrders ?? [];
    const pending = orders.filter((o) => !['APPROVED', 'REPORTED'].includes(o.status));
    const cards: AiCardItem[] = (pending.length > 0 ? pending : orders).slice(0, 6).map((o) => ({
      title: `${o.studyName} (${o.modality})`,
      subtitle: o.patient ? `${o.patient.firstName} ${o.patient.lastName} (${o.patient.patientCode})` : 'Patient',
      meta: `${fmtMoney(Number(o.price || 0), isBn)} · ${fmtShortDate(o.createdAt, isBn)}`,
      badge: { label: o.status, tone: o.status === 'APPROVED' || o.status === 'REPORTED' ? 'emerald' : 'amber' },
    }));
    return resultWithMeta(s, isLive, isBn, {
      content: isBn
        ? `**রেডিওলজি ও ইমেজিং:** ${n(pending.length, isBn)}টি রিপোর্ট পেন্ডিং (মোট ${n(orders.length, isBn)}টি অর্ডার)।`
        : `**Radiology & Imaging:** ${pending.length} pending orders out of ${orders.length} total studies.`,
      blocks: [
        {
          type: 'metrics',
          items: [
            { label: isBn ? 'পেন্ডিং' : 'Pending', value: n(pending.length, isBn), tone: pending.length > 0 ? 'amber' : 'emerald' },
            { label: isBn ? 'মোট স্টাডি' : 'Total', value: n(orders.length, isBn), tone: 'sky' },
          ],
        },
        ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'রেডিওলজি অর্ডার' : 'Radiology Queue', items: cards }] : []),
      ],
      tablesRead: ['radiology_orders'],
      suggestedActions: [{ label: isBn ? 'রেডিওলজি খুলুন' : 'Open Radiology', actionType: 'navigate', target: '/radiology' }],
    });
  }

  const orders = s.labOrders ?? [];
  const tests = s.labTests ?? [];
  const pending = orders.filter((o) => !['COMPLETED', 'VERIFIED'].includes(o.status));
  const statCount = orders.filter((o) => o.priority === 'STAT' || o.priority === 'URGENT').length;
  const abnormal = orders.reduce((sum, o) => sum + (o.items ?? []).filter((i: any) => i.isAbnormal).length, 0);

  const cards: AiCardItem[] = (pending.length > 0 ? pending : orders).slice(0, 6).map((o) => ({
    title: `${o.orderCode} · ${o.patient ? `${o.patient.firstName} ${o.patient.lastName}` : 'Patient'}`,
    subtitle: (o.items ?? []).map((i: any) => i.labTest?.name).filter(Boolean).slice(0, 3).join(', ') || 'Lab Panel',
    meta: `${o.priority} · ${fmtShortTime(o.orderedAt, isBn)}`,
    badge: {
      label: o.status,
      tone: o.priority === 'STAT' ? 'rose' : ['COMPLETED', 'VERIFIED'].includes(o.status) ? 'emerald' : 'amber',
    },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**ল্যাবরেটরি ও ডায়াগনস্টিকস:** ${n(pending.length, isBn)}টি অর্ডার পেন্ডিং, ${n(statCount, isBn)}টি STAT/জরুরি, ${n(abnormal, isBn)}টি অস্বাভাবিক ফলাফল। ক্যাটালগে ${n(tests.length, isBn)}টি টেস্ট রয়েছে।`
      : `**Laboratory & Pathology:** ${pending.length} pending orders, ${statCount} STAT/Urgent, ${abnormal} abnormal result items (${tests.length} tests in catalog).`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'পেন্ডিং ল্যাব' : 'Pending', value: n(pending.length, isBn), tone: pending.length > 0 ? 'amber' : 'emerald' },
          { label: 'STAT / Urgent', value: n(statCount, isBn), tone: statCount > 0 ? 'rose' : 'neutral' },
          { label: isBn ? 'অস্বাভাবিক' : 'Abnormal', value: n(abnormal, isBn), tone: abnormal > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'ক্যাটালগ' : 'Catalog', value: n(tests.length, isBn), tone: 'sky' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'ল্যাব অর্ডার' : 'Lab Orders', items: cards }] : []),
    ],
    tablesRead: ['lab_orders', 'lab_order_items', 'lab_tests'],
    suggestedActions: [{ label: isBn ? 'ল্যাব খুলুন' : 'Open Lab Orders', actionType: 'navigate', target: '/lab' }],
  });
}

function handleSurgery(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const surgeries = s.surgeries ?? [];
  const theaters = s.operatingTheaters ?? [];
  const active = surgeries.filter((sg) => !['COMPLETED', 'CANCELLED'].includes(sg.status));
  const availOt = theaters.filter((ot) => ot.status === 'AVAILABLE').length;

  const cards: AiCardItem[] = (active.length > 0 ? active : surgeries).slice(0, 6).map((sg) => ({
    title: sg.procedureName,
    subtitle: sg.patient ? `${sg.patient.firstName} ${sg.patient.lastName} (${sg.patient.patientCode})` : 'Patient',
    meta: `${sg.theater?.name || 'OT'} · ${fmtShortTime(sg.scheduledAt, isBn)} · ${n(sg.durationMin || 90, isBn)} min`,
    badge: {
      label: sg.status,
      tone: sg.status === 'IN_PROGRESS' ? 'rose' : sg.status === 'COMPLETED' ? 'emerald' : 'sky',
    },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**সার্জারি ও ওটি শিডিউল:** ${n(active.length, isBn)}টি নির্ধারিত/চলমান অপারেশন, ${n(availOt, isBn)}/${n(theaters.length, isBn)}টি থিয়েটার খালি।`
      : `**Surgery & OT Schedule:** ${active.length} active/scheduled procedures, ${availOt}/${theaters.length} operating theaters available.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'চলমান/নির্ধারিত' : 'Scheduled', value: n(active.length, isBn), tone: 'sky' },
          { label: isBn ? 'খালি OT' : 'Free OTs', value: `${n(availOt, isBn)}/${n(theaters.length, isBn)}`, tone: availOt > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'সম্পন্ন' : 'Completed', value: n(surgeries.filter((x) => x.status === 'COMPLETED').length, isBn), tone: 'emerald' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'ওটি তালিকা' : 'OT Procedures', items: cards }] : []),
    ],
    tablesRead: ['surgeries', 'operating_theaters'],
    suggestedActions: [{ label: isBn ? 'সার্জারি খুলুন' : 'Open OT Schedule', actionType: 'navigate', target: '/surgery' }],
  });
}

function handleAmbulance(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const fleet = s.ambulances ?? [];
  const available = fleet.filter((a) => a.status === 'AVAILABLE').length;
  const dispatched = fleet.filter((a) => a.status === 'DISPATCHED').length;
  const vehicles = s.vehicles ?? [];

  const cards: AiCardItem[] = fleet.slice(0, 6).map((a) => ({
    title: `${a.plateNumber} (${a.vehicleType})`,
    subtitle: a.driverName || (isBn ? 'ড্রাইভার স্ট্যান্ডবাই' : 'Driver on standby'),
    badge: { label: a.status, tone: a.status === 'AVAILABLE' ? 'emerald' : a.status === 'DISPATCHED' ? 'amber' : 'rose' },
  }));

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**অ্যাম্বুলেন্স ও ফ্লিট:** ${n(available, isBn)}টি প্রস্তুত, ${n(dispatched, isBn)}টি ডিসপ্যাচড (মোট ${n(fleet.length, isBn)}টি অ্যাম্বুলেন্স ও ${n(vehicles.length, isBn)}টি সাধারণ যানবাহন)।`
      : `**Ambulance & Transport Fleet:** ${available} available, ${dispatched} dispatched (${fleet.length} ambulances, ${vehicles.length} support vehicles).`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'প্রস্তুত' : 'Available', value: n(available, isBn), tone: available > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'ডিসপ্যাচড' : 'Dispatched', value: n(dispatched, isBn), tone: dispatched > 0 ? 'amber' : 'neutral' },
          { label: isBn ? 'অন্যান্য গাড়ি' : 'Vehicles', value: n(vehicles.length, isBn), tone: 'sky' },
        ],
      },
      ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'অ্যাম্বুলেন্স তালিকা' : 'Fleet Status', items: cards }] : []),
    ],
    tablesRead: ['ambulances', 'vehicles'],
    suggestedActions: [{ label: isBn ? 'অ্যাম্বুলেন্স খুলুন' : 'Open Ambulance Fleet', actionType: 'navigate', target: '/ambulances' }],
  });
}

function handleWorkforce(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const q = query.toLowerCase();
  const emps = s.employees ?? [];
  const leaves = s.leaveRequests ?? [];
  const pendingLeaves = leaves.filter((l) => l.status === 'PENDING');
  const payrolls = s.payrolls ?? [];
  const totalNetPayroll = payrolls.reduce((sum, p) => sum + Number(p.netSalary || 0), 0);
  const openJobs = (s.recruitments ?? []).filter((r) => r.status !== 'CLOSED');
  const trainees = s.trainees ?? [];

  if (/(leave|holiday|ছুটি|chuti)/i.test(q)) {
    const cards: AiCardItem[] = (pendingLeaves.length > 0 ? pendingLeaves : leaves).slice(0, 6).map((l) => ({
      title: l.employee ? `${l.employee.firstName} ${l.employee.lastName}` : 'Staff',
      subtitle: `${l.leaveType} · ${fmtShortDate(l.startDate, isBn)} – ${fmtShortDate(l.endDate, isBn)} (${n(l.days, isBn)}d)`,
      meta: l.reason || l.employee?.department?.name,
      badge: { label: l.status, tone: l.status === 'PENDING' ? 'amber' : l.status === 'APPROVED' ? 'emerald' : 'rose' },
    }));
    return resultWithMeta(s, isLive, isBn, {
      content: isBn
        ? `**ছুটির আবেদন:** ${n(pendingLeaves.length, isBn)}টি অপেক্ষমান, ${n(leaves.filter((l) => l.status === 'APPROVED').length, isBn)}টি অনুমোদিত।`
        : `**Leave Requests:** ${pendingLeaves.length} pending approval, ${leaves.filter((l) => l.status === 'APPROVED').length} approved.`,
      blocks: [
        {
          type: 'metrics',
          items: [
            { label: isBn ? 'অপেক্ষমান' : 'Pending', value: n(pendingLeaves.length, isBn), tone: pendingLeaves.length > 0 ? 'amber' : 'emerald' },
            { label: isBn ? 'অনুমোদিত' : 'Approved', value: n(leaves.filter((l) => l.status === 'APPROVED').length, isBn), tone: 'emerald' },
          ],
        },
        ...(cards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'ছুটির তালিকা' : 'Leave Applications', items: cards }] : []),
      ],
      tablesRead: ['leave_requests', 'employees'],
      suggestedActions: [{ label: isBn ? 'ছুটির তালিকা খুলুন' : 'Open Leaves', actionType: 'navigate', target: '/leaves' }],
    });
  }

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**HR ও কর্মী সারসংক্ষেপ:** মোট ${n(emps.length, isBn)} জন কর্মী (${n(emps.filter((e) => e.isDoctor).length, isBn)} জন ডাক্তার), ${n(s.departments.length, isBn)}টি বিভাগ, ${n(pendingLeaves.length, isBn)}টি পেন্ডিং ছুটি, ${n(openJobs.length, isBn)}টি খোলা নিয়োগ, এবং ${n(trainees.length, isBn)} জন ট্রেইনি।`
      : `**HR & Workforce Summary:** ${emps.length} staff (${emps.filter((e) => e.isDoctor).length} doctors) across ${s.departments.length} departments, ${pendingLeaves.length} pending leaves, ${openJobs.length} open job requisitions, and ${trainees.length} trainees.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'মোট কর্মী' : 'Staff', value: n(emps.length, isBn), tone: 'sky' },
          { label: isBn ? 'পেন্ডিং ছুটি' : 'Leaves', value: n(pendingLeaves.length, isBn), tone: pendingLeaves.length > 0 ? 'amber' : 'emerald' },
          { label: isBn ? 'পেরোল' : 'Payroll Total', value: fmtMoney(totalNetPayroll, isBn), tone: 'emerald' },
          { label: isBn ? 'খোলা পদ' : 'Open Jobs', value: n(openJobs.length, isBn), tone: 'neutral' },
        ],
      },
    ],
    tablesRead: ['employees', 'departments', 'leave_requests', 'payrolls', 'recruitments', 'trainees'],
    suggestedActions: [
      { label: isBn ? 'কর্মী ডিরেক্টরি' : 'Open Employees', actionType: 'navigate', target: '/employees' },
      { label: isBn ? 'পেরোল দেখুন' : 'Open Payroll', actionType: 'navigate', target: '/payroll' },
    ],
  });
}

function handleSpecialty(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const q = query.toLowerCase();
  if (/(blood|donor|crossmatch|রক্ত|ব্লাড)/i.test(q)) {
    const units = s.bloodUnits ?? [];
    const avail = units.filter((u) => u.status === 'AVAILABLE');
    const byGroup = new Map<string, number>();
    for (const u of avail) byGroup.set(u.bloodGroup, (byGroup.get(u.bloodGroup) || 0) + 1);
    const groupCards: AiCardItem[] = Array.from(byGroup.entries()).map(([bg, cnt]) => ({
      title: `${bg}`,
      subtitle: `${n(cnt, isBn)} ${isBn ? 'ব্যাগ উপলব্ধ' : 'bag(s) available'}`,
      badge: { label: cnt >= 2 ? 'OK' : 'LOW', tone: cnt >= 2 ? 'emerald' : 'amber' },
    }));
    return resultWithMeta(s, isLive, isBn, {
      content: isBn
        ? `**ব্লাড ব্যাংক:** ${n(avail.length, isBn)}টি রক্তের ইউনিট প্রস্তুত (মোট ${n(units.length, isBn)}টি), ${n((s.bloodDonors ?? []).length, isBn)} জন নিবন্ধিত দাতা।`
        : `**Blood Bank:** ${avail.length} available blood units (${units.length} total), ${(s.bloodDonors ?? []).length} registered donors.`,
      blocks: [
        {
          type: 'metrics',
          items: [
            { label: isBn ? 'প্রস্তুত ব্যাগ' : 'Available', value: n(avail.length, isBn), tone: avail.length > 0 ? 'emerald' : 'rose' },
            { label: isBn ? 'দাতা' : 'Donors', value: n((s.bloodDonors ?? []).length, isBn), tone: 'sky' },
            { label: isBn ? 'ক্রসম্যাচ' : 'Crossmatch', value: n((s.crossmatches ?? []).length, isBn), tone: 'neutral' },
          ],
        },
        ...(groupCards.length > 0 ? [{ type: 'list' as const, title: isBn ? 'গ্রুপ অনুযায়ী মজুদ' : 'Stock by Blood Group', items: groupCards.slice(0, 8) }] : []),
      ],
      tablesRead: ['blood_units', 'blood_donors', 'crossmatches'],
      suggestedActions: [{ label: isBn ? 'ব্লাড ব্যাংক খুলুন' : 'Open Blood Bank', actionType: 'navigate', target: '/blood-bank' }],
    });
  }

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**বিশেষায়িত ক্লিনিক্যাল ইউনিট:** ICU রেকর্ড ${n(s.icuRecords.length, isBn)}টি · ডায়ালাইসিস ${n(s.dialysisSessions.length, isBn)}টি · কেমো ${n(s.chemoProtocols.length, isBn)}টি · কার্ডিওলজি ${n(s.cardiologyStudies.length, isBn)}টি · এন্ডোস্কোপি ${n(s.endoscopyProcedures.length, isBn)}টি · ব্লাড ইউনিট ${n(s.bloodUnits.length, isBn)}টি।`
      : `**Specialty Clinical Units:** ${s.icuRecords.length} ICU records · ${s.dialysisSessions.length} Dialysis · ${s.chemoProtocols.length} Chemo · ${s.cardiologyStudies.length} Cardiology · ${s.endoscopyProcedures.length} Endoscopy · ${s.bloodUnits.length} Blood units.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: 'ICU', value: n(s.icuRecords.length, isBn), tone: 'rose' },
          { label: isBn ? 'ডায়ালাইসিস' : 'Dialysis', value: n(s.dialysisSessions.length, isBn), tone: 'sky' },
          { label: isBn ? 'কার্ডিওলজি' : 'Cardiology', value: n(s.cardiologyStudies.length, isBn), tone: 'amber' },
          { label: isBn ? 'মাতৃসদন' : 'Maternity', value: n(s.pregnancyRecords.length, isBn), tone: 'emerald' },
        ],
      },
    ],
    tablesRead: ['icu_records', 'dialysis_sessions', 'chemo_protocols', 'cardiology_studies', 'pregnancy_records', 'blood_units'],
    suggestedActions: [
      { label: 'ICU & Critical Care', actionType: 'navigate', target: '/icu' },
      { label: isBn ? 'ব্লাড ব্যাংক' : 'Blood Bank', actionType: 'navigate', target: '/blood-bank' },
    ],
  });
}

function handleOperationsAndQuality(s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const openWo = (s.facilityWorkOrders ?? []).filter((w) => w.status !== 'CLOSED' && w.status !== 'COMPLETED').length;
  const openCapas = (s.capas ?? []).filter((c) => c.status !== 'CLOSED').length;
  const openGrievances = (s.grievances ?? []).filter((g) => g.status !== 'CLOSED' && g.status !== 'RESOLVED').length;
  const freeParking = (s.parkingSlots ?? []).filter((p) => p.status === 'FREE').length;
  const lowLinen = (s.linenInventory ?? []).filter((l) => l.inStock < l.parLevel).length;
  const mortOcc = (s.mortuary ?? []).filter((m) => m.status === 'OCCUPIED').length;

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**অপারেশন ও কোয়ালিটি অবস্থা:** খোলা ফ্যাসিলিটি ওয়ার্ক অর্ডার ${n(openWo, isBn)}টি · ওপেন CAPA ${n(openCapas, isBn)}টি · ওপেন অভিযোগ ${n(openGrievances, isBn)}টি · ফ্রি পার্কিং ${n(freeParking, isBn)}/${n(s.parkingSlots.length, isBn)} · লিনেন কম ${n(lowLinen, isBn)}টি · মর্চুয়ারি ভর্তি ${n(mortOcc, isBn)}টি।`
      : `**Operations & Quality Snapshot:** ${openWo} open facility work orders · ${openCapas} open CAPAs · ${openGrievances} open grievances · ${freeParking}/${s.parkingSlots.length} free parking slots · ${lowLinen} linen items below par · ${mortOcc} occupied mortuary compartments.`,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'ওয়ার্ক অর্ডার' : 'Work Orders', value: n(openWo, isBn), tone: openWo > 0 ? 'amber' : 'emerald' },
          { label: 'CAPAs', value: n(openCapas, isBn), tone: openCapas > 0 ? 'rose' : 'emerald' },
          { label: isBn ? 'অভিযোগ' : 'Grievances', value: n(openGrievances, isBn), tone: openGrievances > 0 ? 'amber' : 'emerald' },
          { label: isBn ? 'ফ্রি পার্কিং' : 'Free Parking', value: n(freeParking, isBn), tone: 'sky' },
        ],
      },
    ],
    tablesRead: ['facility_work_orders', 'capas', 'grievances', 'parking_slots', 'linen_inventory', 'mortuary', 'quality_indicators'],
    suggestedActions: [
      { label: isBn ? 'কোয়ালিটি ও অ্যাক্রেডিটেশন' : 'Open Quality', actionType: 'navigate', target: '/quality' },
      { label: isBn ? 'ফ্যাসিলিটি' : 'Open Facility', actionType: 'navigate', target: '/facility' },
    ],
  });
}

function handleCrossTableSearch(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult | null {
  const token = query
    .toLowerCase()
    .replace(/\b(search|find|show|where|what|is|the|for|me|about|in|of|a|an|khujo|dekhao|সম্পর্কে|দেখাও|খুঁজুন)\b/gi, '')
    .trim();
  if (token.length < 3) return null;

  const hits: AiCardItem[] = [];
  const match = (text: string) => text.toLowerCase().includes(token);

  for (const p of s.patients ?? []) {
    if (match(`${p.firstName} ${p.lastName} ${p.patientCode} ${p.phone || ''}`)) {
      hits.push({ title: `${p.firstName} ${p.lastName} (${p.patientCode})`, subtitle: `Patient · ${p.bloodGroup || 'Unknown'} · ${p.currentBed || 'OPD'}`, badge: { label: 'Patient', tone: 'sky' } });
    }
    if (hits.length >= 8) break;
  }
  for (const e of s.employees ?? []) {
    if (match(`${e.firstName} ${e.lastName} ${e.employeeCode} ${e.designation} ${e.specialization || ''}`)) {
      const full = `${e.firstName} ${e.lastName}`.trim();
      hits.push({ title: e.isDoctor ? `Dr. ${full}` : full, subtitle: `${e.specialization || e.designation} · ${e.department?.name || ''}`, badge: { label: e.isDoctor ? 'Doctor' : 'Staff', tone: 'emerald' } });
    }
    if (hits.length >= 8) break;
  }
  for (const m of s.medicines ?? []) {
    if (match(`${m.name} ${m.genericName} ${m.code} ${m.category || ''}`)) {
      const qty = (m.batches ?? []).reduce((acc: number, b: any) => acc + Number(b.quantity || 0), 0);
      hits.push({ title: `${m.name} ${m.strength || ''}`.trim(), subtitle: `${m.genericName} · ${fmtMoney(Number(m.unitPrice || 0), isBn)}`, badge: { label: `${n(qty, isBn)} qty`, tone: qty > m.reorderLevel ? 'emerald' : 'amber' } });
    }
    if (hits.length >= 8) break;
  }
  for (const lt of s.labTests ?? []) {
    if (match(`${lt.name} ${lt.code} ${lt.category}`)) {
      hits.push({ title: `${lt.name} (${lt.code})`, subtitle: `Lab Test · ${lt.category} · ${fmtMoney(Number(lt.price || 0), isBn)}`, badge: { label: 'Lab', tone: 'neutral' } });
    }
    if (hits.length >= 8) break;
  }
  for (const hp of s.healthPackages ?? []) {
    if (match(`${hp.name} ${hp.description || ''}`)) {
      hits.push({ title: hp.name, subtitle: `Health Package · ${fmtMoney(Number(hp.price || 0), isBn)}`, badge: { label: 'Package', tone: 'emerald' } });
    }
    if (hits.length >= 8) break;
  }
  for (const d of s.departments ?? []) {
    if (match(`${d.name} ${d.code} ${d.description || ''}`)) {
      hits.push({ title: d.name, subtitle: `Department · ${d.code} · Budget ${fmtMoney(Number(d.budget || 0), isBn)}`, badge: { label: 'Dept', tone: 'sky' } });
    }
    if (hits.length >= 8) break;
  }
  for (const an of s.announcements ?? []) {
    if (match(`${an.title} ${an.body}`)) {
      hits.push({ title: an.title, subtitle: an.body.slice(0, 90), badge: { label: 'Notice', tone: 'amber' } });
    }
    if (hits.length >= 8) break;
  }

  if (hits.length === 0) return null;

  return resultWithMeta(s, isLive, isBn, {
    content: isBn
      ? `**"${token}"** সম্পর্কিত **${n(hits.length, isBn)}টি** রেকর্ড সম্পূর্ণ ডাটাবেসে পাওয়া গেছে:`
      : `Found **${hits.length} matching records** for **"${token}"** across your hospital database:`,
    blocks: [{ type: 'list', title: isBn ? 'ডাটাবেস অনুসন্ধান ফলাফল' : 'Cross-Table Matches', items: hits }],
    tablesRead: ['patients', 'employees', 'medicines', 'lab_tests', 'health_packages', 'departments', 'announcements'],
    suggestedActions: [{ label: isBn ? 'ড্যাশবোর্ড খুলুন' : 'Open Dashboard', actionType: 'navigate', target: '/' }],
  });
}

function handleOverview(query: string, s: AiOfflineSnapshot, isLive: boolean, isBn: boolean): AiQueryResult {
  const allBeds = (s.wards ?? []).flatMap((w) => w.beds ?? []);
  const freeBeds = allBeds.filter((b) => b.status === 'AVAILABLE').length;
  const activeEr = (s.emergencyCases ?? []).filter((c) => ['WAITING', 'TRIAGED', 'IN_TREATMENT'].includes(c.status));
  const redEr = activeEr.filter((c) => c.triageLevel === 'RED').length;
  const activeDocs = (s.employees ?? []).filter((e) => e.isDoctor && e.status === 'ACTIVE').length;
  const pendingLabs = (s.labOrders ?? []).filter((l) => !['COMPLETED', 'VERIFIED'].includes(l.status)).length;
  const lowMeds = (s.medicines ?? []).filter((m) => (m.batches ?? []).reduce((a: number, b: any) => a + Number(b.quantity || 0), 0) <= Number(m.reorderLevel || 0)).length;
  const dueInvoices = (s.invoices ?? []).filter((i) => ['UNPAID', 'PARTIAL', 'OVERDUE'].includes(i.status));
  const totalDue = dueInvoices.reduce((acc, i) => acc + Math.max(0, Number(i.totalAmount || 0) - Number(i.paidAmount || 0)), 0);

  const isGreeting = /^(hi|hello|hey|assalamu|salam|হ্যালো|হাই|সালাম)/i.test(query.trim());
  const modeLabel = isLive
    ? isBn ? 'লাইভ ডাটাবেস সিঙ্কড' : 'Synced Live DB'
    : isBn ? 'সম্পূর্ণ অফলাইন মোড' : 'Full Offline Mode';

  const headline = isGreeting
    ? isBn
      ? `আসসালামু আলাইকুম! **এভারকেয়ার AI (${modeLabel})** — **${n(s.meta.totalRecords, isBn)}টি** রেকর্ড ইনডেক্স করা আছে (${n(s.meta.tablesIndexed, isBn)}টি টেবিল)। খালি বেড: ${n(freeBeds, isBn)}, সক্রিয় ER: ${n(activeEr.length, isBn)}, অ্যাক্টিভ ডাক্তার: ${n(activeDocs, isBn)}।`
      : `Welcome! **Evercare AI (${modeLabel})** — **${s.meta.totalRecords.toLocaleString()} records** indexed across **${s.meta.tablesIndexed} tables**. Free beds: ${freeBeds}, active ER: ${activeEr.length}${redEr > 0 ? ` (${redEr} RED)` : ''}, active doctors: ${activeDocs}.`
    : isBn
      ? `**সম্পূর্ণ হাসপাতাল সারসংক্ষেপ (${modeLabel}):** ${n(freeBeds, isBn)}/${n(allBeds.length, isBn)} খালি বেড · ${n(activeEr.length, isBn)} সক্রিয় ER · ${n(pendingLabs, isBn)} পেন্ডিং ল্যাব · ${n(lowMeds, isBn)} কম স্টক ওষুধ · বকেয়া ${fmtMoney(totalDue, isBn)}।`
      : `**Complete Hospital Pulse (${modeLabel}):** ${freeBeds}/${allBeds.length} free beds · ${activeEr.length} active ER · ${pendingLabs} pending labs · ${lowMeds} low-stock medicines · ${fmtMoney(totalDue, isBn)} due.`;

  return resultWithMeta(s, isLive, isBn, {
    content: headline,
    blocks: [
      {
        type: 'metrics',
        items: [
          { label: isBn ? 'খালি বেড' : 'Free Beds', value: `${n(freeBeds, isBn)}/${n(allBeds.length, isBn)}`, tone: freeBeds > 0 ? 'emerald' : 'rose' },
          { label: isBn ? 'সক্রিয় ER' : 'Active ER', value: n(activeEr.length, isBn), tone: redEr > 0 ? 'rose' : 'amber' },
          { label: isBn ? 'পেন্ডিং ল্যাব' : 'Pending Labs', value: n(pendingLabs, isBn), tone: pendingLabs > 0 ? 'amber' : 'emerald' },
          { label: isBn ? 'বকেয়া বিল' : 'Total Due', value: fmtMoney(totalDue, isBn), tone: totalDue > 0 ? 'rose' : 'emerald' },
        ],
      },
    ],
    tablesRead: ['wards', 'beds', 'emergency_cases', 'employees', 'lab_orders', 'medicines', 'invoices'],
    suggestedActions: [
      { label: isBn ? 'খালি বেড' : 'Free beds by ward', actionType: 'prompt', target: isBn ? 'কোন ওয়ার্ডে কত বেড খালি?' : 'Free beds by ward' },
      { label: isBn ? 'আজকের ডাক্তার' : 'Doctors today', actionType: 'prompt', target: isBn ? 'আজকে কোন ডাক্তার আছেন?' : 'Which doctors are available today?' },
      { label: isBn ? 'কম স্টক ওষুধ' : 'Low stock medicines', actionType: 'prompt', target: isBn ? 'কম স্টকের ওষুধ দেখাও' : 'Show low stock medicines' },
      { label: isBn ? 'ব্লাড ব্যাংক' : 'Blood bank stock', actionType: 'prompt', target: isBn ? 'ব্লাড ব্যাংক মজুদ' : 'Blood bank stock' },
    ],
  });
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

  const { snap, isLive } = await resolveSnapshot();
  if (!snap) {
    return emptySnapshotFallback(isBn);
  }

  // Intent routing across ALL hospital modules (EN, BN, Banglish)
  if (/(hotline|address|location|hours|visiting|contact|license|branch|হটলাইন|ঠিকানা|সময়|শাখা)/i.test(q)) {
    return handleHospitalInfo(snap, isLive, isBn);
  }
  if (/(bed|ward|icu|cabin|census|khali|বেড|ওয়ার্ড|আইসিইউ|খালি|সিট)/i.test(q) && !/(patient|রোগী|bill|বিল)/i.test(q)) {
    return handleBeds(query, snap, isLive, isBn);
  }
  if (
    /(doctor|\bdr\.?\b|\bdoc\b|cardiologist|neurologist|surgeon|pediatrician|gynecologist|orthopedic|schedule|slot|appointment|book|ডাক্তার|চিকিৎসক|কার্ডিওলজিস্ট|বসবেন|শিডিউল|স্লট|অ্যাপয়েন্টমেন্ট|bosben|kalke|mongolbar|robibar|sombar|budhbar|brihospotibar|shukrobar|shonibar)/i.test(
      q,
    )
  ) {
    return handleDoctors(query, snap, isLive, isBn);
  }
  if (/(emergency|\ber\b|triage|trauma|acuity|ইমার্জেন্সি|জরুরি|ট্রায়াজ)/i.test(q)) {
    return handleEmergency(snap, isLive, isBn);
  }
  if (/(blood|donor|crossmatch|dialysis|chemo|oncology|maternity|pregnancy|dental|eye|ophthal|physio|diet|endoscopy|cardiology|রক্ত|ব্লাড|ডায়ালাইসিস|কেমো|মাতৃ)/i.test(q)) {
    return handleSpecialty(query, snap, isLive, isBn);
  }
  if (/(bill|invoice|due|unpaid|overdue|payment|revenue|collection|insurance|claim|refund|budget|tax|asset|টাকা|বিল|বকেয়া|বাকি|আয়|ইন্স্যুরেন্স|baki|taka)/i.test(q)) {
    return handleBilling(snap, isLive, isBn);
  }
  if (/(pharmacy|medicine|drug|stock|expir|fefo|reorder|supplier|ওষুধ|ফার্মেসি|স্টক|মেয়াদ|oshudh)/i.test(q)) {
    return handlePharmacy(query, snap, isLive, isBn);
  }
  if (/(radiology|xray|x-ray|\bmri\b|\bct\b|ultrasound|pacs|scan|রেডিওলজি|এক্স-রে|সিটি|এমআরআই)/i.test(q)) {
    return handleDiagnostics(true, snap, isLive, isBn);
  }
  if (/(lab|test|cbc|specimen|pathology|qc|ল্যাব|পরীক্ষা)/i.test(q)) {
    return handleDiagnostics(false, snap, isLive, isBn);
  }
  if (/(surgery|\bot\b|operation|theater|theatre|সার্জারি|অপারেশন|ওটি)/i.test(q)) {
    return handleSurgery(snap, isLive, isBn);
  }
  if (/(ambulance|fleet|dispatch|vehicle|transport|অ্যাম্বুলেন্স|গাড়ি)/i.test(q)) {
    return handleAmbulance(snap, isLive, isBn);
  }
  if (/(leave|holiday|payroll|salary|staff|employee|hr|recruit|job|trainee|training|shift|attendance|ছুটি|বেতন|কর্মী|স্টাফ|chuti)/i.test(q)) {
    return handleWorkforce(query, snap, isLive, isBn);
  }
  if (/(quality|capa|audit|incident|grievance|feedback|nps|facility|work order|cssd|infection|biomedical|mortuary|linen|housekeeping|parking|cafeteria|visitor|কোয়ালিটি|অভিযোগ|পার্কিং|মর্চুয়ারি)/i.test(q)) {
    return handleOperationsAndQuality(snap, isLive, isBn);
  }
  if (/(patient|\bmrn\b|pat-|vital|news2|sofa|allerg|admitted|inpatient|blood group|রোগী|ভাইটাল|অ্যালার্জি|ভর্তি|rogi)/i.test(q)) {
    return handlePatients(query, snap, isLive, isBn);
  }

  // Try cross-table full-text search across ALL indexed hospital records before falling back to overview
  const cross = handleCrossTableSearch(query, snap, isLive, isBn);
  if (cross) return cross;

  return handleOverview(query, snap, isLive, isBn);
}
