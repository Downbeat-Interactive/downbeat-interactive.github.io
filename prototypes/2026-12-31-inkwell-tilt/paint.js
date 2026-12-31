import { W, H, FULL } from './fluid.js';

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const tau = Math.PI * 2;
const colors = ['#006cba', '#df4123'], pale = ['#acd9ee', '#ffc0a1'];
const paper = '#fff9ed';

function circle(x, y, r, color, stroke = 0) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  if (stroke) {
    ctx.lineWidth = stroke;
    ctx.strokeStyle = color;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}
function line(x, y, u, v, width, color) {
  if (x === u && y === v) return circle(x, y, width/2, color);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function wash(x, y, u, v, ...stops) {
  const g = ctx.createLinearGradient(x, y, u, v);
  stops.forEach((c, i) => g.addColorStop(i/(stops.length - 1), c));
  return g;
}

const plate = document.createElement('canvas');
plate.width = canvas.width;
plate.height = canvas.height;
const basin = new Path2D();
basin.roundRect(0, 0, W, H, 30);
ctx.scale(2, 2);
ctx.translate(22, 22);
ctx.lineCap = ctx.lineJoin = 'round';

// Cache the stationary ceramic relief once for each layout.
export function glaze(ribs) {
  ctx.beginPath();
  ctx.roundRect(-22, -22, W+44, H+44, 52);
  ctx.fillStyle = wash(0, -22, 84, H+22, '#fffef9', '#eeeadd', '#d7d5c7');
  ctx.fill();
  ctx.strokeStyle = '#fffdf6';
  ctx.lineWidth = 4;
  ctx.stroke(basin);
  ctx.fillStyle = wash(0, 0, W, H, '#e8e4d5', '#f5f0e2', '#f0ecde');
  ctx.fill(basin);
  ctx.save();
  ctx.clip(basin);
  ctx.shadowColor = '#4b534674';
  ctx.shadowBlur = 21;
  ctx.shadowOffsetY = 10;
  ctx.strokeStyle = '#a7aa9e';
  ctx.lineWidth = 5;
  ctx.stroke(basin);
  ctx.shadowColor = 'transparent';
  let seed = 531;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 1800; i++) circle(rand()*W, rand()*H, .25 + rand()*.75, '#76644d16');
  for (const [x,y,u,v,r] of ribs) {
    ctx.shadowColor = '#655b4748';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 7;
    line(x, y+4, u, v+4, r*2+1, '#a3a497');
    ctx.shadowColor = 'transparent';
    line(x, y+1.5, u, v+1.5, r*2, '#cbcbbd');
    line(x, y-1, u, v-1, r*2, '#fffef9');
    line(x, y, u, v, r*2-4, wash(x-r, y-r, u+r, v+r, '#fffcf2', '#ede9db'));
  }
  ctx.restore();
  plate.getContext('2d').drawImage(canvas, 0, 0);
}

function mark(i, x, y, color) {
  if (i === 0) return circle(x, y, 11, color, 4);
  ctx.beginPath();
  ctx.moveTo(x, y-14);
  ctx.lineTo(x+13, y);
  ctx.lineTo(x, y+14);
  ctx.lineTo(x-13, y);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
}

function well({ x, y, fill, pulse, bounce }, i) {
  const tint = colors[i], f = fill / FULL;
  circle(x, y+1.4, 50, '#fffef8');
  circle(x, y, 49, '#a5a598');
  circle(x, y, 47, tint);
  circle(x, y, 43, paper);
  circle(x, y, 40, pale[i]);
  ctx.save();
  ctx.clip();
  if (fill) {
    ctx.fillStyle = tint;
    ctx.fillRect(x-41, y+40-80*f, 82, 82);
  }
  for (let d = -80; d < 80; d += 6) line(x+d-40, y-40, x+d+40, y+40, 1, '#101b351c');
  ctx.restore();
  if (pulse) circle(x, y, 49 + (1-pulse/.55)*11, tint + '76', pulse*8);
  if (bounce > .35 && f < 1) {
    circle(x, y, 20, '#30383c');
    line(x-7, y-7, x+7, y+7, 4, paper);
    line(x+7, y-7, x-7, y+7, 4, paper);
  } else if (f === 1) {
    line(x-14, y, x-4, y+10, 6, paper);
    line(x-4, y+10, x+15, y-11, 6, paper);
  } else {
    circle(x, y, 20, paper);
    mark(i, x, y, tint);
  }
}

// Add a soft density kernel per drop. A shared contour joins neighbours;
// its slope gives each moving pool a thin, wet highlight on the lit edge.
const liquid = document.createElement('canvas');
liquid.width = W;
liquid.height = H;
const layer = liquid.getContext('2d');
const pixels = layer.createImageData(W, H);
const field = new Float32Array(W*H);
const rgb = [[2, 118, 205], [246, 77, 36]];
function paintInk(ink) {
  const data = pixels.data;
  data.fill(0);
  for (let dye = 0; dye < 2; dye++) {
    field.fill(0);
    let left = W, right = 0, top = H, bottom = 0;
    for (const p of ink) {
      if (p.dye !== dye) continue;
      const x0 = Math.max(0, Math.floor(p.x)-13), x1 = Math.min(W, Math.ceil(p.x)+13);
      const y0 = Math.max(0, Math.floor(p.y)-13), y1 = Math.min(H, Math.ceil(p.y)+13);
      left = Math.min(left, x0); right = Math.max(right, x1);
      top = Math.min(top, y0); bottom = Math.max(bottom, y1);
      for (let y = y0; y < y1; y++) {
        const yy = (y-p.y)**2;
        for (let x = x0; x < x1; x++) {
          const k = 1 - ((x-p.x)**2 + yy)/169;
          if (k > 0) field[y*W+x] += k*k;
        }
      }
    }
    const [r,g,b] = rgb[dye];
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const n = y*W+x, f = field[n];
        if (f < .43) continue;
        const slope = x && y && x < W-1 && y < H-1
          ? field[n+W] - field[n-W] + .6*(field[n+1] - field[n-1]) : 0;
        const shine = Math.max(0, slope-.19)*370;
        const value = .76 + Math.min(.31, (f-.43)*.32) + .1*slope;
        data[4*n] = r*value + shine;
        data[4*n+1] = g*value + shine;
        data[4*n+2] = b*value + shine;
        data[4*n+3] = (f-.43)*1080;
      }
    }
  }
  layer.putImageData(pixels, 0, 0);
  ctx.drawImage(liquid, 0, 0);
}

export function draw(tray) {
  ctx.drawImage(plate, -22, -22, W+44, H+44);
  ctx.save();
  ctx.clip(basin);
  tray.wells.forEach(well);
  paintInk(tray.ink);
  if (!tray.dx && !tray.dy) {
    tray.drops.forEach(([x, y], i) => mark(i, x, y, paper));
  }
  ctx.restore();
}
