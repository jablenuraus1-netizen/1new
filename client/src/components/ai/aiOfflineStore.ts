import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../store/auth.store';

export interface AiOfflineSnapshot {
  meta: {
    syncedAt: string;
    version: number;
    tablesIndexed: number;
    totalRecords: number;
    tableCounts: Record<string, number>;
    dbTotals?: Record<string, number>;
    hospitalProfile?: any | null;
  };
  departments: any[];
  employees: any[];
  wards: any[];
  patients: any[];
  admissions: any[];
  appointments: any[];
  emergencyCases: any[];
  ambulances: any[];
  operatingTheaters: any[];
  surgeries: any[];
  prescriptions: any[];
  medicalRecords: any[];
  diagnoses: any[];
  labTests: any[];
  labOrders: any[];
  radiologyOrders: any[];
  qcSamples: any[];
  medicines: any[];
  suppliers: any[];
  purchaseOrders: any[];
  stockMovements: any[];
  invoices: any[];
  payments: any[];
  refunds: any[];
  insuranceProviders: any[];
  insuranceClaims: any[];
  payerContracts: any[];
  fixedAssets: any[];
  budgets: any[];
  taxFilings: any[];
  leaveRequests: any[];
  shifts: any[];
  attendances: any[];
  payrolls: any[];
  recruitments: any[];
  trainingRecords: any[];
  credentials: any[];
  privileges: any[];
  trainees: any[];
  icuRecords: any[];
  ventilatorLogs: any[];
  dialysisSessions: any[];
  chemoProtocols: any[];
  pregnancyRecords: any[];
  toothCharts: any[];
  eyeRecords: any[];
  physioSessions: any[];
  dietOrders: any[];
  bloodDonors: any[];
  bloodUnits: any[];
  crossmatches: any[];
  endoscopyProcedures: any[];
  cardiologyStudies: any[];
  nursingCarePlans: any[];
  marRecords: any[];
  cssdCycles: any[];
  instrumentSets: any[];
  infectionSurveillance: any[];
  biomedicalAssets: any[];
  drgCodes: any[];
  mortuary: any[];
  housekeepingTasks: any[];
  linenInventory: any[];
  visitorLogs: any[];
  facilityWorkOrders: any[];
  vehicles: any[];
  cafeteriaMenu: any[];
  parkingSlots: any[];
  queues: any[];
  qualityIndicators: any[];
  qualityAudits: any[];
  capas: any[];
  incidents: any[];
  grievances: any[];
  feedbacks: any[];
  clinicalAudits: any[];
  consents: any[];
  integrationEndpoints: any[];
  hl7Messages: any[];
  fhirResources: any[];
  mpiMatches: any[];
  deviceFeeds: any[];
  leads: any[];
  referrals: any[];
  campaigns: any[];
  healthPackages: any[];
  announcements: any[];
  branches: any[];
  backupLogs: any[];
  disasterDrills: any[];
  hrDocuments: any[];
}

export interface AiOfflineStatus {
  isOnline: boolean;
  isSyncing: boolean;
  hasSnapshot: boolean;
  lastSyncedAt: string | null;
  tablesIndexed: number;
  totalRecords: number;
  lastError: string | null;
}

const DB_NAME = 'evercare_ai_offline_db';
const STORE_NAME = 'snapshots';
const RECORD_KEY = 'full_hms_snapshot_v2';
const LS_META_KEY = 'evercare_ai_snapshot_meta_v2';
const LS_FALLBACK_KEY = 'evercare_ai_snapshot_fallback_v2';
const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000;

let memorySnapshot: AiOfflineSnapshot | null = null;
let hydratingPromise: Promise<AiOfflineSnapshot | null> | null = null;
let syncPromise: Promise<AiOfflineSnapshot | null> | null = null;
let listenersBound = false;
let periodicTimer: number | null = null;

let status: AiOfflineStatus = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  hasSnapshot: false,
  lastSyncedAt: null,
  tablesIndexed: 0,
  totalRecords: 0,
  lastError: null,
};

const listeners = new Set<(s: AiOfflineStatus) => void>();

