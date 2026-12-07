// The user guide (site 1.4.0, owner 2026-12-07): the app's own built-in manual, rendered as the site's guide.
//
//   content/manual/*.md            the manual at an app release tag (scripts/import-manual.mjs), source.json = which
//   dist/ATTARIX-GUIDE.html        → https://attarix.net/ATTARIX-GUIDE   the index (the manual's own «الفهرس»)
//   dist/guide/<slug>.html         → https://attarix.net/guide/<slug>    one page per chapter
//
// Nothing is written here: every sentence comes from the manual. The reader follows the app's markdownLite
// (src/core/markdownLite.ts — what «؟» shows) and adds only what that one drops: a fenced block is kept as a block,
// a list item indented under another is its sub-list, consecutive «>» lines are one note, *x* is emphasis. A
// [SCREENSHOT: …] line is a placeholder for an image the manual does not carry — dropped, as in the app.
// A file with no slug below, a link to a file that is not a page, or a page missing from the index FAILS the build.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { render } from './lib/template.mjs';

export const SITE_URL = 'https://attarix.net';
export const INDEX_FILE = '00-فهرس-الدليل.md';
export const INDEX_PATH = '/ATTARIX-GUIDE';

// The URL of every chapter: ASCII, so a link reads the same in every browser, chat and search result.
export const SLUGS = {
  'الفصل-01-نظرة-عامة.md': 'overview',
  'الفصل-02-تسجيل-الدخول.md': 'login',
  'الفصل-03-اول-عملية-بيع.md': 'first-sale',
  'الفصل-04-اختصارات-الكيبورد-والبحث.md': 'shortcuts-search',
  'الفصل-05-شاشة-البيع-بالتفصيل.md': 'sale-screen',
  'الفصل-06-المرتجعات-والالغاء.md': 'returns-cancel',
  'الفصل-07-وردية-الكاش.md': 'cash-shift',
  'الفصل-08-عروض-الاسعار-والمستندات.md': 'quotes-documents',
  'الفصل-09-الكوبونات-والخصومات.md': 'coupons-discounts',
  'الفصل-10-المنتجات-والاسعار.md': 'products-prices',
  'الفصل-11-الوحدات-والمتغيرات-والتشغيلات.md': 'units-variants-batches',
  'الفصل-12-السيريال-والضمان.md': 'serials-warranty',
  'الفصل-13-البحث-بالسيريال-والمطابقة.md': 'serial-search',
  'الفصل-14-المخازن-والجرد.md': 'warehouses-stocktake',
  'الفصل-15-العملاء.md': 'customers',
  'الفصل-16-الموردون-والمشتريات.md': 'suppliers-purchases',
  'الفصل-17-مساعد-الشراء-الذكي.md': 'purchase-assistant',
  'الفصل-18-الحسابات-وخزائن-الكاش.md': 'accounts-cash-boxes',
  'الفصل-19-المصاريف-والمتكررة.md': 'expenses',
  'الفصل-20-الشيكات-واوراق-القبض-والدفع.md': 'cheques-notes',
  'الفصل-21-المحاسبة-بالقيد-المزدوج.md': 'double-entry',
  'الفصل-22-التقارير-وتصدير-Excel.md': 'reports-excel',
  'الفصل-23-اللوحة-الرئيسية.md': 'dashboard',
  'الفصل-24-المستخدمون-والصلاحيات.md': 'users-permissions',
  'الفصل-25-سجل-الاحداث.md': 'event-log',
  'الفصل-26-بيانات-المحل-والاعدادات.md': 'shop-settings',
  'الفصل-27-النسخ-الاحتياطي-وحماية-البيانات.md': 'backup',
  'الفصل-28-التراجع-وتصحيح-الاخطاء.md': 'undo-corrections',
  'الفصل-29-الترخيص-والتفعيل.md': 'licence',
  'الفصل-30-دليل-الكاشير.md': 'cashier-guide',
  'الفصل-31-دليل-امين-المخزن.md': 'storekeeper-guide',
  'الفصل-32-دليل-المحاسب.md': 'accountant-guide',
  'الفصل-33-دليل-المالك-والمدير.md': 'owner-manager-guide',
  'الفصل-34-ليه-الارقام-دايما-صح.md': 'why-the-numbers-are-right',
  'الفصل-35-حل-المشاكل-والاسئلة.md': 'troubleshooting-faq',
  'الفصل-36-المصطلحات-ودليل-الشاشات.md': 'glossary-screens',
  'الفصل-37-زيارات-الفنيين.md': 'technician-visits',
  'دليل-البداية-السريعة.md': 'quick-start',
  'دليل-المالك.md': 'owner-summary',
  'دليل-الموظف.md': 'staff-summary',
  'المرجع-السريع.md': 'quick-reference',
  'كتيّب-حل-المشاكل.md': 'troubleshooting-table',
};

