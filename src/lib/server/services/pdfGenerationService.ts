import fs from 'fs/promises';
import path from 'path';
import type { AdminDamageReportRequest, PropertyEventRecord } from '$lib/server/repositories/types';

// ── Storage ───────────────────────────────────────────────────────────────────

function getStorageDir(): string {
  return process.env.DAMAGE_REPORT_STORAGE_DIR ?? path.join(process.cwd(), 'storage', 'damage-reports');
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function escHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** "May 5, 2025" */
function fmtEventDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** "01st April 2025" */
function fmtPeriodDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDate();
  const j = day % 10, k = day % 100;
  let suffix = 'th';
  if (j === 1 && k !== 11) suffix = 'st';
  else if (j === 2 && k !== 12) suffix = 'nd';
  else if (j === 3 && k !== 13) suffix = 'rd';
  const month = d.toLocaleDateString('en-US', { month: 'long' });
  return `${String(day).padStart(2, '0')}${suffix} ${month} ${d.getFullYear()}`;
}

/** "MAY 2025" */
function fmtMonthYearUpper(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase();
}

function getHailComparison(inches: number): string {
  if (inches >= 2.5) return 'Tennis Ball';
  if (inches >= 2.0) return 'Hen Egg+';
  if (inches >= 1.5) return 'Ping Pong Ball';
  if (inches >= 1.25) return 'Half Dollar';
  if (inches >= 1.0) return 'Quarter';
  return 'Pea Size';
}

function getEventComparison(ev: PropertyEventRecord): string {
  if (ev.impactSignificance == null) return '—';
  if (ev.eventType === 'hail') return getHailComparison(ev.impactSignificance);
  return `${ev.impactSignificance} mph`;
}

/**
 * Per unique date keep the highest-impact reading.
 * Returns array sorted by impact DESC — [0] = primary, [1] = secondary.
 */
function getDailyPeakEvents(events: PropertyEventRecord[]): PropertyEventRecord[] {
  const dateMap = new Map<string, PropertyEventRecord>();
  for (const ev of events) {
    const cur = dateMap.get(ev.eventDate);
    if (!cur || (ev.impactSignificance ?? 0) > (cur.impactSignificance ?? 0)) {
      dateMap.set(ev.eventDate, ev);
    }
  }
  return Array.from(dateMap.values())
    .sort((a, b) => (b.impactSignificance ?? 0) - (a.impactSignificance ?? 0));
}

function groupEventsByMonth(events: PropertyEventRecord[]): Map<string, PropertyEventRecord[]> {
  const map = new Map<string, PropertyEventRecord[]>();
  for (const ev of events) {
    const key = ev.eventDate.slice(0, 7);
    const arr = map.get(key) ?? [];
    arr.push(ev);
    map.set(key, arr);
  }
  return map;
}

function buildFullAddress(req: AdminDamageReportRequest): string {
  const parts: string[] = [];
  if (req.propertyStreet) parts.push(req.propertyStreet);
  if (req.propertyCity)   parts.push(req.propertyCity);
  if (req.propertyState)  parts.push(req.propertyState);
  if (req.propertyZip)    parts.push(req.propertyZip);
  return parts.length ? parts.join(', ') : (req.propertyAddress ?? '');
}

// ── CSS (ported from styles.php) ──────────────────────────────────────────────

