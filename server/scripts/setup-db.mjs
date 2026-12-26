import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');
const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');
const generatedIndexPath = path.join(rootDir, 'server', 'generated', 'prisma', 'index.js');

export const SEED_SCRIPTS = [
  'seed.ts',
  'seed-phase2.ts',
  'seed-phase3.ts',
  'seed-phase4.ts',
  'seed-phase5.ts',
  'seed-missing.ts',
  'seed-doctor-fees.ts',
  'seed-guardians.ts',
  'seed-compliance.ts',
  'seed-engagement.ts',
  'seed-governance.ts',
  'seed-interop.ts',
  'seed-support-ops.ts',
  'seed-system.ts',
  'seed-tech-platform.ts',
  'seed-demo-extra.ts',
];

function readDotEnv(envFile) {
  const vars = {};
  if (!fs.existsSync(envFile)) return vars;
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    vars[key] = val;
  }
  return vars;
}

function resolveDbFilePath() {
  const dotEnv = readDotEnv(path.join(rootDir, '.env'));
  const raw = process.env.DATABASE_URL?.trim() || dotEnv.DATABASE_URL?.trim();
  if (raw && raw.startsWith('file:')) {
    const target = raw.slice('file:'.length);
    if (path.isAbsolute(target)) return path.resolve(target);
    const cleaned = target.replace(/\\/g, '/').replace(/^\.\//, '');
    return cleaned.startsWith('prisma/')
      ? path.resolve(rootDir, cleaned)
      : path.resolve(rootDir, 'prisma', cleaned);
  }
  return path.join(rootDir, 'prisma', 'dev.db');
}

const dbFilePath = resolveDbFilePath();
const resolvedDbUrl = `file:${dbFilePath.replace(/\\/g, '/')}`;
const env = {
  ...process.env,
  DATABASE_URL: resolvedDbUrl,
};

if (!fs.existsSync(generatedIndexPath)) {
  console.log('[setup-db] Generating Prisma Client into server/generated/prisma...');
  execSync(`npx prisma generate --schema="${schemaPath}"`, {
    cwd: rootDir,
    env,
    stdio: 'inherit',
  });
}

const isFreshDb = !fs.existsSync(dbFilePath) || fs.statSync(dbFilePath).size < 4096;
if (isFreshDb) {
  fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });
  console.log(`[setup-db] Initializing SQLite database at ${dbFilePath}...`);
  execSync(`npx prisma db push --schema="${schemaPath}" --skip-generate`, {
    cwd: rootDir,
    env,
    stdio: 'inherit',
  });

  for (const script of SEED_SCRIPTS) {
    const scriptPath = path.join(rootDir, 'prisma', script);
    if (fs.existsSync(scriptPath)) {
      console.log(`[setup-db] Seeding ${script}...`);
      execSync(`npx tsx "${scriptPath}"`, {
        cwd: rootDir,
        env,
        stdio: 'inherit',
      });
    }
  }
}
