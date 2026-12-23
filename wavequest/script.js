// WaveQuest page: a live oscilloscope the visitor bends, five levels of wave physics,
// and a teaser video that only talks to YouTube after a click.
(() => {
  'use strict';

  const canvas = document.getElementById('scope');
  const ctx = canvas.getContext('2d');
  const nameEl = document.getElementById('scope-name');
  const readoutEl = document.getElementById('readout');
  const formulaEl = document.getElementById('formula');
  const keys = Array.from(document.querySelectorAll('.key'));

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceQuery.matches;

  const TRACE = '#5ef2ff';
  const GOLD = '#ffd84a';
  const WINDOW = 2; // seconds of signal across the screen
  const TAU = Math.PI * 2;
  const fmt = (n) => n.toFixed(2);

  // Each level: the pointer sets x ∈ [0,1] (frequency) and y ∈ [0,1] (amplitude).
  // `y(t)` is the exact formula shown; `gain` only scales it to fit the screen (volts per division).
  const levels = [
    {
      name: 'Level 1 · Pure Tone',
      label: 'a pure tone sine wave',
      formula: 'y(t) = A · sin(2πft)',
      freq: (x) => 0.5 + x * 4.5,
      gain: 1,
      y: (t, A, f) => A * Math.sin(TAU * f * t),
      readout: (A, f) => `f ${fmt(f)} Hz · A ${fmt(A)}`,
    },
    {
      name: 'Level 2 · Superposition',
      label: 'a superposition of a fundamental and two harmonics',
      formula: 'y(t) = A · [sin(2πft) + ½ sin(4πft) + ⅓ sin(6πft)]',
      freq: (x) => 0.5 + x * 2.5,
      gain: 1 / 1.6,
      y: (t, A, f) => A * (Math.sin(TAU * f * t) + Math.sin(TAU * 2 * f * t) / 2 + Math.sin(TAU * 3 * f * t) / 3),
      parts: (t, A, f) => [A * Math.sin(TAU * f * t), (A / 2) * Math.sin(TAU * 2 * f * t), (A / 3) * Math.sin(TAU * 3 * f * t)],
      readout: (A, f) => `f ${fmt(f)} Hz · A ${fmt(A)}`,
    },
    {
      name: 'Level 3 · Interference',
      label: 'two close frequencies interfering into beats',
      formula: 'y(t) = A · [sin(2πf<sub>1</sub>t) + sin(2πf<sub>2</sub>t)] = 2A · cos(π(f<sub>1</sub>−f<sub>2</sub>)t) · sin(π(f<sub>1</sub>+f<sub>2</sub>)t)',
      freq: (x) => 2 + x * 4, // f₁; f₂ is fixed
      f2: 4,
      gain: 1 / 2,
      y: (t, A, f) => A * (Math.sin(TAU * f * t) + Math.sin(TAU * 4 * t)),
      envelope: (t, A, f) => Math.abs(2 * A * Math.cos(Math.PI * (f - 4) * t)),
      readout: (A, f) => `f1 ${fmt(f)} Hz · f2 4.00 Hz · beat ${fmt(Math.abs(f - 4))} Hz`,
    },
    {
      name: 'Level 4 · Damping',
      label: 'a damped oscillation decaying exponentially',
      formula: 'y(t) = A · e<sup>−γt</sup> · sin(2πft), γ = 1.5 s<sup>−1</sup>',
      freq: (x) => 1 + x * 5,
      gain: 1,
      gamma: 1.5,
      anchored: true, // the decay starts at the left edge; only the phase moves
      y: (t, A, f, phase) => A * Math.exp(-1.5 * t) * Math.sin(TAU * f * t - phase),
      envelope: (t, A) => A * Math.exp(-1.5 * t),
      readout: (A, f) => `f ${fmt(f)} Hz · A ${fmt(A)} · γ 1.50 s⁻¹`,
    },
    {
      name: 'Level 5 · Modulation',
      label: 'an amplitude-modulated carrier wave',
      formula: 'y(t) = A · [1 + m · cos(2πf<sub>m</sub>t)] · sin(2πf<sub>c</sub>t), m = 0.6, f<sub>m</sub> = 0.75 Hz',
      freq: (x) => 3 + x * 9, // carrier
      gain: 1 / 1.6,
      y: (t, A, f) => A * (1 + 0.6 * Math.cos(TAU * 0.75 * t)) * Math.sin(TAU * f * t),
      envelope: (t, A) => A * (1 + 0.6 * Math.cos(TAU * 0.75 * t)),
      readout: (A, f) => `fc ${fmt(f)} Hz · fm 0.75 Hz · A ${fmt(A)}`,
    },
  ];

  let level = 0;
  // where the pointer wants the controls, and where they are now (eased toward the target)
  const target = { x: 0.3, y: 0.75 };
  const now = { x: 0.3, y: 0.75 };
  let time = 0;
  let last = 0;
  let raf = 0;
  let onScreen = true;
  let w = 0, h = 0, dpr = 1;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function drawGrid() {
    ctx.fillStyle = '#020506';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(94,242,255,0.09)';
    ctx.beginPath();
    for (let i = 1; i < 10; i++) { const x = Math.round((w * i) / 10) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let i = 1; i < 8; i++) { const y = Math.round((h * i) / 8) + 0.5; ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    // centre axes with minor ticks
    ctx.strokeStyle = 'rgba(94,242,255,0.22)';
    ctx.beginPath();
    const cy = Math.round(h / 2) + 0.5, cx = Math.round(w / 2) + 0.5;
    ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    for (let i = 1; i < 50; i++) { const x = Math.round((w * i) / 50) + 0.5; ctx.moveTo(x, cy - 3); ctx.lineTo(x, cy + 3); }
    for (let i = 1; i < 40; i++) { const y = Math.round((h * i) / 40) + 0.5; ctx.moveTo(cx - 3, y); ctx.lineTo(cx + 3, y); }
    ctx.stroke();
  }

  // plot a function of t across the screen; `fn(t)` returns signal units, scaled by gain
  function plot(fn, gain, color, width, alpha, dash) {
    const amp = h * 0.42 * gain;
    const mid = h / 2;
    const steps = Math.min(900, Math.max(240, Math.round(w * 1.5)));
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const v = fn(u * WINDOW);
      const y = Math.max(2, Math.min(h - 2, mid - v * amp));
      if (i === 0) ctx.moveTo(u * w, y); else ctx.lineTo(u * w, y);
    }
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  function params() {
    const L = levels[level];
    return { L, A: 0.15 + now.y * 0.85, f: L.freq(now.x) };
  }

  function draw() {
    if (!w) return;
    const { L, A, f } = params();
    // the trace rolls left like a running scope; for damping only the phase moves
    const shift = reduced ? 0 : time * 0.35;
    const phase = reduced ? 0 : TAU * f * time * 0.35;
    const at = (t) => (L.anchored ? t : t + shift);

    drawGrid();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (L.parts) {
      for (let k = 0; k < 3; k++) plot((t) => L.parts(at(t), A, f)[k], L.gain, GOLD, 1.2, 0.35);
    }
    if (L.envelope) {
      plot((t) => L.envelope(at(t), A, f), L.gain, GOLD, 1.4, 0.75, [6, 6]);
      plot((t) => -L.envelope(at(t), A, f), L.gain, GOLD, 1.4, 0.75, [6, 6]);
    }
    const sig = (t) => L.y(at(t), A, f, phase);
    plot(sig, L.gain, TRACE, 7, 0.12); // phosphor bloom
    plot(sig, L.gain, TRACE, 3.5, 0.25);
    plot(sig, L.gain, '#d8fdff', 1.6, 1);

    readoutEl.textContent = L.readout(A, f);
  }

  function frame(ts) {
    raf = 0;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    time += dt;
    const k = 1 - Math.pow(0.0015, dt); // ease toward the pointer
    now.x += (target.x - now.x) * k;
    now.y += (target.y - now.y) * k;
    draw();
    schedule();
  }

  function schedule() {
    if (reduced || !onScreen || document.hidden || raf) return;
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }

  // in reduced motion the wave is still: input changes it at once, nothing animates
  function changed() {
    if (reduced) { now.x = target.x; now.y = target.y; draw(); }
    else schedule();
  }

  function setLevel(i) {
    level = i;
    keys.forEach((k, j) => k.setAttribute('aria-pressed', String(j === i)));
    const L = levels[i];
    nameEl.textContent = L.name;
    formulaEl.innerHTML = L.formula; // static strings from this file
    canvas.setAttribute('aria-label', `Oscilloscope showing ${L.label}: ${formulaEl.textContent}`);
    draw();
    changed();
  }

  // pointer: hover with a mouse, drag with a finger or pen
  function fromEvent(e) {
    const r = canvas.getBoundingClientRect();
    target.x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    target.y = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
    changed();
  }
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || e.buttons) fromEvent(e);
  });
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    fromEvent(e);
  });

  // keyboard: arrows bend the wave when the scope has focus
  canvas.addEventListener('keydown', (e) => {
    const step = 0.05;
    if (e.key === 'ArrowRight') target.x = Math.min(1, target.x + step);
    else if (e.key === 'ArrowLeft') target.x = Math.max(0, target.x - step);
    else if (e.key === 'ArrowUp') target.y = Math.min(1, target.y + step);
    else if (e.key === 'ArrowDown') target.y = Math.max(0, target.y - step);
    else return;
    e.preventDefault();
    changed();
  });

  keys.forEach((k) => k.addEventListener('click', () => setLevel(Number(k.dataset.level))));

  // only animate while the scope is visible and the tab is in front
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) schedule(); else stop();
    }).observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else schedule();
  });
  reduceQuery.addEventListener('change', (e) => {
    reduced = e.matches;
    if (reduced) { stop(); time = 0; changed(); } else schedule();
  });

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize', resize);
  resize();
  setLevel(0);

  // ---------- teaser: nothing is requested from YouTube until the visitor clicks ----------
  const play = document.getElementById('play');
  if (play) {
    play.addEventListener('click', () => {
      const frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/0hm9xhovVpg?autoplay=1&rel=0&playsinline=1';
      frame.title = 'WaveQuest App Teaser';
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      const box = document.getElementById('video');
      box.replaceChildren(frame);
      frame.focus();
    }, { once: true });
  }
})();