function buildStyles(): string {
  return `
@import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;900&display=swap');

@page { size: 1920px 1080px; margin: 0; }

*, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

html, body {
  width: 1920px;
  background: #0d1b2a !important;
  font-family: 'Montserrat', sans-serif;
  color: #e0e0e0;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}

/* PAGE */
.page {
  width: 1920px;
  min-height: 1080px;
  position: relative;
  overflow: visible;
  background: linear-gradient(135deg, #0d1b2a 0%, #14263d 50%, #0d1b2a 100%) !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  page-break-after: always;
}
.page:last-child { page-break-after: auto; }
.page::before {
  content: '';
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(100,160,200,0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(100,160,200,0.04) 1px, transparent 1px);
  background-size: 60px 60px;
  pointer-events: none;
  z-index: 0;
}

/* LOGO */
.logo { position: absolute; z-index: 10; }
.logo svg { height: 70px; width: auto; display: block; }
.logo--top-right   { top: 40px; right: 60px; }
.logo--bottom-left { bottom: 40px; left: 60px; }

/* PAGE INNER */
.page-inner {
  position: absolute;
  inset: 0;
  padding: 60px 80px;
  display: flex;
  flex-direction: column;
  z-index: 1;
}

/* PAGE HEADER */
.page-header { margin-bottom: 24px; flex-shrink: 0; }
.page-header__title {
  font-size: 64px;
  font-weight: 900;
  color: #fff;
  text-transform: uppercase;
  letter-spacing: 1px;
  line-height: 1;
}
.page-header__subtitle {
  font-size: 22px;
  font-weight: 600;
  color: #8ecae6;
  margin-top: 8px;
}
.page-header__subtitle--grey {
  color: #adb5bd;
  font-weight: 500;
  letter-spacing: 2px;
}

/* SECTION LABEL */
.section-label {
  font-size: 13px;
  font-weight: 700;
  color: #8ecae6;
  letter-spacing: 2px;
  text-transform: uppercase;
  padding-bottom: 10px;
  border-bottom: 1.5px solid #415a77;
  margin-bottom: 10px;
  flex-shrink: 0;
}

/* DATA TABLE */
.data-table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
.data-table tr { border-bottom: 1px solid rgba(65,90,119,0.35); }
.data-table td { padding: 11px 4px; font-size: 17px; color: #cdd8e3; }
.data-table td:first-child { color: #adb5bd; font-weight: 500; width: 45%; }
.data-table td:last-child  { text-align: right; font-weight: 600; color: #fff; }

/* EVENT CARD */
.event-card {
  background: rgba(15,25,42,0.85) !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  padding: 36px 40px;
  position: relative;
}
.event-card::before {
  content: '';
  position: absolute;
  left: 0; top: 0; bottom: 0;
  width: 6px;
}
.event-card--red::before  { background: #ef233c !important; -webkit-print-color-adjust: exact !important; }
.event-card--blue::before { background: #415a77 !important; -webkit-print-color-adjust: exact !important; }
.event-card__label {
  font-size: 13px;
  font-weight: 700;
  color: #8ecae6;
  letter-spacing: 2px;
  text-transform: uppercase;
  margin-bottom: 8px;
}
.event-card__date  { font-size: 36px; font-weight: 900; color: #fff; margin-bottom: 16px; }
.event-card__hail-row { display: flex; align-items: baseline; gap: 16px; margin-bottom: 16px; }
.event-card__hail-size  { font-size: 72px; font-weight: 900; color: #ef233c; }
.event-card__hail-label { font-size: 22px; color: #adb5bd; font-weight: 600; letter-spacing: 1px; }
.event-card__desc { font-size: 17px; line-height: 1.7; color: #cdd8e3; }
.event-card__desc strong { color: #fff; font-weight: 700; }

/* CUMULATIVE */
.cumulative {
  background: rgba(15,22,38,0.95) !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  border: 1.5px solid #3a4a60;
  padding: 36px 40px;
  display: flex;
  align-items: center;
  gap: 40px;
}
.cumulative__left     { flex-shrink: 0; }
.cumulative__icon     { font-size: 40px; color: #ef233c; margin-bottom: 10px; }
.cumulative__title    { font-size: 22px; font-weight: 900; color: #ef233c; text-transform: uppercase; line-height: 1.2; }
.cumulative__divider  { width: 2px; background: #415a77; align-self: stretch; flex-shrink: 0; }
.cumulative__text     { font-size: 19px; line-height: 1.75; color: #cdd8e3; }
.cumulative__text .red { color: #ef233c; font-weight: 700; }

/* NOAA TABLE */
.noaa-table {
  width: 100%;
  border-collapse: collapse;
  background: rgba(15,25,42,0.8) !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  border: 1.5px solid #415a77;
  page-break-inside: auto;
}
.noaa-table thead { display: table-header-group; }
.noaa-table thead tr { background: #1b2e45 !important; -webkit-print-color-adjust: exact !important; }
.noaa-table th {
  padding: 16px 28px;
  text-align: left;
  font-size: 14px;
  font-weight: 700;
  color: #8ecae6;
  letter-spacing: 2px;
  text-transform: uppercase;
  border-bottom: 2px solid #415a77;
}
.noaa-table td {
  padding: 10px 28px;
  font-size: 17px;
  color: #cdd8e3;
  border-bottom: 1px solid rgba(65,90,119,0.25);
}
.noaa-table td:first-child { color: #adb5bd; }
.noaa-table tr { page-break-inside: avoid; }
.noaa-table .hail { font-weight: 700; color: #fff !important; }
.noaa-table tfoot { display: table-footer-group; }
.noaa-table tfoot td.noaa-source {
  font-size: 14px;
  color: #8ecae6;
  font-style: italic;
  text-align: right;
  padding: 12px 28px;
  border-top: 1px solid rgba(65,90,119,0.35);
}

/* LAYOUT */
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; flex: 1; min-height: 0; }
.col-stack { display: flex; flex-direction: column; gap: 24px; flex: 1; min-height: 0; }
.prop-image-col { display: flex; align-items: flex-start; justify-content: center; padding-top: 8px; }
.prop-image { width: 100%; max-height: 580px; object-fit: cover; border-radius: 8px; }

/* COVER */
.cover-inner {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 60px 120px;
  z-index: 1;
}
.cover__badge {
  border: 2px solid #ef233c;
  color: #ef233c;
  padding: 12px 48px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 3px;
  text-transform: uppercase;
  margin-bottom: 30px;
}
.cover__title {
  font-size: 88px;
  font-weight: 900;
  color: #fff;
  text-transform: uppercase;
  line-height: 1.05;
  margin-bottom: 24px;
}
.cover__property-name { font-size: 48px; font-weight: 700; color: #8ecae6; margin-bottom: 10px; }
.cover__address       { font-size: 22px; color: #adb5bd; margin-bottom: 30px; }
.cover__event-boxes   { display: flex; gap: 24px; }
.cover__event-box     { border: 1.5px solid #415a77; padding: 18px 48px; min-width: 240px; }
.cover__event-label   { font-size: 12px; color: #8ecae6; letter-spacing: 2px; text-transform: uppercase; margin-bottom: 8px; }
.cover__event-date    { font-size: 22px; font-weight: 700; color: #fff; }

/* NOAA PAGE OVERRIDES */
.noaa-page { overflow: visible !important; }
.noaa-page .page-inner {
  position: static !important;
  inset: auto !important;
  padding: 60px 80px;
  display: block !important;
}
`;
}

