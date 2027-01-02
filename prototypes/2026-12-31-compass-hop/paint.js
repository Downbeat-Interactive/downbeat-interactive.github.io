import { TAU, courses } from './course.js?v=rotohop-f279ef-c4c4f5';
import { quiet, showGuide } from './options.js?v=rotohop-guide-1';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
let w, h, scale, vertical, closeView, sea, region;
const ink = '#172e3b', white = '#fff8db', mint = '#8affcf';

export function resize(extended = false) {
  const { width, height } = canvas.getBoundingClientRect();
  // Background tabs and rotating phones can report an empty box temporarily.
  if (!width || !height) return false;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(width*dpr);
  canvas.height = Math.round(height*dpr);
  vertical = matchMedia('(max-aspect-ratio: 1/1)').matches;
  // Work in 100 units per span. Turn the course, not the light or the UI.
  closeView = getComputedStyle(canvas).getPropertyValue('--close-view') === '1';
  const across = vertical ? width : height, along = vertical ? height : width;
  scale = dpr * (closeView
    ? Math.min(across/298, along/425)
    : Math.min(Math.min(width, height)/364, Math.max(width, height)/470));
  if (extended) scale *= .84;
  w = canvas.width/scale;
  h = canvas.height/scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.lineCap = ctx.lineJoin = 'round';
  region = -1;
  return true;
}

function shade(x, y, u, v, ...colors) {
  const g = ctx.createLinearGradient(x, y, u, v);
  colors.forEach((c, i) => g.addColorStop(i/(colors.length-1), c));
  return g;
}
function path(fill, stroke, width) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function dot(x, y, radius, ...style) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  path(...style);
}
function arc(x, y, r, from, to, width, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, from, to);
  path(null, color, width);
}
function line(x, y, u, v, width, color) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  path(null, color, width);
}
function poly(points, ...style) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  path(...style);
}
function at(x, y, angle, paint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  paint();
  ctx.restore();
}
const wrap = (n, size) => ((n % size) + size) % size;
// Give each storm drop a stable path, independent of frame rate.
const rain = Array.from({ length: 79 }, (_, i) => {
  const unit = n => wrap(Math.sin((i+1)*12.9898 + n*78.233)*43758.5453, 1);
  return { x: unit(0), y: unit(1), speed: 110 + unit(2)*100,
    slant: .22 + unit(3)*.2, length: 7 + unit(4)*8 };
});
// Scatter large silhouettes once in normalized space. Pick the best of
// six gaps, including across the wrap, so pans don't reveal a row or seam.
const scenery = [];
for (let i=0; i<16; i++) {
  const unit = n => wrap(Math.sin(i*32.73 + n*73.53 + 8)*43758.5453, 1);
  let space = -1, spot;
  for (let k=0; k<6; k++) {
    const x = unit(2*k), y = unit(2*k+1);
    let gap = 1;
    for (const p of scenery) {
      const u = Math.abs(x-p.x), v = Math.abs(y-p.y);
      gap = Math.min(gap, Math.min(u,1-u)**2 + Math.min(v,1-v)**2);
    }
    if (gap > space) { spot = {x,y}; space = gap; }
  }
  scenery.push({ ...spot, size:.54 + unit(12)*.46, angle:unit(13)*TAU });
}

// Wrap only once the whole silhouette has left the canvas. The smaller
// marks use the independent scatter of the raindrops, without their motion.
function layer(points, count, dx, dy, mx, my, paint) {
  const width = w+2*mx, height = h+2*my;
  for (let i=0; i<count; i++) {
    const p = points[i];
    const x = wrap(p.x*width-dx,width)-mx, y = wrap(p.y*height-dy,height)-my;
    paint(x,y,i,p);
  }
}

const billow = new Path2D('M-108 10 Q-101 -5 -76 -4 Q-67 -30 -43 -24 C-24 -77 38 -57 42 -21 Q71 -30 79 -6 Q99 -3 107 13 Q84 23 55 18 Q20 35 -9 23 Q-50 33 -65 18 Q-92 20 -108 10Z');
const cloudLight = new Path2D('M-76 -4 Q-67 -30 -43 -24 C-24 -77 38 -57 42 -21 C23 -48 -14 -51 -35 -12 Q-57 -21 -76 -4Z');
const wisp = new Path2D('M-105 12 Q-91 3 -56 4 Q-38 -16 -17 -11 Q19 -41 43 -6 Q68 -8 71 4 L104 11 Q42 23 12 15 Q-17 27 -50 14Z M-88 -6 Q-75 -15 -53 -10 Q-69 -4 -88 -6Z');
const shoal = new Path2D('M-24 -3 Q-14 -10 -6 -3 Q-13 3 -24 -3 L-30 1 V-7Z M-3 6 Q6 -2 18 6 Q9 13 -3 6 L-9 10 V2Z M-2 -14 Q6 -19 12 -14 Q6 -9 -2 -14 L-6 -11 V-17Z');
const frond = new Path2D('M-9 10 Q-7 -1 16 -23 Q14 -6 -9 10 Q-2 0 27 1 Q11 14 -9 10 Q-1 11 9 25 Q-6 24 -9 10 Q-19 4 -17 -12 Q-9 -10 -9 10Z');
const frieze = new Path2D('M-58 -34 H19 V-17 H56 V18 H7 V36 H-39 V15 H-58Z');
const inlay = new Path2D('M-47 4 V-22 H6 V6 H43 V-6 H21 V6 M6 6 V25 H-28 V-6 H-9 V9 H-28');

// Cache the teeth and spokes so each wheel is a single vector fill.
function gear(teeth) {
  const wheel = new Path2D();
  for (let i=0; i<teeth; i++) {
    for (const t of [0,.18,.54,.72]) {
      const a = (i+t)*TAU/teeth, r = t===0 || t===.72 ? 68 : 81;
      wheel.lineTo(Math.cos(a)*r, Math.sin(a)*r);
    }
  }
  wheel.closePath();
  for (let i=0; i<teeth; i+=3) {
    const a = i*TAU/teeth, b = a + 3*TAU/teeth;
    wheel.moveTo(Math.cos(a+.07)*56,Math.sin(a+.07)*56);
    wheel.arc(0,0,56,a+.07,b-.07);
    wheel.arc(0,0,17,b-.24,a+.24,true);
    wheel.closePath();
  }
  wheel.moveTo(9,0);
  wheel.arc(0,0,9,0,TAU);
  return wheel;
}
const wheels = [gear(12),gear(18)];

