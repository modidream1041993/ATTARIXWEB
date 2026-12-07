// The site build: the templating changed no page, values are escaped, a bad content file fails the build loudly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { build, renderPage, productionProblems, isProduction, isInternalFile, TEMPLATES, ROOT } from './build.mjs';
import { render, escapeHtml } from './lib/template.mjs';
import { stripMenu } from './menu.mjs';

// THE MIGRATION PROOF. BASE_REF = the last commit whose pages were hand-written HTML (site/2.9.2, 2026-10-18).
// TEMPLATE_REF = the commit that turned those pages into templates + content/site.json. Both are pinned, so this
// keeps proving the same thing after the content is edited or the pages change: rendering THOSE templates with
// THAT content gives back, character for character (line endings aside), the pages as they were.
const BASE_REF = '2a4ed9a';
const TEMPLATE_REF = '535308e16915'; // the commit that introduced the templates (site/admin)

const lf = (s) => s.replace(/\r\n/g, '\n');
function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}
function gitAvailable(ref) {
  try { git(['cat-file', '-e', `${ref}^{commit}`]); return true; } catch { return false; }
}
const atTemplateRef = (path) => (TEMPLATE_REF === 'WORKTREE' ? readFileSync(join(ROOT, path), 'utf8') : git(['show', `${TEMPLATE_REF}:${path}`]));

test('migration: every templated page renders to exactly the page it replaced', { skip: !gitAvailable(BASE_REF) && 'git history not available' }, () => {
  const content = JSON.parse(atTemplateRef('content/site.json'));
  // The pages that existed when the templates were introduced; pages templated later (404, privacy, terms) never
  // had a hand-written version to compare with.
  const MIGRATED = ['index.html', 'download.html', 'about.html', 'products.html', 'product.html', 'whats-new.html', 'ATTARIX-GUIDE.html', 'site.js'];
  for (const t of MIGRATED) {
    const expected = lf(git(['show', `${BASE_REF}:${t}`]));
    const got = lf(renderPage(atTemplateRef(t), content, t));
    assert.equal(got, expected, `${t} differs from ${BASE_REF}`);
  }
});

function filesUnder(dir) {
  const out = [];
  (function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else out.push(relative(dir, p).split(sep).join('/')); } })(dir);
  return out.sort();
}

test('the build of the current tree: every page rendered, the rest copied byte for byte, nothing private shipped', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'attarix-site-'));
  try {
    const { files, activities, guide, generated, menued } = build({ outDir });
    const out = filesUnder(outDir);
    // The activity pages are rendered from content/activities.json (test/activities.test.mjs), the guide from
    // content/manual (test/guide.test.mjs) — not copied.
    assert.deepEqual(out, [...files, ...activities, ...guide].sort());
    for (const t of TEMPLATES) {
      const page = readFileSync(join(outDir, t), 'utf8');
      assert.ok(!page.includes('{{'), `${t}: placeholder left`);
    }
    // sitemap.xml is written with its <lastmod> dates from git (site-build/sitemap.mjs, test/audit.test.mjs).
    for (const f of out.filter((x) => !TEMPLATES.includes(x) && !activities.includes(x) && !guide.includes(x) && !generated.includes(x))) {
      if (menued.includes(f)) {
        // a page carries the site menu (site-build/menu.mjs): without it, it is its source byte for byte
        assert.equal(stripMenu(readFileSync(join(outDir, f), 'utf8')), readFileSync(join(ROOT, f), 'utf8'), `${f}: more than the menu changed`);
        continue;
      }
      assert.ok(readFileSync(join(outDir, f)).equals(readFileSync(join(ROOT, f))), `${f} was not copied byte for byte`);
    }
    assert.ok(readFileSync(join(outDir, 'latest-update.json')).equals(readFileSync(join(ROOT, 'latest-update.json'))), 'the signed update file is byte-identical');
    for (const banned of ['content/', 'site-build/', 'api/', 'docs/', 'test/', 'scripts/', 'node_modules/', '.git', 'package.json', 'vercel.json', 'MARKETING_PLAN.md']) {
      assert.ok(!out.some((f) => f.startsWith(banned)), `${banned} must not be in the output`);
    }
    // site/admin carries the panel (shipped in its PREVIEW build only — a production build refuses it, below);
    // site/public, the branch main is built from, carries none of it.
    const hasPanel = existsSync(join(ROOT, 'admin'));
    assert.equal(out.includes('admin/index.html'), hasPanel);
    assert.equal(out.includes('admin-products.html'), hasPanel);
    assert.ok(out.includes('robots.txt'));
    const robots = readFileSync(join(outDir, 'robots.txt'), 'utf8');
    assert.match(robots, /^Disallow: \/admin$/m);
    assert.match(robots, /^Disallow: \/api\/$/m);
    if (hasPanel) assert.match(readFileSync(join(outDir, 'admin-products.html'), 'utf8'), /noindex, nofollow/);
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
});

