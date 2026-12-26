import { prisma } from './prisma';

const pad = (n: number) => String(n).padStart(4, '0');

function maxNumericSuffix(codes: Array<string | null | undefined>, prefix: string): number {
  const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let max = 0;
  for (const code of codes) {
    if (!code) continue;
    const m = String(code).trim().match(re);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max;
}

export async function nextCode(prefix: 'EMP' | 'PAT' | 'ADM' | 'LAB' | 'INV' | 'PAY' | 'MED' | 'PO'): Promise<string> {
  if (prefix === 'EMP') {
    const rows = await prisma.employee.findMany({ select: { employeeCode: true } });
    return `EMP-${pad(maxNumericSuffix(rows.map((r) => r.employeeCode), prefix) + 1)}`;
  }
  if (prefix === 'PAT') {
    const rows = await prisma.patient.findMany({ select: { patientCode: true } });
    return `PAT-${pad(maxNumericSuffix(rows.map((r) => r.patientCode), prefix) + 1)}`;
  }
  if (prefix === 'ADM') {
    const rows = await prisma.admission.findMany({ select: { admissionCode: true } });
    return `ADM-${pad(maxNumericSuffix(rows.map((r) => r.admissionCode), prefix) + 1)}`;
  }
  if (prefix === 'LAB') {
    const rows = await prisma.labOrder.findMany({ select: { orderCode: true } });
    return `LAB-${pad(maxNumericSuffix(rows.map((r) => r.orderCode), prefix) + 1)}`;
  }
  if (prefix === 'INV') {
    const rows = await prisma.invoice.findMany({ select: { invoiceCode: true } });
    return `INV-${pad(maxNumericSuffix(rows.map((r) => r.invoiceCode), prefix) + 1)}`;
  }
  if (prefix === 'MED') {
    const rows = await prisma.medicine.findMany({ select: { code: true } });
    return `MED-${pad(maxNumericSuffix(rows.map((r) => r.code), prefix) + 1)}`;
  }
  if (prefix === 'PO') {
    const rows = await prisma.purchaseOrder.findMany({ select: { poNumber: true } });
    return `PO-${pad(maxNumericSuffix(rows.map((r) => r.poNumber), prefix) + 1)}`;
  }
  const rows = await prisma.payment.findMany({ select: { paymentCode: true } });
  return `PAY-${pad(maxNumericSuffix(rows.map((r) => r.paymentCode), prefix) + 1)}`;
}
