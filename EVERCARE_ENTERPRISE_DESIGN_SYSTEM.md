# EVERCARE HMS — ENTERPRISE DESIGN SYSTEM

**Document Status:** Production Design Standard (Active)  
**Scope:** Full frontend (`client/src/`) — 90 page modules, 94 authenticated routes, 2 auth routes (`/login`, `/register`), 86 business modules  
**Core Primitives:** `client/src/components/ui/Primitives.tsx`, `QuickModal.tsx`, `KpiCard.tsx`, `MasterTable.tsx`, `CrudModule.tsx`, `SmartDataView.tsx`  
**Styles & Tokens:** `client/index.html`, `client/src/index.css`

---

## 1. Visual & Brand Identity

Evercare HMS follows a calm, high-density international clinical enterprise visual language inspired by modern hospital EHR and operations suites:

- **Navigation Chrome:** Deep navy sidebar rail & mobile drawer (`#0B162C` light / `#091224` dark), muted slate-blue active states, compact module-group dividers, and collapsible desktop rail.
- **Content Surfaces:**
  - Light canvas (`--bg-canvas`): `#F4F6F9`
  - Light card (`--bg-card`): `#FFFFFF` with `1px solid #E2E8F0` hairline borders
  - Subtle surface (`--bg-subtle`): `#F8FAFC`
  - Dark canvas (`--bg-canvas`): `#0B1120`
  - Dark card (`--bg-card`): `#111827` with `1px solid #1E293B`
  - Dark subtle (`--bg-subtle`): `#172033`
- **Clinical & Healthcare Accents:**
  - Primary Action / Teal Accent (`--brand-accent`): `#0D9488` (light) / `#14B8A6` (dark)
  - Secondary / Info Blue (`--brand-blue`): `#0284C7` (light) / `#38BDF8` (dark)
  - Semantic Status Palette (`Badge`):
    - `emerald` / `teal`: Operational, Active, Completed, Normal, Granted
    - `amber` / `orange`: Pending, Warning, Expiring Soon, Retrying, Priority Moderate
    - `rose`: Critical, Failed, Overdue, Restricted PHI, Out-of-Range
    - `blue` / `indigo`: Clinical Info, Diagnostic Tag, Standard Protocol
    - `neutral`: Draft, Dismissed, Archived, Reference Tag

---

## 2. Typography & Numeric Discipline

- **UI Sans:** `Plus Jakarta Sans` (`ui-sans-serif, system-ui, sans-serif`) loaded via `client/index.html` with `antialiased` rendering.
- **Monospace / Identifiers:** `JetBrains Mono` (`font-mono`) for MRN/Patient codes, ICD-10/DRG codes, HL7/FHIR wire payloads, LOINC/RxNorm identifiers, and specimen barcodes.
- **Tabular Figures:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) enforced globally on tables and KPI values, invoice totals, timestamps, vitals telemetry, lab indices, and financial balances.
- **Heading Balance:** `h1, h2 { text-wrap: balance; }` prevents awkward orphan words at narrow breakpoints.

---

## 3. Core Component Contracts (`Primitives.tsx`, `QuickModal.tsx`, `KpiCard.tsx`)

| Component | Standard Props & Behavior |
|---|---|
| `PageHeader` | Renders `eyebrow` (domain category in `text-[11px] uppercase tracking-[0.12em] text-teal-700 dark:text-teal-400`), `<h1>` title (`text-xl sm:text-2xl font-bold`), optional `badge`, `subtitle` (or `description` alias), and non-printing right-aligned `actions` toolbar. |
| `SectionCard` | Card container with structured header (`title`, `subtitle`, `action`) and optional `noPadding` mode for flush data tables. |
| `Card` | Rounded-xl card surface (`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] min-w-0`). |
| `Button` | 4 variants (`primary`, `secondary`, `ghost`, `danger`), 3 sizes (`sm`, `md`, `lg`), `whitespace-nowrap shrink-0`, `focus-visible:ring-2 focus-visible:ring-teal-500`. |
| `Input` / `Select` / `Textarea` | Standardized `rounded-lg`, dark-mode borders (`dark:border-slate-700 dark:bg-slate-900`), teal focus ring, accessible disabled state. |
| `FormField` | Consistent field wrapper (`label`, `required` asterisk, `hint`, `error`, `min-w-0`). |
| `Badge` | `rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0` status tags (strictly non-pill). |
| `KpiCard` | Uniform enterprise metric card with semantic tone (`sky`, `aqua`, `lime`, `butter`), icon tile, delta/badge pill, optional progress indicator, skeleton loading, and click-to-filter support. |
| `EmptyState` | Centered neutral icon tile (`icon` supports ReactNode or Lucide `ElementType`), `title`, `description`, and optional CTA `action`. |
| `ErrorState` | High-contrast rose-tinted alert card with `AlertTriangle` icon, `title`, `message`, and `Retry` button (`onRetry`). |
| `Skeleton` / `TableSkeleton` / `ListSkeleton` / `CardGridSkeleton` | Structured loading placeholders (`animate-pulse` restricted strictly to loading skeletons). |
| `QuickModal` | Standardized accessible modal (`role="dialog"`, `aria-modal="true"`, Escape-to-close, backdrop click, sticky header/footer, scrollable body via `hms-scroll`, sizes `sm` / `md` / `lg` / `xl`). |
| `ConfirmDialog` | Standardized confirmation dialog (`role="alertdialog"`, `danger` or `primary` variant, async loading state, Escape-to-close). |

---

## 4. Layout & Interaction Governance Rules

1. **Zero Pill Tab Switchers:** All module tabs use segmented rectangular containers (`inline-flex max-w-full overflow-x-auto hms-scroll items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800`) with `rounded-md px-3 py-1.5 whitespace-nowrap shrink-0` buttons (`shadow-xs` on active).
2. **Zero Decorative Accent Stripes:** No `border-l-4` or `border-l-2` callouts; use clean full hairline borders (`border border-slate-200 dark:border-slate-800`).
3. **Zero Gradient Banners / Raw Lightboxes:** No `bg-gradient-to-*` hero headers or hand-rolled `fixed inset-0` overlays inside page components—every modal and image/document preview uses `QuickModal`.
4. **Data Table Discipline:** Every custom HTML `<table>` is wrapped in `<div className="w-full overflow-x-auto hms-scroll">`, with `<th className="... text-left font-medium">` (or `text-right` for numeric columns) and `<tbody className="divide-y divide-slate-200 dark:divide-slate-800">`. Reusable modules (`MasterTable`, `CrudModulePage`, `SmartDataView`) share the exact same responsive table & mobile card architecture.
5. **Recharts Light/Dark Parity:** Every `<ResponsiveContainer>` sits inside a `min-w-0` parent; all `<CartesianGrid>` instances inherit `--chart-grid` or `rgba(148, 163, 184, 0.22)` so axes and gridlines stay crisp in both Light and Dark themes.
6. **Responsive Form & Filter Grids:** All modal/form grids use `grid-cols-1 sm:grid-cols-*` to stack cleanly at `390px`, and filter toolbars use `w-full sm:w-auto` wrappers with `w-full sm:w-*` controls.
7. **Print & Accessibility:** `@media print` strips sidebars, top bars, and `.no-print` toolbars; `@media (prefers-reduced-motion: reduce)` honors reduced motion preferences.
