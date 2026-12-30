import { Run,W,H,R,STAR } from './field.js';
import { enableSounds,unlock,play,pauseAudio,setVolumes,setMusicTension } from '../sound.js';

const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const score=document.querySelector('#score'),distance=document.querySelector('#distance');
const panel=document.querySelector('#panel'),result=document.querySelector('#result'),recap=document.querySelector('#recap');
const action=document.querySelector('#action'),pause=document.querySelector('#pause');
const run=new Run(), clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mint='#56ffdb',gold='#fff364',red='#ff557f',blue='#66a8ff',charged='#96ff42';
let paused=false,drag=null,aim=null,lastFrame=null,dirty=true;
let angle=0,aimDistance=82,fxScale=1;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let prefs={};
try{prefs=JSON.parse(localStorage.getItem('ricochet-relay.settings.v1'))||{}}catch{}
const quiet=()=>motion.matches||prefs.reducedMotion===true;
let best={score:0,distance:0};
try{const b=JSON.parse(localStorage.getItem('ricochet-relay.scroll.best.v1'));if(Number.isFinite(b?.score)&&Number.isFinite(b?.distance))best=b}catch{}
let audioReady=false;
function audioOn(){
  if(!audioReady){
    audioReady=true;enableSounds();
    setVolumes(Number.isFinite(prefs.music)?clamp(prefs.music,0,100)/100:1,
      Number.isFinite(prefs.effects)?clamp(prefs.effects,0,100)/100:1);
  }
  pauseAudio(false);unlock();
}
function connectEvent(){
  run.event=(kind,x,strength=1)=>{
    play(kind,clamp(x/W,0,1),strength);
    if(kind==='finish')showFinish();
  };
}
connectEvent();
function storageBest(){
  if(run.score>best.score||(run.score===best.score&&run.distance>best.distance)){
    best={score:run.score,distance:run.distance};
    try{localStorage.setItem('ricochet-relay.scroll.best.v1',JSON.stringify(best))}catch{}
  }
}
function showFinish(){
  storageBest();drag=aim=null;
  result.textContent=run.score+' '+(run.score===1?'star':'stars');
  recap.textContent='Caught by the edge · '+run.distance+' m · Best '+best.score+' ★';
  action.textContent='Play again';panel.hidden=false;pause.disabled=true;
  pauseAudio(true);action.focus({preventScroll:true});dirty=true;
}
function reset(){
  run.reset();connectEvent();paused=false;drag=aim=null;angle=0;aimDistance=82;
  lastFrame=null;panel.hidden=true;pause.disabled=false;score.textContent='00';distance.textContent='0 m';
  setMusicTension(30);canvas.focus({preventScroll:true});dirty=true;
}
function setPause(value){
  if(run.ended||paused===value)return;
  paused=value;drag=aim=null;lastFrame=null;dirty=true;
  if(value){
    result.textContent='Paused';recap.textContent='Take your time.';
    action.textContent='Resume';panel.hidden=false;
    pauseAudio(true);action.focus({preventScroll:true});
  }else{
    panel.hidden=true;if(run.started)audioOn();
    canvas.focus({preventScroll:true});
  }
}
pause.addEventListener('click',()=>setPause(!paused));
action.addEventListener('click',()=>run.ended?reset():setPause(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run.started&&!run.ended)setPause(true);});
function fit(){
  const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2.5);
  canvas.width=Math.max(1,Math.round(rect.width*dpr));canvas.height=Math.max(1,Math.round(rect.height*dpr));
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  dirty=true;
}
new ResizeObserver(fit).observe(canvas);fit();

