# Evercare HMS — Full UI & Scrolling Audit

Generated: 2026-12-25T23:48:06.579Z  
Target URL: `http://127.0.0.1:3000`  
Browser: Chromium Headless Shell (`playwright-core`)  
Design System: Clinical Slate / Hospital Teal (Light & Dark modes preserved)

## Executive Summary

- **Total routes discovered:** 95 (93 authenticated routes + 2 public auth routes)
- **Authenticated modules audited in Chromium:** 93/93 (**0 defects**)
- **Rendered tables audited:** 87 live DOM tables across all modules (**max header/body alignment delta: 0px**, **max width delta: 0px**, **0 overlaps**, **0 viewport leaks**)
- **Responsive matrix checks:** 128 primary checks across 8 viewports + 16 targeted mobile checks at 390px & 360px (**0 failures after fixes**)
- **Runtime errors:** 0 console errors, 0 page errors, 0 failed network requests (`>= 400`)

---

## Defects Identified & Fixed

### 1. Mobile Horizontal Overflow on Non-Wrapping Header Button Groups (Confirmed in Chromium)
- **Affected routes & viewports:**
  - `/maternity` — `mobile-390` (`mainOverflowX = 26px`), `mobile-360` (`mainOverflowX = 56px`)
  - `/icu` — `mobile-360` (`mainOverflowX = 12px`)
- **Root cause:** Header action rows used `<div className="flex gap-2">` without `flex-wrap`, forcing buttons past mobile viewport widths.
- **Fix:** Added `flex-wrap` to header button rows in:
  - `client/src/pages/specialty/MaternityPage.tsx`
  - `client/src/pages/specialty/IcuPage.tsx`
  - Proactive sweep across matching header groups in `DentalPage.tsx`, `CdssPage.tsx`, `CpoePage.tsx`, `CostBudgetingPage.tsx`, `FixedAssetsPage.tsx`, `TaxCompliancePage.tsx`, `EmrPage.tsx`, and `ProfilePage.tsx` (11 total occurrences).
- **Verification:** Re-ran Chromium matrix — `/maternity` and `/icu` passed at 390px and 360px (`0px` overflow); all 6 additional fixed-header routes passed 16/16 checks at 390px and 360px.

### 2. Invalid Tailwind v3 Class `backdrop-blur-xs` (8 Modals)
- **Affected files:** `PhotoUploader.tsx`, `AmbulancesPage.tsx`, `EmrPage.tsx`, `FixedAssetsPage.tsx`, `ConsentsPage.tsx`, `DmsPage.tsx`, `BiomedicalPage.tsx`, `FacilityPage.tsx`.
- **Root cause:** `backdrop-blur-xs` is a Tailwind v4 utility ignored in Tailwind `3.4.14`, and those image-preview modal backdrops lacked `overflow-y-auto`.
- **Fix:** Replaced with `backdrop-blur-[2px] p-4 overflow-y-auto`.

### 3. Translucent Sticky Depreciation Table Header
- **Affected file:** `client/src/pages/finance/FixedAssetsPage.tsx:295`.
- **Root cause:** Sticky `<thead>` used `bg-slate-50/90 dark:bg-slate-900/80` without `z-10`, allowing scrolling rows to bleed behind the header.
- **Fix:** Updated to opaque `sticky top-0 z-10 bg-slate-50 dark:bg-slate-900`.

### 4. Missing Dialog ARIA Semantics in `QuickModal`
- **Affected file:** `client/src/components/ui/QuickModal.tsx`.
- **Root cause:** `QuickModal` lacked `role="dialog"`, `aria-modal="true"`, and `aria-label`.
- **Fix:** Added dialog ARIA attributes so all custom modals are accessible and testable.