// Soft parallax is confined to the scenery. Every region uses the same
// light landing face, brass timing band and high-contrast mint hit ring.
function landscape(place, time, dx, dy) {
  if (region !== place) {
    region = place;
    const sky = [
      ['#18aaae', '#087fa4', '#075283'],
      ['#702039', '#c34c25', '#661730'],
      ['#9776b2', '#5665ae', '#233c7b'],
      ['#13999e', '#16567f', '#0e285c'],
      ['#437f62', '#23534c', '#122f3f'],
      ['#514588', '#2a376d', '#171636'],
      ['#683c49', '#38334c', '#152a40'],
    ];
    sea = shade(0, 0, w*.48, h, ...sky[region]);
  }
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  if (region===6) {
    // Recessed brasswork beneath the catwalk.
    layer(scenery,11,dx*.46,dy*.46,102,102,(x,y,i,p)=>{
      const big = i%3===0, s = p.size*(big ? 1.25 : .77);
      at(x,y,p.angle + (big ? -.0675 : .09)*time,()=>{
        ctx.scale(s,s);
        ctx.fillStyle = big ? '#ffaa5830' : '#ea935525';
        ctx.fill(wheels[big ? 1 : 0],'evenodd');
      });
    });
    return;
  }
  if (region===1) {
    // Cool shelves along the banks, broken crust above the hotter flow.
    layer(scenery,16,dx*.56,dy*.56,90,90,(x,y,i,p)=>{
      at(x,y,p.angle,()=>{
        ctx.scale(p.size,p.size*(i%2 ? .7 : 1.1));
        poly([[-72,26],[-30,-26],[15,-35],[75,-15],[36,-9],[4,28]],'#ff9a3b36');
        poly([[-72,26],[-25,-21],[16,-28],[75,-15],[36,-9],[4,28]],'#691d3791');
        poly([[11,34],[39,-5],[62,0],[35,29]],'#6a1a355c');
      });
    });
    ctx.save();
    if (!vertical) ctx.transform(0,1,1,0,0,0);
    const width = vertical ? w : h, length = vertical ? h : w;
    const flow = (vertical ? dy : dx)*.6 + time*9;
    for (const side of [-1,1]) {
      ctx.beginPath();
      ctx.moveTo(side<0 ? width+8 : -8,-24);
      for (let j=-1; j<=length/24+1; j++) {
        const y = j*24, u = y+flow;
        const edge = 20 + 11*Math.sin(u/58+side) + 6*Math.sin(u/17+side*2);
        ctx.lineTo((side<0 ? width : 0)+side*edge,y);
      }
      ctx.lineTo(side<0 ? width+8 : -8,length+24);
      path('#442236','#ffad475c',5);
    }
    ctx.restore();
    layer(rain,34,dx*.6,dy*.6+time*12,3,3,(x,y,i)=>{
      dot(x,y,1.3+.8*Math.sin(i+time*2),'#ffd674a8');
    });
    return;
  }
  if (region===3) {
    // Submerged crevasses with a light lip and a darker fracture below.
    layer(scenery,11,dx*.45,dy*.45,110,110,(x,y,i,p)=>{
      at(x,y,p.angle,()=>{
        ctx.scale(p.size,p.size*(i%2 ? .65 : 1));
        poly([[-95,29],[-27,-12],[5,-3],[60,-35],[94,-22],[57,-24],[8,9],[-27,-7]],'#a1fbff1e');
        poly([[-95,29],[-27,-7],[8,9],[57,-24],[14,21],[-25,-1]],'#01285538');
        poly([[8,9],[43,39],[75,40],[46,44],[49,65]],'#a1fbff29');
      });
    });
    layer(rain,53,dx*.55-time*5,dy*.55-time*10,2,2,(x,y,i)=>{
      dot(x,y,i%3*.5+.55,'#d6ffff8c');
    });
    return;
  }
  if (region===4) {
    // Fragments of a stepped stone frieze in the canopy.
    layer(scenery,11,dx*.33,dy*.33,98,98,(x,y,i,p)=>{
      at(x,y,Math.PI/4+i*Math.PI/2,()=>{
        ctx.scale(p.size,p.size);
        ctx.fillStyle = '#092d344d';
        ctx.strokeStyle = '#b7c77d27';
        ctx.lineWidth = 2;
        ctx.fill(frieze);
        ctx.stroke(frieze);
        ctx.lineWidth = 4;
        ctx.stroke(inlay);
      });
    });
    layer(scenery,14,dx*.4-49,dy*.4+31,32,32,(x,y,i,p)=>{
      at(x,y,p.angle,()=>{
        ctx.scale(p.size,p.size);
        ctx.fillStyle = i%2 ? '#a8d55552' : '#72ba6261';
        ctx.fill(frond);
      });
    });
    return;
  }
  if (region===2 || region===5) {
    const storm = region===5;
    layer(scenery,11,dx*.32-time*(storm ? 8 : 4),dy*.32,136,86,(x,y,i,p)=>{
      at(x,y,storm ? .14 : 0,()=>{
        ctx.scale(p.size*(i%2 ? -1.15 : 1.15),p.size*(storm ? 1.25 : 1.1));
        ctx.fillStyle = storm ? '#10143450' : i%3 ? '#dfecff24' : '#fff0e937';
        ctx.fill(i%3 ? billow : wisp);
        if (i%3 && p.size>.62) {
          ctx.fillStyle = storm ? '#ada2f422' : '#fff8f525';
          ctx.fill(cloudLight);
        }
      });
    });
    if (storm) {
      for (let i=0;i<rain.length;i++) {
        const drop = rain[i], fall = time*drop.speed;
        const x = wrap(drop.x*(w+35)-dx*.5-fall*drop.slant,w+35)-10;
        const y = wrap(drop.y*(h+35)-dy*.5+fall,h+35)-15;
        line(x,y,x-drop.length*drop.slant,y+drop.length,1.4,i%3?'#bde6ff35':'#ffdff050');
      }
    } else {
      layer(rain,32,dx*.4,dy*.4,5,5,(x,y,i)=>{
        if (i%5) dot(x,y,1,'#ffeedb8c');
        else poly([[x,y-4],[x+1,y-1],[x+3.5,y],[x+1,y+1],[x,y+4],[x-1,y+1],[x-3.5,y],[x-1,y-1]],'#ffeedbac');
      });
    }
    return;
  }
  layer(scenery,6,dx*.32,dy*.32,35,35,(x,y,i,p)=>{
    at(x,y,p.angle,()=>{
      ctx.scale(p.size,p.size);
      ctx.fillStyle = '#00385940';
      ctx.fill(shoal);
    });
  });
  layer(rain,58,dx*.65,dy*.65,26,8,(x,y,i)=>{
    const wave = Math.sin(i*31 + time*1.3), size = 4 + i%12;
    x += wave*5;
    line(x,y,x+size,y,1.8,i%3 ? '#93efff34' : '#00345f2b');
    if (i%4===1) line(x-4,y+4,x+size*.35,y+4,1.4,'#b9f3ff33');
    if (!(i%7)) dot(x-7,y,1.4+wave*.6,'#defdff8c');
  });
}

// The irregular outer shapes support the landing face. The inset rim is
// the exact catch radius, and only the solid rail meets the red tip.
const cloud = new Path2D('M-112 -22 C-141 -65 -89 -103 -62 -87 C-40 -139 38 -137 57 -88 C102 -104 134 -54 112 -30 C154 -3 134 65 89 62 C84 110 32 119 3 100 C-32 130 -84 111 -86 68 C-140 71 -156 2 -112 -22Z');
const surfaces = [
  null,
  ['#493b54','#8f7475','#2b263e'],
  ['#f9fbff','#bcd9ff','#677ec0'],
  ['#dffff8','#80def3','#18638b'],
  ['#ffebb1','#c59859','#5e4539'],
  ['#4f5484','#1f2549','#121631']
];
// Endless mixes campaign stones on the same water background.
const skinOf = rock => rock.skin ?? region;
function faceColors(rock, region = skinOf(rock)) {
  return rock.gold && region!==5 ? ['#fff4a5','#ffb027'] : surfaces[region].slice(0,2);
}

function finishHull(rock,hull, region = skinOf(rock)) {
  ctx.lineWidth = 7;
  ctx.strokeStyle = rock.gold ? '#ac571c' : surfaces[region][2];
  ctx.fillStyle = shade(-52,-95,65,86,...faceColors(rock));
  ctx.stroke(hull);
  ctx.fill(hull);
}

