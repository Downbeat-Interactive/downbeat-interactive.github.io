import { buildEarlyExtras } from './extra-early.js?v=rotohop-f279ef-c4c4f5';

// Coordinates are in compass spans. X is along the crossing.
export const TAU = Math.PI * 2;
const unit = Math.PI / 180;

function crossing(name, length, hint, layout, pace = 2.98, gain = .55, wave = 2.1) {
  const stones = [];
  function stone(x, y, r, gold = false, drift = 0) {
    const rock = { x, y, r, gold, drift, turn: 1, id: stones.length };
    stones.push(rock);
    return rock;
  }
  const first = stone(0, 0, .433);
  let end = first;
  function stride(angle, radius, drift = 0, reach = 1) {
    end = stone(end.x + reach*Math.cos(angle*unit), end.y + reach*Math.sin(angle*unit), radius, false, drift);
    return end;
  }
  function rail(across, angle = 0, along = 0) {
    stride(angle, .285);
    end.slide = across;
    end.slideX = along;
    return end;
  }
  function dial(angle) {
    stride(angle, .45);
    end.split = true;
    end.axis = angle*unit;
  }
  function pulse(angle, phase, drift = 0) {
    stride(angle, .39, drift);
    end.phase = phase;
    return end;
  }
  // Bend back towards the next rung. Wide pads keep the early catch forgiving.
  function zigzag(count, angle = 42, radius = .40, phase) {
    // Use the centre line to avoid whipping the camera from side to side.
    const track = end.y - Math.sin(angle*unit)/2;
    end.track = track;
    const bank = [];
    for (let i=0; i<count; i++) {
      const side = i%2 ? 1 : -1;
      stride(side*angle, radius);
      end.turn = side;
      if (phase !== undefined) end.phase = phase + i*.33;
      end.track = track;
      bank.push(end);
    }
    return bank;
  }
  // The outer line takes one extra hop. On Drift the inside line moves.
  function fork(side, width, radius, drift = 0, extra = 0, reach = 1, crumble = false) {
    const { x, y } = end;
    const a = (width - 1) / 2, b = width / 2;
    let shortcut;
    const offset = side * Math.sqrt(1 - a*a);
    stone(x + a, y + offset, .35);
    for (let i = 0; i <= extra; i++) {
      shortcut = stone(x + b + i, y - side * Math.sqrt(reach*reach - b*b), radius, true, i ? -drift : drift);
      if (crumble) shortcut.crumble = true;
      stone(x + a + 1 + i, y + offset, .34);
    }
    end = stone(x + width + extra, y, .36);
    return shortcut;
  }
  // A single moving shortcut. Its outer bank remains available indefinitely.
  // Start on a fixed pivot, sweeping against the incoming gold pad.
  function flyby(side, radius = .31) {
    const launch = end;
    const gold = fork(-side, 1.76, radius);
    // If gold slips past, the foot reaches the wide bank later this turn.
    launch.turn = gold.fly = -side;
    launch.flyTo = gold;
    gold.turn = side;
    return gold;
  }
  // On a split rune the gold pad crosses once at a fixed time after
  // planting. The two halves travel different arcs to get there.
  // Both can take the permanent bank if it has passed.
  function intercept(side, seconds, extra = 0) {
    const launch = end;
    const start = stones.length;
    const last = fork(side, 1.78, .36, 0, extra);
    const passing = stones.slice(start).find(b => b.gold);
    launch.flyTo = passing;
    passing.fly = -side;
    passing.crossAt = seconds;
    return last;
  }
  // Board the gold ferry, then ride across to the far landing. The
  // stationary bank is reachable both before boarding and on the return.
  // A paired ferry shuttles against the first one, closing the gap.
  function ferry(side, paired = false) {
    const { x, y, id } = end;
    end.turn = side;
    end.channel = id;
    const rider = stone(x+.94, y-side*.24, .345, true, side*.435);
    // Frame the outside of the moving swing as well as its two exits.
    rider.track = y-side*.32;
    rider.turn = side;
    rider.channel = id;
    const far = stone(x+1.90, y-side*(paired ? .83 : .94), .34, true, paired ? -side*.33 : 0);
    far.turn = -side;
    if (paired) far.channel = id;

    stone(x+.26, y+side*.97, .36).turn = side;
    stone(x+1.49, y+side*.68, .36).turn = side;
    stone(x+2.32, y+side*.65, .36).turn = side;
    end = stone(x+2.64, y-side*.20, .39);
    return far;
  }
  // The purple inside turn commits to a close catch (~.66 spans).
  // From purple the middle of the ordinary bank is ~1.25 spans away:
  // reachable at normal stride, beyond the .74 sweep even at the rim.
  function inside(side, linked = false) {
    const { x, y } = end;
    const purple = stone(x+.93, y+side*.37, .30);
    purple.reach = .74;
    purple.turn = side;
    const bank = (dx, depth) => {
      stone(x+dx, y-side*depth, .35).turn = -side;
    };
    bank(.22, .97);
    if (linked) {
      // Contract to the spring, then immediately vault the rest of the bend.
      const coil = stone(x+1.54, y+side*.61, .255);
      coil.reach = 1.42;
      coil.turn = side;
      bank(1.11, .88); bank(1.81, 1.4); bank(2.50, .99);
      end = stone(coil.x + Math.sqrt(1.42**2-.61**2), y, .36);
    } else {
      bank(1.245, .86);
      end = stone(x+1.48, y, .255);
    }
  }
  // Both approaches lead to the same junction. The narrower side
  // powers the inside stone. The three-step outside lane is always open.
  function relay(side, linked = false) {
    const { x, y } = end;
    const key = stone(x+.88, y+side*.475, .245);
    key.turn = side;
    stone(x+.88, y-side*.475, .386);
    const from = stones.length;
    const joint = end = stone(x+1.76, y, .33);
    const gate = fork(-side, 1.86, .265);
    gate.gate = 'key';
    key.key = joint.junction = gate;
    if (linked) {
      key.gear = stones.slice(from);
      for (const b of key.gear) b.shift = side*.46;
    }
  }
  // A single vault takes two hops to the far shore, a linked vault
  // three. The wider bank always takes two more. Keep it outside the
  // launch radius, including the last shoulder on the return.
  function vault(side, linked = false, radius = .29) {
    const { x, y } = end;
    const coil = stone(x+.70, y+side*Math.sqrt(.51), radius);
    coil.reach = 1.42;
    coil.turn = side;
    let launch = coil;
    if (linked) {
      launch = stone(coil.x+Math.sqrt(1.42**2-.16**2), coil.y+side*.16, radius);
      launch.reach = 1.42;
      launch.turn = side;
    }
    const shore = launch.x + Math.sqrt(1.42**2 - (launch.y-y)**2);
    const bank = (dx, depth) => {
      stone(dx, y-side*depth, .36).turn = -side;
    };
    bank(x+.22, .97);
    if (linked) {
      bank(x+1.08, 1.49);
      bank(shore-1.08, 1.49);
    } else bank((x+shore)/2, 1.61);
    bank(shore-.22, .97);
    end = stone(shore, y, .36);
  }
  // Both lanes reach the same neutral junction. The chevrons are three
  // narrower first-pass catches. The plain side always has a way around.
  function chargeFork(side) {
    const { x, y } = end;
    const bend = side*Math.sqrt(1-.74**2);
    const first = stone(x+.74, y+bend, .265);
    const second = stone(x+1.74, y+bend, .25);
    // Follow the inside of the bend for a quick three-beat charge.
    first.turn = second.turn = side;
    stone(x+.74, y-bend, .405);
    stone(x+1.74, y-bend, .38);
    const third = end = stone(x+2.48, y, .34);
    stride(0,.34);
    const joint = end;
    const gate = fork(-side,1.86,.245);
    gate.gate = 'rush';
    first.rush = second.rush = third.rush = joint.junction = gate;
  }
  function sprint(count, angle) {
    const from = stones.length;
    zigzag(count, angle, .36);
    const series = stones.slice(from);
    const last = end;
    const gate = fork(1, 1.86, .285);
    gate.gate = 'rush';
    for (const pad of series) pad.rush = gate;
    last.junction = gate;
  }
  layout({ stride, fork, flyby, intercept, ferry, stone, zigzag, rail, dial, pulse, inside, vault, relay, sprint, chargeFork });
  end = stones.at(-1);
  // Build the route graph at full reach.
  for (const a of stones.slice().sort((a, b) => b.x-a.x)) {
    a.metres = Math.round(length * a.x / end.x);
    a.next = stones.filter(b => b.x > a.x && Math.abs(Math.hypot(b.x-a.x, b.y-a.y) - (a.reach || 1)) <= b.r);
    if (a.junction) a.bypass = a.next.filter(b => !b.gate);
    // Solve backwards with the power actually carried into each pad.
    // Taking a first pass maximises charge, so waiting cannot improve cost.
    a.cost = [0,1,2,3].map(power => a === end ? 0 : 1 + Math.min(
      ...targets(a, power).map(b => b.cost[charge(b, power, false)])));
    a.minimum = a.cost[0];
    // Longest line to the finish. The longer outside lane is always open,
    // including at powered gates. Count parallel routes only once.
    a.remaining = a === end ? 0 : 1 + Math.max(...a.next.map(b => b.remaining));
    a.ahead = new Set(a.next.flatMap(b => [b, ...b.ahead]));
  }
  return { name, length, first, end, hint, pace, gain, wave, carry: stones.some(b => b.split) };
}

