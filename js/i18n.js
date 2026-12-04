/*
 * Idiomas: 14. El HTML se sirve en español. Cada idioma vive en js/i18n/<código>.js
 * y se carga bajo demanda con un <script> (funciona también abriendo los archivos desde el disco).
 * Los textos salen de los ARB de la app cuando existen (ver plan/build-i18n.js).
 */
(function () {
  'use strict';

  // Código del archivo, nombre nativo y valor de <html lang>
  var LANGS = [
    { code: 'es', name: 'Español', html: 'es' },
    { code: 'en', name: 'English', html: 'en' },
    { code: 'de', name: 'Deutsch', html: 'de' },
    { code: 'eu', name: 'Euskara', html: 'eu' },
    { code: 'fr', name: 'Français', html: 'fr' },
    { code: 'it', name: 'Italiano', html: 'it' },
    { code: 'ja', name: '日本語', html: 'ja' },
    { code: 'ko', name: '한국어', html: 'ko' },
    { code: 'pt', name: 'Português', html: 'pt' },
    { code: 'ru', name: 'Русский', html: 'ru' },
    { code: 'th', name: 'ไทย', html: 'th' },
    { code: 'uk', name: 'Українська', html: 'uk' },
    { code: 'zh', name: '简体中文', html: 'zh-Hans' },
    { code: 'zh-Hant', name: '繁體中文', html: 'zh-Hant' }
  ];

  var KEY = 'valleysave.lang';
  var packs = {};
  var waiters = {};
  var current = 'es';
  var wanted = 'es';
  var listeners = [];
  var base = '';
  var ver = ''; // ?v= de este script: los paquetes de idioma se piden con la misma versión

  // Carpeta de los paquetes: junto a este script (sirve también para rutas absolutas de la 404)
  try {
    var me = document.currentScript;
    if (me && me.src) {
      base = me.src.replace(/[^\/]*$/, '') + 'i18n/';
      ver = (me.src.match(/\?v=[^&#]*/) || [''])[0];
    }
  } catch (e) { /* sin currentScript */ }
  if (!base) base = 'js/i18n/';

  window.I18N_PACK = function (code, dict) {
    packs[code] = dict;
    var list = waiters[code] || [];
    delete waiters[code];
    for (var i = 0; i < list.length; i++) list[i](true);
  };

  function known(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return null;
  }

  function load(code, cb) {
    if (packs[code]) { cb(true); return; }
    if (waiters[code]) { waiters[code].push(cb); return; }
    waiters[code] = [cb];
    var s = document.createElement('script');
    s.src = base + code + '.js' + ver;
    s.async = true;
    s.onerror = function () {
      var list = waiters[code] || [];
      delete waiters[code];
      for (var i = 0; i < list.length; i++) list[i](false);
    };
    document.head.appendChild(s);
  }

  function store(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* sin almacenamiento */ } }
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }

  // Idioma por defecto según navigator.languages; el chino tradicional se reconoce por zh-TW, zh-HK, zh-MO o Hant
  function detect() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || ''];
    for (var i = 0; i < list.length; i++) {
      var tag = String(list[i] || '').toLowerCase();
      if (!tag) continue;
      if (tag.indexOf('zh') === 0) {
        return /hant|-tw|-hk|-mo/.test(tag) ? 'zh-Hant' : 'zh';
      }
      var two = tag.slice(0, 2);
      if (known(two)) return two;
    }
    return list.length && list[0] ? 'en' : 'es';
  }

  function initialLang() {
    var s = stored();
    if (s && known(s)) return s;
    return detect();
  }

  function t(key) {
    var d = packs[current];
    if (d && d[key] !== undefined) return d[key];
    if (packs.en && packs.en[key] !== undefined) return packs.en[key];
    if (packs.es && packs.es[key] !== undefined) return packs.es[key];
    return key;
  }

  function pageTitle(lang) {
    var b = document.body;
    if (!b) return null;
    var v = b.getAttribute('data-title-' + lang) || b.getAttribute('data-title-en');
    if (v) return v;
    return null;
  }

  function apply() {
    var d = packs[current];
    var info = known(current);
    document.documentElement.lang = info.html;

    var ttl = pageTitle(current);
    if (ttl) document.title = ttl;
    else if (d.title) document.title = d.title;

    var i, el, v, nodes = document.querySelectorAll('[data-i18n]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      v = d[el.getAttribute('data-i18n')];
      if (v !== undefined) el.textContent = v;
    }
    nodes = document.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      v = d[el.getAttribute('data-i18n-aria')];
      if (v !== undefined) el.setAttribute('aria-label', v);
    }
    nodes = document.querySelectorAll('[data-i18n-alt]');
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      v = d[el.getAttribute('data-i18n-alt')];
      if (v !== undefined) el.setAttribute('alt', v);
    }
    for (i = 0; i < listeners.length; i++) listeners[i](current);
  }

  function setLang(code, save) {
    if (!known(code)) return;
    wanted = code;
    load(code, function (ok) {
      if (wanted !== code) return; // llegó tarde: el usuario ya pidió otro
      if (!ok) {
        if (code !== 'en' && !packs[current]) { setLang('en', false); }
        return;
      }
      current = code;
      if (save) store(code);
      apply();
    });
  }

  window.I18n = {
    langs: LANGS,
    t: t,
    lang: function () { return current; },
    ready: function () { return !!packs[current] && current === wanted; },
    setLang: function (code) { setLang(code, true); },
    onChange: function (fn) { listeners.push(fn); },
    init: function () { setLang(initialLang(), false); }
  };
})();
