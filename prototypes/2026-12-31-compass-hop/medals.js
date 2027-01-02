// Last release with unversioned saves (b3555eec). Freeze its name, hop
// bounds and graph ID. A new course can have the same name AND minimum.
const previous = {
  Shoal:[8,9,'mrulyd-1gxf8zf'], Buoys:[9,9,'1xcc2so-n6xiqc'], Pearls:[11,12,'1plogi3-z8zxsv'],
  Cove:[17,20,'1a3d108-1q2yk0'], Estuary:[15,24,'14d8r6p-19exhf1'], Weave:[14,20,'1k9fsia-4fav8s'],
  Bobbing:[9,9,'llekn5-85rzhl'], Drift:[15,17,'1ney3n9-127ug8h'], Quickstep:[21,23,'jvp7t1-14mcrcv'],
  Bounce:[23,23,'1kska1a-eg636o'], Tugboat:[16,18,'lu4jfj-nssx29'], Duet:[21,24,'gzuqbn-1pkm7jv'],
  Eddy:[19,24,'widxg5-1r3d3qn'], Riptide:[20,22,'1qhkbrt-tsipw1'], Ladder:[19,28,'16dc1la-fluvto'],
  Cairns:[13,18,'zpg732-1bvob02'], Tailwind:[17,23,'zskt8-11notpg'], Flash:[20,21,'yknkrc-3vd964'],
  Rink:[15,16,'1uskrx2-jhb58w'], Floes:[18,20,'pudfpz-q1ndu9'], Skate:[17,18,'1twfqwe-fy4bew'],
  Slalom:[20,22,'17cfzge-1de1l0w'], Icefall:[19,23,'1ax3d7b-1jw9j1v'], Fracture:[25,26,'c6ykh8-bkuqxg'],
  Gates:[10,10,'68b5y7-1ki4zw3'], Vesper:[20,20,'kkd3oi-1ah1ytk'], Glyph:[20,23,'4npih1-199q96j'],
  Orbit:[22,25,'1jj1pps-1bnewlc'], Solstice:[15,15,'1j0fq8c-qy78dc'], Eclipse:[26,29,'z99xjo-3zzh30'],
  Surge:[11,11,'1po06za-bbw7b2'], Tandem:[20,21,'1gs0nx0-10rey80'], Squall:[21,24,'1jptf6w-13x2q2c'],
  Thunder:[18,25,'7kzk6r-1hvs3zt'], Tempest:[18,21,'1j209z9-156hah9'], Monsoon:[20,24,'2cshdn-k4rdp3'],
  Vault:[22,28,'1hp5c9x-wge0oj'], Winder:[23,33,'1sbaihl-19mxrlr'], Relay:[23,30,'m8r63n-1761sv1'],
  Clutch:[23,27,'5j9pg3-1eavswb'], Rush:[29,36,'1a5r1ii-p74ops'], Dynamo:[48,61,'1rsjvc4-914lg6'],
};

// Map order and presentation do not affect this playable layout ID.
// Round trig noise so the same graph has the same ID across browsers.
export function routeId(course) {
  const { first, length, pace, gain, wave, revision } = course;
  const pads = [first, ...first.ahead].sort((a,b) => a.id-b.id);
  const layout = pads.map(p => Object.keys(p).sort()
    .filter(k => !['ahead','cost','track','axis','skin'].includes(k))
    .map(k => [k, p[k]]));
  const text = JSON.stringify([revision, length, pace, gain, wave, layout], (k, v) =>
    typeof v === 'number' ? Math.round(v*1e6) : v?.id ?? v);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36);
}

// A streak can start anywhere. Bound it by the most progress a connected
// chain of this many perfect landings can cover on the actual course.
function streakLimit(first, perfects) {
  const pads = [first, ...first.ahead];
  let best = new Map(pads.map(a => [a, 0]));
  for (let i = 0; i < perfects; i++) {
    best = new Map(pads.map(a => [a, Math.max(0, ...a.next.map(b =>
      a.remaining - b.remaining + best.get(b)))]));
  }
  return Math.max(...best.values());
}

