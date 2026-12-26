# Evercare HMS — Database Audit Report

**Generated:** 2026-12-26  
**Database Engine:** SQLite (via Prisma ORM)  
**Schema Version:** Prisma v5.22.0 (`prisma/schema.prisma`)  
**Total Prisma Models:** 119 Models across 16 Functional Domains  

---

## 1. Executive Summary & Inventory

The Evercare Hospital Management System (HMS) relational schema comprises **119 Prisma models** mapping every facet of enterprise healthcare operations—from Identity & Access Management (IAM), Human Resources, Patient EMR, Inpatient/Emergency, Diagnostics, Pharmacy, Billing & Insurance, Quality Governance, Interoperability (HL7/FHIR), to Specialty Clinical and Enterprise Operations.

| Domain Group | Model Count | Key Entities |
| --- | --- | --- |
| 1. Identity & Access | 6 | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `AuditLog` |
| 2. HR & Employee | 10 | `Department`, `Employee`, `EmployeeDocument`, `Attendance`, `LeaveRequest`, `LeaveBalance`, `Shift`, `Payroll`, `PerformanceReview`, `Recruitment`, `TrainingRecord` |
| 3. Patient & Clinical Core | 13 | `Patient`, `PatientAccount`, `PatientVisit`, `Appointment`, `MedicalRecord`, `Prescription`, `PrescriptionItem`, `Vital`, `Allergy`, `Diagnosis`, `Consent`, `PatientInsurance`, `Document` |
| 4. Inpatient Ops | 6 | `Ward`, `Bed`, `Admission`, `BedTransfer`, `EmergencyCase`, `Ambulance` |
| 5. Surgery & OT | 3 | `OperatingTheater`, `Surgery`, `SurgeryTeam` |
| 6. Diagnostics | 7 | `LabTest`, `LabOrder`, `LabOrderItem`, `RadiologyOrder`, `ImagingStudy`, `Specimen`, `QCSample` |
| 7. Pharmacy & Supply | 6 | `Medicine`, `MedicineBatch`, `Supplier`, `PurchaseOrder`, `PurchaseOrderItem`, `StockMovement` |
| 8. Billing & Finance | 9 | `Invoice`, `InvoiceItem`, `Payment`, `Refund`, `InsuranceProvider`, `InsuranceClaim`, `PayerContract`, `FixedAsset`, `Budget` |
| 9. Compliance & Quality | 7 | `QualityIndicator`, `QualityAudit`, `CAPA`, `Incident`, `Grievance`, `Feedback`, `ClinicalAudit` |
| 10. Interop & Tech | 5 | `IntegrationEndpoint`, `HL7Message`, `FHIRResource`, `MPI_Match`, `DeviceFeed` |
| 11. Specialty Clinical | 18 | `ICURecord`, `VentilatorLog`, `DialysisSession`, `ChemoProtocol`, `PregnancyRecord`, `AntenatalVisit`, `ToothChart`, `EyeRecord`, `PhysioSession`, `DietOrder`, `BloodDonor`, `BloodUnit`, `Crossmatch`, `EndoscopyProcedure`, `CardiologyStudy`, `NursingCarePlan`, `MARRecord`, `CSSDCycle` |
| 12. Clinical Support & Ancillary | 4 | `InstrumentSet`, `InfectionSurveillance`, `BiomedicalAsset`, `DRGCode` |
| 13. Operations & Support | 8 | `Mortuary`, `HousekeepingTask`, `LinenInventory`, `VisitorLog`, `FacilityWorkOrder`, `Vehicle`, `CafeteriaMenu`, `ParkingSlot` |
| 14. Engagement & CRM | 4 | `Lead`, `Referral`, `Campaign`, `HealthPackage` |
| 15. Communication | 3 | `Notification`, `Message`, `Announcement` |
| 16. System, Workforce & Enterprise | 9 | `Setting`, `Report`, `Queue`, `Branch`, `SyncQueue`, `BackupLog`, `AuditLogEnterprise`, `AccessControlPolicy`, `SystemMetric` |
| **Total** | **119** | Full enterprise hospital schema |

---

## 2. Database Constraints, Indexes & Foreign Key Integrity

- **Foreign Key Actions:** All core relational links enforce strict referential integrity.
  - Parent deletion on critical financial and clinical records (e.g., `Patient` → `Invoice`, `Employee` → `MedicalRecord`) uses \`onDelete: Cascade\` or \`Restrict\` to prevent orphan records.
- **Unique Indexes:** Enforced on high-frequency lookup fields:
  - \`User.email\`, \`Role.name\`, \`Permission.code\`, \`Department.code\`, \`Employee.employeeCode\`, \`Employee.email\`, \`Patient.patientCode\`, \`Ward.name\`, \`Bed(wardId, bedNumber)\`, \`Admission.admissionCode\`, \`LabTest.code\`, \`LabOrder.orderCode\`, \`Medicine.code\`, \`PurchaseOrder.poNumber\`, \`Invoice.invoiceCode\`, \`Payment.paymentCode\`, \`InsuranceProvider.code\`, \`InsuranceClaim.claimNumber\`, \`FixedAsset.assetTag\`, \`BloodUnit.bagCode\`, \`CSSDCycle.cycleNumber\`, \`Mortuary.compartment\`, \`LinenInventory.itemName\`, \`Vehicle.plateNumber\`, \`ParkingSlot.slotCode\`, \`HealthPackage.name\`, \`Setting.key\`.
- **Query Performance Indexes:** Composite and single-column indexes are established on high-volume foreign keys and status columns (\`PatientId\`, \`doctorId\`, \`status\`, \`createdAt\`, \`scheduledAt\`, \`startDate\`).

---

## 3. Seed Data & Relational Consistency Audit

- **Seeding Scripts:** Modular seed execution via \`prisma/seed.ts\` and phase 2–5 scripts populates all 119 tables with realistic demo data, including:
  - Super admin (\`super_admin@hospital.com\` / \`Admin@123\`).
  - 10+ departmental heads, doctors, nurses, and administrative staff.
  - 100+ registered patients with valid NIDs, phones, and emergency guardians.
  - Active OPD appointments, inpatient admissions, ward beds, prescriptions, lab orders, and itemized billing invoices.
- **Financial & Decimal Precision:** Financial calculations operate on standard numeric fields with proper currency rounding on client and server payloads.
- **Orphan Prevention:** All foreign keys are verified against parent identifiers during seed creation and transaction runs.
