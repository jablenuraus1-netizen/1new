import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { sendSpreadsheet } from '../services/export.service';

const router = Router();

router.get('/dataset.csv', async (_req, res) => {
  try {
    const [wards, employees, emergencyCases, medicines, invoices] = await Promise.all([
      prisma.ward.findMany({ include: { beds: true } }),
      prisma.employee.findMany({ include: { department: true } }),
      prisma.emergencyCase.findMany({ include: { patient: true } }),
      prisma.medicine.findMany({ include: { batches: true } }),
      prisma.invoice.findMany({ include: { patient: true } }),
    ]);

    const datasetRows: Array<Record<string, unknown>> = [];

    // Wards & Beds
    for (const w of wards) {
      for (const b of w.beds) {
        datasetRows.push({
          Category: 'Bed',
          EntityCode: b.bedNumber,
          Title: `${w.name} - Bed ${b.bedNumber}`,
          Status: b.status,
          SecondaryStatus: w.wardType,
          Details: `Floor: ${w.floor}, Rate: ${w.dailyRate} BDT`,
          Timestamp: new Date().toISOString(),
        });
      }
    }

    // Employees / Doctors
    for (const e of employees) {
      const isDoc = /(doctor|consultant|physician|surgeon|cardiologist|neurologist|pediatrician|internist)/i.test(`${e.designation} ${e.specialization}`);
      datasetRows.push({
        Category: isDoc ? 'Doctor' : 'Staff',
        EntityCode: e.employeeCode,
        Title: `Dr. ${e.firstName} ${e.lastName}`,
        Status: e.status,
        SecondaryStatus: e.specialization || e.designation,
        Details: `Dept: ${e.department?.name || 'General'}, Fee: ${e.consultationFee ?? 0} BDT`,
        Timestamp: new Date().toISOString(),
      });
    }

    // Emergency Cases
    for (const c of emergencyCases) {
      datasetRows.push({
        Category: 'EmergencyCase',
        EntityCode: c.id.slice(0, 8),
        Title: c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : c.patientName,
        Status: c.status,
        SecondaryStatus: `Triage: ${c.triageLevel}`,
        Details: `Complaint: ${c.chiefComplaint}, Bed: ${c.bedRef || 'Triage'}`,
        Timestamp: c.arrivedAt.toISOString(),
      });
    }

    // Pharmacy Medicines & Stock
    for (const m of medicines) {
      const totalStock = m.batches.reduce((sum, b) => sum + b.quantity, 0);
      datasetRows.push({
        Category: 'PharmacyMedicine',
        EntityCode: m.code,
        Title: `${m.name} ${m.strength || ''}`,
        Status: totalStock > m.reorderLevel ? 'IN_STOCK' : totalStock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK',
        SecondaryStatus: m.category || m.dosageForm,
        Details: `Stock: ${totalStock}, Reorder: ${m.reorderLevel}, Price: ${m.unitPrice} BDT`,
        Timestamp: new Date().toISOString(),
      });
    }

    // Invoices / Billing
    for (const inv of invoices) {
      datasetRows.push({
        Category: 'Invoice',
        EntityCode: inv.invoiceCode,
        Title: inv.patient ? `${inv.patient.firstName} ${inv.patient.lastName}` : 'Patient Invoice',
        Status: inv.status,
        SecondaryStatus: `Total: ${inv.totalAmount} BDT`,
        Details: `Paid: ${inv.paidAmount} BDT, Balance Due: ${Number(inv.totalAmount) - Number(inv.paidAmount)} BDT`,
        Timestamp: inv.createdAt.toISOString(),
      });
    }

    sendSpreadsheet(res, datasetRows, `evercare-hms-ai-dataset-${new Date().toISOString().slice(0, 10)}`);
  } catch (err: any) {
    res.status(500).json({ success: false, data: null, error: err?.message || 'Failed to export AI dataset CSV' });
  }
});

export default router;