test('every value is HTML-escaped; a value can never inject markup or script', () => {
  const content = JSON.parse(readFileSync(join(ROOT, 'content', 'site.json'), 'utf8'));
  content.hero.titleHighlight = '<script>alert(1)</script>';
  content.contact.waMessage = '"><img src=x onerror=alert(1)>';
  content.contact.ownerName = '</script><script>alert(2)</script>';
  const page = renderPage(readFileSync(join(ROOT, 'index.html'), 'utf8'), content, 'index.html', { validate: false });
  assert.ok(page.includes('<span class="hl">&lt;script&gt;alert(1)&lt;/script&gt;</span>'));
  assert.ok(page.includes('data-wa-msg="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"'));
  assert.ok(!page.includes('<script>alert('));
  assert.ok(page.includes('owner: "\\u003c/script\\u003e\\u003cscript\\u003ealert(2)\\u003c/script\\u003e"'), 'JS strings are escaped too');
  assert.equal(escapeHtml(`<>&"'`), '&lt;&gt;&amp;&quot;&#39;');
});

test('a missing or invalid field fails the build loudly, naming the field', () => {
  const content = JSON.parse(readFileSync(join(ROOT, 'content', 'site.json'), 'utf8'));
  delete content.hero.sub;
  assert.throws(() => build({ outDir: join(tmpdir(), 'never-written'), content }), /hero\.sub/);
  assert.equal(existsSync(join(tmpdir(), 'never-written')), false, 'nothing is written when the content is bad');
  const bad = JSON.parse(readFileSync(join(ROOT, 'content', 'site.json'), 'utf8'));
  bad.plans.items[0].monthly = 'free';
  assert.throws(() => build({ outDir: join(tmpdir(), 'never-written'), content: bad }), /plans\.items\[0\]\.monthly/);
  // And the engine itself refuses a template name with no value, rather than printing "".
  assert.throws(() => render('<p>{{missing.field}}</p>', {}), /missing\.field.*missing/);
  assert.throws(() => render('{{#each x}}', { x: [] }), /never closed/);
  assert.throws(() => render('{{<b>}}', {}), /unknown tag/);
});

test('the engine: lists, conditions, and standalone block lines that leave no trace', () => {
  const tpl = '<ul>\n{{#each items}}\n  <li>{{name}}{{#if tag}} [{{tag}}]{{/if}} {{price}}</li>\n{{/each}}\n</ul>\n{{#if none}}\nX\n{{else}}\nY\n{{/if}}\n';
  const out = render(tpl, { price: 'p', items: [{ name: 'a', tag: 't' }, { name: 'b', tag: '' }], none: [] });
  assert.equal(out, '<ul>\n  <li>a [t] p</li>\n  <li>b p</li>\n</ul>\nY\n');
  assert.equal(render('a\r\n{{#if x}}\r\nb\r\n{{/if}}\r\nc', { x: true }), 'a\r\nb\r\nc', 'CRLF templates work too');
});

