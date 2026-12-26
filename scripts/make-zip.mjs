import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';

const rootDir = path.resolve(process.cwd());
const outFileName = 'EVERCARE-HMS-LOCAL-COMPLETE.zip';
const zipPath = path.join(rootDir, outFileName);

const excludeDirs = new Set([
  'node_modules',
  'dist',
  '.git',
  '.bun',
  '.vscode',
  '.next',
  '.turbo',
  'uploads',
  'logs',
  'generated',
  'backups',
]);

const excludeRelPrefixes = [
  'server/dist/',
  'client/dist/',
  'server/generated/',
  'server/uploads/',
  'uploads/',
  'logs/',
  'prisma/backups/',
];

const excludeFiles = new Set([
  outFileName,
  'evercare-hospital-hms-portable.zip',
  '.env',
  '.env.local',
  'bun.lock',
  'bun.lockb',
  'bunfig.toml',
  '.DS_Store',
  'Thumbs.db',
  'audit-report.txt',
  'phase2_routes_dump.txt',
  'master-audit.txt',
]);

function shouldExclude(relPath, isDir) {
  const normalized = relPath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  const filename = parts[parts.length - 1];

  for (const part of parts) {
    if (excludeDirs.has(part)) return true;
  }

  const withSlash = isDir ? `${normalized}/` : normalized;
  for (const prefix of excludeRelPrefixes) {
    if (withSlash === prefix || withSlash.startsWith(prefix)) return true;
  }

  if (isDir) return false;

  if (excludeFiles.has(filename)) return true;
  if (filename.startsWith('.env.') && filename !== '.env.example') return true;
  if (filename.startsWith('_tmp_') || filename.endsWith('.tmp')) return true;

  const lower = filename.toLowerCase();
  if (
    lower.endsWith('.zip') ||
    lower.endsWith('.db') ||
    lower.endsWith('.db-journal') ||
    lower.endsWith('.db-wal') ||
    lower.endsWith('.db-shm') ||
    lower.endsWith('.sqlite') ||
    lower.endsWith('.sqlite3') ||
    lower.endsWith('.log')
  ) {
    return true;
  }

  return false;
}

const zip = new AdmZip();
let addedCount = 0;

function addRecursive(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(rootDir, fullPath);
    if (shouldExclude(relPath, entry.isDirectory())) continue;

    if (entry.isDirectory()) {
      addRecursive(fullPath);
    } else if (entry.isFile()) {
      const normalized = relPath.replace(/\\/g, '/');
      const folderInZip = path.dirname(normalized) === '.' ? '' : path.dirname(normalized);
      zip.addLocalFile(fullPath, folderInZip);
      addedCount++;
    }
  }
}

if (fs.existsSync(zipPath)) {
  fs.unlinkSync(zipPath);
}

console.log(`Building clean complete ZIP archive at: ${zipPath}`);
addRecursive(rootDir);
zip.writeZip(zipPath);

const stats = fs.statSync(zipPath);
console.log(`Packed ${addedCount} files -> ${outFileName} (${(stats.size / (1024 * 1024)).toFixed(2)} MB)`);
