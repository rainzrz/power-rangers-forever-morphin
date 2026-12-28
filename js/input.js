'use strict';
// Input: 2 keyboard layouts + up to 4 gamepads, each as an independent "device" for local co-op
(function () {
  const BTN = ['left', 'right', 'up', 'down', 'attack', 'jump', 'special', 'start', 'back', 'run', 'morph', 'block'];
  const KB = {
    kb1: {
      name: 'TECLADO 1', left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
      attack: ['KeyJ'], jump: ['KeyK', 'Space'], special: ['KeyL'], start: ['Enter'], back: ['Escape', 'Backspace'],
      run: ['ShiftLeft'], morph: ['Tab'], block: ['KeyI'],
      hint: 'WASD  J:SOCO  K:PULO  L:ESPECIAL  I:DEFESA',
    },
    kb2: {
      name: 'TECLADO 2', left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
      attack: ['Numpad1', 'Period'], jump: ['Numpad2', 'Slash'], special: ['Numpad3', 'Comma'],
      start: ['NumpadEnter', 'Numpad0'], back: ['NumpadDecimal'],
      run: ['ShiftRight'], morph: ['Numpad5', 'KeyP'], block: ['Numpad4', 'ControlRight'],
      hint: 'SETAS  1/. SOCO  2// PULO  3/, ESP',
    },
  };
  const keys = {};
  const I = { devices: [], byId: {}, lastDevice: null, keys };
  G.Input = I;

  function mkDev(id, name, type) {
    const d = { id, name, type, s: {}, p: {}, connected: type === 'kb', index: -1, rumble: null };
    BTN.forEach((b) => { d.s[b] = false; d.p[b] = false; });
    I.devices.push(d); I.byId[id] = d;
    return d;
  }
  mkDev('kb1', KB.kb1.name, 'kb');
  mkDev('kb2', KB.kb2.name, 'kb');
  for (let i = 0; i < 4; i++) mkDev('gp' + i, 'CONTROLE ' + (i + 1), 'gp').index = i;

  const gameKeys = new Set();
  for (const k in KB) BTN.forEach((b) => KB[k][b].forEach((c) => gameKeys.add(c)));

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (gameKeys.has(e.code)) e.preventDefault();
    G.Audio && G.Audio.init();
    if (e.code === 'KeyM' && !e.repeat) { G.Audio.toggleMute(); G.Settings.save(); }
    if (e.code === 'F2' && !e.repeat) toggleFullscreen();
    if (e.code === 'F3') G.debug = !G.debug;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  window.addEventListener('mousedown', () => G.Audio && G.Audio.init());
  window.addEventListener('gamepadconnected', () => G.Audio && G.Audio.init());

  // ---- mouse, in the 480x270 logical coordinates. click/right/moved/wheel last exactly one tick.
  // In a match it is also part of keyboard 1: left button = attack, right button = block (held).
  const M = (I.mouse = { x: -1, y: -1, down: false, rdown: false, click: false, right: false, moved: false, wheel: 0, hot: false });
  const pend = { click: false, right: false, moved: false, wheel: 0 };
  const screen = document.getElementById('game');
  function place(e) {
    const r = screen.getBoundingClientRect();
    M.x = (e.clientX - r.left) / r.width * G.W; M.y = (e.clientY - r.top) / r.height * G.H;
  }
  window.addEventListener('mousemove', (e) => { place(e); pend.moved = true; });
  window.addEventListener('mousedown', (e) => {
    place(e);
    if (e.button === 0) { M.down = true; pend.click = true; } else if (e.button === 2) { M.rdown = true; pend.right = true; }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) M.down = false; else if (e.button === 2) M.rdown = false; });
  window.addEventListener('blur', () => { M.down = M.rdown = false; });
  window.addEventListener('wheel', (e) => { pend.wheel = Math.sign(e.deltaY); }, { passive: true });
  // a finger that drags (the browser only makes mouse events out of taps). M.finger: it is not the mouse, so it does not punch;
  // with a thumb on the stick the attack would count as already held and the SOCO button would do nothing
  for (const ev of ['touchstart', 'touchmove']) window.addEventListener(ev, (e) => { place(e.touches[0]); M.down = M.finger = true; }, { passive: true });
  for (const ev of ['touchend', 'touchcancel']) window.addEventListener(ev, (e) => { if (!e.touches.length) M.down = M.finger = false; }, { passive: true });
  window.addEventListener('contextmenu', (e) => e.preventDefault()); // right click = back
  M.over = (x, y, w, h) => {
    const on = M.x >= x && M.x < x + w && M.y >= y && M.y < y + h;
    if (on) M.hot = true; // show the hand cursor
    return on;
  };
  // index of the row under the mouse (rows of height h, the first one starting at y), or -1
  M.row = (x, y, w, h, n) => (M.over(x, y, w, h * n) ? Math.floor((M.y - y) / h) : -1);
  function updateMouse() {
    const g = G.sceneName === 'game' && G.scene;
    const cur = g && !g.paused && g.state !== 'over' ? 'none' : M.hot ? 'pointer' : 'default';
    if (document.body.style.cursor !== cur) document.body.style.cursor = cur;
    M.hot = false;
    for (const k in pend) { M[k] = pend[k]; pend[k] = k === 'wheel' ? 0 : false; }
  }

  function toggleFullscreen() {
    // browsers refuse this without a recent key press or click (e.g. from a gamepad)
    if (!document.fullscreenElement) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen && document.exitFullscreen();
  }
  I.toggleFullscreen = toggleFullscreen;

  // the mouse plays (keyboard 1) only in a running match: in the menus it keeps clicking options
  const mousePlays = () => { const g = G.sceneName === 'game' && G.scene; return !!(g && !g.paused && g.state !== 'over'); };
  // the keyboards and controllers of this device. In a LAN match (net.js) I.devices are the players of the network instead
  const local = I.local = I.devices.slice();
  I.update = () => { if (G.Net && G.Net.on) G.Net.input(); else I.readLocal(); };
  I.readLocal = () => {
    updateMouse();
    const pads = navigator.getGamepads ? navigator.getGamepads() : [], mp = mousePlays();
    for (const d of local) {
      const prev = {};
      BTN.forEach((b) => (prev[b] = d.s[b]));
      if (d.type === 'kb') {
        const m = KB[d.id];
        BTN.forEach((b) => (d.s[b] = m[b].some((c) => keys[c])));
        if (d.id === 'kb1' && mp) { d.s.attack = d.s.attack || (M.down && !M.finger); d.s.block = d.s.block || M.rdown; }
      } else {
        const gp = pads && pads[d.index];
        d.connected = !!(gp && gp.connected);
        if (d.connected) {
          d.pad = gp;
          const bt = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
          const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
          d.s.left = bt(14) || ax < -0.45;
          d.s.right = bt(15) || ax > 0.45;
          d.s.up = bt(12) || ay < -0.45;
          d.s.down = bt(13) || ay > 0.45;
          d.s.jump = bt(0);
          d.s.special = bt(1);
          d.s.attack = bt(2) || bt(3);
          d.s.run = bt(5) || bt(7);
          d.s.morph = bt(4);
          d.s.block = bt(6); // LT
          d.s.start = bt(9);
          d.s.back = bt(8);
        } else BTN.forEach((b) => (d.s[b] = false));
      }
      let any = false;
      BTN.forEach((b) => { d.p[b] = d.s[b] && !prev[b]; if (d.p[b]) any = true; });
      // menu helpers
      d.p.confirm = d.p.attack || d.p.start || (d.type === 'gp' && d.p.jump);
      d.p.cancel = d.p.back || (d.type === 'gp' ? d.p.special : false);
      if (any) I.lastDevice = d;
    }
  };

  // any device pressed button -> device or null
  I.any = (b) => I.devices.find((d) => d.p[b]) || null;
  I.hint = (id) => (KB[id] ? KB[id].hint : 'X/Y:SOCO  A:PULO  B:ESPECIAL  LT:DEFESA');
  I.rumble = (d, strong = 0.5, ms = 120) => {
    if (d && G.Net && d === G.Net.me) d = local.find((x) => x.type === 'gp' && x.connected);
    if (!G.Settings.rumble || !d || d.type !== 'gp' || !d.pad || !d.pad.vibrationActuator) return;
    try { d.pad.vibrationActuator.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 }); } catch (e) { /* ignore */ }
  };
})();
