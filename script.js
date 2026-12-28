const root = document.documentElement;
const $ = (s) => document.querySelector(s);

/* Ticker: repeat the text enough times to loop without a gap */
const ticker = $('.ticker');
for (let i = 0; i < 4; i++) {
  const s = document.createElement('span');
  const label = document.createElement('i');
  const text = document.createElement('b');
  label.textContent = ticker.dataset.label + ' ';
  text.textContent = ticker.dataset.text;
  s.append(label, text);
  if (i) s.setAttribute('aria-hidden', 'true');
  ticker.append(s);
}

/* External links open in a new tab */
document.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener noreferrer'; });

/* Sideways navigation for people without a trackpad */
const main = $('#columns');
main.addEventListener('wheel', (e) => {
  if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
  const col = e.target.closest('.column');
  if (col && col.scrollHeight > col.clientHeight + 1) return; // this column scrolls itself
  if (main.scrollWidth <= main.clientWidth) return;
  main.scrollLeft += e.deltaY;
  e.preventDefault();
}, { passive: false });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const width = $('.column').offsetWidth;
  main.scrollBy({ left: e.key === 'ArrowRight' ? width : -width, behavior: paused ? 'auto' : 'smooth' });
});

/* Checkpoint demo: each row is a workflow, each cell is a step.
   Killing the server loses the step in flight but never a saved one. */
const canvas = $('#sim'), ctx = canvas.getContext('2d');
const status = $('#sim-status'), kill = $('#kill');
const ROWS = 9, STEPS = 15;
const speed = () => 0.5 + Math.random() * 1.6; // steps per second
const flows = Array.from({ length: ROWS }, () => ({ done: Math.floor(Math.random() * 11), part: Math.random(), speed: speed(), rest: 0 }));
let downFor = 0, colors = {};

function readColors() {
  const css = getComputedStyle(root);
  for (const k of ['cell', 'accent', 'fg', 'lost']) colors[k] = css.getPropertyValue('--' + k).trim();
}
function resize() {
  const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  draw();
}
function step(dt) {
  if (downFor > 0) {
    downFor -= dt;
    if (downFor <= 0) {
      flows.forEach((f) => { f.part = 0; });
      status.textContent = 'Resumed from the last checkpoint.';
      kill.disabled = false;
    }
    return;
  }
  for (const f of flows) {
    if (f.done === STEPS) {
      if ((f.rest -= dt) <= 0) Object.assign(f, { done: 0, part: 0, speed: speed() });
      continue;
    }
    f.part += dt * f.speed;
    if (f.part >= 1) { f.part = 0; if (++f.done === STEPS) f.rest = 1.5; }
  }
}
function draw() {
  const w = canvas.clientWidth, h = canvas.clientHeight, gap = 4;
  const cw = (w - gap * (STEPS - 1)) / STEPS, ch = (h - gap * (ROWS - 1)) / ROWS;
  ctx.clearRect(0, 0, w, h);
  flows.forEach((f, y) => {
    for (let x = 0; x < STEPS; x++) {
      const px = x * (cw + gap), py = y * (ch + gap);
      ctx.fillStyle = colors.cell;
      ctx.fillRect(px, py, cw, ch);
      if (x < f.done) {
        ctx.globalAlpha = downFor > 0 ? 0.35 : f.done === STEPS ? 1 : 0.45 + 0.55 * ((x + 1) / f.done);
        ctx.fillStyle = colors.accent;
        ctx.fillRect(px, py, cw, ch);
      } else if (x === f.done) {
        ctx.fillStyle = downFor > 0 ? colors.lost : colors.fg;
        ctx.fillRect(px, py, cw * f.part, ch);
      }
      ctx.globalAlpha = 1;
    }
  });
}
kill.addEventListener('click', () => {
  if (paused) setPaused(false);
  downFor = 1.8;
  kill.disabled = true;
  status.textContent = 'Server down. Unsaved steps lost.';
});

/* Pause */
let paused = false, last = 0, frame = 0;
function loop(t) {
  step(Math.min((t - last) / 1000, 0.1));
  last = t;
  draw();
  frame = requestAnimationFrame(loop);
}
function setPaused(p) {
  paused = p;
  root.classList.toggle('paused', p);
  $('#pause').setAttribute('aria-label', p ? 'Play animations' : 'Pause animations');
  cancelAnimationFrame(frame);
  if (!p) { last = performance.now(); frame = requestAnimationFrame(loop); }
}
$('#pause').addEventListener('click', () => setPaused(!paused));

/* Theme */
$('#theme').addEventListener('click', () => {
  const light = root.dataset.theme !== 'light';
  if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
  try { localStorage.theme = light ? 'light' : 'dark'; } catch {}
  readColors(); draw();
});

readColors();
new ResizeObserver(resize).observe(canvas);
setPaused(matchMedia('(prefers-reduced-motion: reduce)').matches);