// ── Page builders (ported from PHP templates) ─────────────────────────────────

function buildCoverPage(req: AdminDamageReportRequest, events: PropertyEventRecord[], logoSvg: string): string {
  const dailyPeaks = getDailyPeakEvents(events);
  const primary   = dailyPeaks[0] ?? null;
  const secondary = dailyPeaks[1] ?? null;

  const addrParts: string[] = [];
  if (req.propertyStreet) addrParts.push(req.propertyStreet);
  const addrLine = addrParts.join(', ');
  const cityStateZip = [req.propertyCity, req.propertyState, req.propertyZip].filter(Boolean).join(', ');

  const primaryDateStr   = primary   ? fmtEventDate(primary.eventDate)   : 'N/A';
  const secondaryDateStr = secondary ? fmtEventDate(secondary.eventDate) : 'N/A';
  const periodStr        = `${fmtPeriodDate(req.startDate)} – ${fmtPeriodDate(req.endDate)}`;

  return `<div class="page">
  <div class="logo logo--bottom-left">
    ${logoSvg}
  </div>
  <div class="cover-inner">
    <div class="cover__badge">Confidential Intelligence Report</div>
    <div class="cover__title">Critical Damage<br>Assessment</div>
    <div class="cover__property-name">${escHtml(req.propertyName ?? 'Property')}</div>
    <div class="cover__address">${escHtml([addrLine, cityStateZip].filter(Boolean).join(', '))}</div>
    <div class="cover__event-boxes">
      <div class="cover__event-box">
        <div class="cover__event-label">Primary Event</div>
        <div class="cover__event-date">${escHtml(primaryDateStr)}</div>
      </div>
      <div class="cover__event-box">
        <div class="cover__event-label">Secondary Event</div>
        <div class="cover__event-date">${escHtml(secondaryDateStr)}</div>
      </div>
      <div class="cover__event-box">
        <div class="cover__event-label">Period Covered</div>
        <div class="cover__event-date">${escHtml(periodStr)}</div>
      </div>
    </div>
  </div>
</div>`;
}