function targets(pad, power) {
  return pad.junction && power < 3 ? pad.bypass : pad.next;
}

function charge(pad, power, late) {
  if (pad.key) return 3;
  if (pad.rush) return late ? 0 : Math.min(3, power + 1);
  return pad.junction ? power : 0;
}

const originals = [
  crossing('Cove', 80, 'Gold skips a hop', ({ stride, fork }) => {
    stride(-8, .51).turn = -1;
    stride(22, .415);
    stride(-14, .38).turn = -1;
    fork(-1, 1.8, .236);
    stride(27, .37);
    stride(-21, .355).turn = -1;
    stride(10, .34);
    // The middle shortcut reverses into a quick pair on the far bank.
    fork(1, 1.84, .213).turn = -1;
    stride(-35, .33).turn = -1;
    stride(35, .345);
    fork(-1, 1.76, .2);
    stride(19, .335);
    stride(-23, .32).turn = -1;
    stride(9, .415);
  }, 2.44, .41),
  crossing('Pearls', 61, 'Aim for the brass marks', ({ stride, fork }) => {
    // The orbit grazes alternating inside and outside edges of the disks.
    stride(-15, .44);
    stride(-26, .31, 0, 1.20).turn = -1;
    stride(18, .29, 0, .82);
    stride(28, .32, 0, 1.20);
    // Skim the far rim, then reverse through the close return.
    fork(-1, 1.84, .31, 0, 0, 1.16);
    stride(-10, .35, 0, .90).turn = -1;
    stride(19, .36);
    fork(1, 1.78, .245).turn = -1;
    stride(-5, .285, 0, .82);
    stride(-31, .305, 0, 1.21).turn = -1;
    stride(32, .285, 0, .82);
    stride(6, .405);
  }, 2.70, .38),
  crossing('Weave', 60, 'Find the shortest line', ({ stride, stone }) => {
    stride(0, .46);
    // A triangular lattice. Breaks in the two rails force a change of line.
    // Stagger the rails so even a switch two steps ahead fits on a phone.
    const rail = .69, along = x => 1 + (x-1)*1.09;
    for (const x of [1.5, 2.5, 4.5, 5.5, 6.5, 8.5, 9.5, 10.5]) stone(along(x), -rail, .33);
    for (const x of [2.5, 3.5, 4.5, 7.5, 8.5, 9.5, 10.5]) stone(along(x), rail, .33);
    for (const x of [2, 4, 8]) stone(along(x), 0, .235, true);
    for (const x of [3, 5, 7, 9, 11]) stone(along(x), 0, .345);
    // Finish from the last rail junction.
    stone(along(11)+1, 0, .405);
  }, 2.49, .43),
  crossing('Drift', 70, 'Watch the current', ({ stride, fork }) => {
    stride(0, .45);
    stride(16, .35, .29);
    stride(0, .36);
    fork(-1, 1.68, .245, .15);
    stride(0, .335);
    stride(20, .315, .215);
    stride(-18, .31, -.215);
    stride(0, .35);
    fork(1, 1.68, .23, -.145, 1);
    stride(0, .34);
    stride(-12, .30, -.28);
    stride(0, .41);
  }, 2.39, .37),
  crossing('Quickstep', 78, 'Catch the pairs', ({ stride, fork }) => {
    // With a clockwise swing, every right-to-left cut is a quick second beat.
    stride(0, .45);
    for (const a of [33, -33, 39, -39, 0]) stride(a, .41);
    fork(-1, 1.8, .315);
    for (const a of [0, 42, -42, 37, -37, 4]) stride(a, .415);
    // Reverse the order of the pair after a moving pickup.
    stride(-16, .36, .18); stride(0, .375);
    fork(1, 1.78, .29);
    stride(-41, .38).turn = -1;
    stride(40, .39); stride(0, .42);
  }, 1.97, .35),
  crossing('Bounce', 89, 'Red speeds up · Blue eases', ({ stride, zigzag, fork }) => {
    stride(0, .45);
    const first = zigzag(4);
    first[1].tempo = 1.58;
    first[2].tempo = 2.12;
    // Taking the direct red path changes the next beat. The broad
    // shoulders hold the current tempo. Blue reverses the trade later.
    fork(1, 1.78, .35).tempo = 1.52;
    stride(0, .42);
    // Break the steady bounce with a longer arc and a tight pair.
    zigzag(2, 42, .35)[0].tempo = 2.08;
    zigzag(2, 22, .325)[0].tempo = 1.49;
    zigzag(2, 47, .32)[0].tempo = 2.02;
    fork(-1, 1.72, .33).tempo = 2.08;
    // A quick pickup, two slower tight turns, then sprint off the bank.
    stride(21, .36).tempo = 1.53;
    const echo = zigzag(4, 43, .355);
    echo[1].tempo = echo[2].tempo = 2.08;
    stride(-6, .39).tempo = 1.53;
    zigzag(2, 27, .36); stride(0, .40);
  }, 2.05, .33),
  crossing('Riptide', 86, 'Catch the moving pairs', ({ stride, fork }) => {
    stride(0, .44);
    stride(23, .35, .25);
    stride(-23, .32, -.26);
    stride(0, .35);
    fork(1, 1.68, .235, .155);
    stride(0, .33);
    stride(22, .30, -.21);
    stride(-21, .30, .21);
    // Opposing currents pull the pair apart. Reverse out of the trough.
    stride(32, .32, -.17);
    stride(-32, .32, .17).turn = -1;
    stride(31, .35, -.15);
    // Catch the switchback into the returning tide. The gold pair
    // closes together just as the outer line holds steady.
    stride(-34, .34, .18).turn = -1;
    stride(34, .34, -.18); stride(0, .36);
    fork(-1, 1.77, .285, -.11, 1).crumble = true;
    stride(-16, .32, .19); stride(14, .39);
  }, 2.12, .26, 2.65),
  crossing('Ladder', 79, 'Zigzag or skip a rung', ({ stride, zigzag }) => {
    // Each straight jump only grazes the edge. The diagonal arrives first.
    stride(0, .45);
    zigzag(6, 55, .305);
    // Offset the second flight. A straight skim must pause at this bend.
    stride(28, .41);
    zigzag(8, 54, .28);
    stride(-31, .40);

    // A close pair, a breath, then one more ladder and a final snap.
    zigzag(2, 43, .345); stride(8, .365);
    zigzag(4, 55, .305); stride(25, .35);
    zigzag(2, 40, .34);
    // Preserve all 17 original metre marks and their spin periods.
    stride(0, .40, 0, 1.04);
  }, 2.08, .33 * 79/45),
  crossing('Flash', 83, 'Catch gold between bursts', ({ stride, fork, zigzag, flyby }) => {
    stride(0, .46);
    zigzag(2, 42, .36);
    zigzag(2, 23, .31);
    zigzag(2, 46, .33);
    stride(0, .36);
    fork(-1, 1.8, .255);
    stride(0, .335);
    zigzag(2, 44, .32);
    zigzag(2, 18, .30);
    zigzag(4, 46, .32);
    // A flying pickup breaks the rush, followed by a syncopated exit.
    stride(20, .36); flyby(1, .34);
    stride(9, .39).tempo = 1.85;
    zigzag(2, 36, .355); stride(0, .39);
  }, 1.68, .44),
  // Frost Fjord. Rails carry the planted pin once and then stop.
  crossing('Skate', 87, 'Ride out · Snap back', ({ stride, rail, fork, flyby }) => {
    stride(0, .40); rail(.46, 24); stride(-11, .33);
    // Forward over the gap, backward into a close catch. The second
    // return is off-axis and feeds the passing express floe.
    rail(0, -25, .42); stride(0, .36, 0, 1.20);
    rail(0, 8, -.41); stride(0, .345, 0, .81);
    fork(1, 1.76, .305, -.125);
    rail(.28, -12, .32); stride(21, .34, 0, 1.20);
    rail(-.26, 17, -.31); stride(18, .345, 0, .84);
    stride(27, .37); flyby(1);
    stride(-17, .35).turn = -1;
    fork(-1, 1.76, .30).crumble = true;
    rail(.39, 23); stride(-10, .37);
  }, 1.88, .32),
  crossing('Slalom', 103, 'Cross the opposing floes', ({ stride, rail, fork, zigzag, ferry }) => {
    stride(-10, .40);
    rail(-.46, 15); rail(.47, -12); stride(10, .32);
    fork(-1, 1.8, .29, .15);
    // Opposite diagonal pushes take a slalom line through two drifting gates.
    rail(.34, 32, -.24); stride(-28, .33, .11, .84).turn = -1;
    rail(-.34, -8, .25); stride(-13, .345, -.13, 1.15);
    stride(0, .36); ferry(-1, true);
    rail(.44, 12); rail(-.48, -12); stride(0, .32);
    const cut = fork(-1, 1.76, .31, -.15);
    cut.crumble = true;
    stride(0, .35); zigzag(2, 38, .32); rail(-.38); stride(13, .36);
  }, 1.76, .32),
  crossing('Fracture', 127, 'Ride the cracked return', ({ stride, rail, zigzag, fork, flyby, ferry }) => {
    stride(0, .40);
    rail(.47); rail(-.48, 6); rail(.44, -9);
    stride(3, .33); fork(1, 1.77, .33, .14).crumble = true;
    zigzag(4, 41, .32);
    rail(0, 0, -.39); stride(0, .33, 0, .81);
    // The rider can cut straight to a passing crack or bank safely
    // around it before the linked crumbling pair.
    stride(-26, .36); flyby(-1, .33).crumble = true;
    rail(.23, -12, .35); stride(12, .35, 0, 1.18);
    zigzag(2, 35, .32); stride(0, .34);
    fork(-1, 1.8, .315, 0, 1, 1, true);
    rail(-.4, -15); stride(12, .35, .18);
    // Commit to the breaking far floe or ride back to the fixed bank.
    stride(0, .37).tempo = 1.36;
    ferry(1, true).crumble = true;
    zigzag(2, 40, .335); stride(0, .365);
  }, 1.65, .36),
  // Sunken Court. Each wing sets the spin until the next dial.
  crossing('Gates', 68, 'Pick a turn on the dial', ({ stride, dial, fork }) => {
    stride(0, .40); dial(0);
    stride(-42, .29); stride(40, .30);
    dial(5); stride(42, .28); stride(-42, .29);
    dial(-5); stride(-38, .27); stride(38, .33);
    // Read a simple choice after each wing, then mirror it.
    dial(0); fork(1, 1.80, .33);
    dial(-12); fork(-1, 1.74, .30); stride(6, .37);
  }, 1.94, .32),
  crossing('Glyph', 83, 'Choose the short arc', ({ stride, dial, fork }) => {
    stride(0, .41); dial(0);
    fork(1, 1.76, .218);
    dial(-6); dial(35); stride(-35, .275);
    dial(0); fork(-1, 1.8, .22);
    stride(6, .295); stride(0, .36);
    // A diagonal entrance changes which half leads to the short line.
    dial(-38); fork(1, 1.82, .255, 0, 1);
    dial(-18); dial(28); stride(-35,.31); stride(2,.36);
  }, 1.8, .31),
  crossing('Solstice', 89, 'Chain the dials', ({ stride, dial, fork }) => {
    stride(0, .40); dial(0);
    dial(-38); dial(39); stride(-6, .265);
    dial(24); stride(-44, .255); dial(28);
    dial(-33); dial(40); dial(-42); stride(31, .29);
    dial(0); stride(-30, .27); stride(30, .30);
    // Hold the opening chain, then route its last turn through two
    // opposite banks. The short arc and the first pad seen can differ.
    dial(-27); fork(-1, 1.79, .295); dial(31);
    fork(1, 1.78, .30); stride(19, .36, 0, 1.027);
  }, 1.68, .33 * 89/60),
  // Storm Crown. The outer shell stays visible through the whole pulse.
  crossing('Surge', 71, 'Catch the moving bright core', ({ stride, pulse, fork }) => {
    stride(0, .40);
    pulse(-18, 0); pulse(21, .25); pulse(-21, .50);
    // First a full-size moving target. Then the core grows while crossing.
    stride(28, .34, .19); stride(0, .36);
    fork(1, 1.78, .37, -.18).phase = .18;
    pulse(-32, 0, .12); pulse(4, .5);
    pulse(-28, .25); pulse(31, .50); stride(0, .34);
    fork(-1, 1.76, .385, .17, 1).phase = .65;
    pulse(-14, .75, -.12); stride(0, .36);
  }, 1.78, .33, 1.29),
  crossing('Squall', 94, 'Gold cuts the crosswind', ({ stride, pulse, fork, flyby }) => {
    stride(-12, .40); pulse(15, 0, .14); pulse(0, .42);
    // Two windward skips, then race the single crossing of the calm eye.
    fork(-1, 1.8, .385, -.14, 0, 1.11).phase = .15;
    pulse(30, .1); pulse(-34, .55); stride(4, .32);
    fork(1, 1.84, .38, .14, 0, 1.12).phase = .7;
    pulse(0, .25, .105); pulse(0, .6, -.105); stride(-16, .36);
    flyby(-1, .37).phase = .44;
    pulse(-36,.25).turn = -1; pulse(29,.75); stride(-8,.34);
    const pair = fork(-1,1.82,.385,.105,1,1.115);
    pair.phase = .45;
    pair.crumble = true;
    pulse(18,.2,.11); stride(-24,.35);
  }, 1.67, .32, 1.19),
  crossing('Tempest', 163, 'Chase the eye of the storm', ({ stride, pulse, zigzag, fork, flyby }) => {
    stride(0, .39); pulse(4, .3, .105);
    zigzag(4, 43, .385, 0);
    pulse(-4, .4); stride(0, .345);
    fork(-1, 1.8, .38, -.12, 0, 1.1).phase = .5;
    const gust = pulse(0, 0);
    gust.sweep = zigzag(4, 58.5, .40, .5)[1];
    gust.sweep.swept = true;
    gust.sweepOffset = .05;
    zigzag(2, 29, .385, .55); zigzag(2, 45, .385, .05);
    // Accelerate through the gap, or peel off on the permanent bank.
    stride(24, .37); flyby(1, .37).phase = .15;
    stride(-17, .35, .15); stride(19, .34, -.15);
    stride(0, .36); fork(1, 1.76, .36, .18).phase = .55;
    // A fast bank wraps around the eye. The two drifting gold pads
    // move apart before the return, with a fixed three-pad way around.
    stride(-12, .37).tempo = 1.16;
    zigzag(4, 36, .38);
    stride(-29, .37).turn = -1; stride(31, .37); stride(0, .38);
    fork(-1, 1.8, .37, .105, 1).phase = .35;

    // One broader turn to spot the opposite fly-by, then accelerate
    // through the solid shoulders instead of rushing a shrinking core.
    stride(32, .38).tempo = 2.02;
    zigzag(2, 39, .38);
    stride(-18, .37); flyby(-1, .385).phase = .65;
    zigzag(2, 23, .38); zigzag(4, 39, .38); stride(-16, .40);
  }, 1.57, .54, 1.19),
  crossing('Vault', 99, 'Spring over the long bank', ({ stride, vault, zigzag }) => {
    // Read a single launch from either side before linking two in a row.
    stride(0, .43); vault(1, false, .32);
    stride(0, .38); zigzag(2, 33, .37); stride(0, .38);
    vault(-1, false, .31);
    stride(0, .37); stride(27, .35); stride(-27, .36);
    stride(0, .36); vault(1, true, .31);
    stride(0, .37); zigzag(4, 39, .36); stride(0, .39);
  }, 1.85, .29),
  crossing('Relay', 106, 'Diamond opens the gold pad', ({ stride, relay, vault }) => {
    // Trade hands at the diamond, then carry the line over the opposite bank.
    stride(0, .39); relay(-1); stride(0, .36);
    vault(1); stride(0, .35); relay(1, true); stride(0, .36);
    vault(-1, true); stride(0, .36);
    relay(-1); stride(14, .35);
  }, 1.82, .29),
  crossing('Rush', 208, 'Chain 3 first passes', ({ stride, sprint, relay, vault, inside, chargeFork, zigzag }) => {
    stride(0, .39); sprint(6, 40);
    stride(0, .36); inside(-1, true);
    relay(1, true); stride(4, .30);
    sprint(4, 46); stride(0, .34);
    vault(1, true, .31); stride(0, .36);

    // Choose whether to power the shortcut. The first lane flows into
    // the close turn, the outside lane gives more room to line up.
    chargeFork(-1); stride(0, .37);
    inside(1); stride(0, .36).tempo = 1.12;
    zigzag(2, 31, .38); zigzag(2, 41, .375);
    stride(-21, .36).turn = -1;
    stride(24, .37); stride(0, .37);
    // Carry a long run of catches through the last gate, then change
    // the spacing immediately after the shortcut.
    sprint(6, 36); stride(0, .36); zigzag(2, 24, .38);
    stride(0, .40);
  }, 1.73, .67),
];

