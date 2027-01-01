// Positive heights are up. The right car always travels at -left.
// Each row is [arrival time, left parcel, right parcel]. The tuple after
// a height is its value in crates, with a saw marked -1.
export const freight = [
  [ 2.35, [ .44],     [-.44]],
  [ 4.95, null,       [ .58]],
  [ 7.32, [-.60, -1], [-.26]],
  [ 9.68, [-.78],     [ .78]],
  [11.91, [ .73],     null],
  [13.98, [-.12],     [-.68, -1]],
  // The near-side express costs the following double.
  [16.24, [ .86, 2],  [ .38]],
  [17.05, [-.85],     [ .85]],
  [19.41, [ .23],     null],
  [21.35, null,       [-.80, 2]],
  [23.38, [-.62],     [-.78, -1]],
  [25.61, [ .52],     [ .62, 2]],
  [27.34, null,       [-.45]],
  [29.29, [-.74, -1], null],
  [30.52, [-.76],     [ .76]]
];

export const lead = 3.55, tolerance = .19;
export const finish = freight.at(-1)[0] + .8;

export function shift() {
  return { time:0, next:0, left:0, speed:0, score:0, crates:0, doubles:0, hits:0 };
}

// Resolve both sides together, exactly as the load crosses the lip.
// Returns one event per visible object for the short handoff animation.
function dock(s) {
  const [time, a, b] = freight[s.next++];
  const events = [];
  for (const [side, item] of [[1,a], [-1,b]]) {
    if (!item) continue;
    const [y, value = 1] = item;
    const aligned = Math.abs(s.left * side - y) <= tolerance;
    const points = !aligned ? 0 : value < 0 ? -15 : value * 10;
    if (points > 0) s.crates++;
    if (points < 0) s.hits++;
    s.score += points;
    events.push({side, y, value, time, points});
  }
  // An incompatible pair is a choice. A deliberate skip isn't a miss.
  if (events.every(e => e.value > 0) && events.some(e => e.points > 0)) {
    for (const e of events) if (!e.points) e.skipped=true;
  }
  const double = events.length === 2 && events.every(e => e.points > 0);
  if (double) {
    s.score += 10;
    s.doubles++;
  }
  return {events, double};
}

export function advance(s, drive, dt, onDock) {
  const end = Math.min(finish, s.time + dt);
  while (s.time < end) {
    const arrival = freight[s.next]?.[0] ?? Infinity;
    const to = Math.min(end, arrival, s.time + 1/120);
    const h = to - s.time;
    const change = drive * 1.30 - s.speed;
    const rate = drive && drive*s.speed >= 0 ? 9 : 14;
    const speed = s.speed + Math.sign(change) * Math.min(Math.abs(change), rate*h);
    s.left += (s.speed + speed) * h / 2;
    s.speed = speed;
    if (Math.abs(s.left) >= 1) {
      s.left = Math.sign(s.left);
      s.speed = 0;
    }
    s.time = to;
    if (to === arrival) {
      const result = dock(s);
      onDock?.(result);
    }
  }
}
