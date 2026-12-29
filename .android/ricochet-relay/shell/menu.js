/* Android-only main menu and lifecycle. App transitions never reload game.js. */
const appHome = document.querySelector('#app-home');
const appSettings = document.querySelector('#app-settings');
const appPausedScreen = document.querySelector('#app-paused');
const appSurvival = document.querySelector('#app-survival');
const appDaily = document.querySelector('#app-daily');
const appResume = document.querySelector('#app-resume');
const settingsKey = 'ricochet-relay.android.settings.v1';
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
  appReducedMotion = appPreferences.reducedMotion;
  document.body.dataset.reducedMotion = String(appPreferences.reducedMotion);
  setAppVolumes(appPreferences.music / 100, appPreferences.effects / 100);
  if (save) {
    try { localStorage.setItem(settingsKey, JSON.stringify(appPreferences)); } catch {}
  }
}
musicSlider.oninput = () => { appPreferences.music = Number(musicSlider.value); applyAppSettings(true); };
effectsSlider.oninput = () => { appPreferences.effects = Number(effectsSlider.value); applyAppSettings(true); };
motionToggle.onchange = () => { appPreferences.reducedMotion = motionToggle.checked; applyAppSettings(true); };

function showAppBest() {
  const best = document.querySelector('#app-best');
  const key = 'ricochet-relay.scores.Survival';
  let stored = [];
  try { stored = JSON.parse(localStorage.getItem(key)) || []; } catch {}
  if (!Array.isArray(stored)) stored = [];
  const entries = [...stored, ...(sessionBests.get(key) || [])].filter(n => Number.isSafeInteger(n) && n >= 0);
  best.hidden = !entries.length;
  if (entries.length) best.querySelector('strong').textContent = Math.max(...entries);
}

function showAppHome() {
  appInPlay = false;
  appNeedsResume = false;
  window.__ricochetInPlay = false;
  syncAppPause();
  main.hidden = true;
  appSettings.hidden = true;
  appHome.hidden = false;
  appPausedScreen.hidden = true;
  document.title = pageTitle;
  showAppBest();
}
function showAppSettings() {
  appHome.hidden = true;
  appSettings.hidden = false;
  applyAppSettings();
}
function startAppRun(mode) {
  appInPlay = true;
  appNeedsResume = false;
  window.__ricochetInPlay = true;
  daily = mode === 'daily';
  appHome.hidden = appSettings.hidden = appPausedScreen.hidden = true;
  main.hidden = false;
  main.inert = false;
  fit();
  reset();
  syncAppPause();
  unlock(); // The player's deliberate Start gesture also unlocks Web Audio.
}
function pauseAppRun() {
  if (!appInPlay) return;
  appNeedsResume = true;
  syncAppPause();
}
function resumeAppRun() {
  if (!appInPlay || window.__ricochetAppPaused || document.hidden) return;
  appNeedsResume = false;
  syncAppPause();
  unlock();
}
appSurvival.onclick = () => startAppRun('survival');
appDaily.onclick = () => startAppRun('daily');
document.querySelector('#app-open-settings').onclick = showAppSettings;
document.querySelector('#app-settings-back').onclick = showAppHome;
document.querySelector('#app-pause').onclick = pauseAppRun;
document.querySelector('#app-pause-menu').onclick = showAppHome;
document.querySelector('#result-menu').onclick = showAppHome;
appResume.onclick = resumeAppRun;
window.__ricochetHandleBack = () => {
  if (appInPlay) {
    if (appNeedsResume) showAppHome();
    else pauseAppRun();
    return true;
  }
  if (!appSettings.hidden) { showAppHome(); return true; }
  return false;
};
applyAppSettings();
showAppHome();
new ResizeObserver(() => { if (appInPlay) fit(); }).observe(main);