// Three additional crossings per region.
const additions = [
  ...buildEarlyExtras(crossing),
  [
    crossing('Vesper', 92, 'Keep the turn through a pair', ({ stride, dial, fork }) => {
      // Keep once, mirror the staircase, then change sides twice.
      stride(0,.42); dial(-27); dial(24); stride(44,.32);
      stride(-10,.32); dial(28); dial(-27); stride(-44,.32);
      dial(24); dial(-33); dial(39);
      fork(1,1.78,.29).tempo = 1.54; stride(-28,.34);
      // Now read ahead two beats before each change of handedness.
      dial(-4); stride(26,.32).tempo = 1.46; stride(43,.31); dial(10);
      stride(-25,.30).tempo = 2.04; stride(-44,.32); dial(-11);
      fork(-1,1.82,.275).tempo = 1.98; stride(34,.36);
    }, 1.86,.30),
    crossing('Orbit', 99, 'Turn into the passing gold', ({ stride, dial, fork, intercept }) => {
      stride(0,.42); dial(12); dial(-22);
      fork(-1,1.80,.26,0,1);
      dial(27); stride(-34,.29); dial(10);
      intercept(1,.69);
      dial(-14); dial(38); stride(-30,.32);
      // Turn out of a short arc into an off-axis double skip.
      dial(20); dial(-23); intercept(-1,.58,1).crumble = true;
      dial(36); dial(-39); dial(33); dial(-28); stride(12,.34);
    }, 1.87,.37),
    crossing('Eclipse', 116, 'Switch sides before gold', ({ stride, dial, intercept }) => {
      stride(0,.41); dial(0); dial(37); dial(-39); dial(18);
      intercept(1,.60);
      // Mirror the first interception, then break the alternating rhythm
      // with a solid pad. The last pickup leads to a double skip.
      dial(-34); dial(36); dial(-33); dial(28); dial(-22);
      intercept(-1,.55);
      dial(29); dial(-37); dial(42); dial(-34); stride(14,.34);
      dial(-35); dial(42); dial(-31); dial(29); intercept(1,.46,1);
      dial(-12); dial(-39); stride(30,.34);
    }, 1.72,.375),
  ],
  [
    crossing('Tandem', 92, 'Ride the pulses in pairs', ({ stride, pulse, zigzag, stone }) => {
      stride(0,.42);
      pulse(38,0,.11); pulse(-38,.5,.11); stride(-4,.34).tempo = 2.06;
      zigzag(2, 42, .40, .5); stride(8,.33).tempo = 1.43;
      // First the pair travels together. Then the gold pair pulls apart.
      const bridge = stride(0,.35);
      for (const dx of [.39,1.39,2.39]) stone(bridge.x+dx,bridge.y+.92,.35);
      pulse(-27,.35,.16).gold = true; pulse(0,.35,.16).gold = true;
      stride(27,.36);
      zigzag(4, 38, .40, .25);
      const bank = stride(6,.35);
      for (const dx of [.39,1.39,2.39]) stone(bank.x+dx,bank.y-.92,.35);
      pulse(27,.1,-.16).gold = true; pulse(0,.6,.16).gold = true;
      stride(-27,.36);
      pulse(19,.35); pulse(-26,.85);
      zigzag(2, 40, .41, .85); stride(0,.36);
    }, 1.82,.29,1.24),
    crossing('Thunder', 102, 'Skip before red or go wide', ({ stride, zigzag, pulse, fork }) => {
      // Keep each swept straight line fixed. Its entrances move, and the
      // crosswind lane after the first bar runs opposite the opening rhythm.
      stride(0,.41);
      const first = pulse(32,0);
      first.sweep = zigzag(4,58.5,.40,.25)[1];
      stride(26,.34, .19); stride(0,.35);
      fork(-1,1.78,.36,-.15).phase = .7;
      const second = pulse(-15,.5);
      second.sweep = zigzag(6,58.5,.40,0)[1];
      first.sweep.swept = second.sweep.swept = true;
      stride(-33,.34,-.16);
      pulse(4,.25); zigzag(2,41,.40,.5); stride(-4,.34,.21);
      pulse(-23,.6); zigzag(4,58.5,.40,.25); stride(32,.36);
    }, 1.83,.31,1.23),
    crossing('Monsoon', 167, 'Catch the two passing eyes', ({ stride, zigzag, pulse, fork, flyby, stone }) => {
      stride(0,.40); zigzag(4,42,.385,.2); stride(0,.34);
      fork(-1,1.8,.38,.13,0,1.11).phase = .2;
      stride(-15,.36); flyby(-1,.37).phase = .65;
      const eye = pulse(-8,.4);
      eye.sweep = zigzag(4,58.5,.405,.5)[1];
      eye.sweep.swept = true;
      stride(8,.35); fork(1,1.8,.38,-.14,0,1.10).phase = .75;
      // The wind turns through the last passing eye into a rapid exit.
      pulse(0,.55,.13); stride(0,.355,-.18); stride(18,.34);
      flyby(1,.37).phase = .2;
      stride(18,.35); zigzag(4,39,.38,.65);
      // Both wind lanes earn the same medal. Catch the early reversing
      // side for an accelerated return or ride the later broad pair.
      const bank = stride(0,.37);
      const early = stride(-36,.35,-.13);
      early.turn = -1;
      early.tempo = 1.10;
      stone(early.x,bank.y+.59,.405,false,.11);
      const returnPad = stride(0,.36,-.13);
      returnPad.turn = -1;
      stone(returnPad.x,bank.y+.59,.39,false,.11);
      stride(36,.38);

      // The wind rises in pairs. Read the second angle before choosing
      // the moving gold line, then cross the current in reverse.
      zigzag(2, 39, .37); zigzag(2, 26, .38);
      stride(0,.37); fork(1,1.77,.38,-.12,1).phase = .45;
      stride(17,.36,.14); stride(-24,.38,-.095).turn = -1;
      stride(31,.375); stride(-32,.36).turn = -1;
      stride(0,.38); fork(-1,1.8,.385,.15).phase = .16;
      stride(-14,.385); zigzag(2,34,.385);
      stride(-27,.38,.12); stride(31,.385,-.12); stride(-11,.40);
    }, 1.78,.68,1.25),
  ],
  [
    crossing('Winder', 101, 'Purple takes the inside line', ({ stride, inside, vault }) => {
      // Learn the close catch on both banks, then aim short into a long launch.
      stride(0,.43); inside(1); stride(0,.34);
      vault(-1); stride(12,.34); stride(0,.35);
      inside(-1); stride(0,.33); vault(1);
      stride(0,.36); vault(-1,true); stride(0,.37);
      stride(0,.36); inside(1,true); stride(0,.38);
    }, 1.81,.30),
    crossing('Clutch', 92, 'Three chevrons open gold', ({ stride, chargeFork, zigzag, vault }) => {
      // Lead the first charge with a fast cut. Use the vault to set up
      // a short reversal pair heading back into the other gate.
      stride(0,.41); chargeFork(-1);
      zigzag(2, 39, .34); stride(0,.36);
      vault(-1,true,.28); stride(0,.36);
      zigzag(2, 25, .33); chargeFork(1); stride(-6,.37);
    }, 1.76,.29),
    crossing('Dynamo', 245, 'Link the machines', ({ stride, vault, inside, chargeFork, relay, sprint, zigzag, fork }) => {
      // Charge, then choose between the vault and the wide approach to the gear.
      stride(0,.41); chargeFork(-1);
      stride(0,.35); vault(1); stride(0,.35); relay(-1,true);

      // A shifting sprint feeds the first double launch. Contract back
      // into the opposite bank before switching the charge lane.
      stride(0,.32); sprint(4,42); stride(0,.35);
      vault(-1,true,.28); stride(0,.35); inside(1);
      stride(0,.34); chargeFork(1);

      // A linked launch shrinks to the close stride and opens back out.
      stride(0,.34); vault(1,true,.315); stride(0,.34);
      zigzag(2,40,.34); stride(0,.33); inside(-1,true); stride(0,.39);

      // Open the last gear on the approach, or stay on the fixed bank.
      // The two exits feed a longer arc before the fast reverse pair.
      relay(1,true); stride(12,.36);
      zigzag(2,25,.36); stride(27,.38).tempo = 1.07;
      stride(-34,.36).turn = -1; stride(33,.37); stride(0,.375);
      sprint(4, 39); stride(0,.37);

      // The close cut trades a wide shoulder for a very short return.
      // Move between banks one last time at full speed.
      inside(1); stride(4,.38);
      zigzag(2,34,.38); stride(0,.38);
      fork(-1,1.8,.37,0,1).turn = -1;
      stride(16,.38); stride(-38,.38).turn = -1; stride(30,.39);
      stride(-18,.37).turn = -1; stride(36,.385); stride(0,.405);
    }, 1.71,.75),
  ]
];

