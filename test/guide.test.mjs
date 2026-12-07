// The user guide (site 1.4.0, owner 2026-12-07): /ATTARIX-GUIDE is the index and every chapter is its own page at
// /guide/<chapter>, rendered from the app's built-in manual at a release tag (content/manual, scripts/import-manual.mjs).
// Every chapter except the developer's notes; text only; the old address keeps working. The guide says what the
// manual says and nothing else — the text check below compares every letter and digit of each page with its chapter.
//
// Kept from 1.1.0 (owner, 2026-12-01): the guide never scrolls sideways on a phone — every table sits in a box that
// scrolls by itself (.tw), and phones get tighter cells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, ROOT } from '../site-build/build.mjs';
import { INDEX_FILE, SLUGS, chapterPath, readManual } from '../site-build/guide.mjs';
import { stripMenu } from '../site-build/menu.mjs';

let out;
test.before(() => {
  out = mkdtempSync(join(tmpdir(), 'guide-'));
  build({ outDir: out, env: {} });
});
test.after(() => rmSync(out, { recursive: true, force: true }));

const built = (f) => readFileSync(join(out, f), 'utf8');
const manualDir = join(ROOT, 'content', 'manual');
const manual = (f) => readFileSync(join(manualDir, f), 'utf8');
const main = (html) => html.split('<main class="wrap">')[1].split('<nav class="pager"')[0].split('</main>')[0];
// Letters and digits only, in order: what a reader reads, without markup or punctuation.
const letters = (s) => (s.match(/[\p{L}\p{N}]/gu) || []).join('');
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

test('the manual comes from an app release tag, with every chapter and without the developer\'s notes', () => {
  const src = JSON.parse(manual('source.json'));
  assert.match(src.tag, /^v\d+\.\d+\.\d+$/);
  assert.match(src.commit, /^[0-9a-f]{40}$/);
  const files = readdirSync(manualDir).filter((f) => f.endsWith('.md'));
  assert.equal(src.files, files.length);
  assert.deepEqual(files.filter((f) => f.startsWith('_')), []);
  assert.deepEqual(files.filter((f) => f !== INDEX_FILE).sort(), Object.keys(SLUGS).sort());
  for (const f of readdirSync(out, { recursive: true }).map(String)) assert.doesNotMatch(f, /\.md$/, `${f}: no markdown is published`);
});

test('/ATTARIX-GUIDE is the index: every chapter once, in the manual\'s order, linked to its own page', () => {
  const { chapters, index } = readManual(ROOT);
  const html = built('ATTARIX-GUIDE.html');
  const links = [...html.matchAll(/<li dir="rtl"><a href="(\/guide\/[a-z0-9-]+)">/g)].map((m) => m[1]);
  assert.deepEqual(links, chapters.map((c) => chapterPath(c.slug)));
  assert.equal(links.length, Object.keys(SLUGS).length);
  for (const p of index.parts) assert.ok(html.includes(`>${p.title}</h2>`), p.title);
  assert.doesNotMatch(html, /[✅⬜]|الحالة:|للمطوّر|نواقص/, 'no writing-status marks and nothing of the developer\'s notes');
  assert.match(html, /<link rel="canonical" href="https:\/\/attarix\.net\/ATTARIX-GUIDE" \/>/);
});

test('every chapter page says exactly what its chapter says — no letter dropped, added or moved', () => {
  for (const c of readManual(ROOT).chapters) {
    const md = manual(c.file).replace(/\r\n/g, '\n').split('\n')
      .filter((l) => !/^\s*\[SCREENSHOT:/i.test(l.trim()))
      .filter((l) => !/^# /.test(l))
      .map((l) => l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').replace(/\[([^\]]+)\]\([^)\s]+\.md\)/g, '$1'))
      .filter((l) => !/^\|?\s*:?-{2,}/.test(l.trim()))
      .join('\n');
    const page = built(`guide/${c.slug}.html`);
    assert.equal(letters(unescape(main(page).replace(/<[^>]+>/g, ' '))), letters(md), c.file);
    assert.ok(page.includes(`<h1 dir="rtl">${c.title.replace(/&/g, '&amp;')}</h1>`), `${c.file}: its title`);
  }
});

test('every link in the guide points at a page that exists; the old address and /guide keep working', () => {
  const pages = ['ATTARIX-GUIDE.html', ...Object.values(SLUGS).map((s) => `guide/${s}.html`)];
  for (const p of pages) {
    for (const [, href] of built(p).matchAll(/href="(\/guide\/[^"#]*)"/g)) {
      assert.ok(readdirSync(join(out, 'guide')).includes(`${href.slice('/guide/'.length)}.html`), `${p}: ${href}`);
    }
  }
  assert.match(readFileSync(join(ROOT, '_redirects'), 'utf8'), /^\/guide\s+\/ATTARIX-GUIDE\s+200\r?$/m);
  // The menu: «دليل الاستخدام» → the index, and its chapters as a group under it (every public page one tap away).
  const idx = built('index.html');
  assert.ok(idx.includes('<a href="/ATTARIX-GUIDE">دليل الاستخدام</a><button type="button" class="sm-tog"'), 'the guide group');
  for (const s of Object.values(SLUGS)) assert.ok(idx.includes(`<li><a href="/guide/${s}">`), s);
  assert.ok(built('guide/sale-screen.html').includes('<a href="/guide/sale-screen" aria-current="page">'), 'a chapter is marked in the menu');
});

test('the sitemap lists the index and every chapter', () => {
  const sm = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  for (const u of ['/ATTARIX-GUIDE', ...Object.values(SLUGS).map(chapterPath)]) assert.ok(sm.includes(`<loc>https://attarix.net${u}</loc>`), u);
});

test('text only, and nothing about the phone app: no image, no APK, no Android', () => {
  for (const p of ['ATTARIX-GUIDE.html', ...Object.values(SLUGS).map((s) => `guide/${s}.html`)]) {
    const m = main(built(p));
    assert.doesNotMatch(m, /<img\b/, p);
    assert.doesNotMatch(stripMenu(built(p)), /\.apk\b|أندرويد|android/i, p);
  }
});

test('every table of the guide is in a box that scrolls by itself', () => {
  let tables = 0;
  for (const s of Object.values(SLUGS)) {
    const h = built(`guide/${s}.html`);
    const n = (h.match(/<table\b/g) || []).length;
    tables += n;
    assert.equal((h.match(/<div class="tw"><table>/g) || []).length, n, s);
    assert.equal((h.match(/<\/table><\/div>/g) || []).length, n, s);
  }
  assert.ok(tables >= 8, `${tables} tables`);
});

test('the box scrolls sideways, carries the table\'s margin (wide screens unchanged), prints in full; phones get tighter cells', () => {
  const css = readFileSync(join(ROOT, 'guide.css'), 'utf8');
  assert.ok(css.includes('.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:12px 0}.tw>table{margin:0}'));
  assert.ok(css.includes('table{width:100%;border-collapse:collapse;margin:12px 0;font-size:.93rem}'));
  assert.ok(css.includes('td{padding:8px 12px;border:1px solid var(--line);vertical-align:top}'));
  assert.match(css, /@media\(max-width:640px\)\{\.tw th,\.tw td\{padding:7px 7px\}/);
  assert.match(css, /@media print\{[\s\S]*?\.tw\{overflow:visible\}/);
  assert.match(built('guide/sale-screen.html'), /<link rel="stylesheet" href="\/guide\.css">/);
});
