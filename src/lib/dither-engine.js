// dither-v1 engine for Build Fast with AI. Plain JavaScript, no dependencies.
// Usage: bfwaiEngine(document.body, { blue: '#2B50E8', plates: { name: ['url or data URI'] } })
// It adopts every <canvas data-bf-dither="..."> under the root. See references/engine.md for every attribute.
// One grid: an image pixel is 2px, and squares are 4, 8 or 16px on the same grid.
// Squares gather at a real edge or corner and thin out. Near a picture they get finer and more blue.
function bfwaiEngine(root, cfg) {
  var doc = root.ownerDocument || document, win = doc.defaultView || window;
  var BLUE = cfg.blue || '#2B50E8';
  var TUNE = { cell: (cfg.cell || 16) / 16, spread: cfg.spread || 1, colour: (cfg.colour == null ? 0.3 : cfg.colour) / 0.3, blue: cfg.blueShare == null ? null : cfg.blueShare, pal: cfg.pal || 'vivid' };
  var ACCENT = { yellow: 0, green: 1, red: 2 };
  var reduced = win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var B = [[0]];
  while (B.length < 8) { var o = B, n = o.length, nb = []; for (var y = 0; y < n * 2; y++) { nb.push([]); for (var x = 0; x < n * 2; x++) nb[y].push(o[y % n][x % n] * 4 + [[0, 2], [3, 1]][Math.floor(y / n)][Math.floor(x / n)]); } B = nb; }
  function h(i, j, s) { var x = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 2147483647)) >>> 0; x = Math.imul(x ^ (x >>> 13), 1274126177) >>> 0; x ^= x >>> 16; return (x & 0xFFFFFF) / 0x1000000; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function vnoise(u, s) { var i = Math.floor(u), f = u - i; f = f * f * (3 - 2 * f); return h(i, 0, s) * (1 - f) + h(i + 1, 0, s) * f; }
  function hexA(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }

  var pointer = { x: -1e5, y: -1e5 };
  var fields = [], statues = [], alive = true, tick = 0, last = 0;

  // ---------- motif fields ----------
  function shape(kind, f) {
    var W = f.w, H = f.h, seed = f.seed, depth = f.depth;
    if (kind === 'canopy' || kind === 'rise') return function (x, y) {
      var u = x / W, v = (kind === 'rise' ? H - y : y) / H;
      var d = depth * (0.62 + 0.5 * vnoise(u * 5.2 + seed, seed) + f.lean * (u - 0.5));
      if (f.drip >= 0 && W > 900) { var g = (u - f.drip) / f.dripw; d += f.dripd * Math.exp(-g * g); }
      return Math.pow(clamp(1 - v / Math.max(d, 0.05)), 1.25) * f.top;
    };
    if (kind === 'corner') return function (x, y) {
      var dx = f.cx ? W - x : x, dy = f.cy ? H - y : y;
      var r = Math.min(W, H) * depth;
      return Math.pow(clamp(1 - (dx + dy * 1.15) / (r * 1.5)), 1.35) * 0.98;
    };
    if (kind === 'divider') return function (x, y) {
      var v = Math.abs(y / H - 0.5) * 2, u = x / W;
      var along = clamp(vnoise(u * 9 + seed, seed + 3) * 1.5 - 0.3) * (0.35 + 0.65 * Math.sin(Math.PI * u));
      return Math.pow(clamp(1 - v), 2.6) * along;
    };
    if (kind === 'haze') return function (x, y) { return depth * (0.5 + vnoise(x / 90 + seed, seed) * 0.9); };
    if (kind === 'rule') return function (x, y) {
      var u = x / W; return 0.06 + 0.92 * Math.pow(Math.sin(Math.PI * u), 1.4) * (0.5 + 0.5 * vnoise(u * 16 + seed, seed));
    };
    if (kind === 'floor') return function (x, y) {
      var ex = (x - W * f.fx) / (W * f.rx), ey = (y - H * f.fy) / (H * f.ry);
      return Math.pow(clamp(1 - Math.sqrt(ex * ex + ey * ey)), 1.15) * depth;
    };
    if (kind === 'edge') return function (x, y) {
      var u = f.cx ? 1 - x / W : x / W, v = y / H;
      var d = depth * (0.6 + 0.6 * vnoise(v * 4 + seed, seed));
      return Math.pow(clamp(1 - u / Math.max(d, 0.05)), 1.3) * f.top;
    };
    if (kind === 'gather') return function (x, y) {
      var ex = (x - W * f.ax) / (W * f.rx * TUNE.spread), ey = (y - H * f.ay) / (H * f.ry * TUNE.spread);
      var ang = Math.atan2(ey, ex), wob = 0.78 + 0.5 * vnoise(ang * 2.2 + seed, seed);
      var d = Math.sqrt(ex * ex + ey * ey) / wob;
      return Math.pow(clamp(1 - d), 1.5) * f.top * holeGate(f, x, y);
    };
    if (kind === 'ring') return function (x, y) {
      var hd = holeDist(f, x, y); if (hd < f.r0 || hd > f.r1) return 0;
      var u = (hd - f.r0) / (f.r1 - f.r0), bump = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 1.2);
      var dx = x - W * f.hx, dy = y - H * f.hy, n = Math.sqrt(dx * dx + dy * dy) || 1;
      var toward = (dx / n) * f.dirx + (dy / n) * f.diry;
      var ang = Math.atan2(dy, dx);
      return bump * clamp(f.even + (1 - f.even) * toward) * (0.55 + 0.6 * vnoise(ang * 3 + seed, seed)) * f.top;
    };
    return function () { return 0; };
  }
  // The hole is where an image sits: no squares inside it, and only grey and blue squares close to it.
  function holeDist(f, x, y) { if (f.hrx <= 0) return 9; var ex = (x - f.w * f.hx) / (f.w * f.hrx), ey = (y - f.h * f.hy) / (f.h * f.hry); return Math.sqrt(ex * ex + ey * ey); }
  function holeGate(f, x, y) { var d = holeDist(f, x, y); var g = clamp((d - f.gate) / 0.4); return g * g * (3 - 2 * g); }
  // Three grounds: 'day' (light page), 'night' (dark page), 'block' (on a solid blue block).
  // Every tile is one of: colour (solid), neutral (a grey of the ground), quiet (barely there).
  // Neutral and quiet tiles hold a latent colour that shows only when they are woken (hover, passing light).
  var GROUND = {
    day:   { tones: ['#E6E8ED', '#D9DCE3', '#CBCFD9'], quiet: ['#EEEFF3', '#F3F4F6'], amin: 0.94, dim: 0 },
    night: { tones: ['#181B23', '#1F232D', '#282D39'], quiet: ['#12141A', '#15181F'], amin: 0.62, dim: 1 },
    block: { tones: ['rgba(255,255,255,0.16)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.34)'], quiet: ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0.11)'], amin: 0.9, dim: 0 }
  };
  var PALS = {
    vivid: [['#E8A912', 0.36], ['#2F9A6A', 0.32], ['#E2553A', 0.32]],
    deep:  [['#D2951A', 0.36], ['#2A8460', 0.32], ['#CF4B2D', 0.32]],
    night: [['#E3B341', 0.36], ['#4A9B70', 0.32], ['#DE6344', 0.32]],
    block: [['#FFD35C', 0.38], ['#6FE0A6', 0.32], ['#FF8E6E', 0.30]]
  };
  function build(f) {
    var c = f.el, r = c.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    var dpr = Math.min(win.devicePixelRatio || 1, 2);
    f.w = r.width; f.h = r.height;
    c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
    f.ctx = c.getContext('2d'); f.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (f.holeSel) { var he = root.querySelector(f.holeSel); if (he) { var hr = he.getBoundingClientRect(); f.hx = (hr.left + hr.width / 2 - r.left) / r.width; f.hy = (hr.top + hr.height * f.hcy - r.top) / r.height; f.hrx = hr.width * f.hpad / r.width; f.hry = hr.height * f.hpad * f.hsq / r.height; } }
    var P = f.pitch, S = Math.round(P * 0.78), off = (P - S) / 2;
    var cols = Math.ceil(f.w / P), rows = Math.ceil(f.h / P);
    var ox = f.cx ? f.w - cols * P : 0, oy = (f.kind === 'rise' || f.cy) ? f.h - rows * P : 0;
    var I = shape(f.kind, f), cells = [];
    var others = PALS[f.ground === 'day' ? f.pal : f.ground];
    if (f.accent in ACCENT) others = [[others[ACCENT[f.accent]][0], 1]];
    if (f.mono) others = [[f.ground === 'night' ? '#DDE4FF' : '#0B1533', 1]];
    var lead = f.edge ? BLUE : f.ground === 'block' ? '#FFFFFF' : f.ground === 'night' ? '#4B6DF7' : BLUE;
    for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
      var x = ox + i * P, y = oy + j * P;
      var gi = i + f.seed * 7, gj = j + f.seed * 13;
      var inten = I(x + P / 2, y + P / 2);
      if (inten <= 0.004) continue;
      var T = 0.6 * (B[gj & 7][gi & 7] + 0.5) / 64 + 0.4 * h(gi, gj, 7);
      var lit = inten > T, quiet = !lit && (f.kind === 'rule' || inten * 1.3 + 0.02 > h(gi, gj, 77));
      if (!lit && !quiet) continue;
      var col;
      if (h(gi, gj, 37) < f.blueMin + (f.blueMax - f.blueMin) * Math.pow(inten, 0.8)) col = lead;
      else { var q = h(gi, gj, 53), acc = 0; col = others[0][0]; for (var k = 0; k < others.length; k++) { acc += others[k][1]; if (q < acc) { col = others[k][0]; break; } } }
      if (f.hrx > 0 && col !== lead && holeDist(f, x + P / 2, y + P / 2) < f.calm) col = lead;
      var m = clamp((inten - T) * 3);
      var cls = !lit ? 0 : (h(gi, gj, 31) < f.cMin + (f.cMax - f.cMin) * Math.pow(inten, 0.9) ? 2 : 1);
      cells.push({ x: x + off, y: y + off, cx: x + P / 2, cy: y + P / 2, cls: cls, col: col,
        tone: Math.min(2, Math.floor(m * 2.2 + h(gi, gj, 61) * 1.2)), q: h(gi, gj, 91) < 0.5 ? 0 : 1,
        base: 0.3 + 0.7 * clamp(m * 0.9 + inten * 0.35) * (0.6 + 0.4 * h(gi, gj, 67)), jit: h(gi, gj, 63),
        sh: h(gi, gj, 109) < 0.3 ? 1 : 0, tw: h(gi, gj, 99) < 0.05 ? 1 + h(gi, gj, 101) * 2 : 0, ph: h(gi, gj, 103) * 6.283, k: 0 });
    }
    f.cells = cells; f.S = S; f.dirty = true;
  }
  function wake(f, c, t) {
    var k = 0;
    if (!reduced && f.live) {
      if (c.sh) { var bw = 200, span = f.w + bw * 2, lx = ((t * 60 + f.seed * 131) % span) - bw, d = (c.cx - lx) / bw; k = 0.75 * Math.exp(-d * d * 2.4); }
      if (c.tw && Math.sin(t * c.tw * 0.6 + c.ph) > 0.8) k = Math.max(k, 0.85);
    }
    var dx = c.cx - (pointer.x - f.posL), dy = c.cy - (pointer.y - f.posT), dd = dx * dx + dy * dy, R = f.reach;
    if (dd < R * R) { var hv = 1 - Math.sqrt(dd) / R; k = Math.max(k, hv * (2 - hv)); }
    return k;
  }
  function drawField(f, t, dt) {
    if (!f.cells) return;
    var ctx = f.ctx, S = f.S, moving = false, cells = f.cells, G = GROUND[f.ground];
    ctx.clearRect(0, 0, f.w, f.h);
    for (var n = 0; n < cells.length; n++) {
      var c = cells[n], tg = wake(f, c, t);
      if (tg > c.k) c.k += (tg - c.k) * Math.min(1, dt * 10); else c.k += (tg - c.k) * Math.min(1, dt * 1.3);
      if (Math.abs(tg - c.k) > 0.004) moving = true;
      if (c.cls === 2) {
        var a = G.dim ? c.base : G.amin + (1 - G.amin) * c.jit;
        ctx.globalAlpha = a + (1 - a) * c.k; ctx.fillStyle = c.col; ctx.fillRect(c.x, c.y, S, S);
      } else {
        ctx.globalAlpha = 1; ctx.fillStyle = c.cls === 1 ? G.tones[c.tone] : G.quiet[c.q]; ctx.fillRect(c.x, c.y, S, S);
        var kk = clamp((c.k - 0.3) / 0.3); kk = kk * kk * (3 - 2 * kk);
        var o = kk * (c.cls === 1 ? 0.96 : 0.55);
        if (o > 0.02) { ctx.globalAlpha = o; ctx.fillStyle = c.col; ctx.fillRect(c.x, c.y, S, S); }
      }
    }
    ctx.globalAlpha = 1; f.dirty = false; f.moving = moving;
  }

  // ---------- image: fine one-ink dither from tone plates ----------
  var PHASES = 24, sheets = {}, loading = {};
  function loadSheet(name, count, PW, PH) {
    var key = name + '@' + PW + 'x' + PH; if (loading[key]) return loading[key];
    var urls = [].concat(cfg.plates[name] || []);
    function get(k) {
      var u = urls[k]; if (!u) return Promise.reject(new Error('plate'));
      if (u.slice(0, 5) === 'data:') return new Promise(function (ok, no) { var im = new win.Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = u; });
      return win.fetch(u).then(function (r) { if (!r.ok) throw new Error('plate'); return r.blob(); }).then(function (b) { return win.createImageBitmap(b); }).catch(function (err) { if (k + 1 < urls.length) return get(k + 1); throw err; });
    }
    loading[key] = get(0)
      .then(function (bmp) {
        var buf = doc.createElement('canvas'); buf.width = PW; buf.height = PH;
        var ctx = buf.getContext('2d', { willReadFrequently: true });
        var per = count === 1 ? 1 : 5, cw = bmp.width / per, ch = bmp.height / per, out = [];
        for (var i = 0; i < count; i++) {
          ctx.clearRect(0, 0, PW, PH); ctx.drawImage(bmp, (i % 5) * cw, Math.floor(i / 5) * ch, cw, ch, 0, 0, PW, PH);
          var d = ctx.getImageData(0, 0, PW, PH).data, tone = new Uint8Array(PW * PH);
          for (var p = 0; p < PW * PH; p++) tone[p] = d[p * 4];
          out.push(tone);
        }
        sheets[key] = out; return out;
      }).catch(function () { sheets[key] = null; });
    return loading[key];
  }
  function drawStatue(s, t) {
    var PW = s.pw, PH = s.ph, sk = s.plate + '@' + PW + 'x' + PH;
    var tones = sheets[sk] && sheets[sk][0];
    if (!tones) return;
    var out = s.img.data, ink = s.ink, lightX = s.lx;
    for (var y = 0; y < PH; y++) {
      var row = y * PW, th = B[y & 7];
      for (var x = 0; x < PW; x++) {
        var base = tones[row + x] / 255, d = (x / PW - lightX) * 3;
        var den = Math.pow(base, s.gamma) * (1 - 0.16 / (1 + d * d));
        var i4 = 4 * (row + x);
        var t8 = (th[x & 7] + 0.5) / 64;
        if (s.tri) {
          // on the page: three tones (page, blue, ink) for the object, sparse ink dots for its shadow
          if (base < 0.15) { out[i4] = 11; out[i4 + 1] = 21; out[i4 + 2] = 51; out[i4 + 3] = base * 1.7 > t8 ? 255 : 0; }
          else { var lv = Math.pow(clamp((base - 0.15) / 0.8 * (1 - 0.1 / (1 + d * d))), 0.72) * 2, lo = Math.min(1, Math.floor(lv)), pick = (lv - lo) > t8 ? lo + 1 : lo;
            if (pick === 2) out[i4 + 3] = 0; else { var c3 = pick === 0 ? [11, 21, 51] : ink; out[i4] = c3[0]; out[i4 + 1] = c3[1]; out[i4 + 2] = c3[2]; out[i4 + 3] = 255; } }
          continue;
        }
        out[i4] = ink[0]; out[i4 + 1] = ink[1]; out[i4 + 2] = ink[2]; out[i4 + 3] = den > t8 ? 255 : 0;
      }
    }
    s.ctx.putImageData(s.img, 0, 0);
    if (s.el.getAttribute('data-bf-ready') !== '1') s.el.setAttribute('data-bf-ready', '1');
  }
  function stepStatue(s, t, dt) {
    var r = s.el.getBoundingClientRect();
    var over = pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
    var want = over ? (pointer.x - r.left) / r.width : 0.48 + 0.3 * Math.sin(t * 0.5 + s.home);
    var prevL = s.lx; s.lx += (want - s.lx) * Math.min(1, dt * 4);
    if (s.first || Math.abs(prevL - s.lx) > 0.002) { s.first = false; drawStatue(s, t); }
  }

  // ---------- the three-layer figure: one slab per service, fine dither in three tones ----------
  var LW = 180, LH = 212, figures = [];
  function plateImage(name) {
    var urls = [].concat(cfg.plates[name] || []);
    function get(k) {
      var u = urls[k]; if (!u) return Promise.reject(new Error('plate'));
      if (u.slice(0, 5) === 'data:') return new Promise(function (ok, no) { var im = new win.Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = u; });
      return win.fetch(u).then(function (r) { if (!r.ok) throw new Error('plate'); return r.blob(); }).then(function (b) { return win.createImageBitmap(b); }).catch(function (err) { if (k + 1 < urls.length) return get(k + 1); throw err; });
    }
    return get(0).then(function (bmp) {
      var buf = doc.createElement('canvas'); buf.width = LW; buf.height = LH;
      var c = buf.getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0, LW, LH);
      return c.getImageData(0, 0, LW, LH).data;
    });
  }
  var FIGPAL = {
    day:   { on: [[11, 21, 51], hexA(BLUE), null], off: [[98, 110, 138], [198, 203, 214], null], shadow: [11, 21, 51] },
    night: { on: [[27, 43, 128], [75, 109, 247], [226, 233, 255]], off: [[26, 30, 40], [52, 58, 74], [112, 120, 142]], shadow: null }
  };
  function adoptFigure(el) {
    el.width = LW; el.height = LH;
    var L = { el: el, ctx: el.getContext('2d'), pal: FIGPAL[el.getAttribute('data-bf-ground') === 'night' ? 'night' : 'day'], hv: -1, off: [0, 0, 0], mix: [1, 1, 1], T: new Float32Array(LW * LH), O: new Int8Array(LW * LH), first: true };
    L.img = L.ctx.createImageData(LW, LH);
    Promise.all(['slab0', 'slab1', 'slab2', 'slabshadow'].map(plateImage)).then(function (d) { L.d = d; L.first = true; }).catch(function () {});
    figures.push(L);
  }
  function drawFigure(L) {
    var T = L.T, O = L.O, d = L.d, out = L.img.data, p, x, y, k;
    for (p = 0; p < LW * LH; p++) O[p] = -1;
    for (k = 2; k >= 0; k--) {
      var dk = d[k], oy = Math.round(L.off[k]);
      for (y = 0; y < LH; y++) { var ty = y + oy; if (ty < 0 || ty >= LH) continue; for (x = 0; x < LW; x++) { p = y * LW + x; if (dk[4 * p + 3] > 128) { T[ty * LW + x] = dk[4 * p] / 255; O[ty * LW + x] = k; } } }
    }
    for (y = 0; y < LH; y++) for (x = 0; x < LW; x++) {
      p = y * LW + x; var th = (B[y & 7][x & 7] + 0.5) / 64, i4 = 4 * p, o = O[p], c = null;
      if (o < 0) { if (L.pal.shadow && d[3][i4] / 255 * 0.42 > th) c = L.pal.shadow; }
      else {
        var lv = T[p] * 2, lo = Math.min(1, Math.floor(lv)), pick = (lv - lo) > th ? lo + 1 : lo, a = L.pal.on[pick], b = L.pal.off[pick], m = L.mix[o];
        if (a) c = [a[0] * m + b[0] * (1 - m), a[1] * m + b[1] * (1 - m), a[2] * m + b[2] * (1 - m)];
      }
      if (c) { out[i4] = c[0]; out[i4 + 1] = c[1]; out[i4 + 2] = c[2]; out[i4 + 3] = 255; } else out[i4 + 3] = 0;
    }
    L.ctx.putImageData(L.img, 0, 0);
    if (L.el.getAttribute('data-bf-ready') !== '1') L.el.setAttribute('data-bf-ready', '1');
  }
  function stepFigure(L, dt) {
    if (!L.d) return;
    var r = L.el.getBoundingClientRect(), sc = r.width / LW, hv = -1, k;
    var px = Math.round((pointer.x - r.left) / sc), py = (pointer.y - r.top) / sc;
    if (px >= 0 && px < LW && py >= 0 && py < LH) for (k = 0; k < 3; k++) { var yy = Math.round(py - L.off[k]); if (yy >= 0 && yy < LH && L.d[k][4 * (yy * LW + px) + 3] > 128) { hv = k; break; } }
    var host = L.el.closest('[data-bf-fig]') || root, labels = host.querySelectorAll('[data-bf-svc]');
    for (k = 0; k < labels.length; k++) { var lr = labels[k].getBoundingClientRect(); if (pointer.x >= lr.left && pointer.x <= lr.right && pointer.y >= lr.top && pointer.y <= lr.bottom) hv = +labels[k].getAttribute('data-bf-svc'); }
    if (hv !== L.hv) { L.hv = hv; for (k = 0; k < labels.length; k++) { var mine = +labels[k].getAttribute('data-bf-svc') === hv; if (hv >= 0 && !mine) labels[k].setAttribute('data-bf-off', '1'); else labels[k].removeAttribute('data-bf-off'); } }
    var moving = false;
    for (k = 0; k < 3; k++) {
      // the layer you point at lifts; the ones above it lift further, so a gap opens on both sides of it
      var to = reduced || hv < 0 ? 0 : k === hv ? -5 : k < hv ? -10 : 0, tm = hv < 0 || hv === k ? 1 : 0;
      var po = L.off[k], pm = L.mix[k];
      L.off[k] += (to - po) * Math.min(1, dt * 9); L.mix[k] += (tm - pm) * Math.min(1, dt * 9);
      if (Math.abs(to - L.off[k]) > 0.05 || Math.abs(tm - L.mix[k]) > 0.01) moving = true; else { L.off[k] = to; L.mix[k] = tm; }
      if (Math.round(po) !== Math.round(L.off[k]) || Math.abs(pm - L.mix[k]) > 0.001) moving = true;
    }
    if (moving || L.first) { L.first = false; drawFigure(L); }
  }

