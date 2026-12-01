// The user guide never scrolls sideways on a phone (owner, 2026-12-01). It was 15 px wider than a 390 px screen: the
// 4-column «Alt + حرف» shortcut table needs ~354 px and the page widened to fit it. Every table now sits in a box that
// scrolls by itself (.tw) — the margin moved onto the box so a wide screen lays out exactly as before — and phones get
// tighter cells. The browser check (390 and 1280 px, and 320–414 for the guide) measures the result; this pins the
// pieces so a new table cannot bring it back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../site-build/build.mjs';

const guide = readFileSync(join(ROOT, 'ATTARIX-GUIDE.html'), 'utf8');

test('every table of the guide is in a box that scrolls by itself', () => {
  const tables = (guide.match(/<table\b/g) || []).length;
  assert.ok(tables >= 8, `${tables} tables`);
  assert.equal((guide.match(/<div class="tw"><table>/g) || []).length, tables, 'each <table> opens inside <div class="tw">');
  assert.equal((guide.match(/<\/table><\/div>/g) || []).length, tables, 'and closes it');
});

test('the box scrolls sideways, carries the table\'s margin (wide screens unchanged), and prints in full', () => {
  assert.ok(guide.includes('.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:12px 0}.tw>table{margin:0}'));
  assert.ok(guide.includes('table{width:100%;border-collapse:collapse;margin:12px 0;font-size:.93rem}'), 'the table rule itself is untouched');
  assert.match(guide, /@media print\{[\s\S]*?\.tw\{overflow:visible\}/);
});

test('phones only: tighter cells and key badges; the desktop sizes stay', () => {
  assert.ok(guide.includes('@media(max-width:640px){.tw th,.tw td{padding:7px 7px}.tw kbd{padding:2px 6px}}'));
  assert.ok(guide.includes('td{padding:8px 12px;border:1px solid var(--line);vertical-align:top}'));
  assert.ok(guide.includes('padding:2px 9px;font-family:Consolas,monospace'));
});
