import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { prisma } from '../utils/prisma';
import { ok, fail } from '../utils/response';
import { requireRoles } from '../middleware/rbac.middleware';
import { authenticate, AuthRequest } from '../middleware/auth.middleware';
import { writeAudit } from '../middleware/audit.middleware';
import { streamHospitalPdf } from '../services/pdf.service';
import { getCandidateUploadDirs } from './uploads.routes';

const router = Router();
router.use(authenticate);

const MAX_STUDY_BYTES = 25 * 1024 * 1024; // 25 MB
const RADIOLOGY_CATEGORY = 'radiology';
const SAFE_STUDY_FILE_RE = /^rad-\d+-[a-f0-9]{16}\.(dcm|jpg|png|webp)$/;
const LOCAL_PREFIX = '/api/radiology/local/';

type DetectedStudyType = {
  ext: 'dcm' | 'jpg' | 'png' | 'webp';
  mimeType: string;
  storageKind: 'LOCAL_DICOM' | 'LOCAL_IMAGE';
};

function detectStudyFileType(buf: Buffer): DetectedStudyType | null {
  if (!buf || buf.length < 12) return null;
  // DICOM Part 10: 128-byte preamble followed by ASCII "DICM"
  if (buf.length >= 132 && buf.subarray(128, 132).toString('ascii') === 'DICM') {
    return { ext: 'dcm', mimeType: 'application/dicom', storageKind: 'LOCAL_DICOM' };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg', storageKind: 'LOCAL_IMAGE' };
  }
  // PNG
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png', storageKind: 'LOCAL_IMAGE' };
  }
  // WebP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mimeType: 'image/webp', storageKind: 'LOCAL_IMAGE' };
  }
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  dcm: 'application/dicom',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const studyUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_STUDY_BYTES, files: 1 },
});

function writeStudyFile(filename: string, buffer: Buffer): string {
  let lastErr: unknown = null;
  for (const baseDir of getCandidateUploadDirs()) {
    try {
      const catDir = path.resolve(baseDir, RADIOLOGY_CATEGORY);
      if (!catDir.startsWith(baseDir + path.sep)) throw new Error('Invalid radiology storage path');
      fs.mkdirSync(catDir, { recursive: true });
      const target = path.resolve(catDir, filename);
      if (!target.startsWith(catDir + path.sep)) throw new Error('Invalid radiology target path');
      fs.writeFileSync(target, buffer, { mode: 0o644 });
      return target;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to store imaging series file');
}

function findLocalStudyFile(dicomPath: string): { resolved: string; filename: string; ext: string; size: number } | null {
  if (!dicomPath.startsWith(LOCAL_PREFIX)) return null;
  const filename = dicomPath.slice(LOCAL_PREFIX.length);
  if (!SAFE_STUDY_FILE_RE.test(filename)) return null;
  const ext = filename.split('.').pop()?.toLowerCase() ?? 'dcm';
  for (const baseDir of getCandidateUploadDirs()) {
    const catDir = path.resolve(baseDir, RADIOLOGY_CATEGORY);
    const resolved = path.resolve(catDir, filename);
    if (!resolved.startsWith(catDir + path.sep)) continue;
    try {
      if (fs.existsSync(resolved)) {
        const stat = fs.statSync(resolved);
        if (stat.isFile()) return { resolved, filename, ext, size: stat.size };
      }
    } catch {
      // try next dir
    }
  }
  return null;
}

function enrichStudy(s: { id: string; radiologyOrderId: string; dicomPath: string; modality: string; studyUid: string | null; capturedAt: Date }) {
  const local = findLocalStudyFile(s.dicomPath);
  if (local) {
    const mimeType = MIME_BY_EXT[local.ext] ?? 'application/octet-stream';
    const isImage = local.ext !== 'dcm';
    return {
      ...s,
      storageKind: isImage ? 'LOCAL_IMAGE' : 'LOCAL_DICOM',
      mimeType,
      isRenderableImage: isImage,
      fileExists: true,
      fileSize: local.size,
      fileName: local.filename,
      fileUrl: `/api/radiology/studies/${s.id}/file`,
    };
  }
  const isLocalRef = s.dicomPath.startsWith(LOCAL_PREFIX);
  return {
    ...s,
    storageKind: isLocalRef ? 'MISSING_FILE' : 'EXTERNAL_PACS',
    mimeType: s.dicomPath.toLowerCase().endsWith('.dcm') ? 'application/dicom' : null,
    isRenderableImage: false,
    fileExists: false,
    fileSize: null,
    fileName: path.basename(s.dicomPath),
    fileUrl: `/api/radiology/studies/${s.id}/file`,
  };
}

interface RadiologyMeta {
  orderCode?: string;
  priority?: string;
  orderingDoctor?: string;
}

const metaKey = (id: string) => `radiology_meta:${id}`;

async function readMetaMap(ids: string[]): Promise<Map<string, RadiologyMeta>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.setting.findMany({ where: { key: { in: ids.map(metaKey) } } });
  const map = new Map<string, RadiologyMeta>();
  for (const r of rows) {
    try {
      map.set(r.key.replace('radiology_meta:', ''), JSON.parse(r.value) as RadiologyMeta);
    } catch {
      // ignore
    }
  }
  return map;
}

async function saveMeta(id: string, meta: RadiologyMeta) {
  await prisma.setting.upsert({
    where: { key: metaKey(id) },
    update: { value: JSON.stringify(meta) },
    create: { key: metaKey(id), value: JSON.stringify(meta), group: 'META' },
  });
}

router.get('/', async (_req, res) => {
  const items = await prisma.radiologyOrder.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, patientCode: true, gender: true } },
      studies: { orderBy: { capturedAt: 'desc' } },
    },
  });
  const metaMap = await readMetaMap(items.map((i) => i.id));
  const enriched = items.map((r, idx) => {
    const meta = metaMap.get(r.id) ?? {};
    return {
      ...r,
      studies: r.studies.map(enrichStudy),
      orderCode: meta.orderCode ?? `RAD-${String(items.length - idx).padStart(4, '0')}`,
      priority: meta.priority ?? 'ROUTINE',
      orderingDoctor: meta.orderingDoctor ?? null,
    };
  });
  return ok(res, enriched);
});

