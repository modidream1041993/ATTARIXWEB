// The audit fixes the owner approved (2026-11-26): #1 privacy, #2 terms + refund, #3 no automatic translation,
// #5 the share/search tags on every page, #6 the hero logo's alt, #7 sitemap dates from git, #8 the 404 page and
// favicon.ico, #10 the security headers on public pages. #9 (/admin kept as it is) is pinned here too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import vm from 'node:vm';
import { build, ROOT, TEMPLATES } from '../site-build/build.mjs';
import { lastCommitDate, sourcesFor, withLastmods } from '../site-build/sitemap.mjs';

const BASE = '1d8857b'; // main when this branch started (the activity pages, live)
const lf = (s) => s.replace(/\r\n/g, '\n');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

let out;
const built = (f) => readFileSync(join(out, f), 'utf8');
test.before(() => { out = mkdtempSync(join(tmpdir(), 'audit-')); build({ outDir: out, env: {} }); });
test.after(() => rmSync(out, { recursive: true, force: true }));

function htmlFiles(dir, base = dir, acc = []) {
  for (const n of readdirSync(dir)) {
    const a = join(dir, n);
    if (statSync(a).isDirectory()) htmlFiles(a, base, acc);
    else if (n.endsWith('.html')) acc.push(relative(base, a).split(sep).join('/'));
  }
  return acc;
}
// Not ours to restyle (#9 and the owner's own file), the search-engine verification files, and the 404 (noindex).
const NOT_PUBLIC = (f) => f === 'admin.html' || f === 'madgenius.html' || f === '404.html' || /^google[0-9a-f]+\.html$/.test(f);

// ---------- #3 translation only when the visitor asks ----------
function runTranslate({ browser, saved }) {
  const appended = [];
  const cookies = [];
  const el = () => ({ appendChild() {}, setAttribute() {}, style: {}, set textContent(v) {}, set onclick(v) {} });
  const document = {
    readyState: 'complete',
    documentElement: { setAttribute() {} },
    head: { appendChild: (s) => appended.push(s.src) },
    body: { appendChild() {} },
    getElementById: () => null,
    createElement: () => el(),
    set cookie(v) { cookies.push(v); },
    get cookie() { return ''; },
  };
  const storage = { getItem: () => saved ?? null, setItem() {} };
  vm.runInNewContext(read('translate.js'), { window: {}, document, navigator: { language: browser }, localStorage: storage, location: { hostname: 'attarix.net', reload() {} } });
  return { widget: appended.some((s) => /translate\.google\.com/.test(s)), cookies };
}

test('#3 an English browser is NOT translated automatically; the widget loads only for a language the visitor chose', () => {
  assert.equal(runTranslate({ browser: 'en-US' }).widget, false, 'English phone, no choice made');
  assert.equal(runTranslate({ browser: 'ar-EG' }).widget, false);
  assert.equal(runTranslate({ browser: 'en-US', saved: 'en' }).widget, true, 'after pressing «Translate»');
  assert.equal(runTranslate({ browser: 'en-US', saved: 'ar' }).widget, false, 'after pressing «العربية»');
  assert.ok(runTranslate({ browser: 'en-US' }).cookies.some((c) => /googtrans=;expires=Thu, 01 Jan 1970/.test(c)), 'an old automatic choice is cleared');
});

// ---------- #5 every public page carries the full set ----------
test('#5 every public page has description, canonical, og:type/url/title/description/image/locale and twitter:card', () => {
  const pages = htmlFiles(out).filter((f) => !NOT_PUBLIC(f));
  assert.ok(pages.length >= 16, `${pages.length} pages`);
  for (const f of pages) {
    const head = built(f).split('</head>')[0];
    const get = (re) => (re.exec(head) || [])[1];
    const canon = get(/<link rel="canonical" href="([^"]+)"/);
    for (const [name, re] of [['description', /<meta name="description" content="[^"]+"/], ['canonical', /<link rel="canonical" href="https:\/\/attarix\.net\//],
      ['og:type', /property="og:type" content="website"/], ['og:url', /property="og:url" content="https:\/\/attarix\.net/], ['og:title', /property="og:title" content="[^"]+"/],
      ['og:description', /property="og:description" content="[^"]+"/], ['og:image', /property="og:image" content="https:\/\/attarix\.net\/[^"]+\.(jpg|png|webp)"/],
      ['og:locale', /property="og:locale" content="ar_EG"/], ['twitter:card', /name="twitter:card" content="summary_large_image"/]]) {
      assert.match(head, re, `${f}: ${name}`);
    }
    assert.equal(get(/property="og:url" content="([^"]+)"/), canon, `${f}: og:url = canonical`);
  }
  assert.match(read('site.js'), /canon\.setAttribute\('href', own\)/, 'product.html: site.js points the canonical at the product itself');
});