// Keep saves keyed by course name. Only the old last-location value used
// the flat index, so remember that order independently of the expanded map.
export const courses = additions.flatMap(([a,b,c], region) => {
  const [first,middle,last] = originals.slice(3*region,3*region+3);
  // Keep originals in their legacy save order above. Teach each choice
  // separately before mixing it with quick changes of direction.
  const group = region >= 4 ? [first, a, middle, b, last, c] : [
    [a, b, middle, first, c, last],
    [a, first, middle, last, c, b],
    [a, first, middle, b, c, last],
    [a, b, first, middle, c, last],
  ][region];
  for (const course of group) course.region = region;
  return group;
});
// b3555eec hop bounds. Only these routes have changed since the previous
// campaign. Keep the name and map position stable across layout revisions.
const revised = {
  Pearls:[11,12], Bobbing:[9,9], Bounce:[23,23], Cairns:[13,18], Flash:[20,21],
  Rink:[15,16], Floes:[18,20], Skate:[17,18], Slalom:[20,22], Icefall:[19,23],
  Fracture:[25,26], Gates:[10,10], Vesper:[20,20], Solstice:[15,15], Surge:[11,11],
  Tandem:[20,21], Squall:[21,24], Thunder:[18,25], Tempest:[18,21], Monsoon:[20,24],
};
// Previous hop ranges on 2a06cfb5. Give the changed crossings their
// own layouts without moving the old, name-keyed records out of history.
const extended = {
  Floes:[20,22], Slalom:[22,25], Fracture:[29,32],
  Orbit:[22,25], Eclipse:[26,29],
  Tempest:[26,31], Monsoon:[28,34], Rush:[29,36], Dynamo:[48,61],
};
for (const course of courses) {
  const prior = extended[course.name] || revised[course.name];
  if (!prior) continue;
  course.revision = extended[course.name] ? 3 : 2;
  [course.previousMinimum, course.previousMaximum] = prior;
}

