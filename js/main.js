/* Arranque: canvas, idioma, estación, menú móvil. */
(function () {
  'use strict';

  var canvas = document.getElementById('valley');
  if (canvas && window.Valley) window.Valley.mount(canvas);

  window.I18n.init();
  window.Season.init();

  // Selector de idioma
  var langBtns = document.querySelectorAll('[data-lang-btn]');
  for (var i = 0; i < langBtns.length; i++) {
    langBtns[i].addEventListener('click', function (e) {
      window.I18n.setLang(e.currentTarget.getAttribute('data-lang-btn'));
    });
  }

  // Año del pie (2026 de base en el HTML)
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sin matchMedia */ }

  // Velo de lectura: al bajar de la portada pasa del velo de Welcome al de Ajustes (0 / .28 / .62 en la app)
  var hero = document.getElementById('inicio');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      var e = entries[entries.length - 1];
      document.body.classList.toggle('is-read', e.intersectionRatio < 0.5);
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] }).observe(hero);
  }

  // Entrada al hacer scroll (como StaggerItem: 300 ms, 60 ms por índice), una sola vez
  var items = document.querySelectorAll('.reveal');
  var showAll = function () {
    for (var j = 0; j < items.length; j++) items[j].classList.add('is-in');
  };
  if (reduce || !('IntersectionObserver' in window)) {
    showAll();
  } else {
    var groups = document.querySelectorAll('[data-stagger]');
    for (var g = 0; g < groups.length; g++) {
      var kids = groups[g].children;
      for (var k = 0; k < kids.length; k++) kids[k].style.setProperty('--rd', (k * 60) + 'ms');
    }
    var io = new IntersectionObserver(function (entries) {
      for (var n = 0; n < entries.length; n++) {
        if (entries[n].isIntersecting) {
          entries[n].target.classList.add('is-in');
          io.unobserve(entries[n].target);
        }
      }
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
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
