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
  for(let row=0;row<12;row++){for(let col=0;col<30;col++){
    const stalk=document.createElement('span');
    stalk.className='wheat-stalk';
    stalk.innerHTML='<i class="stalk-standing" aria-hidden="true"><b class="stalk-head"></b><b class="stalk-leaf stalk-leaf-left"></b><b class="stalk-leaf stalk-leaf-right"></b></i><i class="stalk-stubble" aria-hidden="true"></i>';
    stalk.style.left=`${.6+col*3.25+(row%2)*1.05+(Math.random()-.5)*.7}%`;
    stalk.style.top=`${3+row*7.7+(col%4)*.42+(Math.random()-.5)*.6}%`;
    stalk.style.setProperty('--tilt',`${-7+Math.random()*14}deg`);
    stalk.style.setProperty('--head-angle',`${-12+Math.random()*24}deg`);
    stalk.style.setProperty('--scale',`${(.78+Math.random()*.38).toFixed(2)}`);
    stalk.style.setProperty('--sway',`${(Math.random()*2.1).toFixed(2)}s`);
    stalk.style.zIndex=String(1+Math.floor(row/3));
    field.appendChild(stalk);stalks.push(stalk);
  }}
  window.resetWheatField=()=>{
    stalks.forEach((stalk)=>{stalk.classList.remove('is-cut');stalk.style.removeProperty('--fall-angle');stalk.style.removeProperty('--fall-x')});
    area.querySelectorAll('.cut-trace').forEach((trace)=>trace.remove());
    area.classList.remove('is-cutting');
  };
  particles.textContent='';
  let last = null;
  const getPoint = (e) => { const t=e.touches?.[0]||e; const r=area.getBoundingClientRect(); return {x:t.clientX-r.left,y:t.clientY-r.top}; };
  const distanceToSegment = (point,start,end) => { const dx=end.x-start.x,dy=end.y-start.y; if(dx===0&&dy===0)return Math.hypot(point.x-start.x,point.y-start.y); const t=Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/(dx*dx+dy*dy))); const x=start.x+t*dx,y=start.y+t*dy; return Math.hypot(point.x-x,point.y-y); };
  const handle = (e) => {
    if (!document.querySelector('[data-screen="game"]').classList.contains('is-visible')) return;
    e.preventDefault(); const p=getPoint(e); piece.style.left=`${p.x}px`; piece.style.top=`${p.y}px`;
    if(last){ const d=Math.hypot(p.x-last.x,p.y-last.y); const isTractor=piece.dataset.mode==='tractor'; const readyForSwing=performance.now()-lastCutAt>=(isTractor?100:120); if(d>(isTractor?6:10)&&readyForSwing){let newlyCut=0;/* 现实中的联合收割机割台远宽于镰刀：游戏按约 1:8 的收割幅宽表现效率。 */const radius=isTractor?176:18;const fallAngle=Math.atan2(p.y-last.y,p.x-last.x)*180/Math.PI+68;const fallX=Math.sign(p.x-last.x||1)*6;const hits=[];stalks.forEach((stalk)=>{if(stalk.classList.contains('is-cut'))return;const sx=stalk.offsetLeft+stalk.offsetWidth/2,sy=stalk.offsetTop+stalk.offsetHeight/2;const distance=distanceToSegment({x:sx,y:sy},last,p);if(distance<radius)hits.push({stalk,distance})});hits.sort((a,b)=>a.distance-b.distance);hits.slice(0,isTractor?6:1).forEach(({stalk})=>{stalk.style.setProperty('--fall-angle',`${Math.max(38,Math.min(118,fallAngle))}deg`);stalk.style.setProperty('--fall-x',`${fallX}px`);stalk.classList.add('is-cut');newlyCut++});if(newlyCut){lastCutAt=performance.now();window.wheatSound?.cut(newlyCut,isTractor);const n=Number(score.textContent)+newlyCut;score.textContent=n;area.classList.remove('is-cutting');void area.offsetWidth;area.classList.add('is-cutting');const trace=document.createElement('span');trace.className='cut-trace';trace.style.left=`${p.x}px`;trace.style.top=`${p.y}px`;trace.style.setProperty('--trace-angle',`${Math.atan2(p.y-last.y,p.x-last.x)*180/Math.PI}deg`);trace.style.setProperty('--trace-width',`${isTractor?190:76}px`);area.appendChild(trace);const traces=area.querySelectorAll('.cut-trace');if(traces.length>12)traces[0].remove();setTimeout(()=>trace.remove(),900);const burst=document.createElement('span');burst.className='cut-burst';burst.style.left=`${p.x}px`;burst.style.top=`${p.y}px`;area.appendChild(burst);setTimeout(()=>burst.remove(),520);if(n>=stalks.length){last=null;window.finishRound?.();return}}}} last=p;
  };
  area.addEventListener('pointerdown',e=>{last=getPoint(e);lastCutAt=0;area.setPointerCapture?.(e.pointerId);handle(e)}); area.addEventListener('pointermove',handle); area.addEventListener('pointerup',()=>{last=null}); area.addEventListener('pointercancel',()=>{last=null});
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
