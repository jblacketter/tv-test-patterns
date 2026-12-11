/* Channel line-up. Each channel is drawn once into a 640x480 canvas.
   signal:false means no station, so the set shows snow. */
window.TVPatterns = (function () {
  'use strict';
  var W = 640, H = 480;
  var CARD = '"Cooper Black", "Rockwell Extra Bold", "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif';
  var SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

  function text(ctx, str, x, y, font, fill) {
    ctx.font = font; ctx.fillStyle = fill;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function gray(v) { return 'rgb(' + v + ',' + v + ',' + v + ')'; }

  function drawLoading(ctx) {
    ctx.fillStyle = '#777'; ctx.fillRect(0, 0, W, H);
  }

  function drawBars(ctx) {
    var bars = ['#bfbfbf', '#bfbf00', '#00bfbf', '#00bf00', '#bf00bf', '#bf0000', '#0000bf'];
    var bw = W / 7, top = Math.round(H * 0.75), i;
    for (i = 0; i < 7; i++) {
      ctx.fillStyle = bars[i];
      ctx.fillRect(Math.floor(i * bw), 0, Math.ceil(bw) + 1, top);
    }
    var low = ['#00214c', '#ffffff', '#32006a', '#000000'];
    for (i = 0; i < 4; i++) {
      ctx.fillStyle = low[i];
      ctx.fillRect(i * W / 4, top, W / 4, H - top);
    }
  }

  function drawCrosshatch(ctx) {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f2f2f2';
    var x, y;
    for (x = 20; x < W; x += 40) ctx.fillRect(x - 1, 0, 2, H);
    for (y = 20; y < H; y += 40) ctx.fillRect(0, y - 1, W, 2);
    for (x = 40; x < W; x += 40) for (y = 40; y < H; y += 40) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }

  /* Fan of converging lines: the classic way to read off resolution. */
  function wedge(ctx, cx, cy, angle, r0, r1, n, spread) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    for (var i = 0; i < n; i++) {
      if (i % 2) continue;
      var a0 = -spread / 2 + spread * i / n, a1 = -spread / 2 + spread * (i + 1) / n;
      ctx.beginPath();
      ctx.moveTo(r0 * Math.cos(a0 * 0.25), r0 * Math.sin(a0 * 0.25));
      ctx.lineTo(r1 * Math.cos(a0), r1 * Math.sin(a0));
      ctx.lineTo(r1 * Math.cos(a1), r1 * Math.sin(a1));
      ctx.lineTo(r0 * Math.cos(a1 * 0.25), r0 * Math.sin(a1 * 0.25));
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawStationCard(ctx) {
    var cx = W / 2, cy = H / 2, i;
    ctx.fillStyle = '#7c7c7c'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#a2a2a2';
    for (i = 20; i < W; i += 40) ctx.fillRect(i, 0, 1, H);
    for (i = 20; i < H; i += 40) ctx.fillRect(0, i, W, 1);

    // corner targets
    [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]].forEach(function (p) {
      ctx.fillStyle = '#e6e6e6'; ctx.beginPath(); ctx.arc(p[0], p[1], 52, 0, 7); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#111';
      for (var k = 0; k < 4; k++) wedge(ctx, p[0], p[1], k * Math.PI / 2, 8, 46, 14, 0.5);
      ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill();
    });

    // main circle
    ctx.fillStyle = '#d2d2d2'; ctx.beginPath(); ctx.arc(cx, cy, 215, 0, 7); ctx.fill();
    ctx.strokeStyle = '#0c0c0c'; ctx.lineWidth = 5; ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 204, 0, 7); ctx.stroke();

    ctx.fillStyle = '#0c0c0c';
    wedge(ctx, cx, cy, 0, 22, 118, 22, 0.42);
    wedge(ctx, cx, cy, Math.PI, 22, 118, 22, 0.42);
    wedge(ctx, cx, cy, Math.PI / 2, 22, 108, 22, 0.42);
    wedge(ctx, cx, cy, -Math.PI / 2, 22, 108, 22, 0.42);

    for (i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#d2d2d2' : '#0c0c0c';
      ctx.beginPath(); ctx.arc(cx, cy, 20 - i * 5, 0, 7); ctx.fill();
    }

    // gray steps
    var steps = 10, sw = 26, sx = cx - steps * sw / 2;
    for (i = 0; i < steps; i++) {
      ctx.fillStyle = gray(Math.round(255 * i / (steps - 1)));
      ctx.fillRect(sx + i * sw, cy + 128, sw, 26);
    }
    ctx.strokeStyle = '#0c0c0c'; ctx.lineWidth = 2; ctx.strokeRect(sx, cy + 128, steps * sw, 26);

    ctx.fillStyle = '#0c0c0c';
    ctx.fillRect(cx - 88, cy - 186, 176, 40);
    ctx.fillRect(cx - 74, cy + 164, 148, 30);
    text(ctx, 'K-SAT', cx, cy - 165, '700 30px ' + SANS, '#f4f4f4');
    text(ctx, 'CHANNEL 7', cx, cy + 180, '700 19px ' + SANS, '#f4f4f4');
  }

  function drawGrayscale(ctx) {
    var i, x;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    // staircase
    for (i = 0; i < 10; i++) {
      ctx.fillStyle = gray(Math.round(255 * i / 9));
      ctx.fillRect(i * 64, 0, 64, 170);
    }
    // multiburst: bursts of ever finer lines on mid gray
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 170, W, 170);
    var periods = [32, 16, 10, 6, 4, 2], bw = 88, gap = 16, x0 = 24;
    periods.forEach(function (p, k) {
      var bx = x0 + k * (bw + gap);
      for (x = 0; x < bw; x++) {
        var v = Math.round(128 + 110 * Math.sin(2 * Math.PI * x / p));
        ctx.fillStyle = gray(v); ctx.fillRect(bx + x, 190, 1, 130);
      }
    });
    // ramp
    var g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#000'); g.addColorStop(1, '#fff');
    ctx.fillStyle = g; ctx.fillRect(0, 340, W, 140);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawStandBy(ctx) {
    var cols = ['#3a2010', '#7a3b1d', '#c8551b', '#e0892b', '#e3b341', '#f1e3c0', '#3a2010'];
    for (var i = 0; i < cols.length; i++) {
      var m = i * 24;
      ctx.fillStyle = cols[i];
      if (i === 0) ctx.fillRect(0, 0, W, H);
      else { roundRect(ctx, m, m, W - 2 * m, H - 2 * m, 70 - i * 4); ctx.fill(); }
    }
    text(ctx, 'PLEASE', W / 2, 196, '400 62px ' + CARD, '#f1e3c0');
    text(ctx, 'STAND BY', W / 2, 262, '400 62px ' + CARD, '#e3b341');
    text(ctx, 'WE ARE EXPERIENCING TECHNICAL DIFFICULTIES', W / 2, 318, '700 13px ' + SANS, '#f1e3c0');
  }

  function drawSignOn(ctx) {
    var bands = ['#2b1640', '#5a1f4a', '#9c2f3f', '#d2542a', '#e8862a', '#f2b33a', '#f7d667'];
    var bh = 330 / bands.length, i;
    for (i = 0; i < bands.length; i++) { ctx.fillStyle = bands[i]; ctx.fillRect(0, i * bh, W, bh + 1); }
    // sun with rays
    ctx.save(); ctx.translate(W / 2, 330);
    for (i = 0; i < 13; i++) {
      var a = Math.PI + (i + 0.25) * Math.PI / 13;
      ctx.fillStyle = 'rgba(255, 236, 160, .28)';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 700, Math.sin(a) * 700);
      ctx.lineTo(Math.cos(a + 0.12) * 700, Math.sin(a + 0.12) * 700);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff1b0'; ctx.beginPath(); ctx.arc(0, 0, 104, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#f7d667'; ctx.beginPath(); ctx.arc(0, 0, 84, Math.PI, 0); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#2a1608'; ctx.fillRect(0, 330, W, 150);
    ctx.fillStyle = '#e8862a'; ctx.fillRect(0, 330, W, 6);
    text(ctx, 'GOOD MORNING', W / 2, 96, '400 54px ' + CARD, '#fff1b0');
    text(ctx, 'OUR BROADCAST DAY BEGINS AT 6:00', W / 2, 376, '700 19px ' + SANS, '#f7d667');
    text(ctx, 'CARTOONS AT 7:00', W / 2, 414, '400 34px ' + CARD, '#fff1b0');
    text(ctx, 'K-SAT  CHANNEL 12', W / 2, 452, '700 14px ' + SANS, '#e8862a');
  }

  function drawBullseye(ctx) {
    var cx = W / 2, cy = H / 2, r, i;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 2;
    for (r = 30; r <= 390; r += 30) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
    ctx.lineWidth = 1.2;
    for (i = 0; i < 12; i++) {
      var a = i * Math.PI / 12;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 420, cy - Math.sin(a) * 420);
      ctx.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420);
      ctx.stroke();
    }
    ctx.lineWidth = 3; ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
  }

  var INDIAN = 'Introduced by RCA in 1939 and generated by a special tube with the picture baked into it. Stations ran it before sign-on so engineers and viewers could set focus, linearity and contrast.';
  var OWN = 'Drawn in code for this page.';

  var list = [
    { ch: 2, name: 'RCA Indian Head pattern', mono: true, tone: 400, image: 'assets/indian-head.svg', blurb: INDIAN },
    { ch: 3, name: 'No station', signal: false, blurb: 'Nothing broadcasting here. Just snow and hiss.' },
    { ch: 4, name: 'Color bars', tone: 1000, draw: drawBars, blurb: 'Seven bars at three-quarter strength over a row of reference patches, in the style of the EIA bars stations used to line up hue and saturation. Usually aired with a steady tone.' },
    { ch: 5, name: 'Crosshatch and dots', mono: true, draw: drawCrosshatch, blurb: 'A convergence pattern. On a color set the three electron guns had to land on the same spot, and a repairman used a grid like this to line them up. ' + OWN },
    { ch: 6, name: 'No station', signal: false, blurb: 'Nothing broadcasting here. Just snow and hiss.' },
    { ch: 7, name: 'K-SAT station card', mono: true, tone: 400, draw: drawStationCard, blurb: 'A made-up station identification card with the usual furniture: circles for linearity, wedges for resolution and a strip of gray steps. ' + OWN },
    { ch: 8, name: 'Gray steps, multiburst and ramp', mono: true, draw: drawGrayscale, blurb: 'Three engineering signals stacked up: a staircase for brightness and contrast, bursts of finer and finer lines for sharpness, and a smooth ramp. ' + OWN },
    { ch: 9, name: 'Indian Head, distant station', mono: true, tone: 400, image: 'assets/indian-head.svg', base: { snow: 0.3, ghost: 0.55 }, blurb: 'The same pattern from a station two counties over: snowy, with a ghost from a signal bouncing off something on the way.' },
    { ch: 10, name: 'Please stand by', draw: drawStandBy, blurb: 'The card that went up when something broke at the station. ' + OWN },
    { ch: 11, name: 'No station', signal: false, blurb: 'Nothing broadcasting here. Just snow and hiss.' },
    { ch: 12, name: 'Sign-on card', draw: drawSignOn, blurb: 'A made-up sign-on card for the wait before Saturday morning cartoons. ' + OWN },
    { ch: 13, name: 'Linearity bullseye', mono: true, draw: drawBullseye, blurb: 'Circles should be round and evenly spaced. If they are egg-shaped, the height and width controls need a tweak. ' + OWN }
  ];

  var images = {};

  list.forEach(function (p) {
    if (p.signal === undefined) p.signal = true;
    p.base = p.base || { snow: 0, ghost: 0 };
    p.tone = p.tone || 0;
    if (!p.signal) return;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    p.canvas = c;
    var ctx = c.getContext('2d');
    if (p.draw) { p.draw(ctx); return; }
    drawLoading(ctx);
    var img = images[p.image];
    if (!img) {
      img = images[p.image] = new Image();
      img.src = p.image;
    }
    img.addEventListener('load', function () { ctx.drawImage(img, 0, 0, W, H); p.loaded = true; });
    img.addEventListener('error', function () {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      text(ctx, 'PATTERN IMAGE MISSING', W / 2, H / 2, '700 22px ' + SANS, '#ddd');
    });
  });

  return { W: W, H: H, list: list };
})();
