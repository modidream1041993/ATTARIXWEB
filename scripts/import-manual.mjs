// Copies the app's built-in manual (accounting-app docs/manual) at a RELEASE TAG into content/manual/, which the site
// build renders as the user guide: /ATTARIX-GUIDE (the index) and /guide/<chapter> (site 1.4.0, owner 2026-12-07).
//
//     node scripts/import-manual.mjs ../accounting-app v3.2.1
//
// The guide says what the program's own «؟» manual says, nothing else: the chapters are copied byte for byte from the
// tag (never from a working tree, which may hold edits no release carries), and content/manual/source.json records
// the tag and its commit. A file starting with `_` is the developer's own notes — the app never ships it, and neither
// does the site. Run it after each app release, with the new tag; then `npm run build` and `npm test`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'content', 'manual');
const [appRepo, tag] = process.argv.slice(2);
if (!appRepo || !tag || !/^v\d+\.\d+\.\d+$/.test(tag)) {
  console.error('usage: node scripts/import-manual.mjs <accounting-app repo> <release tag, e.g. v3.2.1>');
  process.exit(1);
}

const git = (args, enc = 'utf8') => execFileSync('git', args, { cwd: appRepo, encoding: enc, maxBuffer: 64 * 1024 * 1024 });
const commit = git(['rev-parse', `${tag}^{commit}`]).trim();
const date = git(['log', '-1', '--format=%cs', commit]).trim();
// -z: names as they are (Arabic file names are not quoted or escaped).
const files = git(['ls-tree', '-z', '--name-only', `${commit}:docs/manual`]).split('\0').filter(Boolean);
const chapters = files.filter((f) => f.endsWith('.md') && !f.startsWith('_'));
if (!chapters.length) throw new Error(`${tag}: no chapters in docs/manual`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const f of chapters) writeFileSync(join(OUT, f), git(['show', `${commit}:docs/manual/${f}`], 'buffer'));
writeFileSync(join(OUT, 'source.json'), `${JSON.stringify({ tag, commit, date, files: chapters.length }, null, 2)}\n`);
const left = files.filter((f) => !chapters.includes(f));
console.log(`content/manual: ${chapters.length} chapters from ${tag} (${commit.slice(0, 7)}, ${date})${left.length ? ` — left out: ${left.join(', ')}` : ''}`);
console.log(`now: ${readdirSync(OUT).length} files`);
