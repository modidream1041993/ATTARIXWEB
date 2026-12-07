// The site build (Vercel runs it: vercel.json "buildCommand"). No dependencies.
//
//     node site-build/build.mjs            # → dist/
//
// 1. Reads content/site.json and validates it against site-build/lib/schema.mjs — a bad or incomplete file FAILS
//    the build (non-zero exit, every problem named); nothing half-filled is ever deployed.
// 2. Copies the site into dist/ byte for byte (latest-update.json is SIGNED and must stay exactly as it is), leaving
//    out what is not the site: content/, site-build/, api/, docs/, test/, scripts/, node_modules/, dist/, git files,
//    the package files, vercel.json, .vercelignore, MARKETING_PLAN.md.
// 3. Renders the TEMPLATES below (the site's own pages, carrying {{placeholders}}) with the content, every value
//    HTML-escaped (site-build/lib/template.mjs), and refuses a page that would still hold a placeholder.
// 4. On PRODUCTION (Vercel's VERCEL_ENV, or Cloudflare Workers Builds on main — see isProduction) it refuses, before writing anything, a tree that carries admin code: the
//    panel never runs on the public site (owner, 2026-10-19). Vercel deploys api/ as functions whatever the output
//    folder holds, so leaving it out of dist/ would not be enough — the build itself fails instead.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from './lib/template.mjs';
import { assertValidContent } from './lib/schema.mjs';
import { renderActivities, writeActivities } from './activities.mjs';
import { readManual, renderGuide } from './guide.mjs';
import { injectMenu, isMenuPage, menuItems, urlPathOf } from './menu.mjs';
import { lastCommitDate, withLastmods } from './sitemap.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Files rendered from content. Everything else is copied unchanged.
export const TEMPLATES = [
  'index.html', 'download.html', 'about.html', 'products.html', 'product.html', 'whats-new.html',
  'site.js', '404.html', 'privacy.html', 'terms.html',
];

// Top-level names that are not part of the public site.
const EXCLUDE_TOP = new Set([
  'content', 'site-build', 'api', 'docs', 'test', 'scripts', 'node_modules', 'dist', 'test-results',
  'package.json', 'package-lock.json', 'vercel.json', '.vercelignore', 'MARKETING_PLAN.md', '.vercel',
  'wrangler.jsonc', '.wrangler', 'worker',
  // Internal sales material (owner, 2026-11-16): the leads tracker, WhatsApp scripts, notes for Claude. Never public.
  'marketing-kit',
]);

// Working documents are never part of the site, wherever they sit: notes, spreadsheets, exports. A page links to
// .html/.js/.css/images/video/json/xml/txt — never to one of these. Checked per FILE, so a new folder cannot leak them.
const INTERNAL_EXT = /\.(md|markdown|csv|tsv|xlsx?|ods|docx?|odt|log|env)$/i;
export const isInternalFile = (rel) => INTERNAL_EXT.test(rel) || rel.split('/').includes('marketing-kit');

// Is this the PUBLIC site's build? Vercel (until 2026-11-16) says so with VERCEL_ENV; Cloudflare Workers Builds (since)
// with WORKERS_CI and the branch it builds — only main is the public site there.
export const isProduction = (env) =>
  env.VERCEL_ENV === 'production' || (env.WORKERS_CI === '1' && env.WORKERS_CI_BRANCH === 'main');
const excluded = (top) => EXCLUDE_TOP.has(top) || top.startsWith('.git');

// Top-level names that are admin code: the new panel (admin/, api/) and site/admin's copy of the old token panel.
// The OLD token panel at its live path (admin.html → /admin) is NOT here yet: the owner keeps it on the live site until
// he has tested the new panel (2026-10-19). Its removal is one separate, final commit that deletes admin.html AND adds
// it to this list (branch site/public-drop-old-panel).
const ADMIN_TOP = ['admin', 'admin-products.html', 'api'];
export const productionProblems = (topNames) => ADMIN_TOP.filter((n) => topNames.includes(n));

const groupThousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const price = (n) => (n === null ? '' : groupThousands(n));

