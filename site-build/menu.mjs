// The site menu (owner, 2026-12-01): a ☰ button on EVERY public page opens a side drawer from the right that lists
// every public page, so any page is one tap from any other. One list, here; the build injects it into each public
// HTML file of the output. Every injected piece sits between <!--@menu--> and <!--/@menu-->, so a page is always its
// source plus the menu and nothing else (stripMenu gives the source back byte for byte — madgenius.html is the
// owner's own file, test/madgenius.test.mjs).
//
// Behaviour lives in /menu.js, looks in /menu.css: no framework, no library, two small cached files.

export const MARK = '<!--@menu-->';
export const END = '<!--/@menu-->';

/** Is this output file a page for visitors? (admin, search-console verification files and the like are not.) */
export function isMenuPage(rel) {
  if (!rel.endsWith('.html')) return false;
  if (rel === 'admin.html' || rel.startsWith('admin/') || rel === 'admin-products.html') return false;
  if (/^google[0-9a-f]+\.html$/.test(rel)) return false;
  return true;
}

/** The URL path a visitor sees for an output file (Cloudflare auto-trailing-slash), or null for the 404 page. */
export function urlPathOf(rel) {
  if (rel === 'index.html') return '/';
  if (rel === '404.html') return null;
  return '/' + rel.replace(/\.html$/, '');
}

/** The menu: the site's own page names (header, footer, activity pages), in the order the owner gave. The guide's
 *  chapters (site 1.4.0) are a group under «دليل الاستخدام», as the activity pages are under «الأنشطة» — every
 *  public page one tap from any other. */
export function menuItems(activityPages, guideChapters = []) {
  return [
    { href: '/', text: 'الرئيسية' },
    { href: '/activities', text: 'الأنشطة', groupLabel: 'صفحات الأنشطة', children: activityPages.map((p) => ({ href: `/activities/${p.slug}`, text: p.name })) },
    { href: '/#plans', text: 'الأسعار' },
    { href: '/download', text: 'تحميل البرنامج' },
    { href: '/whats-new', text: 'ما الجديد' },
    { href: '/#android', text: 'على الموبايل (متاح للتجربة)' },
    { href: '/products', text: 'المنتجات' },
    { href: '/ATTARIX-GUIDE', text: 'دليل الاستخدام', ...(guideChapters.length ? { groupLabel: 'فصول الدليل', children: guideChapters.map((c) => ({ href: `/guide/${c.slug}`, text: c.name })) } : {}) },
    { href: '/about', text: 'عنّا' },
    { href: '/madgenius', text: 'Mad Genius', ltr: true },
    { href: '/privacy', text: 'الخصوصية', divider: true },
    { href: '/terms', text: 'الشروط' },
  ];
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The arrow of a collapsible group: a chevron that menu.css turns over when the group is open.
const CHEVRON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function li(item, current) {
  const cur = item.href === current ? ' aria-current="page"' : '';
  const text = item.ltr ? `<span dir="ltr">${esc(item.text)}</span>` : esc(item.text);
  const link = `<a href="${esc(item.href)}"${cur}>${text}</a>`;
  if (!item.children) return `<li${item.divider ? ' class="sm-div"' : ''}>${link}</li>`;
  // A collapsible group (owner, 2026-12-01: «الأنشطة»): the word is still a link to the group's page; the arrow
  // button alone opens and closes the list. Closed by default; open when the current page is one of its children.
  const open = item.children.some((c) => c.href === current);
  const id = `smGrp-${item.href.replace(/[^a-z0-9]+/gi, '')}`;
  return `<li class="sm-grp${open ? ' open' : ''}"><div class="sm-row">${link}`
    + `<button type="button" class="sm-tog" aria-expanded="${open}" aria-controls="${id}" aria-label="${esc(item.groupLabel)}">${CHEVRON}</button></div>`
    + `<div class="sm-sub" id="${id}"><ul>${item.children.map((c) => li(c, current)).join('')}</ul></div></li>`;
}

/** The drawer (closed: `hidden`) and its script, for the page at `current` (a URL path, or null). */
export function drawerHtml(items, current) {
  return `${MARK}<div class="sm" id="siteMenu" dir="rtl" hidden><div class="sm-backdrop"></div>`
    + `<div class="sm-panel" role="dialog" aria-modal="true" aria-labelledby="smTitle">`
    + `<div class="sm-head"><b id="smTitle">القائمة</b><button type="button" class="sm-close" aria-label="إغلاق القائمة">✕</button></div>`
    + `<nav class="sm-nav" aria-label="كل صفحات الموقع"><ul>${items.map((i) => li(i, current)).join('')}</ul></nav>`
    + `</div></div><script src="/menu.js" defer></script>${END}`;
}

const BUTTON = (cls) => `${MARK}<button type="button" class="sm-btn${cls}" id="menuBtn" aria-label="القائمة" aria-expanded="false">☰</button>${END}`;

/** The page with the menu injected. A page that already has the header's ☰ (id="menuBtn") keeps it; a page with a
 *  header but no ☰ gets one at the start of its nav row; a page with no header gets a floating one. */
export function injectMenu(html, items, current, file = 'page') {
  if (html.includes(MARK)) throw new Error(`${file}: the menu is already in it`);
  const once = (needle) => { if (html.split(needle).length !== 2) throw new Error(`${file}: expected exactly one ${needle}`); };
  once('</head>');
  once('</body>');
  let out = html.replace('</head>', () => `${MARK}<link rel="stylesheet" href="/menu.css">${END}</head>`);
  if (!out.includes('id="menuBtn"')) {
    const nav = /(<header[^>]*>\s*<div class="wrap nav">)/;
    if (nav.test(out)) out = out.replace(nav, (m) => m + BUTTON(''));
    else out = out.replace(/(<body[^>]*>)/, (m) => m + BUTTON(' sm-float'));
    if (!out.includes('id="menuBtn"')) throw new Error(`${file}: no place for the menu button`);
  }
  return out.replace('</body>', () => drawerHtml(items, current) + '</body>');
}

/** The page without the menu: exactly its source. */
export function stripMenu(html) {
  return html.replace(/<!--@menu-->[\s\S]*?<!--\/@menu-->/g, '');
}