// These old routes end before the new minimum. Back up their genuine
// records before a longer clear can replace them. Never convert old stars
// into credit on the extended route or erase the existing live keys.
const shortRoutes = {
  Duet:13, Eddy:11, Ladder:17, Rink:10, Floes:15, Skate:11, Slalom:14,
  Fracture:16, Tandem:11, Estuary:14, Quickstep:15, Bounce:14,
  Riptide:13, Vesper:12, Glyph:14, Orbit:16, Eclipse:20, Squall:15,
  Thunder:15, Vault:15, Winder:15, Relay:17, Clutch:18, Rush:27, Dynamo:36,
};
// Snapshot before the map reads records, including attempts that never
// cleared. Keep the original serialized perfect/streak pair and stars.
// A null hop count is an attempt, never a clear or a mastery award.
function preserveShortRecord(name, starting = false) {
  const limit = shortRoutes[name];
  if (!limit) return;
  try {
    const archive = 'compass-hop:short:' + name;
    const started = 'compass-hop:extended:' + name;
    if (localStorage.getItem(archive) !== null || localStorage.getItem(started) !== null) return;
    const hops = Number(localStorage.getItem('compass-hop:best:' + name));
    if (hops > limit) return; // A clear on the longer course.
    const cleared = Number.isInteger(hops) && hops > 0;
    const perfect = localStorage.getItem('compass-hop:perfect:' + name);
    if (cleared || perfect !== null) {
      const stars = cleared ? localStorage.getItem('compass-hop:stars:' + name) : null;
      localStorage.setItem(archive, JSON.stringify({ hops: cleared ? hops : null, stars, perfect }));
    } else if (starting) {
      // A fresh player's first miss must not become history on retry.
      localStorage.setItem(started, '1');
    }
  } catch { /* Storage may be unavailable. */ }
}
for (const name of Object.keys(shortRoutes)) preserveShortRecord(name);

