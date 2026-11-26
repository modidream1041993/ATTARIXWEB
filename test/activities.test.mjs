// The activity pages (صفحات الأنشطة, owner 2026-11-26): /activities and /activities/<slug>.
// What is proven here: the content file is strict; all eight pages build with nothing left unrendered; every price is
// site.json's; the SEO block (title, description, canonical, Open Graph, JSON-LD incl. FAQPage) is there and right;
// every link on the new pages and on the home tiles resolves in the build; the sitemap lists them; the update file,
// the Vercel redirect setup and _redirects are untouched; the WhatsApp message names the page; utm_* are carried to
// the download links; and the owner's wording rules hold (no API key, no sync on these pages).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { build, ROOT } from '../site-build/build.mjs';
import { activitiesProblems } from '../site-build/lib/activities-schema.mjs';
import { readSprite, waMessageFor } from '../site-build/activities.mjs';

// The commit this branch started from (main, the 3.2.1 site). The files the owner forbade touching are compared to it.
const BASE = '7384465';
const lf = (s) => s.replace(/\r\n/g, '\n');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const acts = JSON.parse(read('content/activities.json'));
const site = JSON.parse(read('content/site.json'));
const SLUGS = ['grocery', 'clothing', 'mobiles', 'pharmacy', 'auto-parts', 'restaurant', 'wholesale'];

let out;
const page = (p) => readFileSync(join(out, p), 'utf8');
test.before(() => {
  out = mkdtempSync(join(tmpdir(), 'acts-'));
  build({ outDir: out, env: {} });
});
test.after(() => rmSync(out, { recursive: true, force: true }));

test('the seven activities the owner named, in his order, with the approved slugs', () => {
  assert.deepEqual(acts.pages.map((p) => p.slug), SLUGS);
  assert.deepEqual(acts.pages.map((p) => p.name), ['بقالة وسوبر ماركت', 'ملابس وأحذية', 'موبايلات وإكسسوارات', 'صيدلية وعطارة', 'قطع غيار', 'مطعم وكافيه', 'تجار الجملة']);
});

test('the content file is strict: a missing field, an unknown key, a bad slug, an unknown icon or edition all fail', () => {
  const { ids } = readSprite(read('index.html'));
  assert.deepEqual(activitiesProblems(acts, ids), []);
  const bad = structuredClone(acts);
  delete bad.pages[0].answer;
  bad.pages[1].extra = 'x';
  bad.pages[2].slug = 'Mobiles!';
  bad.pages[3].slug = 'grocery';
  bad.pages[4].icon = 'i-nope';
  bad.pages[5].features[0].edition = 'أعمال';
  bad.pages[6].faq = bad.pages[6].faq.slice(0, 2);
  const problems = activitiesProblems(bad, ids).join('\n');
  for (const want of ['pages[0].answer: missing', 'pages[1].extra: unknown key', 'not a lowercase slug', '«grocery» is used twice', 'no icon «i-nope»', 'edition: must be', 'pages[6].faq: 2 items']) {
    assert.ok(problems.includes(want), `expected «${want}» in:\n${problems}`);
  }
});