const whole = n => Number.isSafeInteger(n) && n >= 0;
const positive = n => whole(n) && n > 0;
function parse(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function addHistory(items, label, hops, stars, pair) {
  const cleared = positive(hops);
  const attempted = whole(pair?.perfects) && whole(pair.streak);
  if (!cleared && !attempted) return;
  let text = cleared ? hops + ' hops' : 'Unfinished';
  if (cleared && /^[0-3]$/.test(stars)) text += ' · ' + stars + '/3 stars';
  if (attempted) text += '\n' + pair.perfects + (pair.perfects === 1 ? ' perfect' : ' perfects') +
    ' · ×' + pair.streak + ' streak';
  items.push({ label, text });
}

function mergePair(best, pair, first) {
  if (whole(pair?.perfects) && pair.perfects <= first.remaining && whole(pair.streak) &&
      pair.streak <= (pair.version === 2 ? streakLimit(first, pair.perfects) : pair.perfects)) {
    best.perfects = Math.max(best.perfects ?? 0, pair.perfects);
    best.streak = Math.max(best.streak ?? 0, pair.streak);
  }
}

// Keep all old keys read-only. One slot per layout also preserves a later
// return to a previous layout. Only an actual clean clear can earn 2 or 3.
export function openRecord(course) {
  const { name, first } = course;
  const id = routeId(course);
  const key = 'compass-hop:medals:' + name;
  const history = [];
  const best = { hops:Infinity, clean:Infinity, stars:0, perfects:null, streak:null };
  const read = field => {
    try { return localStorage.getItem('compass-hop:' + field + ':' + name); }
    catch { return null; }
  };

  // Some old keys still mirror the shorter course's archived snapshot.
  const short = parse(read('short'));
  if (short) addHistory(history, 'Short route', short.hops, short.stars, parse(short.perfect));
  const [min, max, priorId] = previous[name] || [];
  const old = Number(read('best'));
  const raw = read('perfect');
  const pair = raw === short?.perfect ? null : parse(raw);
  const cleared = positive(old) && old >= min && old <= max && old !== short?.hops;
  // An outside clear can still have a stale star key from a short course.
  addHistory(history, 'Old rules', cleared ? old : null, old === min ? read('stars') : 0, pair);
  if (id === priorId) {
    // A clear is proof of finishing, never of the new pass criteria.
    if (cleared) best.hops = old;
    if (pair?.route == null || pair.route === min) mergePair(best, pair, first);
  }

  const versions = () => {
    const saved = parse(read('medals'));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  };
  const slots = versions();
  let past = 0;
  for (const [other, item] of Object.entries(slots)) {
    if (other !== id && item) addHistory(history, 'Earlier layout ' + (++past), item.hops, item.stars, item);
  }
  function merge(item) {
    if (item?.minimum !== first.minimum) return;
    if (whole(item.hops) && item.hops >= first.minimum && item.hops <= first.remaining) {
      best.hops = Math.min(best.hops, item.hops);
      if (whole(item.clean) && item.clean >= item.hops && item.clean <= first.remaining) {
        best.clean = Math.min(best.clean, item.clean);
      }
    }
    mergePair(best, item, first);
  }
  function rate() {
    best.stars = best.hops === Infinity ? 0 : best.clean === Infinity ? 1 : best.clean === first.minimum ? 3 : 2;
  }
  merge(slots[id]);
  rate();

  function finish(run, longest) {
    // Read again in case a second tab finished this crossing.
    const current = versions();
    merge(current[id]);
    if (run.mode === 'clear') {
      best.hops = Math.min(best.hops, run.hops);
      if (!run.passes) best.clean = Math.min(best.clean, run.hops);
    }
    best.perfects = Math.max(best.perfects ?? 0, run.perfects);
    best.streak = Math.max(best.streak ?? 0, longest);
    rate();
    const item = { minimum:first.minimum, version:2, ...best };
    // JSON encodes unearned (Infinity) hop counts as null.
    try { localStorage.setItem(key, JSON.stringify({ ...current, [id]:item })); }
    catch { /* Session records still work without storage. */ }
    return best;
  }
  return { best, history, finish };
}
