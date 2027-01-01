export const starRow = n => '★'.repeat(n) + '☆'.repeat(3-n);

// Two compositions of the same coastline. Coordinates are percentages.
const wide = [[8,62],[17,29],[27,56],[39,70],[48,33],[60,60],[72,39],[84,69],[92,28]];
const tall = [[17,86],[50,80],[82,86],[82,54],[50,47],[17,55],[17,21],[50,14],[82,21]];
// The route snakes back across the northern half of the chart.
const landmarks = [
  // drawing, size, wide x/y, portrait x/y
  ['beacon',16,7,25,72,74], ['islet',20,24,83,16,73], ['boat',10,15,52,34,93],
  ['islet',14,28,23,62,94], ['vent',23,59,26,27,40], ['vent',13,38,36,72,62],
  ['cloud',24,70,81,97,31], ['cloud',21,88,49,3,7], ['cloud',15,95,80,53,28],
  ['cloud',17,77,19,82,12], ['balloon',19,94,61,19,9],
  ['iceberg',24,92,25,21,75], ['iceberg',14,78,81,86,75], ['seal',16,85,54,68,92],
  ['temple',24,40,25,80,41], ['pillar',14,62,32,26,62], ['pillar',15,48,82,13,43],
  ['thunder',20,6,62,84,10], ['thunder',15,24,17,50,29], ['stormEye',18,29,82,18,12],
  ['mill',21,8,53,4,22], ['clock',18,68,62,68,19], ['mill',15,95,74,95,82]
];
const ns = 'http://www.w3.org/2000/svg';
const el = tag => document.createElement(tag);
const svg = tag => document.createElementNS(ns, tag);
const position = (item, [x,y]) => {
  item.style.left = x + '%';
  item.style.top = y + '%';
};

