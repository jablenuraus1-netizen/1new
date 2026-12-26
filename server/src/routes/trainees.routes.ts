import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { sendSpreadsheet } from '../services/export.service';
import { nextCode } from '../utils/codeGenerator';
import { mapPrismaError, normalizeEmail, sendDuplicate } from '../utils/duplicateCheck';

const router = Router();
router.use(authenticate);

const TRAINEE_STATUSES = [
  'APPLIED',
  'ENROLLED',
  'ACTIVE',
  'EXTENDED',
  'COMPLETED',
  'WITHDRAWN',
  'TERMINATED',
  'CONVERTED',
] as const;

const createTraineeSchema = z.object({
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.string().email(),
  phone: z.string().min(5).max(30),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER']).default('OTHER'),
  dateOfBirth: z.string().optional().nullable(),
  address: z.string().max(240).optional().nullable(),
  emergencyContact: z.string().max(120).optional().nullable(),
  avatarUrl: z.string().max(2_000_000).optional().or(z.literal('')).nullable(),
  departmentId: z.string().optional().nullable(),
  trainingDesignation: z.string().min(1).max(120),
  trainingProgram: z.string().min(1).max(160),
  supervisorId: z.string().optional().nullable(),
  startDate: z.string().optional(),
  endDate: z.string().optional().nullable(),
  durationMonths: z.coerce.number().int().min(1).max(60).default(6),
  stipend: z.coerce.number().min(0).default(0),
  status: z.enum(TRAINEE_STATUSES).default('APPLIED'),
  notes: z.string().max(1000).optional().nullable(),
});

const statusTransitionSchema = z.object({
  status: z.enum(TRAINEE_STATUSES),
  endDate: z.string().optional().nullable(),
  completionDate: z.string().optional().nullable(),
  notes: z.string().max(1000).optional().nullable(),
});

const attendanceSchema = z.object({
  date: z.string().min(8),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE']),
  notes: z.string().max(500).optional().nullable(),
});

const evaluationSchema = z.object({
  evaluatorId: z.string().optional().nullable(),
  evaluatorName: z.string().min(1).max(120),
  evaluationDate: z.string().optional(),
  periodLabel: z.string().min(1).max(80),
  technicalScore: z.coerce.number().int().min(0).max(100),
  conductScore: z.coerce.number().int().min(0).max(100),
  attendanceScore: z.coerce.number().int().min(0).max(100),
  supervisorRemarks: z.string().max(1000).optional().nullable(),
  recommendation: z.enum(['CONTINUE', 'EXTEND', 'COMPLETE', 'CONVERT', 'TERMINATE']).default('CONTINUE'),
});

const documentSchema = z.object({
  title: z.string().min(1).max(160),
  docType: z.string().min(1).max(80),
  fileUrl: z.string().min(1).max(2000).refine(
    (v) => v.startsWith('/uploads/') || v.startsWith('https://') || v.startsWith('http://'),
    'Document URL must be an uploaded file path or http(s) URL',
  ),
});

const convertSchema = z.object({
  designation: z.string().min(1).max(120).optional(),
  employmentType: z.enum([
    'PERMANENT', 'CONTRACTUAL', 'TEMPORARY', 'PROBATIONARY',
    'FULL_TIME', 'PART_TIME', 'CONTRACT', 'CONSULTANT', 'OTHER',
  ]).default('PROBATIONARY'),
  baseSalary: z.coerce.number().min(0).default(0),
});

async function nextTraineeCode(): Promise<string> {
  const existing = await prisma.trainee.findMany({ select: { traineeCode: true } });
  let maxNum = 0;
  for (const row of existing) {
    const m = /^TRN-(\d+)$/.exec(row.traineeCode);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `TRN-${String(maxNum + 1).padStart(4, '0')}`;
}

function computeRating(score: number): string {
  if (score >= 85) return 'EXCELLENT';
  if (score >= 70) return 'GOOD';
  if (score >= 50) return 'SATISFACTORY';
  return 'NEEDS_IMPROVEMENT';
}

router.get('/summary', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86400_000);
  const trainees = await prisma.trainee.findMany({
    where: { deletedAt: null },
    include: {
      department: { select: { id: true, name: true } },
      evaluations: { select: { id: true } },
      attendances: { select: { status: true } },
    },
  });

  const statusCounts: Record<string, number> = {};
  const deptCounts: Record<string, number> = {};
  let active = 0;
  let completed = 0;
  let upcomingCompletions = 0;
  let pendingEvaluations = 0;
  let totalAttRecords = 0;
  let presentAttRecords = 0;

  for (const t of trainees) {
    statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
    const deptName = t.department?.name ?? 'Unassigned';
    deptCounts[deptName] = (deptCounts[deptName] ?? 0) + 1;
    if (['ENROLLED', 'ACTIVE', 'EXTENDED'].includes(t.status)) {
      active++;
      if (t.endDate && t.endDate >= now && t.endDate <= in30Days) upcomingCompletions++;
      if (t.evaluations.length === 0) pendingEvaluations++;
    }
    if (t.status === 'COMPLETED' || t.status === 'CONVERTED') completed++;
    for (const a of t.attendances) {
      totalAttRecords++;
      if (a.status === 'PRESENT' || a.status === 'LATE' || a.status === 'HALF_DAY') presentAttRecords++;
    }
  }

  return ok(res, {
    total: trainees.length,
    active,
    completed,
    upcomingCompletions,
    pendingEvaluations,
    attendanceRatePct: totalAttRecords > 0 ? Math.round((presentAttRecords / totalAttRecords) * 100) : null,
    statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
    departmentBreakdown: Object.entries(deptCounts).map(([department, count]) => ({ department, count })),
  });
});

