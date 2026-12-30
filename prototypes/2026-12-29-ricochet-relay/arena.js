// The same convex faces drive the rim, the aim guide and collision. Swap the
// cut dimensions with the playfield in landscape, just like the ball and bars.
export function makeCourt(level, width, height) {
  if (!level) return null;
  let [x, y] = level === 1 ? [82, 108] : [180, 120];
  if (width > height) [x, y] = [y, x];
  const w = width, h = height;
  const vertices = [[x, 0], [w - x, 0], [w, y], [w, h - y],
    [w - x, h], [x, h], [0, h - y], [0, y]];
  const edges = [];
  for (let i = 0; i < vertices.length; i++) {
    const [x, y] = vertices[i], [endX, endY] = vertices[(i + 1) % vertices.length];
    const dx = endX - x, dy = endY - y, length = Math.hypot(dx, dy);
    if (!length) continue; // Two pairs of vertices coincide at the pointed ends.
    const nx = -dy / length, ny = dx / length;
    edges.push({ x, y, nx, ny, offset: x * nx + y * ny, length, angle: Math.atan2(dy, dx) });
  }
  return { level, edges, w, h };
}

export function clearance(shape, p, slopesOnly = false) {
  let min = Infinity;
  for (const e of shape.edges) {
    if (slopesOnly && (!e.nx || !e.ny)) continue;
    min = Math.min(min, p.x * e.nx + p.y * e.ny - e.offset);
  }
  return min;
}

// Clip only the ends, preserving the chosen angle. A stroke through an
// inactive corner must never leave an invisible reflector behind the rim.
export function trim(shape, line) {
  if (!shape || !line) return line;
  let low = -line.half, high = line.half;
  for (const e of shape.edges) {
    const gap = line.x * e.nx + line.y * e.ny - e.offset;
    const rate = line.vx * e.nx + line.vy * e.ny;
    if (rate > 1e-9) low = Math.max(low, -gap / rate);
    else if (rate < -1e-9) high = Math.min(high, -gap / rate);
    else if (gap < 0) return null;
  }
  if (high - low < 2) return null;
  if (low === -line.half && high === line.half) return line;
  const mid = (high + low) / 2;
  return { ...line, x: line.x + mid * line.vx, y: line.y + mid * line.vy, half: (high - low) / 2 };
}

// Sweep against each plane inset by the ball radius. Spend the remainder of
// the step after a bounce. Simultaneous corner hits reverse both components,
// avoiding face-order bias and a second zero-distance hit on the other face.
export function rebound(shape, p, step, radius, onBank) {
  let hit = false;
  for (let pass = 0; step > 0 && pass < 4; pass++) {
    let face, corner = false, first = step;
    for (const e of shape.edges) {
      const rate = p.vx * e.nx + p.vy * e.ny;
      if (rate >= -1e-10) continue;
      const gap = p.x * e.nx + p.y * e.ny - e.offset - radius;
      if (gap > -rate * first + 1e-9) continue;
      const t = Math.max(0, -gap / rate);
      if (face && Math.abs(t - first) < 1e-7) corner = true;
      else if (t <= first) { first = t; face = e; corner = false; }
    }
    p.x += p.vx * first;
    p.y += p.vy * first;
    if (!face) break;
    onBank?.(p); // Exact contact, before spending the reflected part of the step.
    if (corner) {
      p.vx *= -1;
      p.vy *= -1;
    } else {
      const dot = p.vx * face.nx + p.vy * face.ny;
      p.vx -= 2 * dot * face.nx;
      p.vy -= 2 * dot * face.ny;
    }
    hit = true;
    step -= first;
  }
  return hit;
}

// Dashed insets are proposals. Only a solid bank can reflect a shot.
export function paintRails(ctx, shape, preview, phase, pressure) {
  const { edges, w, h } = shape;
  ctx.save();
  ctx.beginPath();
  for (const e of edges) ctx.lineTo(e.x, e.y);
  ctx.closePath();
  ctx.rect(0, 0, w, h);
  ctx.fillStyle = preview ? '#100e3538' : '#100f30ed';
  ctx.fill('evenodd');
  const rim = pressure > .35 ? '#ff99c7' : '#b5acff';
  for (const e of edges) {
    const slope = e.nx && e.ny;
    if (!slope && preview) continue;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(e.length, 0);
    if (preview) {
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -phase * 14;
    } else {
      ctx.lineWidth = 11;
      ctx.strokeStyle = '#8276ff52';
      ctx.stroke();
    }
    ctx.lineWidth = preview ? 2 : 3.5;
    ctx.strokeStyle = preview ? '#89f5ffce' : rim;
    ctx.stroke();
    if (slope && !preview) {
      ctx.strokeStyle = '#a5faff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (const s of [-8, 0, 8]) {
        ctx.moveTo(e.length / 2 + s - 2, -6);
        ctx.lineTo(e.length / 2 + s + 2, -12);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}