// ---------- #6 ----------
test('#6 the hero logo is «شعار ATTARIX»; the small header and footer marks stay decorative', () => {
  const h = built('index.html');
  assert.match(h, /<img src="brand\/attarix-mark-440\.png"[^>]*alt="شعار ATTARIX"/);
  assert.equal((h.match(/<img class="mark"[^>]*alt=""/g) || []).length, 2);
});

// ---------- #7 ----------
test('#7 sitemap dates: each URL gets the last commit date of its sources; unknown keeps the old date', () => {
  assert.deepEqual(sourcesFor('/', TEMPLATES), ['index.html', 'content/site.json']);
  assert.deepEqual(sourcesFor('/madgenius', TEMPLATES), ['madgenius.html']);
  assert.ok(sourcesFor('/activities/grocery', TEMPLATES).includes('content/activities.json'));
  const xml = '<url><loc>https://attarix.net/about</loc>\n <lastmod>2020-01-01T00:00:00+00:00</lastmod></url><url><loc>https://attarix.net/x</loc><lastmod>OLD</lastmod></url>';
  const r = withLastmods(xml, TEMPLATES, (files) => (files.includes('about.html') ? '2026-11-26T10:00:00+02:00' : null));
  assert.match(r, /about<\/loc>\n <lastmod>2026-11-26T10:00:00\+02:00</);
  assert.match(r, /x<\/loc><lastmod>OLD</);
  const sm = built('sitemap.xml');
  for (const m of sm.matchAll(/<loc>https:\/\/attarix\.net([^<]*)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
    const want = lastCommitDate(ROOT, sourcesFor(m[1] || '/', TEMPLATES));
    if (want) assert.equal(m[2], want, m[1]);
  }
  assert.equal(lf(sm).replace(/<lastmod>[^<]*<\/lastmod>/g, ''), lf(read('sitemap.xml')).replace(/<lastmod>[^<]*<\/lastmod>/g, ''), 'only the dates differ from the repo file');
});

// ---------- #8 ----------
test('#8 a 404 page in the site design (home, download, WhatsApp), served by Cloudflare for any unknown path', () => {
  assert.ok(TEMPLATES.includes('404.html'));
  const h = built('404.html');
  assert.match(h, /<meta name="robots" content="noindex" \/>/);
  for (const link of ['href="/"', 'href="/download"', 'data-wa-msg="']) assert.ok(h.includes(link), link);
  assert.doesNotMatch(h, /\s(?:href|src)="(?!\/|https?:|#|tel:)/, 'every link absolute: it is served at any depth');
  assert.match(read('wrangler.jsonc'), /"not_found_handling": "404-page"/);
});

test('#8 favicon.ico is a real icon (32 and 64 px PNG entries)', () => {
  const b = readFileSync(join(ROOT, 'favicon.ico'));
  assert.equal(b.readUInt16LE(0), 0);
  assert.equal(b.readUInt16LE(2), 1);
  assert.equal(b.readUInt16LE(4), 2);
  const sizes = [0, 1].map((i) => b.readUInt8(6 + 16 * i));
  assert.deepEqual(sizes, [32, 64]);
  for (const i of [0, 1]) {
    const off = b.readUInt32LE(6 + 16 * i + 12);
    assert.equal(b.subarray(off, off + 8).toString('hex'), '89504e470d0a1a0a', 'a PNG inside');
  }
  assert.ok(existsSync(join(out, 'favicon.ico')));
});

// ---------- #10 and #9 ----------
test('#10 nosniff, Referrer-Policy and HSTS (no includeSubDomains, no preload) on every page; no CSP; /admin unchanged and after it', () => {
  const h = lf(read('_headers'));
  const all = /^\/\*\n((?: {2}.+\n)+)/m.exec(h);
  assert.ok(all, 'a /* block');
  assert.deepEqual(all[1].trim().split('\n').map((l) => l.trim()).sort(), ['Referrer-Policy: strict-origin-when-cross-origin', 'Strict-Transport-Security: max-age=31536000', 'X-Content-Type-Options: nosniff']);
  assert.doesNotMatch(all[1], /includeSubDomains|preload|Content-Security-Policy/);
  assert.ok(h.indexOf('/*\n') < h.indexOf('/admin\n'), '/* first, so /admin\'s no-referrer is the last value');
  const before = lf(git(['show', `${BASE}:_headers`]));
  const adminPart = (s) => s.slice(s.indexOf('/admin\n'));
  assert.equal(adminPart(h), adminPart(before), '#9: the /admin, /admin/* and /api/* blocks are untouched');
  assert.equal(lf(read('admin.html')), lf(git(['show', `${BASE}:admin.html`])), '#9: admin.html untouched');
});

// ---------- #1 #2 ----------
test('#1 /privacy: honest about the Pixel, Cloudflare analytics, WhatsApp, what the AI sends, the data on the shop\'s PC', () => {
  const h = built('privacy.html');
  for (const s of ['آخر تحديث: 4 ديسمبر 2026', 'Meta Pixel', 'Google Analytics', 'Cloudflare Web Analytics', 'الواتساب', 'الصورة اللي إنت اخترتها بس', 'على الجهاز ده بس', 'Anthropic أو OpenAI']) assert.ok(h.includes(s), s);
  assert.doesNotMatch(h, /مفتاح|\[/, 'no key wording, no draft brackets');
});

test('#2 /terms with the owner\'s decisions, and /refund goes to its refund section', () => {
  const h = built('terms.html');
  for (const s of ['آخر تحديث: 26 نوفمبر 2026', 'بإنستاباي أو فودافون كاش', 'ببلاش مرة في السنة', 'ونهائية: مافيش عليها ضريبة ولا مصاريف زيادة',
    'id="refund"', 'بياناتك مابتتمسحش', 'تقدر تلغي التجديد في أي وقت، والاشتراك بيكمّل لحد آخر المدة اللي دفعتها',
    '<b>مافيش استرجاع بعد الدفع</b>، في الاشتراك الشهري والسنوي، لأن قبل الاشتراك 30 يوم تجربة مجانية كاملة', 'طلب الإلغاء على الواتساب']) assert.ok(h.includes(s), s);
  // An issued activation code cannot be revoked, so no refund is promised (owner, 2026-11-26).
  assert.doesNotMatch(h, /استرجاع كامل|خلال 7 أيام من الدفع|الإلغاء أو الاسترجاع/);
  const offer = JSON.parse(read('content/site.json')).plans.offer;
  assert.ok(h.includes(`<li>${offer}.</li>`), 'the launch offer is site.json\'s, not retyped');
  assert.doesNotMatch(h, /\d[\d,]* ج/, 'no price typed into the terms: they point to the prices');
  assert.doesNotMatch(h, /\[/, 'no draft brackets');
  assert.match(read('_redirects'), /^\/refund\s+\/terms#refund\s+301\r?$/m);
});

test('#1 #2 both pages are in the sitemap and in the footer of every page', () => {
  const sm = read('sitemap.xml');
  for (const u of ['privacy', 'terms']) assert.ok(sm.includes(`<loc>https://attarix.net/${u}</loc>`), u);
  for (const f of htmlFiles(out).filter((x) => !NOT_PUBLIC(x))) {
    const foot = built(f).split('<footer>')[1] || '';
    assert.ok(foot.includes('href="/privacy"') && foot.includes('href="/terms"'), `${f}: footer`);
  }
  assert.ok(read('scripts/build-whats-new.mjs').includes('href="/privacy"'), 'the «ما الجديد» generator');
});

// ---------- the floating WhatsApp button (owner, 2026-11-26) ----------
// Measured at 390 px on every page that carries it: at the end of the page no text lies under it, because the
// footer's bottom padding is taller than the button plus its offset. This pins that clearance so a later style
// change cannot let the last lines slide under the button.
test('the floating WhatsApp button never sits over the last lines: the footer clears it on every page that has it', () => {
  const css = lf(read('site.css'));
  const wa = /\n\.wa\{([^}]*)\}/.exec(css)[1];
  const px = (re, s) => Number((re.exec(s) || [])[1]);
  const size = px(/height:(\d+)px/, wa);
  const offset = px(/bottom:(\d+)px/, wa);
  const footer = /\nfooter\{([^}]*)\}/.exec(css)[1];
  const pad = px(/padding:\d+px 0 (\d+)px/, footer);
  assert.ok(size > 0 && offset > 0 && pad > 0, 'read the three numbers');
  assert.ok(pad >= size + offset + 8, `footer bottom padding ${pad}px must clear the button (${size}px + ${offset}px + 8px)`);
  for (const f of htmlFiles(out)) {
    const h = built(f);
    if (!h.includes('id="floatWa"')) continue;
    assert.ok(h.includes('<footer>'), `${f}: a page with the button has the shared footer`);
    assert.doesNotMatch(h.split('<footer>')[1].split('</footer>')[0], /style="[^"]*padding-bottom/, `${f}: no footer override`);
  }
});