### 5. Earlier Session Scrolling & Shell Fixes (Verified Retained)
- `AppLayout.tsx`: scroll-to-top resets only on `location.pathname` (not `location.search`), uses `h-dvh`, `min-h-0`, `overflow-x-clip`, `overscroll-y-contain`.
- `SidebarRail.tsx`: scoped auto-scroll strictly to the sidebar `<nav>` container (removed `scrollIntoView` hijack), removed `location.search` from deps, added `h-full min-h-0 overscroll-contain`.
- `index.css`: `overflow-x: clip` on `html, body`, thin cross-browser scrollbars & touch momentum on `.hms-scroll`.
- `QuickModal.tsx`, `CrudModule.tsx`, `UniversalSearch.tsx`, `MobileDock.tsx`, `MasterTable.tsx`: `max-h-[90dvh]` / `max-h-[85dvh]`, separated `shrink-0` header/footer from `flex-1 min-h-0 overflow-y-auto overscroll-contain` body, fixed missing opacity on `bg-slate-950/` backdrops.

---

## Public Routes Audit

| Route | Component | Doc Overflow X | Main Overflow X | Error Boundary | Status |
| --- | --- | --- | --- | --- | --- |
| `/login` | LoginPage | 0px | 0px | No | PASS |
| `/register` | RegisterPage | 0px | 0px | No | PASS |

---

## Complete Module-by-Module Audit (93 Authenticated Routes @ 1440×900)

