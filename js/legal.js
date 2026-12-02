/* Páginas legales: el texto en es y en está en el HTML; aquí solo se oculta el idioma no elegido. */
(function () {
  'use strict';

  function show(lang) {
    var docs = document.querySelectorAll('.legal__doc');
    for (var i = 0; i < docs.length; i++) {
      docs[i].hidden = docs[i].getAttribute('lang') !== lang;
    }
  }

  window.I18n.onChange(show);
})();
