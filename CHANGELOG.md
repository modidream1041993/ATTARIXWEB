# Changelog — the ATTARIX website

The site's own version (package.json). Not shown on the site. The app's version is separate (the home page's
«آخر نسخة» line and the download page).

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