router.post('/', requireRoles('ADMIN', 'DOCTOR', 'NURSE', 'RADIOLOGIST'), async (req: AuthRequest, res) => {
  const { patientId, modality, studyName, price, priority, orderingDoctor } = req.body;
  const patient = await prisma.patient.findUnique({ where: { id: String(patientId) } });
  if (!patient) return fail(res, 'Patient not found', 404);
  if (
    String(modality).toUpperCase().includes('MAMMO') &&
    String(patient.gender).toUpperCase() === 'MALE'
  ) {
    return fail(res, 'Mammography screening cannot be ordered for a male patient without specialist override.', 400);
  }
  const created = await prisma.radiologyOrder.create({
    data: {
      patientId: String(patientId),
      modality: String(modality ?? 'XRAY'),
      studyName: String(studyName),
      price: Number(price ?? 85),
    },
  });
  const count = await prisma.radiologyOrder.count();
  const meta: RadiologyMeta = {
    orderCode: `RAD-${String(count).padStart(4, '0')}`,
    priority: String(priority ?? 'ROUTINE'),
    orderingDoctor: orderingDoctor ? String(orderingDoctor).trim() : req.user?.email ?? undefined,
  };
  await saveMeta(created.id, meta);
  await writeAudit(req, 'CREATE', 'RadiologyOrder', created.id, null, created);
  return ok(res, { ...created, ...meta, studies: [] }, 201);
});

router.post(
  '/:id/studies',
  requireRoles('ADMIN', 'DOCTOR', 'RADIOLOGIST'),
  studyUpload.single('file'),
  async (req: AuthRequest, res) => {
    const orderId = String(req.params.id);
    const order = await prisma.radiologyOrder.findUnique({ where: { id: orderId } });
    if (!order) return fail(res, 'Radiology order not found', 404);

    const file = req.file;
    if (!file) {
      return fail(res, 'Please select a valid DICOM (.dcm) or diagnostic image (JPEG, PNG, WebP) file.', 400);
    }
    if (file.size > MAX_STUDY_BYTES) {
      return fail(res, 'Imaging file exceeds the 25 MB upload limit.', 400);
    }
    const detected = detectStudyFileType(file.buffer);
    if (!detected) {
      return fail(
        res,
        'Unsupported or invalid file format. Only DICOM (.dcm with Part 10 header), JPEG, PNG, and WebP files are accepted.',
        400,
      );
    }

    const randomHex = crypto.randomBytes(8).toString('hex');
    const filename = `rad-${Date.now()}-${randomHex}.${detected.ext}`;
    writeStudyFile(filename, file.buffer);

    const rawStudyUid = String(req.body?.studyUid ?? '').trim();
    const studyUid = rawStudyUid || `2.25.${Date.now()}.${crypto.randomInt(100000, 999999)}`;
    const modality = String(req.body?.modality ?? order.modality).trim().toUpperCase() || order.modality;

    const study = await prisma.imagingStudy.create({
      data: {
        radiologyOrderId: order.id,
        dicomPath: `${LOCAL_PREFIX}${filename}`,
        modality,
        studyUid,
      },
    });
    await writeAudit(req, 'CREATE', 'ImagingStudy', study.id, null, {
      radiologyOrderId: order.id,
      modality,
      studyUid,
      mimeType: detected.mimeType,
      size: file.size,
    });
    return ok(res, enrichStudy(study), 201);
  },
);

