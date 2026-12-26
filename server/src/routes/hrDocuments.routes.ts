import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { requireRoles } from '../middleware/rbac.middleware';
import { validateBody } from '../middleware/validate.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { sendSpreadsheet } from '../services/export.service';
import {
  HR_DOCUMENT_CATALOG,
  ensureDefaultHrTemplates,
  formatDateLocalized,
  formatMoneyLocalized,
  getCatalogMeta,
  renderTemplateText,
  toBengaliDigits,
} from '../services/hrTemplates';
import { renderHrDocumentPdfBuffer } from '../services/hrPdf.service';

const router = Router();
router.use(authenticate);

const DOC_TYPES = HR_DOCUMENT_CATALOG.map((c) => c.docType) as [string, ...string[]];

const templateUpdateSchema = z.object({
  titleEn: z.string().min(1).max(200),
  titleBn: z.string().min(1).max(200),
  subjectEn: z.string().min(1).max(300),
  subjectBn: z.string().min(1).max(300),
  bodyEn: z.string().min(5).max(8000),
  bodyBn: z.string().min(5).max(8000),
  closingEn: z.string().min(1).max(500),
  closingBn: z.string().min(1).max(500),
  bilingualOrder: z.enum(['BN_FIRST', 'EN_FIRST']).default('BN_FIRST'),
  requiresApproval: z.boolean().default(false),
});

const previewSchema = z.object({
  docType: z.enum(DOC_TYPES),
  recipientType: z.enum(['EMPLOYEE', 'TRAINEE']),
  employeeId: z.string().optional().nullable(),
  traineeId: z.string().optional().nullable(),
  languageMode: z.enum(['BN', 'EN', 'BILINGUAL']).default('EN'),
  bilingualOrder: z.enum(['BN_FIRST', 'EN_FIRST']).default('BN_FIRST'),
  localizeDigits: z.boolean().default(false),
  letterDate: z.string().optional(),
  effectiveDate: z.string().optional().nullable(),
  terminationDate: z.string().optional().nullable(),
  lastWorkingDay: z.string().optional().nullable(),
  noticePeriod: z.string().max(120).optional().nullable(),
  reason: z.string().max(1000).optional().nullable(),
  remarks: z.string().max(1000).optional().nullable(),
  authorizedSignatory: z.string().min(1).max(160).default('Director of Human Resources'),
  signatoryDesignation: z.string().min(1).max(160).default('Head of Human Resources'),
  referenceNumber: z.string().max(60).optional().nullable(),
});

const createDocSchema = previewSchema.extend({
  title: z.string().min(1).max(240).optional(),
  subject: z.string().min(1).max(400).optional(),
  bodyContent: z.string().min(5).max(10000).optional(),
  closingContent: z.string().min(1).max(800).optional(),
  secondaryTitle: z.string().max(240).optional().nullable(),
  secondarySubject: z.string().max(400).optional().nullable(),
  secondaryBody: z.string().max(10000).optional().nullable(),
  secondaryClosing: z.string().max(800).optional().nullable(),
  clearanceRequired: z.boolean().optional(),
  status: z.enum(['DRAFT', 'PENDING_APPROVAL']).default('DRAFT'),
});

const clearanceSchema = z.object({
  clearanceStatus: z.enum(['NOT_APPLICABLE', 'PENDING', 'IN_PROGRESS', 'CLEARED']),
  remarks: z.string().max(1000).optional().nullable(),
});

const applyStatusSchema = z.object({
  confirmExplicit: z.literal(true),
  targetStatus: z.string().min(2).max(40),
  reason: z.string().min(3).max(500),
});

