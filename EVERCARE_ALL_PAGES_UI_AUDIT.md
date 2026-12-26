# EVERCARE HMS — ALL PAGES UI AUDIT

**Audit Date:** 2026-12-26  
**Scope Inspected:** Full frontend codebase (`client/src/App.tsx`, `client/src/components/layout/*`, `client/src/components/ui/*`, all **90** files in `client/src/pages/`, **94** authenticated UI routes, **2** public auth routes)

---

## 1. Executive Summary of Findings

Before UI standardization, a full inspection across the 90 frontend page files and shared UI components surfaced systemic visual and responsive inconsistencies:

1. **Inconsistent Page Headers:** Most specialty, operations, finance, governance, engagement, and interoperability pages rendered manual `<h1>` + `<p>` flex headers instead of the shared `<PageHeader>` primitive, producing inconsistent spacing, missing domain eyebrows, and varied typography scale.
2. **Pill-Shaped Tab Bars & Legacy Borders:** Tab switchers across clinical, finance, workforce, governance, engagement, and interop modules used `rounded-full` pill containers (`p-1 rounded-full`), which broke visual hierarchy and clipped on `390px` viewports without `overflow-x-auto`. Legacy pages also contained decorative `border-l-4`/`border-l-2` stripes and inconsistent `rounded-2xl` subcards inside modals.
3. **Ad-Hoc Loading, Empty & Error States:** Several modules rendered plain `<Card className="p-8 text-center">` error blocks or raw `<td>No items</td>` strings instead of standardized `<ErrorState onRetry={...} />`, `<EmptyState />`, and `<TableSkeleton />` / `<CardGridSkeleton />`.
4. **Raw Fixed Modals / Lightboxes:** `ConsentsPage`, `DmsPage`, and earlier operational views used hand-rolled `fixed inset-0` overlay divs rather than accessible `<QuickModal>` dialogs with Escape-key trapping and backdrop handling.
5. **Dark Mode Chart Contrast Gaps:** Multiple Recharts `<CartesianGrid>` components used light-mode-only `#e2e8f0` strokes or lacked `min-w-0` flex parents, causing bright gridlines in Dark mode and horizontal chart overflow at narrow widths.
6. **Mobile & Tablet Overflow Risks:** Multi-column modal forms (`grid-cols-2`, `grid-cols-3`) and fixed-width filter inputs/selects (`w-52`, `w-44`) without `w-full sm:w-*` stacking caused horizontal crowding at `390px`–`768px`.

---

## 2. Domain-by-Domain Audit & Architectural Inventory