export const chapterPath = (slug) => `/guide/${slug}`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------- reading the markdown ----------

const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
const isSeparatorRow = (line) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line.trim());
const LIST_ITEM = /^(\s*)([-*]|\d+[.)])\s+(.*)$/;

/** A run of list lines → nested lists. Items deeper than the run's first indent belong to the item above them. */
function listTree(entries) {
  const base = entries[0].indent;
  const lists = [];
  for (const e of entries) {
    const ordered = /\d/.test(e.marker);
    const top = lists[lists.length - 1];
    if (e.indent > base && top && top.items.length) {
      top.items[top.items.length - 1].children.push(e);
      continue;
    }
    if (!top || top.ordered !== ordered) lists.push({ ordered, start: ordered ? parseInt(e.marker, 10) : 1, items: [] });
    lists[lists.length - 1].items.push({ text: e.text, children: [] });
  }
  for (const l of lists) for (const it of l.items) it.children = it.children.length ? listTree(it.children) : [];
  return lists;
}

/** The manual's markdown, read into blocks. */
export function parseBlocks(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
    paragraph = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flush(); continue; }
    if (/^\[SCREENSHOT:/i.test(t)) continue;
    if (t.startsWith('```')) {
      flush();
      const body = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].trim().startsWith('```')) body.push(lines[j]), j++;
      if (j >= lines.length) throw new Error(`an unclosed code fence at line ${i + 1}`);
      blocks.push({ type: 'pre', text: body.join('\n') });
      i = j;
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) { flush(); blocks.push({ type: 'heading', level: h[1].length, text: h[2].trim() }); continue; }
    if (/^(-{3,}|\*{3,})$/.test(t)) { flush(); blocks.push({ type: 'rule' }); continue; }
    if (t.startsWith('>')) {
      flush();
      const quote = [];
      let j = i;
      while (j < lines.length && lines[j].trim().startsWith('>')) quote.push(lines[j].trim().replace(/^>\s?/, '')), j++;
      blocks.push({ type: 'quote', lines: quote.filter((q) => q.trim() !== '') });
      i = j - 1;
      continue;
    }
    if (t.startsWith('|')) {
      flush();
      const header = cells(t);
      const rows = [];
      let j = i + 1;
      if (j < lines.length && isSeparatorRow(lines[j])) j++;
      while (j < lines.length && lines[j].trim().startsWith('|')) rows.push(cells(lines[j])), j++;
      blocks.push({ type: 'table', header, rows });
      i = j - 1;
      continue;
    }
    if (LIST_ITEM.test(line)) {
      flush();
      const entries = [];
      let j = i;
      for (let m; j < lines.length && (m = LIST_ITEM.exec(lines[j])); j++) {
        entries.push({ indent: m[1].replace(/\t/g, '    ').length, marker: m[2], text: m[3].trim() });
      }
      for (const l of listTree(entries)) blocks.push({ type: 'list', ...l });
      i = j - 1;
      continue;
    }
    paragraph.push(t);
  }
  flush();
  return blocks;
}

// ---------- writing HTML ----------

const INLINE = /(\*\*(.+?)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+\.md)\))|(\*([^*\s][^*]*?)\*)/g;

/** One line of text → HTML: **bold**, *emphasis*, `code`, [a chapter](file.md) → its page. Everything else escaped. */
export function inline(text, linkOf) {
  let out = '';
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out += esc(text.slice(last, m.index));
    if (m[2] !== undefined) out += `<b>${inline(m[2], linkOf)}</b>`;
    else if (m[4] !== undefined) out += `<code>${esc(m[4])}</code>`;
    else if (m[7] !== undefined) out += `<a href="${esc(linkOf(m[7]))}">${inline(m[6], linkOf)}</a>`;
    else out += `<em>${inline(m[9], linkOf)}</em>`;
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}

// Every text block carries dir="rtl" itself: a line that starts with a Latin word («ATTARIX …», «Excel …») stays a
// right-to-left line wherever its direction is decided on its own (test/rtl-latin-start.test.mjs).
function listHtml(l, linkOf) {
  const tag = l.ordered ? 'ol' : 'ul';
  const start = l.ordered && l.start !== 1 ? ` start="${l.start}"` : '';
  const items = l.items.map((it) => `<li dir="rtl">${inline(it.text, linkOf)}${it.children.map((c) => listHtml(c, linkOf)).join('')}</li>`);
  return `<${tag}${start}>\n${items.join('\n')}\n</${tag}>`;
}

