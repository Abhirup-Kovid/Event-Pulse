import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const skin = readFileSync(new URL('../src/reference-skin.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const indexCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

test('reference visual skin loads after the existing theme layer', () => {
  assert.match(main, /import '\.\/aurora-theme\.css';[\s\S]*import '\.\/reference-skin\.css';/);
});

test('Ops surface is restyled as a bright aurora glass canvas', () => {
  assert.match(skin, /--bg:\s*#EAF3FC/);
  assert.match(skin, /radial-gradient\(ellipse at 6% 0%/);
  assert.match(skin, /--glass-panel:\s*linear-gradient/);
  assert.match(skin, /backdrop-filter:\s*blur\(18px\) saturate\(145%\)/);
});

test('existing dark navigation frame is retained over the light dashboard canvas', () => {
  assert.match(skin, /--sidebar-bg:\s*linear-gradient\(180deg, #102B4B/);
  assert.match(skin, /\.sidebar\s*\{[\s\S]*background:\s*var\(--sidebar-bg\)/);
});

test('signal colors remain separate from the primary action treatment', () => {
  assert.match(skin, /--crit:\s*#D92D3A/);
  assert.match(skin, /--warn:\s*#A96409/);
  assert.match(skin, /--ok:\s*#087A60/);
  assert.match(skin, /--aurora-action:\s*linear-gradient\(125deg, #1688D2/);
  assert.match(skin, /\.event-alert-strip\.safety-active[\s\S]*background:\s*linear-gradient/);
});

test('reference typography is loaded and applied without changing application structure', () => {
  assert.match(indexCss, /family=Barlow\+Condensed/);
  assert.match(skin, /--font-display:\s*'Barlow Condensed'/);
  assert.match(skin, /--font-ui:\s*'Space Grotesk'/);
  assert.match(skin, /--font-data:\s*'JetBrains Mono'/);
});

test('Field theme remains a light high-contrast experience', () => {
  assert.match(skin, /html\[data-theme='field'\] body/);
  assert.match(skin, /html\[data-theme='field'\] \.sos-button/);
  assert.match(skin, /background:\s*linear-gradient\(145deg, #FFF9FA, #FDE6E9\)/);
});
