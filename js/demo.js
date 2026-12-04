/*
 * Demo simulada con tres pestañas: Sincronizar, Compartir y Cambio de anfitrión.
 * No hay red, ni inicio de sesión, ni archivos: todo es estado local de esta página.
 * Mueve la tarjeta por los arcos con Scheme.create (js/scheme.js). Con una acción en marcha, los botones
 * ignoran los clics (aria-disabled).
 * Los textos se guardan como claves (cadena o [clave, {parámetros}]) y se traducen al pintar, así que
 * un cambio de idioma solo repinta el texto: no reinicia ni corta una animación en curso.
 */
(function () {
  'use strict';

  var STEP_MS = 700;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  var ICON = {
    pc: '<rect class="sch__ico" x="-26" y="-22" width="52" height="34" rx="5"/><path class="sch__ico" d="M-10 20h20M0 12v8"/>',
    phone: '<rect class="sch__ico" x="-14" y="-26" width="28" height="52" rx="6"/><path class="sch__ico" d="M-4 18h8"/>',
    drive: '<image href="assets/images/google-drive-logo.png" x="-18" y="-18" width="36" height="36"/>',
    person: '<circle class="sch__ico" cx="0" cy="-6" r="9"/><path class="sch__ico" d="M-17 22c2-11 9-15 17-15s15 4 17 15"/>' +
      '<path class="dm-crown" d="M-11 -20l-3-11 8 5 6-9 6 9 8-5-3 11z"/>',
    farm: '<path class="sch__ico" d="M-20 2l20-17 20 17M-14 -3v23h28v-23M-4 20v-11h8v11"/>'
  };

  var CARD = {
    save: '<rect class="sch__card-bg" x="-16" y="-12" width="32" height="24" rx="5"/><path class="sch__card-ln" d="M-9 -4h18M-9 3h11"/>',
    mail: '<rect class="sch__card-bg" x="-16" y="-11" width="32" height="22" rx="4"/><path class="sch__card-ln" d="M-13 -7l13 9 13-9"/>',
    crown: '<path d="M-14 9l-4-15 10 6 8-12 8 12 10-6-4 15z" style="fill:#E8C766"/>'
  };

  var sch, busy = false, tab = 'sync', S;
  // Lo que se ve ahora, como claves: nodos, fichas y mensaje
  var view = { labels: ['', '', ''], chips: [{}, {}, {}], msg: null };

  function t(key) { return window.I18n && window.I18n.ready() ? window.I18n.t(key) : ''; }

  // Clave simple o [clave, {n: ...}]. {s} es siempre el verano y {step} el paso «Cambiar».
  function tx(d) {
    if (!d) return '';
    var a = typeof d === 'string' ? [d] : d;
    var s = t(a[0]);
    var p = a[1];
    if (p) for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) s = s.split('{' + k + '}').join(p[k]);
    return s.split('{s}').join(t('seasonSummer')).split('{step}').join(t('sSwap'));
  }

  function wait(ms) { return window.Scheme.wait(sch && sch.reduce ? 0 : ms); }

  function run(fn) {
    if (busy) return;
    busy = true;
    setButtons();
    fn().then(done, done);
    function done() { busy = false; setButtons(); }
  }

  // ---------- Pintado común ----------
  function paintChip(i) {
    var c = view.chips[i];
    $('dm-c' + i + 'a').textContent = tx(c.a);
    $('dm-c' + i + 'b').textContent = tx(c.b);
    $('dm-c' + i).className = 'dchip' + (c.k ? ' is-' + c.k : '');
  }
  function draw() {
    for (var i = 0; i < 3; i++) {
      $('dm-lbl' + i).textContent = tx(view.labels[i]);
      paintChip(i);
    }
    $('dm-msg').textContent = tx(view.msg);
    all('#dm-steps [data-k], #dm-ctrl [data-k]').forEach(function (el) { el.textContent = tx(el.getAttribute('data-k')); });
  }

  function setNodes(icons, labels) {
    for (var i = 0; i < 3; i++) {
      $('dm-ico' + i).innerHTML = ICON[icons[i]];
      view.labels[i] = labels[i];
    }
  }
  function setCard(kind) { $('dm-card').innerHTML = CARD[kind]; }
  function chip(i, a, b, k) {
    view.chips[i] = { a: a, b: b, k: k };
    paintChip(i);
  }
  // Los nombres con «§» delante son etiquetas de grupo; el resto, pasos
  function setSteps(names) {
    $('dm-steps').innerHTML = names.map(function (n, i) {
      if (n.charAt(0) === '§') return (i ? '<li class="dstep-br" aria-hidden="true"></li>' : '') + '<li class="dstep-lbl" data-k="' + n.slice(1) + '"></li>';
      return '<li class="dstep" data-k="' + n + '"></li>';
    }).join('');
  }
  function setCtrl(buttons) {
    $('dm-ctrl').innerHTML = buttons.map(function (b) {
      return '<button class="abtn' + b[1] + '" type="button" data-a="' + b[0] + '" data-k="' + b[2] + '"></button>';
    }).join('');
  }
  function step(i, cls) {
    var li = $('dm-steps').querySelectorAll('.dstep, .dstep-lbl')[i];
    if (li && li.classList.contains('dstep')) li.className = 'dstep' + (cls ? ' ' + cls : '');
  }
  function clearSteps() { all('#dm-steps .dstep').forEach(function (li) { li.className = 'dstep'; }); }
  function say(d) { view.msg = d; $('dm-msg').textContent = tx(d); }
  function crown(i) {
    for (var n = 0; n < 3; n++) {
      var c = $('dm-ico' + n).querySelector('.dm-crown');
      if (c) c.style.display = n === i ? '' : 'none';
    }
  }
  function DAY(n) { return ['demoDay', { n: n }]; }

  // Recorre los pasos de from a to; failAt marca uno en rojo y se detiene
  function walk(from, to, failAt, msgs) {
    var chain = Promise.resolve(true);
    for (var i = from; i < to; i++) {
      (function (i) {
        chain = chain.then(function (ok) {
          if (!ok) return false;
          step(i, 'is-now');
          if (msgs && msgs[i]) say(msgs[i]);
          return wait(msgs ? STEP_MS + 500 : STEP_MS).then(function () {
            if (i === failAt) { step(i, 'is-fail'); return false; }
            step(i, 'is-done');
            return true;
          });
        });
      })(i);
    }
    return chain;
  }

  // ---------- Sincronizar ----------
  // Índices de pasos: 1-3 al subir, 5-9 al descargar (0 y 4 son etiquetas)
  var UP = 1, DOWN = 5, SWAP = 8;
  var sync = {
    fresh: function () { return { pc: 18, drive: 12, other: 12 }; },
    setup: function () {
      setNodes(['pc', 'drive', 'phone'], ['flowDevice', 'flowDrive', 'flowOther']);
      setCard('save');
      setSteps(['§dmStUp', 'dmSCheck', 'dmSUpload', 'dmSPublish', '§dmStDown', 'sPrep', 'sValid', 'sBackup', 'sSwap', 'sVerify']);
      $('dm-tag2').hidden = true;
      $('dm-opt').hidden = true;
      setCtrl([['up', ' abtn--fill', 'demoUp'], ['down', ' abtn--fill abtn--blue', 'demoDown'],
        ['cut', ' abtn--fill abtn--warn', 'demoFail'], ['reset', '', 'demoReset']]);
      S = sync.fresh();
      sync.paint();
      say('dmSyIdle');
      draw();
    },
    paint: function () {
      chip(0, DAY(S.pc), 'demoNew', 'ok');
      chip(1, DAY(S.drive), S.drive === S.pc ? 'demoNew' : 'demoOld', S.drive === S.pc ? 'ok' : '');
      if (S.other === S.drive) chip(2, DAY(S.other), S.other === S.pc ? 'demoSynced' : 'demoOld', S.other === S.pc ? 'ok' : '');
      else chip(2, DAY(S.other), 'demoAhead', 'warn');
    },
    up: function () {
      if (S.drive === S.pc) { S.pc += 1; sync.paint(); }
      clearSteps();
      step(UP, 'is-now');
      say('dmSyUp1');
      return wait(STEP_MS).then(function () {
        step(UP, 'is-done');
        step(UP + 1, 'is-now');
        say('dmSyUp2');
        sch.pulse(0);
        return sch.travel(0, 1600, false);
      }).then(function () {
        step(UP + 1, 'is-done');
        step(UP + 2, 'is-now');
        sch.pulse(1);
        say('dmSyUp3');
        return wait(STEP_MS + 300);
      }).then(function () {
        step(UP + 2, 'is-done');
        S.drive = S.pc;
        sync.paint();
        say('dmSyUpOk');
        return wait(700);
      });
    },
    down: function (failAt) {
      var first = S.drive === S.other ? sync.up() : Promise.resolve(clearSteps());
      return first.then(function () {
        for (var i = DOWN; i <= DOWN + 4; i++) step(i, '');
        step(DOWN, 'is-now');
        say('dmSyDn1');
        return sch.travel(1, 1600, false);
      }).then(function () {
        step(DOWN, 'is-done');
        sch.pulse(2);
        return walk(DOWN + 1, DOWN + 5, failAt, { 6: 'dmSyDn2', 7: 'dmSyDn3', 8: 'dmSyDn4', 9: 'dmSyDn5' });
      }).then(function (ok) {
        if (ok) {
          S.other = S.drive;
          sync.paint();
          say('dmSyDnOk');
          return null;
        }
        sch.pulse(2, true);
        chip(2, 'demoCut', 'dmSyRestoring', 'bad');
        say('dmSyCut');
        return wait(1800).then(function () {
          step(SWAP, ''); step(SWAP + 1, '');
          chip(2, DAY(S.other), 'demoIntact', 'warn');
          say('dmSyCutEnd');
        });
      });
    },
    act: function (a) {
      if (a === 'up') run(sync.up);
      else if (a === 'down') run(function () { return sync.down(-1); });
      else if (a === 'cut') run(function () { return sync.down(SWAP); });
      else if (a === 'reset') run(function () { sch.hideCard(); sync.setup(); return Promise.resolve(); });
    }
  };

  // ---------- Compartir ----------
  // Dos tiempos: tú das permiso (pasos 1-3) y tu amigo la añade en su ValleySave (pasos 5-7)
  var share = {
    role: 'read',
    setup: function () {
      setNodes(['person', 'drive', 'person'], ['dmShYou', 'dmShDrive', 'dmShFriend']);
      crown(-1);
      setCard('mail');
      setSteps(['§dmShStYou', 'dmShS1', 'dmShS2', 'dmShS3', '§dmShStFriend', 'dmShS5', 'dmShS6', 'dmShS7']);
      $('dm-tag2').hidden = true;
      $('dm-opt').hidden = false;
      setCtrl([['share', ' abtn--fill', 'dmShBtn1'], ['add', ' abtn--fill abtn--blue', 'dmShBtn2'],
        ['unshare', ' abtn--fill abtn--warn', 'dmShBtnStop'], ['reset', '', 'demoReset']]);
      S = { st: 0 }; // 0 sin compartir, 1 con permiso, 2 añadida por el amigo
      share.paint();
      say('dmShIntro');
      draw();
    },
    paint: function () {
      chip(0, 'dmShOwner', 'dmShOwnerSub', 'ok');
      chip(1, 'dmShFolder', S.st ? 'dmShWith1' : 'dmShOnlyYou', S.st ? 'ok' : '');
      if (S.st === 0) chip(2, 'dmShNoAccess', 'dmShNoSee', '');
      else if (S.st === 1) chip(2, 'dmShHasPerm', 'dmShNotAdded', 'warn');
      else chip(2, 'dmShInList', S.role === 'read' ? 'dmShDlRead' : 'dmShDlSync', 'ok');
    },
    give: function () {
      if (S.st) { say('dmShAlready'); return Promise.resolve(); }
      S.role = share.role;
      clearSteps();
      return walk(1, 4, -1, {
        1: 'dmShM1',
        2: 'dmShM2',
        3: S.role === 'read' ? 'dmShM3Read' : 'dmShM3Sync'
      }).then(function () {
        sch.pulse(0);
        say('dmShGoogle');
        return sch.travel(0, 1300, false);
      }).then(function () {
        sch.pulse(1);
        S.st = 1;
        share.paint();
        say('dmShDone');
      });
    },
    add: function () {
      if (S.st === 0) { say('dmShFirst'); return Promise.resolve(); }
      if (S.st === 2) { say('dmShHas'); return Promise.resolve(); }
      return walk(5, 7, -1, { 5: 'dmShA5', 6: 'dmShA6' }).then(function () {
        step(7, 'is-now');
        say('dmShA7');
        return sch.travel(1, 1300, false);
      }).then(function () {
        step(7, 'is-done');
        sch.pulse(2);
        S.st = 2;
        share.paint();
        say(S.role === 'read' ? 'dmShEndRead' : 'dmShEndSync');
      });
    },
    stop: function () {
      if (!S.st) { say('dmShNever'); return Promise.resolve(); }
      sch.pulse(1, true);
      return sch.travel(0, 1100, true).then(function () {
        S.st = 0;
        clearSteps();
        share.paint();
        say('dmShStopped');
      });
    },
    act: function (a) {
      if (a === 'share') run(share.give);
      else if (a === 'add') run(share.add);
      else if (a === 'unshare') run(share.stop);
      else if (a === 'reset') run(function () { sch.hideCard(); share.setup(); return Promise.resolve(); });
    }
  };

  // ---------- Cambio de anfitrión ----------
  // Pasos reales de HostSwapService: analizar (solo lectura) y después copia, cambio en sitio y verificación
  var host = {
    setup: function () {
      setNodes(['person', 'farm', 'person'], ['dmHoCur', 'dmHoFarmLbl', 'dmHoGuest']);
      crown(0);
      setCard('crown');
      setSteps(['§dmHoStAnalyze', 'dmHoS1', 'dmHoS2', 'dmHoS3', '§sSwap', 'dmHoS5', 'dmHoS6', 'dmHoS7', 'sVerify']);
      $('dm-tag2').hidden = false;
      $('dm-opt').hidden = true;
      setCtrl([['swap', ' abtn--fill', 'dmHoBtn'], ['fail', ' abtn--fill abtn--warn', 'dmHoBtnFail'], ['reset', '', 'demoReset']]);
      S = { h: 0 };
      host.paint();
      say('dmHoIntro');
      draw();
    },
    paint: function () {
      chip(0, S.h === 0 ? 'dmHoHost' : 'dmHoFarmer', S.h === 0 ? 'dmHoBig' : 'dmHoCabin', S.h === 0 ? 'ok' : '');
      chip(1, 'dmHoFarmName', DAY(18), '');
      chip(2, S.h === 2 ? 'dmHoHost' : 'dmHoFarmer', S.h === 2 ? 'dmHoBig' : 'dmHoOwnCabin', S.h === 2 ? 'ok' : '');
    },
    go: function (failAt) {
      if (S.h === 2) { say('dmHoAlready'); return Promise.resolve(); }
      clearSteps();
      sch.pulse(1);
      return walk(1, 4, -1, { 1: 'dmHoM1', 2: 'dmHoM2', 3: 'dmHoM3' }).then(function () {
        chip(1, 'dmHoOkChip', 'dmHoMoves', 'warn');
        say('dmHoConfirm');
        return wait(1400);
      }).then(function () {
        return walk(5, 6, -1, { 5: 'dmHoM5' });
      }).then(function () {
        step(6, 'is-now');
        say('dmHoM6');
        crown(-1);
        sch.pulse(0);
        return sch.travel(0, 1100, false);
      }).then(function () {
        return sch.travel(1, 1100, false);
      }).then(function () {
        step(6, 'is-done');
        crown(2);
        sch.pulse(2);
        return walk(7, 9, failAt, { 7: 'dmHoM7', 8: 'dmHoM8' });
      }).then(function (ok) {
        if (ok) {
          S.h = 2;
          host.paint();
          chip(1, 'dmHoFarmName', 'dmHoSame', 'ok');
          say('dmHoDone');
          return null;
        }
        sch.pulse(1, true);
        chip(1, 'dmHoFailChip', 'dmHoDiscard', 'bad');
        say('dmHoFailMsg');
        crown(-1);
        return sch.travel(1, 900, true).then(function () { return sch.travel(0, 900, true); }).then(function () {
          crown(0);
          for (var i = 6; i <= 8; i++) step(i, '');
          host.paint();
          chip(1, 'dmHoFarmName', 'demoIntact', 'warn');
          say('dmHoFailEnd');
        });
      });
    },
    act: function (a) {
      if (a === 'swap') run(function () { return host.go(-1); });
      else if (a === 'fail') run(function () { return host.go(8); });
      else if (a === 'reset') run(function () { sch.hideCard(); host.setup(); return Promise.resolve(); });
    }
  };

  var MODES = { sync: sync, share: share, host: host };
  var ORDER = ['sync', 'share', 'host'];

  function setButtons() {
    all('#dm-ctrl button, .dtabs button, #dm-opt button').forEach(function (b) {
      b.setAttribute('aria-disabled', busy ? 'true' : 'false');
    });
  }

  function select(name) {
    if (busy || name === tab && S) return;
    tab = name;
    all('.dtabs button').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    sch.hideCard();
    crown(-1);
    MODES[name].setup();
  }

  function init() {
    var root = $('dm-sch');
    if (!root || !window.Scheme) return;
    sch = window.Scheme.create(root);
    if (!sch) return;

    $('dm-ctrl').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !busy) MODES[tab].act(b.dataset.a);
    });
    all('.dtabs button').forEach(function (b) {
      b.addEventListener('click', function () { select(b.dataset.tab); });
      // Flechas izquierda y derecha mueven entre pestañas
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d || busy) return;
        e.preventDefault();
        var next = ORDER[(ORDER.indexOf(b.dataset.tab) + d + ORDER.length) % ORDER.length];
        select(next);
        var nb = document.querySelector('.dtabs button[data-tab="' + next + '"]');
        if (nb) nb.focus();
      });
    });
    all('#dm-opt button').forEach(function (b) {
      b.addEventListener('click', function () {
        if (busy) return;
        share.role = b.dataset.role;
        all('#dm-opt button').forEach(function (x) {
          x.setAttribute('aria-checked', x === b ? 'true' : 'false');
        });
      });
    });

    S = null;
    select('sync');
    if (window.I18n) window.I18n.onChange(draw);
  }

  window.Demo = { init: init };
})();