async function nextRefNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `HR/${year}/`;
  const existing = await prisma.hrDocument.findMany({
    where: { referenceNumber: { startsWith: prefix } },
    select: { referenceNumber: true },
  });
  let maxSeq = 0;
  for (const row of existing) {
    const seq = Number(row.referenceNumber.slice(prefix.length));
    if (Number.isFinite(seq)) maxSeq = Math.max(maxSeq, seq);
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

async function getHospitalProfile() {
  const hp = await prisma.hospitalProfile.findFirst();
  return {
    hospitalNameEn: hp?.hospitalNameEn ?? 'Evercare Hospital Dhaka',
    hospitalNameBn: hp?.hospitalNameBn ?? 'এভারকেয়ার হসপিটাল ঢাকা',
    address: hp?.address ?? 'Plot 81, Block E, Bashundhara R/A',
    city: hp?.city ?? 'Dhaka',
    postalCode: hp?.postalCode ?? '1229',
    country: hp?.country ?? 'Bangladesh',
    primaryPhone: hp?.primaryPhone ?? '+880 2 8431661',
    email: hp?.email ?? 'info@evercarebd.com',
    licenseNo: hp?.licenseNo ?? 'DGHS-10892-BD',
    footerDisclaimer:
      hp?.footerDisclaimer ??
      'This is a computer-generated official HR document. Valid with authorized signature and hospital seal.',
  };
}

async function buildVars(input: z.infer<typeof previewSchema>, refNum: string, lang: 'EN' | 'BN') {
  const hospital = await getHospitalProfile();
  let recipientName = '—';
  let recipientCode = '—';
  let designation = '—';
  let department = '—';
  let joiningDate: Date | null = null;
  let endDate: Date | null = null;
  let trainingProgram = 'Clinical Training Program';
  let salary = 0;
  let stipend = 0;

  if (input.recipientType === 'TRAINEE' && input.traineeId) {
    const t = await prisma.trainee.findUnique({ where: { id: input.traineeId }, include: { department: true } });
    if (!t || t.deletedAt) throw new Error('TRAINEE_NOT_FOUND');
    recipientName = `${t.firstName} ${t.lastName}`.trim();
    recipientCode = t.traineeCode;
    designation = t.trainingDesignation;
    department = t.department?.name ?? 'General';
    joiningDate = t.startDate;
    endDate = t.endDate;
    trainingProgram = t.trainingProgram;
    stipend = t.stipend;
  } else if (input.employeeId) {
    const e = await prisma.employee.findUnique({ where: { id: input.employeeId }, include: { department: true } });
    if (!e || e.deletedAt) throw new Error('EMPLOYEE_NOT_FOUND');
    recipientName = `${e.firstName} ${e.lastName}`.trim();
    recipientCode = e.employeeCode;
    designation = e.designation;
    department = e.department?.name ?? 'General';
    joiningDate = e.hireDate;
    salary = e.baseSalary;
  } else {
    throw new Error('RECIPIENT_REQUIRED');
  }

  const loc = input.localizeDigits && lang === 'BN';
  return {
    vars: {
      employee_name: recipientName,
      employee_id: loc ? toBengaliDigits(recipientCode) : recipientCode,
      designation,
      department,
      joining_date: formatDateLocalized(joiningDate, lang, input.localizeDigits),
      effective_date: formatDateLocalized(input.effectiveDate || input.letterDate || new Date(), lang, input.localizeDigits),
      termination_date: formatDateLocalized(input.terminationDate, lang, input.localizeDigits),
      last_working_day: formatDateLocalized(input.lastWorkingDay || input.terminationDate, lang, input.localizeDigits),
      end_date: formatDateLocalized(endDate, lang, input.localizeDigits),
      letter_date: formatDateLocalized(input.letterDate || new Date(), lang, input.localizeDigits),
      reference_number: loc ? toBengaliDigits(refNum) : refNum,
      authorized_signatory: input.authorizedSignatory,
      signatory_designation: input.signatoryDesignation,
      hospital_name: lang === 'BN' ? hospital.hospitalNameBn : hospital.hospitalNameEn,
      hospital_address: `${hospital.address}, ${hospital.city} ${hospital.postalCode}`,
      reason: input.reason?.trim() || (lang === 'BN' ? 'প্রশাসনিক ও প্রাতিষ্ঠানিক প্রয়োজনে' : 'As per official HR record'),
      remarks: input.remarks?.trim() || (lang === 'BN' ? 'প্রযোজ্য নয়' : 'N/A'),
      notice_period: input.noticePeriod?.trim() || (lang === 'BN' ? '৩০ দিন' : '30 days'),
      training_program: trainingProgram,
      salary: formatMoneyLocalized(salary, lang, input.localizeDigits),
      stipend: formatMoneyLocalized(stipend, lang, input.localizeDigits),
    },
    recipient: { recipientName, recipientCode, designation, department },
    hospital,
  };
}

function renderDocumentFromTemplate(tpl: any, varsEn: Record<string, string>, varsBn: Record<string, string>, languageMode: 'BN' | 'EN' | 'BILINGUAL', bilingualOrder: 'BN_FIRST' | 'EN_FIRST') {
  const en = {
    title: renderTemplateText(tpl.titleEn, varsEn),
    subject: renderTemplateText(tpl.subjectEn, varsEn),
    body: renderTemplateText(tpl.bodyEn, varsEn),
    closing: renderTemplateText(tpl.closingEn, varsEn),
  };
  const bn = {
    title: renderTemplateText(tpl.titleBn, varsBn),
    subject: renderTemplateText(tpl.subjectBn, varsBn),
    body: renderTemplateText(tpl.bodyBn, varsBn),
    closing: renderTemplateText(tpl.closingBn, varsBn),
  };
  if (languageMode === 'BN') {
    return { title: bn.title, subject: bn.subject, bodyContent: bn.body, closingContent: bn.closing, secondaryTitle: null, secondarySubject: null, secondaryBody: null, secondaryClosing: null };
  }
  if (languageMode === 'EN') {
    return { title: en.title, subject: en.subject, bodyContent: en.body, closingContent: en.closing, secondaryTitle: null, secondarySubject: null, secondaryBody: null, secondaryClosing: null };
  }
  const primary = bilingualOrder === 'BN_FIRST' ? bn : en;
  const secondary = bilingualOrder === 'BN_FIRST' ? en : bn;
  return {
    title: primary.title,
    subject: primary.subject,
    bodyContent: primary.body,
    closingContent: primary.closing,
    secondaryTitle: secondary.title,
    secondarySubject: secondary.subject,
    secondaryBody: secondary.body,
    secondaryClosing: secondary.closing,
  };
}

router.get('/catalog', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  await ensureDefaultHrTemplates();
  const templates = await prisma.hrDocumentTemplate.findMany({ orderBy: { docType: 'asc' } });
  const tplMap = new Map(templates.map((t) => [t.docType, t]));
  const items = HR_DOCUMENT_CATALOG.map((meta) => ({
    ...meta,
    template: tplMap.get(meta.docType) ?? null,
  }));
  return ok(res, items);
});

