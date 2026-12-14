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
  const gameScreen = document.querySelector('[data-screen="game"]');
  const stalks = [];
  const uncutStalks = new Set();
  let lastCutAt = 0;
  let geometryReady = false;
  let areaRect = null;
  /* Use airy sprig clusters instead of a wall of tiny stalks. The fewer,
     larger groups keep the field full while leaving visible pockets of sky
     and soil between overlapping rows. */
  const rows = 13;
  const columns = 18;

  const buildField = () => {
    if (stalks.length) return;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
      const stalk = document.createElement('span');
      stalk.className = 'wheat-stalk';
      if ((row * 11 + col * 7) % 8 === 0) stalk.classList.add('wind-active');
      stalk.innerHTML = '<img class="wheat-sprite" src="./assets/optimized/wheat-stalk-generated.png" alt="" aria-hidden="true" decoding="async"><i class="stalk-stubble" aria-hidden="true"></i>';
      stalk.style.left = `${0.7 + col * 5.35 + (row % 2) * 1.2 + (Math.random() - .5) * .42}%`;
      stalk.style.top = `${0.8 + row * 7.55 + (col % 3) * .34 + (Math.random() - .5) * .42}%`;
      stalk.style.setProperty('--tilt', `${-7 + Math.random() * 14}deg`);
      stalk.style.setProperty('--scale', `${(.78 + Math.random() * .22).toFixed(2)}`);
      /* Every sprig uses its own top-to-bottom fade; depth comes from overlap and z-index, not transparent rows. */
      stalk.style.setProperty('--stalk-opacity', '1');
      stalk.style.setProperty('--sway-angle', `${(1.4 + Math.random() * 2.4).toFixed(2)}deg`);
      stalk.style.setProperty('--sway-shift', `${(1.5 + Math.random() * 2.8).toFixed(1)}px`);
      stalk.style.setProperty('--sway-duration', `${(3.1 + Math.random() * 1.8).toFixed(2)}s`);
      stalk.style.setProperty('--sway-phase', `${-(row * .18 + col * .07 + Math.random() * .8).toFixed(2)}s`);
      stalk.style.zIndex = String(row + 1);
      field.appendChild(stalk);
      stalks.push(stalk);
      uncutStalks.add(stalk);
      }
    }
  };

  window.resetWheatField = () => {
    buildField();
    geometryReady = false;
    uncutStalks.clear();
    stalks.forEach((stalk) => {
      uncutStalks.add(stalk);
      stalk.classList.remove('is-cut');
      stalk.classList.remove('is-brushed');
      stalk.style.removeProperty('--fall-angle');
      stalk.style.removeProperty('--fall-x');
      stalk.style.removeProperty('--cut-delay');
    });
    area.querySelectorAll('.cut-trace').forEach((trace) => trace.remove());
    area.classList.remove('is-cutting');
  };
  particles.textContent = '';
  let last = null;
  const getPoint = (e) => { const t = e.touches?.[0] || e; areaRect ||= area.getBoundingClientRect(); return { x: t.clientX - areaRect.left, y: t.clientY - areaRect.top }; };
  const cacheStalkGeometry = () => { stalks.forEach((stalk) => { stalk._cx = stalk.offsetLeft + stalk.offsetWidth / 2; stalk._cy = stalk.offsetTop + stalk.offsetHeight / 2; }); geometryReady = true; };
  const distanceToSegment = (px, py, startX, startY, endX, endY) => { const dx = endX - startX, dy = endY - startY; if (dx === 0 && dy === 0) return Math.hypot(px - startX, py - startY); const t = Math.max(0, Math.min(1, ((px - startX) * dx + (py - startY) * dy) / (dx * dx + dy * dy))); const x = startX + t * dx, y = startY + t * dy; return Math.hypot(px - x, py - y); };
  const setHeading = (dx, dy) => {
    if (Math.hypot(dx, dy) < 2) return;
    const lean = Math.max(-11, Math.min(11, Math.atan2(dy, Math.max(20, Math.abs(dx))) * 180 / Math.PI * .45));
    piece.style.setProperty('--lean', `${lean.toFixed(1)}deg`);
  };
  const brushStalks = (point, isTractor) => {
    if (!geometryReady) cacheStalkGeometry();
    const reach = isTractor ? 204 : 122;
    const now = performance.now();
    uncutStalks.forEach((stalk) => {
      const dx = stalk._cx - point.x;
      const dy = stalk._cy - point.y;
      const distance = Math.hypot(dx, dy);
      if (distance > reach) return;
      const strength = 1 - distance / reach;
      const away = dx >= 0 ? 1 : -1;
      stalk.style.setProperty('--brush-x', `${(away * (4 + strength * (isTractor ? 13 : 10))).toFixed(1)}px`);
      stalk.style.setProperty('--brush-tilt', `${(away * (3 + strength * 8)).toFixed(1)}deg`);
      stalk._brushedUntil = now + 220;
      if (!stalk.classList.contains('is-brushed')) {
        stalk.classList.add('is-brushed');
        const release = () => {
          const wait = stalk._brushedUntil - performance.now();
          if (wait > 0) stalk._brushTimer = setTimeout(release, wait);
          else stalk.classList.remove('is-brushed');
        };
        stalk._brushTimer = setTimeout(release, 220);
      }
    });
  };
  const processPoint = (p) => {
    if (!gameScreen.classList.contains('is-visible')) return;
    piece.style.left = `${p.x}px`;
    piece.style.top = `${p.y}px`;
    brushStalks(p, piece.dataset.mode === 'tractor');
    if (last) {
      const d = Math.hypot(p.x - last.x, p.y - last.y);
      setHeading(p.x - last.x, p.y - last.y);
      const isTractor = piece.dataset.mode === 'tractor';
      const readyForSwing = performance.now() - lastCutAt >= (isTractor ? 70 : 105);
      if (d > (isTractor ? 4 : 8) && readyForSwing) {
        if (!geometryReady) cacheStalkGeometry();
        let newlyCut = 0;
        /* 机器的割台远宽于镰刀：密集麦垄中，拖拉机一次刷过一整带。 */
        const radius = isTractor ? 224 : 29;
        const maxHits = isTractor ? 14 : 2;
        const direction = Math.atan2(p.y - last.y, p.x - last.x) * 180 / Math.PI;
        const hits = [];
        uncutStalks.forEach((stalk) => {
          const distance = distanceToSegment(stalk._cx, stalk._cy, last.x, last.y, p.x, p.y);
          if (distance < radius) hits.push({ stalk, distance });
        });
        hits.sort((a, b) => a.distance - b.distance);
        hits.slice(0, maxHits).forEach(({ stalk, distance }, index) => {
          const variation = Math.max(-16, Math.min(16, distance / radius * 32 - 16));
          stalk.style.setProperty('--fall-angle', `${Math.max(36, Math.min(124, direction + 72 + variation))}deg`);
          stalk.style.setProperty('--fall-x', `${Math.sign(p.x - last.x || 1) * (isTractor ? 13 : 7) + variation * .18}px`);
          stalk.style.setProperty('--cut-delay', `${Math.min(140, index * 12)}ms`);
          stalk.classList.add('is-cut');
          uncutStalks.delete(stalk);
          newlyCut++;
        });
        if (newlyCut) {
          const now = performance.now();
          lastCutAt = now;
          window.wheatSound?.cut(newlyCut, isTractor);
          const n = Number(score.textContent) + newlyCut;
          score.textContent = n;
          score.classList.remove('score-pop');
          void score.offsetWidth;
          score.classList.add('score-pop');
          const cutPop = document.createElement('span');
          cutPop.className = 'cut-pop';
          cutPop.textContent = `+${newlyCut}`;
          cutPop.style.left = `${p.x}px`;
          cutPop.style.top = `${p.y}px`;
          area.appendChild(cutPop);
          const cutPops = area.querySelectorAll('.cut-pop');
          if (cutPops.length > 8) cutPops[0].remove();
          setTimeout(() => cutPop.remove(), 560);
          const trace = document.createElement('span');
          trace.className = 'cut-trace';
          trace.style.left = `${p.x}px`;
          trace.style.top = `${p.y}px`;
          trace.style.setProperty('--trace-angle', `${direction}deg`);
          trace.style.setProperty('--trace-width', `${isTractor ? 246 : 96}px`);
          area.appendChild(trace);
          const traces = area.querySelectorAll('.cut-trace');
          if (traces.length > 8) traces[0].remove();
          setTimeout(() => trace.remove(), 900);
          if (n >= stalks.length) { last = null; window.finishRound?.(); return; }
        }
      }
    }
    last = p;
  };
  let pendingPoint = null;
  let frameId = 0;
  const queuePoint = (e) => {
    e.preventDefault();
    pendingPoint = { clientX: e.clientX, clientY: e.clientY };
    if (frameId) return;
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      const point = pendingPoint;
      pendingPoint = null;
      if (point) processPoint(getPoint(point));
    });
  };
  area.addEventListener('pointerdown', (e) => { e.preventDefault(); pendingPoint = null; last = getPoint(e); lastCutAt = 0; area.setPointerCapture?.(e.pointerId); processPoint(last); });
  area.addEventListener('pointermove', queuePoint);
  const stopPoint = () => { pendingPoint = null; if (frameId) { cancelAnimationFrame(frameId); frameId = 0; } last = null; };
  area.addEventListener('pointerup', stopPoint);
  area.addEventListener('pointercancel', stopPoint);
  window.addEventListener('resize', () => { areaRect = null; geometryReady = false; });
})();