// The content as the templates read it: prices formatted, the hero cards split around the mark, plan buttons resolved.
export function buildView(content) {
  const cards = content.hero.cards;
  const half = Math.ceil(cards.length / 2);
  let waIdUsed = false;
  const items = content.plans.items.map((p) => {
    const wa = p.button.action === 'whatsapp';
    const id = wa && !waIdUsed ? 'bizWa' : '';
    if (wa) waIdUsed = true;
    return {
      ...p,
      monthly: price(p.monthly), monthlyWas: price(p.monthlyWas), yearly: price(p.yearly), yearlyWas: price(p.yearlyWas),
      waNote: p.waNote ?? '',
      btnWhatsapp: wa,
      btnId: id,
      btnClass: `btn ${p.highlight ? 'btn-cta' : 'btn-ghost'}${wa ? ' btn-wa' : ''}`,
    };
  });
  const h = content.plans.hrAddon;
  return {
    ...content,
    hero: { ...content.hero, cardsBefore: cards.slice(0, half), cardsAfter: cards.slice(half) },
    plans: {
      ...content.plans,
      items,
      hrAddon: { ...h, monthly: price(h.monthly), monthlyWas: price(h.monthlyWas), yearly: price(h.yearly), yearlyWas: price(h.yearlyWas) },
    },
  };
}

export function renderPage(templateText, content, file, { validate = true } = {}) {
  if (validate) assertValidContent(content);
  const out = render(templateText, buildView(content), file);
  if (/\{\{/.test(out)) throw new Error(`${file}: a placeholder survived the build`);
  return out;
}

function walk(dir, base, out) {
  for (const name of readdirSync(dir)) {
    const abs = join(dir, name);
    const rel = relative(base, abs).split(sep).join('/');
    if (dir === base && excluded(name)) continue;
    if (statSync(abs).isDirectory()) walk(abs, base, out);
    else if (!isInternalFile(rel)) out.push(rel);
  }
  return out;
}

export function build({ root = ROOT, outDir = join(root, 'dist'), content, env = process.env } = {}) {
  if (isProduction(env)) {
    const problems = productionProblems(readdirSync(root));
    if (problems.length) throw new Error(`production build refused: admin code must never reach the public site — remove ${problems.join(', ')} from this branch`);
  }
  const c = content ?? JSON.parse(readFileSync(join(root, 'content', 'site.json'), 'utf8'));
  assertValidContent(c);
  const files = walk(root, root, []);
  for (const t of TEMPLATES) if (!files.includes(t)) throw new Error(`template missing: ${t}`);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const rel of files) {
    const dest = join(outDir, rel);
    mkdirSync(dirname(dest), { recursive: true });
    if (TEMPLATES.includes(rel)) writeFileSync(dest, renderPage(readFileSync(join(root, rel), 'utf8'), c, rel, { validate: false }));
    else copyFileSync(join(root, rel), dest);
  }
  // The activity pages (/activities and /activities/<slug>): rendered from content/activities.json + site.json.
  const activities = renderActivities({ root, view: buildView(c), site: c });
  for (const a of activities) if (files.includes(a.path)) throw new Error(`${a.path}: a source file would be overwritten by an activity page`);
  writeActivities(outDir, activities);
  // The user guide (/ATTARIX-GUIDE and /guide/<chapter>): the app's built-in manual, from content/manual (site-build/guide.mjs).
  const guide = renderGuide({ root, view: buildView(c) });
  for (const g of guide) if (files.includes(g.path)) throw new Error(`${g.path}: a source file would be overwritten by a guide page`);
  writeActivities(outDir, guide);
  // The site menu (site-build/menu.mjs): every public page gets the ☰ drawer listing every public page.
  const items = menuItems(JSON.parse(readFileSync(join(root, 'content', 'activities.json'), 'utf8')).pages, readManual(root).chapters);
  const menued = [];
  for (const rel of walk(outDir, outDir, []).filter(isMenuPage)) {
    const p = join(outDir, rel);
    writeFileSync(p, injectMenu(readFileSync(p, 'utf8'), items, urlPathOf(rel), rel));
    menued.push(rel);
  }
  // sitemap.xml: the URL list as kept in the repo, each <lastmod> from git (site-build/sitemap.mjs).
  const generated = [];
  if (files.includes('sitemap.xml')) {
    const sm = readFileSync(join(root, 'sitemap.xml'), 'utf8');
    writeFileSync(join(outDir, 'sitemap.xml'), withLastmods(sm, TEMPLATES, (f) => lastCommitDate(root, f)));
    generated.push('sitemap.xml');
  }
  return { outDir, files, activities: activities.map((a) => a.path), guide: guide.map((g) => g.path), generated, menued };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { outDir, files } = build();
    console.log(`site build: ${files.length} files + the activity pages → ${relative(ROOT, outDir)}/ (${TEMPLATES.length} rendered from content/site.json)`);
    if (!existsSync(join(outDir, 'index.html'))) throw new Error('no index.html in the output');
  } catch (e) {
    console.error(`site build FAILED:\n${e.message}`);
    process.exit(1);
  }
}
