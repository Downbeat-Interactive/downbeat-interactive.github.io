import { freight, lead, tolerance } from './hoist.js';

const canvas = document.querySelector('canvas');
const backdrop = document.createElement('canvas');
const screen = canvas.getContext('2d');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const ink = '#102733', steel = '#254759', cream = '#fff6da';
const amber = '#ffb525', teal = '#46e5cd', red = '#ed3841', tau = 2*Math.PI;
let g, w, h, mid, span, rail, slot, lip, wheel, box;

function rect(x,y,a,b,c,r=0) {
  g.fillStyle=c;
  if (!r) return g.fillRect(x,y,a,b);
  g.beginPath(); g.roundRect(x,y,a,b,r); g.fill();
}
function disk(x,y,r,c) {
  g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,tau); g.fill();
}
function path(c,d,...p) {
  g.beginPath(); g.moveTo(p[0],p[1]);
  for (let i=2;i<p.length;i+=2) g.lineTo(p[i],p[i+1]);
  if (d) { g.strokeStyle=c; g.lineWidth=d; g.stroke(); }
  else { g.fillStyle=c; g.fill(); }
}
function at(x,y,fn) {
  g.save(); g.translate(x,y); fn(); g.restore();
}
function text(s,x,y,size,c) {
  g.font='900 '+size+'px system-ui, sans-serif';
  g.textAlign='center'; g.textBaseline='middle';
  g.strokeStyle=ink; g.lineWidth=size*.24; g.strokeText(s,x,y);
  g.fillStyle=c; g.fillText(s,x,y);
}

// Cache the still port illustration once per size. The lift rope, wheels,
// cars and travelling freight are painted over it on every active frame.
export function resize() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  const ratio = Math.min(2,devicePixelRatio);
  w=bounds.width; h=bounds.height;
  backdrop.width=canvas.width=Math.round(w*ratio);
  backdrop.height=canvas.height=Math.round(h*ratio);
  wheel = Math.min(.062*h,.048*w);
  rail = Math.max(w*.092,wheel*2.3);
  const top=wheel*2.74, bottom=h*.93;
  mid=(top+bottom)/2;
  span=(bottom-top)/(2+2*tolerance);
  slot=span*tolerance;
  lip=Math.min(.069*w,1.12*slot);
  box=Math.min(.082*w,slot*1.52);
  g=backdrop.getContext('2d');
  g.scale(ratio,ratio);
  g.lineJoin='round';
  port();
  gantry();
  g=screen;
  g.scale(ratio,ratio);
  g.lineJoin='round';
}

function port() {
  const sky=g.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#4286a0'); sky.addColorStop(.49,'#a3cabe');
  sky.addColorStop(.73,'#ffc98b'); sky.addColorStop(1,'#e68865');
  rect(0,0,w,h,sky);
  const sun=Math.min(w*.086,h*.137);
  disk(.789*w,.39*h,sun*1.14,'#ffdfaa40');
  disk(.789*w,.39*h,sun,'#ffebad');
  for (const [x,y,length] of [[-.03,.16,.19],[.12,.12,.16],[.7,.27,.14],[.84,.24,.2],[.64,.44,.23],[.18,.47,.16]]) {
    rect(w*x,h*y,length*w,h*.011,'#fff3cd68',h*.005);
    rect(w*(x+.02),h*(y-.018),length*w*.52,h*.02,'#fff3cd63',h*.01);
  }
  path('#69969a',0,0,h*.54,w*.06,h*.58,w*.17,h*.485,w*.35,h*.66,w*.58,h*.54,w*.76,h*.65,w*.965,h*.47,w,h*.47,w,h,0,h);
  path('#507e83',0,0,h*.64,w*.12,h*.58,w*.31,h*.69,w*.58,h*.625,w*.69,h*.71,w*.88,h*.58,w,h*.6,w,h,0,h);
  for(let i=0;i<30;i++){
    const y=(.738-.073*Math.abs(Math.sin(43*i)))*h;
    rect(i*w/30,y,w*(.023+i%5*.009),h-y,'#3e6772');
    if(i%7===2)rect(i*w/30,y-h*.05,w*.009,h*.06,'#3e6772');
  }
  rect(0,h*.76,w,h*.24,'#326571');
  for(let i=0;i<84;i++) {
    rect((i*73%101)/101*w,h*(.761+.23*(i*13%31)/31),w*(.008+i%8*.003),h*.004,i%3?'#90bfbb60':'#1e4759');
  }
  // Lattice jib cranes on the two distant quays.
  for(const side of [1,-1]) at(side>0?w*.096:w*.93,h*.782,()=>{
    const s=Math.min(h,w)*(side>0?.0041:.0033);
    g.scale(s*side,s);
    const c='#325665';
    path(c,4,-9,0,-2,-37,3,-37,12,0);
    path(c,2,-6,-8,7,-8,-5,-19,5,-28,-3,-36,3,-63,8,-37);
    path(c,1.3,-25,-31,3,-63,44,-54,18,-42);
    path(c,5,-24,-31,47,-55);
    rect(-21,-35,12,10,c);rect(-5,-43,15,12,c);
    path(c,1,40,-51,40,-30);rect(38,-30,4,5,c);
    rect(-30,-3,56,4,c);
  });
  for(let side of [1,-1]) at(side>0?0:w,h,()=>{
    g.scale(side,1);
    const unit=Math.min(w*.075,h*.124);
    for(let i=0;i<4;i++)for(let j=0;j<([3,2,2,1][i]);j++){
      const x=unit*i,y=-unit*(j+1)*.42;
      rect(x,y,unit-2,unit*.42-2,['#204355','#a36149','#365867','#714e47'][(i+j*3)%4]);
      for(let k=1;k<9;k++)rect(x+k*unit/10,y+2,unit*.03,unit*.42-6,'#132f3c55');
    }
    rect(0,-h*.04,w*.33,h*.04,ink);
  });
}

