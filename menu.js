/* ATTARIX — القائمة الجانبية: زرار ☰ في كل صفحة بيفتح قايمة بكل صفحات الموقع (من اليمين).
 * بتتقفل بزرار ✕، أو بالضغط برّه القايمة، أو بـ Esc. والتركيز بيفضل جوّه القايمة وهي مفتوحة، وبيرجع للزرار بعد ما تتقفل.
 * القايمة نفسها بتتكتب في الصفحة وقت البناء (site-build/menu.mjs)؛ الملف ده بس بيفتحها ويقفلها. */
(function () {
  'use strict';
  var menu = document.getElementById('siteMenu');
  var btn = document.getElementById('menuBtn');
  if (!menu || !btn) return;
  var panel = menu.querySelector('.sm-panel');
  var closeBtn = menu.querySelector('.sm-close');
  var backdrop = menu.querySelector('.sm-backdrop');

  btn.setAttribute('aria-controls', 'siteMenu');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');

  function focusables() {
    // the links of a closed group are hidden (visibility), so Tab must not count them
    return Array.prototype.slice.call(panel.querySelectorAll('a[href], button:not([disabled])'))
      .filter(function (el) { return getComputedStyle(el).visibility !== 'hidden'; });
  }

  // A collapsible group («الأنشطة»): its arrow opens and closes the list; the word beside it stays a link.
  panel.querySelectorAll('.sm-tog').forEach(function (tog) {
    tog.addEventListener('click', function () {
      var grp = tog.closest('.sm-grp');
      var open = !grp.classList.contains('open');
      grp.classList.toggle('open', open);
      tog.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });

  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = focusables();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (!panel.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  }

  // Focus that wanders out while open (a screen reader's virtual cursor, a click on the page) is brought back.
  function onFocusIn(e) {
    if (!panel.contains(e.target)) closeBtn.focus();
  }

  function open() {
    menu.hidden = false;
    void menu.offsetWidth; // let the closed position paint, so the drawer slides in
    menu.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('sm-lock');
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocusIn);
    var here = panel.querySelector('[aria-current="page"]');
    (here || closeBtn).focus();
  }

  function close() {
    if (menu.hidden) return;
    menu.classList.remove('open');
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('sm-lock');
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('focusin', onFocusIn);
    btn.focus();
  }

  btn.addEventListener('click', function () { if (menu.hidden) open(); else close(); });
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  // A link to a place on this same page (/#plans on the home page) must not leave the drawer over it.
  panel.querySelectorAll('a[href]').forEach(function (a) { a.addEventListener('click', function () {
    menu.classList.remove('open'); menu.hidden = true; btn.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('sm-lock');
    document.removeEventListener('keydown', onKey); document.removeEventListener('focusin', onFocusIn);
  }); });
})();
