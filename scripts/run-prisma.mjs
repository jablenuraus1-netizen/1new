import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');

const SEED_SCRIPTS = [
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

function resolveDbUrl() {
  const dotEnv = readDotEnv(path.join(rootDir, '.env'));
  const raw = process.env.DATABASE_URL?.trim() || dotEnv.DATABASE_URL?.trim();
  if (raw && raw.startsWith('file:')) {
    const target = raw.slice('file:'.length);
    const abs = path.isAbsolute(target)
      ? path.resolve(target)
      : target.replace(/\\/g, '/').replace(/^\.\//, '').startsWith('prisma/')
        ? path.resolve(rootDir, target.replace(/\\/g, '/').replace(/^\.\//, ''))
        : path.resolve(rootDir, 'prisma', target.replace(/\\/g, '/').replace(/^\.\//, ''));
    return `file:${abs.replace(/\\/g, '/')}`;
  }
  if (raw) return raw;
  return `file:${path.join(rootDir, 'prisma', 'dev.db').replace(/\\/g, '/')}`;
}

const cmd = process.argv[2] || 'migrate';
const env = {
  ...process.env,
  DATABASE_URL: resolveDbUrl(),
};

if (cmd === 'generate') {
  execSync(`npx prisma generate --schema="${schemaPath}"`, { cwd: rootDir, env, stdio: 'inherit' });
} else if (cmd === 'migrate') {
  execSync(`npx prisma db push --schema="${schemaPath}"`, { cwd: rootDir, env, stdio: 'inherit' });
} else if (cmd === 'seed') {
  for (const script of SEED_SCRIPTS) {
    const scriptPath = path.join(rootDir, 'prisma', script);
    if (fs.existsSync(scriptPath)) {
      console.log(`[prisma:seed] Running ${script}...`);
      execSync(`npx tsx "${scriptPath}"`, { cwd: rootDir, env, stdio: 'inherit' });
    }
  }
} else {
  console.error(`Unknown command: ${cmd}. Expected generate | migrate | seed.`);
  process.exit(1);
}