function buildPropertyProfilePage(req: AdminDamageReportRequest, events: PropertyEventRecord[], logoSvg: string, propertyImageDataUri: string | null): string {
  const totalEvents   = events.length;
  const maxImpact     = events.reduce((m, ev) => Math.max(m, ev.impactSignificance ?? 0), 0);
  const primaryImpact = maxImpact > 0
    ? `${maxImpact}" — ${getHailComparison(maxImpact)}`
    : 'N/A';

  const cityStateZip  = [req.propertyCity, req.propertyState, req.propertyZip].filter(Boolean).join(', ') || 'N/A';
  const county        = req.propertyCounty || 'N/A';
  const email         = req.requestedByEmail || req.customerEmail || 'N/A';
  const phone         = req.customerPhone || 'N/A';
  const eventTypeLabel = req.eventTypes.map(e => e.toUpperCase()).join(', ') || 'N/A';

  const propRows = [
    ['Name',             req.propertyName ?? 'N/A'],
    ['Address',          req.propertyStreet ?? (req.propertyAddress ?? 'N/A')],
    ['City, State, ZIP', cityStateZip],
    ['County',           county],
    ['Email',            email],
    ['Home Phone',       phone],
    ['Work Phone',       phone],
    ['Event Type',       eventTypeLabel],
  ].map(([l, v]) =>
    `<tr><td>${escHtml(l)}</td><td>${escHtml(v)}</td></tr>`
  ).join('');

  const periodRows = [
    ['Start Date',    fmtPeriodDate(req.startDate)],
    ['End Date',      fmtPeriodDate(req.endDate)],
    ['Total Events',  String(totalEvents)],
    ['Primary Impact', primaryImpact],
  ].map(([l, v]) =>
    `<tr><td>${escHtml(l)}</td><td>${escHtml(v)}</td></tr>`
  ).join('');

  return `<div class="page">
  <div class="logo logo--top-right">
    ${logoSvg}
  </div>
  <div class="page-inner">
    <div class="page-header">
      <div class="page-header__title">PROPERTY PROFILE</div>
      <div class="page-header__subtitle">${escHtml(req.propertyName ?? '')}</div>
    </div>
    <div class="two-col">
      <div>
        <div class="section-label">PROPERTY DATA CARD</div>
        <table class="data-table"><tbody>${propRows}</tbody></table>
        <div class="section-label">REPORT PERIOD</div>
        <table class="data-table"><tbody>${periodRows}</tbody></table>
      </div>
      <div class="prop-image-col">
        ${propertyImageDataUri ? `<img class="prop-image" src="${propertyImageDataUri}" alt="Property">` : ''}
      </div>
    </div>
  </div>
</div>`;
}

