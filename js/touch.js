'use strict';
// Touch controls (phones and tablets): an HTML layer over the game that holds down the keys of keyboard 1, so a touch
// player is simply player 1 on the keyboard. Shown only during a match, once the screen has been touched (or the device
// has no mouse); in the menus a tap is a mouse click, which every menu already understands.
//   left half: a floating stick (where the thumb lands is its centre); double flick sideways runs, up/down dodges
//   right: SOCO, PULO, ESPECIAL, DEFESA, and smaller CORRER (held) and MORFAR; PAUSA under the HUD
(function () {
  const KEYS = { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS' };
  const BTNS = [ // id, label, key, size (vmin), right, bottom (vmin, from the corner), colour
    ['atk', 'SOCO', 'KeyJ', 17, 22, 5, '#ff5060'],
    ['jump', 'PULO', 'KeyK', 15, 4, 18, '#40c070'],
    ['sp', 'ESPEC', 'KeyL', 14, 25, 25, '#ffb030'],
    ['blk', 'DEFESA', 'KeyI', 13, 6, 37, '#40a0ff'],
    ['run', 'CORRER', 'ShiftLeft', 10, 42, 6, '#a080e0'],
    ['morph', 'MORFAR', 'Tab', 9, 43, 22, '#808098'],
  ];
  const T = (G.Touch = { on: false, shown: false });
  const keys = () => G.Input.keys;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  const css = document.createElement('style');
  css.textContent = `
    #touch { position: fixed; inset: 0; display: none; z-index: 5; pointer-events: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; font-family: 'Arial Black', Arial, sans-serif; }
    #touch.show { display: block; }
    #touch .zone { position: absolute; left: 0; top: 18vh; width: 46vw; bottom: 0; pointer-events: auto; touch-action: none; }
    #touch .base { position: absolute; width: 26vmin; height: 26vmin; margin: -13vmin 0 0 -13vmin; border-radius: 50%; border: 0.6vmin solid rgba(255,255,255,0.35); background: rgba(20,10,40,0.28); display: none; }
    #touch .knob { position: absolute; left: 50%; top: 50%; width: 11vmin; height: 11vmin; margin: -5.5vmin 0 0 -5.5vmin; border-radius: 50%; background: rgba(255,255,255,0.45); box-shadow: 0 0 2vmin rgba(255,255,255,0.3); }
    #touch .btn { position: absolute; border-radius: 50%; display: flex; align-items: center; justify-content: center; pointer-events: auto; touch-action: none;
      color: #fff; font-size: 2.4vmin; letter-spacing: 0.1vmin; text-shadow: 0 0.3vmin 0 #000; border: 0.6vmin solid rgba(255,255,255,0.55); opacity: 0.62; }
    #touch .btn.down { opacity: 0.95; transform: scale(0.92); border-color: #fff; }
    #touch .pause { right: 1.5vmin; top: 16vh; width: 9vmin; height: 9vmin; border-radius: 2vmin; font-size: 3vmin; background: rgba(20,10,40,0.55); }
    #rotate { position: fixed; inset: 0; z-index: 6; display: none; align-items: center; justify-content: center; flex-direction: column; gap: 4vmin;
      background: #0c0618; color: #fff27a; font: 900 5vmin 'Arial Black', Arial, sans-serif; text-align: center; }
    @media (orientation: portrait) { body.touch #rotate { display: flex; } }
  `;
  document.head.appendChild(css);

  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = '<div class="zone"><div class="base"><div class="knob"></div></div></div>';
  document.body.appendChild(root);
  const rot = document.createElement('div');
  rot.id = 'rotate';
  rot.innerHTML = '<div style="font-size:14vmin">&#x21bb;</div><div>GIRE O CELULAR<br>PARA JOGAR</div>';
  document.body.appendChild(rot);
  const zone = root.querySelector('.zone'), base = root.querySelector('.base'), knob = root.querySelector('.knob');

  const btns = {};
  for (const [id, label, key, size, right, bottom, col] of BTNS) {
    const el = document.createElement('div');
    el.className = 'btn'; el.textContent = label; el.dataset.key = key;
    Object.assign(el.style, { width: size + 'vmin', height: size + 'vmin', right: right + 'vmin', bottom: bottom + 'vmin', background: col + '66' });
    root.appendChild(el); btns[id] = el;
  }
  const pause = document.createElement('div');
  pause.className = 'btn pause'; pause.textContent = 'II'; pause.dataset.key = 'Enter';
  root.appendChild(pause);

  // ---- the stick ----
  let stick = null; // { id, x, y }
  function setDir(dx, dy) {
    const r = base.offsetWidth / 2 || 60, d = Math.hypot(dx, dy), k = d > r ? r / d : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const nx = dx / r, ny = dy / r, dead = 0.32;
    keys()[KEYS.left] = nx < -dead; keys()[KEYS.right] = nx > dead;
    keys()[KEYS.up] = ny < -dead * 1.2; keys()[KEYS.down] = ny > dead * 1.2;
  }
  function stickOff() {
    stick = null; base.style.display = 'none'; knob.style.transform = '';
    for (const k of Object.values(KEYS)) keys()[k] = false;
  }

  // ---- buttons: a finger may slide from one to the next (handy for combos) ----
  const held = new Map(); // touch id -> button element
  function press(id, el) {
    const was = held.get(id);
    if (was === el) return;
    if (was) { was.classList.remove('down'); if (![...held.entries()].some(([i, e]) => i !== id && e === was)) keys()[was.dataset.key] = false; }
    if (el) { el.classList.add('down'); keys()[el.dataset.key] = true; held.set(id, el); } else held.delete(id);
  }
  const btnAt = (x, y) => { const el = document.elementFromPoint(x, y); return el && el.classList && el.classList.contains('btn') ? el : null; };

  function start(e) {
    e.preventDefault();
    G.Audio && G.Audio.init();
    for (const t of e.changedTouches) {
      const el = btnAt(t.clientX, t.clientY);
      if (el) { press(t.identifier, el); continue; }
      if (!stick && t.target === zone) {
        stick = { id: t.identifier, x: t.clientX, y: t.clientY };
        Object.assign(base.style, { display: 'block', left: t.clientX + 'px', top: t.clientY + 'px' });
        setDir(0, 0);
      }
    }
  }
  function move(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (stick && t.identifier === stick.id) setDir(t.clientX - stick.x, t.clientY - stick.y);
      else if (held.has(t.identifier)) press(t.identifier, btnAt(t.clientX, t.clientY));
    }
  }
  function end(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (stick && t.identifier === stick.id) stickOff();
      else press(t.identifier, null);
    }
  }
  for (const [ev, fn] of [['touchstart', start], ['touchmove', move], ['touchend', end], ['touchcancel', end]]) root.addEventListener(ev, fn, { passive: false });

  function releaseAll() {
    if (stick) stickOff();
    for (const id of [...held.keys()]) press(id, null);
  }

  // first touch anywhere: touch mode on, and (once) full screen in landscape where the browser allows it
  let asked = false;
  window.addEventListener('touchstart', () => {
    if (!T.on) { T.on = true; document.body.classList.add('touch'); }
  }, { passive: true });
  window.addEventListener('touchend', () => {
    if (asked) return;
    asked = true;
    const de = document.documentElement;
    if (!document.fullscreenElement && de.requestFullscreen) {
      de.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
    }
  }, { passive: true });
  if ((coarse && ('ontouchstart' in window)) || new URLSearchParams(location.search).get('touch')) { T.on = true; document.body.classList.add('touch'); } // ?touch=1: see them on a PC

  // shown only while a match is being played
  T.update = () => {
    const g = G.sceneName === 'game' && G.scene;
    const show = T.on && !!g && !g.paused && g.state !== 'over' && !G.fade.dir;
    if (show !== T.shown) { T.shown = show; root.classList.toggle('show', show); if (!show) releaseAll(); }
  };
})();
