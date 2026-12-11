/* Knobs, picture effects and the render loop. */
(function () {
  'use strict';
  var P = window.TVPatterns, Sound = window.TVSound;
  var W = P.W, H = P.H;
  var BLANK = 30;            // height of the black bar between frames when rolling
  var PERIOD = H + BLANK;

  var CONTROLS = [
    { id: 'vhold', label: 'V-HOLD', say: 'Vertical hold' },
    { id: 'hhold', label: 'H-HOLD', say: 'Horizontal hold' },
    { id: 'fine', label: 'FINE', say: 'Fine tuning' },
    { id: 'ghost', label: 'GHOST', say: 'Ghosting' },
    { id: 'bright', label: 'BRIGHT', say: 'Brightness' },
    { id: 'contrast', label: 'CONTR', say: 'Contrast' },
    { id: 'tint', label: 'TINT', say: 'Tint' }
  ];

  var state = {
    ch: 0,
    ctl: 0,
    adj: { vhold: 0, hhold: 0, fine: 0, ghost: 0, bright: 0, contrast: 0, tint: 0 },
    power: 'off',            // off | warming | on | dying
    powerT: 0
  };

  var $ = function (id) { return document.getElementById(id); };
  var tube = $('tube'), screen = $('screen'), ctx = screen.getContext('2d');
  var powerBtn = $('power');

  var fb = document.createElement('canvas'); fb.width = W; fb.height = H;
  var fctx = fb.getContext('2d');
  var noise = document.createElement('canvas'); noise.width = 320; noise.height = 240;
  var nctx = noise.getContext('2d');
  var nimg = nctx.createImageData(320, 240);
  var n32 = new Uint32Array(nimg.data.buffer);

  var T = 0, last = 0, yoff = 0, kick = 0, degauss = 0, lastFilter = '';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sign(v) { return v < 0 ? -1 : 1; }

  /* ---------- knobs ---------- */

  /* Keep receiving the drag when the pointer leaves the knob. Not fatal if refused. */
  function capture(el, e) {
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* carry on without capture */ }
  }

  function pointerAngle(el, e) {
    var r = el.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    return { deg: Math.atan2(dx, -dy) * 180 / Math.PI, dist: Math.hypot(dx, dy) / (r.width / 2) };
  }

  /* A rotary switch with click stops that goes all the way round. */
  function Dial(el, labels, opts) {
    var n = labels.length, stepDeg = 360 / n;
    var cap = el.querySelector('.cap');
    var index = 0, target = 0, rot = 0, timer = null, wheelAcc = 0, down = false;
    var spans = labels.map(function (txt, i) {
      var s = document.createElement('span');
      var a = i * stepDeg * Math.PI / 180;
      s.className = 'lbl'; s.textContent = txt;
      s.style.left = (50 + opts.radius * Math.sin(a)) + '%';
      s.style.top = (50 - opts.radius * Math.cos(a)) + '%';
      el.appendChild(s);
      return s;
    });

    function paint() {
      cap.style.transform = 'rotate(' + rot + 'deg)';
      spans.forEach(function (s, i) { s.classList.toggle('on', i === index); });
      el.setAttribute('aria-valuemin', 0);
      el.setAttribute('aria-valuemax', n - 1);
      el.setAttribute('aria-valuenow', index);
      el.setAttribute('aria-valuetext', opts.say(index));
    }

    function run() {
      timer = null;
      if (index === target) return;
      var d = ((target - index) % n + n) % n;
      var dir = d > n / 2 ? -1 : 1;
      index = (index + dir + n) % n;
      rot += dir * stepDeg;
      paint();
      opts.onStep(index);
      if (index !== target) timer = setTimeout(run, 85);
    }

    function seek(i) {
      target = ((i % n) + n) % n;
      if (!timer) run();
    }

    function fromPointer(e) {
      var p = pointerAngle(el, e);
      if (p.dist < 0.16) return;
      seek(Math.round(p.deg / stepDeg));
    }

    el.addEventListener('pointerdown', function (e) {
      down = true; capture(el, e); el.focus(); fromPointer(e);
    });
    el.addEventListener('pointermove', function (e) { if (down) fromPointer(e); });
    el.addEventListener('pointerup', function () { down = false; });
    el.addEventListener('pointercancel', function () { down = false; });
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) > 45) { seek(target + sign(wheelAcc)); wheelAcc = 0; }
    }, { passive: false });
    paint();
    return { step: function (d) { seek(target + d); }, seek: seek };
  }

  /* A smooth knob with end stops. Optional center notch. */
  function Knob(el, opts) {
    var cap = el.querySelector('.cap');
    var min = opts.min, max = opts.max, range = max - min;
    var raw = opts.value, value = opts.value, lastDeg = null;

    function snapped(v) {
      if (opts.notch !== undefined && Math.abs(v - opts.notch) < range * 0.02) return opts.notch;
      return v;
    }

    function paint() {
      cap.style.transform = 'rotate(' + (-135 + 270 * (value - min) / range) + 'deg)';
      el.setAttribute('aria-valuemin', min);
      el.setAttribute('aria-valuemax', max);
      el.setAttribute('aria-valuenow', value.toFixed(2));
      el.setAttribute('aria-valuetext', opts.say(value));
    }

    function set(v, silent) {
      raw = clamp(v, min, max);
      var nv = snapped(raw);
      if (nv === value) return;
      value = nv; paint();
      if (!silent) opts.onChange(value);
    }

    function nudge(d) { set(raw + d); }

    el.addEventListener('pointerdown', function (e) {
      capture(el, e); el.focus();
      lastDeg = pointerAngle(el, e).deg;
    });
    el.addEventListener('pointermove', function (e) {
      if (lastDeg === null) return;
      var p = pointerAngle(el, e);
      if (p.dist < 0.15) return;
      var d = p.deg - lastDeg;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      lastDeg = p.deg;
      nudge(d / 270 * range);
    });
    el.addEventListener('pointerup', function () { lastDeg = null; });
    el.addEventListener('pointercancel', function () { lastDeg = null; });
    el.addEventListener('wheel', function (e) {
      e.preventDefault();
      // Turn in proportion to the scroll distance: one mouse-wheel click is
      // about 3% of the range, and a trackpad's many small events add up
      // instead of each counting as a full click.
      var px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 300 : 1);
      nudge(clamp(-px / 3300, -0.05, 0.05) * range);
    }, { passive: false });
    el.addEventListener('dblclick', function () {
      if (opts.notch !== undefined) set(opts.notch);
    });
    paint();
    return {
      set: set, nudge: nudge
    };
  }

  /* ---------- wiring ---------- */

  function pct(v) { return (v > 0 ? '+' : '') + Math.round(v * 100); }

  function showInfo() {
    var p = P.list[state.ch], c = CONTROLS[state.ctl];
    $('info-ch').textContent = 'CH ' + p.ch;
    if (state.power === 'off' || state.power === 'dying') {
      $('info-title').textContent = 'Press POWER to switch the set on';
      $('info-blurb').textContent = 'The set is off. The knobs still turn.';
    } else {
      $('info-title').textContent = p.name;
      $('info-blurb').textContent = p.blurb;
    }
    var touched = Object.keys(state.adj).filter(function (k) { return state.adj[k] !== 0; });
    var s = 'PICTURE: ' + c.say.toUpperCase() + '  ' + pct(state.adj[c.id]);
    if (touched.length) s += '   (' + touched.length + ' control' + (touched.length > 1 ? 's' : '') + ' off center)';
    $('info-status').textContent = s;
  }

  var channelDial = Dial($('dial-channel'), P.list.map(function (p) { return String(p.ch); }), {
    radius: 43,
    say: function (i) { return 'Channel ' + P.list[i].ch + ', ' + P.list[i].name; },
    onStep: function (i) {
      state.ch = i;
      kick = 1;
      yoff = (0.2 + Math.random() * 0.6) * PERIOD;
      Sound.init(); Sound.clunk();
      showInfo();
    }
  });

  var adjustKnob = Knob($('knob-adjust'), {
    min: -1, max: 1, value: 0, notch: 0,
    say: function (v) { return CONTROLS[state.ctl].say + ' ' + pct(v) + ' percent'; },
    onChange: function (v) {
      state.adj[CONTROLS[state.ctl].id] = v;
      if (state.power === 'on') Sound.scratch();
      showInfo();
    }
  });

  var pictureDial = Dial($('dial-picture'), CONTROLS.map(function (c) { return c.label; }), {
    radius: 44,
    say: function (i) { return CONTROLS[i].say; },
    onStep: function (i) {
      state.ctl = i;
      $('adjust-what').textContent = CONTROLS[i].label;
      Sound.init(); Sound.tick();
      adjustKnob.set(state.adj[CONTROLS[i].id], true);
      showInfo();
    }
  });

  /* The NORMAL button: every picture control back to center. Nothing else resets them. */
  function resetPicture() {
    var dirty = Object.keys(state.adj).some(function (k) { return state.adj[k] !== 0; });
    Object.keys(state.adj).forEach(function (k) { state.adj[k] = 0; });
    adjustKnob.set(0, true);
    Sound.init(); Sound.tick();
    if (dirty && state.power === 'on') { degauss = 1; Sound.degauss(); }
    showInfo();
  }
  $('normal').addEventListener('click', resetPicture);

  var volumeKnob = Knob($('knob-volume'), {
    min: 0, max: 1, value: 0.25,
    say: function (v) { return Math.round(v * 100) + ' percent'; },
    onChange: function (v) {
      Sound.setVolume(v);
      if (state.power === 'on' && Math.random() < 0.4) Sound.scratch();
    }
  });

  function togglePower() {
    Sound.init();
    if (state.power === 'off' || state.power === 'dying') {
      state.power = 'warming'; state.powerT = 0;
      yoff = 0.5 * PERIOD; kick = 0.6;
      Sound.powerOn();
      powerBtn.setAttribute('aria-pressed', 'true');
    } else {
      state.power = 'dying'; state.powerT = 0;
      Sound.powerOff();
      powerBtn.setAttribute('aria-pressed', 'false');
    }
    showInfo();
  }
  powerBtn.addEventListener('click', togglePower);

  /* ---------- full screen ---------- */

  /* body.full does the work: it hides everything but the set and lets it fill the window.
     The browser's own full screen is asked for on top of that, and is optional (an iPhone
     refuses it), so the mode still works without it. */
  var fsBtn = $('fs-toggle');

  function nativeFull() { return document.fullscreenElement || document.webkitFullscreenElement; }

  function setFull(on) {
    document.body.classList.toggle('full', on);
    fsBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    fsBtn.textContent = on ? 'Exit' : 'Full screen';
    fsBtn.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
    if (on) window.scrollTo(0, 0);
  }

  function toggleFull() {
    var on = !document.body.classList.contains('full');
    setFull(on);
    var el = document.documentElement;
    try {
      if (on) {
        var req = el.requestFullscreen || el.webkitRequestFullscreen;
        var p = req && req.call(el);
        if (p && p.catch) p.catch(function () { /* refused: the window-sized mode is enough */ });
      } else if (nativeFull()) {
        (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      }
    } catch (err) { /* same: carry on without the browser's full screen */ }
  }
  fsBtn.addEventListener('click', toggleFull);

  /* Esc in the browser's full screen never reaches keydown, so follow the browser out. */
  function onNativeChange() {
    if (!nativeFull() && document.body.classList.contains('full')) setFull(false);
  }
  document.addEventListener('fullscreenchange', onNativeChange);
  document.addEventListener('webkitfullscreenchange', onNativeChange);

  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if (k === 'p' || k === 'P') togglePower();
    else if (k === 'f' || k === 'F') toggleFull();
    else if (k === 'Escape' && document.body.classList.contains('full')) toggleFull();
    else if (k === 'ArrowUp') channelDial.step(1);
    else if (k === 'ArrowDown') channelDial.step(-1);
    else if (k === 'ArrowRight') pictureDial.step(1);
    else if (k === 'ArrowLeft') pictureDial.step(-1);
    else if (k === ']') adjustKnob.nudge(0.05);
    else if (k === '[') adjustKnob.nudge(-0.05);
    else if (k === '=' || k === '+') volumeKnob.nudge(0.05);
    else if (k === '-') volumeKnob.nudge(-0.05);
    else if (k === 'n' || k === 'N') resetPicture();
    else if (k === 'm' || k === 'M') { Sound.init(); Sound.setMuted(!Sound.muted); }
    else return;
    e.preventDefault();
  });

  document.addEventListener('visibilitychange', function () { Sound.suspend(document.hidden); });

  /* ---------- picture ---------- */

  function genNoise() {
    for (var i = 0; i < n32.length; i++) {
      var v = (Math.random() * 256) | 0;
      n32[i] = 0xff000000 | (v << 16) | (v << 8) | v;
    }
    nctx.putImageData(nimg, 0, 0);
  }

  /* Sideways displacement of one scan line. This is where horizontal hold,
     the channel-change jolt and the degauss wobble all happen. */
  function lineShift(y, hh, snow, jit) {
    var m = Math.abs(hh), dx = 0;
    if (m > 0) {
      var bend = Math.exp(-y / 70) * m * 190;           // the top of the picture flags over first
      if (m < 0.35) dx = m * 120 + bend;
      else {
        var k = m - 0.35;
        dx = 42 + bend + y * k * 6.5 + T * k * 1.6 * W;  // then it breaks into drifting diagonal bands
      }
      dx *= sign(hh);
    }
    if (degauss > 0) dx += Math.sin(y * 0.045 + T * 38) * 16 * degauss;
    dx += jit * (kick * 34 + snow * snow * 7);
    dx %= W;
    return dx;
  }

  function compose(p, snow) {
    var a = state.adj;
    fctx.fillStyle = '#000'; fctx.fillRect(0, 0, W, H);
    if (!p.signal) return;
    var src = p.canvas;
    var bent = a.hhold !== 0 || degauss > 0 || kick > 0 || snow > 0.45;
    if (!bent && yoff === 0) { fctx.drawImage(src, 0, 0); return; }

    var SH = 2, jit = 0;
    for (var y = 0; y < H; y += SH) {
      var sy = Math.floor((y + yoff) % PERIOD);
      if (sy >= H) continue;                              // inside the blanking bar
      if (y % 8 === 0) jit = Math.random() - 0.5;
      var dx = bent ? Math.round(lineShift(y, a.hhold, snow, jit)) : 0;
      var h = Math.min(SH, H - sy);
      fctx.drawImage(src, 0, sy, W, h, dx, y, W, h);
      if (dx > 0) {
        fctx.drawImage(src, 0, sy, W, h, dx - W, y, W, h);
        fctx.fillRect(dx - 16, y, 16, h);                 // horizontal blanking shows as a dark seam
      } else if (dx < 0) {
        fctx.drawImage(src, 0, sy, W, h, dx + W, y, W, h);
        fctx.fillRect(dx + W, y, 16, h);
      }
    }
  }

  function setFilter(f) {
    if (f !== lastFilter) { screen.style.filter = f; lastFilter = f; }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now; T += dt;

    if (state.power === 'off') {
      ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);
      setFilter('none'); tube.classList.remove('on');
      Sound.update({ hiss: 0, tone: 0, buzz: 0, whine: 0, whineHz: 15734 });
      return;
    }

    state.powerT += dt;
    kick = Math.max(0, kick - dt / 0.38);
    degauss = Math.max(0, degauss - dt / 0.9);

    var p = P.list[state.ch], a = state.adj, pt = state.powerT;

    // power envelope: sy/sx squash the raster, lvl is brightness and sound level
    var sx = 1, sy = 1, lvl = 1, dot = 0, flash = 0;
    if (state.power === 'warming') {
      sy = Math.min(1, pt / 0.28); sy = 1 - (1 - sy) * (1 - sy);
      lvl = Math.min(1, 0.12 + Math.pow(pt / 1.3, 2));
      if (pt >= 1.3) { state.power = 'on'; showInfo(); }
    } else if (state.power === 'dying') {
      sy = Math.max(0.006, 1 - pt / 0.12);
      sx = pt < 0.12 ? 1 : Math.max(0.012, 1 - (pt - 0.12) / 0.18);
      flash = Math.min(1, pt / 0.1);
      lvl = 0;
      if (pt > 0.3) dot = Math.max(0, 1 - (pt - 0.3) / 0.7);
      if (pt > 1) { state.power = 'off'; return; }
    }
    tube.classList.toggle('on', state.power !== 'dying');

    // signal quality
    var snow = p.signal ? clamp(p.base.snow + Math.pow(Math.abs(a.fine), 1.5) * 0.95 + kick * 0.85, 0, 1) : 1;
    var ghost = p.base.ghost + a.ghost;

    // vertical hold
    if (Math.abs(a.vhold) > 0.03) {
      yoff += sign(a.vhold) * (18 + a.vhold * a.vhold * 950) * dt;
    } else if (yoff !== 0) {
      var tgt = yoff > PERIOD / 2 ? PERIOD : 0;             // lock to whichever edge is nearer
      yoff += (tgt - yoff) * Math.min(1, dt * 9);
      if (Math.abs(tgt - yoff) < 0.6) yoff = 0;
    }
    if (yoff >= PERIOD) { yoff -= PERIOD; Sound.blip(); }
    else if (yoff < 0) { yoff += PERIOD; Sound.blip(); }

    compose(p, snow);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);

    if (state.power === 'dying' && pt > 0.3) {
      ctx.globalAlpha = dot;
      var g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 26);
      g.addColorStop(0, '#fff'); g.addColorStop(0.2, 'rgba(220,235,255,.8)'); g.addColorStop(1, 'rgba(160,190,255,0)');
      ctx.fillStyle = g; ctx.fillRect(W / 2 - 30, H / 2 - 30, 60, 60);
      ctx.globalAlpha = 1;
      setFilter('none');
    } else {
      ctx.translate(W / 2, H / 2); ctx.scale(sx, sy); ctx.translate(-W / 2, -H / 2);
      var strength = 1 - 0.78 * snow;
      ctx.globalAlpha = strength; ctx.drawImage(fb, 0, 0);
      if (Math.abs(ghost) > 0.02 && p.signal) {
        var gm = Math.min(1, Math.abs(ghost));
        ctx.globalAlpha = strength * 0.4 * gm; ctx.drawImage(fb, ghost * 44, 0);
        ctx.globalAlpha = strength * 0.17 * gm; ctx.drawImage(fb, ghost * 90, 0);
      }
      genNoise();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.05 + 0.95 * snow; ctx.drawImage(noise, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      if (flash > 0) { ctx.globalAlpha = flash; ctx.fillStyle = '#eef4ff'; ctx.fillRect(0, 0, W, H); }
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      var bright = (1 + a.bright * 0.75) * (state.power === 'warming' ? lvl : 1);
      var contrast = Math.max(0.15, 1 + a.contrast * 0.85);
      var f = 'brightness(' + bright.toFixed(3) + ') contrast(' + contrast.toFixed(3) + ')';
      var wob = degauss > 0 ? Math.sin(T * 31) * 70 * degauss : 0;
      if (p.mono || !p.signal) {
        if (a.tint !== 0) f += ' sepia(' + Math.min(1, Math.abs(a.tint) * 1.2).toFixed(2) + ') hue-rotate(' + Math.round(a.tint * 150) + 'deg)';
      } else {
        var sat = clamp(1 - snow * 1.25, 0, 1);            // color drops out first on a weak signal
        f += ' saturate(' + sat.toFixed(2) + ') hue-rotate(' + Math.round(a.tint * 180 + wob) + 'deg)';
      }
      f += ' blur(' + (0.35 + Math.max(0, a.bright) * 1.1).toFixed(2) + 'px)';
      setFilter(f);
    }

    var on = state.power === 'dying' ? 0 : lvl;
    Sound.update({
      hiss: on * (0.015 + snow * 0.5),
      tone: on * (p.signal && p.tone ? (1 - snow) * 0.11 : 0),
      toneHz: p.tone || 0,
      buzz: on * (0.012 + Math.abs(a.vhold) * 0.06 + (p.signal ? Math.abs(a.fine) * 0.14 : 0) + Math.max(0, a.bright) * 0.04 + Math.abs(a.hhold) * 0.03),
      whine: on * (0.0025 + Math.abs(a.hhold) * 0.006),
      whineHz: 15734 - Math.abs(a.hhold) * 10500
    });
  }

  /* ---------- cabinets ---------- */

  /* Each set is a skin in css/sets.css. The picture, sound and knobs are the same in all of them. */
  var SETS = [
    { id: 'saturday', name: 'Woodgrain table set', era: 'mid 70s', badge: 'Saturday', sub: 'DELUXE COLOR 25 \u00b7 SOLID STATE' },
    { id: 'lowboy', name: 'Lowboy console', era: 'mid 60s', badge: 'Homestead', sub: 'CONSOLE 23' },
    { id: 'portable', name: 'Two-tone portable', era: 'early 60s', badge: 'Skipper', sub: 'PORTABLE 17' },
    { id: 'roundtube', name: 'Rounded-tube tabletop', era: 'early 60s', badge: 'Halo', sub: 'PANORAMIC 21' },
    { id: 'danish', name: 'Danish modern', era: 'mid 60s', badge: 'Fjord', sub: 'MODEL 65' },
    { id: 'sphere', name: 'Space-age sphere', era: 'late 60s', badge: 'Orbit', sub: 'ALL TRANSISTOR' },
    { id: 'cube', name: 'Plastic cube', era: 'early 70s', badge: 'Tangerine', sub: 'SOLID STATE 12' },
    { id: 'kitchen', name: 'Kitchen portable', era: 'mid 70s', badge: 'Sunnyside', sub: 'PERSONAL 9' },
    { id: 'mediterranean', name: 'Mediterranean console', era: 'mid 70s', badge: 'Castile', sub: 'GRAND COLOR 25' }
  ];
  var setButtons = [];

  function chooseSet(id, quiet) {
    var s = SETS.filter(function (x) { return x.id === id; })[0] || SETS[0];
    $('tv').setAttribute('data-set', s.id);
    $('badge-name').textContent = s.badge;
    $('badge-sub').textContent = s.sub;
    $('set-now').textContent = s.name + ', ' + s.era;
    setButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.value === s.id)); });
    try { localStorage.setItem('tv-set', s.id); } catch (err) { /* private mode: just don't remember */ }
    if (!quiet) { Sound.init(); Sound.tick(); }
  }

  SETS.forEach(function (s) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'set'; b.value = s.id;
    var t = document.createElement('i'); t.className = 'thumb'; t.setAttribute('data-set', s.id);
    var n = document.createElement('span'); n.textContent = s.name;
    var e = document.createElement('small'); e.textContent = s.era;
    b.appendChild(t); b.appendChild(n); b.appendChild(e);
    b.addEventListener('click', function () { chooseSet(s.id); });
    $('set-list').appendChild(b);
    setButtons.push(b);
  });
  var savedSet = null;
  try { savedSet = localStorage.getItem('tv-set'); } catch (err) { /* no storage */ }
  chooseSet(savedSet || SETS[0].id, true);

  showInfo();
  requestAnimationFrame(frame);

  // for poking at it from the console and for automated checks
  window.TV = { state: state, togglePower: togglePower, normal: resetPicture, channel: channelDial, picture: pictureDial, adjust: adjustKnob, volume: volumeKnob, sets: SETS, chooseSet: chooseSet };
})();