function buildStormEventAnalysisPage(req: AdminDamageReportRequest, events: PropertyEventRecord[], logoSvg: string): string {
  const dailyPeaks    = getDailyPeakEvents(events);
  const primary       = dailyPeaks[0] ?? null;
  const secondary     = dailyPeaks[1] ?? null;
  const eventTypeName = (req.eventTypes[0] ?? 'hail').toUpperCase();
  const totalEvents   = events.length;
  const fullAddress   = buildFullAddress(req);

  function eventCard(
    label: string,
    ev: PropertyEventRecord,
    colorClass: 'event-card--red' | 'event-card--blue',
    descHtml: string
  ): string {
    const size = ev.impactSignificance != null ? `${ev.impactSignificance}"` : 'N/A';
    return `<div class="event-card ${colorClass}">
      <div class="event-card__label">${label}</div>
      <div class="event-card__date">${escHtml(fmtEventDate(ev.eventDate))}</div>
      <div class="event-card__hail-row">
        <span class="event-card__hail-size">${escHtml(size)}</span>
        <span class="event-card__hail-label">${escHtml(eventTypeName)}</span>
      </div>
      <div class="event-card__desc">${descHtml}</div>
    </div>`;
  }

  const primaryCard = primary ? eventCard(
    'PRIMARY EVENT', primary, 'event-card--red',
    `The largest recorded ${escHtml(eventTypeName)} event in the covered period.
     Verified ${escHtml(eventTypeName)} reached <strong>${primary.impactSignificance != null ? escHtml(getHailComparison(primary.impactSignificance)) : 'N/A'}</strong> size.
     This was the <strong>primary driver of structural damage</strong>.`
  ) : '';

  const secondaryCard = secondary ? eventCard(
    'SECONDARY EVENT', secondary, 'event-card--blue',
    `Follow-up storm compounded the initial damage.
     ${escHtml(eventTypeName)} reached <strong>${secondary.impactSignificance != null ? escHtml(getHailComparison(secondary.impactSignificance)) : 'N/A'}</strong> size,
     <strong>widening existing fractures</strong> and accelerating moisture intrusion.`
  ) : '';

  return `<div class="page">
  <div class="logo logo--top-right">
    ${logoSvg}
  </div>
  <div class="page-inner">
    <div class="page-header">
      <div class="page-header__title">STORM EVENT ANALYSIS</div>
      <div class="page-header__subtitle page-header__subtitle--grey">A COMPOUNDING DAMAGE SCENARIO</div>
    </div>
    <div class="col-stack">
      <div class="two-col" style="flex: 0 0 auto;">
        ${primaryCard}
        ${secondaryCard}
      </div>
      <div class="cumulative">
        <div class="cumulative__left">
          <div class="cumulative__icon">&#8801;</div>
          <div class="cumulative__title">CUMULATIVE<br>DAMAGE<br>MULTIPLIER</div>
        </div>
        <div class="cumulative__divider"></div>
        <div class="cumulative__text">
          Over the period from <span class="red">${escHtml(fmtPeriodDate(req.startDate))}</span> to
          <span class="red">${escHtml(fmtPeriodDate(req.endDate))}</span>, a total of
          <span class="red">${totalEvents} verified ${escHtml(eventTypeName)} impact event${totalEvents !== 1 ? 's' : ''}</span>
          were recorded at ${escHtml(fullAddress)}. Each successive storm compounds prior damage,
          dramatically shortening the timeline from latent damage to
          <span class="red">catastrophic system failure</span>.
        </div>
      </div>
    </div>
  </div>
</div>`;
}

const ROWS_PER_NOAA_PAGE = 18;

function buildNoaaPageHtml(
  req: AdminDamageReportRequest,
  monthKey: string,
  chunkEvents: PropertyEventRecord[],
  monthTotal: number,
  isLastChunk: boolean,
  logoSvg: string
): string {
  const eventTypeName = (req.eventTypes[0] ?? 'hail').toUpperCase();
  const monthLabel    = fmtMonthYearUpper(monthKey + '-01');
  const fullAddress   = buildFullAddress(req);

  const rowsHtml = chunkEvents.map(ev => {
    const d   = escHtml(fmtEventDate(ev.eventDate));
    const t   = escHtml(ev.eventTimeUtc || '—');
    const sz  = ev.impactSignificance != null ? escHtml(`${ev.impactSignificance}"`) : '—';
    const cmp = escHtml(getEventComparison(ev));
    return `<tr>
      <td>${d}</td>
      <td>${t}</td>
      <td class="hail">${sz}</td>
      <td>${cmp}</td>
    </tr>`;
  }).join('');

  const footerHtml = isLastChunk
    ? `<tfoot>
        <tr>
          <td colspan="4" class="noaa-source">${monthTotal} event${monthTotal !== 1 ? 's' : ''} &nbsp;&middot;&nbsp; Source: NOAA Storm Prediction Center</td>
        </tr>
       </tfoot>`
    : '';

  return `<div class="page noaa-page">
  <div class="logo logo--top-right">
    ${logoSvg}
  </div>
  <div class="page-inner">
    <div class="page-header">
      <div class="page-header__title">NOAA VERIFICATION</div>
      <div class="page-header__subtitle page-header__subtitle--grey">${escHtml(monthLabel)} &middot; ${escHtml(eventTypeName)} IMPACTS &middot; ${escHtml(fullAddress)}</div>
    </div>
    <table class="noaa-table">
      <thead>
        <tr>
          <th>DATE</th>
          <th>TIME (UTC)</th>
          <th>${escHtml(eventTypeName)} SIZE</th>
          <th>COMPARISON</th>
        </tr>
      </thead>
      ${footerHtml}
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</div>`;
}

