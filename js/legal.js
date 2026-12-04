/*
 * Páginas legales: el texto en español y en inglés está en el HTML; aquí solo se oculta el idioma no elegido.
 * En los demás idiomas se muestra la versión inglesa con un aviso corto traducido.
 */
(function () {
  'use strict';

  var notice = null;

  function show(lang) {
    var shown = lang === 'es' ? 'es' : 'en';
    var docs = document.querySelectorAll('.legal__doc');
    for (var i = 0; i < docs.length; i++) {
      docs[i].hidden = docs[i].getAttribute('lang') !== shown;
    }
    if (!notice) notice = document.getElementById('legal-notice');
    if (notice) notice.hidden = lang === 'es' || lang === 'en';
  }

  window.I18n.onChange(show);
})();
