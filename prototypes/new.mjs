import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const [mode, slug, title, target, label = 'Open ↗'] = process.argv.slice(2);
if (!['js', 'tui', 'web', 'link'].includes(mode) || !title?.trim() ||
    !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) ||
    (mode === 'link' ? !URL.canParse(target) || new URL(target).protocol !== 'https:' : target)) {
  throw Error('Usage: node prototypes/new.mjs js|tui|web|link slug "Title" [https://... "Action"]');
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const date = new Date().toISOString().slice(0, 10);
const id = date + '-' + slug;
const archive = readFileSync('index.html', 'utf8');
if (!archive.includes('<ol>') || archive.includes(`id="${id}"`)) {
  throw Error('Missing archive or duplicate prototype: ' + id);
}

if (mode !== 'link') {
  mkdirSync(id);
  if (mode !== 'web') {
    writeFileSync(id + '/index.html', `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} | Downbeat Interactive</title>
<style>
  body { background: #0c0f1c; color: #fff; text-align: center; font: 1rem system-ui; }
  a, pre { color: #73f6cd; }
  canvas { max-width: 100%; background: #191d34; }
  pre { font: min(4vw, 24px)/1 monospace; }
</style>
<a href="../">← Daily Prototypes</a>
<h1>${escape(title)}</h1>
${mode === 'js' ? '<canvas width="640" height="360"></canvas>' : '<pre></pre>'}
<p>Move with the arrow keys.</p>
<script type="module" src="game.js"></script>
</html>
`);
    const draw = mode === 'js' ? `const ctx = document.querySelector('canvas').getContext('2d');
function draw() {
  ctx.clearRect(0, 0, 640, 360);
  ctx.fillStyle = '#73f6cd';
  ctx.fillRect(x * 20, y * 20, 20, 20);
}` : `const screen = document.querySelector('pre');
function draw() {
  const rows = Array(18).fill('.'.repeat(32));
  rows[y] = '.'.repeat(x) + '@' + '.'.repeat(31 - x);
  screen.textContent = rows.join('\\n');
}`;
    writeFileSync(id + '/game.js', `let x = 16, y = 9;
${draw}

draw();
window.addEventListener('keydown', event => {
  switch (event.key) {
    case 'ArrowLeft':  x = Math.max(0, x - 1); break;
    case 'ArrowRight': x = Math.min(31, x + 1); break;
    case 'ArrowUp':    y = Math.max(0, y - 1); break;
    case 'ArrowDown':  y = Math.min(17, y + 1); break;
    default: return;
  }
  event.preventDefault();
  draw();
});
`);
  }
  console.log(mode === 'web' ? 'Copy the complete web export into ' + id + '/ (include index.html)' : id + '/');
}

const entry = `<li id="${id}"><a href="${escape(target || id + '/')}"><time datetime="${date}">${date}</time> ${escape(title)} <strong>${escape(target ? label : 'Play →')}</strong></a></li>`;
writeFileSync('index.html', archive.replace(/^    <p id="empty">.*\n/m, '')
  .replace('<ol>', () => '<ol>\n      ' + entry));
