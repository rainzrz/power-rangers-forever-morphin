'use strict';
// Recorded sound effects over js/audio.js: samples in art/sfx/efeitos.js (made by tools/make_sfx.py), one variant at a
// time and never the same twice in a row; ambience loops (rain, city, wind...), one file each, loaded by the phase that
// uses them. While a sample is not there (still loading, file missing) the synthesized effect of audio.js plays instead.
(function () {
  const A = G.Audio, synth = A.sfx;
  const BANK = {}, last = {}, lastT = {}; // name -> [AudioBuffer]
  const MAX_VOICES = 26;
  let voices = 0, asked = false;

  // gain, pitch spread, shortest time between two of the same (s). The rest use DEF
  const DEF = { v: 1, p: 0.04, gap: 0.035 };
  const MIX = {
    swing: { v: 0.5, p: 0.1, gap: 0.05 }, step: { v: 0.3, p: 0.1, gap: 0.09 }, land: { v: 0.55, p: 0.08, gap: 0.06 }, jump: { v: 0.45, p: 0.07 }, guard: { v: 0.4 },
    hit: { v: 0.8, p: 0.09, gap: 0.045 }, hit2: { v: 0.95, p: 0.07, gap: 0.05 }, slash: { v: 0.75, p: 0.07, gap: 0.05 }, hurt: { v: 0.35, p: 0.08, gap: 0.12 }, block: { v: 0.75, p: 0.06, gap: 0.05 },
    boom: { v: 0.95, p: 0.08, gap: 0.07 }, fire: { v: 0.8, p: 0.06, gap: 0.09 }, zap: { v: 0.75, p: 0.08, gap: 0.07 }, ko: { v: 0.75, p: 0.06, gap: 0.08 }, break: { v: 0.8, p: 0.08 },
    morph: { v: 0.8, p: 0.02, gap: 0.12 }, special: { v: 0.85, p: 0.03, gap: 0.1 }, super: { v: 1, p: 0.02, gap: 0.2 }, warp: { v: 0.6, p: 0.06, gap: 0.12 }, bigstep: { v: 0.8, p: 0.08 },
    select: { v: 0.4, p: 0, gap: 0.03 }, confirm: { v: 0.55, p: 0 }, back: { v: 0.5, p: 0 }, pause: { v: 0.55, p: 0 }, coin: { v: 0.5, p: 0 }, pickup: { v: 0.55, p: 0 }, power: { v: 0.6, p: 0 }, go: { v: 0.65, p: 0 },
    thunder: { v: 0.8, p: 0.1, gap: 1 }, roar: { v: 0.9, p: 0.05, gap: 0.3 }, bossko: { v: 1, p: 0, gap: 1 },
  };
  for (const k in MIX) MIX[k] = Object.assign({}, DEF, MIX[k]); // what a line leaves out comes from DEF
  // new effects: what plays until (or if) their sample is not there
  const LIKE = { step: 'guard', super: 'special', bigstep: 'land', thunder: 'boom', bossko: 'ko', arrow: 'swing', tornado: 'slash', quake: 'boom', shout: 'special' };
  // these push the music down for a moment
  const DIP = { super: 0.9, bossko: 2.2, shout: 0.5, thunder: 0.4 };

  const script = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error(src + ' nao encontrado'));
    document.head.appendChild(s);
  });
  const decode = (b64) => {
    const t = atob(b64), n = t.length, u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = t.charCodeAt(i);
    return new Promise((ok, no) => { const p = A.ctx.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); });
  };
  G.SFX = G.SFX || {}; // the files of art/sfx put their data here
  async function load() {
    if (asked || !A.ctx) return;
    asked = true;
    try { await script('art/sfx/efeitos.js'); } catch (e) { return; }
    const D = G.SFX.efeitos || {};
    G.SFX.efeitos = null;
    for (const k in D) { // one at a time: no stutter while the menu is on
      const L = [];
      for (const b of D[k]) try { L.push(await decode(b)); } catch (e) { /* this one stays out */ }
      if (L.length) BANK[k] = L;
    }
  }

  const num = (v) => (Number.isFinite(v) ? v : 1); // the browser throws on anything else
  // o: { vol, rate, pan }
  A.sfx = (name, o) => {
    if (!A.ctx || A.muted) return;
    const L = BANK[name];
    if (!L) { synth(LIKE[name] || name); return; }
    if (A.ctx.state !== 'running') return; // before the first key the sounds would pile up
    const M = MIX[name] || DEF, now = A.ctx.currentTime;
    if (now - (lastT[name] || -9) < (M.gap || DEF.gap) || (voices >= MAX_VOICES && M.v < 0.9)) return;
    lastT[name] = now;
    let i = Math.floor(Math.random() * L.length);
    if (i === last[name] && L.length > 1) i = (i + 1) % L.length;
    last[name] = i;
    const s = A.ctx.createBufferSource(), g = A.ctx.createGain();
    s.buffer = L[i];
    s.playbackRate.value = num(((o && o.rate) || 1) * (1 + (Math.random() * 2 - 1) * M.p));
    g.gain.value = num(M.v * ((o && o.vol) || 1));
    s.connect(g);
    let end = g;
    if (o && o.pan && A.ctx.createStereoPanner) { end = A.ctx.createStereoPanner(); end.pan.value = G.clamp(o.pan, -0.7, 0.7); g.connect(end); }
    end.connect(A.sfxBus);
    voices++;
    s.onended = () => { voices--; end.disconnect(); };
    s.start();
    if (DIP[name] && A.dip) A.dip(DIP[name]);
  };

  // ---------- ambience ----------
  const loops = {}; // name -> Promise of { buf, a, b }
  let want = [], playing = [], turn = 0;
  const loadLoop = (n) => loops[n] || (loops[n] = script('art/sfx/' + n + '.js').then(() => { const D = G.SFX[n]; G.SFX[n] = null; return decode(D.d).then((buf) => ({ buf, a: D.a, b: D.b })); }).catch(() => { delete loops[n]; return null; }));
  const hush = (sec) => {
    const now = A.ctx.currentTime;
    for (const p of playing) { p.g.gain.cancelScheduledValues(now); p.g.gain.setTargetAtTime(0, now, sec / 3); p.s.stop(now + sec * 1.6); }
    playing = [];
  };
  function begin() {
    const id = ++turn;
    if (!A.ctx) return;
    if (playing.length) hush(0.8);
    for (const [n, v] of want) loadLoop(n).then((L) => {
      if (!L || id !== turn) return; // the place changed while it loaded
      const s = A.ctx.createBufferSource(), g = A.ctx.createGain(), now = A.ctx.currentTime;
      s.buffer = L.buf; s.loop = true; s.loopStart = L.a; s.loopEnd = L.b;
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(v, now + 1.6);
      s.connect(g); g.connect(ambBus());
      s.start(now, L.a + Math.random() * (L.b - L.a));
      playing.push({ s, g });
    });
  }
  let bus = null;
  const ambBus = () => { if (!bus) { bus = A.ctx.createGain(); bus.connect(A.sfxBus); } return bus; };
  // list: [[loop, volume]...]; empty = silence
  A.ambience = (list) => {
    list = list || [];
    if (JSON.stringify(list) === JSON.stringify(want)) return;
    want = list; begin();
  };
  A.ambienceNow = () => ({ want: want.map((w) => w[0]), on: playing.length, voices, bank: Object.keys(BANK).length });
  const pause = A.setPaused;
  A.setPaused = (p) => { pause(p); if (bus) bus.gain.setTargetAtTime(p ? 0.25 : 1, A.ctx.currentTime, 0.1); };

  const init = A.init;
  A.init = () => { const first = !A.ctx; init(); if (first && A.ctx) { load(); if (want.length) begin(); } };

  // what each place sounds like: by its atmosphere (js/story.js, `amb.snd` wins), the 3D street and the arenas
  const CITY = [['cidade', 0.5], ['vento', 0.12]];
  A.placeSounds = (sc) => {
    const S = sc.amb && sc.amb.spec;
    if (!S) return CITY;
    if (S.snd) return S.snd;
    const L = [];
    if (S.rain) L.push(['chuva', 0.6]);
    if (S.leaves) L.push(['vento', 0.35]);
    if (S.embers) L.push(['fogo', 0.35]);
    if (!L.length) L.push(['vento', 0.25]);
    return L;
  };
})();
