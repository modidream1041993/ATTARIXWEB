// The site menu (owner, 2026-12-01): a ☰ on every public page opens a drawer listing every public page.
// Proven here on the build output: the menu is on every page for visitors and on nothing else; every page in the
// sitemap is reachable from it; every link in it resolves; the current page is marked (and only it); the drawer is
// closed by default and labelled for screen readers; and the old ☰ dropdown handlers are gone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { build, ROOT } from '../site-build/build.mjs';
import { isMenuPage, urlPathOf, stripMenu, injectMenu, menuItems } from '../site-build/menu.mjs';

let out;
const page = (p) => readFileSync(join(out, p), 'utf8');
const all = (dir) => readdirSync(dir).flatMap((n) => {
  const abs = join(dir, n);
  return statSync(abs).isDirectory() ? all(abs) : [relative(out, abs).split(sep).join('/')];
});
test.before(() => { out = mkdtempSync(join(tmpdir(), 'menu-')); build({ outDir: out, env: {} }); });
test.after(() => rmSync(out, { recursive: true, force: true }));

/** A site path → the file Cloudflare serves for it (html_handling auto-trailing-slash), or null. */
function served(path) {
  const p = decodeURIComponent(path.split(/[?#]/)[0]);
  if (p === '/' || p === '') return 'index.html';
  const rel = p.replace(/^\//, '');
  for (const c of [rel, `${rel}.html`]) if (existsSync(join(out, c)) && statSync(join(out, c)).isFile()) return c;
  return null;
}
const menuOf = (h) => /<nav class="sm-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(h)[1];
const hrefs = (h) => [...menuOf(h).matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);

test('the menu is on every page for visitors — and on nothing else', () => {
  const html = all(out).filter((f) => f.endsWith('.html'));
  const pages = html.filter(isMenuPage);
  for (const want of ['index.html', 'download.html', 'whats-new.html', 'products.html', 'product.html', 'about.html', 'ATTARIX-GUIDE.html',
    'madgenius.html', 'privacy.html', 'terms.html', '404.html', 'activities.html', 'activities/herbs.html', 'activities/maintenance.html']) {
    assert.ok(pages.includes(want), want);
  }
  for (const f of pages) {
    const h = page(f);
    for (const [what, n] of [['id="siteMenu"', 1], ['id="menuBtn"', 1], ['<link rel="stylesheet" href="/menu.css">', 1], ['<script src="/menu.js" defer></script>', 1]]) {
      assert.equal(h.split(what).length - 1, n, `${f}: ${what}`);
    }
    assert.match(h, /<div class="sm" id="siteMenu" dir="rtl" hidden>/, `${f}: closed by default`);
    assert.match(h, /role="dialog" aria-modal="true" aria-labelledby="smTitle"/, `${f}: a labelled dialog`);
    assert.match(h, /aria-label="إغلاق القائمة">✕<\/button>/, `${f}: the ✕ button`);
    assert.match(h, /id="menuBtn"[^>]*aria-expanded="false"|aria-expanded="false"[^>]*>☰/, `${f}: ☰ starts closed`);
  }
  for (const f of html.filter((x) => !isMenuPage(x))) {
    assert.ok(f === 'admin.html' || f.startsWith('admin/') || /^google[0-9a-f]+\.html$/.test(f), `${f} is left without the menu — is it for visitors?`);
    assert.ok(!page(f).includes('siteMenu'), `${f}: no menu`);
  }
});

test('every page in the sitemap is reachable from the menu, and every menu link resolves in the build', () => {
  const menu = hrefs(page('index.html'));
  const sm = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  for (const m of sm.matchAll(/<loc>https:\/\/attarix\.net([^<]*)<\/loc>/g)) {
    const path = m[1] || '/';
    assert.ok(menu.includes(path), `the sitemap's ${path} is not in the menu`);
  }
  for (const h of menu) assert.ok(served(h), `menu link ${h} does not resolve`);
  // the same menu on every page
  for (const f of all(out).filter(isMenuPage)) assert.deepEqual(hrefs(page(f)), menu, f);
});

test('the current page is marked, and only it', () => {
  for (const f of all(out).filter(isMenuPage)) {
    const cur = [...menuOf(page(f)).matchAll(/<a href="([^"]+)" aria-current="page">/g)].map((m) => m[1]);
    const here = urlPathOf(f);
    const inMenu = hrefs(page(f)).includes(here);
    assert.deepEqual(cur, inMenu ? [here] : [], f);
  }
  assert.ok(page('activities/maintenance.html').includes('<a href="/activities/maintenance" aria-current="page">مراكز صيانة وخدمة فنية</a>'));
});

test('the page names are the site\'s own, the nine activities from activities.json', () => {
  const acts = JSON.parse(readFileSync(join(ROOT, 'content', 'activities.json'), 'utf8')).pages;
  const items = menuItems(acts);
  assert.deepEqual(items.map((i) => i.text), ['الرئيسية', 'الأنشطة', 'الأسعار', 'تحميل البرنامج', 'ما الجديد', 'على الموبايل (متاح للتجربة)', 'المنتجات', 'دليل الاستخدام', 'عنّا', 'Mad Genius', 'الخصوصية', 'الشروط']);
  assert.deepEqual(items[1].children.map((c) => c.text), acts.map((p) => p.name));
  assert.equal(items[1].children.length, 9);
});

test('a page is its source plus the menu: nothing else changes, and the ☰ goes where the page has room', () => {
  // madgenius.html is copied, not rendered (the rendered pages are checked against their templates in build.test.mjs)
  assert.equal(stripMenu(page('madgenius.html')), readFileSync(join(ROOT, 'madgenius.html'), 'utf8'));
  assert.match(page('madgenius.html'), /<div class="wrap nav"><!--@menu--><button type="button" class="sm-btn" id="menuBtn"/, 'Mad Genius: in its header');
  assert.match(page('ATTARIX-GUIDE.html'), /<body[^>]*><!--@menu--><button type="button" class="sm-btn sm-float" id="menuBtn"/, 'the guide: floating');
  assert.ok(!page('index.html').includes('class="sm-btn'), 'a page with the header ☰ keeps it');
  assert.throws(() => injectMenu(page('index.html'), [], '/'), /already in it/);
});

test('☰ no longer drops the header links down; menu.js closes on ✕, outside, Esc, and keeps focus inside', () => {
  for (const f of ['site.js', 'index.html', 'activities.js']) assert.ok(!/navLinks\.classList\.toggle|links\.classList\.remove\('open'\)/.test(readFileSync(join(ROOT, f), 'utf8')), f);
  const js = readFileSync(join(ROOT, 'menu.js'), 'utf8');
  for (const s of ["e.key === 'Escape'", "e.key !== 'Tab'", 'closeBtn.addEventListener', 'backdrop.addEventListener', "'aria-expanded', 'true'", "'aria-expanded', 'false'", 'btn.focus()', 'focusin']) {
    assert.ok(js.includes(s), s);
  }
  // no framework, no library: two small files
  assert.ok(readFileSync(join(ROOT, 'menu.js')).length < 4096 && readFileSync(join(ROOT, 'menu.css')).length < 4096);
  assert.doesNotMatch(js, /import |require\(|https?:\/\//);
});

test('«الأنشطة» is a collapsible group: the word links to /activities, the arrow alone opens it; open only on an activity page', () => {
  const acts = JSON.parse(readFileSync(join(ROOT, 'content', 'activities.json'), 'utf8')).pages;
  const grp = (h) => /<li class="sm-grp( open)?"><div class="sm-row"><a href="\/activities"( aria-current="page")?>الأنشطة<\/a><button type="button" class="sm-tog" aria-expanded="(true|false)" aria-controls="smGrp-activities" aria-label="صفحات الأنشطة"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><\/button><\/div><div class="sm-sub" id="smGrp-activities"><ul>([\s\S]*?)<\/ul><\/div><\/li>/.exec(menuOf(h));
  for (const f of all(out).filter(isMenuPage)) {
    const m = grp(page(f));
    assert.ok(m, `${f}: the group markup`);
    const onActivity = acts.some((p) => urlPathOf(f) === `/activities/${p.slug}`);
    assert.equal(Boolean(m[1]), onActivity, `${f}: open class`);
    assert.equal(m[3], String(onActivity), `${f}: aria-expanded`);
    assert.equal((m[4].match(/<a href="\/activities\/[a-z-]+"/g) || []).length, 9, `${f}: the nine pages inside`);
  }
  // on an activity page: open, and its own page marked inside the group
  const m = grp(page('activities/herbs.html'));
  assert.ok(m[4].includes('<a href="/activities/herbs" aria-current="page">عطارة</a>'));
  // the hub itself: closed, «الأنشطة» marked as the current page
  assert.equal(grp(page('activities.html'))[2], ' aria-current="page"');
  assert.equal(grp(page('activities.html'))[3], 'false');
});

test('the group opens and closes in menu.js and menu.css only: aria-expanded kept, closed links out of the tab order, short animation', () => {
  const js = readFileSync(join(ROOT, 'menu.js'), 'utf8');
  for (const s of [".sm-tog'", "grp.classList.toggle('open', open)", "tog.setAttribute('aria-expanded', open ? 'true' : 'false')", "getComputedStyle(el).visibility !== 'hidden'"]) assert.ok(js.includes(s), s);
  const css = readFileSync(join(ROOT, 'menu.css'), 'utf8');
  for (const s of ['.sm-sub{display:grid;grid-template-rows:0fr;visibility:hidden;', '.sm-grp.open .sm-sub{grid-template-rows:1fr;visibility:visible;', '.sm-grp.open .sm-tog svg{transform:rotate(180deg)}', 'prefers-reduced-motion']) assert.ok(css.includes(s), s);
  assert.match(css, /transition:grid-template-rows \.2s/);
});