// Restore lightweight metadata synchronously so UI badge never flashes empty
try {
  const rawMeta = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_META_KEY) : null;
  if (rawMeta) {
    const parsed = JSON.parse(rawMeta);
    status = {
      ...status,
      hasSnapshot: true,
      lastSyncedAt: parsed.syncedAt ?? null,
      tablesIndexed: parsed.tablesIndexed ?? 0,
      totalRecords: parsed.totalRecords ?? 0,
    };
  }
} catch {
  // ignore
}

function emitStatus() {
  const snap = { ...status };
  listeners.forEach((cb) => {
    try {
      cb(snap);
    } catch {
      // ignore subscriber errors
    }
  });
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbWrite(snapshot: AiOfflineSnapshot): Promise<boolean> {
  const db = await openIdb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot, RECORD_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbRead(): Promise<AiOfflineSnapshot | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve((req.result as AiOfflineSnapshot) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbDelete(): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function updateMetaFromSnapshot(snapshot: AiOfflineSnapshot) {
  status = {
    ...status,
    hasSnapshot: true,
    lastSyncedAt: snapshot.meta.syncedAt,
    tablesIndexed: snapshot.meta.tablesIndexed,
    totalRecords: snapshot.meta.totalRecords,
    lastError: null,
  };
  try {
    localStorage.setItem(
      LS_META_KEY,
      JSON.stringify({
        syncedAt: snapshot.meta.syncedAt,
        tablesIndexed: snapshot.meta.tablesIndexed,
        totalRecords: snapshot.meta.totalRecords,
      }),
    );
  } catch {
    // ignore
  }
}

export async function loadCachedSnapshot(): Promise<AiOfflineSnapshot | null> {
  if (memorySnapshot) return memorySnapshot;
  if (hydratingPromise) return hydratingPromise;

  hydratingPromise = (async () => {
    const fromIdb = await idbRead();
    if (fromIdb && fromIdb.meta) {
      memorySnapshot = fromIdb;
      updateMetaFromSnapshot(fromIdb);
      emitStatus();
      return fromIdb;
    }
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AiOfflineSnapshot;
        if (parsed?.meta) {
          memorySnapshot = parsed;
          updateMetaFromSnapshot(parsed);
          emitStatus();
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  })().finally(() => {
    hydratingPromise = null;
  });

  return hydratingPromise;
}

export function getCachedSnapshotSync(): AiOfflineSnapshot | null {
  return memorySnapshot;
}

export function getAiOfflineStatus(): AiOfflineStatus {
  return { ...status };
}

export function subscribeAiOfflineStatus(cb: (s: AiOfflineStatus) => void): () => void {
  listeners.add(cb);
  cb({ ...status });
  bindGlobalListeners();
  return () => {
    listeners.delete(cb);
  };
}

function bindGlobalListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;

  window.addEventListener('online', () => {
    status = { ...status, isOnline: true, lastError: null };
    emitStatus();
    if (useAuthStore.getState().accessToken) {
      void syncAiDatabaseSnapshot(true);
    }
  });

  window.addEventListener('offline', () => {
    status = { ...status, isOnline: false };
    emitStatus();
  });

  if (periodicTimer === null) {
    periodicTimer = window.setInterval(() => {
      if (navigator.onLine && useAuthStore.getState().accessToken && document.visibilityState === 'visible') {
        void syncAiDatabaseSnapshot(false);
      }
    }, AUTO_SYNC_INTERVAL_MS);
  }
}

export async function syncAiDatabaseSnapshot(force = false): Promise<AiOfflineSnapshot | null> {
  bindGlobalListeners();

  // If offline, return cached snapshot immediately
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    status = { ...status, isOnline: false, isSyncing: false };
    emitStatus();
    return loadCachedSnapshot();
  }

  // Require auth token for backend snapshot
  if (!useAuthStore.getState().accessToken) {
    return loadCachedSnapshot();
  }

  // Avoid redundant frequent syncs unless forced
  if (!force && memorySnapshot?.meta?.syncedAt) {
    const ageMs = Date.now() - new Date(memorySnapshot.meta.syncedAt).getTime();
    if (ageMs < 60_000) return memorySnapshot;
  }

  if (syncPromise) return syncPromise;

  status = { ...status, isSyncing: true, lastError: null };
  emitStatus();

  syncPromise = (async () => {
    try {
      const snap = await apiFetch<AiOfflineSnapshot>('/ai/snapshot');
      if (snap && snap.meta) {
        memorySnapshot = snap;
        const wroteIdb = await idbWrite(snap);
        if (!wroteIdb) {
          try {
            localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(snap));
          } catch {
            // quota exceeded — keep in memory
          }
        }
        status = { ...status, isOnline: true, isSyncing: false };
        updateMetaFromSnapshot(snap);
        emitStatus();
        return snap;
      }
      throw new Error('Empty snapshot received');
    } catch (err: any) {
      const fallback = await loadCachedSnapshot();
      const msg = err?.message || 'Unable to sync database snapshot';
      const likelyOffline =
        typeof navigator !== 'undefined' && (!navigator.onLine || /failed to fetch|network/i.test(msg));
      status = {
        ...status,
        isOnline: likelyOffline ? false : status.isOnline,
        isSyncing: false,
        lastError: msg,
      };
      emitStatus();
      return fallback;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
}

export async function clearAiOfflineSnapshot(): Promise<void> {
  memorySnapshot = null;
  await idbDelete();
  try {
    localStorage.removeItem(LS_META_KEY);
    localStorage.removeItem(LS_FALLBACK_KEY);
  } catch {
    // ignore
  }
  status = {
    ...status,
    hasSnapshot: false,
    lastSyncedAt: null,
    tablesIndexed: 0,
    totalRecords: 0,
    lastError: null,
  };
  emitStatus();
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildCsvFromSnapshot(s: AiOfflineSnapshot): string {
  const header = ['Category', 'EntityCode', 'Title', 'Status', 'SecondaryStatus', 'Details', 'Timestamp'];
  const lines: string[] = [header.join(',')];
  const ts = s.meta.syncedAt;
  const push = (cat: string, code: string, title: string, st: string, sec: string, details: string, t = ts) => {
    lines.push([cat, code, title, st, sec, details, t].map(escapeCsvCell).join(','));
  };

  if (s.meta.hospitalProfile) {
    const hp = s.meta.hospitalProfile;
    push('HospitalProfile', hp.licenseNo || 'HMS', hp.hospitalNameEn || 'Evercare', 'ACTIVE', hp.city || '', `${hp.address || ''} | Emergency: ${hp.emergencyHotline || ''}`);
  }
  for (const d of s.departments ?? []) {
    push('Department', d.code, d.name, d.isActive ? 'ACTIVE' : 'INACTIVE', `Budget: ${d.budget}`, d.description || '');
  }
  for (const w of s.wards ?? []) {
    for (const b of w.beds ?? []) {
      push('Bed', b.bedNumber, `${w.name} - Bed ${b.bedNumber}`, b.status, w.wardType, `Floor: ${w.floor}, Rate: ${b.dailyRate || w.dailyRate} BDT`);
    }
  }
  for (const e of s.employees ?? []) {
    const full = `${e.firstName} ${e.lastName}`.trim();
    const title = e.isDoctor && !/^dr\.?\s/i.test(full) ? `Dr. ${full}` : full;
    push(e.isDoctor ? 'Doctor' : 'Staff', e.employeeCode, title, e.status, e.specialization || e.designation, `Dept: ${e.department?.name || 'General'}, Fee: ${e.consultationFee ?? 0} BDT`);
  }
  for (const p of s.patients ?? []) {
    push('Patient', p.patientCode, `${p.firstName} ${p.lastName}`, p.isAdmitted ? 'ADMITTED' : 'ACTIVE', p.bloodGroup || 'Unknown', `${p.gender} | Bed: ${p.currentBed || 'OPD'}`);
  }
  for (const c of s.emergencyCases ?? []) {
    push('EmergencyCase', String(c.id || '').slice(0, 8), c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : c.patientName, c.status, c.triageLevel, c.chiefComplaint || '', c.arrivedAt || ts);
  }
  for (const m of s.medicines ?? []) {
    const stock = (m.batches ?? []).reduce((sum: number, b: any) => sum + Number(b.quantity || 0), 0);
    push('PharmacyMedicine', m.code, `${m.name} ${m.strength || ''}`.trim(), stock > m.reorderLevel ? 'IN_STOCK' : stock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK', m.category || '', `Stock: ${stock}, Reorder: ${m.reorderLevel}, Price: ${m.unitPrice} BDT`);
  }
  for (const inv of s.invoices ?? []) {
    const due = Math.max(0, Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0));
    push('Invoice', inv.invoiceCode, inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName}` : 'Patient', inv.status, `Total: ${inv.totalAmount} BDT`, `Paid: ${inv.paidAmount} BDT, Due: ${due} BDT`, inv.createdAt || ts);
  }
  for (const a of s.appointments ?? []) {
    push('Appointment', String(a.id || '').slice(0, 8), a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : 'Patient', a.status, a.visitType, a.doctor ? `Dr. ${a.doctor.firstName} ${a.doctor.lastName}` : '', a.scheduledAt || ts);
  }
  for (const sg of s.surgeries ?? []) {
    push('Surgery', String(sg.id || '').slice(0, 8), sg.procedureName, sg.status, sg.theater?.name || 'OT', sg.patient ? `${sg.patient.firstName} ${sg.patient.lastName}` : '', sg.scheduledAt || ts);
  }
  for (const lo of s.labOrders ?? []) {
    push('LabOrder', lo.orderCode, lo.patient ? `${lo.patient.firstName} ${lo.patient.lastName}` : 'Patient', lo.status, lo.priority, `Tests: ${(lo.items ?? []).length}`, lo.orderedAt || ts);
  }
  for (const ro of s.radiologyOrders ?? []) {
    push('RadiologyOrder', String(ro.id || '').slice(0, 8), ro.studyName, ro.status, ro.modality, ro.patient ? `${ro.patient.firstName} ${ro.patient.lastName}` : '', ro.createdAt || ts);
  }
  for (const am of s.ambulances ?? []) {
    push('Ambulance', am.plateNumber, `${am.plateNumber} (${am.vehicleType})`, am.status, am.vehicleType, `Driver: ${am.driverName || 'Standby'}`);
  }
  for (const bu of s.bloodUnits ?? []) {
    push('BloodUnit', bu.bagCode, `${bu.bloodGroup} ${bu.component}`, bu.status, bu.bloodGroup, `Expiry: ${String(bu.expiryDate || '').slice(0, 10)}`);
  }
  for (const qi of s.qualityIndicators ?? []) {
    push('QualityIndicator', String(qi.id || '').slice(0, 8), qi.name, qi.actual >= qi.target ? 'ON_TARGET' : 'BELOW_TARGET', qi.period, `Actual: ${qi.actual}${qi.unit}, Target: ${qi.target}${qi.unit}`);
  }
  return lines.join('\n');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Downloads the complete AI knowledge CSV using authenticated fetch online,
 * or generates it directly from the cached offline snapshot when offline (zero window.open!).
 */
export async function downloadCompleteDatasetCsv(): Promise<'live' | 'offline'> {
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `evercare-hms-complete-ai-dataset-${dateTag}.csv`;
  const token = useAuthStore.getState().accessToken;

  if (typeof navigator !== 'undefined' && navigator.onLine && token) {
    try {
      const res = await fetch('/api/ai/dataset.csv', {
        credentials: 'include',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const blob = await res.blob();
        triggerBlobDownload(blob, filename);
        return 'live';
      }
    } catch {
      // fall through to offline snapshot CSV
    }
  }

  const snap = await loadCachedSnapshot();
  if (!snap) {
    throw new Error('No offline snapshot available yet. Connect once to sync the database.');
  }
  const csv = buildCsvFromSnapshot(snap);
  triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
  return 'offline';
}
