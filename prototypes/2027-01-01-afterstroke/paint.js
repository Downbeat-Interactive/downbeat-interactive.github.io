import {size,drawLength,caught} from './arena.js';

const scene=document.querySelector('#scene');
const canvas=document.querySelector('#court');
const floor=document.createElement('canvas');
const quiet=matchMedia('(prefers-reduced-motion: reduce)');
const ink='#0b1124',paper='#fff7dc',mint='#64ffda',gold='#ffcf57',red='#ff594e';
const tau=2*Math.PI;
let c;

function shape(color,width,...points) {
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else {c.fillStyle=color;c.fill()}
}
function disc(x,y,r,color,width=0) {
  c.beginPath();c.arc(x,y,r,0,tau);
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else {c.fillStyle=color;c.fill()}
}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function at(x,y,fn){
  c.save();c.translate(x,y);fn();c.restore();
}
function context(target,w,h,ratio) {
  target.width=Math.round(w*ratio);
  target.height=Math.round(h*ratio);
  c=target.getContext('2d');
  c.scale(ratio,ratio);
  c.lineCap='round';c.lineJoin='round';
}
export function resize() {
  const ratio=Math.min(2,window.devicePixelRatio);
  const w=scene.clientWidth,h=scene.clientHeight;
  if(!canvas.clientWidth || !w || !h)return;
  context(scene,w,h,Math.min(ratio,1.5));
  landscape(w,h);
  const scale=Math.min(2.5,canvas.clientWidth*ratio/size);
  context(floor,size,size,scale);
  paving();
  context(canvas,size,size,scale);
}

