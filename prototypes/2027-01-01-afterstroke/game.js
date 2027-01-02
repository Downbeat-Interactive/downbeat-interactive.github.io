import { run, step, action, choose, blade, choices, health } from './arena.js';
import { resize, draw } from './paint.js';
import { sound, unlock, toggle } from './sfx.js';

const $ = id=>document.getElementById(id);
const keys=new Set(), arrows={
  KeyW:[0,-1], ArrowUp:[0,-1], KeyA:[-1,0], ArrowLeft:[-1,0],
  KeyS:[0,1], ArrowDown:[0,1], KeyD:[1,0], ArrowRight:[1,0]
};
let state, stick=null, strike=null, face, fx, shown, pending, paused;
let last=performance.now();
const stopped=()=>!['play','ready'].includes(state.phase);

function begin() {
  state=run(Math.floor(Math.random()*4294967296));
  resetView();
}
function release() {
  keys.clear();
  strike=null;
  stopMoving();
}
function resetView() {
  release();
  shown='';
  paused=false;
  pending=0;
  fx=[];
  face={x:1,y:0};
  $('overlay').hidden=true;
  $('pad').inert=$('keys').inert=false;
  last=performance.now();
  render();
}
function feedback(type,data) {
  sound(type,data.hit?.length);
  const life=type==='short' ? .63 : type==='cut' ? .44 : .3;
  fx.push({type,age:0,life,...data});
}

function render() {
  const s=state, lines=blade(s);
  const lit=draw(s,face,lines,fx);
  const verb=s.anchor?'Cut':'Plant';
  let tip='';
  if(!s.room && !s.cuts && s.time<7) {
    if(!s.anchor)tip=s.time<.5?'Plant. Move right. Cut when masks glow.':'Plant an anchor, then draw a line.';
    else if(!lines.length)tip='Move past the ring to draw your blade.';
    else tip=lit?'Cut the glowing masks!':'Lure the masks across your line.';
  } else if (s.phase==='ready') tip='Plant or move to begin.';
  const mark=[s.hp,s.room,s.left,verb,lit,tip].join('|');
  if(mark===shown)return;
  shown=mark;
  $('caption').textContent=tip;
  $('room').textContent='Room '+(s.room+1)+' / 3';
  $('left').textContent=s.left+' left';
  $('keyText').textContent=$('verb').textContent=verb;
  $('action').classList.toggle('ready',!!lit);
  $('keyAction').classList.toggle('ready',!!lit);
  $('glyph').setAttribute('d',s.anchor?'M2 31 34 3 28 13 43 2 13 31 23 16Z':'M22 1 33 12 22 33 11 12ZM22 6 16 12 22 18 28 12Z');
  $('glyph').setAttribute('fill-rule','evenodd');
  $('hearts').setAttribute('aria-label',s.hp+' of '+health+' health');
  Array.from($('hearts').children).forEach((h,i)=>h.classList.toggle('empty',i>=s.hp));
}

const icons={
  Brush:'<path d="M11 34 48 12" stroke-width="17" opacity=".32"/><path d="M11 34 48 12"/>',
  Needle:'<path d="M6 38 52 7 48 17M52 7 38 8"/><circle cx="36" cy="18" r="5" fill="currentColor"/>',
  Bloom:'<circle cx="21" cy="26" r="15"/><circle cx="21" cy="26" r="7"/><path d="M21 26 54 7"/>',
  Crosscut:'<path d="M7 40 53 8M18 7 42 41"/>'
};
function show() {
  release();
  $('pad').inert=$('keys').inert=true;
  const s=state, list=$('options');
  list.replaceChildren();
  function option(html,fn,style='') {
    const b=document.createElement('button');
    b.className=style;b.innerHTML=html;
    b.onclick=()=>{unlock();sound('choose');fn()};
    list.append(b);
  }
  if(paused) {
    $('title').textContent='Paused';
    $('info').textContent='';
    option('Resume',()=>{paused=false;last=performance.now();$('overlay').hidden=true;$('pad').inert=$('keys').inert=false});
  } else if (s.phase==='choice') {
    $('title').textContent='Room '+(s.room+1)+' clear';
    $('info').textContent='Choose a technique'+(s.hp<health?'  ·  +1 heart':'');
    choices[s.room].forEach(([label,desc],i)=>{
      option('<svg viewBox="0 0 60 48" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" aria-hidden="true">'+icons[label]+'</svg>'+
        '<span><span class="digit">'+(i+1)+'  </span>'+label+'</span><small>'+desc+'</small>',
        ()=>{choose(s,i);resetView()},'pick');
    });
  } else {
    $('title').textContent=s.phase==='won'?'All three rooms clear':'Fell in room '+(s.room+1);
    $('info').textContent=s.kills+' defeated  ·  Best cut '+s.best;
    option('Retry <span class="digit">Space</span>',begin);
  }
  $('overlay').hidden=false;
  list.firstChild.focus({preventScroll:true});
}

