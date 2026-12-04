/* ATTARIX — القياس (Meta Pixel + GA4 اختياري). المكان الواحد لأرقام التتبع وأسماء الأحداث.
 *
 * كل صفحة بتحمّل الملف ده مرة واحدة بس (test/tracking.test.mjs بيتأكد). الملف بيتنسخ زي ما هو
 * لـ dist/ وقت البناء — مفيش متغيّر بيئة يتحقن، فالأرقام مكتوبة هنا وبس.
 *
 * الأحداث (site 1.2.0، 2026-12-04):
 *   PageView        — مرة واحدة مع كل تحميل صفحة.
 *   ViewContent     — مرة واحدة مع تحميل صفحة نشاط (body[data-activity]).
 *   Contact         — ضغطة على زرار واتساب (wa.me). يعني ضغطة، مش إن رسالة اتبعتت.
 *   DownloadClick   — ضغطة على ملف التسطيب (.exe). يعني طلب تحميل، مش إن التحميل خلص.
 * مفيش Lead على أي زرار. ومفيش أي بيانات شخصية: لا رقم، لا اسم، لا نص رسالة، لا الرابط كامل.
 */
(function () {
  var PIXEL_ID = '2514163715782781'; // «ATTARIX Website» — حافظة Mad Genius (2026-12-04)
  var GA4_ID = 'G-CF9QMJPN48';         // GA4 «ATTARIX Website» (حساب modidream53، 2026-12-04). Enhanced measurement: Outbound clicks + File downloads مقفولين عشان مايتكرروش.

  /* الكود الرسمي من ميتا — زي ما هو، من غير أي تعديل */
  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');

  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');

  /* GA4 — مقفول طول ما GA4_ID فاضي. gtag('config') هو اللي بيبعت page_view الوحيد للتحميل. */
  if (GA4_ID) {
    var g = document.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA4_ID;
    document.head.appendChild(g);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA4_ID);
  }

  /* حدث داخلي واحد = حدث واحد لميتا + حدث واحد لـ GA4. مفيش أي مكان تاني بيبعت أحداث. */
  var EVENTS = {
    activity_view:   { meta: ['track', 'ViewContent'],         ga: 'view_item_list' },
    whatsapp_click:  { meta: ['track', 'Contact'],             ga: 'generate_lead' },
    installer_click: { meta: ['trackCustom', 'DownloadClick'], ga: 'file_download' }
  };

  /* الحارس مش رفاهية: لو المتصفح منع fbevents.js أو gtag، الزرار لازم يفضل شغال.
   * الإعلان ما يعطّلش البيع. */
  function track(name, params) {
    var e = EVENTS[name];
    if (!e) return;
    var p = params || {};
    try { if (typeof window.fbq === 'function') window.fbq(e.meta[0], e.meta[1], p); } catch (x) { /* never block the page */ }
    try { if (GA4_ID && typeof window.gtag === 'function') window.gtag('event', e.ga, p); } catch (x) { /* never block the page */ }
  }

  /* ViewContent: مرة واحدة لكل تحميل، في صفحات الأنشطة التسعة بس. */
  var viewSent = false;
  function onReady() {
    var slug = document.body && document.body.getAttribute('data-activity');
    if (slug && !viewSent) {
      viewSent = true;
      track('activity_view', { content_category: slug });
    }
  }

  /* مستمع واحد على الصفحة كلها: بيشوف كمان الروابط اللي site.js بيبنيها بعدين، ومابيتربطش مرتين. */
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var page = location.pathname;
    if (/^https:\/\/wa\.me\//i.test(href)) track('whatsapp_click', { page_path: page });
    else if (/\/releases\/download\/[^?#]+\.exe(?:[?#]|$)/i.test(href)) track('installer_click', { page_path: page });
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();
})();