export function buildMap(courses, records, choose) {
  const world = document.querySelector('#world');
  const atlas = document.querySelector('#atlas');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const art = landmarks.map(([name, size]) => {
    const icon = svg('svg'), use = svg('use');
    icon.setAttribute('viewBox', '0 0 120 120');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('class', 'landmark');
    icon.style.width = 'min(' + size*3/7 + 'cqh,' + size + 'cqw)';
    use.setAttribute('href', './art.svg#' + name);
    icon.append(use);
    atlas.append(icon);
    return icon;
  });
  const path = document.querySelector('#trail');
  const links = courses.slice(1).map(() => {
    const line = svg('path'), dots = svg('path');
    path.append(line, dots);
    return [line, dots];
  });
  const pick = document.querySelector('#pick');
  function showBest(i) {
    const { perfects, streak, hops } = records[i];
    pick.firstChild.textContent = courses[i].name + ' · Best' + (Number.isFinite(hops) ? ' '+hops+' hops' : '');
    pick.lastChild.textContent = 'Perfects ' + (perfects ?? '—') + ' · Streak ' + (streak === null ? '—' : '×'+streak);
  }
  const nodes = courses.map((course,i) => {
    const pin = el('button'), number = el('b'), label = el('span');
    pin.className = 'pin';
    number.textContent = i+1;
    label.textContent = course.name;
    if (i<9) pin.setAttribute('aria-keyshortcuts', String(i+1));
    pin.append(number, label, el('small'));
    pin.addEventListener('focus', () => showBest(i));
    pin.addEventListener('mouseenter', () => showBest(i));
    pin.addEventListener('mouseleave', () => {
      const index = nodes.indexOf(world.querySelector('.pin:focus') || world.querySelector('.pin[aria-current=true]'));
      if (index >= 0) showBest(index);
    });
    pin.addEventListener('click', () => choose(i));
    atlas.append(pin);
    return pin;
  });

  function layout() {
    const vertical = portrait.matches;
    const half = vertical ? tall : wide;
    // Each original panel spans three bands. The northern works occupy one.
    const coords = half.map(([x,y])=>[x,(400+3*y)/7])
      .concat(half.map(([x,y])=>[100-x,(100+3*y)/7]),
        vertical ? [[17,7],[50,5],[83,7]] : [[22,5.6],[51,5.6],[84,5.6]]);
    landmarks.forEach(([, ,x,y,u,v], i) => {
      const start = i<11 ? 400 : i<20 ? 100 : 0;
      const size = i<20 ? 3 : 1;
      position(art[i],[vertical ? u : x, (start + size*(vertical ? v : y))/7]);
    });
    nodes.forEach((node,i) => {
      position(node, coords[i]);
      if (!i) return;
      const [x,y] = coords[i-1], [u,v] = coords[i];
      const bend = vertical && i%3===0 ? (x<50 ? -9 : 9) : (i%2 ? -4 : 4);
      const mid = !vertical && i===20 ? .5 : (y+v)/2;
      const d = 'M'+x+' '+y+' Q'+((x+u)/2+bend)+' '+mid+' '+u+' '+v;
      for (const line of links[i-1]) line.setAttribute('d',d);
    });
  }
  layout();
  portrait.addEventListener('change', layout);

  function reveal(pin) {
    if (!pin) return;
    // Frame a complete half of the route where it fits. On very short
    // screens keep the active pin and its label in the visible strip.
    const top = world.scrollHeight - world.clientHeight;
    const i = nodes.indexOf(pin);
    world.scrollTop = top > world.clientHeight*1.4 ? pin.offsetTop - world.clientHeight/2 :
      i < 9 ? top : i < 18 ? world.scrollHeight/7 : 0;
  }
  new ResizeObserver(() => {
    if (world.clientHeight) reveal(world.querySelector('.pin:focus') || world.querySelector('.pin[aria-current=true]'));
  }).observe(world);

  const advance = document.querySelector('#advance');
  advance.addEventListener('click', () => choose(Number(advance.value)));

  function open(index) {
    const best = records.map(record => record.hops);
    // Follow the last played crossing, independent of hover or keyboard focus.
    const inRun = !document.querySelector('#close').hidden;
    const next = inRun || Number.isFinite(best[index]) ? index+1 : index;
    advance.hidden = !courses[next];
    document.querySelector('#mapTitle').hidden = !advance.hidden;
    if (!advance.hidden) {
      advance.value = next;
      advance.textContent = 'Next level · ' + (next+1) + ' ›';
      advance.setAttribute('aria-label', 'Next level · ' + (next+1) + '. ' + courses[next].name);
    }
    const progress = document.querySelector('#progress');
    progress.textContent = best.filter(Number.isFinite).length + ' / ' + courses.length;
    progress.setAttribute('aria-label', progress.textContent + ' crossings cleared');
    nodes.forEach((pin,i) => {
      const done = Number.isFinite(best[i]);
      pin.classList.toggle('cleared', done);
      pin.lastChild.textContent = done ? starRow(records[i].stars) : '';
      pin.setAttribute('aria-current', String(i===index));
      pin.setAttribute('aria-label', (i+1)+'. '+courses[i].name+
        (done ? ', cleared, best '+best[i]+' hops, '+records[i].stars+' of 3 stars' : ', '+courses[i].length+' metres')+
        (records[i].perfects === null ? '' : ', best '+records[i].perfects+' perfects, streak '+records[i].streak));
      if (links[i]) links[i][1].classList.toggle('lit', done);
    });
    showBest(index);
    nodes[index].focus({ preventScroll:true });
    reveal(nodes[index]);
  }

  world.addEventListener('keydown', event => {
    const i = nodes.indexOf(event.target);
    if (i<0) return;
    const delta = {ArrowRight:1, ArrowLeft:-1, ArrowUp:1, ArrowDown:-1}[event.key];
    const jump = { Home:0, End:nodes.length-1, PageUp:Math.min(i+9,nodes.length-1), PageDown:Math.max(i-9,0) };
    if (!delta && jump[event.key] === undefined) return;
    event.preventDefault();
    const target = nodes[jump[event.key] ?? (i+delta+nodes.length)%nodes.length];
    target.focus({ preventScroll:true });
    const y=target.offsetTop-world.scrollTop;
    if (!delta || (i===17 && target===nodes[18]) || y<50 || y>world.clientHeight-84) reveal(target);
  });
  return open;
}