test('all eight pages are built, and nothing is left unrendered', () => {
  for (const p of ['activities.html', ...SLUGS.map((s) => `activities/${s}.html`)]) {
    const h = page(p);
    assert.doesNotMatch(h, /\{\{|<!--@SPRITE-->|<!--@LDJSON-->/, p);
    assert.match(h, /<html lang="ar" dir="rtl">/, p);
    assert.match(h, /<symbol id="i-wa"/, `${p}: the icon sprite`);
  }
});

test('every page carries its SEO: title, description, canonical and og:url on attarix.net, OG image, JSON-LD', () => {
  const pages = [['activities.html', acts.hub.title, acts.hub.description, 'https://attarix.net/activities', null],
    ...acts.pages.map((p) => [`activities/${p.slug}.html`, p.title, p.description, `https://attarix.net/activities/${p.slug}`, p])];
  for (const [file, title, description, url, p] of pages) {
    const h = page(file);
    assert.ok(h.includes(`<title>${title}</title>`), `${file} title`);
    assert.ok(h.includes(`<meta name="description" content="${description}" />`), `${file} description`);
    assert.ok(h.includes(`<link rel="canonical" href="${url}" />`), `${file} canonical`);
    assert.ok(h.includes(`<meta property="og:url" content="${url}" />`), `${file} og:url`);
    assert.match(h, /<meta property="og:image" content="https:\/\/attarix\.net\/[^"]+\.jpg" \/>/, `${file} og:image`);
    const blocks = [...h.matchAll(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/g)].map((m) => JSON.parse(m[1]));
    const app = blocks.find((b) => b['@type'] === 'SoftwareApplication');
    assert.ok(app, `${file}: SoftwareApplication`);
    assert.equal(app.url, url);
    assert.equal(app.offers.lowPrice, '499');
    assert.equal(app.offers.highPrice, '1499');
    assert.equal(app.offers.priceCurrency, 'EGP');
    if (p) {
      const faq = blocks.find((b) => b['@type'] === 'FAQPage');
      assert.ok(faq, `${file}: FAQPage`);
      assert.deepEqual(faq.mainEntity.map((q) => q.name), p.faq.map((f) => f.q));
      assert.deepEqual(faq.mainEntity.map((q) => q.acceptedAnswer.text), p.faq.map((f) => f.a));
      if (p.reel) assert.ok(h.includes(`<meta property="og:image" content="https://attarix.net${p.reel.poster}" />`), `${file}: the reel poster`);
    }
  }
});

test('the prices are site.json\'s, never typed into a page; «أعمال» stays «قريبًا»', () => {
  const [cashier, merchant, business] = site.plans.items;
  assert.equal(business.priceText, 'قريبًا');
  for (const s of SLUGS) {
    const h = page(`activities/${s}.html`);
    assert.ok(h.includes(`<s>${cashier.monthlyWas} ج/شهر</s> ${cashier.monthly} ج/شهر`), `${s}: كاشير monthly`);
    assert.ok(h.includes('4,990 ج/سنة'), `${s}: كاشير yearly`);
    assert.ok(h.includes(`<s>2,999 ج/شهر</s> 1,499 ج/شهر`) && merchant.monthly === 1499, `${s}: تاجر`);
    assert.ok(h.includes('14,999 ج/سنة'), `${s}: تاجر yearly`);
    assert.ok(h.includes('<p class="price">قريبًا</p>'), `${s}: أعمال`);
    assert.ok(h.includes(`${site.plans.hrAddon.monthly} ج/شهر`), `${s}: the HR add-on`);
  }
});

test('the owner\'s wording rules: no API key, no sync, no IMEI, no FEFO, no distributors on these pages', () => {
  for (const p of ['activities.html', ...SLUGS.map((s) => `activities/${s}.html`)]) {
    const text = page(p).replace(/<script[\s\S]*?<\/script>/g, '');
    for (const word of ['مفتاح', 'API', 'مزامنة', 'IMEI', 'الموزّعين', 'الموزعين', 'كرتونة 24', 'اطلب 24']) assert.ok(!text.includes(word), `${p}: «${word}»`);
  }
  const ph = acts.pages.find((p) => p.slug === 'pharmacy');
  assert.ok(ph.faq.some((f) => /قاعدة بيانات أدوية/.test(f.q) && /^لأ/.test(f.a)), 'the honest pharmacy FAQ');
});

test('the WhatsApp buttons name the page the visitor came from (owner: option a)', () => {
  for (const p of acts.pages) {
    const msg = waMessageFor(site.contact.waMessage, p.waName);
    assert.ok(msg.includes(`جاي من صفحة «${p.waName}» في الموقع`));
    const h = page(`activities/${p.slug}.html`);
    assert.ok(h.split(`data-wa-msg="${msg}"`).length >= 4, `${p.slug}: hero, end and floating buttons`);
  }
  assert.throws(() => waMessageFor('مرحبا', 'x'), /no longer says/);
});

/** A site path → the file Cloudflare serves for it (html_handling auto-trailing-slash), or null. */
function served(path) {
  const p = decodeURIComponent(path.split(/[?#]/)[0]);
  if (p === '/' || p === '') return 'index.html';
  const rel = p.replace(/^\//, '');
  for (const c of [rel, `${rel}.html`, `${rel.replace(/\/$/, '')}/index.html`]) if (c && existsSync(join(out, c))) return c;
  return null;
}

test('every link and asset on the new pages and the home tiles resolves in the build', () => {
  const files = ['activities.html', ...SLUGS.map((s) => `activities/${s}.html`), 'index.html'];
  for (const f of files) {
    const h = page(f);
    for (const m of h.matchAll(/\s(?:href|src|data-src|data-poster|srcset)="(\/[^"/][^"]*|\/)"/g)) {
      assert.ok(served(m[1]), `${f}: ${m[1]} does not resolve`);
    }
    if (f !== 'index.html') assert.doesNotMatch(h, /\s(?:href|src)="(?!\/|https?:|#|tel:|mailto:)/, `${f}: a relative link would break under /activities/`);
  }
  for (const s of SLUGS) assert.ok(page('index.html').includes(`href="/activities/${s}"`), `home tile → ${s}`);
});

test('the hub is in the menu and the footer of every page, and every activity is in the sitemap', () => {
  for (const f of ['index.html', 'download.html', 'about.html', 'products.html', 'product.html', 'whats-new.html']) {
    const h = read(f);
    assert.ok(h.split('href="/activities"').length >= 3, `${f}: menu + footer`);
  }
  assert.ok(read('scripts/build-whats-new.mjs').includes("['/activities', 'الأنشطة']"), 'the «ما الجديد» generator');
  const sm = read('sitemap.xml');
  for (const u of ['/activities', ...SLUGS.map((s) => `/activities/${s}`)]) assert.ok(sm.includes(`<loc>https://attarix.net${u}</loc>`), u);
  for (const m of sm.matchAll(/<loc>https:\/\/attarix\.net([^<]*)<\/loc>/g)) assert.ok(served(m[1] || '/'), `sitemap ${m[1]} does not resolve`);
});

test('the update file and the Vercel setup are untouched, and the build ships latest-update.json byte for byte', () => {
  for (const f of ['latest-update.json', 'vercel.json']) assert.equal(lf(read(f)), lf(git(['show', `${BASE}:${f}`])), f);
  assert.ok(readFileSync(join(ROOT, 'latest-update.json')).equals(readFileSync(join(out, 'latest-update.json'))));
});

test('_redirects: the developer page moved to /madgenius (one hop from every old address) and /refund added — nothing else', () => {
  const before = lf(git(['show', `${BASE}:_redirects`])).split('\n');
  const after = lf(read('_redirects')).split('\n');
  const RETARGETED = { '/developer  /mad-genius  307': '/developer  /madgenius  307', '/mad-genius/  /mad-genius  301': '/mad-genius/  /madgenius  301' };
  const ADDED = ['/mad-genius  /madgenius  301', '/mad-genius.html  /madgenius  301'];
  const at = before.indexOf('/mad-genius/  /mad-genius  301') + 1;
  assert.ok(at > 0, 'the trailing-slash rule was there');
  // site/audit-fixes (owner, 2026-11-26): /refund is the refund section of /terms.
  const REFUND = ['', '# the refund terms are a section of /terms', '/refund  /terms#refund  301'];
  const expected = [...before.slice(0, at), ...ADDED, ...REFUND, ...before.slice(at)].map((l) => RETARGETED[l] ?? l);
  assert.deepEqual(after, expected, 'every other line kept, in order');
});

// utm.js, its pure part, run as the browser would load it but with a CommonJS `module` to read the functions.
const sandbox = { module: { exports: {} } };
vm.runInNewContext(read('utm.js'), sandbox);
const { utmPairs, isDownload, withUtm } = sandbox.module.exports;

test('utm_* are kept on the way to the download page; nothing else is', () => {
  const pairs = utmPairs('?utm_source=facebook&utm_campaign=reel%201&fbclid=x&utm_empty=&ref=y');
  assert.deepEqual(JSON.parse(JSON.stringify(pairs)), [['utm_source', 'facebook'], ['utm_campaign', 'reel 1']]);
  assert.equal(withUtm('/download', pairs), '/download?utm_source=facebook&utm_campaign=reel%201');
  assert.equal(withUtm('download.html#top', pairs), 'download.html?utm_source=facebook&utm_campaign=reel%201#top');
  assert.equal(withUtm('/download?utm_source=site&x=1', pairs), '/download?utm_source=site&x=1&utm_campaign=reel%201', 'a key already there is kept');
  assert.equal(withUtm('/download', []), '/download');
  for (const h of ['/download', 'download.html', '/download?x=1', 'https://attarix.net/download', '/download#a']) assert.ok(isDownload(h), h);
  for (const h of ['/downloads', 'https://wa.me/201090246299', '/activities/grocery', 'https://github.com/x/download']) assert.ok(!isDownload(h), h);
});

test('every activity page loads utm.js and its download buttons go to /download', () => {
  for (const s of SLUGS) {
    const h = page(`activities/${s}.html`);
    assert.ok(h.includes('<script src="/utm.js"></script>'));
    assert.ok((h.match(/href="\/download"/g) || []).length >= 3, s);
  }
});
