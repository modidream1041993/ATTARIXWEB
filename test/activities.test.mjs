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
import { stripMenu } from '../site-build/menu.mjs';

// The commit this branch started from (main, the 3.2.1 site). The files the owner forbade touching are compared to it.
const BASE = '7384465';
const lf = (s) => s.replace(/\r\n/g, '\n');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const acts = JSON.parse(read('content/activities.json'));
const site = JSON.parse(read('content/site.json'));
const SLUGS = ['grocery', 'clothing', 'mobiles', 'pharmacy', 'herbs', 'auto-parts', 'restaurant', 'maintenance', 'wholesale'];
const dl = (slug) => `/download?utm_source=site&amp;utm_medium=activity_page&amp;utm_campaign=${slug}`;

let out;
const page = (p) => readFileSync(join(out, p), 'utf8');
test.before(() => {
  out = mkdtempSync(join(tmpdir(), 'acts-'));
  build({ outDir: out, env: {} });
});
test.after(() => rmSync(out, { recursive: true, force: true }));

test('the nine activities (v2, owner 2026-12-01): the eight of the brief plus wholesale, every live slug kept', () => {
  assert.deepEqual(acts.pages.map((p) => p.slug), SLUGS);
  assert.deepEqual(acts.pages.map((p) => p.name), ['بقالة وسوبر ماركت', 'ملابس وأحذية', 'موبايلات وإكسسوارات', 'صيدليات', 'عطارة', 'قطع غيار', 'مطاعم وكافيهات', 'مراكز صيانة وخدمة فنية', 'تجار الجملة']);
});

test('each page: 3–5 problems, 3–4 steps, one recommended package that site.json prices, 4–6 questions incl. offline', () => {
  for (const p of acts.pages) {
    assert.ok(p.problems.length >= 3 && p.problems.length <= 5, p.slug);
    assert.ok(p.steps.length >= 3 && p.steps.length <= 4, p.slug);
    assert.ok(p.faq.length >= 4 && p.faq.length <= 6, p.slug);
    assert.ok(p.faq.some((f) => f.q === 'شغال من غير نت؟'), `${p.slug}: «شغال من غير نت؟»`);
    const plan = site.plans.items.find((x) => x.name === p.plan);
    assert.ok(plan && typeof plan.monthly === 'number', `${p.slug}: «${p.plan}» has a price in site.json`);
  }
  // «في باقة أعمال» where a shop benefits from several devices (owner): supermarket, restaurant, wholesale.
  for (const slug of ['grocery', 'restaurant', 'wholesale']) {
    assert.ok(acts.pages.find((p) => p.slug === slug).problems.some((x) => x.edition === 'أعمال'), slug);
    assert.ok(page(`activities/${slug}.html`).includes('<em class="ed">في باقة أعمال</em>'), slug);
  }
});

