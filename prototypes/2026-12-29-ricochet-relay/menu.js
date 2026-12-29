// The browser uses the same panels and local settings as the mobile build.
// Keep the existing game document and make all mode switches in place.
import { setVolumes } from './sound.js';

const styles = document.createElement('style');
styles.textContent = `
    #cue { flex-wrap: nowrap; justify-content: center; gap: .65em; }
    #app-pause {
      display: grid; place-items: center; position: relative; flex: 0 0 24px;
      width: 24px; height: 24px; padding: 0; background: none; color: #c3c0f3;
      box-shadow: none; border-radius: 7px; transform: none;
    }
    #cue #app-pause svg { display: block; width: 15px; height: 15px; }
    #cue:has(#alternate:not([hidden])) { gap: 1em; }
    @media (max-width: 390px) {
      #cue:has(#alternate:not([hidden])) { font-size: clamp(12px,3.7vw,14px); }
    }
    #cue #app-pause { margin-left: 3px; }
    main:has(#finish:not([hidden])) #app-pause { visibility: hidden; }
    #cue:has(#alternate:not([hidden])) #app-pause svg { display: block; }
    main:has(canvas:focus-visible) #cue > svg { display: none; }
    #app-pause::after { content: ""; position: absolute; inset: -10px; }
    #app-pause:active { color: #56ffdb; transform: none; }
    .result-actions { display: flex; justify-content: center; align-items: center; gap: .3em; }
    #result-menu {
      min-height: 44px; padding: .5em .65em; font-size: clamp(14px, 2vh, 17px);
      font-weight: 650; color: #e4e1ff; background: none; box-shadow: none;
      text-decoration: underline; text-underline-offset: .25em;
    }
    .app-screen {
      box-sizing: border-box; width: 100%; height: 100%; overflow: auto;
      display: grid; align-items: safe center; justify-items: center;
      padding: clamp(8px,2vh,20px); overscroll-behavior: contain;
    }
    .app-panel {
      width: min(100%, 330px); display: grid; gap: clamp(9px,1.9vh,16px);
      align-content: center; text-align: center;
    }
    .app-mark { margin: 0 auto -5px; width: clamp(68px, 17vh, 124px); color: #56ffdb; }
    .app-mark svg { display: block; width: 100%; }
    .app-title {
      margin-bottom: clamp(2px,1vh,8px); font: 1000 clamp(35px, min(11vw, 8.7vh), 61px)/.84 Arial,sans-serif;
      text-transform: uppercase; font-style: italic; letter-spacing: -.05em;
      color: #f8f9ff; text-shadow: 0 3px #151033;
    }
    .app-title span { color: #56ffdb; display: block; }
    .app-panel h2 { margin: 0 0 6px; font: 900 clamp(26px,5vh,42px)/1.05 system-ui,sans-serif; }
    .app-panel button {
      width: 100%; min-height: 50px; justify-content: center;
      font-size: clamp(17px,3vh,22px); padding: .65em 1em; border-radius: 15px;
    }
    .app-panel .app-primary { color: #121031; background: #56ffdb; box-shadow: 0 4px #169a98; }
    .app-primary span { color: #226f77; font-size: 1.12em; }
    .app-panel .app-secondary {
      background: #272050; color: #e8e6ff; box-shadow: none; border: 1px solid #7167bc;
    }
    .app-panel .app-quiet {
      display: flex; min-height: 44px; align-items: center; justify-content: center;
      background: none; box-shadow: none; color: #d2cef8;
      font-weight: 650; font-size: 16px; padding: .4em .8em; text-decoration: underline;
      text-underline-offset: .23em;
    }
    #app-best { margin: -6px 0 0; font-size: 14px; color: #cbc6f9; }
    #app-best strong { color: #fff364; }
    .app-settings-panel { text-align: left; }
    .app-settings-panel h2 { text-align: center; }
    .app-volume {
      display: grid; grid-template-columns: 1fr auto; align-items: center;
      gap: 4px 8px; font-size: 16px; font-weight: 700; color: #f2efff;
    }
    .app-volume output { color: #c1b8ff; font-size: 14px; font-variant-numeric: tabular-nums; }
    .app-volume input { grid-column: 1/-1; width: 100%; min-height: 35px; margin: 0; accent-color: #56ffdb; }
    .app-motion {
      display: flex; align-items: center; justify-content: space-between; min-height: 42px;
      border-top: 1px solid #635b943f; font-size: 16px; font-weight: 700;
    }
    .app-motion input { width: 23px; height: 23px; accent-color: #56ffdb; }
    .app-pause-screen {
      position: fixed; z-index: 5; inset: 0; background: #110e2de8;
      padding: max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right))
               max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));
    }
    .app-pause-screen .app-panel { width: min(100%,280px); }
    body[data-reduced-motion="true"] #hits.pop svg,
    body[data-reduced-motion="true"] #hits.pop #score,
    body[data-reduced-motion="true"] #court::after { animation: none !important; }
    body[data-reduced-motion="true"] #court::after { opacity: .35; }
    body[data-reduced-motion="true"]::before,
    body[data-reduced-motion="true"] #court::before,
    body[data-reduced-motion="true"] #time { transition: none !important; }
    @media (max-height: 490px) {
      #app-pause::after { inset: -13px -10px -7px; }
      .app-home-panel { grid-template-columns: 1fr 1fr; width: min(100%,590px); align-items: center; }
      .app-mark { grid-column: 1; grid-row: 1; width: 55px; align-self: end; margin-bottom: 0; }
      .app-title { grid-column: 1; grid-row: 2 / 4; align-self: start; font-size: clamp(31px,8vh,54px); }
      #app-survival { grid-column: 2; grid-row: 1; }
      #app-best { grid-column: 2; grid-row: 2; }
      #app-daily { grid-column: 2; grid-row: 3; }
      #app-open-settings { grid-column: 2; grid-row: 4; }
      .app-settings-panel { gap: 5px; }
      .app-settings-panel .app-quiet { min-height: 36px; }
      .app-settings-panel button { min-height: 44px; }
      .app-volume input { min-height: 28px; }
    }
`;
document.head.append(styles);
document.body.insertAdjacentHTML('beforeend', `
  <section id="app-home" class="app-screen" aria-label="Ricochet Relay main menu">
    <div class="app-panel app-home-panel">
      <div class="app-mark" aria-hidden="true"><svg viewBox="0 0 120 70"><path d="M18 20 43 49 80 14" fill="none" stroke="#9d94ff" stroke-width="2.5" stroke-dasharray="4 6" stroke-linecap="round"/><path d="M25 44 61 58" stroke="#56ffdb" stroke-width="6" stroke-linecap="round"/><circle cx="18" cy="20" r="7" fill="#e5ffff"/><path d="m87 5 3.4 9.5 10.2.3-8.1 6.2 3 9.7-8.5-5.7-8.5 5.7 3-9.7-8.1-6.2 10.2-.3Z" fill="#fff364"/></svg></div>
      <div class="app-title" role="heading" aria-level="1">Ricochet <span>Relay</span></div>
      <button type="button" class="app-primary" id="app-survival">Survival <span aria-hidden="true">→</span></button>
      <p id="app-best" hidden>Personal best <strong></strong></p>
      <button type="button" class="app-secondary" id="app-daily">Daily run</button>
      <button type="button" class="app-quiet" id="app-open-settings">Settings</button>
    </div>
  </section>
  <section id="app-settings" class="app-screen" aria-labelledby="app-settings-title" hidden>
    <div class="app-panel app-settings-panel">
      <h2 id="app-settings-title">Settings</h2>
      <label class="app-volume" for="music-volume"><span>Music</span><output id="music-value" for="music-volume"></output><input type="range" id="music-volume" min="0" max="100" step="5"></label>
      <label class="app-volume" for="effects-volume"><span>Sound effects</span><output id="effects-value" for="effects-volume"></output><input type="range" id="effects-volume" min="0" max="100" step="5"></label>
      <label class="app-motion"><span>Reduced motion</span><input id="reduce-motion" type="checkbox"></label>
      <button type="button" class="app-secondary" id="app-settings-back">Back</button>
    </div>
  </section>
  <section id="app-paused" class="app-screen app-pause-screen" aria-labelledby="app-pause-title" hidden>
    <div class="app-panel">
      <h2 id="app-pause-title">Paused</h2>
      <button type="button" class="app-primary" id="app-resume">Resume</button>
      <button type="button" class="app-secondary" id="app-pause-menu">Back to menu</button>
    </div>
  </section>
`);
document.querySelector('#cue').insertAdjacentHTML('beforeend', `
  <button id="app-pause" type="button" aria-label="Pause" title="Pause">
    <svg viewBox="0 0 20 20" aria-hidden="true" fill="currentColor"><rect x="5" y="3" width="3.4" height="14" rx="1"/><rect x="11.6" y="3" width="3.4" height="14" rx="1"/></svg>
  </button>`);