router.get('/templates', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  await ensureDefaultHrTemplates();
  const rows = await prisma.hrDocumentTemplate.findMany({ orderBy: [{ category: 'asc' }, { docType: 'asc' }] });
  return ok(res, rows);
});

router.patch('/templates/:docType', requireRoles('ADMIN', 'HR'), validateBody(templateUpdateSchema), async (req: AuthRequest, res) => {
  await ensureDefaultHrTemplates();
  const docType = String(req.params.docType);
  const existing = await prisma.hrDocumentTemplate.findUnique({ where: { docType } });
  if (!existing) return fail(res, 'Template not found', 404);
  const updated = await prisma.hrDocumentTemplate.update({
    where: { docType },
    data: {
      ...req.body,
      version: existing.version + 1,
      updatedById: req.user?.userId ?? null,
    },
  });
  await writeAudit(req, 'UPDATE_TEMPLATE', 'HrDocumentTemplate', updated.id, { version: existing.version }, { version: updated.version, docType });
  return ok(res, updated);
});

router.post('/preview', requireRoles('ADMIN', 'HR'), validateBody(previewSchema), async (req: AuthRequest, res) => {
  await ensureDefaultHrTemplates();
  const tpl = await prisma.hrDocumentTemplate.findUnique({ where: { docType: req.body.docType } });
  if (!tpl) return fail(res, 'Template not found', 404);
  const refNum = req.body.referenceNumber?.trim() || (await nextRefNumber());
  try {
    const enPack = await buildVars(req.body, refNum, 'EN');
    const bnPack = await buildVars(req.body, refNum, 'BN');
    const rendered = renderDocumentFromTemplate(tpl, enPack.vars, bnPack.vars, req.body.languageMode, req.body.bilingualOrder);
    return ok(res, {
      referenceNumber: refNum,
      templateVersion: tpl.version,
      requiresApproval: tpl.requiresApproval,
      recipient: enPack.recipient,
      hospital: enPack.hospital,
      ...rendered,
    });
  } catch (err: any) {
    if (err.message === 'EMPLOYEE_NOT_FOUND') return fail(res, 'Employee not found', 404);
    if (err.message === 'TRAINEE_NOT_FOUND') return fail(res, 'Trainee not found', 404);
    if (err.message === 'RECIPIENT_REQUIRED') return fail(res, 'Please select an employee or trainee', 400);
    throw err;
  }
});