function support(rock, r, region = skinOf(rock)) {
  ctx.save();
  ctx.scale(r/100,r/100);
  let hull = cloud;
  if (region !== 2) {
    const count = [0,9,0,6,8,12][region];
    hull = new Path2D();
    for (let k=0; k<count; k++) {
      const angle = (k+.5)*TAU/count;
      const j = region===1 ? 116+10*Math.sin(rock.id*3+k*4)
        : region===5 ? (k%2 ? 127 : 105) : 101/Math.cos(Math.PI/count);
      hull.lineTo(Math.cos(angle)*j,Math.sin(angle)*j);
    }
    hull.closePath();
  }
  ctx.lineWidth = 7;
  ctx.fillStyle = ctx.strokeStyle = rock.gold ? '#ac571c' : surfaces[region][2];
  ctx.translate(0,15);
  ctx.fill(hull);
  ctx.stroke(hull);
  ctx.translate(0,-15);
  // Ice and dial hulls are the playing surface. Paint those in the face pass.
  if (region!==3 && region!==4) finishHull(rock,hull);
  if (region===1 || region===2) {
    // The scallops and facets are shadowed supports. Clip the bright
    // material and all its highlights to the actual landing circle.
    ctx.fillStyle = region===1 ? '#261b347d' : '#2d407ba6';
    ctx.fill(hull);
  }
  ctx.restore();
  return hull;
}

function shape(rock, r, near, active, radius, hull, region = skinOf(rock)) {
  ctx.save();
  ctx.scale(r/100,r/100);
  if (region===1 || region===2) {
    const top = region===1 && !rock.gold ? ['#ffe0b2','#e7a37b','#b96b53'] : faceColors(rock);
    dot(0,0,100,null,ink,7);
    dot(0,0,100,shade(-35,-95,25,100,...top));
    ctx.clip();
  } else {
    if (region===3 || region===4) finishHull(rock,hull);
    ctx.clip(hull);
  }
  if (region===1) {
    // Cut edges catch a little heat. Reserve dark cracks for crumble pads.
    at(0,0,rock.id*2.4,()=>{
      poly([[-100,-70],[-64,-55],[-40,-89],[18,-85],[51,-106]],'#fff4cb69');
      poly([[-95,-60],[-79,4],[-95,47],[-112,-12]],'#ab534852');
      poly([[83,-80],[80,-18],[95,21],[78,64],[129,11]],'#79334a5c');
      poly([[-72,89],[-25,80],[14,93],[69,64],[33,119]],'#ffce8285');
    });
    arc(0,0,96,3.4,4.98,4,'#fff1cd99');
  } else if (region===2) {
    for(const [u,v,d] of [[-92,29,47],[-65,-44,57],[0,-58,58],[66,-43,48],[85,20,51],[-35,72,41]]) {
      dot(u,v,d,rock.gold?'#fff8d036':'#ffffff86');
      arc(u,v,d-7,3.6,4.98,5,'#fffffaab');
    }
  } else if (region===3) {
    // Translucent bevels stay inside the hexagonal playing surface.
    const cut = 13*Math.sin(rock.id*4);
    poly([[-88,-52],[0,-102],[85,-52],[9,-75],[-69,-38],[-88,46]],'#ffffffba');
    poly([[-88,-52],[cut,-77],[50+cut,-62],[-67,12+cut]],'#ffffff78');
    poly([[-88,50],[6,77],[70,38],[88,-46],[88,51],[0,102]],rock.gold?'#c362214d':'#2473ba57');
    poly([[8+cut,82],[88,cut],[70,38]],'#fbffff8a');
  } else if (region===4) {
    if (rock.split) at(0,0,rock.axis-(vertical?Math.PI/2:0),()=>{
      poly([[-120,-120],[120,-120],[120,0],[-120,0]],'#86ebce');
      poly([[-120,0],[120,0],[120,120],[-120,120]],'#ffc27c');
      line(-108,0,108,0,6,ink);
    });
    for (let k=0;k<8;k++) at(0,0,k*Math.PI/4,()=>{
      poly([[78,-6],[91,-6],[91,6],[78,6]],'#71513873');
    });
  } else {
    for (let k=0;k<6;k++) at(0,0,k*Math.PI/3,()=>{
      line(88,0,123,31,5,'#9bb8ff80');
    });
  }
  ctx.restore();
  if (region===5) {
    const core = rock.gold ? ['#fff9b4','#ffac25'] : ['#f9ffff','#8ab2fc'];
    dot(0,0,radius,shade(0,-radius,0,radius,...core),'#ecf7ff',1.6);
    if (rock.phase!==undefined && !rock.gold) {
      const s=radius*.57;
      poly([[.28*s,-s],[-.55*s,.15*s],[-.03*s,.15*s],[-.28*s,s],[.63*s,-.23*s],[.09*s,-.23*s]],'#364885');
    }
  }
  if (near && (region>2 || active)) {
    if (active) dot(0,0,radius,null,ink,7);
    else if (region!==5) ctx.setLineDash([3,3]);
    dot(0,0,radius,null,active?mint:'#183957a8',active?4:1.4);
    ctx.setLineDash([]);
  }
}

function spinBadge(x,y,direction,size=1) {
  at(x,y,0,()=>{
    ctx.scale(direction*size,size);
    dot(0,0,13,'#57249a',white,2);
    arc(0,0,7,1.7,6,3,white);
    poly([[1,-3],[12,-3],[7,5]],white);
  });
}

function iceRail(rock,x,y) {
  const angle = Math.atan2(rock.slide, rock.slideX || 0) - (vertical ? Math.PI/2 : 0);
  at(x,y,angle,()=>{
    const d = 100*Math.hypot(rock.slide, rock.slideX || 0);
    line(0,0,d,0,12,'#09385b');
    line(0,0,d,0,6,'#82f1ff');
    dot(d,0,8,white,'#094366',2);
    poly([[d-2,-5],[d+5,0],[d-2,5]],'#155081');
  });
}

// Coils stretch a leg. A diamond and its wired shutter share a symbol.
// Three lit teeth on a flywheel signal a powered shortcut.
function machine(rock, r, near, active, sample) {
  const { power, pivot } = sample;
  const charge = (pivot.key || pivot.junction || pivot.rush) === rock ? power : 0;
  const live = charge === 3;
  const locked = rock.gate && !live && rock !== pivot;
  const face = rock.gate ? ['#fff4ae','#ffb41b'] : rock.reach < 1 ? ['#f1deff','#b68cff'] : rock.reach ? ['#c4fffa','#41decb']
    : rock.key ? ['#ffedb7','#ffac47'] : rock.rush ? ['#ecf6ff','#9ccaff'] : ['#fff3dc','#ebc396'];
  dot(0,0,r,locked ? '#20364b' : shade(0,-r,0,r,...face),ink,2);
  if (near || locked) {
    if (locked) ctx.setLineDash([4,4]);
    dot(0,0,r,null,locked ? '#ffbc60' : active ? mint : white,active ? 5 : 2);
    ctx.setLineDash([]);
  }
  const paint = locked ? '#ffcf70' : ink;
  if (rock.reach < 1) {
    for (const s of [-1,1]) {
      line(14*s,-8,6*s,0,4,ink);
      line(6*s,0,14*s,8,4,ink);
    }
  } else if (rock.reach > 1) {
    // Outward stops and a wound spring, opposite the purple pinch marks.
    for (const s of [-1,1]) {
      line(12*s,-7,19*s,0,3.5,ink);
      line(19*s,0,12*s,7,3.5,ink);
    }
    ctx.beginPath();
    for (const [x,y] of [[-11,0],[-7,-9],[-3,9],[2,-9],[6,9],[10,0]]) ctx.lineTo(x,y);
    path(null,ink,3.2);
  }
  if (rock.gear) {
    for (let i=0;i<8;i++) at(0,0,i*Math.PI/4,()=>line(15,0,20,0,5,ink));
    dot(0,0,15,null,ink,3);
  }
  if (rock.key || rock.gate==='key') {
    poly([[0,-12],[10,0],[0,12],[-10,0]],rock.key ? '#fff3bc' : null,paint,3);
    dot(0,0,3,paint);
  }
  if (rock.rush || rock.gate==='rush') {
    at(0,0,vertical ? -Math.PI/2 : 0,()=>{
      for (const a of [-5,4]) {
        line(a-4,-9,a+4,0,3.6,paint);
        line(a+4,0,a-4,9,3.6,paint);
      }
    });
  }
  if (locked) {
    line(-r*.7,r*.7,r*.7,-r*.7,6,ink);
    line(-r*.7,r*.7,r*.7,-r*.7,3,'#ff976b');
  }
  if ((rock.rush && rock === pivot) || rock.gate==='rush') {
    // Only the matching gate fills, even with another gate on screen.
    const lit = rock === pivot ? power : charge;
    for (let i=0; i<3; i++) {
      dot((i-1)*12,r-6,5,i<lit?mint:'#465468',ink,2);
      if (i<lit) dot((i-1)*12,r-6,2,white);
    }
  }
}

