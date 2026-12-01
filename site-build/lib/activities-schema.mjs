// The shape of content/activities.json — the activity pages (صفحات الأنشطة). Strict, like schema.mjs: a missing
// field, an unknown key, a wrong type, a duplicate slug or an icon the sprite does not hold FAILS the build, every
// problem named. Kept apart from site.json so the content panel's schema for that file is untouched.
//
// v2 (owner, 2026-12-01): each page is hero → 3–5 problems with the feature that solves each → 3–4 steps
// («إزاي بيشتغل في محلك») → ONE recommended package (its price read from site.json) → 4–6 questions, one of them
// about working without internet.

export const SLUG = /^[a-z][a-z0-9-]*$/;
// No badge (every edition has it), «تاجر» (the app's FEATURES map says «تاجر» and up), or «أعمال» (several devices).
export const EDITIONS = ['', 'تاجر', 'أعمال'];
// The package a page recommends: a plan name in site.json.
export const PLANS = ['كاشير', 'تاجر', 'أعمال'];

const str = (v) => typeof v === 'string' && v.trim() !== '';

function keys(obj, allowed, where, problems) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    problems.push(`${where}: must be an object`);
    return false;
  }
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) problems.push(`${where}.${k}: unknown key`);
  for (const k of allowed) if (!(k in obj)) problems.push(`${where}.${k}: missing`);
  return true;
}

function strings(obj, names, where, problems) {
  for (const n of names) if (n in obj && !str(obj[n])) problems.push(`${where}.${n}: must be a non-empty string`);
}

function list(v, where, problems, { min = 1, max = Infinity } = {}) {
  if (!Array.isArray(v)) {
    problems.push(`${where}: must be a list`);
    return [];
  }
  if (v.length < min || v.length > max) problems.push(`${where}: ${v.length} items, expected ${min}–${max === Infinity ? 'any' : max}`);
  return v;
}

/** Every problem with the file, as text. `icons` = the ids the page sprite holds. */
export function activitiesProblems(c, icons) {
  const problems = [];
  const icon = (v, where) => {
    if (!str(v)) problems.push(`${where}: must be a non-empty string`);
    else if (!icons.includes(v)) problems.push(`${where}: no icon «${v}» in the sprite`);
  };
  if (!keys(c, ['version', 'hub', 'cta', 'offline', 'pages'], 'activities', problems)) return problems;
  if (c.version !== 2) problems.push('activities.version: must be 2');
  if (keys(c.hub, ['title', 'description', 'h1', 'sub'], 'hub', problems)) strings(c.hub, ['title', 'description', 'h1', 'sub'], 'hub', problems);
  const CTA = ['trial', 'whatsapp', 'header', 'offline', 'endTitle', 'endSub'];
  if (keys(c.cta, CTA, 'cta', problems)) strings(c.cta, CTA, 'cta', problems);
  if (keys(c.offline, ['title', 'sub', 'points'], 'offline', problems)) {
    strings(c.offline, ['title', 'sub'], 'offline', problems);
    list(c.offline.points, 'offline.points', problems, { min: 2, max: 6 }).forEach((p, i) => {
      if (keys(p, ['icon', 'text'], `offline.points[${i}]`, problems)) {
        icon(p.icon, `offline.points[${i}].icon`);
        strings(p, ['text'], `offline.points[${i}]`, problems);
      }
    });
  }
  const seen = new Set();
  list(c.pages, 'pages', problems).forEach((p, i) => {
    const at = `pages[${i}]`;
    const PAGE = ['slug', 'name', 'waName', 'icon', 'tile', 'title', 'description', 'question', 'answer', 'problems', 'steps', 'plan', 'planWhy', 'reel', 'faq'];
    if (!keys(p, PAGE, at, problems)) return;
    strings(p, ['slug', 'name', 'waName', 'tile', 'title', 'description', 'question', 'answer', 'planWhy'], at, problems);
    if (str(p.slug)) {
      if (!SLUG.test(p.slug)) problems.push(`${at}.slug: «${p.slug}» is not a lowercase slug`);
      if (seen.has(p.slug)) problems.push(`${at}.slug: «${p.slug}» is used twice`);
      seen.add(p.slug);
    }
    icon(p.icon, `${at}.icon`);
    list(p.problems, `${at}.problems`, problems, { min: 3, max: 5 }).forEach((f, j) => {
      const fat = `${at}.problems[${j}]`;
      if (!keys(f, ['icon', 'pain', 'title', 'text', 'edition'], fat, problems)) return;
      icon(f.icon, `${fat}.icon`);
      strings(f, ['pain', 'title', 'text'], fat, problems);
      if (!EDITIONS.includes(f.edition)) problems.push(`${fat}.edition: must be "", «تاجر» or «أعمال»`);
    });
    list(p.steps, `${at}.steps`, problems, { min: 3, max: 4 }).forEach((s, j) => {
      if (!str(s)) problems.push(`${at}.steps[${j}]: must be a non-empty string`);
    });
    if (!PLANS.includes(p.plan)) problems.push(`${at}.plan: must be one of ${PLANS.join(' / ')}`);
    if (p.reel !== null && keys(p.reel, ['src', 'poster', 'caption', 'label'], `${at}.reel`, problems)) {
      strings(p.reel, ['src', 'poster', 'caption', 'label'], `${at}.reel`, problems);
      for (const k of ['src', 'poster']) if (str(p.reel[k]) && !p.reel[k].startsWith('/')) problems.push(`${at}.reel.${k}: must be an absolute path`);
    }
    const faq = list(p.faq, `${at}.faq`, problems, { min: 4, max: 6 });
    faq.forEach((f, j) => {
      if (keys(f, ['q', 'a'], `${at}.faq[${j}]`, problems)) strings(f, ['q', 'a'], `${at}.faq[${j}]`, problems);
    });
    if (faq.length && !faq.some((f) => f && /من غير نت/.test(f.q))) problems.push(`${at}.faq: no question about working without internet («من غير نت»)`);
  });
  return problems;
}

export function assertValidActivities(c, icons) {
  const problems = activitiesProblems(c, icons);
  if (problems.length) throw new Error(`content/activities.json is not valid:\n  - ${problems.join('\n  - ')}`);
}