router.get('/export/csv', requireRoles('ADMIN', 'HR'), async (_req, res) => {
  const docs = await prisma.hrDocument.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      employee: { select: { firstName: true, lastName: true, employeeCode: true, department: { select: { name: true } } } },
      trainee: { select: { firstName: true, lastName: true, traineeCode: true, department: { select: { name: true } } } },
    },
  });
  sendSpreadsheet(
    res,
    docs.map((d) => ({
      ReferenceNumber: d.referenceNumber,
      DocType: d.docType,
      Category: d.category,
      RecipientType: d.recipientType,
      RecipientCode: d.recipientType === 'TRAINEE' ? d.trainee?.traineeCode ?? '' : d.employee?.employeeCode ?? '',
      RecipientName:
        d.recipientType === 'TRAINEE'
          ? `${d.trainee?.firstName ?? ''} ${d.trainee?.lastName ?? ''}`.trim()
          : `${d.employee?.firstName ?? ''} ${d.employee?.lastName ?? ''}`.trim(),
      Department: d.recipientType === 'TRAINEE' ? d.trainee?.department?.name ?? '' : d.employee?.department?.name ?? '',
      Language: d.languageMode,
      Status: d.status,
      ClearanceStatus: d.clearanceStatus,
      IssueDate: d.letterDate.toISOString().slice(0, 10),
      CreatedBy: d.createdByName ?? '',
      ApprovedBy: d.approvedByName ?? '',
    })),
    'hr-documents-register',
  );
});

router.get('/', requireRoles('ADMIN', 'HR'), async (req, res) => {
  const search = String(req.query.search ?? '').trim();
  const category = String(req.query.category ?? '').trim();
  const status = String(req.query.status ?? '').trim();
  const docType = String(req.query.docType ?? '').trim();
  const employeeId = String(req.query.employeeId ?? '').trim();
  const traineeId = String(req.query.traineeId ?? '').trim();

  const where: any = {
    ...(category ? { category } : {}),
    ...(status ? { status } : {}),
    ...(docType ? { docType } : {}),
    ...(employeeId ? { employeeId } : {}),
    ...(traineeId ? { traineeId } : {}),
    ...(search
      ? {
          OR: [
            { referenceNumber: { contains: search } },
            { title: { contains: search } },
            { subject: { contains: search } },
            { employee: { firstName: { contains: search } } },
            { employee: { lastName: { contains: search } } },
            { employee: { employeeCode: { contains: search } } },
            { trainee: { firstName: { contains: search } } },
            { trainee: { lastName: { contains: search } } },
            { trainee: { traineeCode: { contains: search } } },
          ],
        }
      : {}),
  };

  const docs = await prisma.hrDocument.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, designation: true, status: true, department: { select: { name: true } } } },
      trainee: { select: { id: true, traineeCode: true, firstName: true, lastName: true, trainingDesignation: true, status: true, department: { select: { name: true } } } },
    },
  });
  return ok(res, docs);
});

router.get('/:id', requireRoles('ADMIN', 'HR'), async (req, res) => {
  const doc = await prisma.hrDocument.findUnique({
    where: { id: String(req.params.id) },
    include: {
      employee: { include: { department: true } },
      trainee: { include: { department: true, supervisor: true } },
    },
  });
  if (!doc) return fail(res, 'HR document not found', 404);
  return ok(res, doc);
});

