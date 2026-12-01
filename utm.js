/* ATTARIX — يحتفظ بمعاملات utm_* لما الزائر يدوس «حمّل»، عشان نعرف الزيارة جت منين.
 *
 * - أول صفحة بيفتحها الزائر ومعاها utm_* (من إعلان أو بوست) بتتحفظ في الجلسة (sessionStorage).
 * - كل رابط للتحميل (/download أو download.html) في أي صفحة بعد كده بياخدها في آخره.
 * - معاملات الرابط نفسه ماتتغيرش، ومعامل موجود في الرابط مايتكتبش فوقه.
 * - صفحات الأنشطة روابطها فيها utm_source=site&utm_medium=activity_page&utm_campaign=<الصفحة> (قرار المالك،
 *   2026-12-01): دي بتتطبّق بس لو الزائر جه من غير utm_*. لو جه بمعاملاته، بتتشال معاملات الصفحة وتتحط بتاعته.
 *   ومعاملات الموقع نفسه (utm_source=site) ماتتحفظش كأنها مصدر الزيارة.
 * - الواتساب مالوش دعوة: wa.me بيتجاهل أي معاملات، ورسالته بتقول اسم الصفحة بس (قرار المالك).
 */
(function (root) {
  'use strict';
  var KEY = 'attarix_utm';

  /** The utm_* pairs of a query string, in order: [['utm_source','fb'], …]. Nothing else. */
  function utmPairs(search) {
    var out = [];
    String(search || '').replace(/^\?/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = decodeURIComponent((i < 0 ? kv : kv.slice(0, i)).replace(/\+/g, ' '));
      var v = i < 0 ? '' : decodeURIComponent(kv.slice(i + 1).replace(/\+/g, ' '));
      if (/^utm_[a-z0-9_]+$/i.test(k) && v !== '') out.push([k, v]);
    });
    return out;
  }

  /** Is this href a download link of this site? */
  function isDownload(href) {
    return /^(?:https?:\/\/(?:www\.)?attarix\.net)?\/?(?:download(?:\.html)?)(?:[?#]|$)/i.test(String(href || ''));
  }

  /** href with the pairs added (a key the href already carries is kept as it is); the #hash stays last. */
  function withUtm(href, pairs) {
    if (!pairs || !pairs.length) return href;
    var s = String(href), hash = '';
    var h = s.indexOf('#');
    if (h >= 0) { hash = s.slice(h); s = s.slice(0, h); }
    var q = s.indexOf('?');
    var have = utmPairs(q >= 0 ? s.slice(q) : '').map(function (p) { return p[0].toLowerCase(); });
    var add = pairs.filter(function (p) { return have.indexOf(p[0].toLowerCase()) < 0; })
      .map(function (p) { return encodeURIComponent(p[0]) + '=' + encodeURIComponent(p[1]); });
    if (!add.length) return href;
    return s + (q >= 0 ? (s.length > q + 1 ? '&' : '') : '?') + add.join('&') + hash;
  }

  /** href with every utm_* removed (the rest of the query and the #hash kept). */
  function stripUtm(href) {
    var s = String(href), hash = '';
    var h = s.indexOf('#');
    if (h >= 0) { hash = s.slice(h); s = s.slice(0, h); }
    var q = s.indexOf('?');
    if (q < 0) return href;
    var keep = s.slice(q + 1).split('&').filter(function (kv) {
      var k = decodeURIComponent(kv.split('=')[0].replace(/\+/g, ' '));
      return kv && !/^utm_[a-z0-9_]+$/i.test(k);
    });
    return s.slice(0, q) + (keep.length ? '?' + keep.join('&') : '') + hash;
  }

  /** Are these the site's own tags (an activity page's link), not where the visitor came from? */
  function isOwn(pairs) {
    return pairs.some(function (p) { return p[0].toLowerCase() === 'utm_source' && p[1] === 'site'; });
  }

  /** The href a download link should carry: `visitor` = the utm_* the visitor arrived with ([] if none),
   *  `here` = the utm_* of this page's URL. The visitor's own win over a link's defaults (data-utm-page). */
  function resolve(href, isPageDefault, visitor, here) {
    if (visitor.length) return withUtm(isPageDefault ? stripUtm(href) : href, visitor);
    return withUtm(href, here);
  }

  var api = { utmPairs: utmPairs, isDownload: isDownload, withUtm: withUtm, stripUtm: stripUtm, isOwn: isOwn, resolve: resolve };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.ATTARIX_UTM = api;

  function apply() {
    var here = utmPairs(location.search);
    var visitor = here.length && !isOwn(here) ? here : [];
    try {
      if (visitor.length) sessionStorage.setItem(KEY, JSON.stringify(visitor));
      else visitor = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    } catch (e) { /* storage blocked: carry only what this URL has */ }
    if (!visitor.length && !here.length) return;
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (!isDownload(href)) return;
      var own = isOwn(utmPairs(href.indexOf('?') >= 0 ? href.slice(href.indexOf('?')).split('#')[0] : ''));
      a.setAttribute('href', resolve(href, own, visitor, here));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})(this);