function gantry() {
  const x=w/2-rail, y=wheel*1.4;
  const bar=Math.max(6,wheel*.45);
  for(let j=y;j<h;j+=rail*1.15){
    path('#254858',bar*.65,x,j,x+2*rail,j+rail*1.15,x+2*rail,j,x,j+rail*1.15);
    rect(x,j,rail*2,bar*.55,steel);
  }
  for (const left of [x,w-x]){
    rect(left-bar*.8,y,bar*1.6,h,ink);
    rect(left-bar*.54,y,bar*1.08,h,'#496b74');
    for(let j=y;j<h;j+=bar*1.34) rect(left-bar*.51,j,bar*.5,bar*.28,ink);
  }
  rect(x-bar,y*.54,rail*2+bar*2,y*1.14,ink,bar*.3);
  rect(x-bar,y*.8,rail*2+bar*2,y*.64,steel);
  rect(x-2*bar,h*.958,rail*2+bar*4,h*.042,ink);
  for(const side of [1,-1]){
    const cx=w/2-side*rail;
    rect(cx-bar*1.7,h*.939,bar*3.4,h*.045,ink,3);
    rect(cx-bar*1.2,h*.952,bar*2.4,h*.01,side>0?amber:teal);
  }
}

function cable(s) {
  const y=wheel*1.4, x=w/2-rail, a=mid-span*s.left, b=mid+span*s.left;
  g.beginPath();g.moveTo(x,a);g.lineTo(x,y);
  g.arc(x+wheel,y,wheel,Math.PI,Math.PI*1.5);
  g.lineTo(w-x-wheel,y-wheel);g.arc(w-x-wheel,y,wheel,-Math.PI/2,0);
  g.lineTo(w-x,b);g.lineWidth=wheel*.32;g.strokeStyle=ink;g.stroke();
  g.lineWidth=wheel*.18;g.strokeStyle=cream;g.stroke();
  g.setLineDash([wheel*.13,wheel*.53]);g.strokeStyle='#9a6b3e';g.stroke();g.setLineDash([]);
  for(const cx of [x+wheel,w-x-wheel])at(cx,y,()=>{
    g.scale(wheel,wheel);g.rotate(span*s.left/wheel);
    disk(0,0,.95,ink);disk(0,0,.82,'#df8238');disk(0,0,.69,ink);
    for(let i=0;i<6;i++){g.rotate(tau/6);rect(-.072,0,.144,.77,amber)}
    disk(0,0,.33,ink);disk(0,0,.21,cream);disk(0,0,.09,steel);
  });
}

function lift(side,s,signal,kick) {
  const c=side>0?amber:teal;
  at(w/2-side*rail,mid-span*s.left*side,()=>{
    g.scale(side,1);
    const u=lip, v=slot, d=Math.min(u,v)*.34;
    rect(-u,-v,u*1.8,v*2,'#0d2231d6',d*.6);
    for(const k of [-1,1]){
      const y=k*v;
      rect(-u-2,y-d/2-2,u*1.85+4,d+4,ink,3);
      rect(-u,y-d/2,u*1.85,d,c,2);
      for(let j=0;j<3;j++){
        const x=-u*.78+j*u*.37;
        path(ink,d*.39,x,y+d*.5,x+d*.5,y-d*.5);
      }
    }
    rect(u*.39,-v,u*.43,v*2,ink,2);
    rect(u*.49,-v,u*.23,v*2,c);
    for(const k of [-1,1]) disk(u*.6,k*v*.76,d*.25,ink);
    // The bright mouth is the exact vertical catch interval.
    rect(-u-2,-v,4,2*v,signal || '#ffffff59',2);
    at(-u*.25,0,()=>{
      const motion=side*s.speed;
      g.scale(1,1-kick*.18);
      for(const k of [-1,1]){
        const y=v*.18*k;
        path(k*motion>.05?c:'#d5edeb96',d*.36,-u*.32,y,-u*.025,y+k*d*.7,u*.28,y);
      }
    });
    if(signal){
      g.strokeStyle=signal;g.lineWidth=3;
      g.strokeRect(-u,-v,1.8*u,v*2);
    }
  });
}

