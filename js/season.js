/* Resolución de estación + selector de puntos. Sin geolocalización ni permisos. */
(function () {
  'use strict';

  var KEY = 'valleysave.season';
  var SEASONS = ['initial', 'spring', 'summer', 'fall', 'winter'];
  var MODES = ['auto', 'random'].concat(SEASONS);

  // Zonas horarias del hemisferio sur (prefijos)
  var SOUTH = ['Australia/', 'Pacific/Auckland', 'Pacific/Fiji', 'Pacific/Tahiti', 'Pacific/Samoa', 'Pacific/Tongatapu',
    'Antarctica/', 'America/Argentina', 'America/Santiago', 'America/Sao_Paulo', 'America/Montevideo',
    'America/Asuncion', 'America/Lima', 'America/La_Paz', 'America/Bahia', 'America/Recife', 'America/Fortaleza',
    'America/Manaus', 'America/Cuiaba', 'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'Africa/Lusaka',
    'Africa/Windhoek', 'Africa/Luanda', 'Africa/Kinshasa', 'Africa/Nairobi', 'Africa/Dar_es_Salaam',
    'Indian/Antananarivo', 'Indian/Mauritius', 'Indian/Reunion', 'Asia/Jakarta', 'Pacific/Port_Moresby'];

  var mode = 'auto';
  var resolved = 'initial';
  var group, dots = [], label;

  function isSouth() {
    var tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* sin Intl */ }
    for (var i = 0; i < SOUTH.length; i++) {
      if (tz.indexOf(SOUTH[i]) === 0) return true;
    }
    return false;
  }

  // Estación real por mes y hemisferio (season_service.dart)
  function realSeason() {
    var m = new Date().getMonth() + 1;
    var s = m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'fall' : 'winter';
    if (isSouth()) {
      s = { spring: 'fall', summer: 'winter', fall: 'spring', winter: 'summer' }[s];
    }
    return s;
  }

  function resolve(m) {
    if (m === 'auto') return realSeason();
    if (m === 'random') return SEASONS[1 + Math.floor(Math.random() * 4)]; // nunca initial, como la app
    return m;
  }

  function save(m) { try { localStorage.setItem(KEY, m); } catch (e) { /* sin almacenamiento */ } }
  function load() {
    try {
      var v = localStorage.getItem(KEY);
      return MODES.indexOf(v) >= 0 ? v : null;
    } catch (e) { return null; }
  }

  function seasonName(id) {
    return window.I18n.t('season' + id.charAt(0).toUpperCase() + id.slice(1));
  }

  function updateUI() {
    var i, d, on;
    for (i = 0; i < dots.length; i++) {
      d = dots[i];
      on = d.getAttribute('data-mode') === mode;
      d.setAttribute('aria-checked', on ? 'true' : 'false');
      d.tabIndex = on ? 0 : -1;
    }
    var name = seasonName(resolved);
    if (mode === 'auto') name = window.I18n.t('seasonAuto') + ' · ' + name;
    else if (mode === 'random') name = window.I18n.t('seasonRandom') + ' · ' + name;
    label.textContent = name;
  }

  function applySeason() {
    document.documentElement.style.setProperty('--accent', window.Valley.SEASONS[resolved].accent);
    document.documentElement.setAttribute('data-season', resolved);
    window.Valley.setSeason(resolved);
    updateUI();
  }

  function setMode(m, persist) {
    mode = m;
    resolved = resolve(m);
    if (persist) save(m);
    applySeason();
  }

  function buildDots() {
    var icons = {
      auto: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10.6 5.4 9.2 9.2 5.4 10.6 6.8 6.8z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
      random: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="3" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="5.6" cy="5.6" r="1" fill="currentColor"/><circle cx="8" cy="8" r="1" fill="currentColor"/><circle cx="10.4" cy="10.4" r="1" fill="currentColor"/></svg>'
    };
    MODES.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'season-dot';
      b.setAttribute('role', 'radio');
      b.setAttribute('data-mode', m);
      b.setAttribute('aria-checked', 'false');
      b.tabIndex = -1;
      if (m === 'auto' || m === 'random') {
        b.classList.add('season-dot--icon');
        b.innerHTML = icons[m];
      } else {
        b.style.setProperty('--dot', window.Valley.SEASONS[m].accent);
        b.innerHTML = '<span class="season-dot__pt"></span>';
      }
      b.addEventListener('click', function () { setMode(m, true); });
      group.insertBefore(b, label);
      dots.push(b);
    });
  }

  function dotAria() {
    var tr = window.I18n.t;
    dots.forEach(function (d) {
      var m = d.getAttribute('data-mode');
      var txt = m === 'auto' ? tr('seasonAutoAria') : m === 'random' ? tr('seasonRandomAria') : seasonName(m);
      d.setAttribute('aria-label', txt);
      d.title = txt;
    });
    group.setAttribute('aria-label', tr('seasonGroup'));
  }

  function onKey(e) {
    var k = e.key, i = dots.indexOf(document.activeElement);
    if (i < 0) return;
    var n = dots.length, next = -1;
    if (k === 'ArrowRight' || k === 'ArrowDown') next = (i + 1) % n;
    else if (k === 'ArrowLeft' || k === 'ArrowUp') next = (i - 1 + n) % n;
    else if (k === 'Home') next = 0;
    else if (k === 'End') next = n - 1;
    if (next < 0) return;
    e.preventDefault();
    dots[next].focus();
    setMode(dots[next].getAttribute('data-mode'), true);
  }

  function init() {
    group = document.getElementById('season-picker');
    label = document.getElementById('season-label');
    if (!group || !label || !window.Valley) return;
    buildDots();
    group.addEventListener('keydown', onKey);
    window.I18n.onChange(function () { dotAria(); updateUI(); });
    dotAria();
    setMode(load() || 'auto', false);
  }

  window.Season = { init: init, setMode: setMode };
})();
