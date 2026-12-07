// sitemap.xml's <lastmod> written by the build (audit #7, owner 2026-11-26): for every URL, the date of the last
// commit that changed one of its SOURCES (the page itself, plus the content and templates it is rendered from).
// The URL list stays hand-kept in sitemap.xml; only the dates are computed. Where git cannot answer (no git, a file
// never committed), the date already in the file is kept — never today's date, which would claim a change that
// did not happen. (Cloudflare's build may clone shallowly: then every date is at worst the last commit's — never
// earlier than the true one.)
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { guideSourcesFor } from './guide.mjs';

const ACTIVITY_SOURCES = ['content/activities.json', 'content/site.json', 'site-build/activities.mjs', 'index.html'];

/** The repo files a sitemap URL is built from. `templates` = the build's TEMPLATES (they also read content/site.json). */
export function sourcesFor(urlPath, templates) {
  const p = urlPath.replace(/\/+$/, '') || '/';
  if (p === '/activities') return [...ACTIVITY_SOURCES, 'site-build/activities-hub.template.html'];
  if (p.startsWith('/activities/')) return [...ACTIVITY_SOURCES, 'site-build/activity.template.html'];
  const guide = guideSourcesFor(p);
  if (guide) return guide;
  const file = p === '/' ? 'index.html' : `${p.slice(1)}.html`;
  return templates.includes(file) ? [file, 'content/site.json'] : [file];
}

/** ISO date of the last commit touching any of `files`, or null. */
export function lastCommitDate(root, files) {
  const present = files.filter((f) => existsSync(join(root, f)));
  if (!present.length) return null;
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cI', '--', ...present], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return /^\d{4}-\d{2}-\d{2}T/.test(out) ? out : null;
  } catch {
    return null;
  }
}

/** The sitemap with every <lastmod> recomputed; `dateOf(files)` is injectable for tests. */
export function withLastmods(xml, templates, dateOf) {
  return xml.replace(/(<loc>https:\/\/attarix\.net([^<]*)<\/loc>\s*<lastmod>)([^<]*)(<\/lastmod>)/g, (all, open, path, old, close) => {
    const d = dateOf(sourcesFor(path || '/', templates));
    return `${open}${d ?? old}${close}`;
  });
}