function pointerPoint(e){
  const r=canvas.getBoundingClientRect();
  return {x:run.camera+clamp((e.clientX-r.left)/r.width,0,1)*W,y:clamp((e.clientY-r.top)/r.height,0,1)*H};
}
canvas.addEventListener('pointerdown',e=>{
  if(paused||run.ended||drag||!e.isPrimary||e.button!==0)return;
  e.preventDefault();canvas.focus({preventScroll:true});audioOn();
  const p=pointerPoint(e);drag={id:e.pointerId,a:p,b:p,sx:e.clientX,sy:e.clientY,moved:false};aim=null;dirty=true;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  e.preventDefault();drag.b=pointerPoint(e);
  if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>=14)drag.moved=true;
  dirty=true;
});
canvas.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  e.preventDefault();const p=pointerPoint(e),moved=drag.moved||Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>=14;
  if(moved)run.place(drag.a,p);else run.boost();
  drag=null;dirty=true;
});
function cancelDrag(e){if(drag?.id===e.pointerId){drag=null;dirty=true;}}
canvas.addEventListener('pointercancel',cancelDrag);
canvas.addEventListener('lostpointercapture',cancelDrag);
function keyboardLine(){
  const b=run.ball,s=Math.hypot(b.vx,b.vy)||1;
  const cx=clamp(b.x+b.vx/s*aimDistance,run.camera+10,run.camera+W-10),cy=clamp(b.y+b.vy/s*aimDistance,15,H-15);
  const dx=Math.cos(angle)*55,dy=Math.sin(angle)*55;
  return {a:{x:cx-dx,y:cy-dy},b:{x:cx+dx,y:cy+dy}};
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.key==='Escape'){e.preventDefault();if(!run.ended)setPause(!paused);return;}
  if(e.key==='Enter'&&(run.ended||paused)){e.preventDefault();run.ended?reset():setPause(false);return;}
  if(paused||run.ended||document.activeElement===pause||document.activeElement?.tagName==='A')return;
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','b','B','x','X'].includes(e.key))return;
  e.preventDefault();audioOn();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){angle+=(e.key==='ArrowLeft'?-1:1)*Math.PI/12;aim=true;}
  else if(e.key==='ArrowUp'||e.key==='ArrowDown'){aimDistance=clamp(aimDistance+(e.key==='ArrowUp'?10:-10),35,150);aim=true;}
  else if(e.key===' '&&!e.repeat){const l=keyboardLine();run.place(l.a,l.b);aim=false;}
  else if(/^[bx]$/i.test(e.key)&&!e.repeat)run.boost();
  dirty=true;
});
function screenX(x){return x-run.camera;}
function circle(x,y,r,fill){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();}
function strokeLine(x1,y1,x2,y2,color,width=2){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
}
function drawBar(l,preview=false){
  const a={x:screenX(l.a.x),y:l.a.y},b={x:screenX(l.b.x),y:l.b.y};
  const d=Math.hypot(b.x-a.x,b.y-a.y);
  if(d>145){const k=145/d,midX=(a.x+b.x)/2,midY=(a.y+b.y)/2;a.x=midX+(a.x-midX)*k;a.y=midY+(a.y-midY)*k;b.x=midX+(b.x-midX)*k;b.y=midY+(b.y-midY)*k;}
  if(d<8)return;
  ctx.save();ctx.lineCap='round';
  strokeLine(a.x,a.y,b.x,b.y,preview?'#56ffdb55':'#42e7b944',preview?6:12);
  if(preview)ctx.setLineDash([7,5]);
  strokeLine(a.x,a.y,b.x,b.y,preview?'#9cffe4':'#56ffdb',4);
  ctx.setLineDash([]);circle(a.x,a.y,4,mint);circle(b.x,b.y,4,mint);
  ctx.restore();
}
function drawStar(x,y,pulse){
  ctx.save();ctx.translate(x,y);ctx.scale(pulse,pulse);
  circle(0,0,STAR+7,'#fff36412');
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const a=-Math.PI/2+i*Math.PI/5,r=i%2?8:STAR;
    const px=Math.cos(a)*r,py=Math.sin(a)*r;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
  }
  ctx.closePath();ctx.shadowColor='#ffdd4f';ctx.shadowBlur=15;ctx.fillStyle=gold;ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle='#fffbd1';ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
}
function draw(){
  fxScale=quiet()?0:1;
  const b=run.ball;
  ctx.clearRect(0,0,W,H);
  const bg=ctx.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#25205e');bg.addColorStop(.48,'#312b78');bg.addColorStop(1,'#201b53');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
  // Slow parallax gives the scrolling field direction without competing with targets.
  ctx.fillStyle='#9e98fa25';
  const offset=(run.camera*.62)%24;
  for(let x=-offset;x<W;x+=24)for(let y=20;y<H;y+=24){ctx.beginPath();ctx.arc(x,y,1,0,Math.PI*2);ctx.fill();}
  for(let x=-(run.camera%120);x<W;x+=120)strokeLine(x,0,x,H,'#a8a2ff14',1);
  // The red sweep line is the actual loss boundary, not merely decoration.
  const danger=clamp((115-(b.x-run.camera))/95,0,1);
  const curtain=ctx.createLinearGradient(0,0,58+36*danger,0);
  curtain.addColorStop(0,'#ff315f'+Math.round(140+90*danger).toString(16));curtain.addColorStop(1,'#ff315f00');
  ctx.fillStyle=curtain;ctx.fillRect(0,0,96,H);
  strokeLine(9,0,9,H,'#ff6689',3+danger*2);
  for(let y=20;y<H;y+=42){ctx.fillStyle='#ffb0c29c';ctx.beginPath();ctx.moveTo(15,y-5);ctx.lineTo(23,y);ctx.lineTo(15,y+5);ctx.fill();}
  strokeLine(0,1,W,1,'#a6a0ff99',3);strokeLine(0,H-1,W,H-1,'#a6a0ff99',3);
  for(const strip of run.strips){
    const x=screenX(run.stripX(strip)),left=x-strip.half,right=x+strip.half;
    if(right<0||left>W)continue;
    const top=strip.top,y=top?0:H-12,edge=top?11:H-11;
    ctx.save();ctx.lineCap='square';
    if(strip.active){
      ctx.fillStyle='#c72d59';ctx.fillRect(left,y,right-left,12);
      ctx.strokeStyle='#ffd4df';ctx.lineWidth=2;
      ctx.beginPath();ctx.rect(left,y,right-left,12);ctx.clip();
      for(let k=left-8;k<right+8;k+=13)strokeLine(k,y+12,k+10,y,'#fff3f6',2.4);
      ctx.restore();ctx.save();
      strokeLine(left,edge,right,edge,'#ff557f',3);
      ctx.font='800 13px system-ui';ctx.fillStyle='#ffd1df';ctx.textAlign='center';
      const showingLoss=run.effects.some(e=>e.kind==='rail'&&(e.y<H/2)===top);
      if(!showingLoss)ctx.fillText('−1s lead',x,top?28:H-18);
    }else{
      ctx.setLineDash([6,5]);strokeLine(left,edge,right,edge,'#fff364',4);ctx.setLineDash([]);
      ctx.fillStyle='#fff3af';ctx.font='750 13px system-ui';ctx.textAlign='center';ctx.fillText('DANGER',x,top?28:H-18);
    }
    ctx.restore();
  }
  // Each obstacle is a pair of unmistakable neon rails with a broad open gap.
  for(const g of run.gates){
    const x=screenX(g.x);if(x>W+20||x+g.w<-20)continue;
    const G=ctx.createLinearGradient(x,0,x+g.w,0);G.addColorStop(0,'#952c63');G.addColorStop(.5,'#ff547f');G.addColorStop(1,'#873064');
    ctx.fillStyle=G;ctx.fillRect(x,0,g.w,g.center-g.half);ctx.fillRect(x,g.center+g.half,g.w,H-g.center-g.half);
    strokeLine(x,0,x,g.center-g.half,'#ff9bb4',2);
    strokeLine(x,g.center+g.half,x,H,'#ff9bb4',2);
    for(const y of [g.center-g.half,g.center+g.half]){
      ctx.fillStyle='#ffe1eb';ctx.fillRect(x,y-2,g.w,4);
      circle(x+g.w/2,y,7,'#ff527a44');
    }
    // Luminescent chevrons highlight the clear lane without obscuring the gap.
    for(let y=g.center-g.half+26;y<g.center+g.half-24;y+=35){
      ctx.strokeStyle='#56ffdb58';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(x+5,y-5);ctx.lineTo(x+12,y);ctx.lineTo(x+5,y+5);ctx.stroke();
    }
  }
  for(const s of run.stars){if(s.taken)continue;const x=screenX(s.x);if(x>-35&&x<W+35)drawStar(x,s.y,1+fxScale*.055*Math.sin(run.time*7));}
  // The next star's direction is visible whenever the upcoming goal is just
  // beyond the screen. No new HUD, only a small chevron in the playfield.
  if(!run.stars.some(s=>!s.taken&&screenX(s.x)>0&&screenX(s.x)<W)){
    const s=run.stars.find(s=>!s.taken&&screenX(s.x)>W);
    if(s){const y=clamp(s.y,30,H-30);ctx.save();ctx.globalAlpha=.68;ctx.strokeStyle=gold;ctx.lineWidth=3.5;ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(W-22,y-9);ctx.lineTo(W-12,y);ctx.lineTo(W-22,y+9);ctx.stroke();ctx.restore();}
  }
  if(run.line)drawBar(run.line);
  if(drag?.moved)drawBar(drag,true);else if(aim&&!paused&&!run.ended)drawBar(keyboardLine(),true);
  const color=run.time<run.hitUntil?red:run.charged?charged:run.time<run.boostUntil?blue:mint;
  const bx=screenX(b.x),by=b.y;
  // A short indication of the current motion, never a guaranteed future path.
  const speed=Math.hypot(b.vx,b.vy)||1;
  for(let i=1;i<=4;i++){
    const px=bx+b.vx/speed*(R+8+i*9),py=by+b.vy/speed*(R+8+i*9);
    if(py>R&&py<H-R&&px>12&&px<W)circle(px,py,2.3-i*.24,'#e0dcff80');
  }
  if(fxScale){
    for(let i=0;i<run.trail.length;i++){
      const p=run.trail[i],f=(i+1)/run.trail.length;
      ctx.globalAlpha=f*.32;circle(screenX(p.x),p.y,2+f*5,color);
    }
    ctx.globalAlpha=1;
    for(const e of run.effects){
      const f=e.t/.62,x=screenX(e.x),eColor=e.kind==='star'?gold:(e.kind==='hazard'||e.kind==='rail')?red:e.kind==='charge'?charged:e.kind==='boost'?blue:mint;
      ctx.globalAlpha=(1-f)*.85;ctx.strokeStyle=eColor;ctx.lineWidth=(1-f)*3+1;
      ctx.beginPath();ctx.arc(x,e.y,8+f*(e.kind==='charge'?78:45),0,Math.PI*2);ctx.stroke();
      if(e.kind==='rail'){ctx.fillStyle='#ffe2ea';ctx.font='850 17px system-ui';ctx.textAlign='center';ctx.fillText('−1s lead',clamp(x,48,W-48),e.y<20?30+18*f:H-30-18*f);}
      if(e.kind==='charge'||e.kind==='star'){
        for(let j=0;j<8;j++){let a=j*Math.PI/4;circle(x+Math.cos(a)*(12+f*56),e.y+Math.sin(a)*(12+f*56),2.5*(1-f)+.5,eColor);}
      }
    }
    ctx.globalAlpha=1;
  }else if(run.pendingAdvance>0){
    ctx.strokeStyle='#ff557f';ctx.lineWidth=4;ctx.strokeRect(9,0,2,H);
    const e=run.effects.findLast(e=>e.kind==='rail');
    if(e){ctx.fillStyle='#ffe2ea';ctx.font='850 17px system-ui';ctx.textAlign='center';ctx.fillText('−1s lead',clamp(screenX(e.x),48,W-48),e.y<20?39:H-39);}
  }
  ctx.save();ctx.shadowColor=color;ctx.shadowBlur=run.charged?22:14;circle(bx,by,R,color);
  ctx.shadowBlur=0;circle(bx,by,R*.61,'#f2ffff');ctx.restore();
  if(!run.started){
    ctx.textAlign='center';ctx.fillStyle='#f6f4ff';ctx.font='950 30px system-ui';ctx.fillText('ENDLESS SCROLL',W/2,96);
    ctx.fillStyle='#d7d2fd';ctx.font='650 18px system-ui';ctx.fillText('Stay ahead of the red edge.',W/2,130);
    ctx.fillStyle='#9dfde5';ctx.font='750 17px system-ui';ctx.fillText('Drag to bank   ·   Tap to boost',W/2,157);
    ctx.fillStyle='#b8b2df';ctx.font='600 14px system-ui';ctx.fillText('Collect stars · Find the gaps',W/2,181);
    if(matchMedia('(pointer:fine)').matches){ctx.fillStyle='#a9a4d5';ctx.font='600 13px system-ui';ctx.fillText('Keyboard: arrows + Space · B to boost',W/2,H-30);}
  }
}
function loop(now){
  const dt=lastFrame===null?0:Math.min((now-lastFrame)/1000,.1);lastFrame=now;
  if(!paused&&run.started&&!run.ended){
    run.advance(dt);score.textContent=String(run.score).padStart(2,'0');distance.textContent=run.distance+' m';
    setMusicTension(clamp((run.ball.x-run.camera-22)/7,0,30));dirty=true;
  }
  if(drag||aim||dirty){draw();dirty=false;}
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
// Read-only snapshot for direct automated pointer/keyboard play tests.
export function observe(){return {started:run.started,ended:run.ended,paused,score:run.score,distance:run.distance,time:run.time,
  camera:run.camera,ball:{...run.ball},gates:run.gates.map(g=>({...g})),stars:run.stars.map(s=>({...s})),
  line:run.line?{a:{...run.line.a},b:{...run.line.b}}:null,charged:run.charged,boostUntil:run.boostUntil,nextBoost:run.nextBoost,hitUntil:run.hitUntil,wallHits:run.wallHits,wallPenaltyTotal:run.wallPenaltyTotal,wallPenaltyPaid:run.wallPenaltyPaid,
  pendingAdvance:run.pendingAdvance,strips:run.strips.map(s=>({...s,x:run.stripX(s)}))};}