const copy = document.querySelector('#copy');
const actions = document.createElement('div');
actions.className = 'result-actions';
copy.before(actions);
actions.append(copy);
actions.insertAdjacentHTML('beforeend', '<button type="button" id="result-menu">Menu</button>');

const clamp = (n, low, high) => Math.max(low, Math.min(n, high));
const appHome = document.querySelector('#app-home');
const appSettings = document.querySelector('#app-settings');
const appPausedScreen = document.querySelector('#app-paused');
const appSurvival = document.querySelector('#app-survival');
const appDaily = document.querySelector('#app-daily');
const appResume = document.querySelector('#app-resume');
const settingsKey = 'ricochet-relay.settings.v1';
const musicSlider = document.querySelector('#music-volume');
const effectsSlider = document.querySelector('#effects-volume');
const motionToggle = document.querySelector('#reduce-motion');

function volumeValue(value, fallback) {
  return Number.isFinite(value) ? clamp(Math.round(value), 0, 100) : fallback;
}
function loadAppSettings() {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(settingsKey)) || {}; } catch {}
  return { music: volumeValue(stored.music, 100), effects: volumeValue(stored.effects, 100),
    reducedMotion: stored.reducedMotion === true };
}
let appPreferences = loadAppSettings();
function applyAppSettings(save = false) {
  musicSlider.value = appPreferences.music;
  effectsSlider.value = appPreferences.effects;
  motionToggle.checked = appPreferences.reducedMotion;
  document.querySelector('#music-value').value = appPreferences.music + '%';
  document.querySelector('#effects-value').value = appPreferences.effects + '%';
  document.body.dataset.reducedMotion = String(appPreferences.reducedMotion);
  setVolumes(appPreferences.music / 100, appPreferences.effects / 100);
  if (save) {
    try { localStorage.setItem(settingsKey, JSON.stringify(appPreferences)); } catch {}
  }
}
musicSlider.oninput = () => { appPreferences.music = Number(musicSlider.value); applyAppSettings(true); };
effectsSlider.oninput = () => { appPreferences.effects = Number(effectsSlider.value); applyAppSettings(true); };
motionToggle.onchange = () => { appPreferences.reducedMotion = motionToggle.checked; applyAppSettings(true); };
const systemQuiet = matchMedia('(prefers-reduced-motion: reduce)');
export const quiet = {
  get matches() { return appPreferences.reducedMotion || systemQuiet.matches; }
};
applyAppSettings();

