/* All sound is synthesized with Web Audio. No audio files.
   Two paths: "mech" for the knobs and switches (always audible) and
   "spk" for what comes out of the set's speaker (follows VOLUME). */
window.TVSound = (function () {
  'use strict';
  var ac = null, master, mech, spk, noiseBuf;
  var hissG, toneO, toneG, buzzG, whineO, whineG;
  var muted = false, volume = 0.55, lastBlip = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();

    master = ac.createGain(); master.gain.value = muted ? 0 : 1;
    var comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);

    mech = ac.createGain(); mech.gain.value = 0.9; mech.connect(master);

    // a small oval speaker: not much bass, not much top
    spk = ac.createGain(); spk.gain.value = volGain();
    var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 170;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    spk.connect(hp); hp.connect(lp); lp.connect(master);

    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    var hiss = ac.createBufferSource(); hiss.buffer = noiseBuf; hiss.loop = true;
    hissG = ac.createGain(); hissG.gain.value = 0;
    hiss.connect(hissG); hissG.connect(spk); hiss.start();

    toneO = ac.createOscillator(); toneO.type = 'sine'; toneO.frequency.value = 1000;
    toneG = ac.createGain(); toneG.gain.value = 0;
    toneO.connect(toneG); toneG.connect(spk); toneO.start();

    var buzzO = ac.createOscillator(); buzzO.type = 'sawtooth'; buzzO.frequency.value = 60;
    var buzzF = ac.createBiquadFilter(); buzzF.type = 'lowpass'; buzzF.frequency.value = 900;
    buzzG = ac.createGain(); buzzG.gain.value = 0;
    buzzO.connect(buzzF); buzzF.connect(buzzG); buzzG.connect(spk); buzzO.start();

    // flyback whistle: comes off the chassis, not the speaker
    whineO = ac.createOscillator(); whineO.type = 'sine'; whineO.frequency.value = 15734;
    whineG = ac.createGain(); whineG.gain.value = 0;
    whineO.connect(whineG); whineG.connect(master); whineO.start();
  }

  function volGain() { return volume * volume * 1.6; }

  function setVolume(v) {
    volume = v;
    if (ac) spk.gain.setTargetAtTime(volGain(), ac.currentTime, 0.03);
  }

  function setMuted(m) {
    muted = m;
    if (ac) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.02);
  }

  function suspend(on) {
    if (!ac) return;
    if (on) ac.suspend(); else ac.resume();
  }

  /* Called every frame with the levels the picture state implies. */
  function update(p) {
    if (!ac) return;
    var t = ac.currentTime;
    hissG.gain.setTargetAtTime(p.hiss, t, 0.03);
    toneG.gain.setTargetAtTime(p.tone, t, 0.05);
    if (p.toneHz) toneO.frequency.setTargetAtTime(p.toneHz, t, 0.01);
    buzzG.gain.setTargetAtTime(p.buzz, t, 0.04);
    whineG.gain.setTargetAtTime(p.whine, t, 0.05);
    whineO.frequency.setTargetAtTime(p.whineHz, t, 0.04);
  }

  function burst(dest, o) {
    var t = ac.currentTime + (o.delay || 0);
    var s = ac.createBufferSource(); s.buffer = noiseBuf;
    var f = ac.createBiquadFilter(); f.type = o.type || 'bandpass';
    f.frequency.value = o.freq; f.Q.value = o.q || 1;
    var g = ac.createGain();
    g.gain.setValueAtTime(o.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + o.dur + 0.02);
  }

  function sweep(dest, o) {
    var t = ac.currentTime + (o.delay || 0);
    var osc = ac.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var g = ac.createGain();
    g.gain.setValueAtTime(o.gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + o.dur);
    var node = osc;
    if (o.lowpass) {
      var f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lowpass;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(dest);
    osc.start(t); osc.stop(t + o.dur + 0.02);
  }

  /* The channel selector: a heavy rotary switch with a spring detent. */
  function clunk() {
    if (!ac) return;
    sweep(mech, { f0: 170, f1: 52, dur: 0.1, gain: 0.95 });
    burst(mech, { freq: 1700, q: 0.9, dur: 0.04, gain: 0.75 });
    burst(mech, { type: 'highpass', freq: 4200, dur: 0.012, gain: 0.5 });
    sweep(mech, { f0: 125, f1: 60, dur: 0.05, gain: 0.35, delay: 0.045 });
    burst(mech, { freq: 2700, q: 1.4, dur: 0.022, gain: 0.3, delay: 0.045 });
  }

  /* The picture selector: lighter, plasticky. */
  function tick() {
    if (!ac) return;
    burst(mech, { freq: 3300, q: 1.6, dur: 0.016, gain: 0.4 });
    sweep(mech, { f0: 320, f1: 150, dur: 0.028, gain: 0.28 });
  }

  /* A dusty potentiometer crackling through the speaker. */
  function scratch() {
    if (!ac) return;
    burst(spk, { freq: 1500 + Math.random() * 3500, q: 2, dur: 0.008 + Math.random() * 0.016, gain: 0.12 + Math.random() * 0.2 });
  }

  function switchClick() {
    if (!ac) return;
    sweep(mech, { f0: 230, f1: 80, dur: 0.05, gain: 0.7 });
    burst(mech, { type: 'highpass', freq: 3000, dur: 0.012, gain: 0.5 });
  }

  function powerOn() {
    if (!ac) return;
    switchClick();
    sweep(mech, { type: 'sawtooth', f0: 60, f1: 58, dur: 0.55, gain: 0.22, lowpass: 380, delay: 0.03 });
    sweep(master, { f0: 2400, f1: 15734, dur: 0.9, gain: 0.012, delay: 0.05 });
  }

  function powerOff() {
    if (!ac) return;
    switchClick();
    sweep(master, { f0: 15000, f1: 500, dur: 0.38, gain: 0.02 });
    burst(spk, { freq: 300, q: 0.7, dur: 0.05, gain: 0.5, delay: 0.01 });
  }

  /* Everything back to normal: the degaussing coil thrums and dies away. */
  function degauss() {
    if (!ac) return;
    sweep(mech, { type: 'sawtooth', f0: 60, f1: 59, dur: 0.85, gain: 0.5, lowpass: 420 });
    sweep(mech, { f0: 120, f1: 118, dur: 0.6, gain: 0.25 });
    burst(mech, { freq: 900, q: 0.8, dur: 0.03, gain: 0.3 });
  }

  /* The blanking bar going past while the picture rolls. */
  function blip() {
    if (!ac) return;
    var now = ac.currentTime;
    if (now - lastBlip < 0.05) return;
    lastBlip = now;
    sweep(spk, { type: 'sawtooth', f0: 62, f1: 58, dur: 0.07, gain: 0.3, lowpass: 1200 });
  }

  return {
    init: init, update: update, setVolume: setVolume, setMuted: setMuted, suspend: suspend,
    clunk: clunk, tick: tick, scratch: scratch, powerOn: powerOn, powerOff: powerOff,
    degauss: degauss, blip: blip,
    get ready() { return !!ac; },
    get muted() { return muted; }
  };
})();
