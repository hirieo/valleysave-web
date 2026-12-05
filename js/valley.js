/* Valle estacional en canvas. Port de valley_base_painter.dart y season_particles_painter.dart. */
(function () {
  'use strict';

  var PI = Math.PI;
  var TAU = PI * 2;
  var STEP = 1 / 60; // las partículas de la app avanzan por fotograma a 60 fps
  // Se pinta a 30 fps como máximo: las partículas son lentas y así el móvil no se calienta ni deja de responder.
  // La velocidad no cambia: la física sigue avanzando a pasos de STEP.
  var FRAME_MS = 1000 / 30 - 2;

  /* Datos por estación (season_state.dart) */
  var SEASONS = {
    initial: { skyTop: '#093375', skyMid: '#2E9DE6', skyBottom: '#7DF1E1', hillBack: '#5BAF3B', hill: '#3A6324',
      starOpacity: 0.75, accent: '#7AB8A0', mountainFar: '#688A6E', mountainNear: '#3A6324' },
    spring: { skyTop: '#221040', skyMid: '#6030A0', skyBottom: '#D04898', hillBack: '#4A8A2A', hill: '#2E5A18',
      starOpacity: 0.65, accent: '#F0B8C8', mountainFar: '#5030A0', mountainNear: '#902870' },
    summer: { skyTop: '#0D1A38', skyMid: '#1A3A5A', skyBottom: '#2A5870', hillBack: '#5BAF3B', hill: '#3A6324',
      starOpacity: 0.45, accent: '#F0D060', mountainFar: '#3A6850', mountainNear: '#284830' },
    fall: { skyTop: '#130A02', skyMid: '#3A1806', skyBottom: '#6A2C0C', hillBack: '#E06010', hill: '#9A3808',
      starOpacity: 0.70, accent: '#E8783A', mountainFar: '#1A0A02', mountainNear: '#4A1C06' },
    winter: { skyTop: '#04060F', skyMid: '#0A1428', skyBottom: '#121E3A', hillBack: '#A8C8E0', hill: '#F0F8FF',
      starOpacity: 0.90, accent: '#90C8F0', mountainFar: '#243850', mountainNear: '#507898' }
  };
  var ORDER = ['initial', 'spring', 'summer', 'fall', 'winter'];

  var canvas, ctx, W = 0, H = 0, dpr = 1;
  var season = 'initial';
  var stars = [], clouds = [], particles = [];
  var t = 0, acc = 0, last = 0, raf = 0, running = false, reduced = false;
  var lastW = 0, lastH = 0, resizeQueued = false;
  var hasFilter = false;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(n) { return Math.floor(Math.random() * n); }
  function pick(a) { return a[randInt(a.length)]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, k) { return a + (b - a) * k; }

  /* '#RRGGBB' + alfa -> 'rgba()' */
  var rgbCache = {};
  function rgb(hex) {
    var c = rgbCache[hex];
    if (!c) {
      var n = parseInt(hex.slice(1), 16);
      c = rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return c;
  }
  function rgba(hex, a) {
    var c = rgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a < 0 ? 0 : a > 1 ? 1 : a) + ')';
  }

  /* ---------- Generación ---------- */

  function generateStars(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({
        xFrac: Math.random(),
        yFrac: Math.random() * Math.random(),
        radius: 0.6 + Math.random() * 1.2,
        speed: 0.4 + Math.random() * 1.2,
        phase: Math.random() * TAU,
        baseOpacity: 0.4 + Math.random() * 0.6,
        hasCross: Math.random() > 0.5
      });
    }
    return out;
  }

  function generateClouds(n) {
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({
        xFrac: Math.random(),
        yFrac: Math.random(),
        width: 180 + Math.random() * 220,
        speed: 0.015 + Math.random() * 0.025
      });
    }
    return out;
  }

  function createParticles(s, w, h) {
    var out = [], i, p;
    var k = w < 700 ? 0.6 : 1; // pantallas estrechas: menos partículas
    function n(c) { return Math.round(c * k); }
    if (s === 'spring') {
      var pc = ['#FFB7C5', '#F898B8', '#E878A8', '#E888AA', '#E8B0D8', '#D8A0E0', '#C878C0'];
      for (i = 0; i < n(90); i++) {
        out.push({ kind: 'petal', x: rand(0, w), y: rand(-h, h), vx: rand(-0.4, 0.4), vy: rand(0.15, 0.5),
          size: rand(7, 15), rotSpeed: rand(-0.022, 0.022), opacity: rand(0.55, 0.85), drift: rand(1.5, 3.5),
          phase: rand(0, TAU), angle: 0, color: pick(pc) });
      }
    } else if (s === 'summer') {
      var fc = ['#FFE87A', '#A8FF78', '#78FFD6', '#E8D848'];
      for (i = 0; i < n(55); i++) {
        out.push({ kind: 'firefly', x: rand(0, w), y: rand(0.45 * h, 0.95 * h), vx: rand(-0.2, 0.2), vy: rand(-0.08, -0.02),
          size: rand(3, 6), opacity: rand(0.7, 1), phase: rand(0, TAU), pulseSpeed: rand(1.5, 3.5),
          drift: rand(0.5, 1.2), driftPhase: rand(0, TAU), trail: [], color: pick(fc) });
      }
      for (i = 0; i < n(70); i++) {
        out.push({ kind: 'pollen', x: rand(0, w), y: rand(0, h), vx: rand(-0.15, 0.15), vy: rand(-0.4, -0.1),
          size: rand(1.2, 2.8), opacity: rand(0.3, 0.7), phase: rand(0, TAU),
          color: Math.random() < 0.5 ? '#F8F0B0' : '#D8F0A0' });
      }
    } else if (s === 'fall') {
      var lc = ['#C8602A', '#E8783A', '#D4A030', '#8B2520', '#C84818', '#E8B030'];
      for (i = 0; i < n(90); i++) {
        var big = Math.random() > 0.65;
        out.push({ kind: 'leaf', x: rand(0, w), y: rand(-h, 0.5 * h),
          vx: big ? rand(-1, 5.5) : rand(-1.5, 2), vy: big ? rand(1.2, 3) : rand(0.3, 1.2),
          size: big ? rand(9, 18) : rand(4, 9), rotSpeed: rand(-0.09, 0.09), opacity: rand(0.55, 0.95),
          drift: big ? rand(1.2, 2.8) : rand(0.3, 1.2), phase: rand(0, TAU), angle: 0,
          canFlip: Math.random() > 0.7, flipCooldown: randInt(300) + 60, flipX: 1,
          isFlipping: false, flipProgress: 0, color: pick(lc) });
      }
    } else if (s === 'winter') {
      for (i = 0; i < n(110); i++) {
        var bigF = Math.random() > 0.65;
        out.push({ kind: 'flake', x: rand(0, w), y: rand(-h, h), vx: rand(-0.3, 0.3),
          vy: bigF ? rand(0.8, 1.8) : rand(0.3, 0.9), size: bigF ? rand(5, 11) : rand(1.5, 4),
          rotSpeed: rand(-0.02, 0.02), opacity: rand(0.4, bigF ? 0.9 : 0.6), drift: rand(0.2, 0.7),
          phase: rand(0, TAU), angle: 0, color: '#E8F4FF' });
      }
    }
    return out;
  }

  /* ---------- Movimiento de partículas (un paso = un fotograma a 60 fps) ---------- */

  function stepParticle(p) {
    switch (p.kind) {
      case 'petal':
        p.angle += p.rotSpeed;
        p.x += p.vx + Math.sin(t * 0.5 + p.phase) * p.drift;
        p.y += p.vy;
        if (p.y > H + 20) { p.y = -20; p.x = rand(0, W); }
        break;
      case 'firefly':
        p.trail.unshift({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.pop();
        p.x += p.vx + Math.sin(t * 0.6 + p.driftPhase) * p.drift;
        p.y += p.vy;
        if (p.y < -10) { p.y = 0.95 * H; p.x = rand(0, W); }
        if (p.x < 0) p.x = W;
        if (p.x > W) p.x = 0;
        break;
      case 'pollen':
        p.x += p.vx + Math.sin(t * 0.4 + p.phase) * 0.2;
        p.y += p.vy;
        if (p.y < -10) { p.y = H; p.x = rand(0, W); }
        break;
      case 'leaf':
        var gust = Math.pow(Math.max(0, Math.sin(t * 0.25)), 5) * 5.5;
        p.angle += p.rotSpeed * (1 + gust * 0.4);
        p.x += p.vx + Math.sin(t * 0.7 + p.phase) * p.drift + gust;
        p.y += p.vy + gust * 0.15;
        if (p.canFlip) {
          if (p.isFlipping) {
            p.flipProgress += 0.035;
            p.flipX = 1 - 0.45 * Math.sin(p.flipProgress * PI);
            if (p.flipProgress >= 1) {
              p.isFlipping = false; p.flipX = 1; p.flipProgress = 0; p.flipCooldown = randInt(300) + 150;
            }
          } else {
            p.flipCooldown--;
            if (p.flipCooldown <= 0) { p.isFlipping = true; p.flipProgress = 0; }
          }
        }
        if (p.y > H + 20) { p.y = rand(-60, -5); p.x = rand(0, W); }
        else if (p.x > W + 40) { p.x = rand(-40, -5); p.y = rand(0, 0.9 * H); }
        else if (p.x < -40) { p.x = W + rand(5, 40); p.y = rand(0, 0.9 * H); }
        break;
      case 'flake':
        p.angle += p.rotSpeed;
        p.x += p.vx + Math.sin(t * 0.3 + p.phase) * p.drift;
        p.y += p.vy;
        if (p.y > H + 10) { p.y = -10; p.x = rand(0, W); }
        break;
    }
  }

  /* ---------- Capa base ---------- */

  function drawSky(S) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (season === 'initial') {
      g.addColorStop(0, '#093375'); g.addColorStop(0.25, '#1970C2'); g.addColorStop(0.5, '#2E9DE6');
      g.addColorStop(0.75, '#55C5F0'); g.addColorStop(1, '#7DF1E1');
    } else {
      g.addColorStop(0, S.skyTop); g.addColorStop(0.5, S.skyMid); g.addColorStop(1, S.skyBottom);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawStars(S) {
    var white = '#FFFFFF';
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.05 + 0.95 * ((Math.sin(t * s.speed + s.phase) + 1) / 2);
      var alpha = clamp(S.starOpacity * tw * s.baseOpacity, 0, 1);
      var r = s.radius * (0.65 + 0.35 * tw);
      var cx = s.xFrac * W, cy = s.yFrac * H * 0.62;
      if (season === 'initial' && alpha > 0.45 && r > 0.9) {
        var hr = r * 5.5 * tw;
        var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, hr);
        hg.addColorStop(0, rgba('#C8E6FF', alpha * 0.38));
        hg.addColorStop(1, 'rgba(200,230,255,0)');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = rgba(white, alpha);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
      if (s.hasCross && r > 1.0 && alpha > 0.5) {
        ctx.strokeStyle = rgba(white, alpha * 0.55);
        ctx.lineWidth = r * 0.22;
        ctx.lineCap = 'round';
        var arm = r * 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy - arm); ctx.lineTo(cx, cy + arm);
        ctx.moveTo(cx - arm, cy); ctx.lineTo(cx + arm, cy);
        ctx.stroke();
        ctx.save();
        ctx.translate(cx, cy); ctx.rotate(PI / 4);
        var a2 = arm * 0.65;
        ctx.beginPath();
        ctx.moveTo(0, -a2); ctx.lineTo(0, a2);
        ctx.moveTo(-a2, 0); ctx.lineTo(a2, 0);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawSummerMoon(S) {
    var cx = W * 0.82, cy = H * 0.14, r = Math.min(W, H) * 0.06;
    var pulse = 0.95 + 0.05 * Math.sin(t * 0.4);
    var hr = r * 3.5 * pulse;
    var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, hr);
    hg.addColorStop(0, rgba(S.accent, 0.12));
    hg.addColorStop(1, rgba(S.accent, 0));
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(cx, cy, hr, 0, TAU); ctx.fill();
    var fx = cx - 0.3 * r, fy = cy - 0.3 * r;
    var cg = ctx.createRadialGradient(fx, fy, 0, fx, fy, r);
    cg.addColorStop(0, 'rgba(255,255,255,0.9)');
    cg.addColorStop(1, rgba(S.accent, 0.75));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  }

  function drawFallMoon() {
    var cx = W * 0.88, cy = H * 0.12, mr = 22;
    if (hasFilter) {
      ctx.save();
      ctx.filter = 'blur(18px)';
      ctx.fillStyle = rgba('#E8D060', 0.15);
      ctx.beginPath(); ctx.arc(cx, cy, mr + 18, 0, TAU); ctx.fill();
      ctx.restore();
    } else {
      var hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, mr + 36);
      hg.addColorStop(0, rgba('#E8D060', 0.15));
      hg.addColorStop(1, 'rgba(232,208,96,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(cx, cy, mr + 36, 0, TAU); ctx.fill();
    }
    var fx = cx - 0.25 * mr, fy = cy - 0.25 * mr;
    var cg = ctx.createRadialGradient(fx, fy, 0, fx, fy, mr);
    cg.addColorStop(0, '#FFF8D8');
    cg.addColorStop(1, '#E8D870');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, mr, 0, TAU); ctx.fill();
  }

  function drawShootingStar() {
    var period = 13, visible = 2.5;
    var cycle = t % period;
    if (cycle > visible) return;
    var progress = cycle / visible;
    var i = Math.floor(t / period);
    var sx = W * (0.08 + ((i * 0.4273) % 1) * 0.55);
    var sy = H * (0.04 + ((i * 0.6719) % 1) * 0.18);
    var ex = sx + W * 0.28, ey = sy + H * 0.13;
    var hx = lerp(sx, ex, progress), hy = lerp(sy, ey, progress);
    var alpha = progress < 0.12 ? progress / 0.12 : progress > 0.75 ? (1 - progress) / 0.25 : 1;
    alpha = clamp(alpha, 0, 1);
    var tp = clamp(progress - 0.25, 0, 1);
    var tx = lerp(sx, ex, tp), ty = lerp(sy, ey, tp);
    var g = ctx.createLinearGradient(tx, ty, hx, hy);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(1, 'rgba(255,255,255,' + (alpha * 0.75) + ')');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,' + (alpha * 0.95) + ')';
    ctx.beginPath(); ctx.arc(hx, hy, 1.4, 0, TAU); ctx.fill();
  }

  function drawTwilightGlow() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.55, 'rgba(160,104,32,0)');
    g.addColorStop(0.8, rgba('#A06820', 0.10));
    g.addColorStop(1, rgba('#6040A0', 0.08));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawMountainLayer(color, baseY, amp1, amp2, freq, offset) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += 3) {
      var y = H * baseY - H * amp1 * Math.sin(x / W * PI * freq + offset)
                        - H * amp2 * Math.sin(x / W * PI * freq * 1.7 + offset + 1.4);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawMountains(S) {
    drawMountainLayer(rgba(S.mountainFar, 0.82), 0.53, 0.058, 0.032, 2.6, 0.5);
    drawMountainLayer(rgba(S.mountainNear, 0.90), 0.58, 0.068, 0.040, 2.0, 1.8);
  }

  function drawClouds() {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i];
      var x = (c.xFrac * W + t * c.speed * 3) % (W + 300) - 150;
      var y = c.yFrac * H * 0.45;
      var w = c.width, h = w * 0.38;
      ctx.beginPath(); ctx.ellipse(x, y, w / 2, h / 2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - 0.28 * w, y + 0.15 * h, 0.62 * w / 2, 0.8 * h / 2, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + 0.28 * w, y + 0.10 * h, 0.58 * w / 2, 0.75 * h / 2, 0, 0, TAU); ctx.fill();
    }
  }

  function drawHillLayer(color, baseY, amp1, amp2, freq) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += 4) {
      var y = H * baseY - H * amp1 * Math.sin(x / W * PI * freq * 2 + 0.5)
                        - H * amp2 * Math.sin(x / W * PI * freq * 3.7 + 1.2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawHills(S) {
    drawHillLayer(S.hillBack, 0.62, 0.055, 0.038, 1.2);
    if (season === 'winter') drawHillLayer(rgba('#CCDDF8', 0.18), 0.60, 0.055, 0.038, 1.2);
    drawHillLayer(S.hill, 0.72, 0.07, 0.045, 0.8);
  }

  function drawSpringGlow() {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.5, 'rgba(240,160,192,0)');
    g.addColorStop(0.78, rgba('#F0A0C0', 0.09));
    g.addColorStop(1, rgba('#E080B0', 0.06));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawBase() {
    var S = SEASONS[season];
    drawSky(S);
    drawStars(S);
    if (season === 'summer') drawSummerMoon(S);
    else if (season === 'fall') drawFallMoon();
    else if (season === 'initial') { drawShootingStar(); drawTwilightGlow(); }
    drawMountains(S);
    drawClouds();
    drawHills(S);
    if (season === 'spring') drawSpringGlow();
  }

  /* ---------- Partículas: dibujo ---------- */

  function drawPetal(p) {
    var s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    var g = ctx.createLinearGradient(0, -s, 0, s);
    g.addColorStop(0, 'rgba(255,255,255,' + (p.opacity * 0.88) + ')');
    g.addColorStop(0.45, rgba(p.color, p.opacity));
    g.addColorStop(1, rgba(p.color, p.opacity * 0.78));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0.9 * s);
    ctx.bezierCurveTo(-0.7 * s, 0.4 * s, -0.85 * s, -0.2 * s, -0.5 * s, -0.6 * s);
    ctx.bezierCurveTo(-0.25 * s, -0.85 * s, -0.08 * s, -0.75 * s, 0, -0.65 * s);
    ctx.bezierCurveTo(0.08 * s, -0.75 * s, 0.25 * s, -0.85 * s, 0.5 * s, -0.6 * s);
    ctx.bezierCurveTo(0.85 * s, -0.2 * s, 0.7 * s, 0.4 * s, 0, 0.9 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFirefly(p) {
    var n = p.trail.length, i;
    for (i = 0; i < n; i++) {
      var k = i / n;
      ctx.fillStyle = rgba(p.color, k * p.opacity * 0.22);
      ctx.beginPath(); ctx.arc(p.trail[i].x, p.trail[i].y, Math.max(0, p.size * k * 0.45), 0, TAU); ctx.fill();
    }
    var pulse = 0.5 + 0.5 * Math.sin(t * p.pulseSpeed + p.phase);
    var glowR = p.size * 5 * pulse;
    if (glowR > 0.5) {
      // Desenfoque aproximado con degradado radial (sigma = glowR/2)
      var rr = glowR * 1.6;
      var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      var a = p.opacity * pulse * 0.35;
      g.addColorStop(0, rgba(p.color, a));
      g.addColorStop(0.6, rgba(p.color, a * 0.45));
      g.addColorStop(1, rgba(p.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = rgba(p.color, p.opacity * (0.4 + pulse * 0.6));
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
  }

  function drawPollen(p) {
    ctx.fillStyle = rgba(p.color, p.opacity);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
  }

  function drawLeaf(p) {
    var s = p.size;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(p.flipX, 1);
    ctx.fillStyle = rgba(p.color, p.opacity);
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(0.72 * s, -0.4 * s, 0.72 * s, 0.4 * s, 0, 0.85 * s);
    ctx.bezierCurveTo(-0.72 * s, 0.4 * s, -0.72 * s, -0.4 * s, 0, -s);
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(0, -0.7 * s); ctx.lineTo(0, 0.85 * s); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.10)';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    for (var i = 1; i <= 3; i++) {
      var y = -0.5 * s + i * 0.45 * s;
      ctx.moveTo(0, y); ctx.lineTo(0.5 * s, y - 0.1 * s);
      ctx.moveTo(0, y); ctx.lineTo(-0.5 * s, y - 0.1 * s);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawFlake(p) {
    var s = p.size;
    if (s < 2) {
      ctx.fillStyle = rgba(p.color, p.opacity);
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, TAU); ctx.fill();
      return;
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.strokeStyle = rgba(p.color, p.opacity);
    ctx.lineWidth = s > 6 ? 1.0 : 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < 6; i++) {
      ctx.rotate(PI / 3);
      ctx.moveTo(0, 0); ctx.lineTo(0, s);
      if (s > 5) {
        ctx.moveTo(0, 0.5 * s); ctx.lineTo(0.3 * s, 0.25 * s);
        ctx.moveTo(0, 0.5 * s); ctx.lineTo(-0.3 * s, 0.25 * s);
        ctx.moveTo(0, 0.75 * s); ctx.lineTo(0.2 * s, 0.62 * s);
        ctx.moveTo(0, 0.75 * s); ctx.lineTo(-0.2 * s, 0.62 * s);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      switch (p.kind) {
        case 'petal': drawPetal(p); break;
        case 'firefly': drawFirefly(p); break;
        case 'pollen': drawPollen(p); break;
        case 'leaf': drawLeaf(p); break;
        case 'flake': drawFlake(p); break;
      }
    }
  }

  function render() {
    drawBase();
    drawParticles();
  }

  /* ---------- Bucle ---------- */

  function frame(ts) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (ts - last < FRAME_MS) return;
    var dt = (ts - last) / 1000;
    last = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.1) dt = 0.1;
    t += dt;
    acc += dt;
    while (acc >= STEP) {
      for (var i = 0; i < particles.length; i++) stepParticle(particles[i]);
      acc -= STEP;
    }
    render();
  }

  function resume() {
    if (reduced || running || !ctx) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- Tamaño ---------- */

  function resize() {
    resizeQueued = false;
    var w = window.innerWidth, h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    W = w; H = h;
    // En móvil la barra del navegador cambia la altura al hacer scroll: no recrear por poco
    if (Math.abs(w - lastW) > 0 || Math.abs(h - lastH) > 120) {
      particles = createParticles(season, W, H);
      lastW = w; lastH = h;
    }
    if (reduced) { t = 0; render(); }
  }

  function queueResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(resize);
  }

  /* ---------- API ---------- */

  function mount(el) {
    canvas = el;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    hasFilter = 'filter' in ctx;
    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    reduced = !!(mq && mq.matches);
    if (mq && mq.addEventListener) {
      mq.addEventListener('change', function (e) {
        reduced = e.matches;
        if (reduced) { pause(); t = 0; render(); } else { resume(); }
      });
    }
    stars = generateStars(200);
    clouds = generateClouds(6);
    resize();
    window.addEventListener('resize', queueResize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pause(); else resume();
    });
    if (reduced) render(); else resume();
  }

  function setSeason(id) {
    if (!SEASONS[id]) return;
    season = id;
    if (!ctx) return;
    particles = createParticles(season, W, H);
    if (reduced) { t = 0; render(); }
  }

  window.Valley = {
    mount: mount,
    setSeason: setSeason,
    pause: pause,
    resume: resume,
    SEASONS: SEASONS,
    ORDER: ORDER
  };
})();