export function blocksHtml(blocks, linkOf) {
  let n = 0;
  return blocks.map((b) => {
    switch (b.type) {
      case 'heading':
        if (b.level === 2) return `<h2 class="sec" id="s${++n}" dir="rtl">${inline(b.text, linkOf)}</h2>`;
        return `<h${b.level} dir="rtl">${inline(b.text, linkOf)}</h${b.level}>`;
      case 'paragraph': return `<p dir="rtl">${inline(b.text, linkOf)}</p>`;
      case 'pre': return `<pre dir="rtl">${esc(b.text)}</pre>`;
      case 'rule': return '<hr>';
      case 'quote': return `<blockquote class="tip" dir="rtl">${b.lines.map((q) => `<p dir="rtl">${inline(q, linkOf)}</p>`).join('')}</blockquote>`;
      case 'list': return listHtml(b, linkOf);
      case 'table': {
        const head = `<tr>${b.header.map((c) => `<th dir="rtl">${inline(c, linkOf)}</th>`).join('')}</tr>`;
        const rows = b.rows.map((r) => `<tr>${r.map((c) => `<td dir="rtl">${inline(c, linkOf)}</td>`).join('')}</tr>`);
        return `<div class="tw"><table>\n${[head, ...rows].join('\n')}\n</table></div>`;
      }
      default: throw new Error(`unknown block ${b.type}`);
    }
  }).join('\n');
}

/** The plain text of a line of markdown (for <title> and the description). */
const plain = (s) => s.replace(INLINE, (all, b, bt, c, ct, l, lt, lf, e, et) => bt ?? ct ?? lt ?? et ?? all).replace(/\s+/g, ' ').trim();
const describe = (blocks) => {
  const p = blocks.find((b) => b.type === 'paragraph');
  const text = p ? plain(p.text) : '';
  return text.length > 160 ? `${text.slice(0, 157).replace(/\s+\S*$/, '')}…` : text;
};

// ---------- the pages ----------

/** The manual as read from content/manual: { source, chapters: [{ file, slug, title, blocks }] in the index's order, index }. */
export function readManual(root) {
  const dir = join(root, 'content', 'manual');
  const source = JSON.parse(readFileSync(join(dir, 'source.json'), 'utf8'));
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
  for (const f of files) {
    if (f.startsWith('_')) throw new Error(`content/manual/${f}: the developer's notes are never published`);
    if (f !== INDEX_FILE && !SLUGS[f]) throw new Error(`content/manual/${f}: no URL for this chapter — add it to SLUGS in site-build/guide.mjs`);
  }
  for (const f of Object.keys(SLUGS)) if (!files.includes(f)) throw new Error(`content/manual: ${f} is missing`);
  if (!files.includes(INDEX_FILE)) throw new Error(`content/manual: ${INDEX_FILE} is missing`);
  const read = (f) => readFileSync(join(dir, f), 'utf8');

  // The index: the manual's own «الفهرس», its parts and their chapters, without the writing-status marks (✅ ⬜ and
  // their legend) and without anything that points at the developer's notes.
  const idxBlocks = parseBlocks(read(INDEX_FILE));
  const parts = [];
  let intro = [];
  let title = null;
  for (const b of idxBlocks) {
    if (b.type === 'heading' && b.level === 1) { title = b.text; continue; }
    if (b.type === 'heading' && b.level === 2) { parts.push({ title: b.text, items: [] }); continue; }
    if (b.type === 'list' && parts.length) {
      for (const it of b.items) {
        const m = /^(?:[✅⬜]\s*)?\[([^\]]+)\]\(([^)\s]+\.md)\)\s*$/.exec(it.text);
        if (!m) throw new Error(`${INDEX_FILE}: an index line that is not one chapter link: ${it.text}`);
        if (m[2].startsWith('_')) continue;
        if (!SLUGS[m[2]]) throw new Error(`${INDEX_FILE}: links to ${m[2]}, which is not a chapter`);
        parts[parts.length - 1].items.push({ text: m[1], file: m[2] });
      }
      continue;
    }
    if (b.type === 'paragraph' && !parts.length) intro.push(b.text);
  }
  const shownParts = parts.filter((p) => p.items.length);
  const order = shownParts.flatMap((p) => p.items.map((i) => i.file));
  const nameOf = new Map(shownParts.flatMap((p) => p.items.map((i) => [i.file, i.text])));
  for (const f of Object.keys(SLUGS)) {
    const n = order.filter((x) => x === f).length;
    if (n !== 1) throw new Error(`${INDEX_FILE}: ${f} is listed ${n} times (once expected)`);
  }

  const chapters = order.map((file) => {
    const blocks = parseBlocks(read(file));
    const h1 = blocks.findIndex((b) => b.type === 'heading' && b.level === 1);
    if (h1 < 0) throw new Error(`content/manual/${file}: no # title`);
    const [head] = blocks.splice(h1, 1);
    // name: the chapter as the index lists it («الفصل 5 — …») — the menu's words; title: its own heading.
    return { file, slug: SLUGS[file], name: nameOf.get(file), title: plain(head.text), blocks };
  });
  return { source, chapters, index: { title, intro, parts: shownParts } };
}

