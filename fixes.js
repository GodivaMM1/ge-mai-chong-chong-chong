(() => {
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (event) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 320) event.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener('dblclick', (event) => event.preventDefault(), { passive: false });

  document.querySelectorAll('[data-first]').forEach((button) => button.addEventListener('click', () => { window.wheatSound?.unlock(); button.classList.remove('is-tapped'); requestAnimationFrame(() => button.classList.add('is-tapped')); setTimeout(() => button.classList.remove('is-tapped'), 650); }));
  const area = document.getElementById('playArea');
  const piece = document.getElementById('playerPiece');
  const score = document.getElementById('liveScore');
  const particles = document.getElementById('wheatParticles');
  const field = document.getElementById('wheatField');
  const stalks = [];
  let lastCutAt = 0;
  const rows = 18;
  const columns = 40;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const stalk = document.createElement('span');
      stalk.className = 'wheat-stalk';
      stalk.innerHTML = '<img class="wheat-sprite" src="./assets/optimized/wheat-stalk.webp" alt="" aria-hidden="true" decoding="async"><i class="stalk-stubble" aria-hidden="true"></i>';
      stalk.style.left = `${.25 + col * 2.48 + (row % 2) * 1.12 + (Math.random() - .5) * .62}%`;
      stalk.style.top = `${1.2 + row * 5.35 + (col % 4) * .28 + (Math.random() - .5) * .54}%`;
      stalk.style.setProperty('--tilt', `${-8 + Math.random() * 16}deg`);
      stalk.style.setProperty('--scale', `${(.9 + Math.random() * .28).toFixed(2)}`);
      stalk.style.setProperty('--sway-angle', `${(1.4 + Math.random() * 2.4).toFixed(2)}deg`);
      stalk.style.setProperty('--sway-shift', `${(1.5 + Math.random() * 2.8).toFixed(1)}px`);
      stalk.style.setProperty('--sway-duration', `${(3.1 + Math.random() * 1.8).toFixed(2)}s`);
      stalk.style.setProperty('--sway-phase', `${-(row * .18 + col * .07 + Math.random() * .8).toFixed(2)}s`);
      stalk.style.zIndex = String(row + 1);
      field.appendChild(stalk);
      stalks.push(stalk);
    }
  }

  window.resetWheatField = () => {
    stalks.forEach((stalk) => {
      stalk.classList.remove('is-cut');
      stalk.style.removeProperty('--fall-angle');
      stalk.style.removeProperty('--fall-x');
      stalk.style.removeProperty('--cut-delay');
    });
    area.querySelectorAll('.cut-trace').forEach((trace) => trace.remove());
    area.classList.remove('is-cutting');
  };
  particles.textContent = '';
  let last = null;
  const getPoint = (e) => { const t = e.touches?.[0] || e; const r = area.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
  const distanceToSegment = (point, start, end) => { const dx = end.x - start.x, dy = end.y - start.y; if (dx === 0 && dy === 0) return Math.hypot(point.x - start.x, point.y - start.y); const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy))); const x = start.x + t * dx, y = start.y + t * dy; return Math.hypot(point.x - x, point.y - y); };
  const setHeading = (dx, dy) => {
    if (Math.hypot(dx, dy) < 2) return;
    piece.style.setProperty('--heading', `${Math.atan2(dy, dx) * 180 / Math.PI}deg`);
  };
  const handle = (e) => {
    if (!document.querySelector('[data-screen="game"]').classList.contains('is-visible')) return;
    e.preventDefault();
    const p = getPoint(e);
    piece.style.left = `${p.x}px`;
    piece.style.top = `${p.y}px`;
    if (last) {
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      setHeading(p.x - last.x, p.y - last.y);
      const isTractor = piece.dataset.mode === 'tractor';
      const readyForSwing = performance.now() - lastCutAt >= (isTractor ? 70 : 105);
      if (d > (isTractor ? 4 : 8) && readyForSwing) {
        let newlyCut = 0;
        /* 机器的割台远宽于镰刀：密集麦垄中，拖拉机一次刷过一整带。 */
        const radius = isTractor ? 222 : 29;
        const maxHits = isTractor ? 16 : 2;
        const direction = Math.atan2(p.y - last.y, p.x - last.x) * 180 / Math.PI;
        const hits = [];
        stalks.forEach((stalk) => {
          if (stalk.classList.contains('is-cut')) return;
          const sx = stalk.offsetLeft + stalk.offsetWidth / 2;
          const sy = stalk.offsetTop + stalk.offsetHeight / 2;
          const distance = distanceToSegment({ x: sx, y: sy }, last, p);
          if (distance < radius) hits.push({ stalk, distance });
        });
        hits.sort((a, b) => a.distance - b.distance);
        hits.slice(0, maxHits).forEach(({ stalk, distance }, index) => {
          const variation = Math.max(-16, Math.min(16, distance / radius * 32 - 16));
          stalk.style.setProperty('--fall-angle', `${Math.max(36, Math.min(124, direction + 72 + variation))}deg`);
          stalk.style.setProperty('--fall-x', `${Math.sign(p.x - last.x || 1) * (isTractor ? 13 : 7) + variation * .18}px`);
          stalk.style.setProperty('--cut-delay', `${Math.min(140, index * 12)}ms`);
          stalk.classList.add('is-cut');
          newlyCut++;
        });
        if (newlyCut) {
          lastCutAt = performance.now();
          window.wheatSound?.cut(newlyCut, isTractor);
          const n = Number(score.textContent) + newlyCut;
          score.textContent = n;
          area.classList.remove('is-cutting');
          void area.offsetWidth;
          area.classList.add('is-cutting');
          const trace = document.createElement('span');
          trace.className = 'cut-trace';
          trace.style.left = `${p.x}px`;
          trace.style.top = `${p.y}px`;
          trace.style.setProperty('--trace-angle', `${direction}deg`);
          trace.style.setProperty('--trace-width', `${isTractor ? 248 : 96}px`);
          area.appendChild(trace);
          const traces = area.querySelectorAll('.cut-trace');
          if (traces.length > 16) traces[0].remove();
          setTimeout(() => trace.remove(), 900);
          if (n >= stalks.length) { last = null; window.finishRound?.(); return; }
        }
      }
    }
    last = p;
  };
  area.addEventListener('pointerdown', (e) => { last = getPoint(e); lastCutAt = 0; area.setPointerCapture?.(e.pointerId); handle(e); });
  area.addEventListener('pointermove', handle);
  area.addEventListener('pointerup', () => { last = null; });
  area.addEventListener('pointercancel', () => { last = null; });
})();

(() => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const toggle = document.getElementById('soundToggle');
  let context = null;
  let master = null;
  let musicTimer = null;
  let enabled = true;
  let unlocked = false;
  let noteIndex = 0;
  const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46];

  const ensureAudio = async () => {
    if (!AudioContextClass) return false;
    if (!context) context = new AudioContextClass();
    if (context.state === 'suspended') await context.resume();
    if (!master) {
      master = context.createGain();
      master.gain.value = 0.075;
      master.connect(context.destination);
    }
    unlocked = true;
    return true;
  };
  const tone = (frequency, duration = 0.16, delay = 0, volume = 0.12, type = 'sine') => {
    if (!context || !master || !enabled) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  };
  const scheduleMelody = () => {
    if (!unlocked || !enabled) return;
    melody.slice(noteIndex, noteIndex + 4).forEach((frequency, index) => tone(frequency, 0.22, index * 0.34, 0.045, 'triangle'));
    noteIndex = (noteIndex + 4) % melody.length;
  };
  const startMelody = () => {
    clearInterval(musicTimer);
    scheduleMelody();
    musicTimer = setInterval(scheduleMelody, 1360);
  };
  const unlock = async () => {
    const ok = await ensureAudio();
    if (ok && enabled) startMelody();
    return enabled;
  };
  const setButton = () => {
    if (!toggle) return;
    toggle.textContent = enabled ? '♪' : '×';
    toggle.classList.toggle('is-muted', !enabled);
    toggle.setAttribute('aria-pressed', String(!enabled));
    toggle.setAttribute('aria-label', enabled ? '关闭音乐' : '打开音乐');
  };
  const switchSound = async () => {
    const ok = await ensureAudio();
    if (!ok) return false;
    enabled = !enabled;
    if (master) master.gain.setTargetAtTime(enabled ? 0.075 : 0, context.currentTime, 0.04);
    if (enabled) startMelody(); else clearInterval(musicTimer);
    setButton();
    return enabled;
  };
  const cut = (count, isTractor) => {
    if (!unlocked || !enabled) return;
    tone(isTractor ? 392 : 660, 0.09, 0, isTractor ? 0.085 : 0.065, 'square');
    if (count > 1) tone(isTractor ? 523.25 : 784, 0.12, 0.08, 0.065, 'triangle');
  };
  const finish = () => {
    if (!unlocked || !enabled) return;
    tone(523.25, 0.12, 0, 0.09, 'triangle');
    tone(659.25, 0.12, 0.13, 0.09, 'triangle');
    tone(783.99, 0.22, 0.26, 0.11, 'triangle');
  };
  window.wheatSound = { unlock, toggle: switchSound, cut, finish };
  toggle?.addEventListener('click', async () => { await switchSound(); setButton(); });
  setButton();
})();

(() => {
  const button = document.getElementById('fullscreen');
  const root = document.documentElement;
  if (!button) return;
  const isNativeFullscreen = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const updateLabel = () => {
    const active = isNativeFullscreen() || root.classList.contains('fullscreen-fallback');
    button.textContent = active ? '退出全屏' : '全屏游玩';
    button.setAttribute('aria-pressed', String(active));
  };
  const showNotice = (message) => {
    let notice = document.getElementById('fullscreenNotice');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'fullscreenNotice';
      notice.className = 'fullscreen-notice';
      document.body.appendChild(notice);
    }
    notice.textContent = message;
    notice.classList.add('is-visible');
    window.setTimeout(() => notice.classList.remove('is-visible'), 2600);
  };
  button.addEventListener('click', async () => {
    if (isNativeFullscreen() || root.classList.contains('fullscreen-fallback')) {
      try {
        if (isNativeFullscreen()) await (document.exitFullscreen?.() || document.webkitExitFullscreen?.());
      } catch (_) {}
      root.classList.remove('fullscreen-fallback');
      updateLabel();
      return;
    }
    root.classList.add('fullscreen-fallback');
    let entered = false;
    try {
      const request = root.requestFullscreen?.() || root.webkitRequestFullscreen?.();
      if (request) { await request; entered = true; }
    } catch (_) {}
    updateLabel();
    if (!entered) showNotice('当前 Safari 不允许网页隐藏工具栏，已切换为满屏显示');
  });
  document.addEventListener('fullscreenchange', updateLabel);
  document.addEventListener('webkitfullscreenchange', updateLabel);
  updateLabel();
})();

(() => {
  const block = (event) => event.preventDefault();
  ['selectstart', 'contextmenu', 'dragstart', 'gesturestart', 'gesturechange', 'gestureend', 'copy', 'cut'].forEach((type) => {
    document.addEventListener(type, block, { passive: false });
  });
  document.addEventListener('touchstart', (event) => {
    if (event.touches.length > 1) event.preventDefault();
  }, { passive: false });
  document.addEventListener('wheel', (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
})();
