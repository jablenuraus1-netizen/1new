# Evercare HMS — End-to-End Hospital Workflow Audit

**Generated:** 2026-12-26  

---

## 1. Patient Workflow (OPD to Discharge)
1. **Registration:** Patient record created via \`/api/patients\` yielding unique code \`PAT-XXXX\`.
2. **Appointment & Check-in:** Appointment booked via \`/api/appointments\`, status advanced from \`SCHEDULED\` -> \`CONFIRMED\` -> \`CHECKED_IN\`.
3. **Consultation & EMR:** Doctor records SOAP notes, diagnosis (ICD-10), and prescriptions via \`/api/emr\` and \`/api/prescriptions\`.
4. **Billing & Payment:** Itemized invoice generated via \`/api/billing\` ($InvoiceItem$ rollup), payment processed via \`/api/payments\` marking invoice \`PAID\`.
5. **Discharge:** Visit status closed successfully.

## 2. Inpatient Workflow (IPD & Nursing)
1. **Admission:** Patient admitted to ward bed via \`/api/admissions\` and \`Bed\` status updated to \`OCCUPIED\`.
2. **Observations & Nursing:** Vitals and NEWS2 scores recorded via \`/api/vitals\`; medication administration recorded via MAR records.
3. **Discharge Summary:** Doctor completes discharge summary, bed status reverted to \`AVAILABLE\` / \`CLEANING\`.

## 3. Laboratory Workflow (LIS)
1. **Order Entry:** Physician orders lab tests via \`/api/lab\`.
2. **Sample Collection:** Specimen barcode generated and collected.
3. **Result Verification:** Lab technician enters quantitative/qualitative results, flags abnormal values, and verifies order.

## 4. Pharmacy FEFO Dispensing
1. **Prescription Linking:** Pharmacist views active prescriptions.
2. **Batch Selection:** System enforces First-Expired-First-Out (FEFO) batch selection.
3. **Stock Deduction:** Dispensing decrements batch quantity and records \`StockMovement\`.

## 5. Financial & HR Workflows
- **Financial Reconciliation:** Invoices, payments, refunds, and insurance claims verified against AR/AP ledgers.
- **HR Payroll:** Monthly attendance and leave balances feed payroll calculation (Base + Allowances - Tax - PF = Net Salary).
