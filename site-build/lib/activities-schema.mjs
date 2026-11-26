// The shape of content/activities.json — the activity pages (صفحات الأنشطة). Strict, like schema.mjs: a missing
// field, an unknown key, a wrong type, a duplicate slug or an icon the sprite does not hold FAILS the build, every
// problem named. Kept apart from site.json so the content panel's schema for that file is untouched.

export const SLUG = /^[a-z][a-z0-9-]*$/;
// Only two values: no badge (every edition has it), or «تاجر» (the app's FEATURES map says «تاجر» and up).
export const EDITIONS = ['', 'تاجر'];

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
  if (!keys(c, ['version', 'hub', 'offline', 'pages'], 'activities', problems)) return problems;
  if (c.version !== 1) problems.push('activities.version: must be 1');
  if (keys(c.hub, ['title', 'description', 'h1', 'sub'], 'hub', problems)) strings(c.hub, ['title', 'description', 'h1', 'sub'], 'hub', problems);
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
    if (!keys(p, ['slug', 'name', 'waName', 'icon', 'tile', 'title', 'description', 'question', 'answer', 'features', 'reel', 'faq'], at, problems)) return;
    strings(p, ['slug', 'name', 'waName', 'tile', 'title', 'description', 'question', 'answer'], at, problems);
    if (str(p.slug)) {
      if (!SLUG.test(p.slug)) problems.push(`${at}.slug: «${p.slug}» is not a lowercase slug`);
      if (seen.has(p.slug)) problems.push(`${at}.slug: «${p.slug}» is used twice`);
      seen.add(p.slug);
    }
    icon(p.icon, `${at}.icon`);
    list(p.features, `${at}.features`, problems, { min: 4, max: 6 }).forEach((f, j) => {
      const fat = `${at}.features[${j}]`;
      if (!keys(f, ['icon', 'title', 'text', 'edition'], fat, problems)) return;
      icon(f.icon, `${fat}.icon`);
      strings(f, ['title', 'text'], fat, problems);
      if (!EDITIONS.includes(f.edition)) problems.push(`${fat}.edition: must be "" or «تاجر»`);
    });
    if (p.reel !== null && keys(p.reel, ['src', 'poster', 'caption', 'label'], `${at}.reel`, problems)) {
      strings(p.reel, ['src', 'poster', 'caption', 'label'], `${at}.reel`, problems);
      for (const k of ['src', 'poster']) if (str(p.reel[k]) && !p.reel[k].startsWith('/')) problems.push(`${at}.reel.${k}: must be an absolute path`);
    }
    list(p.faq, `${at}.faq`, problems, { min: 4, max: 5 }).forEach((f, j) => {
      if (keys(f, ['q', 'a'], `${at}.faq[${j}]`, problems)) strings(f, ['q', 'a'], `${at}.faq[${j}]`, problems);
    });
  });
  return problems;
}

export function assertValidActivities(c, icons) {
  const problems = activitiesProblems(c, icons);
  if (problems.length) throw new Error(`content/activities.json is not valid:\n  - ${problems.join('\n  - ')}`);
}
