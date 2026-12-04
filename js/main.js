/* Arranque: canvas, idioma, estación, desplegables, demo, entradas y menú móvil. */
(function () {
  'use strict';

  var canvas = document.getElementById('valley');
  if (canvas && window.Valley) window.Valley.mount(canvas);

  window.I18n.init();
  if (window.LangSel) window.LangSel.init();
  window.Season.init();
  if (window.Disc) window.Disc.init();
  if (window.Scheme) window.Scheme.init();
  if (window.Demo) window.Demo.init();

  // Año del pie (2026 de base en el HTML)
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sin matchMedia */ }

  // Entrada al hacer scroll (como StaggerItem: 300 ms, 60 ms por índice), una sola vez.
  // threshold 0: un panel alto aparece en cuanto asoma su borde, sin dejar un hueco bajo el título.
  var items = document.querySelectorAll('.reveal');
  var showAll = function () {
    for (var j = 0; j < items.length; j++) items[j].classList.add('is-in');
  };
  if (reduce || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    var groups = document.querySelectorAll('[data-stagger]');
    for (var g = 0; g < groups.length; g++) {
      var kids = groups[g].querySelectorAll('.reveal');
      for (var k = 0; k < kids.length; k++) kids[k].style.setProperty('--rd', (k * 60) + 'ms');
    }
    var io = new IntersectionObserver(function (entries) {
      for (var n = 0; n < entries.length; n++) {
        if (entries[n].isIntersecting) {
          entries[n].target.classList.add('is-in');
          io.unobserve(entries[n].target);
        }
      }
    }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
    for (var m = 0; m < items.length; m++) io.observe(items[m]);
  }

  // Menú plegable en móvil
  var toggle = document.getElementById('menu-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });
  }
})();