function parcel(x,y,value,age,size=1) {
  at(x,y,()=>{
    const d=box*size;
    g.scale(d,d);
    if(value<0) {
      at(0,0,()=>{
        g.rotate(quiet.matches?0:age*2.2);
        g.beginPath();
        for(let i=0;i<10;i++){
          g.lineTo(.48,-.13);g.lineTo(.66,.11);g.lineTo(.48,.07);g.rotate(tau/10);
        }
        g.closePath();g.lineWidth=.105;g.strokeStyle=ink;g.stroke();
        g.fillStyle='#ff5751';g.fill();
      });
      disk(0,0,.425,ink);disk(0,0,.365,red);
      for (const f of [-1,1]) path(cream,.105,-.18,f*.18,.18,-f*.18);
    } else {
      const express=value===2;
      rect(-.55,-.53,1.1,1.13,ink,.12);
      rect(-.478,-.46,.956,.96,express?'#e68a1b':'#ba8050',.06);
      rect(-.478,-.46,.956,.815,express?'#ffe15c':'#ffdfa0',.06);
      rect(-.43,-.44,.86,.08,cream,.02);
      for(const f of [-1,1]) {
        rect(f*.355-.046,-.455,.092,.94,express?'#bb6315':'#a55c32');
        rect(f*.355-.046,.36,.092,.125,'#78472c');
      }
      if(express) {
        g.fillStyle=ink;g.font='1000 45px system-ui,sans-serif';
        g.textAlign='center';g.textBaseline='middle';
        at(0,-.025,()=>{g.scale(.01,.01);g.fillText('×2',0,0,62)});
      } else {
        path('#9d5330',.085,-.29,.29,.29,-.29);
        path('#9d5330',.085,-.29,-.29,.29,.29);
      }
    }
  });
}

// Motion stops at the lip, never at an invisible point inside the lift.
function approach(s,side,flashes) {
  const stop=w/2-side*(rail+lip+.53*box);
  const from=side>0?-box*.65:w+box*.65;
  let signal=null;
  for (let i=freight.length-1;i>=s.next;i--){
    const row=freight[i], wait=row[0]-s.time;
    if (wait>lead) continue;
    const item=row[side===1?1:2];
    if (!item) continue;
    const [height,value=1]=item;
    const x=stop+(from-stop)*wait/lead, y=mid-height*span;
    const aligned=Math.abs(height-side*s.left)<=tolerance;
    const line=value<0?'#ff5351':'#fffad9';
    if (aligned) signal=line;
    const end=stop+side*box*.5;
    g.setLineDash(aligned?[]:[5,6]);
    path(aligned?line:'#15334073',aligned?3:2,x,y,end,y);
    g.setLineDash([]);
    // A nose chevron shows travel even before the first input.
    if (Math.abs(x-end)>box*1.28) {
      const nose=x+side*box*.84;
      path(ink,Math.max(2,box*.08),nose,y-box*.14,nose+side*box*.14,y,nose,y+box*.14);
    }
    parcel(x,y,value,s.time);
  }
  const hit=flashes.find(e=>e.side===side && e.points);
  const kick=hit && !quiet.matches ? Math.max(0,1-(s.time-hit.time)/.25) : 0;
  lift(side,s,signal,kick);
  for (const e of flashes){
    if (e.side!==side) continue;
    const t=s.time-e.time;
    const rise=quiet.matches?0:Math.min(1,t*1.8);
    if (!e.points && e.value<0) continue;
    const label=e.points>0?'+'+e.points:e.points<0?'−15':e.skipped?'SKIP':'MISS';
    const color=e.points<0?'#ff9182':e.points>0?'#fff7b7':'#ffffff';
    at(stop,mid-e.y*span,()=>{
      if (e.points>0 && t<.31) {
        const f=Math.min(1,t/.16);
        parcel(side*(lip+box*.38)*f,(e.y-side*s.left)*span*f,e.value,0,1-f*f*.55);
      }
      if (!quiet.matches && e.points && t<.4){
        const f=t/.4;
        for(let i=0;i<7;i++){
          const a=i*2.4, x=Math.cos(a)*box*f, y=Math.sin(a)*box*f + box*f*f*.4;
          disk(x,y,box*.085*(1-f),i%2?color:e.points>0?amber:red);
        }
      }
      g.globalAlpha=Math.min(1,(.75-t)*4);
      if (!e.double) text(label,-side*box*.78,-box*(.25+rise*.52),Math.max(14,box*.5),color);
    });
  }
}

export function draw(s,flashes) {
  if (!w || !h) return;
  g.drawImage(backdrop,0,0,w,h);
  cable(s);
  for(const side of [1,-1]) approach(s,side,flashes);
  const pair=flashes.find(e=>e.double);
  if(pair) {
    const t=s.time-pair.time;
    at(w/2,mid,()=>{
      g.globalAlpha=Math.min(1,(.75-t)*4);
      const size=Math.min(rail*.47,Math.max(16,box*.59));
      text('DOUBLE',0,-size*.58,size*.8,cream);
      text('+30',0,size*.52,size,amber);
    });
  }
}