// One translucent fill for all cast shadows, then raised bases, then
// contact faces. A neighbour's shadow must never cross a landing circle.
function stones(pads, time, sample) {
  if (region===0) {
    ctx.beginPath();
    for (const {rock,x,y} of pads) {
      const r = rock.r*100+4;
      ctx.moveTo(x+2+r,y+10);
      ctx.arc(x+2,y+10,r,0,TAU);
    }
    path('#00234065');
    for (const {rock,x,y} of pads) {
      const r = rock.r*100;
      arc(x,y+5,r+8+2*Math.sin(time*2+rock.id),.36,2.63,1.8,'#c1ffff9e');
      arc(x,y+3,r+7-2*Math.sin(time*2+rock.id),3.36,4.65,1.6,'#b0fff980');
    }
  }
  for (const pad of pads) {
    const { rock, x, y, active } = pad;
    const region = skinOf(rock);
    const r = rock.r*100;
    if (region===6) {
      dot(x,y+6,r+3,'#613346',ink,2);
      dot(x,y+1,r+3,'#d7834e',ink,2);
    } else if (region>0) {
      at(x,y,0,()=>{ pad.hull = support(rock,r); });
    } else {
      if (active) {
        dot(x,y,r+8,mint);
        dot(x,y,r+4,ink);
      }
      dot(x,y+5,r+.6,rock.gold?'#ac6221':'#a77347','#143443b5',2);
      dot(x,y+2,r,rock.gold?'#ffad2d':'#d4a975');
    }
  }
  for (const pad of pads) stone(pad,sample);
}

function stone({rock, x, y, active, near, hull}, sample) {
  const r = rock.r*100;
  const gold = rock.gold;
  const region = skinOf(rock);
  if (region===6) at(x,y,0,()=>machine(rock,r,near,active,sample));
  else if (region>0) at(x,y,0,()=>shape(rock,r,near,active,sample.radius(rock)*100,hull));
  else {
    const face = gold ? ['#ffec8b','#ffb127'] : ['#fff5d3','#e7c693'];
    dot(x,y,r,shade(x-r,y-r,x+r*.4,y+r,...face));
    arc(x,y,r-1.6,3.06,5.84,2.3,'#fffbe3dc');
    for (let k=1;k<=12;k++) {
      const t = rock.id*4 + k*2.4;
      const d = r*(.47 + k*.033);
      dot(x + Math.cos(t)*d,y + Math.sin(t)*d,.6 + k%3*.34,'#865a3026');
    }
    if (near) dot(x,y,r,null,active?white:'#fff5bc',2.5);
  }
  if (rock.drift) at(x,y,vertical ? 0 : Math.PI/2,()=>{
    for (const a of [0,Math.PI]) for (const d of [13,18]) {
      arc(0,0,r+d,a-.37,a+.37,2.2,d===18?'#a0efff99':white);
    }
  });
  // Give a shortcut and its tempo badge separate space along the crossing.
  const pair = gold && rock.tempo;
  if (rock.tempo) at(x,y,0,()=>{
    if (pair) {
      ctx.translate(vertical ? 0 : .43*r, vertical ? -.43*r : 0);
      ctx.scale(r/46,r/46);
    }
    const fast = rock.tempo < 2;
    dot(0,0,pair ? 15 : 18,fast?'#c73532':'#215d9e',ink,2);
    for (const a of fast ? [-6,4] : [-2]) {
      line(a-3,-7,a+4,0,3,white);
      line(a+4,0,a-3,7,3,white);
    }
  });
  if (rock.crumble) at(x,y,0,()=>{
    const life = sample.pivot===rock ? sample.life : 1;
    for (const s of [-1,1]) {
      line(6*s,-r*.94*s,-2*s,-r*.55*s,4,'#5e262b');
      line(-2*s,-r*.55*s,4*s,-r*.32*s,3,'#5e262b');
      line(-2*s,-r*.55*s,-13*s,-r*.44*s,2,'#5e262b');
      if (life < 1) line(-13*s,-r*.44*s,(-13-13*(1-life))*s,-r*.17*s,3,'#5e262b');
    }
    dot(0,0,r+4,null,'#521e1f',7);
    const end = TAU*life-Math.PI/2;
    arc(0,0,r+4,-Math.PI/2,end,5,'#ff5826');
    arc(0,0,r+4,-Math.PI/2,end,2,'#fff2ad');
  });
  if (rock.fly && sample.pivot !== rock) at(x,y,(vertical ? 0 : Math.PI/2) + (rock.fly > 0 ? Math.PI : 0),()=>{
    // The arrow travels with the pad. A small contrail keeps it distinct
    // from permanent gold, even when the flight hasn't started.
    for (const s of [-1,1]) line(-r-18,8*s,-r-5,8*s,3,white);
    line(-r-24,0,-r-6,0,2,white);
    line(-10,0,4,0,4,'#7c3c10');
    poly([[1,-9],[13,0],[1,9]],'#7c3c10');
  });
  if (gold && !rock.gate && !rock.fly) at(x, y, vertical ? -Math.PI/2 : 0, () => {
    if (pair) {
      ctx.translate(-.38*r,0);
      ctx.scale(r/32,r/32);
    }
    const mark = '#814413';
    for (const p of [-6,2]) {
      line(p-2, -6, p+4, 0, 3, mark);
      line(p+4, 0, p-2, 6, 3, mark);
    }
  });
  if (!rock.next.length) {
    line(x-7, y-20, x-7, y+17, 3.5, ink);
    poly([[x-6,y-20],[x+17,y-13],[x-6,y-5]], '#ff5636', ink, 1.8);
    line(x-14, y+17, x+2, y+17, 3.5, ink);
  }
}

// Follow the unique shortest continuation, including Glyph's gold forks.
// As in plant(), the freed foot starts back at the previous pad centre.
function shortTurn(sample, dial) {
  // Endless has no finish costs. Only preview an unambiguous exit.
  const exits = dial.minimum == null ? dial.next
    : dial.next.filter(b => b.minimum + 1 === dial.minimum);
  if (exits.length !== 1) return 0;
  const incoming = sample.arcFor(dial, sample.pivotX, sample.level(sample.pivot));
  const outgoing = sample.arcFor(exits[0], dial.x, sample.level(dial));
  const bend = Math.sin(outgoing.bearing - (incoming.bearing + Math.PI));
  return outgoing.span && Math.abs(bend) > 1e-9 ? Math.sign(bend) : 0;
}

function dialEdge(sample, {rock, x, y, hull}, turn) {
  const side = shortTurn(sample, rock);
  if (!side) return;
  // Clip the bevel to the chosen wing. Keep the circular catch rim intact.
  at(x, y, 0, () => {
    const size = rock.r * 1.09;
    ctx.scale(size, size);
    const axis = rock.axis + turn;
    ctx.rotate(axis);
    ctx.beginPath();
    ctx.rect(-120, 0, 240, side * 120);
    ctx.clip();
    ctx.rotate(-axis);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#542d18';
    ctx.stroke(hull);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#e89a36';
    ctx.stroke(hull);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffe390';
    ctx.stroke(hull);
  });
}

