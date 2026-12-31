// Two compositions of the same coastline. Coordinates are percentages.
const wide = [[8,62],[17,29],[27,56],[39,70],[48,33],[60,60],[72,39],[84,69],[92,28]];
const tall = [[17,86],[50,80],[82,86],[82,54],[50,47],[17,55],[17,21],[50,14],[82,21]];
const landmarks = [
  // drawing, size, wide x/y, portrait x/y
  ['beacon',16,7,25,72,74], ['islet',20,24,83,16,73], ['boat',10,15,52,34,93],
  ['islet',14,28,23,62,94], ['vent',23,59,26,27,40], ['vent',13,38,36,72,62],
  ['cloud',24,70,81,97,31], ['cloud',21,88,49,3,7], ['cloud',15,95,80,53,28],
  ['cloud',17,77,19,82,12], ['balloon',19,94,61,19,9]
];
const places = ['Sunlit Shoals', 'Ember River', 'Cloudbank'];
const ns = 'http://www.w3.org/2000/svg';
const el = tag => document.createElement(tag);
const svg = tag => document.createElementNS(ns, tag);
const position = (item, [x,y]) => {
  item.style.left = x + '%';
  item.style.top = y + '%';
};

export function buildMap(courses, best, choose) {
  const world = document.querySelector('#world');
  const portrait = matchMedia('(max-aspect-ratio: 1/1)');
  const art = landmarks.map(([name, size]) => {
    const icon = svg('svg'), use = svg('use');
    icon.setAttribute('viewBox', '0 0 120 120');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('class', 'landmark');
    icon.style.width = 'min(' + size + 'cqh,' + size + 'cqw)';
    use.setAttribute('href', './art.svg#' + name);
    icon.append(use);
    world.append(icon);
    return icon;
  });
  const titles = places.map(name => {
    const title = el('h3');
    title.textContent = name;
    world.append(title);
    return title;
  });
  const path = document.querySelector('#trail');
  const links = courses.slice(1).map(() => {
    const line = svg('path'), dots = svg('path');
    path.append(line, dots);
    return [line, dots];
  });
  const nodes = courses.map((course,i) => {
    const pin = el('button'), number = el('b'), label = el('span');
    pin.className = 'pin';
    number.textContent = i+1;
    label.textContent = course.name;
    pin.setAttribute('aria-keyshortcuts', String(i+1));
    pin.append(number, label, el('small'));
    pin.addEventListener('click', () => choose(i));
    world.append(pin);
    return pin;
  });

  function layout() {
    const vertical = portrait.matches;
    const coords = vertical ? tall : wide;
    landmarks.forEach(([, ,x,y,u,v], i) => position(art[i],vertical ? [u,v] : [x,y]));
    titles.forEach((title,i) => position(title, vertical ? [50,71-i*33.33] : [16.7+i*33.33,9]));
    nodes.forEach((node,i) => {
      position(node, coords[i]);
      if (!i) return;
      const [x,y] = coords[i-1], [u,v] = coords[i];
      const bend = vertical && i%3===0 ? (x<50 ? -9 : 9) : (i%2 ? -4 : 4);
      const d = 'M'+x+' '+y+' Q'+((x+u)/2+bend)+' '+((y+v)/2)+' '+u+' '+v;
      for (const line of links[i-1]) line.setAttribute('d',d);
    });
  }
  layout();
  portrait.addEventListener('change', layout);

  function open(index) {
    const progress = document.querySelector('#progress');
    progress.textContent = best.filter(Number.isFinite).length + ' / 9';
    progress.setAttribute('aria-label', progress.textContent + ' crossings cleared');
    titles.forEach((title,i) => {
      const earned = best.slice(3*i,3*i+3).every(Number.isFinite);
      title.textContent = (earned ? '⚑ ' : '') + places[i];
      title.classList.toggle('earned', earned);
    });
    nodes.forEach((pin,i) => {
      const done = Number.isFinite(best[i]);
      pin.classList.toggle('cleared', done);
      pin.lastChild.textContent = done ? best[i] + ' hops' : '';
      pin.setAttribute('aria-current', String(i===index));
      pin.setAttribute('aria-label', (i+1)+'. '+courses[i].name+', '+places[Math.floor(i/3)]+
        (done ? ', cleared, best '+best[i]+' hops' : ', '+courses[i].length+' metres'));
      if (links[i]) links[i][1].classList.toggle('lit', done);
    });
    nodes[index].focus({ preventScroll:true });
  }

  world.addEventListener('keydown', event => {
    const i = nodes.indexOf(event.target);
    if (i<0) return;
    const delta = {ArrowRight:1, ArrowLeft:-1, ArrowUp:1, ArrowDown:-1}[event.key];
    if (!delta) return;
    event.preventDefault();
    nodes[(i+delta+nodes.length)%nodes.length].focus({ preventScroll:true });
  });
  return open;
}