| # | Route | Title | Component | Content Height | Doc OX | Main OX | Vertical Scroll | Tables | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `/` | / | RoleLandingRoute | 1909px | 0px | 0px | PASS | 1 | PASS |
| 2 | `/dashboard` | /dashboard | OperationsOverviewPage | 1711px | 0px | 0px | PASS | 1 | PASS |
| 3 | `/profile` | /profile | ProfilePage | 2169px | 0px | 0px | PASS | 1 | PASS |
| 4 | `/employees` | /employees | EmployeesPage | 1337px | 0px | 0px | PASS | 1 | PASS |
| 5 | `/departments` | /departments | DepartmentsPage | 1061px | 0px | 0px | PASS | 1 | PASS |
| 6 | `/attendance` | /attendance | AttendancePage | 1358px | 0px | 0px | PASS | 1 | PASS |
| 7 | `/leaves` | /leaves | LeavesPage | 1138px | 0px | 0px | PASS | 1 | PASS |
| 8 | `/payroll` | /payroll | PayrollPage | 1303px | 0px | 0px | PASS | 1 | PASS |
| 9 | `/shifts` | /shifts | ShiftsPage | 1333px | 0px | 0px | PASS | 1 | PASS |
| 10 | `/patients` | /patients | PatientsPage | 1977px | 0px | 0px | PASS | 1 | PASS |
| 11 | `/appointments` | /appointments | AppointmentsPage | 1442px | 0px | 0px | PASS | 1 | PASS |
| 12 | `/doctors` | /doctors | DoctorsPage | 1208px | 0px | 0px | PASS | 1 | PASS |
| 13 | `/emr` | /emr | EmrPage | 1139px | 0px | 0px | PASS | 0 | PASS |
| 14 | `/prescriptions` | /prescriptions | PrescriptionsPage | 2629px | 0px | 0px | PASS | 1 | PASS |
| 15 | `/vitals` | /vitals | VitalsPage | 902px | 0px | 0px | PASS | 1 | PASS |
| 16 | `/wards` | /wards | WardsPage | 1023px | 0px | 0px | PASS | 0 | PASS |
| 17 | `/admissions` | /admissions | AdmissionsPage | 1034px | 0px | 0px | PASS | 1 | PASS |
| 18 | `/emergency` | /emergency | EmergencyPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 19 | `/ambulances` | /ambulances | AmbulancesPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 20 | `/surgery` | /surgery | SurgeryPage | 960px | 0px | 0px | PASS | 1 | PASS |
| 21 | `/lab` | /lab | LabPage | 1434px | 0px | 0px | PASS | 1 | PASS |
| 22 | `/radiology` | /radiology | RadiologyPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 23 | `/pharmacy` | /pharmacy | PharmacyPage | 2031px | 0px | 0px | PASS | 1 | PASS |
| 24 | `/inventory` | /inventory | InventoryPage | 839px | 0px | 0px | PASS | 1 | PASS |
| 25 | `/suppliers` | /suppliers | SuppliersPage | 1002px | 0px | 0px | PASS | 1 | PASS |
| 26 | `/billing` | /billing | BillingPage | 1374px | 0px | 0px | PASS | 1 | PASS |
| 27 | `/payments` | /payments | PaymentsPage | 1435px | 0px | 0px | PASS | 1 | PASS |
| 28 | `/insurance` | /insurance | InsurancePage | 1189px | 0px | 0px | PASS | 1 | PASS |
| 29 | `/settings` | /settings | SettingsPage | 930px | 0px | 0px | PASS | 1 | PASS |
| 30 | `/settings/hospital-profile` | /settings/hospital-profile | HospitalProfilePage | 2176px | 0px | 0px | PASS | 0 | PASS |
| 31 | `/notifications` | /notifications | NotificationsPage | 1374px | 0px | 0px | PASS | 0 | PASS |
| 32 | `/reports` | /reports | ReportsPage | 2312px | 0px | 0px | PASS | 1 | PASS |
| 33 | `/audit` | /audit | AuditPage | 1303px | 0px | 0px | PASS | 1 | PASS |
| 34 | `/portal` | /portal | PortalPage | 835px | 0px | 0px | PASS | 0 | PASS |
| 35 | `/portal/doctor` | /portal/doctor | RolePortalGuard | 2154px | 0px | 0px | PASS | 1 | PASS |
| 36 | `/portal/nurse` | /portal/nurse | RolePortalGuard | 2415px | 0px | 0px | PASS | 0 | PASS |
| 37 | `/portal/receptionist` | /portal/receptionist | RolePortalGuard | 1479px | 0px | 0px | PASS | 1 | PASS |
| 38 | `/icu` | ICU / Critical Care | SpecialtyPage | 1244px | 0px | 0px | PASS | 1 | PASS |
| 39 | `/nursing` | Nursing Station | SpecialtyPage | 886px | 0px | 0px | PASS | 1 | PASS |
| 40 | `/blood-bank` | Blood Bank & Transfusion | SpecialtyPage | 978px | 0px | 0px | PASS | 1 | PASS |
| 41 | `/dialysis` | Dialysis / Renal Care | SpecialtyPage | 1015px | 0px | 0px | PASS | 1 | PASS |
| 42 | `/oncology` | Oncology / Chemotherapy | SpecialtyPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 43 | `/maternity` | Maternity / Antenatal | SpecialtyPage | 1037px | 0px | 0px | PASS | 1 | PASS |
| 44 | `/dental` | Dental | SpecialtyPage | 1171px | 0px | 0px | PASS | 1 | PASS |
| 45 | `/ophthalmology` | Ophthalmology | SpecialtyPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 46 | `/physio` | Physiotherapy & Rehab | SpecialtyPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 47 | `/dietary` | Dietary & Nutrition | SpecialtyPage | 947px | 0px | 0px | PASS | 1 | PASS |
| 48 | `/endoscopy` | Endoscopy | SpecialtyPage | 921px | 0px | 0px | PASS | 1 | PASS |
| 49 | `/cardiology` | Cardiology Diagnostics | SpecialtyPage | 974px | 0px | 0px | PASS | 1 | PASS |
| 50 | `/cpoe` | CPOE Orders | OperationsPage | 1453px | 0px | 0px | PASS | 1 | PASS |
| 51 | `/cdss` | CDSS Rules Engine | OperationsPage | 1247px | 0px | 0px | PASS | 1 | PASS |
| 52 | `/ris-pacs` | RIS / PACS Archive | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 53 | `/lis-qc` | LIS Analyzer QC | OperationsPage | 1583px | 0px | 0px | PASS | 1 | PASS |
| 54 | `/cssd` | CSSD Sterilization | OperationsPage | 875px | 0px | 0px | PASS | 2 | PASS |
| 55 | `/ipc` | Infection Control (IPC) | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 56 | `/biomedical` | Biomedical Equipment | OperationsPage | 1113px | 0px | 0px | PASS | 1 | PASS |
| 57 | `/coding` | Medical Coding & DRG | OperationsPage | 1355px | 0px | 0px | PASS | 1 | PASS |
| 58 | `/mortuary` | Mortuary Management | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 59 | `/housekeeping` | Housekeeping & Sanitation | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 60 | `/linen` | Laundry & Linen | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 61 | `/visitors` | Security & Visitors | OperationsPage | 835px | 0px | 0px | PASS | 1 | PASS |
| 62 | `/facility` | Facility & Infrastructure | OperationsPage | 868px | 0px | 0px | PASS | 1 | PASS |
| 63 | `/transport` | Transport & Fleet | OperationsPage | 844px | 0px | 0px | PASS | 1 | PASS |
| 64 | `/cafeteria` | Cafeteria / Food Services | OperationsPage | 1051px | 0px | 0px | PASS | 1 | PASS |
| 65 | `/parking` | Parking Management | OperationsPage | 1490px | 0px | 0px | PASS | 1 | PASS |
| 66 | `/rcm` | Revenue Cycle Management (RCM) | EnterprisePage | 934px | 0px | 0px | PASS | 3 | PASS |
| 67 | `/ar-ap` | Accounts Receivable / Payable | EnterprisePage | 1752px | 0px | 0px | PASS | 2 | PASS |
| 68 | `/cost-accounting` | Cost Accounting & Budgeting | EnterprisePage | 902px | 0px | 0px | PASS | 1 | PASS |
| 69 | `/fixed-assets` | Fixed Assets Management | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 70 | `/tax-compliance` | e-Invoicing & Tax Compliance | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 71 | `/payer-contracts` | Payer / TPA Contracts | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 72 | `/quality` | Quality & Accreditation | EnterprisePage | 1603px | 0px | 0px | PASS | 1 | PASS |
| 73 | `/consents` | Consent Management | EnterprisePage | 1301px | 0px | 0px | PASS | 1 | PASS |
| 74 | `/grievances` | Grievances & Feedback | EnterprisePage | 1393px | 0px | 0px | PASS | 1 | PASS |
| 75 | `/clinical-audit` | Clinical Audit & Research | EnterprisePage | 1198px | 0px | 0px | PASS | 1 | PASS |
| 76 | `/statutory` | Statutory & Regulatory Reporting | EnterprisePage | 1163px | 0px | 0px | PASS | 1 | PASS |
| 77 | `/interop` | Integration Engine (HL7 / FHIR) | EnterprisePage | 1017px | 0px | 0px | PASS | 1 | PASS |
| 78 | `/mpi` | Master Patient Index (MPI) | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 79 | `/dms` | Document Management (DMS) | EnterprisePage | 1463px | 0px | 0px | PASS | 1 | PASS |
| 80 | `/mobile-pwa` | Mobile Apps / PWA | EnterprisePage | 1216px | 0px | 0px | PASS | 1 | PASS |
| 81 | `/ai-platform` | AI & Analytics Platform | EnterprisePage | 1380px | 0px | 0px | PASS | 1 | PASS |
| 82 | `/iot` | IoT / Device Integration | EnterprisePage | 1040px | 0px | 0px | PASS | 0 | PASS |
| 83 | `/crm` | CRM & Campaigns | EnterprisePage | 1125px | 0px | 0px | PASS | 1 | PASS |
| 84 | `/patient-education` | Patient Education | EnterprisePage | 1044px | 0px | 0px | PASS | 0 | PASS |
| 85 | `/referrals` | Referral Management | EnterprisePage | 905px | 0px | 0px | PASS | 1 | PASS |
| 86 | `/health-packages` | Health Checkup Packages | EnterprisePage | 1292px | 0px | 0px | PASS | 0 | PASS |
| 87 | `/recruitment` | Recruitment / ATS | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 88 | `/training` | Training & Competency | EnterprisePage | 1493px | 0px | 0px | PASS | 1 | PASS |
| 89 | `/credentialing` | Credentialing & Privileging | EnterprisePage | 1407px | 0px | 0px | PASS | 1 | PASS |
| 90 | `/workforce-analytics` | Workforce Analytics | EnterprisePage | 1126px | 0px | 0px | PASS | 0 | PASS |
| 91 | `/branches` | Multi-Hospital / Multi-Branch | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 92 | `/offline-sync` | Offline Mode / Sync | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |
| 93 | `/disaster-recovery` | Disaster Recovery & Continuity | EnterprisePage | 835px | 0px | 0px | PASS | 1 | PASS |