router.get('/export/csv', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  const rows = await prisma.trainee.findMany({
    where: { deletedAt: null },
    orderBy: { traineeCode: 'asc' },
    include: {
      department: { select: { name: true } },
      supervisor: { select: { firstName: true, lastName: true, employeeCode: true } },
    },
  });
  sendSpreadsheet(
    res,
    rows.map((t) => ({
      TraineeID: t.traineeCode,
      Name: `${t.firstName} ${t.lastName}`,
      Email: t.email,
      Phone: t.phone,
      Department: t.department?.name ?? '',
      Designation: t.trainingDesignation,
      Program: t.trainingProgram,
      Supervisor: t.supervisor ? `${t.supervisor.firstName} ${t.supervisor.lastName} (${t.supervisor.employeeCode})` : '',
      StartDate: t.startDate.toISOString().slice(0, 10),
      EndDate: t.endDate ? t.endDate.toISOString().slice(0, 10) : '',
      DurationMonths: t.durationMonths,
      StipendBDT: t.stipend,
      Status: t.status,
    })),
    'trainees-export',
  );
});

router.get('/', requireRoles('ADMIN', 'HR'), async (req, res) => {
  const search = String(req.query.search ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const departmentId = String(req.query.departmentId ?? '').trim();
  const where: any = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search } },
            { lastName: { contains: search } },
            { email: { contains: search } },
            { traineeCode: { contains: search } },
            { trainingProgram: { contains: search } },
            { trainingDesignation: { contains: search } },
          ],
        }
      : {}),
  };

  const items = await prisma.trainee.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      department: { select: { id: true, name: true, code: true } },
      supervisor: { select: { id: true, employeeCode: true, firstName: true, lastName: true, designation: true } },
      _count: { select: { attendances: true, evaluations: true, documents: true, hrDocuments: true } },
    },
  });
  return ok(res, items);
});

