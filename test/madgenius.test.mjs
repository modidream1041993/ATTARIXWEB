// The developer's page (owner, 2026-11-17): Mahmoud Ahmed / Mad Genius, served at https://attarix.net/madgenius from
// madgenius.html (renamed from mad-genius.html, owner 2026-11-26 — /mad-genius and /mad-genius.html are 301 to it). It
// is the owner's own file, shipped exactly as he gave it — self-contained (the logo images are data URIs) — with only
// two lines added to <head>: the canonical URL and og:url. Nothing else may change it: no restyle, no rewrite, and the
// build copies it byte for byte (it is not one of the content TEMPLATES).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, TEMPLATES } from '../site-build/build.mjs';
import { stripMenu } from '../site-build/menu.mjs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url));
const ADDED = '<link rel="canonical" href="https://attarix.net/madgenius">\n<meta property="og:url" content="https://attarix.net/madgenius">\n';
// sha256 of the file as the owner gave it (2026-11-17) — the rename changes the two added lines only, never this.
const ORIGINAL_SHA256 = 'e455bc0c6ebec725a2583c9b6911d053dbfd76d6d340cdde98358987c5f5ab16';

test('madgenius.html is the owner\'s file plus the canonical URL and og:url, nothing else', () => {
  const page = read('madgenius.html').toString('utf8');
  assert.equal(page.split(ADDED).length, 2, 'the two lines are there, once');
  const original = page.replace(ADDED, '');
  assert.equal(createHash('sha256').update(original, 'utf8').digest('hex'), ORIGINAL_SHA256);
  assert.match(page, /<meta property="og:type" content="profile">\n<link rel="canonical" href="https:\/\/attarix\.net\/madgenius">/);
  assert.ok(!existsSync(new URL('../mad-genius.html', import.meta.url)), 'the old file is gone (a rename, not a copy)');
});

test('its header is the CSS logo, not an image', () => {
  const header = /<header>[\s\S]*?<\/header>/.exec(read('madgenius.html').toString('utf8'))[0];
  assert.match(header, /class="mg-logo"><span class="mg-mad">MAD<\/span><span class="mg-gen">GENIUS<\/span>/);
  assert.doesNotMatch(header, /<img[^>]*alt="Mad Genius"/);
});

test('/mad-genius, /mad-genius.html and /mad-genius/ are 301 straight to /madgenius (one hop); the sitemap has the new URL', () => {
  const r = read('_redirects').toString('utf8');
  assert.match(r, /^\/mad-genius\s+\/madgenius\s+301\r?$/m);
  assert.match(r, /^\/mad-genius\.html\s+\/madgenius\s+301\r?$/m);
  assert.match(r, /^\/mad-genius\/\s+\/madgenius\s+301\r?$/m);
  assert.doesNotMatch(r, /\s\/mad-genius\s+\d{3}\r?$/m, 'nothing redirects TO the old address any more');
  const sm = read('sitemap.xml').toString('utf8');
  assert.match(sm, /<loc>https:\/\/attarix\.net\/madgenius<\/loc>\s*<lastmod>2026-11-17T00:00:00\+00:00<\/lastmod>/);
  assert.doesNotMatch(sm, /attarix\.net\/mad-genius</);
});

test('the build ships it byte for byte plus the site menu only (owner, 2026-12-01), and leaves latest-update.json alone', () => {
  assert.ok(!TEMPLATES.includes('madgenius.html'), 'never rendered from content');
  const out = mkdtempSync(join(tmpdir(), 'mg-'));
  try {
    build({ outDir: out, env: {} });
    const shipped = readFileSync(join(out, 'madgenius.html'), 'utf8');
    assert.ok(shipped.includes('id="siteMenu"') && shipped.includes('id="menuBtn"'), 'the site menu is on it');
    assert.equal(stripMenu(shipped), read('madgenius.html').toString('utf8'), 'nothing but the menu was added');
    assert.ok(!existsSync(join(out, 'mad-genius.html')));
    assert.ok(read('latest-update.json').equals(readFileSync(join(out, 'latest-update.json'))));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