const linkOfFile = (from) => (file) => {
  if (!SLUGS[file]) throw new Error(`${from}: a link to ${file}, which is not a page of the guide`);
  return chapterPath(SLUGS[file]);
};

/** Every guide page as { path (in dist), html }. `view` is site.json's buildView. */
export function renderGuide({ root, view }) {
  const { source, chapters, index } = readManual(root);
  const tpl = readFileSync(join(root, 'site-build', 'guide.template.html'), 'utf8');
  const version = source.tag.replace(/^v/, '');
  const page = (p, body, file) => {
    const html = render(tpl, { ...view, page: { ...p, version } }, file);
    if (/\{\{/.test(html)) throw new Error(`${file}: a placeholder survived the build`);
    if (html.split('<!--@BODY-->').length !== 2) throw new Error(`${file}: <!--@BODY--> must appear exactly once`);
    return html.replace('<!--@BODY-->', () => body);
  };
  const out = [];

  const toc = index.parts.map((p) => `<div class="part">\n<h2 class="sec" dir="rtl">${esc(p.title)}</h2>\n<ol class="chapters">\n${
    p.items.map((it) => `<li dir="rtl"><a href="${chapterPath(SLUGS[it.file])}">${esc(it.text)}</a></li>`).join('\n')}\n</ol>\n</div>`).join('\n');
  const introHtml = index.intro.map((t) => `<p dir="rtl">${inline(t, linkOfFile(INDEX_FILE))}</p>`).join('\n');
  out.push({
    path: 'ATTARIX-GUIDE.html',
    html: page({
      isIndex: true, isChapter: false,
      title: 'دليل استخدام ATTARIX',
      docTitle: 'دليل استخدام ATTARIX — الشرح الكامل خطوة بخطوة',
      description: 'دليل استخدام ATTARIX بالعربي، هو نفسه الدليل اللي جوّه البرنامج: البيع والمخزون والورديات والحسابات والتقارير، فصل فصل.',
      url: `${SITE_URL}${INDEX_PATH}`,
      prev: '', prevTitle: '', next: '', nextTitle: '',
    }, `<section class="intro">\n${introHtml}\n</section>\n${toc}`, 'ATTARIX-GUIDE.html'),
  });

  chapters.forEach((c, i) => {
    const prev = chapters[i - 1];
    const next = chapters[i + 1];
    out.push({
      path: `guide/${c.slug}.html`,
      html: page({
        isIndex: false, isChapter: true,
        title: c.title,
        docTitle: `${c.title} — دليل استخدام ATTARIX`,
        description: describe(c.blocks) || c.title,
        url: `${SITE_URL}${chapterPath(c.slug)}`,
        prev: prev ? chapterPath(prev.slug) : '', prevTitle: prev ? prev.title : '',
        next: next ? chapterPath(next.slug) : '', nextTitle: next ? next.title : '',
      }, `<section class="chapter">\n${blocksHtml(c.blocks, linkOfFile(c.file))}\n</section>`, `guide/${c.slug}.html`),
    });
  });
  return out;
}

/** The repo files a guide URL is built from (for the sitemap's dates), or null when the URL is not the guide's. */
export function guideSourcesFor(urlPath) {
  const common = ['content/manual/source.json', 'site-build/guide.mjs', 'site-build/guide.template.html', 'guide.css', 'content/site.json'];
  if (urlPath === INDEX_PATH) return [`content/manual/${INDEX_FILE}`, ...common];
  const m = /^\/guide\/([a-z0-9-]+)$/.exec(urlPath);
  if (!m) return null;
  const file = Object.keys(SLUGS).find((f) => SLUGS[f] === m[1]);
  return file ? [`content/manual/${file}`, ...common] : null;
}
