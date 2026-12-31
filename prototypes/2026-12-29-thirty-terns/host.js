// Static browser bridge. Blood owns the flight, drawing and UI state.
const main = document.querySelector('main');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const decoder = new TextDecoder();
const colors = new Map();
const session = new Map();
let viewWidth, wasm, state, gradient, wide, pointer, frameId;

function color(n) {
  if (!colors.has(n)) colors.set(n, '#' + (n >>> 0).toString(16).padStart(8, '0'));
  return colors.get(n);
}

// Read each borrowed slice before returning to Wasm.
const text = (p, n) => decoder.decode(new Uint8Array(wasm.memory.buffer, p, n));
const node = (p, n) => document.getElementById(text(p, n));
const env = {
  canvas_save: () => ctx.save(),
  canvas_restore: () => ctx.restore(),
  canvas_translate: (x, y) => ctx.translate(x, y),
  canvas_rotate: a => ctx.rotate(a),
  canvas_scale: (x, y) => ctx.scale(x, y),
  canvas_alpha: a => { ctx.globalAlpha = a; },
  canvas_begin: () => ctx.beginPath(),
  canvas_move: (x, y) => ctx.moveTo(x, y),
  canvas_line: (x, y) => ctx.lineTo(x, y),
  canvas_quad: (a, b, x, y) => ctx.quadraticCurveTo(a, b, x, y),
  canvas_curve: (a, b, c, d, x, y) => ctx.bezierCurveTo(a, b, c, d, x, y),
  canvas_close: () => ctx.closePath(),
  canvas_clip: () => ctx.clip(),
  canvas_ellipse: (x, y, rx, ry) => ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI),
  canvas_fill: c => { ctx.fillStyle = color(c); ctx.fill(); },
  canvas_stroke: (c, w) => { ctx.strokeStyle = color(c); ctx.lineWidth = w; ctx.stroke(); },
  canvas_dash: (length, gap) => ctx.setLineDash([length, gap]),
  canvas_linear: (x, y, u, v) => { gradient = ctx.createLinearGradient(x, y, u, v); },
  canvas_radial: (x, y, r) => { gradient = ctx.createRadialGradient(x, y, 0, x, y, r); },
  canvas_stop: (at, c) => gradient.addColorStop(at, color(c)),
  canvas_gradient: (x, y, w, h) => { ctx.fillStyle = gradient; ctx.fillRect(x, y, w, h); },
  dom_text: (p, n, q, m) => { node(p, n).textContent = text(q, m); },
  dom_show: (p, n, show) => { node(p, n).hidden = !show; },
  dom_class(p, n, q, m, on) {
    const element = node(p, n), name = text(q, m);
    element.classList.toggle(name, !!on);
    if (name === 'chosen') element.setAttribute('aria-pressed', String(!!on));
  },
  dom_disable: (p, n, disabled) => { node(p, n).disabled = !!disabled; },
  dom_focus: (p, n) => node(p, n).focus({ preventScroll: true }),
  storage_read(p, n) {
    const key = text(p, n);
    let value = session.get(key) || 0;
    try {
      const saved = Number(localStorage.getItem(key));
      if (Number.isInteger(saved) && saved >= 0 && saved <= 0xffffffff) value = Math.max(value, saved);
    } catch { /* Storage can be disabled. */ }
    return value;
  },
  storage_write(p, n, value) {
    const key = text(p, n);
    session.set(key, value);
    try { localStorage.setItem(key, value); } catch { /* Use session values. */ }
  }
};

function release() {
  pointer = null;
  wasm.tern_up(state);
}

