// Tracking release 2.2A (owner, 2026-12-04): the new Meta dataset «ATTARIX Website» (2514163715782781) replaces
// 1393800312080250; no Lead on navigation; Contact on WhatsApp clicks, DownloadClick on the installer, ViewContent
// once per activity page; GA4 off until the owner gives a real Measurement ID. No personal data in any event.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import vm from 'node:vm';
import { build, ROOT } from '../site-build/build.mjs';

const NEW_ID = '2514163715782781';
const OLD_ID = '1393800312080250';

let out;
let activities;
test.before(() => {
  out = mkdtempSync(join(tmpdir(), 'tracking-'));
  activities = build({ outDir: out, env: {} }).activities;
});
test.after(() => rmSync(out, { recursive: true, force: true }));

function files(dir, base = dir, acc = []) {
  for (const n of readdirSync(dir)) {
    const a = join(dir, n);
    if (statSync(a).isDirectory()) files(a, base, acc);
    else acc.push(relative(base, a).split(sep).join('/'));
  }
  return acc;
}
const built = (f) => readFileSync(join(out, f), 'utf8');
const textFiles = () => files(out).filter((f) => /\.(html|js|json|xml|txt)$/.test(f));
const htmlFiles = () => files(out).filter((f) => f.endsWith('.html'));

// ---------- the built site ----------
test('the old pixel id appears nowhere in the built site', () => {
  for (const f of textFiles()) assert.ok(!built(f).includes(OLD_ID), f);
});

test('no data-fb-event anywhere in the built site (no Lead on navigation, no Lead at all)', () => {
  for (const f of textFiles()) assert.ok(!built(f).includes('data-fb-event'), f);
  for (const f of textFiles()) assert.ok(!/['"]Lead['"]/.test(built(f)), `${f} sends Lead`);
});

test('pixel.js carries the new id, one init and one PageView; GA4 is empty or a real-looking id', () => {
  const js = built('pixel.js');
  assert.ok(js.includes(`'${NEW_ID}'`));
  assert.equal(js.split("fbq('init'").length - 1, 1);
  assert.equal(js.split("'PageView'").length - 1, 1);
  const ga = /var GA4_ID = '([^']*)';/.exec(js);
  assert.ok(ga, 'GA4_ID constant');
  assert.ok(ga[1] === '' || /^G-[A-Z0-9]{6,}$/.test(ga[1]), `GA4_ID ${ga[1]}`);
});

test('every page that loads pixel.js loads it once; its noscript fallback (if any) uses the new id; no page loads gtag', () => {
  let withPixel = 0;
  for (const f of htmlFiles()) {
    const h = built(f);
    const n = (h.match(/<script[^>]*src="\/?pixel\.js"/g) || []).length;
    assert.ok(n <= 1, `${f} loads pixel.js ${n} times`);
    if (n) withPixel++;
    for (const m of h.matchAll(/facebook\.com\/tr\?id=(\d+)/g)) assert.equal(m[1], NEW_ID, f);
    assert.ok(!h.includes('googletagmanager.com/gtag'), `${f} loads gtag directly`);
  }
  assert.ok(withPixel >= 20, `pixel.js on ${withPixel} pages`);
  assert.ok(!built('madgenius.html').includes('pixel.js'), 'the developer page stays untracked');
});