function buildNoaaPages(req: AdminDamageReportRequest, events: PropertyEventRecord[], logoSvg: string): string[] {
  const eventsByMonth = groupEventsByMonth(events);
  const sortedMonths  = Array.from(eventsByMonth.keys()).sort();
  const pages: string[] = [];
  for (const month of sortedMonths) {
    const monthEvents = eventsByMonth.get(month)!;
    const total       = monthEvents.length;
    const chunks: PropertyEventRecord[][] = [];
    for (let i = 0; i < monthEvents.length; i += ROWS_PER_NOAA_PAGE) {
      chunks.push(monthEvents.slice(i, i + ROWS_PER_NOAA_PAGE));
    }
    chunks.forEach((chunk, idx) => {
      pages.push(buildNoaaPageHtml(req, month, chunk, total, idx === chunks.length - 1, logoSvg));
    });
  }
  return pages;
}

// ── HTML assembly ─────────────────────────────────────────────────────────────

async function buildReportHtml(req: AdminDamageReportRequest, events: PropertyEventRecord[]): Promise<string> {
  const svgPath = path.join(process.cwd(), 'static', 'ark-new-dark.svg');
  const logoSvg = await fs.readFile(svgPath, 'utf-8');

  let propertyImageDataUri: string | null = null;
  if (req.propertyImagePath) {
    try {
      const absPath = path.join(process.cwd(), 'static', req.propertyImagePath);
      const imgBuffer = await fs.readFile(absPath);
      const ext = path.extname(req.propertyImagePath).toLowerCase().replace('.', '');
      const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      propertyImageDataUri = `data:${mime};base64,${imgBuffer.toString('base64')}`;
    } catch {
      // image missing from disk — skip silently
    }
  }

  const pages: string[] = [
    buildCoverPage(req, events, logoSvg),
    buildPropertyProfilePage(req, events, logoSvg, propertyImageDataUri),
    ...(events.length > 0 ? [buildStormEventAnalysisPage(req, events, logoSvg)] : []),
    ...buildNoaaPages(req, events, logoSvg),
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>ArkForecast &mdash; Damage Report #${req.id}</title>
<style>${buildStyles()}</style>
</head>
<body>${pages.join('\n')}</body>
</html>`;
}

// ── Puppeteer ─────────────────────────────────────────────────────────────────

async function generatePdfBuffer(html: string): Promise<Buffer> {
  const { default: puppeteer } = await import('puppeteer');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdf = await page.pdf({
      width: '1920px',
      height: '1080px',
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' }
    });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}

// ── File I/O ──────────────────────────────────────────────────────────────────

async function savePdf(
  buffer: Buffer,
  customerId: number,
  requestId: number
): Promise<{ filePath: string; fileSizeBytes: number }> {
  const storageDir  = getStorageDir();
  const customerDir = path.join(storageDir, String(customerId));
  await fs.mkdir(customerDir, { recursive: true });
  const filename     = `${requestId}.pdf`;
  const absolutePath = path.join(customerDir, filename);
  await fs.writeFile(absolutePath, buffer);
  return {
    filePath:      path.join(String(customerId), filename),
    fileSizeBytes: buffer.length
  };
}

export async function getPdfAbsolutePath(relativeFilePath: string): Promise<string> {
  return path.join(getStorageDir(), relativeFilePath);
}

export async function generateAndSaveDamageReportPdf(
  req: AdminDamageReportRequest,
  events: PropertyEventRecord[]
): Promise<{ filePath: string; fileSizeBytes: number }> {
  const html   = await buildReportHtml(req, events);
  const buffer = await generatePdfBuffer(html);
  return savePdf(buffer, req.customerId, req.id);
}
