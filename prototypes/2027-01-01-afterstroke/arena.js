// All combat is in one 600 x 600 court. The same capsules define both
// the live blade preview and the instantaneous cut.
export const size = 600;
export const health = 5;
export const speed = 184;
export const drawLength = 36;
export const choices = [
  [['Brush', 'Short strokes cut wider.'], ['Needle', 'Extend the cut past your feet.']],
  [['Bloom', 'Burst around the anchor.'], ['Crosscut', 'Slice across the midpoint too.']]
];

// Packs of red masks and (starting in court two) amber lancers.
const rooms = [
  ['rr','rrr','rrr','rrr','rrrr','rrr','rrrr'],
  ['rrl','rrr','rrlr','rrrl','rrrr','rrl','rrlr','rrrl','rrll'],
  ['rrrl','rrlr','rrll','rrrrr','lrrrl','rrll','rrrl','lrrrr','rrll','rrrrl','lrrrl']
];
export const clamp = (n,lo,hi) => Math.max(lo,Math.min(n,hi));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

export function blade(s) {
  const a=s.anchor, p=s.player;
  if (!a) return null;
  const length=distance(a,p);
  const dx=(p.x-a.x)/(length||1), dy=(p.y-a.y)/(length||1);
  const wide=s.perks.includes('Brush') ? 22*clamp((245-length)/145,0,1) : 0;
  const reach=s.perks.includes('Needle') ? 136 : 0;
  const lines=[{x:a.x,y:a.y,u:p.x+dx*reach,v:p.y+dy*reach,r:10+wide}];
  if (s.perks.includes('Bloom')) {
    const radius=40+39*clamp((length-drawLength)/90,0,1);
    lines.push({x:a.x,y:a.y,u:a.x,v:a.y,r:radius});
  }
  if (s.perks.includes('Crosscut')) {
    const x=(p.x+a.x)/2, y=(p.y+a.y)/2;
    lines.push({x:x-105*dy,y:y+105*dx,u:x+105*dy,v:y-105*dx,r:13});
  }
  return length>=drawLength ? lines : [];
}