function forecast(run, sample, x, y, turn) {
  const radius = 100*sample.reach;
  if (showGuide) {
    // Fade only the dotted circumference while panning past the frame edge.
    // The next target marks are visible immediately, even on the fastest run.
    if (closeView) {
      const edge = Math.min(x, w-x, y, h-y);
      ctx.globalAlpha = Math.min(1, Math.max(0, (edge-radius-6)/12));
    }
    ctx.setLineDash([2, 7]);
    arc(x, y, radius, 0, TAU, 2.2, '#ffffffa6');
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }
  for (const b of sample.next) {
    const { bearing, span } = sample.arcFor(b, sample.pivotX, sample.level(run.pivot));
    const target = bearing + turn;
    const endSpan = b === run.pivot.sweep ? Math.min(span,Math.asin(sample.bar)) : span;
    if (!span) continue;
    // Leave the shortcut chevrons and finish flag legible.
    const marked = b.gold || b.key || b.reach || b.rush;
    const gap = b.reach > 1 ? Math.min(.17,span*.55) : b.tempo ? .145 : marked ? Math.min(.11,span*.45) : b.next.length ? 0 : .24;
    for (const side of [-1, 1]) {
      const a = target + (side < 0 ? -span : gap);
      const z = target + (side < 0 ? -gap : endSpan);
      if (a >= z) continue;
      arc(x, y, radius, a, z, 5, '#61401677');
      arc(x, y, radius, a, z, 2.3, sample.hit === b ? mint : '#fff9d8');
    }
    // Both halves have a timing window. Only the reversing half gets an arrow.
    if (b.split) {
      const u=x+100*Math.cos(target), v=y+100*Math.sin(target);
      for (const side of [-1,1]) {
        const tx=u + 23*Math.cos(target) - side*21*Math.sin(target);
        const ty=v + 23*Math.sin(target) + side*21*Math.cos(target);
        if (side !== run.pivot.turn) spinBadge(tx,ty,side,.92);
        const middle = target+side*span/2;
        arc(x,y,100,middle-span*.2,middle+span*.2,7.5,'#633910');
        arc(x,y,100,middle-span*.2,middle+span*.2,4.5,'#ffdc58');
      }
    } else {
      if (sample.turnFor(b)!==run.pivot.turn) {
        spinBadge(x+(radius+23)*Math.cos(target),y+(radius+23)*Math.sin(target),b.turn);
      }
      if (!gap) {
        // Mark the middle 40% of the actual timing window.
        const centre = span*.4;
        arc(x, y, radius, target-centre, target+centre, 7.5, '#91591f');
        arc(x, y, radius, target-centre, target+centre, 4.5, '#ffcd4e');
      }
    }
    if (region>0) {
      for (const end of [target-span,target+endSpan]) {
        const u=x+radius*Math.cos(end), v=y+radius*Math.sin(end);
        dot(u,v,2.7,white,ink,1.15);
      }
    }
  }
}

function trail(dir, x, y, angle, radius) {
  for (let i=1; i<=9; i++) {
    const centre = angle - dir*(.09+(i-.5)*.061);
    arc(x, y, radius, centre-.0305, centre+.0305, 6-i*.5,
      'rgba(255,247,210,' + (1-i/10) + ')');
  }
  at(x, y, angle + dir*.235, () => {
    poly([[radius-5,-3*dir],[radius,6*dir],[radius+5,-3*dir]], white, '#153549bd', 1.2);
  });
}

// The two compass legs meet at a little self-levelling survey unit.
// Keep its face upright and let the visor track the moving red foot.
function surveyor(x, y, angle, flex, blink, face) {
  const lean = quiet.matches ? 0 : Math.cos(angle)*.085 + flex*.016;
  at(x, y, -angle+lean, () => {
    const box = (x, y, w, h, r, fill, outline, size) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      path(fill, outline, size);
    };
    ctx.scale(1 + flex*.009, 1 - flex*.016);
    line(-8, -11, -11-flex*.28, -19, 3, ink);
    dot(-11-flex*.28, -19, 3, face==='miss' ? '#ff7156' : mint, ink, 1.7);
    box(-15, -9, 34, 27, 9, '#10263a45');
    box(-19, -5, 38, 12, 4, '#bb7341', ink, 2);
    box(-16, -13, 32, 27, 8, '#e08a38', ink, 2.6);
    box(-15, -12, 30, 22, 7, shade(-6,-12,3,10,'#ffe798','#ffca56','#f39c32'));
    line(-9, -10, 4, -10, 2.4, '#fff4c4');
    box(-13, -7.5, 26, 16, 6, shade(0,-8,0,8,'#2e5361','#142938','#0e2232'));
    for (const side of [-1,1]) {
      const a = side*5.4 + Math.cos(angle)*1.7;
      if (face==='miss') {
        line(a-2, -2, a+2, 2, 2, '#ff907d');
        line(a-2, 2, a+2, -2, 2, '#ff907d');
      } else if (face==='hearts') {
        const cx = side*5.4 + Math.cos(angle)*.8;
        ctx.beginPath();
        ctx.moveTo(cx,4.7);
        ctx.bezierCurveTo(cx-9,-2.2,cx-2.3,-6.4,cx,-2.2);
        ctx.bezierCurveTo(cx+2.3,-6.4,cx+9,-2.2,cx,4.7);
        path('#ff7593','#ffcfcb',.8);
      } else if (face==='happy') {
        arc(a, 2.5, 2.8, Math.PI+.15, TAU-.15, 2.5, '#ffec96');
      } else if (blink) {
        line(a-2, .5, a+2, .5, 2, mint);
      } else {
        const top = Math.sin(angle)*1.5;
        line(a, top-1.6, a, top+2.1, 3.75, mint);
      }
    }
  });
}

function ease(t) {
  t = Math.max(0, Math.min(1,t));
  return t*t*(3-2*t);
}

// Load the hinge as the foot nears a catch, then compress and rebound.
// Only the elbow moves. Neither endpoint nor the landing window changes.
function hinge(run, sample, impact, fallTime, streak) {
  if (quiet.matches) return 0;
  const miss = run.mode === 'miss';
  const age = miss ? fallTime : impact;
  if (age < .21) {
    if (!miss && !run.previous) return 6*(1-ease(age/.14)); // Seat the starting pin.
    const peak = miss ? 10 : run.contact.edge ? 9 : 7+Math.min(streak,5)*.5;
    if (age < .06) return 2 + (peak-2)*ease(age/.06);
    if (age < .145) return peak - (peak+1.8)*ease((age-.06)/.085);
    return -1.8*(1-ease((age-.145)/.065));
  }
  if (run.mode !== 'swing') return 0;
  let gap = .25;
  for (const pad of sample.next) {
    if (!sample.blocked(pad)) gap = Math.min(gap,sample.gap(pad));
  }
  return 2*(1-ease(gap/.25));
}

// Wind the hinge towards the planted foot, kick out and settle. Moving
// only the joint keeps both feet on the actual orbit even during release.
function springKick(age) {
  if (quiet.matches || age >= .21) return 0;
  if (age < .055) return -21 - 5*ease(age/.055);
  if (age < .145) return -26 + 32*ease((age-.055)/.09);
  return 6*(1-ease((age-.145)/.065));
}

