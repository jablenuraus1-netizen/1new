import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Resolve playwright from workspace or container global installation
function loadPlaywright() {
  const candidates = [
    'playwright',
    'playwright-core',
    '/usr/local/share/bun-global/node_modules/playwright-core',
    '/usr/local/share/bun-global/node_modules/playwright',
  ];
  for (const c of candidates) {
    try {
      return require(c);
    } catch {
      // try next
    }
  }
  throw new Error('Could not locate playwright / playwright-core.');
}

function findExecutable() {
  const explicit = process.env.CHROMIUM_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const candidates = [
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  // Search /ms-playwright if a different revision exists
  if (fs.existsSync('/ms-playwright')) {
    for (const dir of fs.readdirSync('/ms-playwright')) {
      const p1 = path.join('/ms-playwright', dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      const p2 = path.join('/ms-playwright', dir, 'chrome-linux', 'chrome');
      if (fs.existsSync(p1)) return p1;
      if (fs.existsSync(p2)) return p2;
    }
  }
  return undefined;
}

const BASE_URL = process.env.AUDIT_BASE_URL || 'http://127.0.0.1:3000';
const ADMIN_EMAIL = process.env.AUDIT_EMAIL || 'super_admin@hospital.com';
const ADMIN_PASSWORD = process.env.AUDIT_PASSWORD || 'Admin@123';
const OUT_JSON = process.env.AUDIT_OUT || '/tmp/evercare-audit-results.json';
const QUICK_MODE = process.env.AUDIT_QUICK === '1';

// Automatically discover all routes registered in client/src/App.tsx
function discoverRoutes() {
  const appSrc = fs.readFileSync(path.resolve('client/src/App.tsx'), 'utf8');
  const seen = new Set();
  const routes = [];
  for (const m of appSrc.matchAll(/<Route\s+path="([^"]+)"\s+element=\{([^\n]+)\}\s*\/>/g)) {
    const route = m[1];
    if (route === '*' || seen.has(route)) continue;
    seen.add(route);
    const titleMatch = m[2].match(/title="([^"]+)"/);
    const compMatch = m[2].match(/<(\w+)/);
    routes.push({
      route,
      component: compMatch?.[1] || 'Unknown',
      title: titleMatch?.[1] || route,
      isAuthPublic: route === '/login' || route === '/register',
    });
  }
  return routes;
}

const VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'desktop-1366', width: 1366, height: 768 },
  { name: 'tablet-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-430', width: 430, height: 932 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-360', width: 360, height: 800 },
];

const RESPONSIVE_ROUTES = [
  '/',
  '/patients',
  '/appointments',
  '/billing',
  '/payroll',
  '/admissions',
  '/vitals',
  '/emr',
  '/pharmacy',
  '/lab',
  '/inventory',
  '/maternity',
  '/notifications',
  '/icu',
  '/dental',
  '/cdss',
  '/cpoe',
  '/cost-accounting',
  '/tax-compliance',
  '/profile',
  '/fixed-assets',
  '/settings',
];

async function waitSettled(page, timeoutMs = 4500) {
  await page.waitForLoadState('networkidle', { timeout: timeoutMs }).catch(() => {});
  await page.waitForTimeout(250);
  // Wait briefly if lazy route spinner is still visible
  const started = Date.now();
  while (Date.now() - started < 3000) {
    const loading = await page.evaluate(() => {
      const txt = document.body?.innerText || '';
      return txt.includes('Loading workspace…') || txt.includes('Verifying session…');
    });
    if (!loading) break;
    await page.waitForTimeout(150);
  }
}