test('the 9 activity pages carry data-activity=<slug>; the hub and other pages do not', () => {
  const pages = activities.filter((p) => p !== 'activities.html' && p.startsWith('activities/'));
  assert.equal(pages.length, 9, pages.join(','));
  for (const p of pages) {
    const slug = p.replace(/^activities\//, '').replace(/\.html$/, '');
    assert.match(built(p), new RegExp(`<body data-activity="${slug}">`), p);
  }
  for (const f of htmlFiles().filter((f) => !pages.includes(f))) assert.ok(!built(f).includes('data-activity='), f);
});

// ---------- pixel.js behaviour (a small fake page in a VM) ----------
function page({ activity = null } = {}) {
  const calls = [];
  const listeners = [];
  const body = { getAttribute: (k) => (k === 'data-activity' ? activity : null) };
  const firstScript = { parentNode: { insertBefore() {} } };
  const document = {
    readyState: 'complete',
    body,
    head: { appendChild() {} },
    createElement: () => ({}),
    getElementsByTagName: () => [firstScript],
    addEventListener: (type, fn) => { if (type === 'click') listeners.push(fn); },
  };
  // The VM's global IS the page's window, as in a browser (the loader sets window.fbq; the code calls fbq()).
  const window = vm.createContext({ document, location: { pathname: '/activities/mobiles' } });
  vm.runInContext('window = this;', window);
  vm.runInContext(readFileSync(join(ROOT, 'pixel.js'), 'utf8'), window);
  // Replace the shim's queue with a recorder (same signature fbq is called with).
  const fbq = window.fbq;
  calls.push(...fbq.queue.map((a) => Array.from(a)));
  window.fbq = (...a) => calls.push(a);
  const link = (href) => ({ getAttribute: (k) => (k === 'href' ? href : null) });
  const click = (href) => {
    const a = link(href);
    for (const fn of listeners) fn({ target: { closest: () => a } });
  };
  return { calls, click, listeners };
}
const named = (calls, name) => plain(calls.filter((c) => c[1] === name));
// Objects made inside the VM have its own prototypes; compare them as plain data.
const plain = (v) => JSON.parse(JSON.stringify(v));

test('one init with the new id and one PageView per load', () => {
  const p = page();
  assert.deepEqual(p.calls.filter((c) => c[0] === 'init'), [['init', NEW_ID]]);
  assert.equal(named(p.calls, 'PageView').length, 1);
  assert.equal(p.listeners.length, 1, 'one delegated click listener');
});

test('ViewContent once on an activity page, with its slug; none elsewhere', () => {
  const a = page({ activity: 'mobiles' });
  assert.deepEqual(named(a.calls, 'ViewContent'), [['track', 'ViewContent', { content_category: 'mobiles' }]]);
  assert.equal(named(page().calls, 'ViewContent').length, 0);
});

test('one Contact per WhatsApp click, one DownloadClick per installer click, nothing for navigation', () => {
  const p = page();
  const before = p.calls.length;
  p.click('https://wa.me/201090246299?text=%D8%B9%D8%A7%D9%8A%D8%B2');
  p.click('/download');
  p.click('download.html');
  p.click('/download?utm_source=site&utm_medium=activity_page&utm_campaign=mobiles');
  p.click('https://github.com/modidream1041993/ATTARIXWEB/releases/download/v3.2.1/SHA256SUMS.txt');
  p.click('https://github.com/modidream1041993/ATTARIXWEB/releases/download/v3.2.1/Attarix_3.2.1_x64-setup.exe');
  const after = plain(p.calls.slice(before));
  assert.deepEqual(after, [
    ['track', 'Contact', { page_path: '/activities/mobiles' }],
    ['trackCustom', 'DownloadClick', { page_path: '/activities/mobiles' }],
  ]);
});

test('no personal data: the WhatsApp text, the phone number and the href never reach an event', () => {
  const p = page();
  p.click('https://wa.me/201090246299?text=%D8%A7%D9%84%D8%B3%D9%84%D8%A7%D9%85');
  const sent = JSON.stringify(p.calls);
  assert.ok(!sent.includes('201090246299'));
  assert.ok(!sent.includes('wa.me'));
  assert.ok(!sent.includes('text='));
});

test('a click outside any link, or with tracking blocked, never throws', () => {
  const p = page();
  assert.doesNotThrow(() => { for (const fn of p.listeners) fn({ target: { closest: () => null } }); });
  assert.doesNotThrow(() => { for (const fn of p.listeners) fn({ target: null }); });
});