function compass(x, y, angle, side, hot, flex, blink, face, length = 100, kick = 0) {
  const half = length/2 + kick;
  const elbow = (35-flex)*side;
  at(x, y, angle, () => {
    line(1, 4, half, elbow+4, 12, '#01304b44');
    line(half, elbow+4, length, 4, 12, '#01304b44');
    for (const end of [0,length]) {
      const a = Math.atan2(elbow, half-end);
      at(end, 0, a, () => {
        const extra = Math.hypot(half-end,elbow)-Math.hypot(50,elbow);
        line(0, 0, 53+extra, 0, 12, ink);
        line(7, 0, 26+extra, 0, 7, '#ccdde1');
        if (length > 100 && !end) {
          // The sleeve slides over a fixed piston. The coil opens with it.
          const span = 21+extra;
          ctx.beginPath();
          for (let i=0;i<=8;i++) ctx.lineTo(14 + span*i/8, i%2 ? -6 : 6);
          path(null,ink,6);
          path(null,'#51ebce',3);
        }
        ctx.translate(extra,0);
        poly([[21,-5],[59,-7],[59,7],[21,5]],
          shade(0,-7,0,7,'#ffef98','#edb447','#a95d22'), ink, 2.4);
        line(24, -2, 46, -3, 2.2, '#fff6b4');
        line(26,-4,26,4,2, '#96552b');
        dot(37, 0, 3.6, ink);
        dot(37, 0, 1.7, '#ffeb9b');
      });
    }
    surveyor(half, elbow, angle, flex, blink, face);
    // Light the seated pin from the same side as the upright visor.
    at(0,0,-angle,()=>{
      dot(1.5,3,14,'#10263a47');
      dot(0,0,13,shade(-5,-12,5,13,'#fff1ad','#ffca57','#d6772c'),ink,3);
    });
    dot(0, 0, 7.6, ink);
    dot(0, 0, 3, '#ffe699');
    dot(length, 0, hot ? 13 : 11.5, '#ff4837', hot ? ink : '#132939', 3.7);
    dot(length, 0, hot ? 12 : 10.5, '#ff4837', white, 2.7);
    dot(length, 0, 3.2, '#fff9ed');
  });
}

function landing(x, y, r, age, { perfect, edge }, clear) {
  const f = Math.min(1, age/(clear ? .82 : .38));
  const reach = quiet.matches ? .2 : 1-(1-f)**3;
  const bright = perfect || clear;
  const radius = r + 3 + reach*(bright ? 29 : 16);
  dot(x, y, radius, null, bright ? '#ffe778' : edge ? '#ff9e63' : mint, 6*(1-f));
  if (quiet.matches) return;
  const bloom = (.48+.64*ease(f/.16))*(1-f);
  const count = bright ? 8 : 5;
  for (let j = 0; j < count; j++) {
    const angle = .32 + j*TAU/count + (j%2 ? -.12 : .12)*reach;
    const d = radius + reach*(j%2 ? 5 : 12);
    const u = x+Math.cos(angle)*d, v = y+Math.sin(angle)*d;
    if (bright) {
      const s = bloom*(j%2 ? 6 : 12);
      poly([[u,v-s],[u+s*.28,v-s*.24],[u+s*.76,v],[u+s*.28,v+s*.24],
        [u,v+s],[u-s*.28,v+s*.24],[u-s*.76,v],[u-s*.28,v-s*.24]], white, '#ffb434', 2*(1-f));
    } else if (edge) {
      line(u, v, u+Math.cos(angle)*9*(1-f), v+Math.sin(angle)*9*(1-f), 3*(1-f), '#ffdd96');
    } else {
      dot(u,v,bloom*3.8,mint,'#154e5b',bloom*1.4);
    }
  }
}

// Three brass catches close on the pin, including the first step of a retry.
function latch(x, y, age, color) {
  const f = ease(age/.17);
  const r = 14 + 9*(1-f);
  for (let j=0; j<3; j++) {
    const a = j*TAU/3 + .36*f;
    arc(x,y,r,a,a+1.15,4*(1-f),ink);
    arc(x,y,r,a,a+1.15,2*(1-f),color);
  }
}

// Keep the count close to the planted pin, behind the moving compass.
function stamp(x, y, age, streak, below) {
  const f = age/.46;
  const boost = Math.min(streak-1, 5);
  ctx.save();
  if (!quiet.matches) {
    ctx.globalAlpha = Math.min(1, (1-f)*4);
    y += (below ? 1 : -1)*10*(1-(1-f)**3);
  }
  if (streak >= 2) {
    const label = '×' + streak;
    const pop = quiet.matches ? 1 : .86 + .22*ease(f/.17) - .08*ease((f-.17)/.24);
    ctx.font = 'italic 900 ' + (19+boost*.6)*pop + 'px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = ink;
    ctx.fillStyle = '#ffe374';
    const baseline = y + (below ? 33 : -19);
    ctx.strokeText(label, x, baseline);
    ctx.fillText(label, x, baseline);
  }
  ctx.restore();
}

// Copy the last world positions of only those pads that just left play.
// The released pin and any bypassed branch lose their catch graphics now.
const fadeTime = .21;
const recoilHold = .20, recoilTime = recoilHold + .18;
export function departure(run, shown, next) {
  const wake = (run.wake || []).filter(p => next.elapsed-p.time < (p.push == null ? fadeTime : recoilTime));
  for (const rock of [run.pivot, ...run.pivot.ahead]) {
    if (rock.id===next.pivot.id || next.pivot.ahead.has(rock)) continue;
    if (rock === run.pivot.flyTo && shown.departed > 0) continue;
    const source = rock === run.pivot;
    wake.push({ x:source ? shown.pivotX : rock.x, y:shown.level(rock), r:shown.radius(rock), time:next.elapsed,
      push:source ? shown.heading + Math.PI : null, rock });
  }
  return wake;
}

// Only the pad just pushed off recoils. Move its spent shell and
// fragments together along the reverse of the actual planted stride.
function recoil(p, x, y, age, turn) {
  if (quiet.matches || age >= recoilTime) return;
  // Fast kick, a three-unit settle, then a separate fade. Keep the socket
  // visible through the push instead of scattering the shell on frame one.
  const kick = 1-(1-Math.min(1,age/.095))**3;
  const fade = ease((age-recoilHold)/(recoilTime-recoilHold));
  const d = 40*kick - 3*ease((age-.095)/.08), angle = p.push + turn;
  x += d*Math.cos(angle);
  y += d*Math.sin(angle);
  at(x,y,0,()=>{
    const r = 100*p.r*(1-.1*kick-.3*fade);
    const skin = skinOf(p.rock);
    ctx.globalAlpha = .9*(1-fade);
    if (skin>0 && skin<6) support(p.rock,r);
    dot(0,0,r*.95,skin>0 && skin<6 ? faceColors(p.rock)[1] : '#daaa6b',ink,2);
    dot(0,0,r*.81,null,'#ffffff66',2);
    dot(0,1,r*.22,'#16304388','#ffdf9955',2);
    dot(0,0,r*.11,'#16283d99');
  });
  const dust = age-(recoilTime-fadeTime);
  if (dust > 0) dissolve(x,y,p.r*80,dust,.52*ease(dust/.06));
}

function dissolve(x,y,r,age,strength=1) {
  // Even stationary fragments sweep past the player during the landing pan.
  if (quiet.matches || age>=fadeTime) return;
  const motion = age/fadeTime;
  const color = ['#ffe2b5','#aa8276','#f6fbff','#b8faff','#f5ce8d','#bcd3ff','#ffd583'][region];
  ctx.save();
  ctx.globalAlpha = .8*(1-motion)*strength;
  const mist = region===2 || region===5;
  for (let i=0;i<7;i++) {
    const t = i*TAU/7+.15;
    const distance = r*(.63 + motion*(mist ? .52 : .33));
    const size = r*(i%2 ? .32 : .45)*(1-motion*.72);
    const u = x+Math.cos(t)*distance;
    const v = y+Math.sin(t)*distance+motion*(mist ? -11 : 14);
    if (mist) dot(u,v,size,color);
    else at(u,v,t+motion,()=>{
      poly([[-size,-size*.52],[0,-size],[size,size*.4],[-size*.6,size]],color);
    });
  }
  ctx.restore();
}

