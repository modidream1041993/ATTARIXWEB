// A visible Arabic text block whose first word is Latin («ATTARIX …», «Mad Genius …») must carry dir="rtl" itself
// (owner, 2026-11-26). Inside an RTL page it is right-aligned anyway — but the moment its direction is decided from
// its own first strong letter (the translator flips the page, a browser's own translation, a copy into another page),
// it becomes a left-aligned LTR line with its full stop on the wrong side. dir="rtl" on the block pins it.
//
// Checked: every built page except the two that are not ours to restyle — madgenius.html (the owner's own file,
// shipped byte for byte) and admin.html (the old panel, kept as it is until the owner tests the new one).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { build } from '../site-build/build.mjs';

const SKIP = new Set(['madgenius.html', 'admin.html']);
const BLOCK = /<(h[1-6]|p|li|figcaption|summary|dt|dd|td|th|blockquote|label|button)\b([^>]*)>([\s\S]*?)<\/\1>/g;

/** The visible text of a fragment: tags, comments and template-free entities reduced, whitespace squeezed. */
function visible(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every offending block on a page: { tag, text }. */
export function latinFirstWithoutRtl(html) {
  const body = html.replace(/<head>[\s\S]*?<\/head>/, '').replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
  const bad = [];
  for (const m of body.matchAll(BLOCK)) {
    const text = visible(m[3]);
    if (!/^[A-Za-z]/.test(text) || !/[؀-ۿ]/.test(text)) continue;
    if (!/\bdir="rtl"/.test(m[2])) bad.push({ tag: m[1], text: text.slice(0, 70) });
  }
  return bad;
}

function htmlFiles(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) htmlFiles(abs, base, out);
    else if (name.endsWith('.html')) out.push(relative(base, abs).split(sep).join('/'));
  }
  return out;
}

test('the check itself: a Latin-first Arabic block without dir="rtl" is caught, with it is not', () => {
  assert.equal(latinFirstWithoutRtl('<p>ATTARIX بيقرا الميزان.</p>').length, 1);
  assert.equal(latinFirstWithoutRtl('<p dir="rtl">ATTARIX بيقرا الميزان.</p>').length, 0);
  assert.equal(latinFirstWithoutRtl('<p>مع ATTARIX: بيقرا الميزان.</p>').length, 0);
  assert.equal(latinFirstWithoutRtl('<p class="credit">ATTARIX — تطوير <a href="/x">Mad Genius</a></p>').length, 1);
  assert.equal(latinFirstWithoutRtl('<p>ATTARIX only English</p>').length, 0, 'an all-Latin line is not an Arabic block');
});

test('no page has an Arabic text block that starts with a Latin word without dir="rtl"', () => {
  const out = mkdtempSync(join(tmpdir(), 'rtl-'));
  try {
    build({ outDir: out, env: {} });
    const problems = [];
    for (const f of htmlFiles(out)) {
      if (SKIP.has(f)) continue;
      for (const b of latinFirstWithoutRtl(readFileSync(join(out, f), 'utf8'))) problems.push(`${f} <${b.tag}> «${b.text}»`);
    }
    assert.deepEqual(problems, []);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