router.post('/', requireRoles('ADMIN', 'HR'), validateBody(createDocSchema), async (req: AuthRequest, res) => {
  await ensureDefaultHrTemplates();
  const tpl = await prisma.hrDocumentTemplate.findUnique({ where: { docType: req.body.docType } });
  if (!tpl) return fail(res, 'Template not found', 404);
  const meta = getCatalogMeta(req.body.docType);
  const refNum = req.body.referenceNumber?.trim() || (await nextRefNumber());

  try {
    const enPack = await buildVars(req.body, refNum, 'EN');
    const bnPack = await buildVars(req.body, refNum, 'BN');
    const rendered = renderDocumentFromTemplate(tpl, enPack.vars, bnPack.vars, req.body.languageMode, req.body.bilingualOrder);
    const isSeparation = ['TERMINATION_LETTER', 'RESIGNATION_ACCEPTANCE', 'RETIREMENT_LETTER', 'RELIEVING_LETTER'].includes(req.body.docType);
    const clearanceRequired = req.body.clearanceRequired ?? isSeparation;

    // CRITICAL BUSINESS RULE: Creating any letter (including TERMINATION_LETTER)
    // NEVER modifies Employee.status or Trainee.status.
    const created = await prisma.hrDocument.create({
      data: {
        referenceNumber: refNum,
        docType: req.body.docType,
        category: meta?.category ?? tpl.category,
        recipientType: req.body.recipientType,
        employeeId: req.body.recipientType === 'EMPLOYEE' ? req.body.employeeId : null,
        traineeId: req.body.recipientType === 'TRAINEE' ? req.body.traineeId : null,
        languageMode: req.body.languageMode,
        bilingualOrder: req.body.bilingualOrder,
        templateVersion: tpl.version,
        localizeDigits: req.body.localizeDigits,
        title: req.body.title?.trim() || rendered.title,
        subject: req.body.subject?.trim() || rendered.subject,
        bodyContent: req.body.bodyContent?.trim() || rendered.bodyContent,
        closingContent: req.body.closingContent?.trim() || rendered.closingContent,
        secondaryTitle: req.body.secondaryTitle ?? rendered.secondaryTitle,
        secondarySubject: req.body.secondarySubject ?? rendered.secondarySubject,
        secondaryBody: req.body.secondaryBody ?? rendered.secondaryBody,
        secondaryClosing: req.body.secondaryClosing ?? rendered.secondaryClosing,
        letterDate: req.body.letterDate ? new Date(req.body.letterDate) : new Date(),
        effectiveDate: req.body.effectiveDate ? new Date(req.body.effectiveDate) : null,
        terminationDate: req.body.terminationDate ? new Date(req.body.terminationDate) : null,
        lastWorkingDay: req.body.lastWorkingDay ? new Date(req.body.lastWorkingDay) : null,
        noticePeriod: req.body.noticePeriod?.trim() || null,
        reason: req.body.reason?.trim() || null,
        clearanceRequired,
        clearanceStatus: clearanceRequired ? 'PENDING' : 'NOT_APPLICABLE',
        remarks: req.body.remarks?.trim() || null,
        authorizedSignatory: req.body.authorizedSignatory,
        signatoryDesignation: req.body.signatoryDesignation,
        status: req.body.status,
        createdById: req.user?.userId ?? null,
        createdByName: req.user ? req.user.email : null,
        snapshotJson: JSON.stringify({ recipient: enPack.recipient, hospital: enPack.hospital }),
      },
      include: {
        employee: { select: { id: true, employeeCode: true, firstName: true, lastName: true, status: true, designation: true, department: { select: { name: true } } } },
        trainee: { select: { id: true, traineeCode: true, firstName: true, lastName: true, status: true, trainingDesignation: true, department: { select: { name: true } } } },
      },
    });
    await writeAudit(req, 'CREATE', 'HrDocument', created.id, null, {
      referenceNumber: created.referenceNumber,
      docType: created.docType,
      languageMode: created.languageMode,
      recipientType: created.recipientType,
    });
    return ok(res, created, 201);
  } catch (err: any) {
    if (err.message === 'EMPLOYEE_NOT_FOUND') return fail(res, 'Employee not found', 404);
    if (err.message === 'TRAINEE_NOT_FOUND') return fail(res, 'Trainee not found', 404);
    if (err.message === 'RECIPIENT_REQUIRED') return fail(res, 'Please select an employee or trainee', 400);
    if (err.code === 'P2002') return fail(res, 'A document with that reference number already exists', 409);
    throw err;
  }
});