---

## Table-by-Table Audit (87 Live Rendered Tables @ 1440×900)

Static codebase scan counted 98 `<table>` tags across 59 files (including modal/tab tables) and 29 `<MasterTable>` instances across 26 files. At initial render across all 93 authenticated routes, **87 visible tables** were inspected in Chromium:

| Route | Table | Cols | Rows | Scroll Wrapper | Align Delta | Width Delta | Sticky Overlap | Viewport Leak | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | #1 | 4 | 7 | Yes | 0px | 0px | No | No | PASS |
| `/dashboard` | #1 | 4 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/profile` | #1 | 5 | 13 | Yes | 0px | 0px | No | No | PASS |
| `/employees` | #1 | 6 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/departments` | #1 | 7 | 11 | Yes | 0px | 0px | No | No | PASS |
| `/attendance` | #1 | 6 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/leaves` | #1 | 7 | 12 | Yes | 0px | 0px | No | No | PASS |
| `/payroll` | #1 | 7 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/shifts` | #1 | 8 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/patients` | #1 | 8 | 25 | Yes | 0px | 0px | No | No | PASS |
| `/appointments` | #1 | 6 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/doctors` | #1 | 7 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/prescriptions` | #1 | 6 | 25 | Yes | 0px | 0px | No | No | PASS |
| `/vitals` | #1 | 7 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/admissions` | #1 | 7 | 9 | Yes | 0px | 0px | No | No | PASS |
| `/emergency` | #1 | 7 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/ambulances` | #1 | 7 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/surgery` | #1 | 6 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/lab` | #1 | 7 | 12 | Yes | 0px | 0px | No | No | PASS |
| `/radiology` | #1 | 8 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/pharmacy` | #1 | 7 | 25 | Yes | 0px | 0px | No | No | PASS |
| `/inventory` | #1 | 7 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/suppliers` | #1 | 7 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/billing` | #1 | 7 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/payments` | #1 | 7 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/insurance` | #1 | 7 | 12 | Yes | 0px | 0px | No | No | PASS |
| `/settings` | #1 | 6 | 7 | Yes | 0px | 0px | No | No | PASS |
| `/reports` | #1 | 5 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/audit` | #1 | 5 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/portal/doctor` | #1 | 6 | 10 | Yes | 0px | 0px | No | No | PASS |
| `/portal/receptionist` | #1 | 6 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/icu` | #1 | 7 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/nursing` | #1 | 4 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/blood-bank` | #1 | 6 | 9 | Yes | 0px | 0px | No | No | PASS |
| `/dialysis` | #1 | 8 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/oncology` | #1 | 8 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/maternity` | #1 | 5 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/dental` | #1 | 7 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/ophthalmology` | #1 | 6 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/physio` | #1 | 7 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/dietary` | #1 | 6 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/endoscopy` | #1 | 6 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/cardiology` | #1 | 5 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/cpoe` | #1 | 6 | 10 | Yes | 0px | 0px | No | No | PASS |
| `/cdss` | #1 | 6 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/ris-pacs` | #1 | 6 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/lis-qc` | #1 | 7 | 12 | Yes | 0px | 0px | No | No | PASS |
| `/cssd` | #1 | 4 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/cssd` | #2 | 4 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/ipc` | #1 | 4 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/biomedical` | #1 | 7 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/coding` | #1 | 7 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/mortuary` | #1 | 6 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/housekeeping` | #1 | 5 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/linen` | #1 | 5 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/visitors` | #1 | 5 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/facility` | #1 | 7 | 7 | Yes | 0px | 0px | No | No | PASS |
| `/transport` | #1 | 6 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/cafeteria` | #1 | 7 | 9 | Yes | 0px | 0px | No | No | PASS |
| `/parking` | #1 | 8 | 15 | Yes | 0px | 0px | No | No | PASS |
| `/rcm` | #1 | 4 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/rcm` | #2 | 4 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/rcm` | #3 | 4 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/ar-ap` | #1 | 7 | 20 | Yes | 0px | 0px | No | No | PASS |
| `/ar-ap` | #2 | 7 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/cost-accounting` | #1 | 7 | 11 | Yes | 0px | 0px | No | No | PASS |
| `/fixed-assets` | #1 | 7 | 2 | Yes | 0px | 0px | No | No | PASS |
| `/tax-compliance` | #1 | 6 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/payer-contracts` | #1 | 7 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/quality` | #1 | 6 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/consents` | #1 | 7 | 9 | Yes | 0px | 0px | No | No | PASS |
| `/grievances` | #1 | 7 | 7 | Yes | 0px | 0px | No | No | PASS |
| `/clinical-audit` | #1 | 8 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/statutory` | #1 | 7 | 8 | Yes | 0px | 0px | No | No | PASS |
| `/interop` | #1 | 7 | 11 | Yes | 0px | 0px | No | No | PASS |
| `/mpi` | #1 | 7 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/dms` | #1 | 7 | 16 | Yes | 0px | 0px | No | No | PASS |
| `/mobile-pwa` | #1 | 5 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/ai-platform` | #1 | 6 | 5 | Yes | 0px | 0px | No | No | PASS |
| `/crm` | #1 | 8 | 6 | Yes | 0px | 0px | No | No | PASS |
| `/referrals` | #1 | 8 | 7 | Yes | 0px | 0px | No | No | PASS |
| `/recruitment` | #1 | 7 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/training` | #1 | 9 | 14 | Yes | 0px | 0px | No | No | PASS |
| `/credentialing` | #1 | 8 | 14 | Yes | 0px | 0px | No | No | PASS |
| `/branches` | #1 | 5 | 4 | Yes | 0px | 0px | No | No | PASS |
| `/offline-sync` | #1 | 3 | 3 | Yes | 0px | 0px | No | No | PASS |
| `/disaster-recovery` | #1 | 4 | 3 | Yes | 0px | 0px | No | No | PASS |

