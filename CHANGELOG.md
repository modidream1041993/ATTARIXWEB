# Changelog — the ATTARIX website

The site's own version (package.json). Not shown on the site. The app's version is separate (the home page's
«آخر نسخة» line and the download page).

## 1.4.0 — 2026-12-07 (branch site/1.4.0)

The user guide rewritten from the app's own built-in manual (owner-approved plan, 2026-12-07). It replaces the
hand-written guide, which still said «الإصدار 2.2.0» and had not changed in content since.

- **Source:** the manual («؟» in the app, accounting-app `docs/manual`) at tag **v3.2.1** — the desktop version the site
  offers — copied into `content/manual/` by `scripts/import-manual.mjs <app repo> <tag>`, which records the tag and
  commit in `content/manual/source.json`. Every chapter except the developer's notes (`_ملاحظات-للمطور-نواقص.md`). Text
  only: the manual's 106 `[SCREENSHOT: …]` placeholders are dropped, as the app drops them. `content/` is never published.
- **Pages:** `/ATTARIX-GUIDE` is the index — the manual's own «الفهرس», its nine parts and the extra guides, without the
  writing-status marks — and every chapter is its own page at `/guide/<chapter>` (42 pages, ASCII addresses), with
  previous / index / next and a print button. The old address and `/guide` keep working; the old page's `#g1`…`#g16`
  anchors now land on the index.
