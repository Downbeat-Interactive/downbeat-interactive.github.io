// Each column is one track. A dash leaves space for a returning car.
// Rows are switch times, one beat apart. Opposing pairs share a decision.
const timetable = [
  'o-', '--', '-t', 't-', '--', 'ot', '--', '-o',
  't-', 'o-', '-o', 'to', '--', 'ot', 't-', '-t',
  'oo', '--', 'to', 'o-', '-t', 'ot', '-o', 'tt',
  'o-', 'to', '-t', 'ot', 't-', 'oo', '-o', 'to',
  'ot', 't-', '-o',
];
export const BEAT = 1.5;
export const END = 40;
export const LAPS = [5, 6];
export const LIMIT = 3;
export const TOTAL = timetable.join('').replaceAll('-', '').length;

export function yard() {
  const state = { tick: 0, pick: 't', score: 0, jam: -1, tracks: [] };
  for (let i = 0; i < 2; i++) {
    const track = { cars: [], waiting: [], loops: 0, last: null };
    state.tracks.push(track);
    for (let at = 1; at <= 3; at++) release(track, i, at);
  }
  return state;
}

// A car takes three beats to get from the shed to the points. Returns
// have priority at the merge, so no two cars can occupy the same slot.
function release(track, lane, at) {
  const mark = timetable[at - 1]?.[lane];
  if (mark && mark !== '-') track.waiting.push(mark);
  if (!track.waiting.length || track.cars.some(car => car.due === at)) return;
  track.cars.push({ mark: track.waiting.shift(), due: at, loop: false });
}

export function step(state) {
  const now = ++state.tick;
  state.tracks.forEach((track, lane) => {
    const car = track.cars.find(c => c.due === now);
    if (car) {
      const sent = car.mark === state.pick;
      track.last = { at: now, mark: car.mark, sent, recovered: car.loop && sent };
      if (sent) {
        state.score++;
        if (car.loop) track.loops--;
        track.cars.splice(track.cars.indexOf(car), 1);
      } else {
        if (!car.loop) track.loops++;
        car.loop = true;
        car.due = now + LAPS[lane];
        if (track.loops === LIMIT) state.jam = lane;
      }
    }
    release(track, lane, now + 3);
  });
}