async function inspectCurrentPage(page, route, vpName) {
  return page.evaluate(({ route, vpName }) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const docOverflowX = document.documentElement.scrollWidth - vw;
    const bodyOverflowX = document.body.scrollWidth - vw;
    const main = document.querySelector('main');
    const mainRect = main ? main.getBoundingClientRect() : null;
    const mainScrollHeight = main ? main.scrollHeight : 0;
    const mainClientHeight = main ? main.clientHeight : 0;
    const mainScrollWidth = main ? main.scrollWidth : 0;
    const mainClientWidth = main ? main.clientWidth : 0;
    const mainOverflowX = main ? mainScrollWidth - mainClientWidth : 0;

    // Test vertical scrolling when content exceeds viewport
    let scrollWorked = true;
    let maxScrollTop = 0;
    if (main && mainScrollHeight > mainClientHeight + 4) {
      const before = main.scrollTop;
      main.scrollTop = Math.min(240, mainScrollHeight - mainClientHeight);
      maxScrollTop = main.scrollTop;
      scrollWorked = main.scrollTop > before;
      main.scrollTop = before;
    }

    // Check error boundary or blank screen
    const bodyText = (document.body?.innerText || '').trim();
    const hasErrorBoundary = /Something went wrong|Unexpected Application Error|Cannot access .* before initialization/i.test(bodyText);
    const hasHeading = Boolean(document.querySelector('h1, h2, h3'));
    const hashNow = window.location.hash;

    // Check mobile dock overlap with main bottom padding
    const dock = document.querySelector('nav[aria-label="Mobile navigation"]');
    let dockOverlap = false;
    if (dock && main && vw < 768) {
      const dockStyle = getComputedStyle(dock);
      if (dockStyle.display !== 'none') {
        const pb = parseFloat(getComputedStyle(main).paddingBottom) || 0;
        const dockH = dock.getBoundingClientRect().height;
        if (pb < dockH) dockOverlap = true;
      }
    }

    // Check header height vs main top
    const header = document.querySelector('header');
    let headerOverlap = false;
    if (header && mainRect) {
      const hRect = header.getBoundingClientRect();
      if (hRect.bottom > mainRect.top + 2) headerOverlap = true;
    }

    // Check every visible table
    const tables = [];
    const allTables = Array.from(document.querySelectorAll('table'));
    for (let ti = 0; ti < allTables.length; ti++) {
      const table = allTables[ti];
      const tStyle = getComputedStyle(table);
      if (tStyle.display === 'none' || table.offsetParent === null) continue;
      const tRect = table.getBoundingClientRect();
      if (tRect.width === 0 || tRect.height === 0) continue;

      // Find horizontal scroll wrapper
      let wrapper = table.parentElement;
      let hasScrollWrapper = false;
      let wrapperOverflowX = 'visible';
      let wrapperCanScroll = false;
      let wrapperScrollWidth = 0;
      let wrapperClientWidth = 0;
      let wrapperRect = null;
      while (wrapper && wrapper !== main && wrapper !== document.body) {
        const ox = getComputedStyle(wrapper).overflowX;
        if (ox === 'auto' || ox === 'scroll') {
          hasScrollWrapper = true;
          wrapperOverflowX = ox;
          wrapperScrollWidth = wrapper.scrollWidth;
          wrapperClientWidth = wrapper.clientWidth;
          wrapperCanScroll = wrapperScrollWidth > wrapperClientWidth + 1;
          wrapperRect = wrapper.getBoundingClientRect();
          break;
        }
        wrapper = wrapper.parentElement;
      }

      // Header vs body alignment check
      const ths = Array.from(table.querySelectorAll('thead th'));
      const firstRow = table.querySelector('tbody tr');
      const tds = firstRow ? Array.from(firstRow.querySelectorAll('td')) : [];
      let colCountMismatch = false;
      let maxAlignDelta = 0;
      let maxWidthDelta = 0;
      const misalignments = [];

      if (ths.length > 0 && tds.length > 1 && !(tds.length === 1 && tds[0].colSpan > 1)) {
        if (ths.length !== tds.length) {
          colCountMismatch = true;
        } else {
          for (let ci = 0; ci < ths.length; ci++) {
            const hr = ths[ci].getBoundingClientRect();
            const dr = tds[ci].getBoundingClientRect();
            const dl = Math.abs(hr.left - dr.left);
            const dw = Math.abs(hr.width - dr.width);
            if (dl > maxAlignDelta) maxAlignDelta = dl;
            if (dw > maxWidthDelta) maxWidthDelta = dw;
            if (dl > 2 || dw > 2) {
              misalignments.push({
                col: ci,
                header: (ths[ci].innerText || '').trim().slice(0, 24),
                deltaLeft: Number(dl.toFixed(1)),
                deltaWidth: Number(dw.toFixed(1)),
              });
            }
          }
        }
      }

      // Check sticky column overlap on horizontal scroll
      let stickyOverlap = false;
      if (wrapper && wrapperCanScroll) {
        const prevLeft = wrapper.scrollLeft;
        wrapper.scrollLeft = Math.min(200, wrapperScrollWidth - wrapperClientWidth);
        const stickyThs = ths.filter((el) => getComputedStyle(el).position === 'sticky');
        if (stickyThs.length > 1) {
          for (let i = 0; i < stickyThs.length; i++) {
            for (let j = i + 1; j < stickyThs.length; j++) {
              const a = stickyThs[i].getBoundingClientRect();
              const b = stickyThs[j].getBoundingClientRect();
              const horizOverlap = Math.min(a.right, b.right) - Math.max(a.left, b.left);
              if (horizOverlap > 1) stickyOverlap = true;
            }
          }
        }
        wrapper.scrollLeft = prevLeft;
      }

      // Check if table leaks past viewport without wrapper
      const leaksViewport = !hasScrollWrapper && tRect.right > vw + 2;

      tables.push({
        index: ti,
        cols: ths.length,
        rows: table.querySelectorAll('tbody tr').length,
        hasScrollWrapper,
        wrapperOverflowX,
        wrapperCanScroll,
        wrapperScrollWidth: Math.round(wrapperScrollWidth),
        wrapperClientWidth: Math.round(wrapperClientWidth),
        tableWidth: Math.round(tRect.width),
        colCountMismatch,
        maxAlignDelta: Number(maxAlignDelta.toFixed(1)),
        maxWidthDelta: Number(maxWidthDelta.toFixed(1)),
        misalignments: misalignments.slice(0, 4),
        stickyOverlap,
        leaksViewport,
        stickyThead: (() => {
          const thead = table.querySelector('thead');
          return thead ? getComputedStyle(thead).position === 'sticky' : false;
        })(),
        rightEdgeInView: wrapperRect ? wrapperRect.right <= vw + 2 : tRect.right <= vw + 2,
      });
    }

    // Check elements causing doc/main horizontal overflow
    const overflowCulprits = [];
    if (docOverflowX > 1 || mainOverflowX > 1) {
      const containerRight = mainOverflowX > 1 && mainRect ? mainRect.right : vw;
      const els = Array.from(document.querySelectorAll('main *'));
      for (const el of els) {
        const s = getComputedStyle(el);
        if (s.position === 'fixed' || s.display === 'none') continue;
        // Skip inside overflow-x-auto containers
        let inScroller = false;
        let p = el.parentElement;
        while (p && p !== main) {
          const ox = getComputedStyle(p).overflowX;
          if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') {
            inScroller = true;
            break;
          }
          p = p.parentElement;
        }
        if (inScroller) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > containerRight + 3) {
          overflowCulprits.push({
            tag: el.tagName.toLowerCase(),
            cls: (el.className || '').toString().slice(0, 80),
            right: Math.round(r.right),
            limit: Math.round(containerRight),
            overflow: Math.round(r.right - containerRight),
          });
          if (overflowCulprits.length >= 5) break;
        }
      }
    }

    return {
      route,
      viewport: vpName,
      hashNow,
      vw,
      vh,
      docOverflowX: Math.round(docOverflowX),
      bodyOverflowX: Math.round(bodyOverflowX),
      mainOverflowX: Math.round(mainOverflowX),
      mainScrollHeight: Math.round(mainScrollHeight),
      mainClientHeight: Math.round(mainClientHeight),
      scrollWorked,
      maxScrollTop: Math.round(maxScrollTop),
      bodyLength: bodyText.length,
      hasHeading,
      hasErrorBoundary,
      dockOverlap,
      headerOverlap,
      tableCount: tables.length,
      tables,
      overflowCulprits,
    };
  }, { route, vpName });
}

