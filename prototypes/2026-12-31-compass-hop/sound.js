// Short, original mechanical sounds. One mono buffer per gesture, generated
// on first use. Fast retries release the preceding tail instead of stacking.
const toggle = document.querySelector('#sound');
const key = 'compass-hop:muted';
const clips = new Map();
let context, voice, muted = false;
try { muted = localStorage.getItem(key) === '1'; } catch { /* optional */ }

function make(kind, accent) {
  const rate = context.sampleRate;
  const fail = kind.startsWith('miss') || kind.startsWith('rim');
  const duration = fail ? .54 : kind === 'clear' ? .5 : kind === 'perfect' ? .21 : .15;
  const buffer = context.createBuffer(1, Math.ceil(rate*duration), rate);
  const data = buffer.getChannelData(0);

  // Linear pitch sweep or a band of filtered grit, with a short soft attack.
  function layer(delay, length, level, start, end, grit = false) {
    let phase = 0, low = 0;
    const offset = Math.floor(rate*delay);
    for (let n = 0; n < rate*length && n+offset < data.length; n++) {
      const t = n/rate, u = t/length;
      const f = start + (end-start)*u;
      let v;
      if (grit) {
        low += (Math.random()*2 - 1 - low) * Math.min(1, 6*f/rate);
        v = low;
      } else {
        phase += 2*Math.PI*f/rate;
        v = Math.sin(phase);
      }
      data[n+offset] += v * level * Math.min(1,t*650) * (1-u)**3;
    }
  }
  if (fail) {
    // A rim scrape precedes the fall. Water pops, lava spits, clouds hiss.
    if (kind.startsWith('rim')) {
      layer(0, .105, .24, 1400, 270);
      layer(.012, .12, .33, 5800, 950, true);
    }
    layer(.025, .29, .23, 335, 52);
    if (kind.endsWith('0')) {
      layer(.04, .38, .43, 1800, 4900, true);
      for (let i=0; i<7; i++) layer(.065+i*.05, .11, .13, 310+i*69, 660+i*151);
    } else if (kind.endsWith('1')) {
      layer(.03, .51, .27, 7400, 3700, true);
      for (let i=0; i<9; i++) layer(.047+i*i*.0055, .045, .21, 2000, 650, true);
    } else if (kind.endsWith('3')) {
      layer(0, .09, .34, 7900, 2700, true);
      layer(.035, .21, .14, 2630, 1140);
      layer(.085, .31, .25, 1200, 3700, true);
    } else if (kind.endsWith('4')) {
      for (let i=0; i<4; i++) layer(.04+i*.08, .19, .32-i*.045, 1750, 180, true);
      layer(.05, .29, .22, 132, 65);
    } else if (kind.endsWith('5')) {
      layer(.015, .19, .3, 3400, 110);
      layer(.025, .38, .43, 8600, 720, true);
    } else {
      layer(.04, .49, .4, 3100, 180, true);
      layer(.09, .43, .12, 1150, 100);
    }
  } else {
    // Latch, weighted heel, then the lighter second joint.
    layer(0, .032, .32, 5400, 1600, true);
    layer(0, .044, .16, 1480, 740);
    if (kind === 'select' || kind === 'retry') {
      layer(.013, .12, .16, 400, kind === 'retry' ? 1320 : 635);
    } else {
      layer(0, .14, .27, 225, 58);
      layer(.024, .056, .18, 670, 310);
      if (kind === 'edge') {
        layer(.034, .1, .35, 3900, 940, true);
        layer(.045, .08, .13, 1010, 485);
      }
      if (kind === 'perfect' || kind === 'charge' || kind === 'clear') {
        layer(.012, .19, .15, 1100, 1080);
        layer(.012, .115, .064, 2240, 2150);
        if (accent) {
          // Brighter, inharmonic metal over the same latch, all in one hit.
          layer(.004, .061, .024*accent, 4180, 3510, true);
          layer(.009, .087 + .02*accent, .021*accent, 2860, 2800);
        }
        if (kind === 'clear') {
          layer(.09, .31, .16, 1420, 1430);
          layer(.17, .32, .13, 1820, 1840);
        }
      }
    }
  }
  for (let i=0; i<data.length; i++) data[i] = .48*Math.tanh(data[i]*1.48);
  return buffer;
}

function release() {
  if (!voice) return;
  const { source, level } = voice;
  const now = context.currentTime;
  level.gain.linearRampToValueAtTime(0, now+.008);
  source.stop(now+.009);
  voice = null;
}

export function play(kind, streak = 0) {
  if (!kind || muted || document.hidden) return;
  try {
    context ??= new AudioContext({ latencyHint:'interactive' });
    if (context.state !== 'running') context.resume().catch(() => {});
    release();
    const accent = kind === 'charge' ? streak : kind === 'perfect' ? Math.min(5, Math.max(0, streak-1)) : 0;
    const clip = accent ? kind + accent : kind;
    if (!clips.has(clip)) clips.set(clip, make(kind, accent));
    const source = context.createBufferSource(), level = context.createGain();
    voice = { source, level };
    source.buffer = clips.get(clip);
    source.playbackRate.value = accent ? 1 + accent*.055 : .968 + Math.random()*.064;
    source.connect(level).connect(context.destination);
    source.onended = () => {
      level.disconnect();
      if (voice?.source === source) voice = null;
    };
    source.start();
  } catch { /* A browser without audio can still play. */ }
}

export function toggleSound() {
  muted = !muted;
  if (muted) release();
  else play('select');
  toggle.setAttribute('aria-pressed', String(!muted));
  try { localStorage.setItem(key, muted ? '1' : '0'); } catch { /* optional */ }
}
toggle.setAttribute('aria-pressed', String(!muted));
toggle.addEventListener('click', toggleSound);
document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
// Some touch browsers grant audio only on release, after pointerdown.
window.addEventListener('pointerup', () => {
  if (!muted && context?.state === 'suspended') context.resume().catch(() => {});
});