export function installMenu({ start, pause, resume, home, sessionBests }) {
  const main = document.querySelector('main');
  const settings = document.querySelector('#app-open-settings');
  function showBest() {
    const best = document.querySelector('#app-best');
    const key = 'ricochet-relay.scores.Survival';
    let stored;
    try { stored = JSON.parse(localStorage.getItem(key)); } catch {}
    const scores = [...(Array.isArray(stored) ? stored.slice(0, 5) : []), ...(sessionBests.get(key) || [])]
      .filter(n => Number.isSafeInteger(n) && n >= 0);
    best.hidden = !scores.length;
    if (scores.length) best.querySelector('strong').textContent = Math.max(...scores);
  }
  function show(panel) {
    main.hidden = panel === appHome || panel === appSettings;
    main.inert = panel === appPausedScreen;
    appPausedScreen.hidden = !main.inert;
    appSettings.hidden = panel !== appSettings;
    appHome.hidden = panel !== appHome;
    if (!appHome.hidden) showBest();
    if (!appPausedScreen.hidden) appResume.focus({ preventScroll: true });
  }
  settings.onclick = () => show(appSettings);
  document.querySelector('#app-settings-back').onclick = () => {
    show(appHome);
    settings.focus({ preventScroll: true });
  };
  appSurvival.onclick = () => start('survival');
  appDaily.onclick = () => start('daily');
  document.querySelector('#app-pause').onclick = pause;
  document.querySelector('#app-pause-menu').onclick = home;
  document.querySelector('#result-menu').onclick = home;
  appResume.onclick = resume;
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.repeat) return;
    if (!appSettings.hidden) show(appHome);
    else if (!appPausedScreen.hidden) resume();
    else if (!main.hidden) pause();
  });
  return { home: () => show(appHome), play: () => show(null), pause: () => show(appPausedScreen) };
}