export function locationIndex(value) {
  if (value === null) return 0;
  const name = originals[Number(value)]?.name ?? value;
  return Math.max(0,courses.findIndex(c => c.name === name));
}

export function start(course = courses[0]) {
  preserveShortRecord(course.name, true);
  return { course, pivot: course.first, angle: -1.69, period: 3.35, hops: 0,
    perfects: 0, power: 0, passes: 0, longArc: false, age: 0, elapsed: 0, mode: 'swing' };
}

export function pose(run) {
  const { pivot, angle, period, age, contact } = run;
  const phase = (run.elapsed + (run.mode === 'clear' ? 0 : age))*TAU/run.course.wave;
  const tide = Math.sin(phase);
  const progress = Math.min(1, age/(period*.57));
  const glide = progress*progress*(3-2*progress);
  const pivotX = pivot.x + (pivot.slideX || 0)*glide;
  const slide = (pivot.slide || 0)*glide;
  // A fly-by travels once from its visible staging point, crossing the
  // orbit on the first sweep. Its time starts only on the launch pad.
  const flight = pivot.flyTo;
  let departed = 0, travel = .52;
  if (flight) {
    const bearing = Math.atan2(flight.y-pivot.y, flight.x-pivot.x);
    const arc = ((bearing-angle)*pivot.turn + TAU*2)%TAU || TAU;
    const arrival = flight.crossAt ?? arc * period/TAU;
    travel *= 1 - age/arrival;
    departed = age - arrival - .18;
  }
  // The optional gear translates its entire bank together. The route graph
  // is shared, so only the run stores whether the gear was engaged.
  const u = Math.min(1,age/.36);
  const lift = pivot.gear ? u*u*(3-2*u) : run.engaged ? 1 : 0;
  // The ferry starts when its approach becomes active. One trip per
  // revolution gives a repeatable first pass, even on a later pass.
  // Preserve the exact position when the moving target becomes the pin.
  const trip = (contact?.trip || 0) + age/period;
  function level(b) {
    if (b.channel !== undefined && b.drift) {
      const t = b.channel === pivot.channel ? trip : 0;
      return b.y - b.drift*Math.cos(TAU*(t+.095));
    }
    if (b.fly) {
      if (b === pivot) return b.y + contact.offset*Math.max(0,1-age/.24)**2;
      return b.y + b.fly*(b === flight ? travel : .52);
    }
    return b.y + b.drift*tide + (b === pivot ? slide : 0) + (b.shift || 0)*lift;
  }
  // Forecast, feedback and collision all read the same moving rim.
  const radius = b => {
    if (b.phase === undefined) return b.r;
    if (b === pivot) return b.r - (b.r-contact.radius)*Math.max(0, 1-age/.18)**2;
    // The gold centers sit up to .235 beyond the orbit. A .32 minimum
    // keeps even the smallest pulse reachable on every sweep.
    const swell = Math.cos(phase+b.phase*TAU);
    // Leave the centre and a full early catch on swept Thunder skips.
    if (b.swept) return b.r*(.86+.14*swell);
    // A moving core can cross the foot against the wind. Keep the
    // smallest storm face usable at that higher relative speed.
    if (run.course.region === 5 && !b.gold) return .215 + (b.r-.215)*(.5+.5*swell);
    return b.gold ? .32 + (b.r-.32)*(.5+.5*swell) : b.r*(.7+.3*swell);
  };
  // Seat the new pin at the centre, freeing the other foot immediately.
  const settle = contact ? Math.max(0, 1 - age/.15)**2 : 0;
  const x = pivotX + (contact ? contact.x - pivot.x : 0) * settle;
  const y = level(pivot) + (contact ? contact.dy : 0) * settle;
  // Blend the small angular offset slowly enough to keep turning clockwise
  // even after catching the trailing edge of the widest stone.
  const turn = Math.max(0, 1 - age/.39);
  const spin = run.mode === 'clear' ? 0 : pivot.turn * TAU * age / period;
  const heading = angle + spin + (contact ? contact.error * turn*turn * (3-2*turn) : 0);
  const reach = pivot.reach || 1;
  const tip = { x: x + reach*Math.cos(heading), y: y + reach*Math.sin(heading) };
  // A striped bar sweeps the trailing side of horizontal skips. Its phase
  // follows the swing, so every pass still has a clean centre and bypass.
  const bar = pivot.sweep ? .39 + (pivot.sweepOffset || 0) - .22*Math.cos(heading-.42) : 0;
  const blocked = b => b === pivot.sweep && tip.y >= b.y+bar;
  const gap = b => Math.hypot(b.x-tip.x, level(b)-tip.y) - radius(b);
  const next = departed > 0 ? pivot.next.filter(b => b !== flight) : targets(pivot, run.power);
  const hit = next.find(b => gap(b) <= 0 && !blocked(b));
  // Judge timing within the usable arc, including an off-centre pass.
  function arcFor(b, fromX = x, fromY = y) {
    const dx = b.x-fromX, dy = level(b)-fromY, d = Math.hypot(dx, dy);
    const span = Math.acos(Math.min(1, (reach*reach + d*d - radius(b)**2)/(2*reach*d)));
    return { bearing: Math.atan2(dy, dx), span };
  }
  function turnFor(b) {
    if (b.split) return Math.sin(heading-arcFor(b).bearing) < 0 ? -1 : 1;
    return run.course.carry ? pivot.turn : b.turn;
  }
  const arc = hit && arcFor(hit);
  if (hit?.split) {
    // Each half has its own perfectly centred landing.
    arc.span /= 2;
    arc.bearing += turnFor(hit)*arc.span;
  }
  const perfect = !!arc && Math.cos(heading-arc.bearing) >= Math.cos(.4*arc.span);
  return { x, y, pivotX, departed, heading, tip, hit, reach, next, pivot, power: run.power, perfect, level, gap, bar, blocked, arcFor, radius, turnFor };
}