function splash(x, y, time) {
  const f = Math.min(1, time * 1.9);
  if (!quiet.matches && f < 1) {
    const rim = ['#d6ffff', '#ffcb42', '#dddaff', '#8ffff8', '#e3cc99', '#ccccff','#ffad6c'][region];
    const out = 1-(1-f)**2;
    dot(x, y, 17+out*39, null, rim, 4*(1-f));
    for (let j = 0; j < 12; j++) {
      const d = (26+5*(j%4))*out + 11;
      const u = x + Math.cos(j*2.4)*d;
      const v = y + Math.sin(j*2.4)*d - Math.sin(f*Math.PI)*(11+4*(j%3)) + 14*f*f;
      if (region===1) line(u, v, u+4*(1-f), v-10*(1-f), 4*(1-f), j%2 ? '#ff863f' : rim);
      else if (region===2) dot(u, v, 10*(1-f), '#ebf6ffba');
      else dot(u,v,(3+j%3)*(1-f), j%3 ? rim : white);
    }
  }
  const bump = quiet.matches ? 0 : 3*Math.sin(Math.PI*ease(time/.16));
  dot(x,y,17+bump,ink,ink,2);
  dot(x, y, 16+bump, '#bf372a', white, 2);
  line(x-6,y-6,x+6,y+6,3.5,white);
  line(x-6,y+6,x+6,y-6,3.5,white);
}

// Frame the next two choices at rest. No clamps to a newly selected lane
// mid-flight: the view must start at the exact location last drawn.
function focus(a) {
  let centre = a.track ?? (a.y + (a.slide || 0)*.55);
  if (!closeView) return centre;
  const half = (vertical ? w : h)/200;
  function include(b) {
    const room = half - b.r - .11;
    centre = Math.max(b.y-room, Math.min(b.y+room, centre));
  }
  for (const b of a.next) for (const c of b.next) include(c);
  centre = Math.max(a.y-.30, Math.min(a.y+.30, centre));
  if (a.slide) centre = a.y + a.slide*.55;
  for (const b of a.next) include(b);
  return centre;
}

let view, launch;
function follow(run, age) {
  const { pivot, previous, period } = run;
  // Centre the rail, not its starting point. A backward glide must
  // leave space for the red tip even on a second sweep.
  const x = pivot.x + (pivot.slideX || 0)*.5;
  const y = focus(pivot) + (run.engaged && pivot.shift || 0);
  if (!previous || !view) {
    launch = null;
    return view = { pivot, x, y, vx: 0, vy: 0 };
  }
  if (view.pivot !== pivot) launch = view;
  // A time-based Hermite pan carries position AND velocity through quick
  // replants. It settles exactly at the new centre without overshoot.
  const duration = Math.min(.38, .235*period);
  if (!launch || age >= duration) return view = { pivot, x, y, vx: 0, vy: 0 };
  const u = age/duration, v = 1-u;
  const blend = u*u*(3-2*u), carry = duration*u*v*v;
  const rate = 6*u*v/duration, decay = v*(1-3*u);
  const dx = x-launch.x, dy = y-launch.y;
  return view = {
    pivot,
    x: launch.x + blend*dx + carry*launch.vx,
    y: launch.y + blend*dy + carry*launch.vy,
    vx: rate*dx + decay*launch.vx,
    vy: rate*dy + decay*launch.vy,
  };
}

// Ease just the painted hinge and feet from the exact contact point.
// Finish before the next landing window. pose() remains the input judge.
function seat(run, sample) {
  const { pivot, age, contact } = run;
  const duration = run.period < 2.25 ? .175 : .22;
  if (!contact || age >= duration || sample.hit || sample.reach > 1 || run.previous.reach > 1) return sample;
  const u = age/duration, offset = (1-u)**2*(1+2*u);
  const x = sample.pivotX + (contact.x-pivot.x)*offset;
  const y = sample.level(pivot) + contact.dy*offset;
  const length = sample.reach + ((run.previous.reach || 1)-sample.reach)*offset;
  const tip = { x: x + length*Math.cos(sample.heading), y: y + length*Math.sin(sample.heading) };
  return { ...sample, x, y, tip, length };
}

