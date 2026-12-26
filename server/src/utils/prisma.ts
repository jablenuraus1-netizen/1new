import fs from 'fs';
import os from 'os';
import path from 'path';
import { PrismaClient } from '../../generated/prisma';

const REPO_ROOT = path.resolve(__dirname, '../../..');
const PRISMA_DIR = path.join(REPO_ROOT, 'prisma');

function toPrismaFileUrl(absPath: string): string {
  return `file:${absPath.replace(/\\/g, '/')}`;
}

function isDirWritable(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function resolveExplicitSqlitePath(rawUrl: string): string | null {
  if (!rawUrl.startsWith('file:')) return null;
  const target = rawUrl.slice('file:'.length);
  if (!target) return null;
  if (path.isAbsolute(target)) {
    return path.resolve(target);
  }
  const cleaned = target.replace(/\\/g, '/').replace(/^\.\//, '');
  return cleaned.startsWith('prisma/')
    ? path.resolve(REPO_ROOT, cleaned)
    : path.resolve(PRISMA_DIR, cleaned);
}

function resolveRuntimeDatabaseUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL?.trim();

  if (rawUrl) {
    if (!rawUrl.startsWith('file:')) {
      return rawUrl;
    }
    const resolvedPath = resolveExplicitSqlitePath(rawUrl);
    if (resolvedPath) {
      if (isDirWritable(path.dirname(resolvedPath))) {
        return toPrismaFileUrl(resolvedPath);
      }
      // Read-only deployment fallback when repo folder cannot be written
      if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).size >= 4096) {
        const tmpDir = path.join(os.tmpdir(), 'evercare-hms');
        const tmpDb = path.join(tmpDir, 'dev.db');
        fs.mkdirSync(tmpDir, { recursive: true });
        if (!fs.existsSync(tmpDb) || fs.statSync(resolvedPath).mtimeMs > fs.statSync(tmpDb).mtimeMs) {
          fs.copyFileSync(resolvedPath, tmpDb);
        }
        return toPrismaFileUrl(tmpDb);
      }
    }
  }

  // When DATABASE_URL is omitted (e.g. hosted preview container), preserve existing /tmp runtime DB if present
  const repoDb = path.join(PRISMA_DIR, 'dev.db');
  const tmpDir = path.join(os.tmpdir(), 'evercare-hms');
  const tmpDb = path.join(tmpDir, 'dev.db');

  if (fs.existsSync(tmpDb) && fs.statSync(tmpDb).size >= 4096) {
    return toPrismaFileUrl(tmpDb);
  }

  if (fs.existsSync(repoDb) && fs.statSync(repoDb).size >= 4096) {
    if (isDirWritable(PRISMA_DIR)) {
      return toPrismaFileUrl(repoDb);
    }
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.copyFileSync(repoDb, tmpDb);
    return toPrismaFileUrl(tmpDb);
  }

  fs.mkdirSync(PRISMA_DIR, { recursive: true });
  return toPrismaFileUrl(repoDb);
}

const resolvedUrl = resolveRuntimeDatabaseUrl();
if (resolvedUrl) {
  process.env.DATABASE_URL = resolvedUrl;
}

let prisma: PrismaClient;
try {
  prisma = new PrismaClient({
    datasources: { db: { url: process.env.DATABASE_URL } },
  });
} catch {
  console.warn('[HMS] Database initialization fallback active');
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0,
    aggregate: async () => ({ _sum: {}, _count: 0 }),
    create: async (d: { data?: Record<string, unknown> }) => d?.data ?? {},
    update: async (d: { data?: Record<string, unknown> }) => d?.data ?? {},
    upsert: async (d: { create?: Record<string, unknown> }) => d?.create ?? {},
    delete: async () => ({}),
  };
  prisma = new Proxy({} as PrismaClient, { get: () => noOp });
}

export { prisma };