// Distant woodcut silhouettes are static, outside the playable area.
function landscape(w,h) {
  const sky=c.createLinearGradient(0,0,0,h);
  for(const [y,tint] of [[0,'#12152e'],[.28,'#4a3b64'],[.49,'#a55d74'],[.68,'#e08769'],[1,ink]])sky.addColorStop(y,tint);
  rect(0,0,w,h,sky);
  const sun=Math.min(w*.061,h*.11);
  disc(w*.153,h*.32,sun*1.16,'#ffb07412');
  disc(w*.153,h*.32,sun,'#ffc071');
  for(let i=0;i<54;i++)rect((i*61%119)/119*w,h*(.18+(i*41%79)/238),w*(.01+i%7*.012),.0024*h,'#ffd2a626');
  for(let i=0;i<3;i++) {
    const p=[0,h];
    for(let j=0;j<=60;j++){
      const y=.46+i*.095+Math.sin(j*.66+i*4)*.048+Math.cos(j*.164+i)*.055+Math.sin(j*7.9)*.02;
      p.push(j*w/60,h*y);
    }
    shape(['#744760','#493658','#2d2949'][i],0,...p,w,h);
  }
  // A lantern tower across the mist.
  at(w*.878,h*.61,()=>{
    const u=Math.min(h,w)*.0029;
    c.scale(u,u);
    const color='#292443';
    rect(-13,-87,26,96,color);
    shape(color,1.8,0,-79,0,-112);
    for(let i=0;i<4;i++){
      const y=-93+i*22, r=27+i*4;
      shape(color,0,0,y-6,-r*.58,y+5,-r,y+6,-r-4,y+1,-r+2,y+10,-r*.75,y+12,r*.75,y+12,r-2,y+10,r+4,y+1,r,y+6,r*.58,y+5);
      rect(-r*.57,y+9,1.14*r,18,color);
      for(const x of [-1,0,1])rect(x*7-1.5,y+14,3,5,i===3?'#74465b':'#ffa66e');
    }
  });
  for(let i=0;i<48;i++){
    const x=i*w/47,y=h*(.71+.065*Math.sin(4*i)+.07*Math.sin(i*.4));
    shape('#1a1b37',0,x-.054*w,h,x,y-.13*h,x+.054*w,h);
  }
  for(const dir of [1,-1]) at(dir===1?0:w,h,()=>{
    c.scale(dir,1);
    shape('#101429',0,0,0,0,-h*.29,w*.11,-h*.19,w*.22,-h*.2,w*.47,-h*.05,w*.56,0);
    for(let i=0;i<6;i++){
      const x=w*(i*.029+.005),y=h*(.39+.052*Math.cos(i*4)-i*.032);
      shape('#101429',4,x,-y,x,0);
      for(let j=0;j<5;j++){
        const top=-y+j*y*.102;
        shape('#101429',0,x,top,x-y*(j+3)*.019,top+y*.22,x,top+y*.18,x+y*(j+3)*.019,top+y*.22);
      }
    }
  });
  for(let i=0;i<5;i++){
    const x=w*(.102+i*.019),y=h*(.39+.025*Math.sin(i*.7));
    shape('#33233e',1.8,x-6,y-3,x,y,x+5,y-4);
  }
}
function paving() {
  rect(0,0,600,600,'#11142a');
  const gradient=c.createRadialGradient(300,287,40,300,300,412);
  gradient.addColorStop(0,'#303b56');gradient.addColorStop(1,'#161e36');
  rect(7,7,586,586,gradient);
  c.save();c.beginPath();c.rect(9,9,582,582);c.clip();
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    const i=y*8+x;
    rect(x*75+1,y*75+1,73.5,73.5,i%3?'#13183118':'#7dc7df08');
    if(!(i%5))shape('#0e163752',1.3,x*75+12,y*75,x*75+15,y*75+9,x*75+28,y*75+13);
    if(i%3===1)shape('#9de4f216',1,x*75+33,y*75+2,x*75+69,y*75+2);
  }
  for(let i=0;i<9;i++){
    shape('#11172f8c',2,0,i*75,600,i*75);
    shape('#11172f8c',2,i*75,0,i*75,600);
  }
  for(const r of [90,100,219,225,266])disc(300,300,r,'#8095be20',r===90?5:2);
  at(300,300,()=>{
    for(let i=0;i<16;i++){
      c.rotate(tau/16);
      shape('#95a7d21d',0,0,-102,6,-130,0,-209,-6,-130);
      shape('#9fb3de23',2,0,-225,0,-234);
      if(i%2)shape('#95a7d222',0,0,-20,11,-39,0,-76,-11,-39);
    }
  });
  c.restore();
  at(300,300,()=>{
    for(let i=0;i<4;i++){
      c.rotate(tau/4);
      shape('#8b7966',2,-285,-212,-285,-285,-211,-285);
      shape('#d3b87b',3,-276,-243,-276,-276,-243,-276);
      shape('#d3b87b',2,-279,-259,-259,-279);
      shape('#72869e77',2,-212,-288,212,-288);
      shape('#8e8373',2,-32,-288,-16,-282,16,-282,32,-288);
      shape('#ecc686',0,0,-293,8,-287,0,-281,-8,-287);
    }
  });
}
function hero(s,dir) {
  const p=s.player;
  at(p.x,p.y,()=>{
    const bob=quiet.matches ? 0 : Math.sin(s.time*15)*1.4;
    disc(0,9,17,'#0d102375');
    if(s.immunity) {
      disc(0,0,24,'#83f7f73c');
      disc(0,0,25,paper,2);
    }
    c.save();c.rotate(Math.atan2(dir.y,dir.x));
    shape('#1c9f9d',0,-5,-8,-29,2,-42,-1,-32,10+bob,-6,6);
    shape(mint,0,-7,3,-32,14+bob,-46,9+bob,-37,9,-33,4,-15,-5);
    c.restore();
    for(const k of [-1,1]) {
      disc(7*k,12+k*bob,6,ink);
      disc(7*k,11+k*bob,3.6,'#9fbdcc');
    }
    shape(ink,0,-17,0,-17,-24,-6,-17,6,-17,17,-24,17,1,11,14,-11,14);
    shape(paper,0,-15,0,-14,-19,-6,-13,6,-13,14,-19,15,1,11,9,-11,9);
    rect(-10,6,20,7,'#1ea99b');
    rect(-11,6,22,4,mint);
    at(dir.x*3,dir.y*2-2,()=>{
      disc(0,-1,10,ink);rect(-10,-5,20,8,ink);
      for(const x of [-4,4])rect(x-1.5,-4,3,6,'#a5fff0');
    });
  });
}
function warning(e) {
  if(e.spawn) {
    const color=e.kind==='r'?red:gold;
    disc(e.x,e.y,22,'#10152872');
    disc(e.x,e.y,22,color,2);
    c.beginPath();c.arc(e.x,e.y,18,-tau/4,tau*(.75-e.spawn/1.1));
    c.strokeStyle=color;c.lineWidth=4;c.stroke();
    at(e.x,e.y,()=>{
      if (e.kind==='r')shape(color,0,-10,-7,0,-2,10,-7,6,5,0,9,-6,5);
      else shape(color,0,0,-11,7,7,0,3,-7,7);
    });
  } else if(e.wind) {
    const x=e.x+e.range*e.dx,y=e.y+e.range*e.dy;
    shape('#ff9d3345',28,e.x,e.y,x,y);
    c.setLineDash([7,7]);shape('#ffc452',2,e.x,e.y,x,y);c.setLineDash([]);
    disc(e.x,e.y,19+e.wind*15,gold,2);
  }
}
function foe(e,lit) {
  if(e.spawn)return;
  at(e.x,e.y,()=>{
    disc(0,6,15,'#0a10298d');
    if(lit) {
      disc(0,0,21,'#ffce495c');
      disc(0,0,21,gold,3);
      for(const x of [-1,1])shape(paper,0,24*x,0,30*x,-4,30*x,4);
    }
    if(e.kind==='r') {
      const color=lit ? '#fff0ae' : red;
      shape(ink,0,-18,-18,-4,-12,4,-12,18,-18,15,5,0,18,-15,5);
      shape(color,0,-15,-14,-5,-9,5,-9,15,-14,12,4,0,14,-12,4);
      for(const x of [-1,1]) {
        shape('#911e42',0,x*12,3,x*9,0,x*2,11);
        shape(ink,0,x*12,-6,x*2,-1,x*3,5,x*9,2);
        shape(paper,2,x*8,-1,x*5,0);
      }
      shape(ink,0,-4,6,4,6,0,10);
    } else {
      c.rotate(Math.atan2(e.dy||0,e.dx||1));
      if(e.dash) shape('#ffae37a6',0,0,-13,-65,0,0,13);
      shape(ink,0,25,0,-16,-18,-11,0,-16,18);
      shape(lit?paper:gold,0,20,0,-13,-14,-8,0,-13,14);
      shape('#ae4826',0,13,0,-8,-8,-4,0,-8,8);
      disc(0,0,6,ink);disc(1,0,2.6,paper);
      if(e.rest) {disc(-5,0,16,'#24244166');shape(paper,2,-6,-5,-6,5)}
    }
  });
}
function trace(line,tint,scale=1) {
  const {x,y,u,v,r}=line;
  if(x===u && y===v)disc(x,y,r*scale,tint);
  else shape(tint,r*2*scale,x,y,u,v);
}
function preview(s,lines,lit) {
  if(!s.anchor)return;
  const a=s.anchor,color=lit?gold:mint;
  if(!lines.length)disc(a.x,a.y,drawLength,'#b4ffec9e',2);
  for(const line of lines) {
    trace(line,lit?'#ffcf573d':'#43f8c031');
    const {x,y,u,v,r}=line;
    if(x===u && y===v)disc(x,y,r,color,2);
    else {
      shape(color,5,x,y,u,v);
      shape('#fff9e6',1.8,x,y,u,v);
    }
  }
  at(a.x,a.y,()=>{
    disc(0,0,16,ink);
    disc(0,0,15,color,2.5);
    shape(color,0,0,-12,7,0,0,12,-7,0);
    disc(0,0,3,ink);
  });
}

