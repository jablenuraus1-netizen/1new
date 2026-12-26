import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const LIVE_DB = path.join(ROOT, 'prisma', 'dev.db');
const RUN_E2E = process.argv.includes('--e2e');
const RUN_ID = `${process.pid}-${Date.now()}`;
const TMP_DB = path.join('/tmp', `evercare-isolated-${RUN_ID}.db`);
const TMP_UPLOADS = path.join('/tmp', `evercare-isolated-uploads-${RUN_ID}`);
const E2E_OUT = path.join('/tmp', `evercare-isolated-e2e-${RUN_ID}.json`);

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

function parseClientRegistry() {
  const constSrc = fs.readFileSync(path.join(ROOT, 'client/src/lib/constants.ts'), 'utf8');
  const navGroupsStart = constSrc.indexOf('export const NAV_GROUPS');
  const navItemsStart = constSrc.indexOf('export const NAV_ITEMS');
  const navItemsEnd = constSrc.indexOf('export function isNavItemActive');
  const navGroups = new Set(Array.from(constSrc.slice(navGroupsStart, navItemsStart).matchAll(/^\s{4}id:\s*'([^']+)'/gm)).map((m) => m[1]));
  const navTos = Array.from(constSrc.slice(navItemsStart, navItemsEnd).matchAll(/^\s{4}to:\s*'([^']+)'/gm)).map((m) => m[1]);
  const uniqueModulePaths = new Set(navTos.map((t) => t.split('?')[0])).size;

  const appSrc = fs.readFileSync(path.join(ROOT, 'client/src/App.tsx'), 'utf8');
  const uniqueRoutes = new Set(Array.from(appSrc.matchAll(/<Route\s+path="([^"]+)"/g)).map((m) => m[1]).filter((r) => r !== '*'));
  const publicRoutes = [...uniqueRoutes].filter((r) => r === '/login' || r === '/register').length;
  const authenticatedRoutes = uniqueRoutes.size - publicRoutes;

  const serverAppSrc = fs.readFileSync(path.join(ROOT, 'server/src/app.ts'), 'utf8');
  const apiRouters = Array.from(serverAppSrc.matchAll(/^\s*\['\/api\/[^']+',/gm)).length;

  return {
    modules: uniqueModulePaths,
    registeredModules: navTos.length,
    uniqueModulePaths,
    navGroups: navGroups.size,
    authenticatedRoutes,
    publicRoutes,
    totalRoutes: uniqueRoutes.size,
    apiRouters,
  };
}

function createSampleDicomBuffer() {
  const buf = Buffer.alloc(256, 0);
  buf.write('DICM', 128, 'ascii');
  buf.write('QA-TEST-DICOM-STUB', 132, 'ascii');
  return buf;
}

// Minimal valid 1x1 PNG buffer
const SAMPLE_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const results = [];
function assertTest(group, name, passed, detail = '') {
  results.push({ group, name, passed, detail });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${group}] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function main() {
  if (!fs.existsSync(LIVE_DB)) throw new Error(`Live DB not found at ${LIVE_DB}`);
  const liveHashBefore = sha256(LIVE_DB);
  fs.copyFileSync(LIVE_DB, TMP_DB);
  fs.mkdirSync(TMP_UPLOADS, { recursive: true });

  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const serverProc = spawn('node', ['server/dist/index.js'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URL: `file:${TMP_DB}`,
      UPLOADS_DIR: TMP_UPLOADS,
      NODE_ENV: 'test',
      JWT_SECRET: crypto.randomBytes(32).toString('hex'),
      JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverErr = '';
  serverProc.stderr.on('data', (d) => {
    serverErr += d.toString();
  });

  try {
    const ready = await waitForHealth(baseUrl);
    if (!ready) throw new Error(`Isolated server failed to start on ${port}: ${serverErr}`);
    assertTest('ISOLATION', 'Ephemeral server started on isolated DB copy', true, `port=${port}`);

    // 1. Verify /api/health contract and dynamic counts
    const expected = parseClientRegistry();
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const healthJson = await healthRes.json();
    const d = healthJson?.data || {};
    assertTest('HEALTH', 'HTTP 200 and backward-compatible envelope',
      healthRes.status === 200 && healthJson?.success === true && d.status === 'ok' && d.phase === 5 && typeof d.modules === 'number',
      `status=${healthRes.status} phase=${d.phase} modules=${d.modules}`);
    assertTest('HEALTH', 'Dynamic registry counts match source files exactly',
      d.modules === expected.modules &&
      d.registeredModules === expected.registeredModules &&
      d.uniqueModulePaths === expected.uniqueModulePaths &&
      d.navGroups === expected.navGroups &&
      d.authenticatedRoutes === expected.authenticatedRoutes &&
      d.publicRoutes === expected.publicRoutes &&
      d.totalRoutes === expected.totalRoutes &&
      d.apiRouters === expected.apiRouters &&
      d.countsSource === 'registry',
      JSON.stringify({ actual: d, expected }));

    // 2. Verify SQLite integrity, foreign keys, migrations, and audit records on copy
    const { PrismaClient } = require(path.join(ROOT, 'server/generated/prisma'));
    const db = new PrismaClient({ datasources: { db: { url: `file:${TMP_DB}` } } });
    try {
      const ic = await db.$queryRawUnsafe('PRAGMA integrity_check');
      const fk = await db.$queryRawUnsafe('PRAGMA foreign_key_check');
      const migs = await db.$queryRawUnsafe('SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY started_at');
      const auditCount = await db.auditLog.count();
      const loginAudits = await db.auditLog.count({ where: { action: 'LOGIN' } });
      assertTest('DATABASE', 'PRAGMA integrity_check ok & zero FK violations',
        ic?.[0]?.integrity_check === 'ok' && Array.isArray(fk) && fk.length === 0,
        `integrity=${ic?.[0]?.integrity_check} fkErrors=${fk?.length}`);
      assertTest('DATABASE', 'Migrations applied and legitimate audit history preserved',
        Array.isArray(migs) && migs.length >= 2 && auditCount >= 60 && loginAudits > 0,
        `migrations=${migs?.length} auditLog=${auditCount} loginAudits=${loginAudits}`);
    } finally {
      await db.$disconnect();
    }

    // 3. Auth tokens for SUPER_ADMIN & self-registered STAFF
    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'super_admin@hospital.com', password: 'Admin@123' }),
    }).then((r) => r.json());
    const adminToken = adminLogin?.data?.accessToken;
    assertTest('AUTH', 'SUPER_ADMIN login on isolated DB', Boolean(adminToken));

    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Iso', lastName: 'Staff', email: `isostaff.${RUN_ID}@hospital.com`, password: 'Password@123' }),
    });
    const staffLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `isostaff.${RUN_ID}@hospital.com`, password: 'Password@123' }),
    }).then((r) => r.json());
    const staffToken = staffLogin?.data?.accessToken;
    assertTest('AUTH', 'Self-registered STAFF login on isolated DB', Boolean(staffToken));

    // 4. Radiology DICOM & Image Series Workflow + RBAC + Validation
    const patientsRes = await fetch(`${baseUrl}/api/patients?limit=5`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    const firstPatient = (patientsRes?.data?.items || patientsRes?.data || [])[0];
    assertTest('RADIOLOGY', 'Load existing patient for imaging order', Boolean(firstPatient?.id));

    const existingOrders = await fetch(`${baseUrl}/api/radiology`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    const externalOrder = (existingOrders?.data || []).find((o) =>
      (o.studies || []).some((s) => s.storageKind === 'EXTERNAL_PACS'),
    );
    if (externalOrder) {
      const extStudy = externalOrder.studies.find((s) => s.storageKind === 'EXTERNAL_PACS');
      const extRes = await fetch(`${baseUrl}/api/radiology/studies/${extStudy.id}/file`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const extJson = await extRes.json();
      assertTest('RADIOLOGY', 'External PACS reference clearly reports missing local binary (404)',
        extRes.status === 404 && /external pacs/i.test(extJson?.error || ''),
        `status=${extRes.status} msg=${extJson?.error}`);
    } else {
      assertTest('RADIOLOGY', 'Seeded external PACS study exists', false, 'none found');
    }

    // Create fresh order with NO series attached
    const newOrderRes = await fetch(`${baseUrl}/api/radiology`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        patientId: firstPatient.id,
        modality: 'CT',
        studyName: 'QA CT Head Plain',
        price: 4500,
        priority: 'URGENT',
      }),
    });
    const newOrder = (await newOrderRes.json())?.data;
    assertTest('RADIOLOGY', 'Create order with no attached DICOM series',
      newOrderRes.status === 201 && Array.isArray(newOrder?.studies) && newOrder.studies.length === 0,
      `orderId=${newOrder?.id}`);

    // STAFF RBAC blocked on series upload (403)
    const staffFd = new FormData();
    staffFd.append('file', new Blob([createSampleDicomBuffer()], { type: 'application/dicom' }), 'test.dcm');
    const staffUpload = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${staffToken}` },
      body: staffFd,
    });
    assertTest('RBAC', 'STAFF blocked from uploading radiology series (403)', staffUpload.status === 403, `status=${staffUpload.status}`);

    // Unsupported/spoofed file rejected (400)
    const badFd = new FormData();
    badFd.append('file', new Blob([Buffer.from('not a real dicom file at all')], { type: 'application/dicom' }), 'fake.dcm');
    const badUpload = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: badFd,
    });
    assertTest('RADIOLOGY', 'Invalid/spoofed .dcm rejected with 400', badUpload.status === 400, `status=${badUpload.status}`);

    // Valid DICOM upload & stream back
    const dcmFd = new FormData();
    dcmFd.append('file', new Blob([createSampleDicomBuffer()], { type: 'application/dicom' }), 'head-ct.dcm');
    dcmFd.append('studyUid', '1.2.840.99999.QA.1001');
    const dcmRes = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: dcmFd,
    });
    const dcmStudy = (await dcmRes.json())?.data;
    assertTest('RADIOLOGY', 'Valid Part-10 DICOM series uploaded & enriched',
      dcmRes.status === 201 && dcmStudy?.storageKind === 'LOCAL_DICOM' && dcmStudy?.fileExists === true,
      `studyId=${dcmStudy?.id} kind=${dcmStudy?.storageKind}`);

    const dcmFileRes = await fetch(`${baseUrl}/api/radiology/studies/${dcmStudy.id}/file`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const dcmBytes = Buffer.from(await dcmFileRes.arrayBuffer());
    assertTest('RADIOLOGY', 'DICOM file streams with nosniff and DICM header',
      dcmFileRes.status === 200 &&
      (dcmFileRes.headers.get('content-type') || '').includes('application/dicom') &&
      dcmFileRes.headers.get('x-content-type-options') === 'nosniff' &&
      dcmBytes.subarray(128, 132).toString('ascii') === 'DICM',
      `bytes=${dcmBytes.length}`);

    // Valid PNG diagnostic image upload & preview stream
    const pngFd = new FormData();
    pngFd.append('file', new Blob([SAMPLE_PNG_BUFFER], { type: 'image/png' }), 'preview.png');
    const pngRes = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: pngFd,
    });
    const pngStudy = (await pngRes.json())?.data;
    assertTest('RADIOLOGY', 'Valid PNG diagnostic image series uploaded',
      pngRes.status === 201 && pngStudy?.storageKind === 'LOCAL_IMAGE' && pngStudy?.isRenderableImage === true,
      `studyId=${pngStudy?.id}`);

    const pngFileRes = await fetch(`${baseUrl}/api/radiology/studies/${pngStudy.id}/file`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertTest('RADIOLOGY', 'PNG diagnostic image streams inline',
      pngFileRes.status === 200 && (pngFileRes.headers.get('content-type') || '').includes('image/png'),
      `ct=${pngFileRes.headers.get('content-type')}`);

    // STAFF blocked from detaching series (403)
    const staffDel = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies/${dcmStudy.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assertTest('RBAC', 'STAFF blocked from detaching radiology series (403)', staffDel.status === 403, `status=${staffDel.status}`);

    // Admin detach removes record and file
    const delDcm = await fetch(`${baseUrl}/api/radiology/${newOrder.id}/studies/${dcmStudy.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const afterDelGet = await fetch(`${baseUrl}/api/radiology/studies/${dcmStudy.id}/file`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assertTest('RADIOLOGY', 'Detaching series deletes DB row and stored file',
      delDcm.status === 200 && afterDelGet.status === 404,
      `del=${delDcm.status} getAfter=${afterDelGet.status}`);

    // 5. Optional isolated full browser E2E audit
    if (RUN_E2E) {
      console.log('\nRunning full browser E2E audit against isolated server...');
      const e2eCode = await new Promise((resolve) => {
        const child = spawn('node', ['scripts/e2e-regression-audit.mjs'], {
          cwd: ROOT,
          env: {
            ...process.env,
            AUDIT_BASE_URL: baseUrl,
            AUDIT_OUT: E2E_OUT,
          },
          stdio: 'inherit',
        });
        child.on('exit', resolve);
      });
      assertTest('E2E', 'Isolated browser audit (96 routes, 8 viewports, 14 interactions)', e2eCode === 0, `exit=${e2eCode}`);
    }
  } finally {
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 400));
    try { fs.unlinkSync(TMP_DB); } catch {}
    try { fs.rmSync(TMP_UPLOADS, { recursive: true, force: true }); } catch {}
    try { fs.unlinkSync(E2E_OUT); } catch {}

    const liveHashAfter = sha256(LIVE_DB);
    const unchanged = liveHashBefore === liveHashAfter;
    assertTest('ISOLATION', 'Live prisma/dev.db SHA-256 unchanged byte-for-byte',
      unchanged,
      `before=${liveHashBefore.slice(0, 16)} after=${liveHashAfter.slice(0, 16)}`);
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`\n=== ISOLATED TEST SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
