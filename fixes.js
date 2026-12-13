(() => {
  document.querySelectorAll('[data-first]').forEach((button) => button.addEventListener('click', () => { button.classList.remove('is-tapped'); requestAnimationFrame(() => button.classList.add('is-tapped')); setTimeout(() => button.classList.remove('is-tapped'), 650); }));
  const area = document.getElementById('playArea');
  const piece = document.getElementById('playerPiece');
  const score = document.getElementById('liveScore');
  const particles = document.getElementById('wheatParticles');
  const field = document.getElementById('wheatField');
  const stalks = [];
  let lastCutAt = 0;
  for(let row=0;row<12;row++){for(let col=0;col<30;col++){const stalk=document.createElement('span');stalk.className='wheat-stalk';stalk.textContent='🌾';stalk.style.left=`${1+col*3.1+(row%2)*1.1}%`;stalk.style.top=`${3+row*7.6+(col%3)*.65}%`;stalk.style.setProperty('--tilt',`${-8+Math.random()*16}deg`);field.appendChild(stalk);stalks.push(stalk)}}
  window.resetWheatField=()=>stalks.forEach((stalk)=>stalk.classList.remove('is-cut'));
  for(let i=0;i<80;i++){const p=document.createElement('span');p.className='wheat-particle';p.textContent='🌾';p.style.left=`${2+Math.random()*96}%`;p.style.top=`${8+Math.random()*84}%`;p.style.setProperty('--delay',`${Math.random()*3.8}s`);p.style.setProperty('--drift',`${2.4+Math.random()*2.8}s`);particles.appendChild(p)}
  let last = null;
  const getPoint = (e) => { const t=e.touches?.[0]||e; const r=area.getBoundingClientRect(); return {x:t.clientX-r.left,y:t.clientY-r.top}; };
  const distanceToSegment = (point,start,end) => { const dx=end.x-start.x,dy=end.y-start.y; if(dx===0&&dy===0)return Math.hypot(point.x-start.x,point.y-start.y); const t=Math.max(0,Math.min(1,((point.x-start.x)*dx+(point.y-start.y)*dy)/(dx*dx+dy*dy))); const x=start.x+t*dx,y=start.y+t*dy; return Math.hypot(point.x-x,point.y-y); };
  const handle = (e) => {
    if (!document.querySelector('[data-screen="game"]').classList.contains('is-visible')) return;
    e.preventDefault(); const p=getPoint(e); piece.style.left=`${p.x}px`; piece.style.top=`${p.y}px`;
    if(last){ const d=Math.hypot(p.x-last.x,p.y-last.y); const isTractor=piece.dataset.mode==='tractor'; const readyForSwing=performance.now()-lastCutAt>=(isTractor?100:120); if(d>(isTractor?6:10)&&readyForSwing){let newlyCut=0;/* 现实中的联合收割机割台远宽于镰刀：游戏按约 1:8 的收割幅宽表现效率。 */const radius=isTractor?176:18;const hits=[];stalks.forEach((stalk)=>{if(stalk.classList.contains('is-cut'))return;const sx=stalk.offsetLeft+stalk.offsetWidth/2,sy=stalk.offsetTop+stalk.offsetHeight/2;const distance=distanceToSegment({x:sx,y:sy},last,p);if(distance<radius)hits.push({stalk,distance})});hits.sort((a,b)=>a.distance-b.distance);hits.slice(0,isTractor?6:1).forEach(({stalk})=>{stalk.classList.add('is-cut');newlyCut++});if(newlyCut){lastCutAt=performance.now();const n=Number(score.textContent)+newlyCut;score.textContent=n;document.getElementById('harvested').style.opacity=Math.min(1,n/stalks.length);area.classList.remove('is-cutting');void area.offsetWidth;area.classList.add('is-cutting');const burst=document.createElement('span');burst.className='cut-burst';burst.textContent=isTractor?'✦':'🌾';burst.style.left=`${p.x}px`;burst.style.top=`${p.y}px`;area.appendChild(burst);setTimeout(()=>burst.remove(),600);if(n>=stalks.length){last=null;window.finishRound?.();return}}}} last=p;
  };
  area.addEventListener('pointerdown',e=>{last=getPoint(e);lastCutAt=0;area.setPointerCapture?.(e.pointerId);handle(e)}); area.addEventListener('pointermove',handle); area.addEventListener('pointerup',()=>{last=null}); area.addEventListener('pointercancel',()=>{last=null});
})();