| Functional Domain | Page Modules & Dispatchers Inspected | Primary Pre-Fix Defects Identified | Standardization Applied |
|---|---|---|---|
| **Global Shell & Auth** | `AppLayout`, `SidebarRail`, `TopBar`, `MobileDock`, `UniversalSearch`, `ClinicalQuickBar`, `LoginPage`, `RegisterPage`, `ProfilePage` | Viewport height/scroll containment, dark nav consistency, login/register surface framing, responsive dock alignment. | Normalized shell tokens (`#0B162C` rail, `#F4F6F9`/`#0B1120` canvas), `hms-scroll`, `<main>` min-w-0 overflow protection, consistent auth cards. |
| **Dashboards & Overview** | `DashboardPage`, `OperationsOverviewPage` | Dense KPI alignment, Recharts dark gridlines, executive greeting card responsiveness. | Standard KPI strip (`KpiCard`), `min-w-0` chart containers, dark-safe tooltip/grid tokens. |
| **Patient & OPD Core** | `PatientsPage`, `AppointmentsPage`, `DoctorsPage`, `PortalPage`, `DoctorPortalPage`, `NursePortalPage`, `ReceptionistPortalPage` | Mixed header patterns, modal form grid stacking, `ConfirmDialog` prop alignment, role portal spacing. | Applied `<PageHeader>`, standardized `ConfirmDialog` props, responsive `grid-cols-1 sm:grid-cols-*`, consistent portal KPI/worklists. |
| **Clinical & Nursing** | `EmrPage`, `PrescriptionsPage`, `VitalsPage`, `WardsPage`, `AdmissionsPage`, `EmergencyPage`, `AmbulancesPage`, `SurgeryPage` | Raw error blocks, unscrollable narrow tables, `ConfirmDialog` message/close props, unstandardized tab bars. | Standardized `<PageHeader>`, `ErrorState`, `EmptyState`, `hms-scroll` tables, segmented `rounded-lg` tabs, canonical `ConfirmDialog`. |
| **Diagnostics & Supply** | `LabPage`, `RadiologyPage`, `PharmacyPage`, `InventoryPage`, `SuppliersPage` | Filter bar wrapping at `390px`, mixed table wrappers, inconsistent modal button alignment. | Standardized `<PageHeader>`, `w-full sm:w-*` filters, `hms-scroll` tables, `<EmptyState>`, `<ErrorState>`. |
| **Billing & Enterprise Finance** | `BillingPage`, `PaymentsPage`, `InsurancePage`, `RcmPage`, `ArApPage`, `CostBudgetingPage`, `FixedAssetsPage`, `TaxCompliancePage`, `PayerContractsPage` | Pill tabs, light-only chart grids, `ConfirmDialog` `tone`/`busy` legacy props, raw empty rows. | Segmented tabs, `variant="danger"` / `loading` on `ConfirmDialog`, dark-safe Recharts grids, responsive modal forms. |
| **HR & Workforce** | `EmployeesPage`, `DepartmentsPage`, `AttendancePage`, `LeavesPage`, `PayrollPage`, `ShiftsPage`, `RecruitmentPage`, `TrainingPage`, `CredentialingPage`, `WorkforceAnalyticsPage` | Fixed-width filter selects, `WorkforceAnalyticsPage` chart grid contrast, pill tab switchers. | `<PageHeader>` across all HR/workforce pages, responsive filter stacking, unified table density & dark charts. |
| **Admin, Reports & Governance** | `SettingsPage`, `HospitalProfilePage`, `SuperAdminUsersPage`, `NotificationsPage`, `ReportsPage`, `AuditPage`, `QualityPage`, `ConsentsPage`, `GrievancesPage`, `ClinicalAuditPage`, `StatutoryPage` | `ReportsPage` `EmptyState` icon typing, raw lightbox in `ConsentsPage`, `rounded-full` tabs & dark chart strokes in `QualityPage` / `GrievancesPage`. | `<PageHeader>`, `QuickModal` preview replacement, `min-w-0` Recharts containers, canonical `EmptyState` & `ErrorState`. |
| **Specialty Clinical (12 Pages + Dispatcher)** | `SpecialtyPage`, `IcuPage`, `NursingPage`, `BloodBankPage`, `DialysisPage`, `OncologyPage`, `MaternityPage`, `DentalPage`, `OphthalmologyPage`, `PhysioPage`, `DietaryPage`, `EndoscopyPage`, `CardiologyPage` | `DentalPage`/`PhysioPage` legacy `ConfirmDialog` props, Recharts dark contrast (`DialysisPage`, `IcuPage`), modal sub-grids. | `<PageHeader>` across all 12 custom pages, canonical `ConfirmDialog`, `hms-scroll` tables & tooth/chart responsiveness. |
| **Operations, Interop & Engagement (20 Custom + Dispatchers)** | `OperationsPage` + 10 ops pages (`Cpoe`, `Cdss`, `RisPacs`, `LisQc`, `Biomedical`, `Coding`, `Facility`, `Transport`, `Cafeteria`, `Parking`); `EnterprisePage` + `engagement/*` (4) + `interop/*` (6) | Pill tabs (`Interop`, `Mpi`, `Iot`), raw `fixed inset-0` overlay (`DmsPage`), light chart stroke (`AiPlatform`), fixed filter widths, plain `<td>` empty states. | Replaced all raw headers/errors/empty states/overlays with `PageHeader`, `ErrorState`, `EmptyState`, `QuickModal`, segmented `rounded-lg` tabs, `hms-scroll`, and responsive forms. |
| **CRUD / Smart Views (via Dispatchers)** | `/cssd`, `/ipc`, `/mortuary`, `/housekeeping`, `/linen`, `/visitors`, `/branches`, `/offline-sync`, `/disaster-recovery` via `CrudModulePage` & `SmartDataView` | Inspected shared `CrudModule.tsx`, `SmartDataView.tsx`, and `MasterTable.tsx` to verify uniform headers, drawers, forms, and error/empty/loading parity. | Verified both generic wrappers already compose `PageHeader`, `MasterTable`, `QuickModal`, `ErrorState`, and `EmptyState` consistently. |

---

## 3. Code Hygiene Sweep Results (Post-Refactor)

Running automated grep verification across `client/src/pages` and `client/src/components`:
- `border-l-4` / `border-l-2`: **0 occurrences**
- `bg-gradient-to-`: **0 occurrences**
- `stroke="#e2e8f0"` (light-only Recharts grids): **0 occurrences**
- `p-1 rounded-full` tab switchers: **0 occurrences**
- Raw `fixed inset-0` overlays inside `client/src/pages/`: **0 occurrences** (only inside `QuickModal`, `ConfirmDialog`, `PhotoUploader`, `MasterTable` drawer, `MobileDock` sheet, and `UniversalSearch` command palette as intended overlay primitives)
- TypeScript / Build (`npm run lint` + `npm run build` via `compile_applet` + `lint_applet`): **0 errors** across server & client.