router.post('/:id/submit', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  if (doc.status !== 'DRAFT' && doc.status !== 'REJECTED') {
    return fail(res, `Cannot submit document in status ${doc.status}`, 409);
  }
  const updated = await prisma.hrDocument.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
  await writeAudit(req, 'SUBMIT_APPROVAL', 'HrDocument', id, { status: doc.status }, { status: 'PENDING_APPROVAL' });
  return ok(res, updated);
});

router.post('/:id/approve', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  if (!['DRAFT', 'PENDING_APPROVAL'].includes(doc.status)) {
    return fail(res, `Cannot approve document in status ${doc.status}`, 409);
  }
  // CRITICAL BUSINESS RULE: Approval NEVER changes Employee.status or Trainee.status.
  const updated = await prisma.hrDocument.update({
    where: { id },
    data: {
      status: 'APPROVED',
      approvedById: req.user?.userId ?? null,
      approvedByName: req.user ? req.user.email : null,
      approvedAt: new Date(),
    },
  });
  await writeAudit(req, 'APPROVE', 'HrDocument', id, { status: doc.status }, { status: 'APPROVED' });
  return ok(res, updated);
});

router.post('/:id/reject', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  const reason = String(req.body?.reason ?? '').trim();
  const updated = await prisma.hrDocument.update({
    where: { id },
    data: {
      status: 'REJECTED',
      remarks: reason ? `${doc.remarks ? doc.remarks + '\n' : ''}[Rejected] ${reason}` : doc.remarks,
    },
  });
  await writeAudit(req, 'REJECT', 'HrDocument', id, { status: doc.status }, { status: 'REJECTED', reason });
  return ok(res, updated);
});

router.post('/:id/issue', requireRoles('ADMIN', 'HR'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  const tpl = await prisma.hrDocumentTemplate.findUnique({ where: { docType: doc.docType } });
  if (tpl?.requiresApproval && doc.status !== 'APPROVED') {
    return fail(res, 'This document type must be approved before it can be issued.', 409);
  }
  if (doc.status === 'ISSUED') return fail(res, 'Document is already issued.', 409);
  if (doc.status === 'CANCELLED' || doc.status === 'REJECTED') {
    return fail(res, `Cannot issue document in status ${doc.status}`, 409);
  }
  // CRITICAL BUSINESS RULE: Issuing ANY letter (including TERMINATION_LETTER)
  // NEVER modifies Employee.status or Trainee.status.
  const updated = await prisma.hrDocument.update({
    where: { id },
    data: {
      status: 'ISSUED',
      issuedById: req.user?.userId ?? null,
      issuedByName: req.user ? req.user.email : null,
      issuedAt: new Date(),
    },
  });
  await writeAudit(req, 'ISSUE', 'HrDocument', id, { status: doc.status }, { status: 'ISSUED' });
  return ok(res, updated);
});

router.post('/:id/clearance', requireRoles('ADMIN', 'HR'), validateBody(clearanceSchema), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  const updated = await prisma.hrDocument.update({
    where: { id },
    data: {
      clearanceStatus: req.body.clearanceStatus,
      ...(req.body.remarks ? { remarks: req.body.remarks } : {}),
    },
  });
  await writeAudit(req, 'CLEARANCE_UPDATE', 'HrDocument', id, { clearanceStatus: doc.clearanceStatus }, { clearanceStatus: req.body.clearanceStatus });
  return ok(res, updated);
});

