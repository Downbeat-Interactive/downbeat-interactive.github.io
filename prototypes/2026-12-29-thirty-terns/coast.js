import { W, H, HOME, GATE, rock, bank, shores } from './flight.js';

// Paint the chart once per route or resize. The exact same outline defines
// the water mask, breaking surf and skim effect, in portrait world units.
export function paintCoast(view, route, wide) {
  const image = document.createElement('canvas');
  image.width = view.canvas.width;
  image.height = view.canvas.height;
  const c = image.getContext('2d');
  c.setTransform(view.getTransform());
  c.lineJoin = c.lineCap = 'round';
  const mid = W / 2;
  const rim = new Path2D();
  const sea = new Path2D();
  sea.rect(0, 0, W, H);

  function shape(points, color, stroke = 0) {
    const path = new Path2D();
    for (const [x, y] of points) path.lineTo(x, y);
    if (stroke) {
      c.strokeStyle = color;
      c.lineWidth = stroke;
      c.stroke(path);
    } else {
      path.closePath();
      c.fillStyle = color;
      c.fill(path);
    }
    return path;
  }

  // Little wind-bent pines stay upright when the course turns.
  function pine(x, y, size) {
    c.save();
    c.translate(x, y);
    if (wide) c.rotate(-Math.PI / 2);
    c.scale(size, size);
    shape([[-4, 0], [14, 4], [6, -3]], '#082d3890');
    shape([[0, 0], [1, -12]], '#482f33', 2);
    shape([[-8, -4], [-4, -10], [-6, -9], [1, -22], [5, -12], [4, -12], [7, -6]], '#123f42');
    shape([[-8, -4], [-4, -10], [-6, -9], [1, -22], [1, -13], [-1, -10], [1, -10]], '#287463');
    shape([[-6, -9], [1, -22], [-1, -14]], '#a5c76d');
    c.restore();
  }

  const water = c.createLinearGradient(0, 0, W * .26, H);
  water.addColorStop(0, '#62c7ad');
  water.addColorStop(.23, '#168e94');
  water.addColorStop(.6, '#116a82');
  water.addColorStop(1, '#103958');
  c.fillStyle = water;
  c.fillRect(0, 0, W, H);

  // Long submerged ridges under the channel.
  for (let i = -1; i < 8; i++) {
    const x = i * 72;
    c.beginPath();
    c.moveTo(x, -10);
    c.bezierCurveTo(x - 80, 235, x + 110, 410, x - 20, H);
    c.bezierCurveTo(x + 155, 420, x - 57, 230, x + 35, -10);
    c.fillStyle = i % 2 ? '#08365418' : '#6de7d310';
    c.fill();
  }
  const light = c.createRadialGradient(mid, 4, 5, mid, 4, 187);
  light.addColorStop(0, '#ffdb81');
  light.addColorStop(.46, '#ffd37c80');
  light.addColorStop(1, '#ffc17200');
  c.fillStyle = light;
  c.fillRect(0, 0, W, 200);

  // Sheltered beaches on either side of the two landing lights.
  for (const side of [-1, 1]) {
    c.save();
    c.translate(mid, 0);
    c.scale(side, 1);
    const beach = [[GATE, HOME], [89, 60], [111, 47], [133, 52], [167, 34], [183, 37], [215, 31]];
    for (const [size, ink] of [[39, '#8ef4c82b'], [19, '#aeffd14d'], [5, '#fff7ce']]) shape(beach, ink, size);
    const land = [...beach, [215, -5], [68, -5], [74, 33]];
    sea.addPath(shape(land, '#f7ca82'), new DOMMatrix([side, 0, 0, 1, mid, 0]));
    shape(land.map(([x, y]) => [x + 4, y - 10]), '#c3cc76');
    shape([[87, -2], [92, 40], [114, 27], [139, 36], [158, 16], [197, 23], [212, 16], [213, -5]], '#669c6b');
    for (const [x, y, s] of [[106, 30, .72], [118, 25, .95], [128, 29, .62], [171, 12, .75]]) {
      // The beach polygon is mirrored, the trees aren't.
      c.save();
      c.scale(side, 1);
      pine(side * x, y, s);
      c.restore();
    }
    c.restore();
  }

  function cliff(points, cx, cy, island = false) {
    c.save();
    const outline = [...points, points[0]];
    for (const [width, ink] of [[58, '#04375025'], [36, '#47c5c054'], [21, '#5ed7c4a0'], [10, '#9cf2d5'], [5, '#f8ffda']]) {
      shape(outline, ink, width);
    }
    const path = shape(points, '#4b3841');
    sea.addPath(path);
    rim.addPath(path);
    c.clip(path);
    // Bevels follow the actual vertices. A broken grassy cap sits above
    // the darker vertical faces, with a narrow sunlit lip on the left.
    const inset = (depth, rise) => points.map(([x, y], i) => {
      const k = depth * (1 + .15 * Math.sin(i * 4));
      return [x + (cx - x) * k, y + (cy - y) * k - rise];
    });
    const foot = inset(.085, 1);
    const lip = inset(island ? .37 : .32, 6);
    const faces = ['#563747', '#80444c', '#a45143', '#d4724d', '#efa561'];
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      const [x, y] = foot[i], [u, v] = foot[j];
      const tone = Math.round(1.9 + (cx - x) / 75 + Math.sin(i * 4) * .9);
      const shade = faces[Math.max(0, Math.min(4, tone))];
      shape([foot[i], foot[j], lip[j], lip[i]], shade);
      shape([foot[i], [(2 * x + u) / 3, (2 * y + v) / 3], lip[i]], '#2b243954');
      shape([foot[j], lip[j], lip[i]], '#ffbe6833');
      shape([lip[i], lip[j]], '#ffd277', 3.5);
    }
    shape(lip, '#a66b45');
    const top = inset(.43, 6);
    shape(top, '#b6ba69');
    shape(inset(.54, 4), '#578a61');
    shape(inset(.72, 3), '#377463');
    for (let i = 0; i < top.length; i += 2) {
      const [x, y] = top[i];
      shape([[x, y], [(x + cx) / 2 + 4, (y + cy) / 2], top[(i + 1) % top.length]], '#ffe2834d');
    }
    const scale = !island && Math.min(cx, W - cx) < 22 ? .62 : 1;
    for (const [x, y, size] of [[-13, 6, .8], [2, 4, 1.21], [15, 10, .65]]) {
      pine(cx + (wide ? y : x) * scale, cy + (wide ? -x : y) * scale, size * scale);
    }
    c.restore();
  }

  for (const side of [-1, 1]) {
    const heights = shores[route]?.[side < 0 ? 0 : 1] || bank;
    const [y, w] = heights.reduce((a, b) => a[1] > b[1] ? a : b);
    cliff(heights.map(([h, width]) => [mid + side * (mid - width), h]),
      mid + side * (mid - w * .28), y);
  }
  if (route === 'islands') {
    const west = rock.map(([y, w]) => [mid - w, y]);
    const east = rock.slice(1, -1).reverse().map(([y, w]) => [mid + w, y]);
    cliff([...west, ...east], mid + 4, 359, true);
  }

  c.resetTransform();
  c.lineWidth = 23;
  return { image, sea, rim, route, wide, skimming: b => c.isPointInStroke(rim, b.x, b.y) };
}
