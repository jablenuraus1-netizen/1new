import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { apiLimiter } from './middleware/rateLimit.middleware';
import { errorHandler } from './middleware/error.middleware';
import authRoutes from './routes/auth.routes';
import dashboardRoutes from './routes/dashboard.routes';
import employeesRoutes from './routes/employees.routes';
import departmentsRoutes from './routes/departments.routes';
import attendanceRoutes from './routes/attendance.routes';
import leavesRoutes from './routes/leaves.routes';
import payrollRoutes from './routes/payroll.routes';
import shiftsRoutes from './routes/shifts.routes';
import patientsRoutes from './routes/patients.routes';
import appointmentsRoutes from './routes/appointments.routes';
import emrRoutes from './routes/emr.routes';
import prescriptionsRoutes from './routes/prescriptions.routes';
import wardsRoutes from './routes/wards.routes';
import admissionsRoutes from './routes/admissions.routes';
import emergencyRoutes from './routes/emergency.routes';
import ambulancesRoutes from './routes/ambulances.routes';
import surgeryRoutes from './routes/surgery.routes';
import labRoutes from './routes/lab.routes';
import radiologyRoutes from './routes/radiology.routes';
import pharmacyRoutes from './routes/pharmacy.routes';
import inventoryRoutes from './routes/inventory.routes';
import suppliersRoutes from './routes/suppliers.routes';
import billingRoutes from './routes/billing.routes';
import paymentsRoutes from './routes/payments.routes';
import insuranceRoutes from './routes/insurance.routes';
import systemRoutes from './routes/system.routes';
import specialtyRoutes from './routes/specialty.routes';
import operationsRoutes from './routes/operations.routes';
import enterpriseRoutes from './routes/enterprise.routes';
import crudRoutes from './routes/crud.routes';
import uploadsRoutes, { getCandidateUploadDirs } from './routes/uploads.routes';
import portalsRoutes from './routes/portals.routes';
import searchRoutes from './routes/search.routes';
import traineesRoutes from './routes/trainees.routes';
import hrDocumentsRoutes from './routes/hrDocuments.routes';
import aiDatasetRoutes from './routes/aiDataset.routes';
import { getRegistryMetadata } from './utils/appRegistry';

const uploadDirs = getCandidateUploadDirs();
for (const dir of uploadDirs) {
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  } catch {
    // ignore read-only fallback dir during boot
  }
}

export const app = express();
app.set('trust proxy', 1);
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  frameguard: false,
}));
app.use(cors({
  origin: process.env.CLIENT_URL
    ? [process.env.CLIENT_URL, 'http://localhost:3000', 'http://localhost:5173']
    : true,
  credentials: true,
}));
app.use(express.json({ limit: '5mb' }));
for (const dir of uploadDirs) {
  app.use(
    '/uploads',
    express.static(dir, {
      fallthrough: true,
      maxAge: '365d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
  );
}
app.use('/api', apiLimiter);

export const API_ROUTER_REGISTRY: ReadonlyArray<readonly [string, express.Router]> = [
  ['/api/auth', authRoutes],
  ['/api/dashboard', dashboardRoutes],
  ['/api/employees', employeesRoutes],
  ['/api/departments', departmentsRoutes],
  ['/api/attendance', attendanceRoutes],
  ['/api/leaves', leavesRoutes],
  ['/api/payroll', payrollRoutes],
  ['/api/shifts', shiftsRoutes],
  ['/api/patients', patientsRoutes],
  ['/api/appointments', appointmentsRoutes],
  ['/api/emr', emrRoutes],
  ['/api/prescriptions', prescriptionsRoutes],
  ['/api/wards', wardsRoutes],
  ['/api/admissions', admissionsRoutes],
  ['/api/emergency', emergencyRoutes],
  ['/api/ambulances', ambulancesRoutes],
  ['/api/surgery', surgeryRoutes],
  ['/api/lab', labRoutes],
  ['/api/radiology', radiologyRoutes],
  ['/api/pharmacy', pharmacyRoutes],
  ['/api/inventory', inventoryRoutes],
  ['/api/suppliers', suppliersRoutes],
  ['/api/billing', billingRoutes],
  ['/api/payments', paymentsRoutes],
  ['/api/insurance', insuranceRoutes],
  ['/api/system', systemRoutes],
  ['/api/specialty', specialtyRoutes],
  ['/api/ops', operationsRoutes],
  ['/api/enterprise', enterpriseRoutes],
  ['/api/crud', crudRoutes],
  ['/api/uploads', uploadsRoutes],
  ['/api/portals', portalsRoutes],
  ['/api/search', searchRoutes],
  ['/api/trainees', traineesRoutes],
  ['/api/hr-documents', hrDocumentsRoutes],
  ['/api/ai', aiDatasetRoutes],
];

app.get('/api/health', (_req, res) =>
  res.json({
    success: true,
    data: {
      status: 'ok',
      phase: 5,
      ...getRegistryMetadata(API_ROUTER_REGISTRY.length),
    },
  }),
);

for (const [mountPath, router] of API_ROUTER_REGISTRY) {
  app.use(mountPath, router);
}

app.use('/api', (_req, res) => res.status(404).json({ success: false, data: null, error: 'API endpoint not found' }));

app.get('/EVERCARE-HMS-LOCAL-COMPLETE.zip', (_req, res) => {
  const zipFilePath = path.resolve(__dirname, '../../EVERCARE-HMS-LOCAL-COMPLETE.zip');
  if (!fs.existsSync(zipFilePath) || !fs.statSync(zipFilePath).isFile()) {
    return res.status(404).type('text/plain').send('Archive not yet generated.');
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(zipFilePath, 'EVERCARE-HMS-LOCAL-COMPLETE.zip');
});

const clientDist = path.resolve(__dirname, '../../client/dist');
const clientIndex = path.join(clientDist, 'index.html');
if (fs.existsSync(clientDist)) {
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.get('/assets/*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).type('text/plain').send('Asset not found');
  });
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!fs.existsSync(clientIndex)) {
      res.setHeader('Retry-After', '2');
      res.status(503).type('text/plain').send('Frontend build in progress, please retry shortly.');
      return;
    }
    res.sendFile(clientIndex, (err) => {
      if (err && !res.headersSent) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
          res.setHeader('Retry-After', '2');
          res.status(503).type('text/plain').send('Frontend build in progress, please retry shortly.');
        } else {
          res.status(500).type('text/plain').send('Failed to load application.');
        }
      }
    });
  });
}

app.use(errorHandler);