*(Note: CSV export check on `/vitals` confirmed all columns—including default-hidden `Location`, `Temp`, and `RR`—are preserved: `Patient,Location,BP (mmHg),HR (bpm),SpO₂,Temp,RR,NEWS2,Status,Recorded`.)*

---

## Responsive Matrix Results (8 Viewports)

| Viewport | Dimensions | Routes Checked | Passed | Failed | Status |
| --- | --- | --- | --- | --- | --- |
| `desktop-1920` | 1920×1080 | 16 | 16 | 0 | PASS |
| `desktop-1440` | 1440×900 | 16 | 16 | 0 | PASS |
| `desktop-1366` | 1366×768 | 16 | 16 | 0 | PASS |
| `tablet-1024` | 1024×768 | 16 | 16 | 0 | PASS |
| `tablet-768` | 768×1024 | 16 | 16 | 0 | PASS |
| `mobile-430` | 430×932 | 16 | 16 | 0 | PASS |
| `mobile-390` | 390×844 | 16 | 16 | 0 | PASS |
| `mobile-360` | 360×800 | 16 | 16 | 0 | PASS |

Additional targeted mobile check at `390×844` and `360×800` across `/dental`, `/cdss`, `/cpoe`, `/cost-accounting`, `/tax-compliance`, `/profile`, `/maternity`, and `/icu`: **16/16 passed (0 failures)**.

---

## Before vs After Defect Comparison

| Metric | Initial Chromium Audit | Final Verified Audit |
| --- | --- | --- |
| Authenticated route defects (1440×900) | 0 | 0 |
| Responsive defects (128 checks, 8 viewports) | **3** (`/maternity` @ 390 & 360, `/icu` @ 360) | **0** |
| Invalid Tailwind v3 `backdrop-blur-xs` classes | **8** | **0** |
| Non-wrapping action headers (proactive sweep) | **11** | **0** |
| Console / Page / Network errors | 0 / 0 / 0 | 0 / 0 / 0 |
| Table header/body max misalignment | 0px | 0px |