export function caught(e,lines) {
  return !e.spawn && lines?.some(({x,y,u,v,r})=>{
    const dx=u-x, dy=v-y;
    const t=clamp(((e.x-x)*dx+(e.y-y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(e.x-x-t*dx,e.y-y-t*dy) <= e.r+r;
  });
}

function enemy(x,y,kind,spawn,pace) {
  return {x,y,kind,spawn,pace,r:kind==='l'?15:14,wind:0,dash:0,rest:0};
}

export function run(seed) {
  const s={seed:seed>>>0,room:0,perks:[],hp:health,kills:0,cuts:0,best:0,time:0};
  enter(s);
  return s;
}

function enter(s) {
  s.phase='ready';
  s.player={x:250,y:300};
  s.immunity=0;
  s.anchor=null;
  s.enemies=[];
  s.pack=0;
  s.delay=0;
  s.left=rooms[s.room].join('').length;
  if (!s.room) {
    s.enemies=[enemy(154,288,'r',0,61),enemy(114,312,'r',0,68)];
    s.pack=1;
    s.delay=4.7;
  } else summon(s);
}

export function choose(s,index) {
  if (s.phase!=='choice' || !choices[s.room][index]) return;
  s.perks.push(choices[s.room][index][0]);
  s.hp=Math.min(health,s.hp+1);
  s.room++;
  enter(s);
}

// Seed changes the gates and pace, never the number of enemies. A warning
// at the edge precedes every arrival. Never summon under a moving player.
function summon(s) {
  const rand=()=> (s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0)/4294967296;
  const pack=rooms[s.room][s.pack++];
  const angle=rand()*Math.PI*2;
  for(let i=0;i<pack.length;i++) {
    let theta=angle+(i%2)*.21+Math.floor(i/2)*(s.pack%2?1.66:2.74);
    let x,y;
    for(let k=0;k<16;k++){
      const a=Math.cos(theta), b=Math.sin(theta), scale=277/Math.max(Math.abs(a),Math.abs(b));
      x=300+a*scale; y=300+b*scale;
      if (distance(s.player,{x,y})>172 && s.enemies.every(e=>distance(e,{x,y})>42)) break;
      theta+=.73;
    }
    s.enemies.push(enemy(x,y,pack[i],1.1,57+7*s.room+rand()*17));
  }
  s.delay=4.9-s.room*.24;
}

export function action(s,emit=()=>{}) {
  if (s.phase==='ready') s.phase='play';
  if (s.phase!=='play') return;
  if (!s.anchor) {
    s.anchor={...s.player};
    emit('plant',s.anchor);
    return;
  }
  const lines=blade(s);
  s.anchor=null;
  if (!lines.length) {
    emit('short',s.player);
    return;
  }
  const hit=s.enemies.filter(e=>caught(e,lines));
  s.enemies=s.enemies.filter(e=>!hit.includes(e));
  s.cuts++;
  s.left-=hit.length;
  s.kills+=hit.length;
  s.best=Math.max(s.best,hit.length);
  emit('cut',{lines,hit});
  if (!s.left) s.phase=s.room===2?'won':'choice';
}

// One time step. Lancers line up on a fixed heading, then commit to it.
function move(e,p,dt) {
  if(e.spawn) {
    e.spawn=Math.max(0,e.spawn-dt);
    if (!e.spawn && distance(e,p)<80) e.rest=.55;
    return;
  }
  if(e.rest) {e.rest=Math.max(0,e.rest-dt);return}
  if(e.wind) {
    e.wind=Math.max(0,e.wind-dt);
    if(!e.wind) e.dash=e.range;
    return;
  }
  if(e.dash) {
    const advance=Math.min(e.dash,426*dt);
    e.x+=e.dx*advance; e.y+=e.dy*advance;
    e.dash-=advance;
    if(!e.dash) e.rest=.82;
  } else {
    const d=distance(e,p)||1;
    e.dx=(p.x-e.x)/d; e.dy=(p.y-e.y)/d;
    if (e.kind==='l' && d<212) {
      // End at the first wall. Clamping each axis separately would let
      // a charge slide out of its telegraphed lane.
      const edge=(x,v)=>v>0 ? (582-x)/v : v<0 ? (18-x)/v : Infinity;
      e.range=Math.min(243,edge(e.x,e.dx),edge(e.y,e.dy));
      e.wind=.85;
      return;
    }
    e.x+=e.dx*e.pace*dt; e.y+=e.dy*e.pace*dt;
  }
}

export function step(s,dx,dy,dt,emit=()=>{}) {
  if(s.phase==='ready' && (dx||dy)) s.phase='play';
  if(s.phase!=='play') return;
  const p=s.player, amount=speed*dt/Math.max(1,Math.hypot(dx,dy));
  p.x=clamp(p.x+dx*amount,19,581);
  p.y=clamp(p.y+dy*amount,19,581);
  s.immunity=Math.max(0,s.immunity-dt);
  s.time+=dt;
  s.delay-=dt;
  if (s.pack<rooms[s.room].length &&
      (!s.enemies.length || (s.delay<=0 && s.enemies.length<=4))) summon(s);
  for (const e of s.enemies) {
    move(e,p,dt);
    // Give each mask a separate silhouette. Locked attack lanes stay fixed.
    if (!e.spawn && !e.wind && !e.dash) {
      for (const b of s.enemies) {
        if (b===e || b.spawn) continue;
        const d=distance(e,b);
        if (d && d<34) {
          const force=Math.min(115,(34-d)*8)*dt/d;
          e.x+=(e.x-b.x)*force; e.y+=(e.y-b.y)*force;
        }
      }
    }
    e.x=clamp(e.x,18,582); e.y=clamp(e.y,18,582);
    if (!s.immunity && !e.spawn && !e.rest && distance(e,p)<e.r+9) {
      s.immunity=1.65;
      s.hp--;
      emit('hurt',p);
      if(!s.hp) {s.phase='lost';return}
    }
  }
}
