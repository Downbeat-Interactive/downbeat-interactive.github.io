import { shift, advance, finish } from './hoist.js';
import { resize, draw } from './paint.js';

const $ = id => document.getElementById(id);
const controls = [$('up'), $('down')];
const keys = { ArrowUp:1, ArrowDown:-1, KeyW:1, KeyS:-1 };
const held = new Map();
let s, running, last, frame, flashes, drive;

function reset() {
  cancelAnimationFrame(frame);
  s=shift();
  running=false;
  flashes=[];
  release();
  $('results').hidden=true;
  $('score').textContent=0;
  draw(s,flashes);
}

function dock({events,double}) {
  for (const event of events) {
    event.double=double;
    flashes.push(event);
  }
  $('score').textContent=s.score;
}

function tick() {
  const now=performance.now();
  advance(s,drive,Math.min(.25,(now-last)/1000),dock);
  last=now;
  flashes=flashes.filter(e=>s.time-e.time<.75);
  draw(s,flashes);
  if (s.time>=finish) {
    cancelAnimationFrame(frame);
    running=false;
    release();
    $('title').textContent=s.score===240?'Perfect shift!':'Shift complete';
    $('points').textContent=s.score+' pts';
    const count=(n,name)=>n+' '+name+(n===1?'':'s');
    $('details').textContent=[count(s.crates,'crate'),count(s.doubles,'double'),count(s.hits,'hit')].join(' · ');
    $('results').hidden=false;
    $('retry').focus({preventScroll:true});
  }
}
function animate() {
  tick();
  if (running && !document.hidden) frame=requestAnimationFrame(animate);
}
function update() {
  const directions=new Set(held.values());
  drive=directions.size===1 ? directions.values().next().value : 0;
  controls[0].classList.toggle('pressed',drive===1);
  controls[1].classList.toggle('pressed',drive===-1);
}
function release() {
  held.clear();
  update();
}
function input(source, direction) {
  if (running) {
    tick();
    if (!running) return;
  }
  if (!direction) {
    held.delete(source);
    update();
    return;
  }
  if (!$('results').hidden) reset();
  held.set(source,direction);
  update();
  if (!running) {
    running=true;
    last=performance.now();
    frame=requestAnimationFrame(animate);
  }
}
window.addEventListener('keydown',e=>{
  if (e.metaKey || e.altKey || e.ctrlKey) return;
  if (keys[e.code]) {
    e.preventDefault();
    if (!e.repeat) input(e.code,keys[e.code]);
  } else if (e.code==='Space' && !$('results').hidden) {
    e.preventDefault();
    if (!e.repeat) reset();
  }
});
window.addEventListener('keyup',e=>{
  if (held.has(e.code)) input(e.code,0);
});
controls.forEach((button,i)=>{
  const direction=i===0 ? 1 : -1;
  button.onpointerdown=e=>{
    if(e.button!==0)return;
    button.setPointerCapture(e.pointerId);
    input(e.pointerId,direction);
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{
    if (held.has(e.pointerId)) input(e.pointerId,0);
  };
  button.oncontextmenu=e=>e.preventDefault();
  // Native button activation with Space or Enter also supports holding.
  button.onkeydown=e=>{
    if(!['Space','Enter'].includes(e.code))return;
    e.preventDefault();
    e.stopPropagation();
    if(!e.repeat) input(e.code,direction);
  };
});
$('retry').onclick=reset;
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{
  release();
  cancelAnimationFrame(frame);
  if (!document.hidden && running) {
    last=performance.now();
    frame=requestAnimationFrame(animate);
  }
});
function fit() { resize();draw(s,flashes); }
reset();
fit();
new ResizeObserver(fit).observe($('stage'));
window.addEventListener('pageshow',fit);
