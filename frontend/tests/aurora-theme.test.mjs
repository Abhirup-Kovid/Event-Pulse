import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const theme = readFileSync(new URL('../src/aurora-theme.css', import.meta.url), 'utf8');
const main = readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
const indexCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');

test('Aurora theme preserves the existing Ops and Field theme hooks', () => {
  assert.match(theme, /html\[data-theme='ops'\]/);
  assert.match(theme, /html\[data-theme='field'\]/);
  assert.match(main, /import '\.\/index\.css';[\s\S]*import '\.\/design-tokens\.css';[\s\S]*import '\.\/aurora-theme\.css';/);
});

test('dark and light Aurora canvases use the supplied base colors and mesh blooms', () => {
  assert.match(theme, /--bg:\s*#0D1017/);
  assert.match(theme, /--bg:\s*#F4F6F9/);
  assert.match(theme, /rgba\(251, 113, 133/);
  assert.match(theme, /rgba\(34, 211, 238/);
  assert.match(theme, /rgba\(59, 7, 100/);
});

test('bento surfaces use structural borders and tactile shadow tokens', () => {
  assert.match(theme, /border:\s*2px solid var\(--line\)/);
  assert.match(theme, /--neo-shadow:/);
  assert.match(theme, /--neo-pressed:/);
  assert.match(theme, /box-shadow:\s*var\(--neo-shadow\)/);
});

test('severity states remain distinct from aurora brand and action colors', () => {
  assert.match(theme, /--crit:\s*#EF4444/);
  assert.match(theme, /--warn:\s*#FBBF24/);
  assert.match(theme, /--ok:\s*#34D399/);
  assert.match(theme, /--info:\s*#67E8F9/);
  assert.match(theme, /--aurora-action:/);
  assert.match(theme, /--aurora-critical:/);
});

test('the visual layer changes typography without touching application components', () => {
  assert.match(indexCss, /family=JetBrains\+Mono/);
  assert.match(indexCss, /family=Space\+Grotesk/);
  assert.match(theme, /--font-display:\s*'Space Grotesk'/);
  assert.match(theme, /--font-data:\s*'JetBrains Mono'/);
});

test('interactive controls include raised, hover and pressed visual states', () => {
  assert.match(theme, /\.primary-button[\s\S]*\.small-action\.primary/);
  assert.match(theme, /:hover[\s\S]*translateY\(-1px\)/);
  assert.match(theme, /:active[\s\S]*translateY\(1px\)/);
});

test('reduced-motion preferences remain respected', () => {
  assert.match(theme, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(theme, /animation-duration:\s*\.01ms !important/);
});
