import fs from 'fs';
import path from 'path';

export interface RegistryMetadata {
  modules: number;
  registeredModules: number;
  uniqueModulePaths: number;
  navGroups: number;
  authenticatedRoutes: number;
  publicRoutes: number;
  totalRoutes: number;
  apiRouters: number;
  countsSource: 'registry' | 'server-only';
}

const PUBLIC_ROUTES = new Set(['/login', '/register']);

let cachedClientCounts: Omit<RegistryMetadata, 'apiRouters' | 'modules'> | null = null;

function resolveRepoFile(relPath: string): string | null {
  const candidates = [
    path.resolve(__dirname, '../../..', relPath),
    path.resolve(process.cwd(), relPath),
    path.resolve(process.cwd(), '..', relPath),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

function loadClientRegistryCounts(): Omit<RegistryMetadata, 'apiRouters' | 'modules'> {
  if (cachedClientCounts) return cachedClientCounts;

  const constantsPath = resolveRepoFile('client/src/lib/constants.ts');
  const appPath = resolveRepoFile('client/src/App.tsx');

  if (!constantsPath || !appPath) {
    cachedClientCounts = {
      registeredModules: 0,
      uniqueModulePaths: 0,
      navGroups: 0,
      authenticatedRoutes: 0,
      publicRoutes: 0,
      totalRoutes: 0,
      countsSource: 'server-only',
    };
    return cachedClientCounts;
  }

  const constantsSrc = fs.readFileSync(constantsPath, 'utf8');
  const navGroupsStart = constantsSrc.indexOf('export const NAV_GROUPS');
  const navItemsStart = constantsSrc.indexOf('export const NAV_ITEMS');
  const navItemsEnd = constantsSrc.indexOf('export function isNavItemActive');

  const navGroupsSection =
    navGroupsStart >= 0 && navItemsStart > navGroupsStart
      ? constantsSrc.slice(navGroupsStart, navItemsStart)
      : '';
  const navItemsSection =
    navItemsStart >= 0
      ? constantsSrc.slice(navItemsStart, navItemsEnd > navItemsStart ? navItemsEnd : constantsSrc.length)
      : '';

  const navGroupIds = new Set(Array.from(navGroupsSection.matchAll(/^\s{4}id:\s*'([^']+)'/gm)).map((m) => m[1]));
  const navTos = Array.from(navItemsSection.matchAll(/^\s{4}to:\s*'([^']+)'/gm)).map((m) => m[1]);
  const uniqueModulePaths = new Set(navTos.map((to) => to.split('?')[0])).size;

  const appSrc = fs.readFileSync(appPath, 'utf8');
  const uniqueRoutes = new Set(
    Array.from(appSrc.matchAll(/<Route\s+path="([^"]+)"/g))
      .map((m) => m[1])
      .filter((r) => r !== '*'),
  );
  let publicRoutes = 0;
  let authenticatedRoutes = 0;
  for (const r of uniqueRoutes) {
    if (PUBLIC_ROUTES.has(r)) publicRoutes += 1;
    else authenticatedRoutes += 1;
  }

  cachedClientCounts = {
    registeredModules: navTos.length,
    uniqueModulePaths,
    navGroups: navGroupIds.size,
    authenticatedRoutes,
    publicRoutes,
    totalRoutes: uniqueRoutes.size,
    countsSource: 'registry',
  };
  return cachedClientCounts;
}

export function getRegistryMetadata(apiRouters: number): RegistryMetadata {
  const client = loadClientRegistryCounts();
  return {
    modules: client.uniqueModulePaths,
    ...client,
    apiRouters,
  };
}