function update(now) {
  let dt=Math.min(.15,(now-last)/1000);
  last=now;
  if(paused || document.hidden || !$('overlay').hidden)return;
  let dx=stick?.dx||0,dy=stick?.dy||0;
  for(const key of keys) {dx+=arrows[key][0];dy+=arrows[key][1]}
  const d=Math.hypot(dx,dy);
  if(d>0)face={x:dx/d,y:dy/d};
  if(state.phase==='ready' && !d && !fx.length)return;
  for(const f of fx)f.age+=dt;
  fx=fx.filter(f=>f.age<f.life);
  while(dt>0) {
    const h=Math.min(dt,1/90);
    step(state,dx,dy,h,feedback);
    dt-=h;
  }
  render();
  if(stopped()) {
    if(!pending)pending=now+.32*1000;
    if(now>=pending)show();
  }
}
function animate(){
  update(performance.now());
  requestAnimationFrame(animate);
}
function press() {
  unlock();
  update(performance.now());
  if(stopped() || paused)return;
  action(state,feedback);
  render();
}

window.addEventListener('keydown',e=>{
  if(e.altKey || e.ctrlKey || e.metaKey)return;
  if(e.code==='KeyM' && !e.repeat){$('sound').click();return}
  if(!$('overlay').hidden) {
    if(e.key==='Tab') {
      e.preventDefault();
      const buttons=[...$('options').children];
      const i=buttons.indexOf(document.activeElement);
      buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus({preventScroll:true});
      return;
    }
    if(e.repeat && ['Space','Enter'].includes(e.code)){e.preventDefault();return}
    if(!e.repeat && state.phase==='choice' && ['Digit1','Digit2'].includes(e.code))
      $('options').children[Number(e.code.at(-1))-1].click();
    return;
  }
  if(arrows[e.code]) {
    e.preventDefault();
    if(!e.repeat){unlock();update(performance.now());keys.add(e.code)}
  } else if(e.code==='Space') {
    if(e.target===$('sound') && e.target.matches(':focus-visible'))return;
    e.preventDefault();
    if(!e.repeat)press();
  }
});
window.addEventListener('keyup',e=>{
  if(keys.has(e.code)){update(performance.now());keys.delete(e.code)}
});
$('sound').onclick=()=>{
  const enabled=toggle();
  $('sound').setAttribute('aria-pressed',enabled);
  if(enabled){unlock();sound('plant')}
  $('sound').blur();
};
$('keyAction').onclick=press;
// One owner per thumb. A held action never repeats, and sliding from the
// steering side across the button cannot plant or cut.
const actionButton=$('action');
actionButton.onpointerdown=e=>{
  if(e.button!==0 || strike!==null || paused || stopped())return;
  e.preventDefault();
  strike=e.pointerId;
  actionButton.setPointerCapture(strike);
  press();
};
actionButton.onpointerup=actionButton.onpointercancel=actionButton.onlostpointercapture=e=>{
  if(strike===e.pointerId)strike=null;
};
actionButton.onclick=e=>{if(!e.detail && !e.pointerType)press()};

function stopMoving() {
  stick=null;
  $('stick').classList.remove('held');
  $('stick').style.transform=$('nub').style.transform='';
}
function steer(e) {
  if(stick?.id!==e.pointerId)return;
  update(performance.now());
  if(!stick)return; // The run may have ended during that update.
  const x=e.clientX-stick.x,y=e.clientY-stick.y;
  const mag=Math.hypot(x,y), r=stick.r;
  // Float the origin behind a long swipe, so turning back only takes
  // one thumb radius. A resting thumb and small jitters stay neutral.
  const gain=Math.max(0,Math.min(1,(mag-5)/(r-5)))/(mag||1);
  stick.dx=x*gain;
  stick.dy=y*gain;
  if(mag>r) {
    stick.x=e.clientX-stick.dx*r;
    stick.y=e.clientY-stick.dy*r;
  }
  if(stick.zone) {
    const b=stick.zone;
    const shift=(v,start,size)=>{
      const limit=Math.max(0,size/2-2*r);
      return Math.max(-limit,Math.min(limit,v-start-size/2));
    };
    const tx=shift(stick.x,b.left,b.width),ty=shift(stick.y,b.top,b.height);
    $('stick').style.transform='translate('+tx+'px,'+ty+'px)';
  }
  $('nub').style.transform='translate('+stick.dx*r+'px,'+stick.dy*r+'px)';
}
for(const area of [$('move'),$('court')]) {
  area.onpointerdown=e=>{
    if(stick || stopped() || paused || e.button!==0)return;
    e.preventDefault();
    unlock();
    area.setPointerCapture(e.pointerId);
    $('stick').classList.add('held');
    const zone=area===$('move')?area.getBoundingClientRect():null;
    stick={id:e.pointerId,x:e.clientX,y:e.clientY,zone,r:$('stick').offsetWidth/4||32,dx:0,dy:0};
    steer(e);
  };
  area.onpointermove=steer;
  area.onpointerup=area.onpointercancel=area.onlostpointercapture=e=>{
    if(stick?.id!==e.pointerId)return;
    update(performance.now());
    stopMoving();
  };
}
$('pad').oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',release);
function suspend() {
  release();
  if(!paused && state.phase==='play'){paused=true;show()}
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)suspend();
  else fit();
});
window.addEventListener('pagehide',suspend);
function fit(){resize();render()}
$('hearts').innerHTML='<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M1 4 5 1H9L12 4 15 1H19L23 4V10L12 21 1 10Z"/></svg>'.repeat(health);
begin();fit();animate();
window.addEventListener('resize',()=>{stopMoving();strike=null;fit()});
window.addEventListener('pageshow',fit);
new ResizeObserver(fit).observe($('board'));
