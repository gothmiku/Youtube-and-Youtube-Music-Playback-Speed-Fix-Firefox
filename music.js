// YouTube Music only: adds a playback-speed button to the player bar.
// Clicking it opens a popover with a slider and presets.
// (YouTube Music has no built-in speed control, so this provides one.)

(() => {
  const MIN = 0.5;
  const MAX = 2;
  const STEP = 0.05;
  const PRESETS = [0.75, 0.85, 1, 1.1, 1.15, 1.25];
  const SPEED_KEY = 'ytmSpeed';
  const PITCH_KEY = 'pitchFollowsSpeed'; // shared with content.js and the toolbar popup

  let speed = 1;
  let pitchFollowsSpeed = true;

  const clamp = (v) => {
    const n = Math.round(Number(v) / STEP) * STEP;
    if (!Number.isFinite(n)) return 1;
    return Math.round(Math.min(MAX, Math.max(MIN, n)) * 100) / 100;
  };
  const fmt = (v) => `${+v.toFixed(2)}x`;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };

  // ---- Applying the speed -------------------------------------------------

  const applyTo = (media) => {
    try {
      // defaultPlaybackRate makes the rate survive YouTube Music loading the
      // next song into the same element.
      if (media.defaultPlaybackRate !== speed) media.defaultPlaybackRate = speed;
      if (media.playbackRate !== speed) media.playbackRate = speed;
    } catch (_) {
      /* element not ready; the next event retries */
    }
  };
  const applyAll = () => document.querySelectorAll('video, audio').forEach(applyTo);

  for (const type of ['loadedmetadata', 'play', 'playing', 'ratechange']) {
    document.addEventListener(
      type,
      (e) => {
        if (e.target instanceof HTMLMediaElement) applyTo(e.target);
      },
      true
    );
  }

  // ---- Player bar button --------------------------------------------------

  const btn = el('button', 'ss-btn', '1x');
  btn.type = 'button';
  btn.title = 'Playback speed';
  btn.setAttribute('aria-label', 'Playback speed');
  btn.setAttribute('aria-haspopup', 'dialog');
  btn.setAttribute('aria-expanded', 'false');

  const HOSTS = [
    ['ytmusic-player-bar .right-controls-buttons', 'prepend'],
    ['ytmusic-player-bar #right-controls', 'append'],
    ['ytmusic-player-bar #left-controls', 'append'],
  ];
  const ensureButton = () => {
    if (btn.isConnected) return;
    for (const [selector, how] of HOSTS) {
      const host = document.querySelector(selector);
      if (host) {
        host[how](btn);
        return;
      }
    }
  };
  // The player bar can re-render; re-attach the button whenever it goes missing.
  setInterval(ensureButton, 1000);
  ensureButton();

  // ---- Popover ------------------------------------------------------------

  let pop, slider, valueEl, pitchBox;
  let presetBtns = [];

  const render = () => {
    btn.textContent = fmt(speed);
    btn.classList.toggle('ss-active', speed !== 1);
    if (!pop) return;
    valueEl.textContent = fmt(speed);
    slider.value = String(speed);
    for (const b of presetBtns) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.speed) === speed));
    }
    pitchBox.checked = pitchFollowsSpeed;
  };

  const setSpeed = (v, save = true) => {
    speed = clamp(v);
    applyAll();
    render();
    if (save) browser.storage.local.set({ [SPEED_KEY]: speed }).catch(() => {});
  };

  const onWheel = (e) => {
    e.preventDefault();
    setSpeed(speed + (e.deltaY < 0 ? STEP : -STEP));
  };

  const buildPopover = () => {
    pop = el('div', 'ss-pop');
    pop.hidden = true;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Playback speed');

    const head = el('div', 'ss-head');
    valueEl = el('span', 'ss-value');
    head.append(el('span', 'ss-title', 'Playback speed'), valueEl);

    slider = el('input', 'ss-slider');
    slider.type = 'range';
    slider.min = String(MIN);
    slider.max = String(MAX);
    slider.step = String(STEP);
    slider.setAttribute('aria-label', 'Playback speed');
    slider.addEventListener('input', () => setSpeed(slider.value));
    slider.addEventListener('wheel', onWheel, { passive: false });

    const grid = el('div', 'ss-presets');
    for (const p of PRESETS) {
      const b = el('button', 'ss-preset', fmt(p));
      b.type = 'button';
      b.dataset.speed = String(p);
      b.addEventListener('click', () => setSpeed(p));
      grid.append(b);
    }
    presetBtns = [...grid.children];

    const pitchLabel = el('label', 'ss-pitch');
    pitchBox = el('input');
    pitchBox.type = 'checkbox';
    pitchBox.addEventListener('change', () => {
      browser.storage.local.set({ [PITCH_KEY]: pitchBox.checked }).catch(() => {});
    });
    pitchLabel.append(pitchBox, el('span', null, 'Pitch follows speed (smoother)'));

    pop.append(head, slider, grid, pitchLabel);

    // Stop YouTube Music's keyboard shortcuts (space, arrows...) from reacting
    // while the popover has focus.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      pop.addEventListener(type, (e) => e.stopPropagation());
    }
  };

  const position = () => {
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    pop.style.left = `${left}px`;
    pop.style.bottom = `${window.innerHeight - r.top + 8}px`;
  };

  const open = () => {
    if (!pop) {
      buildPopover();
      document.body.append(pop);
    }
    pop.hidden = false;
    render();
    position();
    btn.setAttribute('aria-expanded', 'true');
  };

  const close = () => {
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation(); // don't let the player bar treat this as a click on itself
    if (pop && !pop.hidden) close();
    else open();
  });
  btn.addEventListener('wheel', onWheel, { passive: false });

  document.addEventListener(
    'mousedown',
    (e) => {
      if (pop && !pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) close();
    },
    true
  );
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') close();
    },
    true
  );
  window.addEventListener('resize', close);

  // ---- Persistence --------------------------------------------------------

  browser.storage.local.get({ [SPEED_KEY]: 1, [PITCH_KEY]: true }).then((s) => {
    pitchFollowsSpeed = s[PITCH_KEY] !== false;
    setSpeed(s[SPEED_KEY], false);
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[PITCH_KEY]) {
      pitchFollowsSpeed = changes[PITCH_KEY].newValue !== false;
      render();
    }
  });
})();
