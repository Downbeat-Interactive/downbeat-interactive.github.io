// Share one effective preference between the title, course art and result stars.
export const settings = document.querySelector('#settings');
const open = document.querySelector('#options');
const motion = document.querySelector('#motion');
const system = matchMedia('(prefers-reduced-motion: reduce)');
const key = 'compass-hop:motion';
export const quiet = new EventTarget();

try {
  const value = localStorage.getItem(key);
  if (value === 'on' || value === 'off') motion.value = value;
} catch { /* storage optional */ }

function updateMotion() {
  const reduce = motion.value === 'system' ? system.matches : motion.value === 'on';
  if (quiet.matches === reduce) return;
  quiet.matches = reduce;
  document.documentElement.classList.toggle('reduced', reduce);
  quiet.dispatchEvent(new Event('change'));
}
motion.addEventListener('change', () => {
  updateMotion();
  try { localStorage.setItem(key, motion.value); } catch { /* session only */ }
});
system.addEventListener('change', updateMotion);
updateMotion();

open.addEventListener('click', () => settings.showModal());
document.querySelector('#back').addEventListener('click', () => settings.close());
settings.addEventListener('close', () => open.focus({ preventScroll:true }));
