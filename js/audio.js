'use strict';
// Synthesized chiptune SFX (WebAudio; the reserve of the recorded ones: js/sfx.js) + MP3 soundtracks (art/Soundtracks) with chiptune fallback
(function () {
  const A = {
    ctx: null, master: null, sfxBus: null, musBus: null, noiseBuf: null, pulse: null, pulse12: null,
    song: null, songName: '', step: 0, nextTime: 0, timer: null,
    muted: false, ducked: false,
    vol: { master: 100, music: 50, sfx: 50 }, // player settings in % (js/settings.js)
    masterMax: 0.8, musMax: 0.64, bgmMax: 0.9, sfxMax: 1.1, // gains at 100%
    bgm: null, fadeTimer: null,
  };
  G.Audio = A;

  const TRACK_DIR = 'art/Soundtracks/';
  const TRACKS = {
    opening:    { file: '01. Opening Theme (Power Rangers Theme).mp3', loop: false, fallback: 'title' },
    menu:       { file: '02. Main Menu Theme.mp3', loop: true, fallback: 'title' },
    title:      { file: '02. Main Menu Theme.mp3', loop: true, fallback: 'title' },
    select:     { file: '03. Ranger Select and Stage Select.mp3', loop: true, fallback: 'select' },
    stage:      { file: "09. Side Scrolling Beat'Em Up Stage BGM 01.mp3", loop: true, fallback: 'stage' },
    stage1:     { file: "09. Side Scrolling Beat'Em Up Stage BGM 01.mp3", loop: true, fallback: 'stage' },
    stage2:     { file: "11. Side Scrolling Beat'Em Up Stage BGM 02.mp3", loop: true, fallback: 'stage' },
    stage3:     { file: "19. Side Scrolling Beat'Em Up Stage BGM 04.mp3", loop: true, fallback: 'stage' },
    stage4:     { file: "20. Side Scrolling Beat'Em Up Stage BGM 05.mp3", loop: true, fallback: 'stage' },
    boss:       { file: '18. Megazord Battle BGM.mp3', loop: true, fallback: 'boss' },
    stageclear: { file: '23. Stage Clear.mp3', loop: false, fallback: 'victory' },
    victory:    { file: '23. Stage Clear.mp3', loop: false, fallback: 'victory' },
    gameover:   { file: '24. Game Over.mp3', loop: false, fallback: 'gameover' },
  };
  const cache = {}; // file -> { file, el, loop, fade, rate, failed, ended, waiting }

  function targetVol() {
    return A.muted ? 0 : A.bgmMax * A.vol.music / 100 * A.vol.master / 100 * (A.ducked ? 0.28 : 1) * (performance.now() < dipEnd ? 0.45 : 1);
  }
  // the music steps back for a moment under a big effect (js/sfx.js)
  let dipEnd = 0;
  A.dip = (sec) => {
    dipEnd = Math.max(dipEnd, performance.now() + sec * 1000);
    applyVolumes();
    setTimeout(applyVolumes, sec * 1000 + 30);
  };

  // gains of the synthesized side (effects + fallback chiptunes)
  function applyGains() {
    if (!A.ctx) return;
    A.master.gain.value = A.muted ? 0 : A.masterMax * A.vol.master / 100;
    A.sfxBus.gain.value = A.sfxMax * A.vol.sfx / 100;
    A.musBus.gain.value = A.musMax * A.vol.music / 100 * (A.ducked ? 0.28 : 1);
  }

  function applyVolumes() {
    let activeFade = false;
    const tv = targetVol();
    for (const k in cache) {
      const e = cache[k];
      if (!e.el) continue;
      e.el.muted = A.muted;
      if (e === A.bgm) {
        if (e.fade < 1) {
          e.fade = Math.min(1, e.fade + e.rate);
          if (e.fade < 1) activeFade = true;
        }
        e.el.volume = G.clamp(e.fade * tv, 0, 1);
      } else if (!e.el.paused) {
        e.fade = Math.max(0, e.fade - e.rate);
        if (e.fade <= 0.01) {
          e.fade = 0;
          e.el.volume = 0;
          e.el.pause();
          try { e.el.currentTime = 0; } catch (_) { /* ignore */ }
        } else {
          e.el.volume = G.clamp(e.fade * tv, 0, 1);
          activeFade = true;
        }
      }
    }
    if (!activeFade && A.fadeTimer) {
      clearInterval(A.fadeTimer);
      A.fadeTimer = null;
    }
  }

  function ensureFadeTimer() {
    if (!A.fadeTimer) A.fadeTimer = setInterval(applyVolumes, 40);
  }

  function getEntry(def) {
    let e = cache[def.file];
    if (e) return e;
    const el = typeof Audio !== 'undefined' ? new Audio() : null;
    e = cache[def.file] = {
      file: def.file,
      el,
      loop: !!def.loop,
      fallback: def.fallback,
      fade: 1,
      rate: 1,
      failed: !el,
      ended: false,
      waiting: false,
    };
    if (!el) return e;
    el.preload = 'auto';
    el.loop = !!def.loop;
    const url = TRACK_DIR + def.file.split('/').map(encodeURIComponent).join('/');
    if (location.hostname !== 'game.localhost') el.src = url;
    else fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.blob(); }) // the Android app: a song is loaded whole (its WebView cannot seek in the files of the app)
      .then((b) => { el.src = URL.createObjectURL(b); if (A.bgm === e) tryStartEntry(e); }, () => el.dispatchEvent(new Event('error')));
    el.addEventListener('ended', () => {
      if (!e.loop) {
        e.ended = true;
        if (A.bgm === e) A.song = null;
      }
    });
    el.addEventListener('error', () => {
      e.failed = true;
      if (A.bgm === e) {
        A.bgm = null;
        playChip(e.fallback);
      }
    });
    return e;
  }

  function tryStartEntry(e) {
    if (!e || !e.el || e.failed) return;
    e.el.muted = A.muted;
    e.el.volume = G.clamp(e.fade * targetVol(), 0, 1);
    const p = e.el.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { e.waiting = false; }).catch(() => {
        // Autoplay blocked until first user gesture; A.init() will resume it
        e.waiting = true;
      });
    }
  }

  // a theme of art/Soundtracks/Temas (G.THEMES): played once, the game picks the next when it ends
  const themeOf = (file) => {
    const name = 'theme:' + file;
    if (!TRACKS[name]) TRACKS[name] = { file: 'Temas/' + file, loop: false, fallback: 'stage' };
    return name;
  };
  A.theme = (file, opts) => A.play(themeOf(file), opts);
  A.preloadTheme = (file) => A.preload(themeOf(file));

  A.preload = (name) => {
    const def = TRACKS[name];
    if (def) getEntry(def);
  };

  A.init = () => {
    if (!A.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        const ctx = (A.ctx = new AC());
        A.master = ctx.createGain(); A.master.connect(ctx.destination);
        const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
        comp.connect(A.master);
        A.sfxBus = ctx.createGain(); A.sfxBus.connect(comp);
        A.musBus = ctx.createGain(); A.musBus.connect(comp);
        applyGains();
        const len = ctx.sampleRate * 1.5;
        A.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = A.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const pw = (duty) => {
          const n = 32, re = new Float32Array(n), im = new Float32Array(n);
          for (let k = 1; k < n; k++) im[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
          return ctx.createPeriodicWave(re, im);
        };
        A.pulse = pw(0.25); A.pulse12 = pw(0.125);
      }
    } else if (A.ctx.state === 'suspended') {
      A.ctx.resume();
    }
    if (A.bgm && !A.bgm.failed && A.bgm.el && A.bgm.el.paused && !A.bgm.ended) {
      tryStartEntry(A.bgm);
    }
    if (A.pendingSong) {
      const s = A.pendingSong;
      A.pendingSong = null;
      playChip(s);
    }
  };

  // phones: silence while the game is in the background
  if (/Android|iPhone|iPad/i.test(navigator.userAgent)) document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { if (A.ctx) A.init(); return; }
    for (const k in cache) if (cache[k].el) cache[k].el.pause();
    if (A.ctx) A.ctx.suspend();
  });

  A.toggleMute = () => {
    A.muted = !A.muted;
    applyGains();
    applyVolumes();
  };

  // which: 'master' | 'music' | 'sfx', v: 0..100
  A.setVolume = (which, v) => {
    A.vol[which] = G.clamp(v, 0, 100);
    applyGains();
    applyVolumes();
  };

  // lower the music while the game is paused / on the continue screen; starting another track restores it
  A.setPaused = (paused) => {
    const d = !!paused;
    if (A.ducked === d) return;
    A.ducked = d;
    applyGains();
    applyVolumes();
  };

  function osc(type, f0, f1, t, dur, vol, bus, attack = 0.005) {
    const ctx = A.ctx;
    const o = ctx.createOscillator();
    if (type === 'pulse') o.setPeriodicWave(A.pulse);
    else if (type === 'pulse12') o.setPeriodicWave(A.pulse12);
    else o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || A.sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  function noise(t, dur, vol, ftype, f0, f1, bus, q = 1) {
    const ctx = A.ctx;
    const s = ctx.createBufferSource();
    s.buffer = A.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || A.sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  const lastPlay = {};
  A.sfx = (name) => {
    if (!A.ctx || A.muted) return;
    const now = A.ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.03) return;
    lastPlay[name] = now;
    const t = now + 0.005;
    switch (name) {
      case 'hit': noise(t, 0.09, 0.7, 'bandpass', 2200, 900, null, 0.8); osc('square', 220, 70, t, 0.08, 0.25); break;
      case 'hit2': noise(t, 0.18, 0.9, 'lowpass', 2600, 300); osc('square', 160, 40, t, 0.16, 0.35); osc('sine', 90, 30, t, 0.2, 0.5); break;
      case 'swing': noise(t, 0.09, 0.18, 'bandpass', 700, 2400, null, 2); break;
      case 'slash': noise(t, 0.14, 0.5, 'highpass', 2500, 7000); osc('sawtooth', 1400, 500, t, 0.1, 0.08); break;
      case 'jump': osc('pulse', 260, 620, t, 0.12, 0.18); break;
      case 'land': noise(t, 0.07, 0.25, 'lowpass', 600, 200); break;
      case 'guard': noise(t, 0.05, 0.12, 'highpass', 2000, 4000); break;
      case 'block': osc('square', 1500, 1100, t, 0.05, 0.14); osc('triangle', 2400, 2000, t, 0.09, 0.12); noise(t, 0.06, 0.3, 'highpass', 3500, 6000); break;
      case 'guardbreak': osc('square', 900, 200, t, 0.3, 0.22); noise(t, 0.25, 0.5, 'bandpass', 2400, 600, null, 0.8); break;
      case 'hurt': osc('pulse', 300, 110, t, 0.14, 0.22); break;
      case 'ko': osc('pulse', 520, 60, t, 0.5, 0.25); noise(t, 0.35, 0.3, 'lowpass', 1500, 100); break;
      case 'fire': noise(t, 0.45, 0.6, 'bandpass', 500, 2400, null, 0.7); osc('sawtooth', 90, 340, t, 0.35, 0.18); break;
      case 'zap': osc('sawtooth', 1200, 180, t, 0.16, 0.16); osc('pulse12', 1800, 300, t, 0.12, 0.1); break;
      case 'shoot': osc('triangle', 700, 1500, t, 0.12, 0.3); noise(t, 0.08, 0.2, 'highpass', 3000); break;
      case 'boom': noise(t, 0.7, 1.0, 'lowpass', 900, 60); osc('sine', 110, 28, t, 0.6, 0.7); break;
      case 'pickup': [660, 880, 1320].forEach((f, i) => osc('pulse', f, f, t + i * 0.055, 0.08, 0.2)); break;
      case 'power': [523, 659, 784, 1047, 1319].forEach((f, i) => osc('pulse', f, f, t + i * 0.045, 0.1, 0.18)); break;
      case 'select': osc('pulse', 880, 880, t, 0.05, 0.16); break;
      case 'confirm': osc('pulse', 660, 1320, t, 0.14, 0.2); osc('pulse12', 990, 1980, t + 0.05, 0.14, 0.12); break;
      case 'flute0': case 'flute1': case 'flute2': { const f = [392, 523, 659][+name[5]]; osc('triangle', f, f, t, 0.32, 0.4, null, 0.03); osc('sine', f * 2, f * 2, t, 0.26, 0.1, null, 0.04); noise(t, 0.2, 0.05, 'bandpass', f * 3, null, null, 4); break; } // the dagger of the dragon
      case 'back': osc('pulse', 500, 250, t, 0.1, 0.16); break;
      case 'coin': osc('pulse', 988, 988, t, 0.07, 0.2); osc('pulse', 1319, 1319, t + 0.07, 0.25, 0.2); break;
      case 'break': noise(t, 0.25, 0.7, 'bandpass', 1400, 500, null, 0.6); osc('square', 300, 90, t, 0.12, 0.2); break;
      case 'special': osc('sawtooth', 180, 1400, t, 0.35, 0.2); noise(t, 0.35, 0.3, 'bandpass', 800, 5000, null, 1.5); break;
      case 'roar': {
        const o = osc('sawtooth', 110, 60, t, 1.1, 0.4, null, 0.05);
        noise(t, 1.0, 0.6, 'lowpass', 700, 150);
        const l = A.ctx.createOscillator(), lg = A.ctx.createGain();
        l.frequency.value = 22; lg.gain.value = 25; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + 1.1);
        break;
      }
      case 'warp': osc('sine', 200, 1600, t, 0.25, 0.25); osc('pulse12', 1600, 200, t + 0.1, 0.2, 0.1); break;
      case 'go': osc('pulse', 784, 784, t, 0.08, 0.2); osc('pulse', 1047, 1047, t + 0.1, 0.18, 0.22); break;
      case 'pause': osc('pulse', 1047, 523, t, 0.15, 0.18); break;
      case 'morph': [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => osc('pulse', f, f * 1.01, t + i * 0.04, 0.12, 0.16)); noise(t, 0.6, 0.2, 'highpass', 4000, 9000); break;
    }
  };

  // ---------------- Music ----------------
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (tok) => {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(tok);
    if (!m) return null;
    return 12 * (parseInt(m[3], 10) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  };
  const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const seq = (s) => s.trim().split(/\s+/);

  const INST = {
    bass: (f, t, d) => { osc('triangle', f, f, t, d * 0.95, 0.55, A.musBus); osc('pulse12', f, f, t, d * 0.5, 0.12, A.musBus); },
    lead: (f, t, d) => { osc('pulse', f, f, t, d * 0.92, 0.17, A.musBus, 0.01); osc('pulse', f * 1.004, f * 1.004, t, d * 0.9, 0.06, A.musBus, 0.02); },
    arp: (f, t, d) => osc('pulse12', f, f, t, d * 0.8, 0.08, A.musBus),
    pad: (f, t, d) => osc('triangle', f, f, t, d, 0.12, A.musBus, 0.08),
    kick: (f, t) => { osc('sine', 150, 40, t, 0.16, 0.8, A.musBus); },
    snare: (f, t) => { noise(t, 0.14, 0.45, 'highpass', 1200, 800, A.musBus); osc('triangle', 220, 120, t, 0.08, 0.25, A.musBus); },
    hat: (f, t) => noise(t, 0.035, 0.16, 'highpass', 7000, null, A.musBus),
    ohat: (f, t) => noise(t, 0.14, 0.14, 'highpass', 6000, null, A.musBus),
  };

  function rep(str, n) { return Array(n).fill(str).join(' '); }
  const DR = {
    rock: { kick: 'x . . . . . . . x . x . . . . .', snare: '. . . . x . . . . . . . x . . .', hat: 'x . x . x . x . x . x . x . x .' },
    drive: { kick: 'x . . . x . . . x . . . x . . .', snare: '. . . . x . . . . . . . x . . x', hat: 'x x x x x x x x x x x x x x x x' },
    march: { kick: 'x . . . x . . . x . . . x . x .', snare: '. . . . x . . x . . x . x . . .', hat: 'x . x . x . x . x . x . x . x .' },
  };

  const SONGS = {
    title: {
      bpm: 118, len: 64,
      bass: 'C2 . . . C2 . C3 . C2 . . . C2 . G1 . G1 . . . G1 . G2 . G1 . . . G1 . B1 . A1 . . . A1 . A2 . A1 . . . A1 . E1 . F1 . . . F1 . F2 . G1 . . . G1 . G2 .',
      lead: 'G4 . . C5 . . E5 . G5 . . . E5 . G5 . D5 . . . B4 . D5 . G5 . . . . . . . C5 . . A4 . . C5 . E5 . . . A5 . . . A5 . G5 . F5 . E5 . D5 . C5 . D5 . . .',
      arp: rep('C4 E4 G4 C5', 4) + ' ' + rep('B3 D4 G4 B4', 4) + ' ' + rep('A3 C4 E4 A4', 4) + ' ' + rep('A3 C4 F4 A4', 2) + ' ' + rep('B3 D4 G4 B4', 2),
      drums: 'march',
    },
    select: {
      bpm: 132, len: 64,
      bass: rep('E2 . E2 E3 . E2 . E2', 4) + ' ' + rep('C2 . C2 C3 . C2 . C2', 2) + ' ' + rep('D2 . D2 D3 . D2 . D2', 2),
      lead: 'B4 . . . G4 . E4 . B4 . . . C5 . B4 . A4 . . . . . . . . . . . . . . . G4 . . . E4 . G4 . A4 . . . B4 . . . D5 . . . C5 . B4 . A4 . . . F#4 . . .',
      arp: rep('E4 G4 B4 G4', 8) + ' ' + rep('C4 E4 G4 E4', 4) + ' ' + rep('D4 F#4 A4 F#4', 4),
      drums: 'rock',
    },
    stage: {
      bpm: 150, len: 128,
      bass: 'A1 . A1 . A2 . A1 . A1 . A2 . G1 . A1 . F1 . F1 . F2 . F1 . F1 . F2 . E1 . F1 . G1 . G1 . G2 . G1 . G1 . G2 . F1 . G1 . E1 . E1 . E2 . E1 . E1 . E2 . G#1 . B1 . ' +
        'A1 . A1 . A2 . A1 . A1 . A2 . G1 . A1 . F1 . F1 . F2 . F1 . F1 . F2 . E1 . F1 . G1 . G1 . G2 . G1 . G1 . G2 . F1 . G1 . E1 . E1 . E2 . E1 . E1 . E2 . G#1 . B1 .',
      lead: 'A4 . . . C5 . E5 . D5 . C5 . B4 . A4 . C5 . . . A4 . . . F4 . A4 . C5 . F5 . D5 . . . B4 . G4 . B4 . D5 . G5 . F5 . E5 . . . . . B4 . G#4 . B4 . E5 . . . ' +
        'A5 . G5 . E5 . . . A4 . C5 . E5 . . . F5 . E5 . C5 . . . A4 . C5 . F5 . . . G5 . F5 . D5 . B4 . G4 . B4 . D5 . G5 . G#5 . . . E5 . . . B4 . . . E5 . . .',
      arp: rep('A3 C4 E4 C4', 4) + ' ' + rep('F3 A3 C4 A3', 4) + ' ' + rep('G3 B3 D4 B3', 4) + ' ' + rep('E3 G#3 B3 G#3', 4) + ' ' + rep('A3 C4 E4 C4', 4) + ' ' + rep('F3 A3 C4 A3', 4) + ' ' + rep('G3 B3 D4 B3', 4) + ' ' + rep('E3 G#3 B3 G#3', 4),
      drums: 'rock',
    },
    boss: {
      bpm: 168, len: 64,
      bass: 'D1 D1 D2 D1 D1 D1 D2 D1 D#1 D#1 D#2 D#1 C1 C1 C2 C1 D1 D1 D2 D1 D1 D1 D2 D1 F1 F1 F2 F1 E1 E1 E2 E1 ' +
        'D1 D1 D2 D1 D1 D1 D2 D1 D#1 D#1 D#2 D#1 C1 C1 C2 C1 A#0 A#0 A#1 A#0 A0 A0 A1 A0 C#1 C#1 C#2 C#1 C#1 C#1 C#2 C#1',
      lead: 'D5 . . F5 . . G#5 . A5 . . . G#5 . F5 . D5 . . . . . . . C#5 . . . . . . . D5 . . F5 . . A5 . D6 . . . C6 . A5 . A#5 . . . A5 . . . G5 . . . E5 . . .',
      arp: rep('D4 F4 A4 D5', 8) + ' ' + rep('A#3 D4 F4 A#4', 2) + ' ' + rep('A3 C#4 E4 A4', 2) + ' ' + rep('C#4 E4 A4 C#5', 4),
      drums: 'drive',
    },
    victory: {
      bpm: 140, len: 48, once: true,
      bass: 'C2 . . . . . G1 . . . . . A1 . . . . . F1 . . . . . G1 . . . . . G1 . . . . . C2 . . . . . . . . . . .',
      lead: 'G4 . C5 . E5 . G5 . . . E5 . G5 . . . . . A4 . C5 . F5 . A5 . . . F5 . B4 . D5 . G5 . B5 . . . D6 . C6 . . . . . . . . . . .',
      arp: '', drums: '',
    },
    gameover: {
      bpm: 90, len: 32, once: true,
      bass: 'A1 . . . . . . . F1 . . . . . . . D1 . . . . . . . E1 . . . . . . .',
      lead: 'E5 . . . C5 . . . A4 . . . F4 . . . D4 . . . F4 . E4 . . . . . . . . .',
      arp: '', drums: '',
    },
  };
  for (const k in SONGS) {
    const s = SONGS[k];
    s.tracks = [];
    ['bass', 'lead', 'arp'].forEach((n) => { if (s[n]) s.tracks.push({ inst: n, notes: seq(s[n]).map(midi) }); });
    if (s.drums) {
      const d = DR[s.drums];
      for (const n in d) s.tracks.push({ inst: n, drum: true, notes: seq(d[n]).map((v) => (v === 'x' ? 1 : null)) });
    }
  }

  function schedule() {
    const s = A.song;
    if (!s || !s.tracks || !A.ctx) return; // nothing to sequence (silence, or an MP3 is playing)
    const stepDur = 60 / s.bpm / 4;
    while (A.nextTime < A.ctx.currentTime + 0.15) {
      if (s.once && A.step >= s.len) { A.song = null; return; }
      const st = A.step % s.len;
      for (const tr of s.tracks) {
        const n = tr.notes[st % tr.notes.length];
        if (n == null) continue;
        if (tr.drum) { INST[tr.inst](0, A.nextTime); continue; }
        // note length: until next note (max 4 steps)
        let len = 1;
        while (len < 4 && tr.notes[(st + len) % tr.notes.length] == null) len++;
        INST[tr.inst](freq(n), A.nextTime, len * stepDur);
      }
      A.step++;
      A.nextTime += stepDur;
    }
  }

  function playChip(name) {
    if (!name || !SONGS[name]) return;
    if (!A.ctx) { A.pendingSong = name; return; }
    A.song = SONGS[name];
    A.step = 0;
    A.nextTime = A.ctx.currentTime + 0.08;
    if (!A.timer) A.timer = setInterval(schedule, 25);
  }

  A.isPlaying = () => {
    if (A.bgm && !A.bgm.failed && A.bgm.el) {
      return !A.bgm.ended && (!A.bgm.el.paused || A.bgm.waiting);
    }
    return !!A.song;
  };

  A.play = (name, opts) => {
    const o = opts || {};
    const def = TRACKS[name];
    if (A.ducked) {
      if (A.songName !== name) for (const k in cache) cache[k].fade *= 0.28; // the old track fades out from its lowered volume
      A.setPaused(false);
    }
    if (!def) {
      if (A.songName === name && A.song && !o.restart) return;
      A.stop();
      A.songName = name;
      playChip(name);
      return;
    }
    const entry = getEntry(def);
    entry.loop = !!def.loop;
    if (entry.el) entry.el.loop = entry.loop;
    if (entry.failed) {
      if (A.songName === name && A.song && !o.restart) return;
      A.stop(o); // silence the previous MP3 first
      A.songName = name;
      playChip(def.fallback);
      return;
    }
    // stop any fallback chiptune sequencer
    A.pendingSong = null;
    if (A.bgm === entry && !entry.ended && (!entry.el.paused || entry.waiting) && !o.restart) {
      A.songName = name;
      A.song = entry;
      return;
    }
    const fadeSec = o.fade || 0;
    const rate = fadeSec > 0 ? 0.04 / fadeSec : 1;
    for (const k in cache) {
      const other = cache[k];
      if (other !== entry && other.el && !other.el.paused) {
        other.rate = rate;
        if (fadeSec <= 0) {
          other.fade = 0;
          other.el.pause();
          try { other.el.currentTime = 0; } catch (_) { /* ignore */ }
        }
      }
    }
    A.bgm = entry;
    A.songName = name;
    A.song = entry;
    entry.ended = false;
    entry.rate = 1;
    entry.fade = 1; // only the old track fades: the new one keeps its attack
    try { entry.el.currentTime = 0; } catch (_) { /* ignore */ }
    tryStartEntry(entry);
    if (fadeSec > 0) ensureFadeTimer();
    else applyVolumes();
  };

  A.stop = (opts) => {
    const fadeSec = (opts && opts.fade) || 0;
    const rate = fadeSec > 0 ? 0.04 / fadeSec : 1;
    A.bgm = null;
    A.song = null;
    A.songName = '';
    A.pendingSong = null;
    for (const k in cache) {
      const e = cache[k];
      e.waiting = false;
      if (e.el && !e.el.paused) {
        e.rate = rate;
        if (fadeSec <= 0) {
          e.fade = 0;
          e.el.pause();
          try { e.el.currentTime = 0; } catch (_) { /* ignore */ }
        }
      }
    }
    if (fadeSec > 0) ensureFadeTimer();
  };
})();