export function draw(run, pose, time, fallTime, streak) {
  const sample = seat(run, pose);
  const { pivot, previous, age, mode } = run;
  const { x: cx, y: cy } = follow(run, age + fallTime);
  const turn = vertical ? -Math.PI/2 : 0;
  // Keep the camera steady as the drifting pin and free foot move together.
  const cross = a => 100*((a.drift || a.slide || a.shift || a.fly ? sample.level(a) : a.y)-cy);
  const along = a => 100*((a === pivot ? sample.pivotX : a.x)-cx);
  // Pull back over several strides before the first possible spring.
  // Use the continuous camera position, including during a landing pan.
  let inset = run.course.region===6 ? 174 : 145;
  if (run.course.endless) {
    const wide = Math.min(1, Math.max(0, (cx-25)/6));
    const zoom = scale*(1-.16*wide);
    ctx.setTransform(zoom,0,0,zoom,0,0);
    w = canvas.width/zoom;
    h = canvas.height/zoom;
    inset += 29*wide;
  }
  const sx = a => vertical ? w/2 + cross(a) : inset + along(a);
  const sy = a => vertical ? h-inset - along(a) : h/2 + cross(a);
  const x = sx(sample), y = sy(sample), angle = sample.heading + turn;
  const now = quiet.matches ? 0 : time;
  // Reduced motion keeps only the essential, continuous follow. No parallax.
  const scroll = quiet.matches ? 0 : 100;
  landscape(run.course.region, now, scroll*(vertical?cy:cx), scroll*(vertical?-cx:cy));
  for (const p of run.wake || []) {
    const since = run.elapsed+age+fallTime-p.time;
    if (p.push != null) recoil(p,sx(p),sy(p),since,turn);
    else dissolve(sx(p),sy(p),p.r*100,since);
  }
  if (region===3 || run.course.endless) {
    for (const a of [pivot,...pivot.ahead]) {
      if (!a.slide && !a.slideX) continue;
      const track = { x:a.x, y:a.y };
      iceRail(a,sx(track),sy(track));
    }
  }
  if (region===6 || run.course.endless) {
    const gate = pivot.rush || pivot.junction;
    if (gate?.gate === 'rush' && sample.power === 3 && mode === 'swing') {
      const pulse = quiet.matches ? 0 : .5 - .5*Math.cos(now*6);
      dot(sx(gate),sy(gate),gate.r*100+8+4*pulse,null,mint,3+pulse);
    }
    for (const pad of [pivot, ...pivot.ahead]) {
      if (!pad.key) continue;
      if (pad.gear) {
        // Small toothed runners preview the bank's lateral travel.
        for (const b of pad.gear) at(sx(b),sy(b),vertical?0:Math.PI/2,()=>{
          const d = (b.y+b.shift-sample.level(b))*100;
          if (Math.abs(d)<1) return;
          line(0,0,d,0,8,ink);
          line(0,0,d,0,3,'#ffe090');
          for (let t=0;t<Math.abs(d);t+=8) line(Math.sign(d)*t,-4,Math.sign(d)*t,4,2,'#ffe090');
          dot(d,0,5,'#ffe090',ink,2);
        });
      }
      const gate = pad.key;
      line(sx(pad),sy(pad),sx(gate),sy(gate),6,ink);
      if (pivot !== pad) ctx.setLineDash([5,6]);
      line(sx(pad),sy(pad),sx(gate),sy(gate),3,pivot===pad ? mint : '#ffc866');
      ctx.setLineDash([]);
    }
  }
  // Even the brightest plant effects go underneath every upcoming pad.
  const impact = mode !== 'clear' && run.period < 2.25 ? age*1.42 : age;
  if (previous && mode !== 'miss' && impact < (mode === 'clear' ? .82 : .38)) {
    landing(sx(pivot), sy(pivot), pivot.r*100, impact, run.contact, mode === 'clear');
  }
  const pads = [];
  for (const rock of pivot.ahead) {
    if (rock === pivot.flyTo && sample.departed > 0) {
      dissolve(sx(rock),sy(rock),rock.r*100,sample.departed);
      continue;
    }
    const u = sx(rock), v = sy(rock);
    // Let the canvas clip partial pads. Include the shadow and outer drift curls.
    const extent = rock.r*142 + 20;
    if (u < -extent || u > w+extent || v < -extent || v > h+extent) continue;
    pads.push({rock, x:u, y:v, active:mode === 'swing' && sample.hit === rock, near:sample.next.includes(rock)});
  }
  pads.push({rock:pivot, x:sx(pivot), y:sy(pivot)});
  if (run.breakAt) sample.life = Math.max(0,1-age/run.breakAt);
  stones(pads,now,sample);
  // A tap on the striped side of a skip is unsafe. Merely swinging past is safe.
  if (pivot.sweep && mode !== 'clear') {
    const b = pivot.sweep, r = sample.radius(b)*100;
    at(sx(b),sy(b),turn,()=>{
      const d = sample.bar*100;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0,0,r,0,TAU);
      ctx.clip();
      ctx.fillStyle = '#b01237ce';
      ctx.fillRect(-r,d,2*r,r);
      ctx.restore();
      line(-29,d+4,29,d+4,11,ink);
      line(-29,d+4,29,d+4,7,'#ec3653');
      for (let i=-24;i<=24;i+=12) line(i-2,d+6,i+2,d+2,3,white);
    });
  }
  if (mode === 'swing') {
    if (region===4 || run.course.endless) {
      for (const pad of pads) if (pad.near && pad.rock.split) dialEdge(sample, pad, turn);
    }
    forecast(run, sample, sx(pivot), sy(pivot), turn);
    trail(pivot.turn, x, y, angle, 100*(sample.length || sample.reach));
  }
  const side = run.hops%2 ? 1 : -1;
  if (!quiet.matches && mode !== 'miss' && impact < .17) {
    latch(x,y,impact,!previous || streak ? '#ffd36b' : run.contact.edge ? '#ffa267' : mint);
  }
  if (streak >= 2 && impact < .46) {
    // Pick the side opposite the arriving elbow once, so the label never flips mid-swing.
    const below = !vertical && Math.sin(run.angle + side*Math.atan2(35, 50)) < 0;
    stamp(sx(pivot), sy(pivot), impact, streak, below);
  }
  const flex = hinge(run, sample, impact, fallTime, streak);
  const blink = now%3.3 > 3.17 || (run.contact?.edge && impact < .16);
  const face = mode==='miss' ? 'miss' : streak === 10 ? 'hearts' : mode==='clear' ||
    (run.contact?.perfect && impact < .29) ? 'happy' : '';
  const kick = sample.reach > 1 ? springKick(age+fallTime) : 0;
  compass(x, y, angle, side, !!sample.hit && mode==='swing', flex, blink, face, 100*(sample.length || sample.reach), kick);
  if (mode === 'miss') {
    if (run.near) {
      const u = sx(run.near), v = sy(run.near);
      const a = Math.atan2(sy(sample.tip)-v, sx(sample.tip)-u);
      arc(u, v, sample.radius(run.near)*100, a-.85, a+.85, 6, '#8f372b');
      arc(u, v, sample.radius(run.near)*100, a-.85, a+.85, 3, '#ff8660');
    }
    splash(sx(sample.tip), sy(sample.tip), fallTime);
  }
}

// Four Cove stones, varied only in the menu. Every stride stays exactly
// one compass span, including the seam between the last and first stones.
export const menuDuration = 8.8;
const touchdown = .88;
const cove = courses.find(c => c.name === 'Cove').first;
const pathStones = [cove, ...cove.ahead].slice(0,4).map((rock,i) => ({
  ...rock, r:[.43,.26,.47,.31][i], height:[8,-11,5,-7][i]
}));
const stoneAt = i => pathStones[wrap(i,4)];
let rowWidth = 0;
pathStones.forEach((rock,i) => {
  rock.slope = Math.asin((stoneAt(i+1).height-rock.height)/100);
  rock.width = 100*Math.cos(rock.slope);
  rock.left = rowWidth;
  rowWidth += rock.width;
});
const leftAt = i => Math.floor(i/4)*rowWidth + stoneAt(i).left;

export function drawMenu(time) {
  const phase = time * TAU / menuDuration;
  const beat = time * 4 / menuDuration + .06, step = Math.floor(beat), t = beat - step;
  const side = step % 2 ? -1 : 1;
  const swing = Math.min(1, t / touchdown);
  const travel = swing*swing*(3-2*swing);
  const prev = stoneAt(step-1), cur = stoneAt(step);
  const zoom = Math.min(w/264, h/510);
  const x = (prev.width*(1-travel) - cur.width*travel)/2;
  // Slide the stones downstream between the banks. Rotate their positions
  // and the stride together, leaving the shadows and surveyor upright.
  // Leave breathing room below the wide title on phones.
  const fall = Math.min(h*.75, Math.max(w,h)*.46);
  const heading = -Math.atan2(fall, w);
  const dx = Math.cos(heading), dy = Math.sin(heading);
  const angle = heading + Math.PI + prev.slope + travel*(Math.PI + cur.slope - prev.slope);

  landscape(0, phase*3/1.3, 15*Math.sin(phase), 0);
  // Sheltered water along the banks, clear in the middle for the sweep.
  for (const end of [0,1]) at(w*end, h*end, end*Math.PI, () => {
    ctx.scale(Math.min(w*.48,h*.65), h*.38);
    for (const [size,fill] of [[1.1,'#67f9db21'],[.94,'#61f6ca48'],
      [.78+.02*Math.sin(phase*2+end),'#aaf6de9c'],[.74,'#ffeba9'],[.61,'#48b589'],[.53,'#137675']]) {
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(size,0);
      ctx.bezierCurveTo(.81*size,.08*size,.93*size,.43*size,.49*size,.48*size);
      ctx.bezierCurveTo(.23*size,.5*size,.29*size,.89*size,0,size);
      path(fill);
    }
  });
  at(w/2,h*.535,0,()=>{
    ctx.scale(zoom, zoom);
    const count = Math.ceil(Math.hypot(w,h)/(2*zoom*90))+2;
    const pads = [];
    for (let i=step-count;i<=step+count;i++) {
      const rock = stoneAt(i);
      const along = x+leftAt(i)-leftAt(step);
      pads.push({rock, x:along*dx-rock.height*dy, y:along*dy+rock.height*dx});
    }
    stones(pads,phase*2);
    const pivot = pads[count];
    const contact = wrap(t-touchdown,1);
    if (contact < .32) {
      const a = contact/.32;
      const hit = t >= touchdown ? pads[count+1] : pivot;
      ctx.globalAlpha = .65*(1-a);
      dot(hit.x, hit.y, hit.rock.r*100+7+22*a, null, mint, 2);
      ctx.globalAlpha = 1;
    }
    const flex = contact < .11 ? 5*Math.sin(Math.PI*contact/.11) : 0;
    compass(pivot.x, pivot.y, angle, side, false, flex, t>.34 && t<.38,
      t>=touchdown || t<.08 ? 'happy' : '');
  });
}