function label(x,y,words,color) {
  c.lineWidth=6;c.strokeStyle=ink;c.fillStyle=color;
  c.textAlign='center';c.font='italic 900 21px system-ui, sans-serif';
  x=Math.max(60,Math.min(540,x));y=Math.max(28,y);
  c.strokeText(words,x,y);c.fillText(words,x,y);
}
function effect(f) {
  const t=f.age/f.life;
  at(0,0,()=>{
    c.globalAlpha=Math.min(1,(1-t)*1.8);
    if(f.type==='plant')disc(f.x,f.y,17+(quiet.matches?0:t*33),mint,2);
    if(f.type==='hurt') {
      c.strokeStyle='#ff544d';c.lineWidth=18*(1-t);c.strokeRect(4,4,592,592);
      disc(f.x,f.y,21+t*37,'#ff8c7b',4*(1-t));
    }
    if(f.type==='short')label(f.x,f.y-35,'Move first',paper);
    if(f.type!=='cut')return;
    if(t<.45)for(const l of f.lines) {
      trace(l,f.hit.length?'#ffcb5361':'#6ce8e15c',1-t);
      trace(l,f.hit.length?paper:mint,(1-t/.45)*.55);
    }
    for(const e of f.hit) {
      if(!quiet.matches)at(e.x,e.y,()=>{
        for(let i=0;i<9;i++){
          c.rotate(2.394);
          const r=(14+(i%3)*13)*t+7;
          shape([paper,gold,red][i%3],0,r,-4*(1-t),r+18*(1-t),0,r,4*(1-t));
        }
      });
    }
    if(f.hit.length>1) {
      const e=f.hit[0];
      label(e.x,e.y-26-(quiet.matches?0:t*20),'×'+f.hit.length,gold);
    }
  });
}

export function draw(s,dir,lines,effects) {
  if(!c)return;
  c.drawImage(floor,0,0,600,600);
  for(const e of s.enemies) warning(e);
  if(!s.kills && !s.room && !s.cuts && s.player.x<310 && Math.abs(s.player.y-300)<36) {
    for(let x=330;x<410;x+=28)shape('#95ffddaa',5,x,291,x+9,300,x,309);
  }
  const lit=s.enemies.some(e=>caught(e,lines));
  preview(s,lines,lit);
  for(const e of s.enemies)foe(e,caught(e,lines));
  for(const f of effects)effect(f);
  hero(s,dir);
  return lit;
}
