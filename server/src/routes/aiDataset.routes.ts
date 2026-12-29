import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/auth.middleware';
import { sendSpreadsheet } from '../services/export.service';

const router = Router();
router.use(authenticate);

const DOCTOR_REGEX = /(doctor|consultant|physician|surgeon|cardiologist|neurologist|pediatrician|gynecologist|orthopedic|internist|specialist|anesthesiologist|radiologist|pathologist|dermatologist|psychiatrist|urologist|nephrologist|oncologist|ophthalmologist)/i;

function isDoctorEmployee(designation?: string | null, specialization?: string | null): boolean {
  return DOCTOR_REGEX.test(`${designation || ''} ${specialization || ''}`);
}

function formatPersonTitle(firstName: string, lastName: string, isDoc: boolean): string {
  const full = `${firstName} ${lastName}`.trim();
  if (!isDoc) return full;
  return /^dr\.?\s/i.test(full) ? full : `Dr. ${full}`;
}

async function buildCompleteSnapshot() {
  const now = new Date();
  const [
    hospitalProfile,
    departments,
    employees,
    wards,
    patients,
    admissions,
    appointments,
    emergencyCases,
    ambulances,
    operatingTheaters,
    surgeries,
    prescriptions,
    medicalRecords,
    diagnoses,
    labTests,
    labOrders,
    radiologyOrders,
    qcSamples,
    medicines,
    suppliers,
    purchaseOrders,
    stockMovements,
    invoices,
    payments,
    refunds,
    insuranceProviders,
    insuranceClaims,
    payerContracts,
    fixedAssets,
    budgets,
    taxFilings,
    leaveRequests,
    shifts,
    attendances,
    payrolls,
    recruitments,
    trainingRecords,
    credentials,
    privileges,
    trainees,
    icuRecords,
    ventilatorLogs,
    dialysisSessions,
    chemoProtocols,
    pregnancyRecords,
    toothCharts,
    eyeRecords,
    physioSessions,
    dietOrders,
    bloodDonors,
    bloodUnits,
    crossmatches,
    endoscopyProcedures,
    cardiologyStudies,
    nursingCarePlans,
    marRecords,
    cssdCycles,
    instrumentSets,
    infectionSurveillance,
    biomedicalAssets,
    drgCodes,
    mortuary,
    housekeepingTasks,
    linenInventory,
    visitorLogs,
    facilityWorkOrders,
    vehicles,
    cafeteriaMenu,
    parkingSlots,
    queues,
    qualityIndicators,
    qualityAudits,
    capas,
    incidents,
    grievances,
    feedbacks,
    clinicalAudits,
    consents,
    integrationEndpoints,
    hl7Messages,
    fhirResources,
    mpiMatches,
    deviceFeeds,
    leads,
    referrals,
    campaigns,
    healthPackages,
    announcements,
    branches,
    backupLogs,
    disasterDrills,
    hrDocuments,
    totalCounts,
  ] = await Promise.all([
    prisma.hospitalProfile.findFirst().catch(() => null),
    prisma.department.findMany({
      where: { deletedAt: null },
      select: { id: true, code: true, name: true, description: true, budget: true, isActive: true },
      orderBy: { name: 'asc' },
    }),
    prisma.employee.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        employeeCode: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        gender: true,
        designation: true,
        specialization: true,
        employmentType: true,
        status: true,
        consultationFee: true,
        followUpFee: true,
        licenseNumber: true,
        licenseExpiry: true,
        hireDate: true,
        department: { select: { id: true, name: true, code: true } },
      },
      orderBy: { firstName: 'asc' },
    }),
    prisma.ward.findMany({
      select: {
        id: true,
        name: true,
        wardType: true,
        floor: true,
        capacity: true,
        dailyRate: true,
        beds: {
          select: {
            id: true,
            bedNumber: true,
            status: true,
            dailyRate: true,
          },
          orderBy: { bedNumber: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.patient.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        patientCode: true,
        firstName: true,
        lastName: true,
        phone: true,
        gender: true,
        dateOfBirth: true,
        bloodGroup: true,
        city: true,
        chronicConditions: true,
        isActive: true,
        emergencyName: true,
        emergencyPhone: true,
        createdAt: true,
        allergies: {
          select: { allergen: true, severity: true, reaction: true },
          take: 10,
        },
        vitals: {
          select: {
            recordedAt: true,
            temperatureC: true,
            heartRate: true,
            bpSystolic: true,
            bpDiastolic: true,
            respRate: true,
            spo2: true,
            weightKg: true,
          },
          orderBy: { recordedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 400,
    }),
    prisma.admission.findMany({
      select: {
        id: true,
        admissionCode: true,
        patientId: true,
        bedId: true,
        admittingDocId: true,
        admittedAt: true,
        dischargedAt: true,
        status: true,
        diagnosis: true,
        dischargeSummary: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        bed: { select: { bedNumber: true, ward: { select: { name: true, wardType: true } } } },
      },
      orderBy: { admittedAt: 'desc' },
      take: 300,
    }),
    prisma.appointment.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        scheduledAt: true,
        durationMin: true,
        visitType: true,
        status: true,
        queueNumber: true,
        reason: true,
        patientId: true,
        doctorId: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        doctor: { select: { id: true, firstName: true, lastName: true, specialization: true, designation: true } },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 500,
    }),
    prisma.emergencyCase.findMany({
      select: {
        id: true,
        patientId: true,
        patientName: true,
        triageLevel: true,
        chiefComplaint: true,
        status: true,
        assignedDocId: true,
        bedRef: true,
        arrivedAt: true,
        disposition: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
      },
      orderBy: { arrivedAt: 'desc' },
      take: 250,
    }),
    prisma.ambulance.findMany({
      select: { id: true, plateNumber: true, vehicleType: true, driverName: true, status: true, lastService: true },
      orderBy: { plateNumber: 'asc' },
    }),
    prisma.operatingTheater.findMany({
      select: { id: true, name: true, specialty: true, status: true },
      orderBy: { name: 'asc' },
    }),
    prisma.surgery.findMany({
      select: {
        id: true,
        procedureName: true,
        scheduledAt: true,
        durationMin: true,
        status: true,
        surgeonId: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        theater: { select: { name: true, specialty: true } },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 200,
    }),
    prisma.prescription.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        status: true,
        notes: true,
        createdAt: true,
        dispensedAt: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        doctor: { select: { id: true, firstName: true, lastName: true } },
        items: { select: { medicineName: true, dosage: true, frequency: true, duration: true, route: true }, take: 8 },
      },
      orderBy: { createdAt: 'desc' },
      take: 250,
    }),
    prisma.medicalRecord.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        icd10Code: true,
        icd10Label: true,
        assessment: true,
        plan: true,
        visitDate: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        doctor: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { visitDate: 'desc' },
      take: 200,
    }),
    prisma.diagnosis.findMany({
      select: {
        id: true,
        icd10Code: true,
        description: true,
        status: true,
        diagnosedAt: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
      },
      orderBy: { diagnosedAt: 'desc' },
      take: 200,
    }),
    prisma.labTest.findMany({
      select: { id: true, code: true, name: true, category: true, price: true, normalRange: true, unit: true, turnaroundHrs: true },
      orderBy: { name: 'asc' },
    }),
    prisma.labOrder.findMany({
      select: {
        id: true,
        orderCode: true,
        priority: true,
        status: true,
        orderedAt: true,
        verifiedAt: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        items: {
          select: {
            result: true,
            isAbnormal: true,
            labTest: { select: { name: true, code: true, unit: true, normalRange: true } },
          },
          take: 10,
        },
      },
      orderBy: { orderedAt: 'desc' },
      take: 250,
    }),
    prisma.radiologyOrder.findMany({
      select: {
        id: true,
        modality: true,
        studyName: true,
        status: true,
        radiologist: true,
        reportText: true,
        price: true,
        createdAt: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
    prisma.qCSample.findMany({
      select: { id: true, analyzer: true, controlLot: true, result: true, expected: true, passed: true, testedAt: true },
      orderBy: { testedAt: 'desc' },
      take: 120,
    }),
    prisma.medicine.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        code: true,
        name: true,
        genericName: true,
        category: true,
        dosageForm: true,
        strength: true,
        manufacturer: true,
        unitPrice: true,
        reorderLevel: true,
        requiresRx: true,
        interactions: true,
        batches: {
          select: { id: true, batchNumber: true, quantity: true, costPrice: true, expiryDate: true },
          orderBy: { expiryDate: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.supplier.findMany({
      select: { id: true, name: true, contact: true, email: true, phone: true, rating: true },
      orderBy: { name: 'asc' },
    }),
    prisma.purchaseOrder.findMany({
      select: {
        id: true,
        poNumber: true,
        status: true,
        totalCost: true,
        orderedAt: true,
        receivedAt: true,
        supplier: { select: { name: true } },
      },
      orderBy: { orderedAt: 'desc' },
      take: 150,
    }),
    prisma.stockMovement.findMany({
      select: {
        id: true,
        type: true,
        quantity: true,
        reference: true,
        createdAt: true,
        medicine: { select: { name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    prisma.invoice.findMany({
      select: {
        id: true,
        invoiceCode: true,
        subtotal: true,
        taxAmount: true,
        discount: true,
        totalAmount: true,
        paidAmount: true,
        status: true,
        dueDate: true,
        createdAt: true,
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 400,
    }),
    prisma.payment.findMany({
      select: {
        id: true,
        paymentCode: true,
        amount: true,
        method: true,
        reference: true,
        paidAt: true,
        patient: { select: { firstName: true, lastName: true, patientCode: true } },
        invoice: { select: { invoiceCode: true } },
      },
      orderBy: { paidAt: 'desc' },
      take: 300,
    }),
    prisma.refund.findMany({
      select: { id: true, amount: true, reason: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.insuranceProvider.findMany({
      select: { id: true, name: true, code: true, phone: true, email: true },
      orderBy: { name: 'asc' },
    }),
    prisma.insuranceClaim.findMany({
      select: {
        id: true,
        claimNumber: true,
        claimedAmount: true,
        approvedAmount: true,
        status: true,
        denialReason: true,
        submittedAt: true,
        provider: { select: { name: true, code: true } },
        invoice: { select: { invoiceCode: true } },
      },
      orderBy: { submittedAt: 'desc' },
      take: 200,
    }),
    prisma.payerContract.findMany({
      select: { id: true, name: true, validFrom: true, validUntil: true, provider: { select: { name: true } } },
      orderBy: { validUntil: 'desc' },
    }),
    prisma.fixedAsset.findMany({
      select: { id: true, assetTag: true, name: true, category: true, purchaseCost: true, depreciation: true, status: true },
      orderBy: { name: 'asc' },
      take: 200,
    }),
    prisma.budget.findMany({
      select: { id: true, fiscalYear: true, allocated: true, spent: true, department: { select: { name: true } } },
      orderBy: { fiscalYear: 'desc' },
    }),
    prisma.taxFiling.findMany({
      select: { id: true, period: true, taxType: true, amount: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.leaveRequest.findMany({
      select: {
        id: true,
        employeeId: true,
        leaveType: true,
        startDate: true,
        endDate: true,
        days: true,
        reason: true,
        status: true,
        employee: { select: { id: true, firstName: true, lastName: true, designation: true, department: { select: { name: true } } } },
      },
      orderBy: { startDate: 'desc' },
      take: 250,
    }),
    prisma.shift.findMany({
      select: {
        id: true,
        employeeId: true,
        date: true,
        shiftType: true,
        startTime: true,
        endTime: true,
        wardName: true,
        status: true,
      },
      orderBy: { date: 'desc' },
      take: 400,
    }),
    prisma.attendance.findMany({
      select: {
        id: true,
        employeeId: true,
        date: true,
        status: true,
        overtime: true,
      },
      orderBy: { date: 'desc' },
      take: 300,
    }),
    prisma.payroll.findMany({
      select: {
        id: true,
        employeeId: true,
        month: true,
        year: true,
        grossSalary: true,
        netSalary: true,
        status: true,
        employee: { select: { firstName: true, lastName: true, employeeCode: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      take: 250,
    }),
    prisma.recruitment.findMany({
      select: { id: true, jobTitle: true, department: true, vacancies: true, status: true, applicants: true, closingDate: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.trainingRecord.findMany({
      select: {
        id: true,
        title: true,
        category: true,
        status: true,
        score: true,
        expiryDate: true,
        employee: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    prisma.credential.findMany({
      select: {
        id: true,
        name: true,
        issuer: true,
        verified: true,
        expiryDate: true,
        employee: { select: { firstName: true, lastName: true, designation: true } },
      },
      take: 150,
    }),
    prisma.privilege.findMany({
      select: {
        id: true,
        privilege: true,
        status: true,
        employee: { select: { firstName: true, lastName: true } },
      },
      take: 150,
    }),
    prisma.trainee.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        traineeCode: true,
        firstName: true,
        lastName: true,
        trainingDesignation: true,
        trainingProgram: true,
        status: true,
        stipend: true,
        department: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    }),
    prisma.iCURecord.findMany({ orderBy: { recordedAt: 'desc' }, take: 120 }),
    prisma.ventilatorLog.findMany({ orderBy: { recordedAt: 'desc' }, take: 120 }),
    prisma.dialysisSession.findMany({ orderBy: { sessionDate: 'desc' }, take: 120 }),
    prisma.chemoProtocol.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.pregnancyRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.toothChart.findMany({ orderBy: { updatedAt: 'desc' }, take: 100 }),
    prisma.eyeRecord.findMany({ orderBy: { recordedAt: 'desc' }, take: 100 }),
    prisma.physioSession.findMany({ orderBy: { sessionAt: 'desc' }, take: 100 }),
    prisma.dietOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.bloodDonor.findMany({ orderBy: { createdAt: 'desc' }, take: 150 }),
    prisma.bloodUnit.findMany({ orderBy: { expiryDate: 'asc' }, take: 200 }),
    prisma.crossmatch.findMany({ orderBy: { testedAt: 'desc' }, take: 100 }),
    prisma.endoscopyProcedure.findMany({ orderBy: { performedAt: 'desc' }, take: 100 }),
    prisma.cardiologyStudy.findMany({ orderBy: { performedAt: 'desc' }, take: 100 }),
    prisma.nursingCarePlan.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.mARRecord.findMany({ orderBy: { administeredAt: 'desc' }, take: 120 }),
    prisma.cSSDCycle.findMany({ orderBy: { ranAt: 'desc' }, take: 100 }),
    prisma.instrumentSet.findMany({ orderBy: { name: 'asc' }, take: 100 }),
    prisma.infectionSurveillance.findMany({ orderBy: { notifiedAt: 'desc' }, take: 100 }),
    prisma.biomedicalAsset.findMany({ orderBy: { name: 'asc' }, take: 150 }),
    prisma.dRGCode.findMany({ orderBy: { code: 'asc' }, take: 100 }),
    prisma.mortuary.findMany({ orderBy: { dateOfDeath: 'desc' }, take: 100 }),
    prisma.housekeepingTask.findMany({ orderBy: { createdAt: 'desc' }, take: 120 }),
    prisma.linenInventory.findMany({ orderBy: { itemName: 'asc' }, take: 100 }),
    prisma.visitorLog.findMany({
      select: { id: true, visitorName: true, badgeNumber: true, visiting: true, checkIn: true, checkOut: true },
      orderBy: { checkIn: 'desc' },
      take: 150,
    }),
    prisma.facilityWorkOrder.findMany({ orderBy: { createdAt: 'desc' }, take: 120 }),
    prisma.vehicle.findMany({ orderBy: { plateNumber: 'asc' } }),
    prisma.cafeteriaMenu.findMany({ orderBy: { name: 'asc' } }),
    prisma.parkingSlot.findMany({ orderBy: { slotCode: 'asc' } }),
    prisma.queue.findMany({ orderBy: { createdAt: 'desc' }, take: 120 }),
    prisma.qualityIndicator.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.qualityAudit.findMany({ orderBy: { auditedAt: 'desc' }, take: 100 }),
    prisma.cAPA.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.incident.findMany({ orderBy: { occurredAt: 'desc' }, take: 100 }),
    prisma.grievance.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 120 }),
    prisma.clinicalAudit.findMany({ orderBy: { auditedAt: 'desc' }, take: 100 }),
    prisma.consent.findMany({
      select: {
        id: true,
        consentType: true,
        title: true,
        status: true,
        signedAt: true,
        patient: { select: { firstName: true, lastName: true, patientCode: true } },
      },
      orderBy: { signedAt: 'desc' },
      take: 120,
    }),
    prisma.integrationEndpoint.findMany({ orderBy: { name: 'asc' } }),
    prisma.hL7Message.findMany({
      select: { id: true, messageType: true, status: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.fHIRResource.findMany({
      select: { id: true, resourceType: true, externalId: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.mPI_Match.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.deviceFeed.findMany({ orderBy: { recordedAt: 'desc' }, take: 120 }),
    prisma.lead.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.referral.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.campaign.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }),
    prisma.healthPackage.findMany({ orderBy: { name: 'asc' } }),
    prisma.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
    prisma.branch.findMany({ orderBy: { name: 'asc' } }),
    prisma.backupLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
    prisma.disasterRecoveryDrill.findMany({ orderBy: { drilledAt: 'desc' }, take: 30 }),
    prisma.hrDocument.findMany({
      select: {
        id: true,
        referenceNumber: true,
        docType: true,
        category: true,
        title: true,
        status: true,
        letterDate: true,
      },
      orderBy: { letterDate: 'desc' },
      take: 100,
    }),
    Promise.all([
      prisma.patient.count({ where: { deletedAt: null } }),
      prisma.employee.count({ where: { deletedAt: null } }),
      prisma.appointment.count({ where: { deletedAt: null } }),
      prisma.invoice.count(),
      prisma.labOrder.count(),
      prisma.medicine.count({ where: { deletedAt: null } }),
      prisma.bed.count(),
    ]),
  ]);

  // Attach active admission metadata to beds without exposing extra nested blobs
  const activeAdmByBed = new Map<string, { patient: { id: string; firstName: string; lastName: string; patientCode: string } }>();
  const activeAdmByPatient = new Map<string, { bedNumber: string; wardName: string }>();
  for (const a of admissions) {
    if (a.status === 'ADMITTED') {
      activeAdmByBed.set(a.bedId, { patient: a.patient });
      activeAdmByPatient.set(a.patientId, {
        bedNumber: a.bed.bedNumber,
        wardName: a.bed.ward.name,
      });
    }
  }

  const enrichedWards = wards.map((w) => ({
    ...w,
    beds: w.beds.map((b) => ({
      ...b,
      activeAdmission: activeAdmByBed.get(b.id) ?? null,
    })),
  }));

  const enrichedEmployees = employees.map((e) => ({
    ...e,
    isDoctor: isDoctorEmployee(e.designation, e.specialization),
  }));

  const enrichedPatients = patients.map((p) => {
    const adm = activeAdmByPatient.get(p.id);
    return {
      ...p,
      isAdmitted: Boolean(adm),
      currentBed: adm ? `${adm.wardName} · ${adm.bedNumber}` : null,
    };
  });

  const tableCounts: Record<string, number> = {
    departments: departments.length,
    employees: enrichedEmployees.length,
    doctors: enrichedEmployees.filter((e) => e.isDoctor).length,
    wards: enrichedWards.length,
    beds: enrichedWards.reduce((s, w) => s + w.beds.length, 0),
    patients: enrichedPatients.length,
    admissions: admissions.length,
    appointments: appointments.length,
    emergencyCases: emergencyCases.length,
    ambulances: ambulances.length,
    operatingTheaters: operatingTheaters.length,
    surgeries: surgeries.length,
    prescriptions: prescriptions.length,
    medicalRecords: medicalRecords.length,
    diagnoses: diagnoses.length,
    labTests: labTests.length,
    labOrders: labOrders.length,
    radiologyOrders: radiologyOrders.length,
    qcSamples: qcSamples.length,
    medicines: medicines.length,
    suppliers: suppliers.length,
    purchaseOrders: purchaseOrders.length,
    stockMovements: stockMovements.length,
    invoices: invoices.length,
    payments: payments.length,
    refunds: refunds.length,
    insuranceProviders: insuranceProviders.length,
    insuranceClaims: insuranceClaims.length,
    payerContracts: payerContracts.length,
    fixedAssets: fixedAssets.length,
    budgets: budgets.length,
    taxFilings: taxFilings.length,
    leaveRequests: leaveRequests.length,
    shifts: shifts.length,
    attendances: attendances.length,
    payrolls: payrolls.length,
    recruitments: recruitments.length,
    trainingRecords: trainingRecords.length,
    credentials: credentials.length,
    privileges: privileges.length,
    trainees: trainees.length,
    icuRecords: icuRecords.length,
    ventilatorLogs: ventilatorLogs.length,
    dialysisSessions: dialysisSessions.length,
    chemoProtocols: chemoProtocols.length,
    pregnancyRecords: pregnancyRecords.length,
    toothCharts: toothCharts.length,
    eyeRecords: eyeRecords.length,
    physioSessions: physioSessions.length,
    dietOrders: dietOrders.length,
    bloodDonors: bloodDonors.length,
    bloodUnits: bloodUnits.length,
    crossmatches: crossmatches.length,
    endoscopyProcedures: endoscopyProcedures.length,
    cardiologyStudies: cardiologyStudies.length,
    nursingCarePlans: nursingCarePlans.length,
    marRecords: marRecords.length,
    cssdCycles: cssdCycles.length,
    instrumentSets: instrumentSets.length,
    infectionSurveillance: infectionSurveillance.length,
    biomedicalAssets: biomedicalAssets.length,
    drgCodes: drgCodes.length,
    mortuary: mortuary.length,
    housekeepingTasks: housekeepingTasks.length,
    linenInventory: linenInventory.length,
    visitorLogs: visitorLogs.length,
    facilityWorkOrders: facilityWorkOrders.length,
    vehicles: vehicles.length,
    cafeteriaMenu: cafeteriaMenu.length,
    parkingSlots: parkingSlots.length,
    queues: queues.length,
    qualityIndicators: qualityIndicators.length,
    qualityAudits: qualityAudits.length,
    capas: capas.length,
    incidents: incidents.length,
    grievances: grievances.length,
    feedbacks: feedbacks.length,
    clinicalAudits: clinicalAudits.length,
    consents: consents.length,
    integrationEndpoints: integrationEndpoints.length,
    hl7Messages: hl7Messages.length,
    fhirResources: fhirResources.length,
    mpiMatches: mpiMatches.length,
    deviceFeeds: deviceFeeds.length,
    leads: leads.length,
    referrals: referrals.length,
    campaigns: campaigns.length,
    healthPackages: healthPackages.length,
    announcements: announcements.length,
    branches: branches.length,
    backupLogs: backupLogs.length,
    disasterDrills: disasterDrills.length,
    hrDocuments: hrDocuments.length,
  };

  const totalRecords = Object.values(tableCounts).reduce((s, n) => s + n, 0);

  return {
    meta: {
      syncedAt: now.toISOString(),
      version: 2,
      tablesIndexed: Object.keys(tableCounts).length,
      totalRecords,
      tableCounts,
      dbTotals: {
        patients: totalCounts[0],
        employees: totalCounts[1],
        appointments: totalCounts[2],
        invoices: totalCounts[3],
        labOrders: totalCounts[4],
        medicines: totalCounts[5],
        beds: totalCounts[6],
      },
      hospitalProfile,
    },
    departments,
    employees: enrichedEmployees,
    wards: enrichedWards,
    patients: enrichedPatients,
    admissions,
    appointments,
    emergencyCases,
    ambulances,
    operatingTheaters,
    surgeries,
    prescriptions,
    medicalRecords,
    diagnoses,
    labTests,
    labOrders,
    radiologyOrders,
    qcSamples,
    medicines,
    suppliers,
    purchaseOrders,
    stockMovements,
    invoices,
    payments,
    refunds,
    insuranceProviders,
    insuranceClaims,
    payerContracts,
    fixedAssets,
    budgets,
    taxFilings,
    leaveRequests,
    shifts,
    attendances,
    payrolls,
    recruitments,
    trainingRecords,
    credentials,
    privileges,
    trainees,
    icuRecords,
    ventilatorLogs,
    dialysisSessions,
    chemoProtocols,
    pregnancyRecords,
    toothCharts,
    eyeRecords,
    physioSessions,
    dietOrders,
    bloodDonors,
    bloodUnits,
    crossmatches,
    endoscopyProcedures,
    cardiologyStudies,
    nursingCarePlans,
    marRecords,
    cssdCycles,
    instrumentSets,
    infectionSurveillance,
    biomedicalAssets,
    drgCodes,
    mortuary,
    housekeepingTasks,
    linenInventory,
    visitorLogs,
    facilityWorkOrders,
    vehicles,
    cafeteriaMenu,
    parkingSlots,
    queues,
    qualityIndicators,
    qualityAudits,
    capas,
    incidents,
    grievances,
    feedbacks,
    clinicalAudits,
    consents,
    integrationEndpoints,
    hl7Messages,
    fhirResources,
    mpiMatches,
    deviceFeeds,
    leads,
    referrals,
    campaigns,
    healthPackages,
    announcements,
    branches,
    backupLogs,
    disasterDrills,
    hrDocuments,
  };
}

/**
 * Full offline database snapshot for the Evercare AI Agent.
 * Covers clinical, inpatient, HR, pharmacy, finance, specialty, operations, and enterprise modules.
 */
router.get('/snapshot', async (_req, res) => {
  try {
    const snapshot = await buildCompleteSnapshot();
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: snapshot, error: null });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      data: null,
      error: err?.message || 'Failed to build complete AI database snapshot',
    });
  }
});

/**
 * Complete CSV knowledge base export covering all hospital domains.
 */
router.get('/dataset.csv', async (_req, res) => {
  try {
    const s = await buildCompleteSnapshot();
    const rows: Array<Record<string, unknown>> = [];
    const ts = s.meta.syncedAt;

    const push = (
      Category: string,
      EntityCode: string,
      Title: string,
      Status: string,
      SecondaryStatus: string,
      Details: string,
      Timestamp = ts,
    ) => {
      rows.push({ Category, EntityCode, Title, Status, SecondaryStatus, Details, Timestamp });
    };

    // Hospital Profile
    if (s.meta.hospitalProfile) {
      const hp = s.meta.hospitalProfile;
      push('HospitalProfile', hp.licenseNo, hp.hospitalNameEn, 'ACTIVE', hp.city, `${hp.address} | Emergency: ${hp.emergencyHotline} | OPD: ${hp.opdHours}`);
    }

    // Departments
    for (const d of s.departments) {
      push('Department', d.code, d.name, d.isActive ? 'ACTIVE' : 'INACTIVE', `Budget: ${d.budget} BDT`, d.description || 'Clinical/Support Department');
    }

    // Wards & Beds
    for (const w of s.wards) {
      for (const b of w.beds) {
        const occ = b.activeAdmission?.patient
          ? ` | Occupant: ${b.activeAdmission.patient.firstName} ${b.activeAdmission.patient.lastName} (${b.activeAdmission.patient.patientCode})`
          : '';
        push('Bed', b.bedNumber, `${w.name} - Bed ${b.bedNumber}`, b.status, w.wardType, `Floor: ${w.floor}, Rate: ${b.dailyRate || w.dailyRate} BDT${occ}`);
      }
    }

    // Employees & Doctors (accurately prefixed!)
    for (const e of s.employees) {
      push(
        e.isDoctor ? 'Doctor' : 'Staff',
        e.employeeCode,
        formatPersonTitle(e.firstName, e.lastName, e.isDoctor),
        e.status,
        e.specialization || e.designation,
        `Dept: ${e.department?.name || 'General'}, Role: ${e.designation}, Fee: ${e.consultationFee ?? 0} BDT, Phone: ${e.phone}`,
      );
    }

    // Patients
    for (const p of s.patients) {
      const v = p.vitals?.[0];
      const vitalStr = v
        ? `HR ${v.heartRate ?? '-'}, SpO2 ${v.spo2 ?? '-'}%, BP ${v.bpSystolic ?? '-'}/${v.bpDiastolic ?? '-'}`
        : 'No vitals';
      const allergyStr = p.allergies?.length ? p.allergies.map((a) => `${a.allergen}(${a.severity})`).join('; ') : 'None';
      push(
        'Patient',
        p.patientCode,
        `${p.firstName} ${p.lastName}`,
        p.isAdmitted ? 'ADMITTED' : p.isActive ? 'ACTIVE' : 'INACTIVE',
        p.bloodGroup || 'Unknown',
        `${p.gender} | Bed: ${p.currentBed || 'OPD'} | ${vitalStr} | Allergies: ${allergyStr}`,
        p.createdAt.toISOString(),
      );
    }

    // Admissions
    for (const a of s.admissions) {
      push(
        'Admission',
        a.admissionCode,
        `${a.patient.firstName} ${a.patient.lastName}`,
        a.status,
        `${a.bed.ward.name} ${a.bed.bedNumber}`,
        `Diagnosis: ${a.diagnosis || 'Pending'}`,
        a.admittedAt.toISOString(),
      );
    }

    // Appointments
    for (const ap of s.appointments) {
      push(
        'Appointment',
        ap.id.slice(0, 8),
        `${ap.patient.firstName} ${ap.patient.lastName}`,
        ap.status,
        ap.visitType,
        `Doctor: Dr. ${ap.doctor.firstName} ${ap.doctor.lastName} | Reason: ${ap.reason || 'OPD'} | Queue: ${ap.queueNumber ?? '-'}`,
        ap.scheduledAt.toISOString(),
      );
    }

    // Emergency Cases
    for (const c of s.emergencyCases) {
      push(
        'EmergencyCase',
        c.id.slice(0, 8),
        c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : c.patientName,
        c.status,
        `Triage: ${c.triageLevel}`,
        `Complaint: ${c.chiefComplaint}, Bed: ${c.bedRef || 'Triage'}`,
        c.arrivedAt.toISOString(),
      );
    }

    // Ambulances
    for (const a of s.ambulances) {
      push('Ambulance', a.plateNumber, `${a.plateNumber} (${a.vehicleType})`, a.status, a.vehicleType, `Driver: ${a.driverName || 'Standby'}`);
    }

    // Operating Theaters & Surgeries
    for (const ot of s.operatingTheaters) {
      push('OperatingTheater', ot.id.slice(0, 8), ot.name, ot.status, ot.specialty, `Specialty: ${ot.specialty}`);
    }
    for (const sg of s.surgeries) {
      push('Surgery', sg.id.slice(0, 8), sg.procedureName, sg.status, sg.theater.name, `Patient: ${sg.patient.firstName} ${sg.patient.lastName} (${sg.patient.patientCode}), Duration: ${sg.durationMin}m`, sg.scheduledAt.toISOString());
    }

    // Prescriptions
    for (const rx of s.prescriptions) {
      push('Prescription', rx.id.slice(0, 8), `${rx.patient.firstName} ${rx.patient.lastName}`, rx.status, `Items: ${rx.items.length}`, `Dr. ${rx.doctor.firstName} ${rx.doctor.lastName} | ${rx.items.map((i) => i.medicineName).join(', ')}`, rx.createdAt.toISOString());
    }

    // Lab Tests & Orders
    for (const lt of s.labTests) {
      push('LabTestCatalog', lt.code, lt.name, 'ACTIVE', lt.category, `Price: ${lt.price} BDT | Range: ${lt.normalRange || '-'} ${lt.unit || ''} | TAT: ${lt.turnaroundHrs}h`);
    }
    for (const lo of s.labOrders) {
      const abnormal = lo.items.filter((i) => i.isAbnormal).length;
      push('LabOrder', lo.orderCode, `${lo.patient.firstName} ${lo.patient.lastName}`, lo.status, lo.priority, `Tests: ${lo.items.length}, Abnormal: ${abnormal}`, lo.orderedAt.toISOString());
    }

    // Radiology Orders
    for (const ro of s.radiologyOrders) {
      push('RadiologyOrder', ro.id.slice(0, 8), ro.studyName, ro.status, ro.modality, `Patient: ${ro.patient.firstName} ${ro.patient.lastName} | Price: ${ro.price} BDT`, ro.createdAt.toISOString());
    }

    // Pharmacy Medicines
    for (const m of s.medicines) {
      const totalStock = m.batches.reduce((sum, b) => sum + b.quantity, 0);
      const nextExp = m.batches[0]?.expiryDate ? m.batches[0].expiryDate.toISOString().slice(0, 10) : 'N/A';
      push(
        'PharmacyMedicine',
        m.code,
        `${m.name} ${m.strength || ''}`.trim(),
        totalStock > m.reorderLevel ? 'IN_STOCK' : totalStock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
        m.category || m.dosageForm,
        `Generic: ${m.genericName}, Stock: ${totalStock}, Reorder: ${m.reorderLevel}, Price: ${m.unitPrice} BDT, Nearest Exp: ${nextExp}`,
      );
    }

    // Suppliers & POs
    for (const sup of s.suppliers) {
      push('Supplier', sup.id.slice(0, 8), sup.name, 'ACTIVE', `Rating: ${sup.rating}`, `Phone: ${sup.phone || '-'}, Email: ${sup.email || '-'}`);
    }
    for (const po of s.purchaseOrders) {
      push('PurchaseOrder', po.poNumber, po.supplier.name, po.status, `Total: ${po.totalCost} BDT`, `Ordered: ${po.orderedAt.toISOString().slice(0, 10)}`, po.orderedAt.toISOString());
    }

    // Invoices, Payments & Insurance Claims
    for (const inv of s.invoices) {
      const due = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
      push('Invoice', inv.invoiceCode, `${inv.patient.firstName} ${inv.patient.lastName}`, inv.status, `Total: ${inv.totalAmount} BDT`, `Paid: ${inv.paidAmount} BDT, Balance Due: ${due} BDT`, inv.createdAt.toISOString());
    }
    for (const pay of s.payments) {
      push('Payment', pay.paymentCode, `${pay.patient.firstName} ${pay.patient.lastName}`, 'PAID', pay.method, `Amount: ${pay.amount} BDT | Invoice: ${pay.invoice.invoiceCode}`, pay.paidAt.toISOString());
    }
    for (const cl of s.insuranceClaims) {
      push('InsuranceClaim', cl.claimNumber, cl.provider.name, cl.status, `Claimed: ${cl.claimedAmount} BDT`, `Approved: ${cl.approvedAmount ?? 0} BDT | Invoice: ${cl.invoice.invoiceCode}`, cl.submittedAt.toISOString());
    }

    // Leaves, Payroll, Recruitment, Trainees
    for (const l of s.leaveRequests) {
      push('LeaveRequest', l.id.slice(0, 8), `${l.employee.firstName} ${l.employee.lastName}`, l.status, l.leaveType, `${l.days} day(s) | ${l.reason}`, l.startDate.toISOString());
    }
    for (const r of s.recruitments) {
      push('Recruitment', r.id.slice(0, 8), r.jobTitle, r.status, r.department, `Vacancies: ${r.vacancies}, Applicants: ${r.applicants}`);
    }
    for (const t of s.trainees) {
      push('Trainee', t.traineeCode, `${t.firstName} ${t.lastName}`, t.status, t.trainingProgram, `Dept: ${t.department?.name || '-'} | Stipend: ${t.stipend} BDT`);
    }

    // Specialty (Blood Bank, ICU, Dialysis, Chemo, Cardiology, Endoscopy)
    for (const bu of s.bloodUnits) {
      push('BloodUnit', bu.bagCode, `${bu.bloodGroup} ${bu.component}`, bu.status, bu.bloodGroup, `Expiry: ${bu.expiryDate.toISOString().slice(0, 10)}`);
    }
    for (const bd of s.bloodDonors) {
      push('BloodDonor', bd.id.slice(0, 8), bd.fullName, 'ACTIVE', bd.bloodGroup, `Phone: ${bd.phone}`);
    }
    for (const icu of s.icuRecords) {
      push('ICURecord', icu.id.slice(0, 8), `ICU Patient ${icu.patientId.slice(0, 6)}`, `NEWS2:${icu.news2Score}`, `SOFA:${icu.sofaScore}`, icu.notes || 'ICU monitoring', icu.recordedAt.toISOString());
    }
    for (const d of s.dialysisSessions) {
      push('DialysisSession', d.machineCode, `Dialysis ${d.zone}`, d.zone, `Kt/V: ${d.ktvValue ?? '-'}`, d.notes || 'Renal session', d.sessionDate.toISOString());
    }

    // Operations & Support
    for (const ba of s.biomedicalAssets) {
      push('BiomedicalAsset', ba.assetCode, ba.name, ba.status, ba.department, `Next Cal: ${ba.nextCalibration ? ba.nextCalibration.toISOString().slice(0, 10) : '-'}`);
    }
    for (const wo of s.facilityWorkOrders) {
      push('FacilityWorkOrder', wo.id.slice(0, 8), wo.title, wo.status, wo.category, `Priority: ${wo.priority}`, wo.createdAt.toISOString());
    }
    for (const m of s.mortuary) {
      push('Mortuary', m.compartment, m.deceasedName, m.status, m.compartment, `Cause: ${m.causeOfDeath || '-'}`, m.dateOfDeath.toISOString());
    }
    for (const l of s.linenInventory) {
      push('LinenInventory', l.id.slice(0, 8), l.itemName, l.inStock >= l.parLevel ? 'OK' : 'LOW', `Par: ${l.parLevel}`, `In Stock: ${l.inStock}, Soiled: ${l.soiled}`);
    }
    for (const v of s.vehicles) {
      push('Vehicle', v.plateNumber, `${v.plateNumber} (${v.type})`, v.status, v.type, `Driver: ${v.driverName || '-'}`);
    }
    for (const p of s.parkingSlots) {
      push('ParkingSlot', p.slotCode, `${p.zone} - ${p.slotCode}`, p.status, p.zone, `Occupied By: ${p.occupiedBy || 'Free'}`);
    }

    // Quality, Grievances, Branches, Health Packages, Announcements
    for (const qi of s.qualityIndicators) {
      push('QualityIndicator', qi.id.slice(0, 8), qi.name, qi.actual >= qi.target ? 'ON_TARGET' : 'BELOW_TARGET', qi.period, `Actual: ${qi.actual}${qi.unit}, Target: ${qi.target}${qi.unit}`);
    }
    for (const ca of s.capas) {
      push('CAPA', ca.id.slice(0, 8), ca.title, ca.status, ca.owner || 'Unassigned', `Root Cause: ${ca.rootCause}`);
    }
    for (const g of s.grievances) {
      push('Grievance', g.id.slice(0, 8), g.category, g.status, g.source, g.summary, g.createdAt.toISOString());
    }
    for (const hp of s.healthPackages) {
      push('HealthPackage', hp.id.slice(0, 8), hp.name, hp.isActive ? 'ACTIVE' : 'INACTIVE', `${hp.price} BDT`, hp.description || 'Wellness screening package');
    }
    for (const br of s.branches) {
      push('Branch', br.code, br.name, br.isMain ? 'MAIN' : 'BRANCH', br.city, `Hospital branch in ${br.city}`);
    }
    for (const an of s.announcements) {
      push('Announcement', an.id.slice(0, 8), an.title, 'PUBLISHED', an.audience, an.body, an.createdAt.toISOString());
    }

    sendSpreadsheet(res, rows, `evercare-hms-complete-ai-dataset-${new Date().toISOString().slice(0, 10)}`);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      data: null,
      error: err?.message || 'Failed to export complete AI dataset CSV',
    });
  }
});

export default router;