router.get('/studies/:studyId/file', async (req, res) => {
  const studyId = String(req.params.studyId);
  const study = await prisma.imagingStudy.findUnique({ where: { id: studyId } });
  if (!study) return fail(res, 'Imaging study series not found', 404);

  const local = findLocalStudyFile(study.dicomPath);
  if (!local) {
    const isExternal = !study.dicomPath.startsWith(LOCAL_PREFIX);
    return fail(
      res,
      isExternal
        ? 'No imaging binary is stored on this server for this external PACS reference.'
        : 'The attached imaging file could not be found in server storage.',
      404,
    );
  }
  const contentType = MIME_BY_EXT[local.ext] ?? 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader(
    'Content-Disposition',
    local.ext === 'dcm' ? `attachment; filename="${local.filename}"` : `inline; filename="${local.filename}"`,
  );
  return res.sendFile(local.resolved);
});

router.delete('/:id/studies/:studyId', requireRoles('ADMIN', 'RADIOLOGIST'), async (req: AuthRequest, res) => {
  const orderId = String(req.params.id);
  const studyId = String(req.params.studyId);
  const study = await prisma.imagingStudy.findUnique({ where: { id: studyId } });
  if (!study || study.radiologyOrderId !== orderId) {
    return fail(res, 'Imaging study series not found for this order', 404);
  }
  const local = findLocalStudyFile(study.dicomPath);
  if (local) {
    try {
      fs.unlinkSync(local.resolved);
    } catch {
      // ignore missing file during detach
    }
  }
  await prisma.imagingStudy.delete({ where: { id: study.id } });
  await writeAudit(req, 'DELETE', 'ImagingStudy', study.id, study, null);
  return ok(res, { deleted: true });
});

router.patch('/:id/report', requireRoles('ADMIN', 'DOCTOR', 'RADIOLOGIST'), async (req: AuthRequest, res) => {
  const id = String(req.params.id);
  const updated = await prisma.radiologyOrder.update({
    where: { id },
    data: {
      reportText: String(req.body.reportText),
      status: 'REPORTED',
      radiologist: req.body.radiologist ? String(req.body.radiologist) : req.user?.email ?? 'Radiologist',
    },
  });
  await writeAudit(req, 'UPDATE', 'RadiologyOrder', updated.id, null, updated);
  return ok(res, updated);
});

router.get('/:id/pdf', async (req, res) => {
  const id = String(req.params.id);
  const r = await prisma.radiologyOrder.findUnique({
    where: { id },
    include: { patient: true, studies: true },
  });
  if (!r) return fail(res, 'Radiology order not found', 404);
  const metaMap = await readMetaMap([id]);
  const meta = metaMap.get(id) ?? {};
  const code = meta.orderCode ?? `RAD-${id.slice(-6).toUpperCase()}`;
  streamHospitalPdf(res, `rad-${code}`, `Radiology Report (${code})`, (doc) => {
    doc.text(`Patient: ${r.patient.firstName} ${r.patient.lastName} (${r.patient.patientCode})`);
    doc.text(`Modality: ${r.modality} | Study: ${r.studyName}`);
    doc.text(`Priority: ${meta.priority ?? 'ROUTINE'} | Status: ${r.status}`);
    doc.text(`Ordering Physician: ${meta.orderingDoctor ?? 'N/A'}`);
    doc.text(`Reporting Radiologist: ${r.radiologist ?? 'Pending'}`);
    doc.text(`Date: ${r.createdAt.toISOString().slice(0, 16).replace('T', ' ')}`);
    doc.moveDown().font('Helvetica-Bold').text('Findings & Impression:');
    doc.font('Helvetica').text(r.reportText ?? 'Report pending.');
  });
});

export default router;