router.get('/:id', requireRoles('ADMIN', 'HR'), async (req, res) => {
  const trainee = await prisma.trainee.findUnique({
    where: { id: String(req.params.id) },
    include: {
      department: true,
      supervisor: { select: { id: true, employeeCode: true, firstName: true, lastName: true, designation: true } },
      attendances: { orderBy: { date: 'desc' }, take: 60 },
      evaluations: { orderBy: { evaluationDate: 'desc' } },
      documents: { orderBy: { uploadedAt: 'desc' } },
      hrDocuments: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!trainee || trainee.deletedAt) return fail(res, 'Trainee not found', 404);
  return ok(res, trainee);
});

router.post('/', requireRoles('ADMIN', 'HR'), validateBody(createTraineeSchema), async (req: AuthRequest, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const dup = await prisma.trainee.findUnique({ where: { email } });
    if (dup) {
      return sendDuplicate(res, `A trainee record with email ${email} already exists (${dup.traineeCode}).`);
    }
    const traineeCode = await nextTraineeCode();
    const startDate = req.body.startDate ? new Date(req.body.startDate) : new Date();
    let endDate: Date | null = req.body.endDate ? new Date(req.body.endDate) : null;
    if (!endDate && req.body.durationMonths) {
      endDate = new Date(startDate);
      endDate.setMonth(endDate.getMonth() + Number(req.body.durationMonths));
    }
    const created = await prisma.trainee.create({
      data: {
        traineeCode,
        firstName: req.body.firstName.trim(),
        lastName: req.body.lastName.trim(),
        email,
        phone: req.body.phone.trim(),
        gender: req.body.gender,
        dateOfBirth: req.body.dateOfBirth ? new Date(req.body.dateOfBirth) : null,
        address: req.body.address?.trim() || null,
        emergencyContact: req.body.emergencyContact?.trim() || null,
        avatarUrl: req.body.avatarUrl?.trim() || null,
        departmentId: req.body.departmentId || null,
        trainingDesignation: req.body.trainingDesignation.trim(),
        trainingProgram: req.body.trainingProgram.trim(),
        supervisorId: req.body.supervisorId || null,
        startDate,
        endDate,
        durationMonths: Number(req.body.durationMonths),
        stipend: Number(req.body.stipend),
        status: req.body.status,
        notes: req.body.notes?.trim() || null,
      },
      include: {
        department: { select: { id: true, name: true } },
        supervisor: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      },
    });
    await writeAudit(req, 'CREATE', 'Trainee', created.id, null, created);
    return ok(res, created, 201);
  } catch (err) {
    const mapped = mapPrismaError(err, 'trainee');
    if (mapped) return mapped.isDuplicate ? sendDuplicate(res, mapped.message) : fail(res, mapped.message, mapped.status);
    throw err;
  }
});

router.patch('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const before = await prisma.trainee.findUnique({ where: { id } });
  if (!before || before.deletedAt) return fail(res, 'Trainee not found', 404);
  try {
    const b = req.body ?? {};
    const patch: any = {};
    for (const k of ['firstName', 'lastName', 'phone', 'gender', 'address', 'emergencyContact', 'trainingDesignation', 'trainingProgram', 'notes'] as const) {
      if (k in b) patch[k] = typeof b[k] === 'string' ? b[k].trim() || null : b[k];
    }
    if ('email' in b && b.email) patch.email = normalizeEmail(String(b.email));
    if ('departmentId' in b) patch.departmentId = b.departmentId || null;
    if ('supervisorId' in b) patch.supervisorId = b.supervisorId || null;
    if ('avatarUrl' in b) patch.avatarUrl = b.avatarUrl ? String(b.avatarUrl).trim() : null;
    if ('startDate' in b && b.startDate) patch.startDate = new Date(b.startDate);
    if ('endDate' in b) patch.endDate = b.endDate ? new Date(b.endDate) : null;
    if ('dateOfBirth' in b) patch.dateOfBirth = b.dateOfBirth ? new Date(b.dateOfBirth) : null;
    if ('durationMonths' in b) patch.durationMonths = Math.max(1, Number(b.durationMonths));
    if ('stipend' in b) patch.stipend = Math.max(0, Number(b.stipend));

    const updated = await prisma.trainee.update({
      where: { id },
      data: patch,
      include: {
        department: { select: { id: true, name: true } },
        supervisor: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      },
    });
    await writeAudit(req, 'UPDATE', 'Trainee', id, before, updated);
    return ok(res, updated);
  } catch (err) {
    const mapped = mapPrismaError(err, 'trainee');
    if (mapped) return mapped.isDuplicate ? sendDuplicate(res, mapped.message) : fail(res, mapped.message, mapped.status);
    throw err;
  }
});

router.post('/:id/status', requireRoles('ADMIN', 'HR'), validateBody(statusTransitionSchema), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const before = await prisma.trainee.findUnique({ where: { id } });
  if (!before || before.deletedAt) return fail(res, 'Trainee not found', 404);
  const nextStatus = req.body.status;
  const updated = await prisma.trainee.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(req.body.endDate ? { endDate: new Date(req.body.endDate) } : {}),
      ...(nextStatus === 'COMPLETED' ? { completionDate: req.body.completionDate ? new Date(req.body.completionDate) : new Date() } : {}),
      ...(req.body.notes ? { notes: `${before.notes ? before.notes + '\n' : ''}[${new Date().toISOString().slice(0, 10)} → ${nextStatus}] ${req.body.notes}` } : {}),
    },
  });
  await writeAudit(req, 'STATUS_CHANGE', 'Trainee', id, { status: before.status }, { status: nextStatus, notes: req.body.notes });
  return ok(res, updated);
});

router.post('/:id/attendance', requireRoles('ADMIN', 'HR'), validateBody(attendanceSchema), async (req: AuthRequest, res) => {
  const traineeId = String(req.params.id);
  const trainee = await prisma.trainee.findUnique({ where: { id: traineeId } });
  if (!trainee || trainee.deletedAt) return fail(res, 'Trainee not found', 404);
  const dateObj = new Date(req.body.date);
  dateObj.setUTCHours(0, 0, 0, 0);
  const rec = await prisma.traineeAttendance.upsert({
    where: { traineeId_date: { traineeId, date: dateObj } },
    update: { status: req.body.status, notes: req.body.notes?.trim() || null },
    create: {
      traineeId,
      date: dateObj,
      status: req.body.status,
      notes: req.body.notes?.trim() || null,
    },
  });
  await writeAudit(req, 'UPSERT', 'TraineeAttendance', rec.id, null, rec);
  return ok(res, rec, 201);
});