// Rotate the whole canvas and invert the same transform for pointer events.
function fit() {
  const free = main.clientHeight - document.querySelector('header').offsetHeight -
    document.querySelector('footer').offsetHeight - 2 * parseFloat(getComputedStyle(main).gap);
  // Show less of the distant coast on narrow phones so the birds stay legible.
  // The same view width maps touches back to chart coordinates.
  const sideways = canvas.parentElement.classList.contains('sideways');
  wide = sideways || main.clientWidth > free;
  const [w, h] = wide ? [sideways && main.clientWidth < 500 ? 490 : H, W] : [W, H];
  viewWidth = w;
  const scale = Math.min(main.clientWidth / w, Math.max(1, free) / h);
  main.style.setProperty('--w', scale * w + 'px');
  main.style.setProperty('--h', scale * h + 'px');
  const pixels = Math.min(devicePixelRatio, 2) * scale;
  canvas.width = Math.round(w * pixels);
  canvas.height = Math.round(h * pixels);
  ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
  if (wide) { ctx.translate(H, 0); ctx.rotate(Math.PI / 2); }
  ctx.lineJoin = ctx.lineCap = 'round';
  release();
  wasm.tern_draw(state, quiet.matches);
}

function point(event, handler) {
  const r = canvas.getBoundingClientRect();
  const u = (event.clientX - r.left) / r.width, v = (event.clientY - r.top) / r.height;
  if (wide) handler(state, v * W, H - u * viewWidth);
  else handler(state, u * W, v * H);
}

const byId = id => document.getElementById(id);
const sheet = byId('break');
let playing = false;

function pauseFlight() {
  if (sheet.open) return;
  cancelAnimationFrame(frameId);
  pointer = null;
  wasm.tern_pause(state);
  byId('breakTitle').textContent = playing ? 'Paused' : 'Sound';
  byId('resume').textContent = playing ? 'Resume' : 'Done';
  byId('options').hidden = !playing;
  sheet.showModal();
}

function resume() {
  sheet.close();
  if (playing) frameId = requestAnimationFrame(frame);
}

function frame(now) {
  if (wasm.tern_frame(state, now, quiet.matches)) frameId = requestAnimationFrame(frame);
  else { playing = false; release(); }
}

function open(action) {
  cancelAnimationFrame(frameId);
  playing = !!wasm.tern_open(state, action);
  fit();
  if (playing) frameId = requestAnimationFrame(frame);
}

async function boot() {
  const response = await fetch('./terns.wasm');
  if (!response.ok) throw new Error('Unable to load terns.wasm');
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), { env });
  wasm = instance.exports;
  wasm.__wasm_call_ctors();
  state = wasm.blood_alloc(wasm.tern_size(), 16);
  if (!state) throw new Error('Unable to allocate a flight');
  canvas.onpointerdown = e => {
    if (pointer != null || e.button !== 0) return;
    e.preventDefault();
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    point(e, wasm.tern_down);
  };
  canvas.onpointermove = e => { if (pointer === e.pointerId) point(e, wasm.tern_move); };
  canvas.onpointerup = e => {
    if (pointer !== e.pointerId) return;
    point(e, wasm.tern_move);
    release();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = e => {
    if (pointer === e.pointerId) release();
  };
  canvas.oncontextmenu = e => e.preventDefault();
  for (const button of main.querySelectorAll('button[value]')) button.onclick = () => open(+button.value);
  byId('restart').onclick = byId('sound').onclick = pauseFlight;
  byId('resume').onclick = resume;
  byId('again').onclick = () => { sheet.close(); open(1); };
  byId('menu').onclick = () => { sheet.close(); open(8); };
  sheet.oncancel = e => { e.preventDefault(); resume(); };
  window.addEventListener('blur', () => { if (playing) pauseFlight(); });
  document.addEventListener('keydown', e => {
    if (sheet.open || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (playing && e.key.toLowerCase() === 'r') { open(1); return; }
    const id = { Escape: playing ? 'restart' : 'route', ArrowLeft: 'previous', ArrowRight: 'forward' }[e.key];
    const button = id && document.getElementById(id);
    if (button && !button.closest('[hidden]')) {
      e.preventDefault();
      button.click();
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pauseFlight(); });
  new ResizeObserver(fit).observe(main);
  open(8);
}

boot().catch(error => {
  document.getElementById('hint').textContent = 'Couldn’t start Thirty Terns. Reload the page to try again.';
  console.error(error);
});
