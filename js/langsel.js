/* Selector de idioma: botón + lista (listbox) de cristal. Accesible por teclado. */
(function () {
  'use strict';

  var GLOBE = '<svg class="ico" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>';
  var CHEV = '<svg class="ico ico--sm langsel__chev" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var count = 0;
  var all = [];

  function build(host) {
    var id = 'langlist-' + (++count);
    var langs = window.I18n.langs;

    host.innerHTML = '';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'langsel__btn icon-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', id);
    btn.innerHTML = GLOBE + '<span class="langsel__cur" translate="no"></span>' + CHEV;
    var cur = btn.querySelector('.langsel__cur');

    var list = document.createElement('ul');
    list.className = 'langsel__list';
    list.id = id;
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;

    var opts = [];
    langs.forEach(function (l, i) {
      var li = document.createElement('li');
      li.id = id + '-' + i;
      li.className = 'langsel__opt';
      li.setAttribute('role', 'option');
      li.setAttribute('lang', l.html);
      li.setAttribute('translate', 'no');
      li.setAttribute('aria-selected', 'false');
      li.setAttribute('data-code', l.code);
      li.textContent = l.name;
      list.appendChild(li);
      opts.push(li);
    });

    host.appendChild(btn);
    host.appendChild(list);

    var active = 0;
    var isOpen = false;

    function selectedIndex() {
      var c = window.I18n.lang();
      for (var i = 0; i < langs.length; i++) if (langs[i].code === c) return i;
      return 0;
    }

    function setActive(i) {
      active = (i + opts.length) % opts.length;
      for (var k = 0; k < opts.length; k++) opts[k].classList.toggle('is-active', k === active);
      list.setAttribute('aria-activedescendant', opts[active].id);
      var o = opts[active];
      if (o.offsetTop < list.scrollTop) list.scrollTop = o.offsetTop;
      else if (o.offsetTop + o.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = o.offsetTop + o.offsetHeight - list.clientHeight;
    }

    function open() {
      if (isOpen) return;
      isOpen = true;
      host.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      setActive(selectedIndex());
      list.focus({ preventScroll: true });
    }

    function close(focusBtn) {
      if (!isOpen) return;
      isOpen = false;
      host.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      list.removeAttribute('aria-activedescendant');
      if (focusBtn) btn.focus();
    }

    function choose(i) {
      window.I18n.setLang(langs[i].code);
      close(true);
    }

    function refresh() {
      var s = selectedIndex();
      for (var k = 0; k < opts.length; k++) opts[k].setAttribute('aria-selected', k === s ? 'true' : 'false');
      cur.textContent = langs[s].name;
      cur.setAttribute('lang', langs[s].html);
      var label = window.I18n.ready() ? window.I18n.t('langLabel') : 'Idioma';
      btn.setAttribute('aria-label', label + ': ' + langs[s].name);
      list.setAttribute('aria-label', label);
    }

    btn.addEventListener('click', function () { if (isOpen) close(false); else open(); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
    });

    list.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (k === 'Home') { e.preventDefault(); setActive(0); }
      else if (k === 'End') { e.preventDefault(); setActive(opts.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
      else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (k === 'Tab') { close(false); }
    });

    list.addEventListener('click', function (e) {
      var li = e.target.closest ? e.target.closest('.langsel__opt') : null;
      if (li) choose(opts.indexOf(li));
    });

    list.addEventListener('pointermove', function (e) {
      var li = e.target.closest ? e.target.closest('.langsel__opt') : null;
      if (li) {
        var i = opts.indexOf(li);
        if (i !== active) setActive(i);
      }
    });

    document.addEventListener('pointerdown', function (e) {
      if (isOpen && !host.contains(e.target)) close(false);
    });

    host.addEventListener('focusout', function (e) {
      if (isOpen && e.relatedTarget && !host.contains(e.relatedTarget)) close(false);
    });

    all.push({ refresh: refresh });
    refresh();
  }

  function init() {
    var hosts = document.querySelectorAll('[data-langsel]');
    for (var i = 0; i < hosts.length; i++) build(hosts[i]);
    window.I18n.onChange(function () {
      for (var k = 0; k < all.length; k++) all[k].refresh();
    });
  }

  window.LangSel = { init: init };
})();
