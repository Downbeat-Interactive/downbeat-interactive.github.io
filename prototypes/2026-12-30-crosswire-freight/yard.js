// Each pair is one beat at the shipping switches, upper track first.
// o is a circle, t is a triangle, and a dash is an empty slot.
export const BEAT = 1.5;
export const END = 40;
export const LIMIT = 3;
export const FORK = 2; // beats from a miss to the pair of return points
export const yards = [
  {
    name: 'Original', laps: [5, 6],
    hint: 'Flip both switches. Misses loop back. Three cars in one loop jam the yard.',
    rows: `o- -- -t t- -- ot -- -o t- o-
      -o to -- ot t- -t oo -- to o-
      -t ot -o tt o- to -t ot t- oo
      -o to ot t- -o`,
  },
  {
    name: 'Counterflow', laps: [4, 7], reversed: true,
    hint: 'Opposite exits. Same shapes compete. Three cars jam a loop.',
    rows: `o- -t -- ot -o t- tt -t -- to
      -o oo t- -t ot t- oo -t tt o-
      -o to tt -o tt t- ot -o tt o-
      -o to oo o-`,
  },
  {
    name: 'Flyover', laps: [6, 6], bridge: true,
    hint: 'Misses cross to the other line. Keep both loops below three.',
    rows: `o- -- -t ot -- -o t- -t oo -t
      to -o o- ot -- to t- oo ot -t
      -o to t- tt -t ot t- -t oo to
      -o t- ot t-`,
  },
  {
    name: 'Relay', laps: [6, 6], bridge: true, dual: true,
    hint: 'Space flips both exits. Enter switches both returns. Three cars jam a loop.',
    rows: `o- -t -- ot -- t- -t ot to o-
      t- -t -o -t -t o- to tt to -t
      tt tt ot to o- ot t- ot t- to
      to to to t- o- to -o`,
  },
];
for (const plan of yards) {
  plan.rows = plan.rows.split(/\s+/);
  plan.total = plan.rows.join('').replaceAll('-', '').length;
}

export function yard(index = 0) {
  const plan = yards[index];
  const state = { plan, tick: 0, pick: 't', swap: !!plan.bridge && !plan.dual,
    score: 0, jam: -1, tracks: [] };
  for (let i = 0; i < 2; i++) {
    state.tracks.push({ cars: [], waiting: [], loops: 0, last: null });
    for (let at = 1; at <= 3; at++) release(state, i, at);
  }
  return state;
}

export function signal(state, lane) {
  if (state.plan.reversed && lane === 1) return state.pick === 'o' ? 't' : 'o';
  return state.pick;
}

// A car takes three beats to get from the shed to the points. Returns
// have priority at the merge, so no two cars can occupy the same slot.
function release(state, lane, at) {
  const track = state.tracks[lane];
  const mark = state.plan.rows[at - 1]?.[lane];
  if (mark && mark !== '-') track.waiting.push(mark);
  if (!track.waiting.length || track.cars.some(car => car.due === at)) return;
  track.cars.push({ mark: track.waiting.shift(), due: at, loop: false });
}

export function step(state) {
  const now = ++state.tick;
  const { plan, tracks } = state;
  tracks.forEach((track, lane) => {
    const car = track.cars.find(c => c.due === now);
    if (!car) return;
    const sent = car.mark === signal(state, lane);
    track.last = { at: now, mark: car.mark, sent, recovered: car.loop && sent };
    if (sent) {
      state.score++;
      track.cars.splice(track.cars.indexOf(car), 1);
    } else {
      car.loop = true;
      car.from = lane;
      car.due = now + plan.laps[lane];
    }
  });

  // Both return switches sample the same lever together. A crossing
  // moves the reservation four beats before it reaches the other exit,
  // before that shed can release a competing car. Later flips can't
  // change a route already taken.
  if (plan.bridge && state.swap) {
    const incoming = tracks.map((track, lane) =>
      track.cars.find(c => c.loop && c.due === now + plan.laps[lane] - FORK));
    incoming.forEach((car, lane) => {
      if (!car) return;
      tracks[lane].cars.splice(tracks[lane].cars.indexOf(car), 1);
      tracks[1 - lane].cars.push(car);
    });
  }
  tracks.forEach((track, lane) => {
    track.loops = track.cars.filter(c => c.loop).length;
    if (track.loops >= LIMIT) state.jam = lane;
    release(state, lane, now + 3);
  });
}

// Run exactly one decision on a copy. Keep references to the real cars
// that would add to each jammed loop, including transfers at the blue points.
export function nextJams(state) {
  const trial = structuredClone(state);
  const origins = new Map();
  trial.tracks.forEach((track, lane) => {
    track.cars.forEach((copy, j) => origins.set(copy, { lane, car: state.tracks[lane].cars[j] }));
  });
  step(trial);
  return trial.tracks.map((track, lane) => {
    if (track.loops < LIMIT) return null;
    const arrivals = [];
    for (const copy of track.cars) {
      if (!copy.loop) continue;
      const origin = origins.get(copy);
      if (origin.lane !== lane || !origin.car.loop) arrivals.push(origin.car);
    }
    return arrivals;
  });
}
