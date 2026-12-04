/*
 * Variantes para elegir (solo revisión). Se activan con ?opciones en la URL.
 * Sin ese parámetro la web enseña siempre la variante A de cada bloque y no toca el almacenamiento.
 * Con ?opciones aparece un panel flotante con un grupo por bloque (A/B/C) y la elección se guarda
 * en localStorage. La portada ya no tiene grupos (no muestra panel); la política de privacidad sí.
 * El panel va en español: es una herramienta de revisión, no parte de la web final.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var KEY = 'valleysave.opciones';
  var active = /[?&]opciones(=|&|#|$)/.test(location.search);

  var PAGES = {
    portada: [],
    privpage: [
      { id: 'privpage', label: 'Política de privacidad', opts: [
        ['a', 'Actual'],
        ['b', 'Índice lateral fijo'],
        ['c', 'Acordeón con «Abrir todo»'] ] }
    ]
  };

  var page = (document.body && document.body.getAttribute('data-variants')) || '';
  var groups = PAGES[page];
  if (!groups) return;

  function readStore() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; }
  }

  function writeStore(obj) {
    try { localStorage.setItem(KEY, JSON.stringify(obj)); } catch (e) { /* sin almacenamiento */ }
  }

  var saved = active ? readStore() : {};
  var defaults = { privpage: 'a' };

  function valid(g, v) {
    for (var i = 0; i < g.opts.length; i++) if (g.opts[i][0] === v) return true;
    return false;
  }

  // Aplicar ya (este script va antes de disclosure.js)
  groups.forEach(function (g) {
    var v = active && valid(g, saved[g.id]) ? saved[g.id] : (defaults[g.id] || 'a');
    root.setAttribute('data-v-' + g.id, v);
  });

  if (!active) return;

  function build() {
    var panel = document.createElement('aside');
    panel.className = 'vpanel';
    panel.setAttribute('aria-label', 'Opciones de diseño');

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'vpanel__toggle';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.innerHTML = '<span>Opciones de diseño</span><svg class="ico ico--sm" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

    var body = document.createElement('div');
    body.className = 'vpanel__body';
    body.id = 'vpanel-body';
    toggle.setAttribute('aria-controls', body.id);

    groups.forEach(function (g) {
      var wrap = document.createElement('div');
      wrap.className = 'vgroup';
      wrap.setAttribute('role', 'group');
      var lid = 'vg-' + g.id;
      var lab = document.createElement('span');
      lab.className = 'vgroup__l';
      lab.id = lid;
      lab.textContent = g.label;
      wrap.setAttribute('aria-labelledby', lid);
      var btns = document.createElement('div');
      btns.className = 'vgroup__btns';
      var desc = document.createElement('span');
      desc.className = 'vgroup__d';

      function mark() {
        var cur = root.getAttribute('data-v-' + g.id);
        var all = btns.querySelectorAll('button');
        for (var i = 0; i < all.length; i++) {
          var on = all[i].getAttribute('data-v') === cur;
          all[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
        for (var k = 0; k < g.opts.length; k++) if (g.opts[k][0] === cur) desc.textContent = cur.toUpperCase() + ': ' + g.opts[k][1];
      }

      g.opts.forEach(function (o) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'vbtn';
        b.setAttribute('data-v', o[0]);
        b.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-label', g.label + ': ' + o[1]);
        b.title = o[1];
        b.textContent = o[0].toUpperCase();
        b.addEventListener('click', function () {
          root.setAttribute('data-v-' + g.id, o[0]);
          var s = readStore();
          s[g.id] = o[0];
          writeStore(s);
          mark();
          if (window.Disc) window.Disc.refresh(g.id);
        });
        btns.appendChild(b);
      });

      wrap.appendChild(lab);
      wrap.appendChild(btns);
      wrap.appendChild(desc);
      body.appendChild(wrap);
      mark();
    });

    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      body.hidden = !open;
    });

    panel.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || toggle.getAttribute('aria-expanded') !== 'true') return;
      e.preventDefault();
      toggle.setAttribute('aria-expanded', 'false');
      body.hidden = true;
      toggle.focus();
    });

    panel.appendChild(toggle);
    panel.appendChild(body);
    document.body.appendChild(panel);

    // En pantallas estrechas el panel empieza plegado para no tapar el contenido
    if (window.matchMedia && window.matchMedia('(max-width: 599.98px)').matches) {
      toggle.setAttribute('aria-expanded', 'false');
      body.hidden = true;
    }
  }

  // Mantener ?opciones al pasar de la portada a la política de privacidad y al volver
  function keepParam() {
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      if (!/^(index|privacy|terms|data-deletion)\.html(#.*)?$|^#/.test(href) || href.charAt(0) === '#') continue;
      var hash = '';
      var h = href.indexOf('#');
      if (h >= 0) { hash = href.slice(h); href = href.slice(0, h); }
      if (href.indexOf('?') < 0) links[i].setAttribute('href', href + '?opciones' + hash);
    }
  }

  if (groups.length) build();
  keepParam();
})();
