/* ATTARIX — صفحات الأنشطة: الفيديو مايتحمّلش غير لما يقرب من الشاشة، ويشتغل وهو ظاهر ويقف لما يختفي.
   نفس طريقة الصفحة الرئيسية بالظبط (index.html). */
(function () {
  'use strict';
  // The menu closes after a link is chosen (as on the home page).
  var links = document.querySelector('.nav-links'), btn = document.getElementById('menuBtn');
  if (links && btn) links.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () {
    links.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.textContent = '☰'; }); });

  var vids = document.querySelectorAll('video.lazy-vid');
  if (!vids.length) return;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function poster(v) { if (v.dataset.poster && !v.getAttribute('poster')) { v.setAttribute('poster', v.dataset.poster); } }
  function load(v) { poster(v); if (!v.getAttribute('src')) { v.setAttribute('src', v.dataset.src); } }
  if (still || !('IntersectionObserver' in window)) {
    vids.forEach(function (v) { v.controls = true; v.preload = 'none'; load(v); });
    return;
  }
  var near = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { poster(e.target); near.unobserve(e.target); } });
  }, { rootMargin: '800px 0px' });
  vids.forEach(function (v) { if (v.dataset.poster) near.observe(v); });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { load(v); var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; }); }
      else { v.pause(); }
    });
  }, { rootMargin: '200px 0px', threshold: 0.35 });
  vids.forEach(function (v) { io.observe(v); });

})();