test('the copy is gender-neutral: no masculine or feminine imperative, «إنت» or «-ك» in activities.json', () => {
  const words = JSON.stringify(acts).split(/[\s«»"(),.،؟:—…]+/);
  const BANNED = ['حمّل', 'حمل', 'جرّب', 'جرب', 'جرّبه', 'جربه', 'كلمنا', 'كلّمنا', 'إنت', 'انت', 'إنتي', 'اختار', 'اختاري', 'سجّل', 'سجل', 'صوّر', 'صور', 'اطبع', 'تقدر', 'تقدري', 'محلك', 'نشاطك', 'شغلك', 'عندك', 'بتاعك', 'حسابك', 'بياناتك', 'جهازك'];
  for (const w of BANNED) assert.ok(!words.includes(w), `«${w}»`);
  assert.equal(acts.cta.trial, 'ابدأ تجربة 30 يوم ببلاش', 'the owner\'s button text');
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
  bad.pages[5].problems[0].edition = 'Pro';
  bad.pages[6].faq = bad.pages[6].faq.slice(0, 2);
  bad.pages[7].plan = 'ذهبية';
  bad.pages[8].faq = bad.pages[8].faq.filter((f) => !/من غير نت/.test(f.q));
  const problems = activitiesProblems(bad, ids).join('\n');
  for (const want of ['pages[0].answer: missing', 'pages[1].extra: unknown key', 'not a lowercase slug', '«grocery» is used twice', 'no icon «i-nope»', 'edition: must be', 'pages[6].faq: 2 items', 'pages[7].plan: must be', 'pages[8].faq: no question about working without internet']) {
    assert.ok(problems.includes(want), `expected «${want}» in:\n${problems}`);
  }
});

test('all ten pages are built, and nothing is left unrendered', () => {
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
    assert.equal(app.offers.highPrice, '2499');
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

test('the recommended package is site.json\'s plan with site.json\'s price, never typed into a page', () => {
  const PRICE = {
    'كاشير': '<p class="price"><s>999 ج/شهر</s> 499 ج/شهر <span class="alt">أو <s>9,990</s> 4,990 ج/سنة (شهرين ببلاش)</span></p>',
    'تاجر': '<p class="price"><s>2,999 ج/شهر</s> 1,499 ج/شهر <span class="alt">أو <s>29,999</s> 14,999 ج/سنة (شهرين ببلاش)</span></p>',
  };
  for (const p of acts.pages) {
    const h = page(`activities/${p.slug}.html`);
    assert.ok(h.includes(`<h3>${p.plan}</h3>`), `${p.slug}: the card names «${p.plan}»`);
    assert.ok(h.includes(PRICE[p.plan]), `${p.slug}: «${p.plan}» price`);
    assert.equal((h.match(/<p class="price">/g) || []).length, 1, `${p.slug}: one package card`);
    assert.ok(h.includes('<a href="/#plans">كل الباقات والأسعار ←</a>'), `${p.slug}: the link to every package`);
  }
  assert.equal(acts.pages.find((p) => p.slug === 'herbs').plan, 'كاشير');
});

test('«أعمال» is available (owner, 2026-12-01): priced from 95e095e, shipped features only, nothing unbuilt shown as available', () => {
  const b = site.plans.items.find((p) => p.name === 'أعمال');
  assert.equal(b.priceText, '');
  assert.deepEqual([b.monthly, b.yearly, b.monthlyWas, b.yearlyWas], [2499, 24990, null, null]);
  assert.deepEqual(b.bullets, [
    'كل مزايا تاجر',
    'الموارد البشرية والرواتب',
    'تشغيل المحل على أكتر من جهاز على شبكة المحل، من غير إنترنت',
    'الجهاز الرئيسي + جهازين — كل جهاز إضافي 299 ج.م شهريًا (2,990 سنويًا)',
  ]);
  assert.equal(b.waNote, 'عايز تجرّب أكتر من جهاز؟ كلّمنا واتساب.');
  for (const p of site.plans.items.filter((x) => x.name !== 'أعمال')) assert.equal(p.waNote, '', p.name);
  const home = page('index.html');
  assert.ok(home.includes('2,499 ج/شهر <span class="alt">أو 24,990 ج/سنة (شهرين ببلاش)</span>'), 'home: the price');
  assert.ok(!home.includes('<p class="price">قريبًا</p>'), 'home: no «قريبًا» price');
  assert.ok(home.includes('<p class="wa-note"><a href="https://wa.me/201090246299" data-wa-msg="'), 'home: the several-devices WhatsApp line');
  assert.ok(home.includes('عايز تجرّب أكتر من جهاز؟ كلّمنا واتساب.</a></p>'), 'home: its text');
  // the launch discount names the two plans it covers (owner, 2026-12-01)
  assert.ok(site.plans.offer.includes('خصم 50% على باقتي كاشير وتاجر'), 'the offer names كاشير and تاجر');
  assert.equal(b.monthlyWas, null, '«أعمال» shows no discount');
  // The ONE exception (owner, 2026-12-07): the Android pilot is built, so the home page's phone question may name
  // «أندرويد» (1.3.1: «متاح للتجربة»). Everything else in site.json keeps the rule.
  const PHONE_Q = 'فيه نسخة موبايل؟';
  assert.ok(site.faq.some((f) => f.q === PHONE_Q), 'the phone question');
  const text = JSON.stringify({ ...site, faq: site.faq.filter((f) => f.q !== PHONE_Q) });
  for (const unbuilt of ['الفروع', 'الفاتورة الإلكترونية', 'السحابة', 'أندرويد']) assert.ok(!text.includes(unbuilt), `site.json: «${unbuilt}»`);
  // Nothing on the site promises an unbuilt feature (owner, 2026-12-01): no «قريبًا» in site.json at all —
  // the phone question included, since 1.3.1.
  assert.ok(!JSON.stringify(site).includes('قريبًا'), 'site.json: «قريبًا»');
  assert.ok(!text.includes('تطبيق الموبايل'), 'site.json: the mobile app');
});

test('the owner\'s wording rules: no API key, no sync, no IMEI, no FEFO, no distributors on these pages', () => {
  for (const p of ['activities.html', ...SLUGS.map((s) => `activities/${s}.html`)]) {
    // The page's own words: the site menu (injected on every page) is checked in menu.test.mjs.
    const text = stripMenu(page(p)).replace(/<script[\s\S]*?<\/script>/g, '');
    for (const word of ['مفتاح', 'API', 'مزامنة', 'IMEI', 'الموزّعين', 'الموزعين', 'كرتونة 24', 'اطلب 24', 'قريبًا', 'الفروع']) assert.ok(!text.includes(word), `${p}: «${word}»`);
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
    assert.ok(h.includes('<use href="#i-wa"/></svg>رسالة واتساب</a>'), `${p.slug}: «رسالة واتساب»`);
    assert.ok(h.includes('<p class="credit" dir="rtl" style="margin-top:6px">من تطوير <a href="/madgenius" dir="ltr">Mad Genius</a></p>'), `${p.slug}: the credit`);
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
const { utmPairs, isDownload, withUtm, stripUtm, isOwn, resolve } = sandbox.module.exports;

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

test('activity-page download links carry the page\'s utm_* only when the visitor brought none (owner, 2026-12-01)', () => {
  const own = '/download?utm_source=site&utm_medium=activity_page&utm_campaign=herbs';
  const fb = utmPairs('?utm_source=facebook&utm_campaign=reel');
  assert.equal(resolve(own, true, fb, fb), '/download?utm_source=facebook&utm_campaign=reel', 'the visitor\'s own win');
  assert.equal(resolve(own, true, [], []), own, 'no utm_* brought: the page\'s');
  assert.equal(resolve('/download#x', false, [], utmPairs(own.slice(9))), '/download?utm_source=site&utm_medium=activity_page&utm_campaign=herbs#x', 'the download page passes the site\'s tags on');
  assert.equal(stripUtm('/download?x=1&utm_source=site&utm_campaign=a#h'), '/download?x=1#h');
  assert.equal(stripUtm('/download?utm_source=site'), '/download');
  assert.ok(isOwn(utmPairs(own.slice(9))));
  assert.ok(!isOwn(fb), 'an ad\'s tags are the visit\'s source');
  for (const s of SLUGS) {
    const h = page(`activities/${s}.html`);
    assert.ok(h.includes('<script src="/utm.js"></script>'));
    assert.ok(h.split(`href="${dl(s)}"`).length - 1 >= 5, `${s}: menu, header, hero, package and end`);
    assert.ok(h.includes('ابدأ تجربة 30 يوم ببلاش</a>'), s);
    assert.ok(h.includes('<p class="act-offline"><svg aria-hidden="true"><use href="#i-wifi-off"/></svg>شغال من غير نت — النت يقطع والبيع ما يقفش.</p>'), `${s}: the offline line near the top`);
    assert.ok(h.indexOf('class="act-offline"') < h.indexOf('id="problems"'), `${s}: in the hero`);
  }
  assert.ok(page('activities.html').includes(`href="${dl('activities')}"`), 'the hub');
});
