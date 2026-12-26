import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { toBengaliDigits } from './hrTemplates';

const nodeRequire = createRequire(__filename);

export interface HrPdfPayload {
  referenceNumber: string;
  docType: string;
  category: string;
  languageMode: 'BN' | 'EN' | 'BILINGUAL';
  bilingualOrder: 'BN_FIRST' | 'EN_FIRST';
  localizeDigits: boolean;
  letterDateStr: string;
  letterDateBnStr: string;
  title: string;
  subject: string;
  bodyContent: string;
  closingContent: string;
  secondaryTitle?: string | null;
  secondarySubject?: string | null;
  secondaryBody?: string | null;
  secondaryClosing?: string | null;
  recipientName: string;
  recipientCode: string;
  recipientDesignation: string;
  recipientDepartment: string;
  authorizedSignatory: string;
  signatoryDesignation: string;
  status: string;
  hospital: {
    hospitalNameEn: string;
    hospitalNameBn: string;
    address: string;
    city: string;
    postalCode: string;
    country: string;
    primaryPhone: string;
    email: string;
    licenseNo: string;
    footerDisclaimer: string;
  };
}

function escapeHtml(raw: string | null | undefined): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function findFontPath(fileName: string): string | null {
  const candidates = [
    path.join('/usr/share/fonts/truetype/noto', fileName),
    path.join('/usr/local/share/fonts', fileName),
    path.resolve(__dirname, '../../assets/fonts', fileName),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function loadFontDataUri(fileName: string): string | null {
  const p = findFontPath(fileName);
  if (!p) return null;
  try {
    const b64 = fs.readFileSync(p).toString('base64');
    return `data:font/ttf;base64,${b64}`;
  } catch {
    return null;
  }
}

function loadPlaywright(): any | null {
  const candidates = [
    'playwright',
    'playwright-core',
    '/usr/local/share/bun-global/node_modules/playwright-core',
    '/usr/local/share/bun-global/node_modules/playwright',
  ];
  for (const c of candidates) {
    try {
      return nodeRequire(c);
    } catch {
      // continue
    }
  }
  return null;
}

function findChromiumExecutable(): string | undefined {
  const explicit = process.env.CHROMIUM_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const candidates = [
    '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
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

function textToParagraphs(text: string): string {
  return String(text ?? '')
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');
}

export function buildHrDocumentHtml(data: HrPdfPayload, embedFonts = true): string {
  const regularUri = embedFonts ? loadFontDataUri('NotoSansBengali-Regular.ttf') : null;
  const boldUri = embedFonts ? loadFontDataUri('NotoSansBengali-Bold.ttf') : null;
  const sansRegular = embedFonts ? loadFontDataUri('NotoSans-Regular.ttf') : null;
  const sansBold = embedFonts ? loadFontDataUri('NotoSans-Bold.ttf') : null;

  const fontCss = [
    regularUri
      ? `@font-face { font-family: 'NotoSansBengaliLocal'; src: url('${regularUri}') format('truetype'); font-weight: 400; font-style: normal; }`
      : '',
    boldUri
      ? `@font-face { font-family: 'NotoSansBengaliLocal'; src: url('${boldUri}') format('truetype'); font-weight: 700; font-style: normal; }`
      : '',
    sansRegular
      ? `@font-face { font-family: 'NotoSansLocal'; src: url('${sansRegular}') format('truetype'); font-weight: 400; font-style: normal; }`
      : '',
    sansBold
      ? `@font-face { font-family: 'NotoSansLocal'; src: url('${sansBold}') format('truetype'); font-weight: 700; font-style: normal; }`
      : '',
  ].join('\n');

  const isBn = data.languageMode === 'BN';
  const isBi = data.languageMode === 'BILINGUAL';
  const refDisplay = isBn && data.localizeDigits ? toBengaliDigits(data.referenceNumber) : data.referenceNumber;
  const codeDisplay = isBn && data.localizeDigits ? toBengaliDigits(data.recipientCode) : data.recipientCode;
  const dateDisplay = isBn ? data.letterDateBnStr : data.letterDateStr;

  const renderSection = (
    title: string,
    subject: string,
    body: string,
    closing: string,
    lang: 'BN' | 'EN',
  ) => `
    <section class="doc-section ${lang === 'BN' ? 'lang-bn' : 'lang-en'}">
      <div class="doc-title-wrap">
        <h2 class="doc-title">${escapeHtml(title)}</h2>
      </div>
      <div class="subject-bar">
        <span class="subject-label">${lang === 'BN' ? 'বিষয়:' : 'Subject:'}</span>
        <span class="subject-text">${escapeHtml(subject)}</span>
      </div>
      <div class="doc-body">
        ${textToParagraphs(body)}
      </div>
      <div class="closing-wrap">
        <div class="sig-line"></div>
        <div class="closing-text">${escapeHtml(closing).replace(/\n/g, '<br/>')}</div>
      </div>
    </section>
  `;

  let bodyHtml = '';
  if (isBi) {
    const primaryIsBn = data.bilingualOrder === 'BN_FIRST';
    bodyHtml = `
      ${renderSection(data.title, data.subject, data.bodyContent, data.closingContent, primaryIsBn ? 'BN' : 'EN')}
      <div class="bi-divider"><span>${primaryIsBn ? 'ENGLISH VERSION' : 'বাংলা সংস্করণ'}</span></div>
      ${renderSection(
        data.secondaryTitle || data.title,
        data.secondarySubject || data.subject,
        data.secondaryBody || data.bodyContent,
        data.secondaryClosing || data.closingContent,
        primaryIsBn ? 'EN' : 'BN',
      )}
    `;
  } else {
    bodyHtml = renderSection(data.title, data.subject, data.bodyContent, data.closingContent, isBn ? 'BN' : 'EN');
  }

  const draftWatermark =
    data.status === 'DRAFT' || data.status === 'PENDING_APPROVAL'
      ? `<div class="watermark">${escapeHtml(data.status === 'DRAFT' ? 'DRAFT' : 'PENDING APPROVAL')}</div>`
      : '';

  return `<!DOCTYPE html>
<html lang="${isBn ? 'bn' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(data.referenceNumber)} — ${escapeHtml(data.title)}</title>
  <style>
    ${fontCss}
    @page { size: A4; margin: 16mm 16mm 18mm 16mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      color: #0f172a;
      background: #ffffff;
      font-family: 'NotoSansBengaliLocal', 'NotoSansLocal', 'Noto Sans Bengali', 'Noto Sans', Arial, sans-serif;
      font-size: 11.5pt;
      line-height: 1.65;
    }
    .page-frame { position: relative; }
    .watermark {
      position: fixed;
      top: 42%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      font-size: 46pt;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: rgba(15, 23, 42, 0.055);
      pointer-events: none;
      white-space: nowrap;
      z-index: 0;
    }
    .letterhead {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2.5px solid #0d9488;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .brand-mark {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    .logo-box {
      width: 34px;
      height: 34px;
      border-radius: 8px;
      background: #080e1e;
      color: #14b8a6;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 16px;
      flex-shrink: 0;
    }
    .hosp-en { font-size: 14pt; font-weight: 700; color: #080e1e; line-height: 1.2; }
    .hosp-bn { font-size: 12pt; font-weight: 700; color: #0d9488; line-height: 1.35; }
    .hosp-meta { text-align: right; font-size: 8.5pt; color: #475569; line-height: 1.45; }
    .meta-grid {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 9pt;
      margin-bottom: 14px;
    }
    .meta-label { color: #64748b; font-weight: 600; margin-right: 4px; }
    .meta-val { color: #0f172a; font-weight: 700; }
    .doc-section { position: relative; z-index: 1; }
    .lang-bn { line-height: 1.78; }
    .doc-title-wrap { text-align: center; margin: 10px 0 12px; }
    .doc-title {
      display: inline-block;
      margin: 0;
      font-size: 14pt;
      font-weight: 700;
      color: #080e1e;
      border-bottom: 1.5px solid #0d9488;
      padding-bottom: 3px;
    }
    .subject-bar {
      margin: 8px 0 12px;
      padding: 6px 10px;
      background: #f0fdfa;
      border: 1px solid #ccfbf1;
      border-radius: 4px;
      font-size: 10.2pt;
    }
    .subject-label { font-weight: 700; color: #0f766e; margin-right: 6px; }
    .subject-text { font-weight: 700; color: #0f172a; }
    .doc-body p { margin: 0 0 10px; text-align: justify; font-size: 10.5pt; }
    .closing-wrap { margin-top: 26px; width: 250px; }
    .sig-line { border-top: 1px solid #334155; margin-bottom: 6px; width: 200px; }
    .closing-text { font-size: 10pt; font-weight: 600; color: #0f172a; line-height: 1.55; }
    .bi-divider {
      margin: 22px 0 16px;
      border-top: 1px dashed #94a3b8;
      text-align: center;
      position: relative;
    }
    .bi-divider span {
      position: relative;
      top: -9px;
      background: #ffffff;
      padding: 0 10px;
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.1em;
      color: #64748b;
    }
    .footer {
      margin-top: 26px;
      border-top: 1px solid #e2e8f0;
      padding-top: 7px;
      font-size: 7.8pt;
      color: #64748b;
      display: flex;
      justify-content: space-between;
      gap: 10px;
    }
  </style>
</head>
<body>
  <div class="page-frame">
    ${draftWatermark}
    <header class="letterhead">
      <div class="brand-mark">
        <div class="logo-box" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>
            <path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>
          </svg>
        </div>
        <div>
          <div class="hosp-en">${escapeHtml(data.hospital.hospitalNameEn)}</div>
          <div class="hosp-bn">${escapeHtml(data.hospital.hospitalNameBn)}</div>
        </div>
      </div>
      <div class="hosp-meta">
        <div>${escapeHtml(data.hospital.address)}, ${escapeHtml(data.hospital.city)} ${escapeHtml(data.hospital.postalCode)}</div>
        <div>Tel: ${escapeHtml(data.hospital.primaryPhone)} · ${escapeHtml(data.hospital.email)}</div>
        <div>Reg: ${escapeHtml(data.hospital.licenseNo)}</div>
      </div>
    </header>

    <div class="meta-grid">
      <div><span class="meta-label">${isBn ? 'স্মারক নং:' : 'Ref:'}</span><span class="meta-val">${escapeHtml(refDisplay)}</span></div>
      <div><span class="meta-label">${isBn ? 'পরিচিতি:' : 'ID:'}</span><span class="meta-val">${escapeHtml(codeDisplay)}</span></div>
      <div><span class="meta-label">${isBn ? 'তারিখ:' : 'Date:'}</span><span class="meta-val">${escapeHtml(isBi ? `${data.letterDateBnStr} / ${data.letterDateStr}` : dateDisplay)}</span></div>
    </div>

    ${bodyHtml}

    <footer class="footer">
      <span>${escapeHtml(data.hospital.footerDisclaimer)}</span>
      <span>${escapeHtml(data.referenceNumber)} · ${escapeHtml(data.status)}</span>
    </footer>
  </div>
</body>
</html>`;
}

export async function renderHrDocumentPdfBuffer(data: HrPdfPayload): Promise<{ buffer: Buffer; engine: 'chromium' | 'pdfkit' }> {
  const pw = loadPlaywright();
  const executablePath = findChromiumExecutable();

  if (pw?.chromium && executablePath) {
    let browser: any = null;
    try {
      const html = buildHrDocumentHtml(data, true);
      browser = await pw.chromium.launch({
        executablePath,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      });
      const page = await browser.newPage();
      // Security: block all external network fetches inside headless Chromium PDF rendering
      await page.route('**/*', (route: any) => route.abort());
      await page.setContent(html, { waitUntil: 'load' });
      await page.evaluate(() => (document as any).fonts?.ready);
      const pdfBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: { top: '12mm', right: '12mm', bottom: '14mm', left: '12mm' },
      });
      await browser.close();
      return { buffer: Buffer.from(pdfBytes), engine: 'chromium' };
    } catch {
      if (browser) await browser.close().catch(() => {});
    }
  }

  // Fallback: PDFKit with embedded NotoSansBengali font
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve({ buffer: Buffer.concat(chunks), engine: 'pdfkit' }));
    doc.on('error', reject);

    const bnReg = findFontPath('NotoSansBengali-Regular.ttf');
    const bnBold = findFontPath('NotoSansBengali-Bold.ttf');
    if (bnReg) doc.registerFont('BN', bnReg);
    if (bnBold) doc.registerFont('BN-Bold', bnBold);

    doc.rect(0, 0, doc.page.width, 72).fill('#080E1E');
    doc.fillColor('#FFFFFF').font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(15).text(data.hospital.hospitalNameEn, 48, 20);
    doc.fillColor('#14B8A6').font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(12).text(data.hospital.hospitalNameBn, 48, 42);

    doc.fillColor('#0F172A').font(bnReg ? 'BN' : 'Helvetica').fontSize(9.5)
      .text(`Ref: ${data.referenceNumber}   |   ID: ${data.recipientCode}   |   Date: ${data.letterDateStr}`, 48, 88);
    doc.moveTo(48, 106).lineTo(doc.page.width - 48, 106).strokeColor('#0D9488').stroke();

    doc.font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(13).text(data.title, 48, 122, { align: 'center' });
    doc.font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(10.5).text(`Subject: ${data.subject}`, 48, 148);
    doc.font(bnReg ? 'BN' : 'Helvetica').fontSize(10.5).text(data.bodyContent, 48, 174, { lineGap: 4 });
    doc.moveDown(2).font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(10).text(data.closingContent);

    if (data.languageMode === 'BILINGUAL' && data.secondaryBody) {
      doc.moveDown(2).moveTo(48, doc.y).lineTo(doc.page.width - 48, doc.y).strokeColor('#94A3B8').stroke();
      doc.moveDown(1).font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(13).text(data.secondaryTitle || '', { align: 'center' });
      doc.font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(10.5).text(data.secondarySubject || '');
      doc.moveDown(0.5).font(bnReg ? 'BN' : 'Helvetica').fontSize(10.5).text(data.secondaryBody, { lineGap: 4 });
      doc.moveDown(1.5).font(bnBold ? 'BN-Bold' : 'Helvetica-Bold').fontSize(10).text(data.secondaryClosing || '');
    }

    doc.end();
  });
}
