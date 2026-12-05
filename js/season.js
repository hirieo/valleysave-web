/* Resolución de estación + selector de estación (botón flotante con panel). Sin geolocalización ni permisos. */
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
  var TAU = Math.PI * 2;
  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sin matchMedia */ }
  var root, main, badge, panel, nameEl, row, headB, mainCv, opts = [], canv = [], panelOpen = false, openY = 0;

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

  function tr(key) { return window.I18n.ready() ? window.I18n.t(key) : ''; }

  function seasonName(id) {
    return tr('season' + id.charAt(0).toUpperCase() + id.slice(1));
  }

  function modeName(m) {
    if (m === 'auto') return tr('seasonAutoAria');
    if (m === 'random') return tr('seasonRandom');
    return seasonName(m);
  }

  // ---- Iconos: las mismas formas que las partículas del fondo (valley.js). R = radio útil: el brillo nunca lo pasa.
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function star(c, x, y, s, t, R) {
    var tw = reduce ? 1 : 0.75 + 0.25 * Math.sin(t * 2);
    var hr = Math.min(R, s * 2.4 * tw);
    var g = c.createRadialGradient(x, y, 0, x, y, hr);
    g.addColorStop(0, rgba('#C8E6FF', 0.55));
    g.addColorStop(1, 'rgba(200,230,255,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, hr, 0, TAU); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(x, y, s * 0.42, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.lineWidth = s * 0.16;
    c.lineCap = 'round';
    var a = Math.min(R * 0.9, s * 1.5 * tw);
    c.beginPath();
    c.moveTo(x - a, y); c.lineTo(x + a, y);
    c.moveTo(x, y - a); c.lineTo(x, y + a);
    c.stroke();
  }

  function petal(c, x, y, s, t) {
    c.save();
    c.translate(x, y + (reduce ? 0 : Math.sin(t * 1.6) * s * 0.12));
    c.rotate(reduce ? 0 : Math.sin(t * 1.3) * 0.4);
    var g = c.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,.88)');
    g.addColorStop(0.45, '#F898B8');
    g.addColorStop(1, rgba('#E878A8', 0.85));
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0.9 * s);
    c.bezierCurveTo(-0.7 * s, 0.4 * s, -0.85 * s, -0.2 * s, -0.5 * s, -0.6 * s);
    c.bezierCurveTo(-0.25 * s, -0.85 * s, -0.08 * s, -0.75 * s, 0, -0.65 * s);
    c.bezierCurveTo(0.08 * s, -0.75 * s, 0.25 * s, -0.85 * s, 0.5 * s, -0.6 * s);
    c.bezierCurveTo(0.85 * s, -0.2 * s, 0.7 * s, 0.4 * s, 0, 0.9 * s);
    c.closePath();
    c.fill();
    c.restore();
  }

  function firefly(c, x, y, s, t, R) {
    var p = reduce ? 0.8 : 0.5 + 0.5 * Math.sin(t * 2.4);
    var rr = Math.min(R, s * 5 * p * 1.6);
    if (rr > 0.5) {
      var g = c.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, rgba('#FFE87A', 0.55 * p));
      g.addColorStop(0.6, rgba('#FFE87A', 0.22 * p));
      g.addColorStop(1, rgba('#FFE87A', 0));
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill();
    }
    c.fillStyle = rgba('#FFE87A', 0.45 + p * 0.55);
    c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill();
  }

  function leaf(c, x, y, s, t) {
    c.save();
    c.translate(x, y + (reduce ? 0 : Math.sin(t * 1.4) * s * 0.12));
    c.rotate(-0.5 + (reduce ? 0 : Math.sin(t * 1.1) * 0.45));
    c.fillStyle = '#E8783A';
    c.beginPath();
    c.moveTo(0, -s);
    c.bezierCurveTo(0.72 * s, -0.4 * s, 0.72 * s, 0.4 * s, 0, 0.85 * s);
    c.bezierCurveTo(-0.72 * s, 0.4 * s, -0.72 * s, -0.4 * s, 0, -s);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,.25)';
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, -0.7 * s); c.lineTo(0, 0.85 * s); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.14)';
    c.lineWidth = 0.7;
    c.beginPath();
    for (var i = 1; i <= 3; i++) {
      var yy = -0.5 * s + i * 0.45 * s;
      c.moveTo(0, yy); c.lineTo(0.5 * s, yy - 0.1 * s);
      c.moveTo(0, yy); c.lineTo(-0.5 * s, yy - 0.1 * s);
    }
    c.stroke();
    c.restore();
  }

  function flake(c, x, y, s, t) {
    c.save();
    c.translate(x, y);
    c.rotate(reduce ? 0 : t * 0.3);
    c.strokeStyle = '#E8F4FF';
    c.lineWidth = 1.5;
    c.lineCap = 'round';
    c.beginPath();
    for (var i = 0; i < 6; i++) {
      c.rotate(Math.PI / 3);
      c.moveTo(0, 0); c.lineTo(0, s);
      c.moveTo(0, 0.5 * s); c.lineTo(0.3 * s, 0.25 * s);
      c.moveTo(0, 0.5 * s); c.lineTo(-0.3 * s, 0.25 * s);
      c.moveTo(0, 0.75 * s); c.lineTo(0.2 * s, 0.62 * s);
      c.moveTo(0, 0.75 * s); c.lineTo(-0.2 * s, 0.62 * s);
    }
    c.stroke();
    c.restore();
  }

  var DRAW = { initial: [star, 9], spring: [petal, 12], summer: [firefly, 4.5], fall: [leaf, 12], winter: [flake, 12] };

  var SVG_ATTR = ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var ICON_AUTO = '<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>';
  var ICON_RANDOM = '<path d="M3 7h3.5c2.2 0 3.6 1 4.8 3l1.4 4c1.2 2 2.6 3 4.8 3H21"/><path d="M18 14l3 3-3 3"/><path d="M3 17h3.5c1.4 0 2.4-.4 3.3-1.2"/><path d="M14.2 8.2c.9-.8 1.9-1.2 3.3-1.2H21"/><path d="M18 4l3 3-3 3"/>';

  function svgIcon(m, px) {
    return '<svg width="' + px + '" height="' + px + '"' + SVG_ATTR + '>' + (m === 'auto' ? ICON_AUTO : ICON_RANDOM) + '</svg>';
  }

  function makeCanvas(px) {
    var c = document.createElement('canvas');
    var d = Math.min(2, window.devicePixelRatio || 1);
    c.width = px * d;
    c.height = px * d;
    c.style.width = c.style.height = px + 'px';
    c.setAttribute('aria-hidden', 'true');
    c.getContext('2d').scale(d, d);
    return c;
  }

  function draw(ms) {
    if (!mainCv) return;
    var t = ms / 1000, x = mainCv.getContext('2d'), d = DRAW[resolved];
    x.clearRect(0, 0, 36, 36);
    d[0](x, 18, 18, d[1], t, 17);
    if (!panelOpen) return;
    for (var i = 0; i < canv.length; i++) {
      var cx = canv[i][0].getContext('2d'), dd = DRAW[canv[i][1]];
      cx.clearRect(0, 0, 28, 28);
      dd[0](cx, 14, 14, dd[1] * 0.75, t, 13);
    }
  }

  function frame(ms) {
    draw(ms);
    if (!reduce) window.requestAnimationFrame(frame);
  }

  // ---- Panel

  function updateUI() {
    if (!root) return;
    var i, extra = '';
    for (i = 0; i < opts.length; i++) {
      opts[i].setAttribute('aria-checked', MODES[i] === mode ? 'true' : 'false');
      opts[i].setAttribute('aria-label', modeName(MODES[i]));
    }
    if (mode === 'auto' || mode === 'random') extra = ' · ' + seasonName(resolved);
    nameEl.textContent = modeName(mode) + extra;
    headB.textContent = tr('seasonPick');
    row.setAttribute('aria-label', tr('seasonPick'));
    main.setAttribute('aria-label', tr('seasonPick') + ': ' + modeName(mode) + extra);
    if (extra) {
      badge.innerHTML = svgIcon(mode, 12);
      badge.classList.add('on');
    } else {
      badge.classList.remove('on');
    }
    if (reduce) draw(0);
  }

  function setPanel(o) {
    panelOpen = o;
    openY = window.scrollY;
    root.classList.toggle('open', o);
    main.setAttribute('aria-expanded', o ? 'true' : 'false');
    if (reduce) draw(0);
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

  function choose(m) {
    setMode(m, true);
    window.setTimeout(function () { setPanel(false); }, 120);
    main.focus();
  }

  function build() {
    root = document.createElement('div');
    root.className = 'sp';

    main = document.createElement('button');
    main.type = 'button';
    main.className = 'sp__main';
    main.setAttribute('aria-controls', 'sp-panel');
    mainCv = makeCanvas(36);
    main.appendChild(mainCv);
    badge = document.createElement('span');
    badge.className = 'sp__badge';
    main.appendChild(badge);

    panel = document.createElement('div');
    panel.className = 'sp__panel';
    panel.id = 'sp-panel';
    panel.innerHTML = '<div class="sp__head"><b></b><span class="sp__name" aria-live="polite"></span></div>' +
      '<div class="sp__row" role="radiogroup"></div>';
    headB = panel.querySelector('b');
    nameEl = panel.querySelector('.sp__name');
    row = panel.querySelector('.sp__row');

    MODES.forEach(function (m, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp__opt';
      b.style.setProperty('--i', i);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      if (m === 'auto' || m === 'random') {
        b.innerHTML = svgIcon(m, 20);
      } else {
        var c = makeCanvas(28);
        b.appendChild(c);
        canv.push([c, m]);
      }
      b.addEventListener('click', function () { choose(m); });
      b.addEventListener('mouseenter', function () { nameEl.textContent = modeName(m); });
      b.addEventListener('focus', function () { nameEl.textContent = modeName(m); });
      b.addEventListener('mouseleave', updateUI);
      b.addEventListener('blur', updateUI);
      row.appendChild(b);
      opts.push(b);
    });

    row.addEventListener('keydown', function (e) {
      var k = e.key, i = opts.indexOf(document.activeElement), n = opts.length, next = -1;
      if (i < 0) return;
      if (k === 'ArrowRight' || k === 'ArrowDown') next = (i + 1) % n;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') next = (i - 1 + n) % n;
      else if (k === 'Home') next = 0;
      else if (k === 'End') next = n - 1;
      if (next < 0) return;
      e.preventDefault();
      opts[next].focus();
    });

    root.appendChild(main);
    root.appendChild(panel);
    document.body.appendChild(root);

    main.addEventListener('click', function () { setPanel(!panelOpen); });

    // Se cierra con Escape, al pulsar fuera y al desplazarse de verdad (el botón flotante lo vuelve a abrir).
    // No se mira el foco: Safari en iPhone no enfoca un botón al tocarlo, y la barra del navegador ya mueve
    // el scroll unos píxeles; con eso el panel se cerraba antes de poder elegir.
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && panelOpen) { setPanel(false); main.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (panelOpen && !root.contains(e.target) && window.scrollY > 80) setPanel(false);
    });
    window.addEventListener('scroll', function () {
      if (panelOpen && window.scrollY > 80 && Math.abs(window.scrollY - openY) > 150) setPanel(false);
    }, { passive: true });
  }

  function init() {
    if (!window.Valley || !document.body) return;
    build();
    window.I18n.onChange(updateUI);
    setPanel(window.scrollY <= 80);
    setMode(load() || 'auto', false);
    window.requestAnimationFrame(frame);
  }

  window.Season = { init: init, setMode: setMode };
})();
