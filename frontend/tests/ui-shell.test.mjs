import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const [shell, sidebar, mobileNav, fieldPortal, commandCenter, incidentCard, vendorOps, auditLog, css, indexCss, html, auroraCss] = await Promise.all([
  read('../src/components/AppShell.jsx'),
  read('../src/components/Sidebar.jsx'),
  read('../src/components/MobileNav.jsx'),
  read('../src/pages/FieldPortal.jsx'),
  read('../src/pages/CommandCenter.jsx'),
  read('../src/components/IncidentCard.jsx'),
  read('../src/pages/VendorOps.jsx'),
  read('../src/pages/AuditLog.jsx'),
  read('../src/design-tokens.css'),
  read('../src/index.css'),
  read('../index.html'),
  read('../src/aurora-theme.css'),
]);

test('Ops and Field use distinct route-driven themes, not a global theme picker', () => {
  assert.match(shell, /document\.documentElement\.dataset\.theme = isFieldRoute \? 'field' : 'ops'/);
  assert.doesNotMatch(shell, /theme-toggle|Switch to light theme|Switch to dark theme/);
  assert.match(html, /data-theme="ops"/);
  assert.match(auroraCss, /html\[data-theme='ops'\][\s\S]*?--bg:\s*#0D1017/);
  assert.match(auroraCss, /html\[data-theme='field'\][\s\S]*?--bg:\s*#F4F6F9/);
});

test('Ops theme uses Aurora obsidian surfaces, mesh blooms and distinct signal tokens', () => {
  for (const token of ['#0D1017', 'rgba(22, 27, 38, .92)', '#334155', '#94A3B8', '#EF4444', '#FBBF24', '#34D399', '#67E8F9', '#1E1B4B', '#3B0764']) {
    assert.ok(auroraCss.includes(token), `Missing Aurora token ${token}`);
  }
  assert.match(auroraCss, /--aurora-action:\s*linear-gradient/);
  assert.match(auroraCss, /--aurora-critical:\s*linear-gradient/);
});

test('Field theme is high-contrast light and uses outdoor type and spacing', () => {
  assert.match(auroraCss, /--bg:\s*#F4F6F9/);
  assert.match(auroraCss, /--text-1:\s*#172033/);
  assert.match(auroraCss, /--text-2:\s*#34445D/);
  assert.match(auroraCss, /--text-3:\s*#52627A/);
  assert.match(auroraCss, /--aurora-action:\s*linear-gradient/);
  assert.match(css, /\.field-page[^}]*max-width:\s*560px/);
  assert.match(css, /\.sos-button[^}]*min-height:\s*132px/);
  assert.match(css, /\.field-zone-change \.text-button[^}]*min-height:\s*56px/);
});

test('Typography uses Space Grotesk, JetBrains Mono and Noto Sans Oriya', () => {
  assert.match(auroraCss, /--font-display:\s*'Space Grotesk'/);
  assert.match(auroraCss, /--font-ui:\s*'Space Grotesk'/);
  assert.match(auroraCss, /--font-data:\s*'JetBrains Mono'/);
  assert.match(indexCss, /family=JetBrains\+Mono/);
  assert.match(indexCss, /family=Space\+Grotesk/);
  assert.match(indexCss, /family=Noto\+Sans\+Oriya/);
  assert.match(auroraCss, /font-variant-numeric:\s*tabular-nums/);
});

test('Ops geometry follows the 232px sidebar, 56px topbar and 1440px canvas', () => {
  assert.match(css, /width:\s*232px/);
  assert.match(css, /height:\s*100vh/);
  assert.match(css, /height:\s*56px/);
  assert.match(css, /max-width:\s*1440px/);
  assert.match(css, /border-radius:\s*4px/);
  assert.match(css, /\.data-table[^}]*border-collapse:\s*collapse/);
});

test('One P1 global indicator and one Command Center safety banner are used', () => {
  assert.match(shell, /activeP1 > 0 && <button className="topbar-p1-indicator/);
  assert.match(commandCenter, /className=\{`event-alert-strip \$\{safetyOverride/);
  assert.doesNotMatch(sidebar, /sidebar-p1-counter|P1 ALERT/);
  assert.match(css, /\.sidebar-p1-counter,[\s\S]*display:\s*none/);
});

test('Occupancy labels use shared 75% and 90% thresholds', () => {
  assert.match(commandCenter, /criticalZones = zones\.filter\(\(zone\) => occupancyLevel\(zone\) === 'critical'\)\.length/);
  assert.match(css, /left:\s*75%/);
  assert.match(css, /left:\s*90%/);
  assert.match(commandCenter, /Normal &lt;75%/);
  assert.match(commandCenter, /Watch 75–89%/);
  assert.match(commandCenter, /Critical ≥90%/);
});

test('Incident cards use the three-node workflow, a fixed action column and neutral primary actions', () => {
  assert.match(incidentCard, /Acknowledge/);
  assert.match(incidentCard, /Dispatch/);
  assert.match(incidentCard, /Resolve/);
  assert.match(css, /grid-template-columns:\s*4px minmax\(0, 1fr\) 160px/);
  assert.match(auroraCss, /\.small-action\.primary[\s\S]*?background:\s*var\(--aurora-action\)/);
  assert.match(css, /\.incident-card-priority \.severity-tag\.p1[\s\S]*signal-pulse/);
});

test('Field SOS offline strip is hidden online with no queued reports and has one retry surface', () => {
  assert.match(fieldPortal, /\(!isOnline \|\| queuedAlerts\.length > 0\)/);
  assert.match(fieldPortal, /queuedOne:/);
  assert.match(fieldPortal, /queuedMany:/);
  assert.match(fieldPortal, /queuedAlerts\.length === 1 \? t\.queuedOne : t\.queuedMany/);
  assert.match(fieldPortal, /onClick=\{\(\) => setRetrySyncToken/);
  assert.doesNotMatch(fieldPortal, /offline-queue-banner/);
  assert.match(fieldPortal, /original time is preserved/i);
});

test('Field language toggle lives in the shared topbar and Field uses Noto Sans Oriya', () => {
  assert.match(shell, /topbar-language-toggle/);
  assert.match(shell, /setFieldLanguage\('or'\)/);
  assert.match(fieldPortal, /useOutletContext/);
  assert.match(css, /\.field-page\[lang='or'\][\s\S]*Noto Sans Oriya/);
});

test('Vendor page hides raw formula language and counts delivered statuses consistently', () => {
  assert.match(vendorOps, /function deliveryComplete/);
  assert.match(vendorOps, /vendors\.filter\(deliveryComplete\)\.length/);
  assert.match(vendorOps, /Tasks contribute 50%/);
  assert.doesNotMatch(vendorOps, /R\s*=\s*0\.50T/);
  assert.match(vendorOps, /completed-tasks-details/);
});

test('Audit table collapses optional columns and groups the newest incidents first', () => {
  assert.match(auditLog, /\.sort\(\(a, b\) => b\.latest - a\.latest\)/);
  assert.match(auditLog, /showElapsedColumn/);
  assert.match(auditLog, /showSlaColumn/);
  assert.match(auditLog, /log\.entityId \|\| ''/);
  assert.match(auditLog, /formatDuration\(log\.responseSec\)/);
  assert.match(auditLog, /selectedLogs\.map/);
});

test('Motion is limited and respects reduced-motion preferences', () => {
  assert.match(css, /signal-pulse 1\.2s/);
  assert.match(auroraCss, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(auroraCss, /animation-duration:\s*\.01ms !important/);
});