async function run() {
  const pw = loadPlaywright();
  const executablePath = findExecutable();
  console.log(`Using playwright executable: ${executablePath || 'default'}`);
  console.log(`Target: ${BASE_URL}`);

  const routes = discoverRoutes();
  const publicRoutes = routes.filter((r) => r.isAuthPublic);
  const authRoutes = routes.filter((r) => !r.isAuthPublic);
  console.log(`Discovered ${routes.length} routes (${authRoutes.length} authenticated, ${publicRoutes.length} public).`);

  const browser = await pw.chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const report = {
    timestamp: new Date().toISOString(),
    baseUrl: BASE_URL,
    totalRoutes: routes.length,
    authRouteCount: authRoutes.length,
    publicRouteResults: [],
    moduleResults: [],
    responsiveResults: [],
    interactionResults: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };

  let currentContextLabel = 'init';

  const attachListeners = (page) => {
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Ignore expected pre-login /auth/me 401 noise on login page
        if (currentContextLabel === '/login' && /401|Unauthorized/i.test(text)) return;
        report.consoleErrors.push({ where: currentContextLabel, text: text.slice(0, 240) });
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push({ where: currentContextLabel, text: String(err).slice(0, 300) });
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        const url = res.url();
        if (currentContextLabel === '/login' && url.includes('/api/auth/me') && res.status() === 401) return;
        if (url.includes('/favicon.ico')) return;
        report.failedRequests.push({ where: currentContextLabel, status: res.status(), url: url.slice(0, 200) });
      }
    });
  };

  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  attachListeners(page);

  // 1. Public routes
  for (const r of publicRoutes) {
    currentContextLabel = r.route;
    await page.goto(`${BASE_URL}/#${r.route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await waitSettled(page);
    const res = await inspectCurrentPage(page, r.route, 'desktop-1440');
    report.publicRouteResults.push({ ...res, title: r.title, component: r.component });
  }

  // 2. Real Login via UI
  currentContextLabel = 'login-flow';
  await page.goto(`${BASE_URL}/#/login`, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await waitSettled(page);
  await page.fill('input[type="email"], input[name="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"], input[name="password"]', ADMIN_PASSWORD);
  await Promise.all([
    page.waitForURL((u) => !u.hash.includes('/login'), { timeout: 15000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await waitSettled(page, 6000);
  const loggedInHash = await page.evaluate(() => window.location.hash);
  console.log(`Login completed. Current hash: ${loggedInHash}`);

  // 3. Audit ALL authenticated routes at 1440x900
  const routesToAudit = QUICK_MODE ? authRoutes.slice(0, 15) : authRoutes;
  let idx = 0;
  for (const r of routesToAudit) {
    idx++;
    currentContextLabel = r.route;
    try {
      await page.goto(`${BASE_URL}/#${r.route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitSettled(page, 4500);
      const res = await inspectCurrentPage(page, r.route, 'desktop-1440');
      report.moduleResults.push({ ...res, title: r.title, component: r.component });
      const flags = [];
      if (res.hasErrorBoundary) flags.push('ERROR_BOUNDARY');
      if (res.docOverflowX > 1) flags.push(`DOC_OX=${res.docOverflowX}`);
      if (res.mainOverflowX > 1) flags.push(`MAIN_OX=${res.mainOverflowX}`);
      if (!res.scrollWorked) flags.push('SCROLL_FAIL');
      if (res.tables.some((t) => t.maxAlignDelta > 2)) flags.push('TABLE_ALIGN');
      if (res.tables.some((t) => t.colCountMismatch)) flags.push('COL_MISMATCH');
      if (res.tables.some((t) => t.stickyOverlap)) flags.push('STICKY_OVERLAP');
      if (res.tables.some((t) => t.leaksViewport)) flags.push('TABLE_LEAK');
      console.log(`[${idx}/${routesToAudit.length}] ${r.route} tables=${res.tableCount} h=${res.mainScrollHeight} ${flags.length ? 'WARN: ' + flags.join(',') : 'OK'}`);
    } catch (err) {
      console.log(`[${idx}/${routesToAudit.length}] ${r.route} ERROR: ${err.message}`);
      report.moduleResults.push({
        route: r.route,
        title: r.title,
        component: r.component,
        viewport: 'desktop-1440',
        error: String(err.message).slice(0, 200),
      });
    }
  }

  // 4. Interaction Regression Suite (12+ scenarios)
  console.log('\nRunning Interaction Regression Suite...');
  const recordInteraction = (name, pass, details) => {
    report.interactionResults.push({ name, pass, details });
    console.log(`  [${pass ? 'PASS' : 'FAIL'}] ${name} — ${details}`);
  };

  // Helper to scroll Patients down
  await page.setViewportSize({ width: 1440, height: 900 });
  currentContextLabel = 'interaction-patients';
  await page.goto(`${BASE_URL}/#/patients`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  await page.waitForTimeout(400);

  // 4.1 Search while scrolled down
  const beforeSearch = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return -1;
    main.scrollTop = Math.min(420, main.scrollHeight - main.clientHeight);
    return main.scrollTop;
  });
  const searchInput = page.locator('main input[type="search"], main input[placeholder*="Search"]').first();
  if (await searchInput.count()) {
    await searchInput.fill('Amina');
    await page.waitForTimeout(600);
    const searchScroll = await page.evaluate(() => {
      const m = document.querySelector('main');
      if (!m) return { scrollTop: -1, maxScroll: -1 };
      return { scrollTop: m.scrollTop, maxScroll: Math.max(0, m.scrollHeight - m.clientHeight) };
    });
    const expectedScroll = Math.min(beforeSearch, searchScroll.maxScroll);
    const keptScroll =
      beforeSearch > 100 &&
      (searchScroll.maxScroll === 0 || searchScroll.scrollTop > 0) &&
      Math.abs(searchScroll.scrollTop - expectedScroll) <= 24;
    recordInteraction(
      'Search while scrolled down',
      keptScroll,
      `before=${Math.round(beforeSearch)}, after=${Math.round(searchScroll.scrollTop)}, maxAfter=${Math.round(searchScroll.maxScroll)}`,
    );
    await searchInput.fill('');
    await page.waitForTimeout(400);
  } else {
    recordInteraction('Search while scrolled down', false, 'Search input not found on /patients');
  }

  // 4.2 Sort column while scrolled down
  const beforeSort = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return -1;
    main.scrollTop = Math.min(400, main.scrollHeight - main.clientHeight);
    return main.scrollTop;
  });
  const sortBtn = page.locator('table thead th button').first();
  if (await sortBtn.count()) {
    await sortBtn.click();
    await page.waitForTimeout(500);
    const afterSort = await page.evaluate(() => document.querySelector('main')?.scrollTop ?? -1);
    recordInteraction(
      'Sort table column while scrolled down',
      beforeSort > 100 && afterSort >= beforeSort - 80,
      `before=${Math.round(beforeSort)}, after=${Math.round(afterSort)}`,
    );
  } else {
    recordInteraction('Sort table column while scrolled down', false, 'Sortable header button not found');
  }

  // 4.3 Pagination while scrolled down
  const beforePage = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return -1;
    main.scrollTop = Math.max(0, main.scrollHeight - main.clientHeight);
    return main.scrollTop;
  });
  const nextPageBtn = page.locator('main button:has-text("Next")').first();
  if (await nextPageBtn.count() && !(await nextPageBtn.isDisabled())) {
    await nextPageBtn.click();
    await page.waitForTimeout(500);
    const afterPage = await page.evaluate(() => document.querySelector('main')?.scrollTop ?? -1);
    recordInteraction(
      'Change pagination while scrolled down',
      beforePage > 100 && afterPage >= beforePage - 150,
      `before=${Math.round(beforePage)}, after=${Math.round(afterPage)}`,
    );
  } else {
    recordInteraction('Change pagination while scrolled down', true, 'Single page / Next disabled');
  }

  // 4.4 Filter drawer open, scroll, apply while scrolled down
  const beforeFilter = await page.evaluate(() => {
    const main = document.querySelector('main');
    if (!main) return -1;
    main.scrollTop = Math.min(350, main.scrollHeight - main.clientHeight);
    return main.scrollTop;
  });
  const filtersBtn = page.locator('main button:has-text("Filters")').first();
  if (await filtersBtn.count()) {
    await filtersBtn.click();
    await page.waitForTimeout(300);
    const drawerCheck = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-label="Column filters"]');
      if (!dlg) return { open: false, inside: false, mainStill: -1 };
      const r = dlg.getBoundingClientRect();
      return {
        open: true,
        inside: r.right <= window.innerWidth + 1 && r.top >= 0 && r.bottom <= window.innerHeight + 1,
        mainStill: document.querySelector('main')?.scrollTop ?? -1,
      };
    });
    const selectInDrawer = page.locator('[role="dialog"][aria-label="Column filters"] select').first();
    if (await selectInDrawer.count()) {
      const opts = await selectInDrawer.locator('option').allTextContents();
      if (opts.length > 1) await selectInDrawer.selectOption({ index: 1 });
    }
    await page.locator('[role="dialog"][aria-label="Column filters"] button:has-text("Apply")').click();
    await page.waitForTimeout(400);
    const afterFilter = await page.evaluate(() => document.querySelector('main')?.scrollTop ?? -1);
    recordInteraction(
      'Filters drawer opens & preserves scroll',
      drawerCheck.open && drawerCheck.inside && afterFilter >= Math.max(0, beforeFilter - 120),
      `open=${drawerCheck.open}, inside=${drawerCheck.inside}, before=${Math.round(beforeFilter)}, after=${Math.round(afterFilter)}`,
    );
  } else {
    recordInteraction('Filters drawer opens & preserves scroll', false, 'Filters button not found');
  }

  // 4.5 Columns menu open & check not clipped
  const colBtn = page.locator('main button:has-text("Columns")').first();
  if (await colBtn.count()) {
    await colBtn.click();
    await page.waitForTimeout(250);
    const colMenuCheck = await page.evaluate(() => {
      const menus = Array.from(document.querySelectorAll('main div.absolute'));
      const open = menus.find((m) => m.innerText.includes('Show') || m.innerText.includes('Columns') || m.querySelector('input[type="checkbox"]'));
      if (!open) return { found: false };
      const r = open.getBoundingClientRect();
      return {
        found: true,
        clippedRight: r.right > window.innerWidth + 2,
        clippedBottom: r.bottom > window.innerHeight + 2,
        right: Math.round(r.right),
        vw: window.innerWidth,
        bottom: Math.round(r.bottom),
        vh: window.innerHeight,
      };
    });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    recordInteraction(
      'Columns dropdown fits viewport without clipping',
      Boolean(colMenuCheck.found && !colMenuCheck.clippedRight && !colMenuCheck.clippedBottom),
      JSON.stringify(colMenuCheck),
    );
  } else {
    recordInteraction('Columns dropdown fits viewport without clipping', false, 'Columns button not found');
  }

  // 4.6 Sidebar independent scrolling (expand a tall group first)
  const frontDeskBtn = page.locator('aside nav[aria-label="Hospital modules"] button:has-text("Front Desk")').first();
  if (await frontDeskBtn.count()) {
    await frontDeskBtn.click();
    await page.waitForTimeout(200);
  }
  const sidebarTest = await page.evaluate(() => {
    const main = document.querySelector('main');
    const nav = document.querySelector('aside nav[aria-label="Hospital modules"]');
    if (!main || !nav) return { ok: false, reason: 'missing main or nav' };
    main.scrollTop = 200;
    const mainBefore = main.scrollTop;
    const navBefore = nav.scrollTop;
    const navScrollable = nav.scrollHeight > nav.clientHeight + 2;
    nav.scrollTop = Math.min(200, Math.max(0, nav.scrollHeight - nav.clientHeight));
    const navAfter = nav.scrollTop;
    const mainAfter = main.scrollTop;
    nav.scrollTop = navBefore;
    return {
      ok: mainAfter === mainBefore && (!navScrollable || navAfter > navBefore),
      mainBefore: Math.round(mainBefore),
      mainAfter: Math.round(mainAfter),
      navScrollable,
      navScrollHeight: Math.round(nav.scrollHeight),
      navClientHeight: Math.round(nav.clientHeight),
      navAfter: Math.round(navAfter),
    };
  });
  recordInteraction('Sidebar scrolls independently of main', Boolean(sidebarTest.ok), JSON.stringify(sidebarTest));

  // 4.7 UniversalSearch modal opens & fits viewport
  await page.keyboard.press('Control+k');
  await page.waitForTimeout(300);
  const searchModalCheck = await page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"][aria-label="Universal search"]');
    if (!dlg) return { open: false };
    const r = dlg.getBoundingClientRect();
    return {
      open: true,
      fits: r.left >= 0 && r.right <= window.innerWidth + 1 && r.top >= 0 && r.bottom <= window.innerHeight + 1,
      height: Math.round(r.height),
      vh: window.innerHeight,
    };
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  recordInteraction('Universal Search modal fits viewport', Boolean(searchModalCheck.open && searchModalCheck.fits), JSON.stringify(searchModalCheck));

  // 4.8 Navigate between modules resets scroll to top cleanly
  await page.evaluate(() => {
    const m = document.querySelector('main');
    if (m) m.scrollTop = 450;
  });
  await page.goto(`${BASE_URL}/#/billing`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  const afterNavTop = await page.evaluate(() => document.querySelector('main')?.scrollTop ?? -1);
  recordInteraction('Route navigation resets scroll to top', afterNavTop === 0, `scrollTop=${afterNavTop}`);

  // 4.9 Browser Back and Forward
  await page.goBack();
  await waitSettled(page);
  const backHash = await page.evaluate(() => window.location.hash);
  await page.goForward();
  await waitSettled(page);
  const fwdHash = await page.evaluate(() => window.location.hash);
  recordInteraction(
    'Browser back and forward navigation',
    backHash.includes('/patients') && fwdHash.includes('/billing'),
    `back=${backHash}, forward=${fwdHash}`,
  );

  // 4.10 Light and Dark mode toggle
  const darkBtn = page.locator('header button[aria-label*="mode" i], header button[aria-label*="theme" i], header button[title*="mode" i], header button[title*="theme" i]').first();
  if (await darkBtn.count()) {
    const beforeDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await darkBtn.click();
    await page.waitForTimeout(250);
    const afterDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    // Toggle back to initial
    await darkBtn.click();
    await page.waitForTimeout(200);
    recordInteraction('Light and Dark mode toggle', beforeDark !== afterDark, `before=${beforeDark}, after=${afterDark}`);
  } else {
    recordInteraction('Light and Dark mode toggle', false, 'Theme toggle button not found in header');
  }

  // 4.11a QuickModal opens, has dialog role, fits viewport & scrolls (/icu)
  currentContextLabel = 'interaction-quick-modal';
  await page.goto(`${BASE_URL}/#/icu`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  const icuNewBtn = page.locator('main button:has-text("New ICU Assessment")').first();
  if (await icuNewBtn.count()) {
    await icuNewBtn.click();
    await page.waitForTimeout(300);
    const qmCheck = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (!dlg) return { open: false };
      const r = dlg.getBoundingClientRect();
      return {
        open: true,
        fits: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1,
        h: Math.round(r.height),
        vh: window.innerHeight,
      };
    });
    const closeBtn = page.locator('[role="dialog"] button[aria-label="Close"]').first();
    if (await closeBtn.count()) await closeBtn.click();
    await page.waitForTimeout(150);
    recordInteraction('QuickModal dialog fits viewport', Boolean(qmCheck.open && qmCheck.fits), JSON.stringify(qmCheck));
  } else {
    recordInteraction('QuickModal dialog fits viewport', false, 'New ICU Assessment button not found');
  }

  // 4.11b CrudModule modal opens, fits viewport & scrolls independently (/ipc)
  currentContextLabel = 'interaction-crud-modal';
  await page.goto(`${BASE_URL}/#/ipc`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  const crudNewBtn = page.locator('main button:has-text("Add ")').first();
  if (await crudNewBtn.count()) {
    await crudNewBtn.click();
    await page.waitForTimeout(300);
    const crudCheck = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-modal="true"]');
      if (!dlg) return { open: false };
      const r = dlg.getBoundingClientRect();
      return {
        open: true,
        fits: r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1,
        h: Math.round(r.height),
        vh: window.innerHeight,
      };
    });
    const closeBtn = page.locator('[role="dialog"] button[aria-label="Close form"]').first();
    if (await closeBtn.count()) await closeBtn.click();
    await page.waitForTimeout(150);
    recordInteraction('CrudModule dialog fits viewport', Boolean(crudCheck.open && crudCheck.fits), JSON.stringify(crudCheck));
  } else {
    recordInteraction('CrudModule dialog fits viewport', false, 'Add button not found on /ipc');
  }

  // 4.12 Direct nested route refresh
  currentContextLabel = 'interaction-nested-refresh';
  await page.goto(`${BASE_URL}/#/settings/hospital-profile`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  const nestedOk = await page.evaluate(() => window.location.hash.includes('/settings/hospital-profile') && (document.body.innerText || '').length > 100);
  recordInteraction('Direct nested route refresh', nestedOk, `hash=${await page.evaluate(() => window.location.hash)}`);

  // 5. Responsive Browser Matrix across ALL 8 viewports
  console.log('\nRunning Responsive Matrix (8 viewports)...');
  const vpList = QUICK_MODE ? VIEWPORTS.slice(1, 3) : VIEWPORTS;
  const respRoutes = QUICK_MODE ? RESPONSIVE_ROUTES.slice(0, 4) : RESPONSIVE_ROUTES;
  for (const vp of vpList) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    let vpFails = 0;
    for (const route of respRoutes) {
      currentContextLabel = `${vp.name}:${route}`;
      await page.goto(`${BASE_URL}/#${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await waitSettled(page, 4000);
      const res = await inspectCurrentPage(page, route, vp.name);
      report.responsiveResults.push(res);
      if (res.docOverflowX > 1 || res.mainOverflowX > 1 || res.dockOverlap || res.headerOverlap || res.tables.some((t) => t.leaksViewport)) {
        vpFails++;
        console.log(`  [FAIL] ${vp.name} ${route}: docOX=${res.docOverflowX} mainOX=${res.mainOverflowX} dockOverlap=${res.dockOverlap} headerOverlap=${res.headerOverlap} leak=${res.tables.some((t) => t.leaksViewport)}`);
      }
    }
    console.log(`Viewport ${vp.name} (${vp.width}x${vp.height}): ${respRoutes.length - vpFails}/${respRoutes.length} clean`);
  }

  // 5b. Mobile dock menu sheet test at 390x844
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE_URL}/#/patients`, { waitUntil: 'domcontentloaded' });
  await waitSettled(page);
  const menuBtn = page.locator('nav[aria-label="Mobile navigation"] button:has-text("Menu")');
  if (await menuBtn.count()) {
    await menuBtn.click();
    await page.waitForTimeout(300);
    const mobileMenu = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-label="Hospital modules menu"]');
      if (!dlg) return { open: false };
      const r = dlg.getBoundingClientRect();
      return {
        open: true,
        fits: r.bottom <= window.innerHeight + 1 && r.top >= 0 && r.width <= window.innerWidth + 1,
        h: Math.round(r.height),
        vh: window.innerHeight,
      };
    });
    recordInteraction('Mobile navigation sheet fits viewport', Boolean(mobileMenu.open && mobileMenu.fits), JSON.stringify(mobileMenu));
  }

  // Summary
  fs.writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
  const moduleDefects = report.moduleResults.filter(
    (m) => m.error || m.hasErrorBoundary || m.docOverflowX > 1 || m.mainOverflowX > 1 || !m.scrollWorked || (m.tables || []).some((t) => t.maxAlignDelta > 2 || t.colCountMismatch || t.stickyOverlap || t.leaksViewport),
  );
  const respDefects = report.responsiveResults.filter(
    (r) => r.docOverflowX > 1 || r.mainOverflowX > 1 || r.dockOverlap || r.headerOverlap || r.tables.some((t) => t.leaksViewport),
  );
  const failedInteractions = report.interactionResults.filter((x) => !x.pass);

  console.log('\n=== AUDIT SUMMARY ===');
  console.log(`Modules audited: ${report.moduleResults.length}/${authRoutes.length}`);
  console.log(`Module defects: ${moduleDefects.length}`);
  console.log(`Responsive checks: ${report.responsiveResults.length}, defects: ${respDefects.length}`);
  console.log(`Interactions: ${report.interactionResults.length - failedInteractions.length}/${report.interactionResults.length} passed`);
  console.log(`Console errors: ${report.consoleErrors.length}`);
  console.log(`Page errors: ${report.pageErrors.length}`);
  console.log(`Failed network requests (>=400): ${report.failedRequests.length}`);
  console.log(`Saved JSON report to: ${OUT_JSON}`);

  await browser.close();
}

run().catch((err) => {
  console.error('AUDIT_FATAL:', err);
  process.exit(1);
});