// SEPARATE, EXPLICIT, AUDITED action to update Employee/Trainee status.
// Never invoked automatically during letter creation, approval, or issuance.
router.post('/:id/apply-status-change', requireRoles('ADMIN', 'HR'), validateBody(applyStatusSchema), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({ where: { id } });
  if (!doc) return fail(res, 'HR document not found', 404);
  if (doc.status !== 'ISSUED') {
    return fail(res, 'Only an issued document can be referenced for an explicit employment status update.', 409);
  }
  const target = req.body.targetStatus;
  if (doc.recipientType === 'EMPLOYEE' && doc.employeeId) {
    if (!['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'].includes(target)) {
      return fail(res, 'Invalid employee status', 400);
    }
    const before = await prisma.employee.findUnique({ where: { id: doc.employeeId } });
    if (!before) return fail(res, 'Linked employee not found', 404);
    const updated = await prisma.employee.update({
      where: { id: doc.employeeId },
      data: {
        status: target,
        deactivationReason: `[Ref: ${doc.referenceNumber}] ${req.body.reason}`,
      },
    });
    await writeAudit(req, 'EXPLICIT_STATUS_CHANGE', 'Employee', doc.employeeId, { status: before.status }, { status: target, referenceNumber: doc.referenceNumber, reason: req.body.reason });
    return ok(res, { updatedType: 'EMPLOYEE', id: doc.employeeId, status: updated.status, referenceNumber: doc.referenceNumber });
  }
  if (doc.recipientType === 'TRAINEE' && doc.traineeId) {
    if (!['APPLIED', 'ENROLLED', 'ACTIVE', 'EXTENDED', 'COMPLETED', 'WITHDRAWN', 'TERMINATED', 'CONVERTED'].includes(target)) {
      return fail(res, 'Invalid trainee status', 400);
    }
    const before = await prisma.trainee.findUnique({ where: { id: doc.traineeId } });
    if (!before) return fail(res, 'Linked trainee not found', 404);
    const updated = await prisma.trainee.update({
      where: { id: doc.traineeId },
      data: { status: target },
    });
    await writeAudit(req, 'EXPLICIT_STATUS_CHANGE', 'Trainee', doc.traineeId, { status: before.status }, { status: target, referenceNumber: doc.referenceNumber, reason: req.body.reason });
    return ok(res, { updatedType: 'TRAINEE', id: doc.traineeId, status: updated.status, referenceNumber: doc.referenceNumber });
  }
  return fail(res, 'No recipient linked to this document', 400);
});

router.get('/:id/pdf', requireRoles('ADMIN', 'HR'), async (req, res) => {
  const id = String(req.params.id);
  const doc = await prisma.hrDocument.findUnique({
    where: { id },
    include: {
      employee: { include: { department: true } },
      trainee: { include: { department: true } },
    },
  });
  if (!doc) return fail(res, 'HR document not found', 404);
  const hospital = await getHospitalProfile();
  const recipientName = doc.recipientType === 'TRAINEE'
    ? `${doc.trainee?.firstName ?? ''} ${doc.trainee?.lastName ?? ''}`.trim()
    : `${doc.employee?.firstName ?? ''} ${doc.employee?.lastName ?? ''}`.trim();
  const recipientCode = doc.recipientType === 'TRAINEE'
    ? doc.trainee?.traineeCode ?? ''
    : doc.employee?.employeeCode ?? '';
  const recipientDesignation = doc.recipientType === 'TRAINEE'
    ? doc.trainee?.trainingDesignation ?? ''
    : doc.employee?.designation ?? '';
  const recipientDepartment = doc.recipientType === 'TRAINEE'
    ? doc.trainee?.department?.name ?? ''
    : doc.employee?.department?.name ?? '';

  const { buffer, engine } = await renderHrDocumentPdfBuffer({
    referenceNumber: doc.referenceNumber,
    docType: doc.docType,
    category: doc.category,
    languageMode: doc.languageMode as 'BN' | 'EN' | 'BILINGUAL',
    bilingualOrder: doc.bilingualOrder as 'BN_FIRST' | 'EN_FIRST',
    localizeDigits: doc.localizeDigits,
    letterDateStr: formatDateLocalized(doc.letterDate, 'EN', false),
    letterDateBnStr: formatDateLocalized(doc.letterDate, 'BN', doc.localizeDigits),
    title: doc.title,
    subject: doc.subject,
    bodyContent: doc.bodyContent,
    closingContent: doc.closingContent,
    secondaryTitle: doc.secondaryTitle,
    secondarySubject: doc.secondarySubject,
    secondaryBody: doc.secondaryBody,
    secondaryClosing: doc.secondaryClosing,
    recipientName,
    recipientCode,
    recipientDesignation,
    recipientDepartment,
    authorizedSignatory: doc.authorizedSignatory,
    signatoryDesignation: doc.signatoryDesignation,
    status: doc.status,
    hospital,
  });

  const safeFilename = doc.referenceNumber.replace(/[^a-zA-Z0-9_-]/g, '-');
  const inline = String(req.query.inline ?? '') === '1';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${safeFilename}-${doc.languageMode}.pdf"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-PDF-Engine', engine);
  return res.send(buffer);
});

export default router;