- **Rendering** (`site-build/guide.mjs`, at build time): the app's markdownLite rules, plus what that one drops — a fenced
  block stays a block, an indented item is a sub-list, consecutive «>» lines are one note, *x* is emphasis. A chapter with
  no address, a link to a page that does not exist, or a chapter missing from the index fails the build. Styles in
  `guide.css` (the old guide's look; tables scroll inside their own box on a phone).
- **Menu:** «دليل الاستخدام» is a group with its chapters under it, closed by default, like «الأنشطة» — every public page
  one tap from any other. **Sitemap:** the 42 chapter addresses.
- **Tests** (`test/guide.test.mjs`): every letter and digit of each chapter page equals its chapter's, in order; the index
  lists every chapter once in the manual's order; every guide link resolves; no image, no APK, no Android; the sitemap and
  the menu carry every chapter; the phone-width rules kept from 1.1.0.
- **Each app release:** `node scripts/import-manual.mjs ../accounting-app vX.Y.Z`, then build and test, on a `site/…` branch.

## 1.3.1 — 2026-12-07 (branch site/1.3.1)

Android works, so the pilot is offered for trial instead of «قريبًا» (owner, 2026-12-07). Everything else stays as
in 1.3.0: no APK link or file, no Bluetooth printing, no automatic updates, no phone–desktop link, no Android price.

- Home page, `#android`: the badge «قريبًا» → «متاح للتجربة»; the pilot line «لسه في مرحلة تجربة مع عدد محدود من
  المحلات.» → «متاح دلوقتي للتجربة على محلات محدودة — كلّمنا واتساب وهنبعتلك النسخة وكود تجربة 30 يوم.»
- Menu: «على الموبايل (قريبًا)» → «على الموبايل (متاح للتجربة)».
- FAQ «فيه نسخة موبايل؟»: «أيوه، على أندرويد 8 وأحدث، وشغالة من غير نت. متاح للتجربة — كلّمنا واتساب.»
- Tests: the section's badge and pilot line, the menu entry, and no «قريبًا» anywhere in site.json (the phone
  question's exception is gone).

## 1.3.0 — 2026-12-07 (branch site/1.3.0)

The home page brought up to the app as it is: desktop 3.2.1 and the Android pilot 3.2.2. Owner-approved inventory,
plan and wording (2026-12-07). The desktop version shown stays 3.2.1; «ما الجديد» was already complete.

### Home page
- New section «ATTARIX على الموبايل — قريبًا» (`#android`), after the technician visits: what the pilot does (camera
  barcode in sale, purchases and stocktake; scan once + quantity box; stocktake by camera; phone layout; activation by
  code; backup to a file), that it runs on the phone with no internet, the pilot line, and a WhatsApp button with its
  own message. NO APK link or file; no Bluetooth printing, no automatic updates, no phone–desktop link, no price; not on
  the plan cards. The owner set aside the 2026-12-01 «no قريبًا» rule for this section only: the pilot is built.
  The phone frame shows the sale screen with its cart bar; under it a row of three — the quantity box after a scan,
  the compact cart lines, a stocktake with counts entered (a side-scrolling row on a phone). The activation screen is
  not on the site. The floating WhatsApp button fades out while the section is on screen (it sat over the phone frame
  at 390 px; the section has its own WhatsApp button) and comes back after it.
- «وجوّه البرنامج كمان»: five new tiles — direct thermal printing (drawer and cut «لو الطابعة بتدعم ده»), price labels
  40×30 / 50×25 / A4, the setup wizard + Excel template, cancelled invoices hidden behind «إظهار الملغاة», dark mode —
  and three screenshots under them (dark mode, the cancelled-invoices pill, the 40×30 label dialog).
- The technician-visits section shows the day schedule (screenshot).
- The sale screen screenshot (also the share image) replaced by a 3.2.1 shot with a cart (`images/sale-screen.*`, same
  names; 889×626 now).
- FAQ: the update answer adds «الجهاز الرئيسي يتحدّث الأول»; new question «فيه نسخة موبايل؟».

### Menu
- «على الموبايل (قريبًا)» → `/#android`, after «ما الجديد».

### Screenshots
- Real 3.2.1 interface on the demo shop «الأمل للتجارة» (fictional), captured from the release bundle; the phone shot is
  the release-signed pilot APK (sha256 1466bbc6…6b2b) on the Android emulator (412 dp, the general demo data) — no
  debug build. The status bar and gesture bar are cropped off.

### Tests
- `test/android.test.mjs`: no `.apk` file or link anywhere in the built site; the section's «قريبًا», no-internet line
  and WhatsApp message; none of the four excluded topics in the section or the phone answer; Android not on the plans;
  the desktop version still 3.2.1; the section's four images exactly, and no activation image anywhere; the floating
  button's fade.
- `activities.test.mjs`: site.json may say «قريبًا»/«أندرويد» in the phone question only; the activity pages' wording
  check reads the page without the injected menu. `menu.test.mjs`: the new entry. `schema.test.mjs`: the FAQ count is
  computed, not fixed at 5.

## 1.2.1 — 2026-12-04 (branch site/ga4-1.2.1)

### Measurement
- GA4 switched on: `GA4_ID = 'G-CF9QMJPN48'` (property «ATTARIX Website», stream attarix.net). Enhanced measurement:
  Outbound clicks and File downloads OFF in the property, so `generate_lead` / `file_download` come only from `track()`.
- /privacy names Google Analytics and lists exactly what the Pixel records (page, activity page, WhatsApp click,
  download click — no number, no message); dated 4 December 2026.

## 1.2.0 — 2026-12-04 (branch site/tracking-2.2a)

### Measurement (tracking release 2.2A)
- Meta Pixel switched to the new dataset «ATTARIX Website» `2514163715782781` (Mad Genius portfolio). The old
  `1393800312080250` (no account of the owner can open it) is gone from every page, including the 8 noscript images.
- No more `Lead`: it fired on every link to /download (19 links) and again on the installer, so one visitor counted
  2+ times. All `data-fb-event` attributes are removed.
- One delegated click listener in `pixel.js`: a click on any `wa.me` link sends `Contact`; a click on the GitHub
  installer (`.exe`) sends `DownloadClick` (custom). A click is a click — not a sent message, not a finished download.
- The 9 activity pages carry `<body data-activity="<slug>">` and send `ViewContent` once per load with that slug.
- GA4 prepared but OFF (`GA4_ID = ''`); one internal `track()` sends each event once to Meta and, when switched on,
  once to GA4. No personal data in any event (only `page_path` / `content_category`).
- `whats-new.html` edited by the same two substitutions its generator now makes (no regeneration).
- `test/tracking.test.mjs`: the built site (old id 0 times, no Lead, one pixel.js per page, activity markers) and
  `pixel.js` behaviour in a VM (one init, one PageView, one event per click, nothing for navigation, no PII).

## 1.1.1 — 2026-12-01 (branch site/menu-activities-group)

### Site menu
- «الأنشطة» in the ☰ drawer is a collapsible group: closed by default, with an arrow beside it. The arrow alone opens
  and closes the nine activity pages (a short height animation; none with reduced motion); the word «الأنشطة» still
  goes to /activities. On an activity page the group arrives open with that page marked.
- The arrow is a button with aria-expanded and aria-controls (screen-reader label «صفحات الأنشطة»); Enter and Space
  toggle it; links of a closed group are out of the Tab order and hidden from screen readers.

## 1.1.0 — 2026-12-01 (branch site/activities-v2)

### Activity pages (/activities)
- Nine pages: grocery, clothing, mobiles, pharmacy, **herbs (new)**, auto-parts, restaurant, **maintenance (new)**,
  wholesale. «صيدلية وعطارة» is split: /activities/pharmacy is pharmacies only, /activities/herbs is عطارة.
  Every live address is kept.
- New page structure: the pain as a question → 3–5 problems, each with the feature that solves it and its
  package badge («في باقة تاجر وأعلى» / «في باقة أعمال») → «إزاي بيشتغل في المحل» (3–4 steps) → one recommended
  package, its price read from content/site.json, with a link to all packages → 4–6 questions (one is
  «شغال من غير نت؟») → final call to action.
- Near the top of every activity page: «شغال من غير نت — النت يقطع والبيع ما يقفش.»
- Buttons: «ابدأ تجربة 30 يوم ببلاش» and «رسالة واتساب» (the message still names the page). Header button
  «تحميل مجاني». Footer credit «من تطوير Mad Genius». Copy rewritten gender-neutral.
- Download links carry utm_source=site&utm_medium=activity_page&utm_campaign=<slug> — only when the visitor
  arrived with no utm_* of their own; a visitor's own utm_* replace them. The site's own tags are never stored as
  the visit's source (utm.js).
- Home page tiles: «صيدليات», «عطارة» and «مراكز صيانة» added. Sitemap: /activities/herbs and
  /activities/maintenance.

### Packages
- «أعمال» is available: 2,499 ج/شهر or 24,990 ج/سنة (main PC + 2 devices; each extra device 299 ج/شهر,
  2,990 ج/سنة). Its card lists only what ships: everything in «تاجر», HR and payroll, running the shop on several
  devices over the shop network without internet. «مزامنة بين الفروع» is removed (not built: devices pair on one shop's network only).
- JSON-LD offers now range 499–2,499 (the «أعمال» price is included).
- The launch offer names the plans it covers: «خصم 50% على باقتي كاشير وتاجر». «أعمال» has no discount.
- «أعمال» card: «تطبيق الموبايل للمتابعة — قريبًا» removed (nothing unbuilt is promised); a WhatsApp line under its
  button, «عايز تجرّب أكتر من جهاز؟ كلّمنا واتساب.» (site.json plan field waNote, optional).

### Site menu (every public page)
- A ☰ button in the header of every public page (desktop and phone) opens a side drawer from the right listing
  every public page: الرئيسية · الأنشطة (and its nine pages) · الأسعار · تحميل البرنامج · ما الجديد · المنتجات ·
  دليل الاستخدام · عنّا · Mad Genius · الخصوصية · الشروط. Closed by default; closes with ✕, a tap outside or Esc;
  the current page is marked; focus stays inside while open and returns to ☰ after (aria-expanded, a labelled dialog).
- Injected by the build (site-build/menu.mjs) between <!--@menu--> markers, so every page is its source plus the menu
  only (madgenius.html included). Two small files, menu.js and menu.css; no library. The guide gets a floating ☰,
  madgenius.html one in its own header. The old phone-only ☰ dropdown of the header links is retired.

### User guide on phones
- /ATTARIX-GUIDE no longer scrolls sideways on a phone (it was 15 px wider than a 390 px screen, also on the live
  site): the 4-column «Alt + حرف» shortcut table needs ~354 px. Every guide table now sits in a box that scrolls by
  itself, and phones get tighter cells and key badges. Wide screens are unchanged: every element at 768, 1024 and
  1280 px measured in the same place and size before and after.

## 1.0.0
- Everything before this file (no version was recorded).