router.post('/:id/evaluations', requireRoles('ADMIN', 'HR'), validateBody(evaluationSchema), async (req: AuthRequest, res) => {
  const traineeId = String(req.params.id);
  const trainee = await prisma.trainee.findUnique({ where: { id: traineeId } });
  if (!trainee || trainee.deletedAt) return fail(res, 'Trainee not found', 404);
  const overallScore = Math.round((req.body.technicalScore + req.body.conductScore + req.body.attendanceScore) / 3);
  const created = await prisma.traineeEvaluation.create({
    data: {
      traineeId,
      evaluatorId: req.body.evaluatorId || null,
      evaluatorName: req.body.evaluatorName.trim(),
      evaluationDate: req.body.evaluationDate ? new Date(req.body.evaluationDate) : new Date(),
      periodLabel: req.body.periodLabel.trim(),
      technicalScore: req.body.technicalScore,
      conductScore: req.body.conductScore,
      attendanceScore: req.body.attendanceScore,
      overallScore,
      rating: computeRating(overallScore),
      supervisorRemarks: req.body.supervisorRemarks?.trim() || null,
      recommendation: req.body.recommendation,
    },
  });
  await writeAudit(req, 'CREATE', 'TraineeEvaluation', created.id, null, created);
  return ok(res, created, 201);
});

router.post('/:id/documents', requireRoles('ADMIN', 'HR'), validateBody(documentSchema), async (req: AuthRequest, res) => {
  const traineeId = String(req.params.id);
  const trainee = await prisma.trainee.findUnique({ where: { id: traineeId } });
  if (!trainee || trainee.deletedAt) return fail(res, 'Trainee not found', 404);
  const created = await prisma.traineeDocument.create({
    data: {
      traineeId,
      title: req.body.title.trim(),
      docType: req.body.docType.trim(),
      fileUrl: req.body.fileUrl.trim(),
    },
  });
  await writeAudit(req, 'CREATE', 'TraineeDocument', created.id, null, created);
  return ok(res, created, 201);
});

router.post('/:id/convert-to-employee', requireRoles('ADMIN', 'HR'), validateBody(convertSchema), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const trainee = await prisma.trainee.findUnique({ where: { id } });
  if (!trainee || trainee.deletedAt) return fail(res, 'Trainee not found', 404);
  if (trainee.convertedEmployeeId) {
    return fail(res, 'This trainee has already been converted to an employee.', 409);
  }
  const existingEmp = await prisma.employee.findUnique({ where: { email: trainee.email } });
  if (existingEmp) {
    return fail(res, `An employee with email ${trainee.email} already exists (${existingEmp.employeeCode}).`, 409);
  }

  const employeeCode = await nextCode('EMP');
  const [employee, updatedTrainee] = await prisma.$transaction([
    prisma.employee.create({
      data: {
        employeeCode,
        firstName: trainee.firstName,
        lastName: trainee.lastName,
        email: trainee.email,
        phone: trainee.phone,
        gender: trainee.gender,
        dateOfBirth: trainee.dateOfBirth,
        address: trainee.address,
        emergencyContact: trainee.emergencyContact,
        avatarUrl: trainee.avatarUrl,
        departmentId: trainee.departmentId,
        designation: req.body.designation || trainee.trainingDesignation,
        employmentType: req.body.employmentType,
        baseSalary: Number(req.body.baseSalary),
        status: 'ACTIVE',
      },
    }),
    prisma.trainee.update({
      where: { id },
      data: {
        status: 'CONVERTED',
        completionDate: trainee.completionDate ?? new Date(),
      },
    }),
  ]);
  await prisma.trainee.update({ where: { id }, data: { convertedEmployeeId: employee.id } });
  await writeAudit(req, 'CONVERT_TO_EMPLOYEE', 'Trainee', id, { status: trainee.status }, { employeeId: employee.id, employeeCode });
  return ok(res, { employee, trainee: { ...updatedTrainee, convertedEmployeeId: employee.id } }, 201);
});

router.delete('/:id', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const before = await prisma.trainee.findUnique({ where: { id } });
  if (!before || before.deletedAt) return fail(res, 'Trainee not found', 404);
  await prisma.trainee.update({ where: { id }, data: { deletedAt: new Date() } });
  await writeAudit(req, 'DELETE', 'Trainee', id, before, null);
  return ok(res, { deleted: true });
});

export default router;
