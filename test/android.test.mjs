// Site 1.3.0 (owner, 2026-12-07): the Android pilot is shown on the home page — what it does, that it
// works on the phone with no internet, and a WhatsApp button for shops that want to try it. The owner's rules:
// NO APK link and NO APK file on the site; no Bluetooth printing, no automatic updates on Android, no linking the
// phone with the desktop, no Android price. Android is not on the plan cards.
// Site 1.3.1 (owner, 2026-12-07): Android works, so «قريبًا» became «متاح للتجربة» — the badge, the menu, the pilot
// line (a 30-day trial code on WhatsApp) and the phone question.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { build } from '../site-build/build.mjs';

let out;
test.before(() => {
  out = mkdtempSync(join(tmpdir(), 'android-'));
  build({ outDir: out, env: {} });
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
const section = () => {
  const m = /<section id="android">[\s\S]*?<\/section>/.exec(built('index.html'));
  assert.ok(m, 'the home page has the Android section');
  return m[0];
};
const visible = (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('no APK file and no link to one anywhere in the built site', () => {
  const all = files(out);
  assert.deepEqual(all.filter((f) => /\.apk$/i.test(f)), []);
  for (const f of all.filter((x) => /\.(html|js|json|xml|txt)$/.test(x))) {
    assert.doesNotMatch(built(f), /\.apk\b/i, f);
  }
});

test('the Android section says «متاح للتجربة», works with no internet, and asks on WhatsApp with its own message', () => {
  const s = section();
  assert.match(s, /<span class="soon">متاح للتجربة<\/span>/);
  assert.doesNotMatch(s, /قريبًا/);
  assert.match(visible(s), /متاح دلوقتي للتجربة على محلات محدودة — كلّمنا واتساب وهنبعتلك النسخة وكود تجربة 30 يوم\./);
  assert.match(visible(s), /من غير إنترنت/);
  assert.match(s, /href="https:\/\/wa\.me\/201090246299"/);
  assert.match(s, /data-wa-msg="عايز أجرّب ATTARIX على الموبايل"/);
  assert.doesNotMatch(s, /href="[^"]*(download|\.apk)/i, 'no download link in the section');
});

test('none of the four excluded topics in the Android section or the phone question', () => {
  const faq = JSON.parse(readFileSync(new URL('../content/site.json', import.meta.url), 'utf8')).faq;
  const phoneQ = faq.find((f) => f.q === 'فيه نسخة موبايل؟');
  assert.ok(phoneQ, 'the FAQ has the phone question');
  for (const text of [visible(section()), phoneQ.a]) {
    assert.doesNotMatch(text, /بلوتوث|bluetooth/i, 'Bluetooth printing');
    assert.doesNotMatch(text, /تحديث|يتحدّث|update/i, 'updates on Android');
    assert.doesNotMatch(text, /ربط|مربوط|مزامنة|الكمبيوتر بتاعك|sync/i, 'linking with the desktop');
    // «السعر» itself appears («الأصناف والسعر والإجمالي»); a price is a currency amount.
    assert.doesNotMatch(text, /ج\/|جنيه|EGP|\d+\s*ج\.?\s*م/, 'a price');
  }
});

test('Android is not on the plan cards', () => {
  const plans = /<section id="plans"[\s\S]*?<\/section>/.exec(built('index.html'))[0];
  assert.doesNotMatch(visible(plans), /أندرويد|موبايل|تابلت|android/i);
});

test('the desktop version shown stays 3.2.1', () => {
  assert.match(built('index.html'), /آخر نسخة: <b>3\.2\.1<\/b>/);
});

test('the section shows the four phone shots, and the activation screen is nowhere on the site', () => {
  const s = section();
  const imgs = [...s.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(imgs, [
    'images/android/sale-cart.webp',
    'images/android/scan-quantity.webp',
    'images/android/cart-lines.webp',
    'images/android/stocktake.webp',
  ]);
  const all = files(out);
  for (const img of imgs) assert.ok(all.includes(img), img);
  assert.deepEqual(all.filter((f) => /activation/i.test(f)), []);
  assert.doesNotMatch(built('index.html'), /activation\.webp/);
});

test('the floating WhatsApp button steps aside while the Android section is on screen', () => {
  const html = built('index.html');
  assert.match(html, /\.wa\.wa-off\{opacity:0;pointer-events:none/);
  assert.match(html, /getElementById\('android'\)[\s\S]*?getElementById\('floatWa'\)[\s\S]*?classList\.toggle\('wa-off', e\.isIntersecting\)/);
});
