// The activity pages (صفحات الأنشطة, owner 2026-11-26): /activities and /activities/<slug>, rendered from
// content/activities.json with the prices, contact and buttons of content/site.json — one source for every number.
//
//   dist/activities.html              → https://attarix.net/activities        (Cloudflare: auto-trailing-slash)
//   dist/activities/<slug>.html       → https://attarix.net/activities/<slug>
//
// Two blocks are put in RAW after rendering, never from content: the icon sprite (taken from index.html, so the
// pages draw exactly the home page's icons) and the JSON-LD (built here with JSON.stringify, `<` escaped).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { render } from './lib/template.mjs';
import { assertValidActivities } from './lib/activities-schema.mjs';

export const SITE_URL = 'https://attarix.net';
export const HUB_PATH = '/activities';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/sale-screen.jpg`;

/** The home page's icon sprite, whole — and the ids it holds. */
export function readSprite(indexHtml) {
  const m = /<svg width="0" height="0" style="position:absolute" aria-hidden="true">[\s\S]*?<\/svg>/.exec(indexHtml);
  if (!m) throw new Error('index.html: the icon sprite was not found');
  if (/\{\{/.test(m[0])) throw new Error('index.html: the icon sprite holds a placeholder');
  const ids = [...m[0].matchAll(/<symbol[^>]*\bid="([^"]+)"/g)].map((x) => x[1]);
  return { sprite: m[0], ids };
}

/** The download link of an activity page: the page's own utm_* (owner, 2026-12-01). utm.js swaps them for the
 *  visitor's own when the visitor arrived with any, so an ad's attribution is never overwritten. */
export function downloadHref(campaign) {
  return `/download?utm_source=site&utm_medium=activity_page&utm_campaign=${campaign}`;
}

/** The badge under a problem's feature, from its edition. */
export function badgeOf(edition) {
  return { '': '', 'تاجر': 'في باقة تاجر وأعلى', 'أعمال': 'في باقة أعمال' }[edition];
}

/** «… جاي من الموقع …» from site.json, naming the page the visitor came from (owner, 2026-11-26: option a). */
export function waMessageFor(baseMessage, pageName) {
  const at = 'جاي من الموقع';
  if (!baseMessage.includes(at)) throw new Error(`contact.waMessage no longer says «${at}»: the activity pages cannot name themselves in it`);
  return baseMessage.replace(at, `جاي من صفحة «${pageName}» في الموقع`);
}

const ld = (obj) => `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2).replace(/</g, '\\u003c')}\n</script>`;

/** The offer, from site.json's priced plans only (a plan with no price is left out, never invented). */
export function offerOf(site) {
  const priced = site.plans.items.filter((p) => typeof p.monthly === 'number');
  const monthly = priced.map((p) => p.monthly);
  return {
    '@type': 'AggregateOffer',
    priceCurrency: 'EGP',
    lowPrice: String(Math.min(...monthly)),
    highPrice: String(Math.max(...monthly)),
    offerCount: String(priced.length),
    availability: 'https://schema.org/InStock',
  };
}

export function jsonLdFor(site, { url, name, description, faq = null }) {
  const app = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name,
    url,
    description,
    operatingSystem: 'Windows',
    applicationCategory: 'BusinessApplication',
    inLanguage: 'ar',
    author: { '@type': 'Organization', name: 'Mad Genius', url: `${SITE_URL}/madgenius` },
    offers: offerOf(site),
  };
  const blocks = [ld(app)];
  if (faq) {
    blocks.push(ld({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    }));
  }
  return blocks.join('\n');
}

function finish(html, file, { sprite, jsonLd }) {
  if (/\{\{/.test(html)) throw new Error(`${file}: a placeholder survived the build`);
  for (const marker of ['<!--@SPRITE-->', '<!--@LDJSON-->']) {
    if (html.split(marker).length !== 2) throw new Error(`${file}: ${marker} must appear exactly once`);
  }
  return html.replace('<!--@SPRITE-->', () => sprite).replace('<!--@LDJSON-->', () => jsonLd);
}

/** Every activity page as { path (in dist), html }. `view` is site.json's buildView. */
export function renderActivities({ root, view, site }) {
  const acts = JSON.parse(readFileSync(join(root, 'content', 'activities.json'), 'utf8'));
  const { sprite, ids } = readSprite(readFileSync(join(root, 'index.html'), 'utf8'));
  assertValidActivities(acts, ids);
  const pageTpl = readFileSync(join(root, 'site-build', 'activity.template.html'), 'utf8');
  const hubTpl = readFileSync(join(root, 'site-build', 'activities-hub.template.html'), 'utf8');
  const out = [];

  const hubUrl = `${SITE_URL}${HUB_PATH}`;
  const hub = { ...acts.hub, url: hubUrl, waMsg: waMessageFor(site.contact.waMessage, 'الأنشطة'), dl: downloadHref('activities') };
  const hubHtml = render(hubTpl, { ...view, hub, cta: acts.cta, offline: acts.offline, pages: acts.pages }, 'activities-hub.template.html');
  out.push({
    path: 'activities.html',
    html: finish(hubHtml, 'activities.html', { sprite, jsonLd: jsonLdFor(site, { url: hubUrl, name: 'ATTARIX', description: acts.hub.description }) }),
  });

  for (const p of acts.pages) {
    const url = `${SITE_URL}${HUB_PATH}/${p.slug}`;
    // The recommended package is site.json's own plan, as the prices section renders it — never a typed price.
    const rec = view.plans.items.find((x) => x.name === p.plan);
    if (!rec) throw new Error(`activities.json: ${p.slug} recommends «${p.plan}», which content/site.json has no plan for`);
    const page = {
      ...p,
      url,
      dl: downloadHref(p.slug),
      waMsg: waMessageFor(site.contact.waMessage, p.waName),
      ogImage: p.reel ? `${SITE_URL}${p.reel.poster}` : DEFAULT_OG_IMAGE,
      problems: p.problems.map((x) => ({ ...x, badge: badgeOf(x.edition) })),
      // the offline line (owner, 2026-12-01) is its own line under the answer, so the trust row drops its own
      trust: site.hero.trust.filter((t) => !/من غير نت/.test(t)),
      rec,
    };
    const others = acts.pages.filter((o) => o.slug !== p.slug).map((o) => ({ slug: o.slug, name: o.name }));
    const html = render(pageTpl, { ...view, page, cta: acts.cta, others }, `activity:${p.slug}`);
    out.push({
      path: `activities/${p.slug}.html`,
      html: finish(html, `activities/${p.slug}.html`, {
        sprite,
        jsonLd: jsonLdFor(site, { url, name: `ATTARIX — ${p.name}`, description: p.description, faq: p.faq }),
      }),
    });
  }
  return out;
}

export function writeActivities(outDir, pages) {
  for (const { path, html } of pages) {
    const dest = join(outDir, ...path.split('/'));
    mkdirSync(join(dest, '..'), { recursive: true });
    writeFileSync(dest, html);
  }
}
