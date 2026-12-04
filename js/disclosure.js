/*
 * Desplegables accesibles. El contenido está siempre en el HTML y sin JS se ve todo abierto.
 * Con JS, el título se convierte en <button aria-expanded aria-controls> y el cuerpo se pliega
 * con grid-template-rows 0fr -> 1fr (CSS). Aquí solo se gestiona el estado.
 *
 * Contenedores: [data-disc="funciones|privacidad|privpage"] con ítems [data-disc-item],
 * título [data-disc-t] y cuerpo [data-disc-b] > .disc-in > .disc-pad.
 * Funciones y Privacidad son desplegables sin variantes: abrir uno no cierra los demás.
 * La política de privacidad (privpage) sí tiene variantes: html[data-v-privpage], A por defecto.
 */
(function () {
  'use strict';

  var root = document.documentElement;
  var EASE = 'cubic-bezier(.23, 1, .32, 1)';
  var CHEV = '<svg class="ico ico--sm disc-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var LEGAL_LABELS = { es: ['Abrir todo', 'Cerrar todo'], en: ['Open all', 'Close all'] };
  var uid = 0;

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sin matchMedia */ }

  function variant(name) { return root.getAttribute('data-v-' + name) || 'a'; }

  // Qué hace cada bloque
  function modeFor(name) {
    if (name === 'funciones' || name === 'privacidad') return { type: 'toggle' };
    if (name === 'privpage' && variant(name) === 'c') return { type: 'toggle' };
    return { type: 'static' };
  }

  function itemsOf(container) {
    return Array.prototype.slice.call(container.querySelectorAll('[data-disc-item]'));
  }

  function setOpen(item, on) {
    item.classList.toggle('is-open', on);
    var btn = item.querySelector(':scope > [data-disc-t] > .disc-btn');
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
  }

  function teardown(container) {
    itemsOf(container).forEach(function (item) {
      item.classList.remove('is-open');
      var h = item.querySelector(':scope > [data-disc-t]');
      var btn = h && h.querySelector(':scope > .disc-btn');
      if (btn) {
        var chev = btn.querySelector(':scope > .disc-chev');
        if (chev) btn.removeChild(chev);
        while (btn.firstChild) h.insertBefore(btn.firstChild, btn);
        h.removeChild(btn);
      }
    });
    container.removeAttribute('data-disc-mode');
  }

  function refreshTools(container) {
    var tools = container.querySelector('.lsec-tools .abtn');
    if (!tools) return;
    var lab = LEGAL_LABELS[container.getAttribute('lang')] || LEGAL_LABELS.en;
    var all = itemsOf(container).every(function (it) { return it.classList.contains('is-open'); });
    tools.textContent = all ? lab[1] : lab[0];
  }

  function activate(container, item) {
    setOpen(item, !item.classList.contains('is-open'));
    refreshTools(container);
  }

  function setup(container) {
    var name = container.getAttribute('data-disc');
    var cfg = modeFor(name);
    teardown(container);
    container._cfg = cfg;
    container.setAttribute('data-disc-mode', cfg.type);
    var tools = container.querySelector('.lsec-tools');
    if (tools) tools.hidden = !(name === 'privpage' && cfg.type === 'toggle');
    if (cfg.type === 'static') return;

    var items = itemsOf(container);
    items.forEach(function (item) {
      var h = item.querySelector(':scope > [data-disc-t]');
      var b = item.querySelector(':scope > [data-disc-b]');
      if (!h || !b) return;
      if (!b.id) b.id = 'disc-b-' + (++uid);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'disc-btn';
      btn.setAttribute('aria-controls', b.id);
      btn.setAttribute('aria-expanded', 'false');
      while (h.firstChild) btn.appendChild(h.firstChild);
      btn.insertAdjacentHTML('beforeend', CHEV);
      h.appendChild(btn);
      btn.addEventListener('click', function () { activate(container, item); });
    });

    refreshTools(container);
  }

  // Política de privacidad: envolver el cuerpo de cada sección y añadir «Abrir todo»
  function prepPrivpage() {
    var docs = document.querySelectorAll('.legal__doc');
    Array.prototype.forEach.call(docs, function (doc) {
      doc.setAttribute('data-disc', 'privpage');
      var secs = doc.querySelectorAll('.lsec');
      Array.prototype.forEach.call(secs, function (sec) {
        if (sec.querySelector(':scope > .lsec__b')) return;
        var h2 = sec.querySelector(':scope > h2');
        if (!h2) return;
        var b = document.createElement('div');
        b.className = 'lsec__b';
        b.setAttribute('data-disc-b', '');
        var inn = document.createElement('div');
        inn.className = 'disc-in';
        var pad = document.createElement('div');
        pad.className = 'disc-pad';
        while (h2.nextSibling) pad.appendChild(h2.nextSibling);
        inn.appendChild(pad);
        b.appendChild(inn);
        sec.appendChild(b);
        sec.setAttribute('data-disc-item', '');
        h2.setAttribute('data-disc-t', '');
      });

      var toc = doc.querySelector('.ltoc');
      if (toc && !doc.querySelector('.lsec-tools')) {
        var wrap = document.createElement('div');
        wrap.className = 'lsec-tools';
        wrap.hidden = true;
        var all = document.createElement('button');
        all.type = 'button';
        all.className = 'abtn';
        all.addEventListener('click', function () {
          var items = itemsOf(doc);
          var every = items.every(function (it) { return it.classList.contains('is-open'); });
          items.forEach(function (it) { setOpen(it, !every); });
          refreshTools(doc);
        });
        wrap.appendChild(all);
        toc.parentNode.insertBefore(wrap, toc.nextSibling);
      }

      // Un enlace del índice abre su sección
      doc.addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('.ltoc a[href^="#"]') : null;
        if (!a || doc._cfg.type !== 'toggle') return;
        openByHash(doc, a.getAttribute('href').slice(1));
      });
    });
  }

  function openByHash(container, id) {
    if (!id) return;
    var el = document.getElementById(id);
    if (!el || !container.contains(el)) return;
    var item = el.closest('[data-disc-item]');
    if (item && container._cfg && container._cfg.type === 'toggle') {
      setOpen(item, true);
      refreshTools(container);
    }
  }

  function closeOnEscape(e) {
    if (e.key !== 'Escape' || !e.target.closest) return;
    var item = e.target.closest('[data-disc-item].is-open');
    var container = item && item.closest('[data-disc]');
    if (!container || !container._cfg || container._cfg.type !== 'toggle') return;
    var btn = item.querySelector(':scope > [data-disc-t] > .disc-btn');
    if (!btn) return;
    e.preventDefault();
    setOpen(item, false);
    refreshTools(container);
    btn.focus();
  }

  // Preguntas frecuentes: <details> con animación de altura (WAAPI). Sin JS funcionan igual.
  function initFaq() {
    var faq = document.querySelector('[data-faq]');
    if (!faq) return;
    Array.prototype.forEach.call(faq.querySelectorAll('details'), function (d) {
      var sum = d.querySelector('summary');
      var a = d.querySelector('.faq__a');
      d.setAttribute('data-open', d.open ? 'true' : 'false');
      if (!sum || !a) return;

      sum.addEventListener('click', function (e) {
        e.preventDefault();
        var willOpen = d.getAttribute('data-open') !== 'true';
        d.setAttribute('data-open', willOpen ? 'true' : 'false');
        var cur = a.getBoundingClientRect().height;
        if (a._anim) { a._anim.cancel(); a._anim = null; }

        if (willOpen) {
          d.open = true;
          if (reduce || !a.animate) return;
          var full = a.scrollHeight;
          a._anim = a.animate([{ height: cur + 'px', opacity: cur ? 1 : 0 }, { height: full + 'px', opacity: 1 }], { duration: 240, easing: EASE });
          a._anim.onfinish = function () { a._anim = null; };
        } else {
          if (reduce || !a.animate) { d.open = false; return; }
          a._anim = a.animate([{ height: cur + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 200, easing: EASE });
          a._anim.onfinish = function () { a._anim = null; d.open = false; };
        }
      });

      // Si el navegador abre o cierra el <details> por su cuenta (buscar en la página), seguirlo
      d.addEventListener('toggle', function () {
        if (!a._anim) d.setAttribute('data-open', d.open ? 'true' : 'false');
      });

      d.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || !d.open) return;
        e.preventDefault();
        if (a._anim) { a._anim.cancel(); a._anim = null; }
        d.setAttribute('data-open', 'false');
        d.open = false;
        sum.focus();
      });
    });
  }

  function refresh(name) {
    var list = document.querySelectorAll('[data-disc="' + name + '"]');
    Array.prototype.forEach.call(list, setup);
  }

  function init() {
    if (document.body && /(^|\s)privpage(\s|$)/.test(document.body.getAttribute('data-variants') || '')) prepPrivpage();

    var all = document.querySelectorAll('[data-disc]');
    Array.prototype.forEach.call(all, setup);
    initFaq();
    document.addEventListener('keydown', closeOnEscape);

    // Enlace con ancla a una sección plegada de la política
    if (location.hash) {
      Array.prototype.forEach.call(document.querySelectorAll('.legal__doc'), function (doc) {
        if (doc._cfg) openByHash(doc, decodeURIComponent(location.hash.slice(1)));
      });
    }

    root.classList.add('disc-ready');
  }

  window.Disc = { init: init, refresh: refresh };
})();