(() => {
  const timer = document.getElementById('timer');
  const sickleBar = document.getElementById('sickleBar');
  const tractorBar = document.getElementById('tractorBar');
  const syncTimer = () => {
    if (!timer) return;
    const seconds = Math.max(0, Math.min(10, Number(timer.textContent) || 0));
    timer.style.setProperty('--time-progress', String(seconds / 10));
    timer.classList.toggle('is-warning', seconds <= 5 && seconds > 2);
    timer.classList.toggle('is-danger', seconds <= 2);
  };
  if (timer) {
    new MutationObserver(syncTimer).observe(timer, { childList: true, characterData: true, subtree: true });
    syncTimer();
  }
  const syncWinner = () => {
    if (!sickleBar || !tractorBar) return;
    const sickle = parseFloat(sickleBar.style.width) || 0;
    const tractor = parseFloat(tractorBar.style.width) || 0;
    sickleBar.closest('.result-item')?.classList.toggle('is-winner', sickle > tractor && sickle > 0);
    tractorBar.closest('.result-item')?.classList.toggle('is-winner', tractor > sickle && tractor > 0);
  };
  [sickleBar, tractorBar].forEach((bar) => bar && new MutationObserver(syncWinner).observe(bar, { attributes: true, attributeFilter: ['style'] }));
  syncWinner();
})();

(() => {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const toggle = document.getElementById('soundToggle');
  let context = null;
  let master = null;
  let enabled = true;
  let unlocked = false;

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
  const unlock = async () => {
    const ok = await ensureAudio();
    return enabled;
  };
  const setButton = () => {
    if (!toggle) return;
    toggle.textContent = enabled ? '♪' : '×';
    toggle.classList.toggle('is-muted', !enabled);
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.setAttribute('aria-label', enabled ? '关闭音效' : '打开音效');
  };
  const switchSound = async () => {
    const ok = await ensureAudio();
    if (!ok) return false;
    enabled = !enabled;
    if (master) master.gain.setTargetAtTime(enabled ? 0.075 : 0, context.currentTime, 0.04);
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
    button.textContent = active ? '退出全屏' : '全屏';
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
  document.addEventListener('touchmove', (event) => {
    if (event.touches.length === 1) event.preventDefault();
  }, { passive: false });
  document.addEventListener('wheel', (event) => {
    if (event.ctrlKey) event.preventDefault();
  }, { passive: false });
})();