// The owner's rule (2026-10-19): the admin panel never runs on the public site. A PRODUCTION build refuses while any
// admin code is in the tree (the new panel's admin/ and api/, site/admin's copy admin-products.html); a preview build is
// unaffected. Whatever branch this runs on, the real tree either is refused or ships none of it. The old token panel at
// its live path (admin.html) stays allowed until the owner says remove it (2026-10-19) — a separate final commit.
test('production: the build refuses a tree that carries admin code, and names each piece', () => {
  const problems = productionProblems(['index.html', 'api', 'admin', 'admin-products.html', 'admin.html', 'site.css']);
  assert.deepEqual(problems, ['admin', 'admin-products.html', 'api'], 'admin.html (the old panel) is kept for now');
  assert.deepEqual(productionProblems(['index.html', 'content', 'site-build']), []);
});

test('production is Vercel production OR Cloudflare building main — never a Cloudflare preview branch', () => {
  assert.equal(isProduction({ VERCEL_ENV: 'production' }), true);
  assert.equal(isProduction({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' }), true);
  assert.equal(isProduction({ WORKERS_CI: '1', WORKERS_CI_BRANCH: 'site/admin' }), false);
  assert.equal(isProduction({ VERCEL_ENV: 'preview' }), false);
  assert.equal(isProduction({}), false);
});

test('Cloudflare on main refuses admin code exactly like Vercel production', () => {
  const out = mkdtempSync(join(tmpdir(), 'site-cf-'));
  try {
    let refused = null;
    try { build({ outDir: out, env: { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' } }); } catch (e) { refused = e; }
    if (refused) assert.match(refused.message, /admin code/);
    else for (const p of ['admin', 'api', 'admin-products.html', 'wrangler.jsonc']) assert.equal(existsSync(join(out, p)), false, p);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('production: this branch is either refused or builds with no admin route; preview builds are unaffected', () => {
  const out = mkdtempSync(join(tmpdir(), 'site-prod-'));
  try {
    let refused = null;
    try { build({ outDir: out, env: { VERCEL_ENV: 'production' } }); } catch (e) { refused = e; }
    if (refused) {
      assert.match(refused.message, /admin code/);
      assert.equal(readdirSync(out).length, 0, 'nothing is written when the build is refused');
    } else {
      for (const p of ['admin', 'api', 'admin-products.html']) assert.equal(existsSync(join(out, p)), false, p);
    }
    build({ outDir: out, env: { VERCEL_ENV: 'preview' } });
    assert.ok(existsSync(join(out, 'index.html')));
  } finally { rmSync(out, { recursive: true, force: true }); }
});

// Owner, 2026-11-16: /marketing-kit/* (the leads tracker, WhatsApp scripts, notes for Claude) was downloadable on the
// live site. Internal material never reaches dist/ — the folder by name, and working documents by extension anywhere.
test('internal material is never published: marketing-kit/ and every .md/.csv/spreadsheet/document', () => {
  for (const p of ['marketing-kit/04-LEADS_TRACKER.csv', 'marketing-kit/06-FLYER.html', 'marketing-kit/ATTARIX-FOR-CLAUDE.md',
    'MARKETING_PLAN.md', 'images/notes.md', 'brand/list.CSV', 'x/leads.xlsx', 'a/b/report.docx', 'deep/marketing-kit/a.html']) {
    assert.equal(isInternalFile(p), true, p);
  }
  for (const p of ['index.html', 'latest-update.json', 'sitemap.xml', 'robots.txt', 'videos/6-hr.mp4', 'images/sale-screen.jpg', 'site.js']) {
    assert.equal(isInternalFile(p), false, p);
  }
  const out = mkdtempSync(join(tmpdir(), 'site-internal-'));
  try {
    const { files } = build({ outDir: out, env: {} });
    const leaked = files.filter((f) => isInternalFile(f));
    assert.deepEqual(leaked, [], 'nothing internal in the file list');
    assert.equal(existsSync(join(out, 'marketing-kit')), false, 'no marketing-kit/ in the output');
    const walkOut = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walkOut(join(d, n)) : [join(d, n)]));
    const bad = walkOut(out).filter((f) => /\.(md|csv|tsv|xlsx?|docx?)$/i.test(f));
    assert.deepEqual(bad, [], 'no working documents anywhere in the output');
    assert.ok(existsSync(join(out, 'latest-update.json')), 'the signed update file still ships');
  } finally { rmSync(out, { recursive: true, force: true }); }
});
