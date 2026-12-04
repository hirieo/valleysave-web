/*
 * Esquema «Tu dispositivo -> Google Drive -> Otro dispositivo».
 * El SVG está en el HTML (se ve sin JS, con la tarjeta de partida en Drive). Este módulo mueve la tarjeta
 * por los dos arcos y hace pulsar el nodo que la recibe.
 *  - [data-sch="loop"]: bucle automático. Solo corre con el esquema a la vista y la pestaña activa.
 *  - Scheme.create(raíz): lo usa la demo, que decide ella cuándo se mueve la tarjeta.
 * Con prefers-reduced-motion no se anima nada: la tarjeta queda en Drive y los arcos se ven.
 * El logo de Drive no se toca: solo lo redimensiona el viewBox.
 */
(function () {
  'use strict';

  var EASE = 'cubic-bezier(.23, 1, .32, 1)';

  var reduce = false;
  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sin matchMedia */ }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function create(root) {
    var svg = root.querySelector('.sch__svg');
    if (!svg) return null;
    var arcs = [svg.querySelector('[data-arc="a"]'), svg.querySelector('[data-arc="b"]')];
    var rings = svg.querySelectorAll('.sch__ring');
    var card = svg.querySelector('.sch__card');

    return {
      reduce: reduce,

      // Latido del anillo del nodo i (0 tu dispositivo, 1 Drive, 2 otro dispositivo)
      pulse: function (i, bad) {
        var ring = rings[i];
        if (reduce || !ring || !ring.animate) return;
        ring.classList.toggle('is-bad', !!bad);
        ring.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.25)' }],
          { duration: 700, easing: EASE });
      },

      // La tarjeta recorre el arco seg (0 o 1); rev = en sentido contrario. Se resuelve al llegar.
      travel: function (seg, dur, rev) {
        var path = arcs[seg];
        if (reduce || !path || !card || !path.getTotalLength) return Promise.resolve();
        return new Promise(function (resolve) {
          var len = path.getTotalLength();
          var t0 = performance.now();
          card.setAttribute('opacity', '1');
          function frame(now) {
            var k = Math.min(1, (now - t0) / dur);
            var e = 1 - Math.pow(1 - k, 3);
            var p = path.getPointAtLength((rev ? 1 - e : e) * len);
            card.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
            if (k < 1) requestAnimationFrame(frame);
            else { card.setAttribute('opacity', '0'); resolve(); }
          }
          requestAnimationFrame(frame);
        });
      },

      hideCard: function () { if (card) card.setAttribute('opacity', '0'); }
    };
  }

  function startLoop(root) {
    var s = create(root);
    if (!s || reduce) return; // estático: tarjeta en Drive

    var inView = !('IntersectionObserver' in window);
    var live = false;
    var waiting = null;

    function update() {
      live = inView && !document.hidden;
      if (live && waiting) { var w = waiting; waiting = null; w(); }
    }

    // Cada paso espera a que el esquema esté a la vista y la pestaña activa
    function step(fn) {
      return function () {
        return (live ? Promise.resolve() : new Promise(function (r) { waiting = r; })).then(fn);
      };
    }

    var cycle = [
      step(function () { s.pulse(0); return s.travel(0, 1500, false); }),
      step(function () { s.pulse(1); return wait(500); }),
      step(function () { return s.travel(1, 1500, false); }),
      step(function () { s.pulse(2); return wait(1200); }),
      step(function () { s.pulse(2); return s.travel(1, 1500, true); }),
      step(function () { s.pulse(1); return wait(500); }),
      step(function () { return s.travel(0, 1500, true); }),
      step(function () { s.pulse(0); return wait(1200); })
    ];

    function run() {
      var chain = Promise.resolve();
      cycle.forEach(function (fn) { chain = chain.then(fn); });
      chain.then(run);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        update();
      }, { threshold: 0.2 }).observe(root);
    }
    document.addEventListener('visibilitychange', update);

    s.hideCard();
    update();
    run();
  }

  function init() {
    var loops = document.querySelectorAll('[data-sch="loop"]');
    Array.prototype.forEach.call(loops, startLoop);
  }

  window.Scheme = { create: create, init: init, wait: wait };
})();