// ---------- single diagrams (one per service): same three-tone fine dither, one plate each ----------
  var solos = [];
  function adoptSolo(el) {
    var name = el.getAttribute('data-bf-plate');
    var S = { el: el, pal: FIGPAL[el.getAttribute('data-bf-ground') === 'night' ? 'night' : 'day'], mix: 1, first: true, row: el.closest('[data-bf-svc]'), group: el.closest('[data-bf-fig]') };
    var urls = [].concat(cfg.plates[name] || []);
    function get(k) {
      var u = urls[k]; if (!u) return Promise.reject(new Error('plate'));
      if (u.slice(0, 5) === 'data:') return new Promise(function (ok, no) { var im = new win.Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = u; });
      return win.fetch(u).then(function (r) { if (!r.ok) throw new Error('plate'); return r.blob(); }).then(function (b) { return win.createImageBitmap(b); }).catch(function (err) { if (k + 1 < urls.length) return get(k + 1); throw err; });
    }
    get(0).then(function (bmp) {
      var w = bmp.width, h = bmp.height; el.width = w; el.height = h; S.w = w; S.h = h;
      var buf = doc.createElement('canvas'); buf.width = w; buf.height = h;
      var c = buf.getContext('2d', { willReadFrequently: true }); c.drawImage(bmp, 0, 0);
      S.d = c.getImageData(0, 0, w, h).data; S.ctx = el.getContext('2d'); S.img = S.ctx.createImageData(w, h); S.first = true;
    }).catch(function () {});
    solos.push(S);
  }
  function stepSolo(S, dt) {
    if (!S.d) return;
    var hot = null;
    if (S.group) { var rows = S.group.querySelectorAll('[data-bf-svc]'); for (var k = 0; k < rows.length; k++) { var r = rows[k].getBoundingClientRect(); if (pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom) hot = rows[k]; } }
    var pick = S.group && S.group.hasAttribute('data-bf-pick'), quiet = S.group && S.group.hasAttribute('data-bf-quiet');
    var on = pick ? true : quiet ? hot === S.row : (!hot || hot === S.row), tm = on ? 1 : 0, pm = S.mix;
    if (S.row && !pick && !quiet) { if (on) { if (S.row.hasAttribute('data-bf-off')) S.row.removeAttribute('data-bf-off'); } else if (!S.row.hasAttribute('data-bf-off')) S.row.setAttribute('data-bf-off', '1'); }
    S.mix += (tm - pm) * Math.min(1, dt * 9); if (Math.abs(tm - S.mix) < 0.01) S.mix = tm;
    var want = !pick || !S.el.hasAttribute('data-bf-for') || S.group.getAttribute('data-bf-on') === S.el.getAttribute('data-bf-for');
    if (S.form === undefined) S.form = want ? 1 : 0;
    var pf = S.form, tf = want ? 1 : 0;
    if (reduced) S.form = tf; else if (S.form < tf) S.form = Math.min(1, S.form + dt / 0.42); else if (S.form > tf) S.form = Math.max(0, S.form - dt / 0.42);
    if (!S.first && Math.abs(S.mix - pm) < 0.001 && S.form === pf) return;
    S.first = false;
    var d = S.d, out = S.img.data, w = S.w, ph = S.h, m = S.mix, fm = S.form;
    for (var y = 0; y < ph; y++) for (var x = 0; x < w; x++) {
      var i4 = 4 * (y * w + x), c = null;
      if (d[i4 + 3] > 128) { var th = (B[y & 7][x & 7] + 0.5) / 64, lv = d[i4] / 255 * 2, lo = Math.min(1, Math.floor(lv)), pick = (lv - lo) > th ? lo + 1 : lo, a = S.pal.on[pick], b = S.pal.off[pick]; if (a) c = [a[0] * m + b[0] * (1 - m), a[1] * m + b[1] * (1 - m), a[2] * m + b[2] * (1 - m)]; }
      if (c && fm < 1) { var hv = h(x >> 1, y >> 1, 11); if (want ? hv >= fm : hv < 1 - fm) c = null; }
      if (c) { out[i4] = c[0]; out[i4 + 1] = c[1]; out[i4 + 2] = c[2]; out[i4 + 3] = 255; } else out[i4 + 3] = 0;
    }
    S.ctx.putImageData(S.img, 0, 0);
    if (S.el.getAttribute('data-bf-ready') !== '1') S.el.setAttribute('data-bf-ready', '1');
  }

    // ---------- wiring ----------
  // On a narrow screen (1000px and under) an attribute data-bf-m-<name> wins over data-bf-<name>.
  function narrowOf(el) { var r = el.closest ? el.closest('[data-bf-root]') : null; return (r ? r.clientWidth : win.innerWidth) <= 1000; }
  function widthSig() { var rs = root.querySelectorAll('[data-bf-root]'), s = '' + (win.innerWidth <= 1000); for (var i = 0; i < rs.length; i++) s += rs[i].clientWidth <= 1000 ? '1' : '0'; return s; }
  var sig = widthSig();
  function attr(el, k) { var v = narrowOf(el) ? el.getAttribute('data-bf-m-' + k) : null; return v === null || v === '' ? el.getAttribute('data-bf-' + k) : v; }
  function num(el, k, dflt) { var v = attr(el, k); return v === null || v === '' ? dflt : +v; }
  function adopt() {
    var list = root.querySelectorAll('canvas[data-bf-dither]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i]; if (el.__bf) continue; el.__bf = 1;
      var kind = el.getAttribute('data-bf-dither');
      if (kind === 'layers') { adoptFigure(el); continue; }
      if (kind === 'figure') { adoptSolo(el); continue; }
      if (kind === 'statue') {
        var plate = el.getAttribute('data-bf-plate'), sz = (attr(el, 'size') || '320x218').split('x'), pw = +sz[0], ph = +sz[1];
        el.width = pw; el.height = ph;
        var s = { el: el, ctx: el.getContext('2d'), plate: plate, pw: pw, ph: ph, home: num(el, 'home', 0), ink: hexA(el.getAttribute('data-bf-ink') || BLUE), gamma: num(el, 'gamma', 0.85), tri: el.hasAttribute('data-bf-tri'), lx: 0.5, first: true };
        s.img = s.ctx.createImageData(pw, ph); statues.push(s);
        loadSheet(plate, 1, pw, ph).then((function (ss) { return function () { ss.first = true; }; })(s));
      } else {
        var gr = el.getAttribute('data-bf-ground') || 'day';
        var fixed = el.hasAttribute('data-bf-fixed'), bsh = TUNE.blue;
        var f = { el: el, kind: kind, ground: gr, pal: el.getAttribute('data-bf-pal') || TUNE.pal, pitch: fixed || el.hasAttribute('data-bf-keep') ? num(el, 'pitch', 16) : Math.max(4, Math.round(num(el, 'pitch', 16) * TUNE.cell / 4) * 4),
          holeSel: el.getAttribute('data-bf-hole') || '', hpad: num(el, 'hpad', 0.56), hsq: num(el, 'hsq', 0.92), hcy: num(el, 'hcy', 0.5), accent: el.getAttribute('data-bf-accent') || '', mono: el.hasAttribute('data-bf-mono'), ax: num(el, 'ax', 1), ay: num(el, 'ay', 0), hx: num(el, 'hx', 0.5), hy: num(el, 'hy', 0.5), hrx: num(el, 'hrx', 0), hry: num(el, 'hry', 0), calm: num(el, 'calm', 2.1), gate: num(el, 'gate', 1),
          r0: num(el, 'r0', 0.9), r1: num(el, 'r1', 1.6), dirx: num(el, 'dirx', 0.7), diry: num(el, 'diry', -0.7), even: num(el, 'even', 0.35), seed: num(el, 'seed', 1), depth: num(el, 'depth', 0.8), lean: num(el, 'lean', 0),
          blueMin: bsh != null && !fixed ? bsh - 0.08 : num(el, 'blue', 0.6), blueMax: bsh != null && !fixed ? bsh + 0.1 : num(el, 'bluemax', 0.78), cMin: clamp(num(el, 'cmin', gr === 'night' ? 0.5 : 0.18) * (fixed ? 1 : TUNE.colour)), cMax: clamp(num(el, 'cmax', gr === 'night' ? 0.7 : 0.42) * (fixed ? 1 : TUNE.colour)),
          top: num(el, 'top', 0.93), drip: num(el, 'drip', -1), dripw: num(el, 'dripw', 0.12), dripd: num(el, 'dripd', 0.5), reach: num(el, 'reach', 90), live: !el.hasAttribute('data-bf-still'), edge: el.hasAttribute('data-bf-edge'),
          cx: el.hasAttribute('data-bf-right'), cy: el.hasAttribute('data-bf-bottom'), fx: num(el, 'fx', 0.5), fy: num(el, 'fy', 0.5), rx: num(el, 'rx', 0.5), ry: num(el, 'ry', 0.5), vis: true, moving: true };
        build(f); fields.push(f);
        if (win.ResizeObserver) { f.ro = new win.ResizeObserver((function (ff) { return function () { var r = ff.el.getBoundingClientRect(); if (Math.abs(r.width - ff.w) > 1 || Math.abs(r.height - ff.h) > 1) build(ff); }; })(f)); f.ro.observe(el); }
      }
    }
  }
  function frame(now) {
    if (!alive) return;
    win.requestAnimationFrame(frame);
    if (now - last < 30) return;
    var dt = Math.min(0.1, (now - last) / 1000); last = now; tick += dt;
    if (frame.n % 15 === 3 && widthSig() !== sig) { sig = widthSig(); for (var z = 0; z < fields.length; z++) if (fields[z].ro) fields[z].ro.disconnect(); fields = []; statues = []; figures = []; solos = []; var all = root.querySelectorAll('canvas[data-bf-dither]'); for (var z2 = 0; z2 < all.length; z2++) all[z2].__bf = 0; adopt(); }
    if ((frame.n = (frame.n || 0) + 1) % 30 === 1) adopt();
    if (frame.n % 20 === 2) for (var q = 0; q < fields.length; q++) { var ff = fields[q]; if (!ff.holeSel || !ff.el.isConnected) continue; var he = root.querySelector(ff.holeSel); if (!he) continue; var a1 = he.getBoundingClientRect(), a2 = ff.el.getBoundingClientRect(), k1 = Math.round(a1.left - a2.left) + ':' + Math.round(a1.top - a2.top) + ':' + Math.round(a1.width); if (ff.hkey !== k1) { ff.hkey = k1; build(ff); } }
    var vh = win.innerHeight;
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i]; if (!f.el.isConnected) continue;
      var r = f.el.getBoundingClientRect(); f.posL = r.left; f.posT = r.top;
      if (r.bottom < -50 || r.top > vh + 50) continue;
      var near = pointer.x > r.left - f.reach && pointer.x < r.right + f.reach && pointer.y > r.top - f.reach && pointer.y < r.bottom + f.reach;
      if (f.dirty || f.moving || near || (f.live && !reduced)) drawField(f, tick, dt);
    }
    for (var g = 0; g < figures.length; g++) { var fe = figures[g].el; if (!fe.isConnected) continue; var fr = fe.getBoundingClientRect(); if (fr.bottom < -50 || fr.top > vh + 50) continue; stepFigure(figures[g], dt); }
    autoStep(dt, vh);
    for (var q2 = 0; q2 < solos.length; q2++) { var se = solos[q2].el; if (!se.isConnected) continue; var sr2 = se.getBoundingClientRect(); if (sr2.bottom < -50 || sr2.top > vh + 50) continue; stepSolo(solos[q2], dt); }
    for (var k = 0; k < statues.length; k++) { var s = statues[k]; if (!s.el.isConnected) continue; var sr = s.el.getBoundingClientRect(); if (sr.bottom < -50 || sr.top > vh + 50) continue; stepStatue(s, tick, dt); }
  }
  function move(e) { pointer.x = e.clientX; pointer.y = e.clientY; }
  function leave() { pointer.x = -1e5; pointer.y = -1e5; }
  // a group marked data-bf-pick shows one service at a time: data-bf-on on the group says which.
  // Pointing at, focusing or pressing a [data-bf-svc] control sets it. With data-bf-auto="seconds" the group also moves on by itself,
  // and waits while the pointer rests on a control or on anything marked data-bf-hold. Reduced motion: it never moves by itself.
  function setOn(g, k) {
    if (g.getAttribute('data-bf-on') === k) return;
    g.setAttribute('data-bf-on', k);
    var cs = g.querySelectorAll('[role="tab"],button[data-bf-svc]');
    for (var i = 0; i < cs.length; i++) { var on = cs[i].getAttribute('data-bf-svc') === k ? 'true' : 'false'; cs[i].setAttribute(cs[i].getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', on); }
  }
  function choose(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-bf-svc]') : null; if (!t) return;
    var g = t.closest('[data-bf-pick]'); if (!g) return;
    g.__bfT = 0; setOn(g, t.getAttribute('data-bf-svc'));
  }
  function autoStep(dt, vh) {
    if (reduced) return;
    var gs = doc.querySelectorAll('[data-bf-pick][data-bf-auto]');
    for (var i = 0; i < gs.length; i++) {
      var g = gs[i], s = parseFloat(g.getAttribute('data-bf-auto')); if (!(s > 0)) continue;
      var r = g.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) continue;
      var hold = g.hasAttribute('data-bf-hold') ? [g] : g.querySelectorAll('[data-bf-svc],[data-bf-hold]'), held = false;
      for (var k = 0; k < hold.length && !held; k++) { var q = hold[k].getBoundingClientRect(); held = pointer.x >= q.left && pointer.x <= q.right && pointer.y >= q.top && pointer.y <= q.bottom; }
      if (held) { g.__bfT = 0; continue; }
      g.__bfT = (g.__bfT || 0) + dt;
      if (g.__bfT >= s) { g.__bfT = 0; setOn(g, String((+(g.getAttribute('data-bf-on') || 0) + 1) % (+g.getAttribute('data-bf-count') || 3))); }
    }
  }
  doc.addEventListener('pointerover', choose); doc.addEventListener('focusin', choose); doc.addEventListener('click', choose);
  win.addEventListener('pointermove', move, { passive: true });
  doc.addEventListener('pointerleave', leave);
  adopt();
  win.requestAnimationFrame(frame);
  return { stop: function () { alive = false; win.removeEventListener('pointermove', move); doc.removeEventListener('pointerleave', leave); doc.removeEventListener('pointerover', choose); doc.removeEventListener('focusin', choose); doc.removeEventListener('click', choose); for (var i = 0; i < fields.length; i++) if (fields[i].ro) fields[i].ro.disconnect(); },
    freeze: function (t) { tick = t; } };
}


// In a bundler or Node-style module system, export it. In a plain <script> this line does nothing.
export default bfwaiEngine;