// Replay just the chosen pad against the same active clock and contact
// geometry. Ignore glances under 60 ms. The count is capped for the result text.
const grace = .020;
function missedPasses(run, target) {
  const until = run.age - grace;
  const inside = age => pose({ ...run, age }).hit === target;
  let count = 0;
  let opened = inside(0) ? 0 : null;
  for (let t = 0; t < until && count < 2;) {
    const end = Math.min(until, t + .008);
    const on = inside(end);
    if (on !== (opened !== null)) {
      // Refine both rims so the threshold doesn't depend on frame rate.
      let lo = t, hi = end;
      for (let j = 0; j < 12; j++) {
        const mid = (lo + hi) / 2;
        if (inside(mid) === on) hi = mid;
        else lo = mid;
      }
      if (on) opened = hi;
      else {
        if (hi - opened >= .060 - .000002) count++;
        opened = null;
      }
    }
    t = end;
  }
  return count;
}

// Find the end of the first real pass off a cracked pad, including
// moving anchors, then honour the ordinary rim grace.
function breakTime(run) {
  let opened = false;
  for (let t = 0; t <= run.period; t += .004) {
    if (pose({ ...run, age:t }).hit) opened = true;
    else if (opened) return t + grace;
  }
  return Infinity;
}

// A press up to 20 ms either side of a real crossing can catch its rim.
// Sample the same orbit and tide. The drawn pose and perfect arc stay exact.
export function plant(run, sample) {
  const { tip, heading, perfect, level, gap } = sample;
  if (run.age > run.breakAt) return { ...run, mode:'miss', reason:'Crumbled!' };
  let hit = sample.hit;
  if (!hit) {
    for (const offset of [-grace, grace]) {
      const age = run.age + offset;
      if (age < 0) continue;
      const pad = pose({ ...run, age }).hit;
      if (pad && !sample.blocked(pad) && gap(pad) <= .12) {
        hit = pad;
        break;
      }
    }
  }
  if (!hit) {
    let near;
    for (const b of sample.next) {
      if (gap(b) <= .17 && (!near || gap(b) < gap(near))) near = b;
    }
    let reason = 'Splash!';
    if (near) {
      const target = Math.atan2(level(near)-sample.y, near.x-sample.x);
      reason = run.pivot.turn*Math.sin(target-heading) > 0 ? 'Too early!' : 'Too late!';
    }
    if (near && sample.blocked(near) && gap(near) <= 0) reason = 'Swept!';
    return { ...run, mode: 'miss', near, reason };
  }
  const { course } = run;
  const bearing = Math.atan2(level(hit)-level(run.pivot), hit.x-sample.pivotX);
  const missed = run.passes < 2 || hit.rush ? missedPasses(run, hit) : 0;
  const passes = Math.min(2, run.passes + missed);
  const power = charge(hit, run.power, missed > 0);
  // Only the dial lets the player choose. Judge the outgoing arc between
  // pad centres, allowing either turn for a straight line.
  const longArc = run.longArc || (!!run.pivot.split &&
    run.pivot.turn * Math.sin(bearing - run.angle) < -1e-9);
  // A shortcut pays the difference on entry, never again at the merge.
  // Procedural forks declare the actual hop difference at the branch.
  const progress = course.endless ? 1 + (hit.skip || 0) : run.pivot.remaining - hit.remaining;
  // A chosen pad's first usable pass counts on either dial half.
  const stars = hit !== course.end ? 0 : passes ? 1 : run.hops + 1 === course.first.minimum ? 3 : 2;
  const landed = {
    passes, longArc, stars, power,
    course, pivot: course.carry || hit.split ? { ...hit, turn: sample.turnFor(hit) } : hit,
    previous: run.pivot, angle: bearing + Math.PI,
    contact: { x: tip.x, dy: tip.y-level(hit), perfect, credit: perfect ? progress : 0, radius: sample.radius(hit),
      error: Math.atan2(Math.sin(heading-bearing), Math.cos(heading-bearing)) },
    period: hit.tempo || course.pace - course.gain * hit.metres / course.length, age: 0, elapsed: run.elapsed+run.age,
    hops: run.hops + 1, perfects: run.perfects + Number(perfect),
    mode: hit === course.end ? 'clear' : 'swing',
  };
  if (hit.fly) landed.contact.offset = level(hit)-hit.y;
  if (hit.channel !== undefined && hit.drift) {
    landed.contact.trip = ((run.contact?.trip || 0) + run.age/run.period)%1;
  }
  if (hit.gear || run.engaged) landed.engaged = true;
  if (hit.crumble) landed.breakAt = breakTime(landed);
  return landed;
}
