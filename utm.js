/* ATTARIX — يحتفظ بمعاملات utm_* لما الزائر يدوس «حمّل»، عشان نعرف الزيارة جت منين.
 *
 * - أول صفحة بيفتحها الزائر ومعاها utm_* (من إعلان أو بوست) بتتحفظ في الجلسة (sessionStorage).
 * - كل رابط للتحميل (/download أو download.html) في أي صفحة بعد كده بياخدها في آخره.
 * - معاملات الرابط نفسه ماتتغيرش، ومعامل موجود في الرابط مايتكتبش فوقه.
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

  var api = { utmPairs: utmPairs, isDownload: isDownload, withUtm: withUtm };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.ATTARIX_UTM = api;

  function apply() {
    var pairs = utmPairs(location.search);
    try {
      if (pairs.length) sessionStorage.setItem(KEY, JSON.stringify(pairs));
      else pairs = JSON.parse(sessionStorage.getItem(KEY) || '[]');
    } catch (e) { /* storage blocked: carry only what this URL has */ }
    if (!pairs.length) return;
    document.querySelectorAll('a[href]').forEach(function (a) {
      var href = a.getAttribute('href');
      if (isDownload(href)) a.setAttribute('href', withUtm(href, pairs));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply);
  else apply();
})(this);
