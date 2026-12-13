(() => {
  if (typeof window.finishRound === 'function') return;
  const q = (s) => document.querySelector(s);
  const screens = [...document.querySelectorAll('[data-screen]')];
  const show = (name) => screens.forEach((el) => el.classList.toggle('is-visible', el.dataset.screen === name));
  let mode = null;
  let scores = { sickle: 0, tractor: 0 };
  let last = null;
  let started = 0;
  let timerId = null;
  const scoreEl = q('#liveScore');
  const area = q('#playArea');
  const point = (e) => { const r = area.getBoundingClientRect(); return { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) }; };
  const finish = () => {
    clearInterval(timerId);
    scores[mode] = Number(scoreEl.textContent);
    if (!scores.sickle || !scores.tractor) { q('#interludeIcon').textContent = mode === 'sickle' ? '🚜' : '🌾'; q('#interludeTitle').textContent = mode === 'sickle' ? '镰刀挑战完成！' : '拖拉机挑战完成！'; q('#interludeText').textContent = mode === 'sickle' ? '接下来试试开拖拉机吧。' : '接下来试试用镰刀吧。'; show('interlude'); } else { q('#sickleResult').textContent = `${scores.sickle}捆`; q('#tractorResult').textContent = `${scores.tractor}捆`; const ratio = (Math.max(scores.sickle, scores.tractor) / Math.max(1, Math.min(scores.sickle, scores.tractor))).toFixed(1); q('#resultMessage').textContent = scores.tractor >= scores.sickle ? `拖拉机比镰刀快约 ${ratio} 倍！` : '这次镰刀赢了！再试试转弯，看看拖拉机能不能追上！'; show('result'); }
  };
  const start = (nextMode) => { mode = nextMode; started = performance.now(); last = null; scoreEl.textContent = '0'; q('#timer').textContent = '10'; q('#modeTitle').textContent = mode === 'sickle' ? '镰刀收割' : '拖拉机收割'; q('#instruction').textContent = mode === 'sickle' ? '用手指在麦田里来回滑动' : '拖动手指控制拖拉机，转弯时慢一点'; q('#playerPiece').textContent = mode === 'sickle' ? '🧑‍🌾' : '🚜'; q('#tractorGuide').style.display = mode === 'tractor' ? 'block' : 'none'; show('game'); clearInterval(timerId); timerId = setInterval(() => { const left = Math.max(0, 10 - (performance.now() - started) / 1000); q('#timer').textContent = Math.ceil(left); if (left <= 0) finish(); }, 100); };
  document.querySelectorAll('[data-first]').forEach((btn) => btn.addEventListener('click', () => { scores = { sickle: 0, tractor: 0 }; start(btn.dataset.first); }));
  area.addEventListener('pointerdown', (e) => { area.setPointerCapture?.(e.pointerId); last = point(e); });
  area.addEventListener('pointermove', (e) => { if (!mode || !q('[data-screen="game"]').classList.contains('is-visible')) return; e.preventDefault(); const p = point(e); q('#playerPiece').style.left = `${p.x}px`; q('#playerPiece').style.top = `${p.y}px`; if (last) { const d = Math.hypot(p.x - last.x, p.y - last.y); if (d > 8) { const gain = Math.min(mode === 'tractor' ? 8 : 3, Math.ceil(d / (mode === 'tractor' ? 18 : 30))); scoreEl.textContent = String(Number(scoreEl.textContent) + gain); q('#harvested').style.opacity = Math.min(1, Number(scoreEl.textContent) / 70); const target = mode === 'tractor' ? 95 : 48; if (Number(scoreEl.textContent) >= target) finish(); } } last = p; });
  q('#nextRound').addEventListener('click', () => start(mode === 'sickle' ? 'tractor' : 'sickle'));
  q('#restart').addEventListener('click', () => { scores = { sickle: 0, tractor: 0 }; show('start'); });
})();
