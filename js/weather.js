// Small weather badge, bottom-right until the visitor drags it elsewhere: the icon follows the current sky, and hovering (or tapping)
// shows the temperature and chance of rain. Starts with Tagbilaran, switches to "near you" once GPS is known.
import { loadRain } from './rain.js';
import { shouldWarn } from './lib.js';

const SUN = '<circle cx="12" cy="12" r="4.2" fill="#f6b23c"/><g stroke="#f6b23c" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/></g>';
const MOON = '<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.4A7 7 0 0 1 15.5 3.5z" fill="#f2d98b"/>';
const CLOUD = (x = 0, y = 0, c = '#cdd9dc') => `<path transform="translate(${x} ${y})" d="M7 19h10.5a4 4 0 0 0 .6-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 19z" fill="${c}" stroke="#8aa2a8" stroke-width="1.2"/>`;
const DROPS = '<g stroke="#2b8fd6" stroke-width="2" stroke-linecap="round"><path d="M9 20.5l-1 2.5M13 20.5l-1 2.5M17 20.5l-1 2.5"/></g>';
const BOLT = '<path d="M13 15l-3 5h3l-2 4 5-6h-3l2-3z" fill="#f6b23c"/>';

// WMO weather codes from Open-Meteo, grouped into what the icon can show
function look(code, isDay) {
  const clear = isDay ? SUN : MOON;
  if (code == null) return { svg: CLOUD(), label: 'Weather' };
  if (code <= 1) return { svg: clear, label: isDay ? 'Sunny' : 'Clear' };
  if (code === 2) return { svg: `<g transform="translate(-3 -4) scale(.85)">${clear}</g>${CLOUD(1, 1)}`, label: 'Partly cloudy' };
  if (code === 3 || code === 45 || code === 48) return { svg: CLOUD(0, -1), label: code === 3 ? 'Cloudy' : 'Foggy' };
  if (code >= 95) return { svg: CLOUD(0, -5, '#9fb0b5') + BOLT, label: 'Thunderstorm' };
  return { svg: CLOUD(0, -4, '#b7c6ca') + DROPS, label: code >= 80 || code >= 63 ? 'Rain showers' : 'Light rain' };
}

const el = document.createElement('div');
el.className = 'wx';
el.hidden = true;
el.innerHTML = `<button class="wx-btn" type="button" aria-expanded="false"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"></svg><span class="wx-temp"></span></button>
  <div class="wx-card" role="status"></div>`;
document.body.append(el);
const btn = el.querySelector('.wx-btn');
// ---------- drag it anywhere like a chat head; on release it snaps to the nearest side and stays there ----------
const EDGE = 12;
let drag = null, moved = false;
function place(x, y) {
  const r = el.getBoundingClientRect();
  x = Math.min(Math.max(x, EDGE), innerWidth - r.width - EDGE);
  y = Math.min(Math.max(y, 70), innerHeight - r.height - EDGE); // 70: below the top bar
  Object.assign(el.style, { left: x + 'px', top: y + 'px', right: 'auto', bottom: 'auto' });
  el.classList.toggle('left', x + r.width / 2 < innerWidth / 2);
  el.classList.toggle('high', y < innerHeight / 2);
}
function snap() {
  const r = el.getBoundingClientRect();
  const left = r.left + r.width / 2 < innerWidth / 2;
  el.classList.add('snap');
  place(left ? EDGE : innerWidth, r.top);
  setTimeout(() => el.classList.remove('snap'), 260);
  try { localStorage.setItem('wxPos', JSON.stringify({ left, y: r.top / innerHeight })); } catch {}
}
btn.addEventListener('pointerdown', e => {
  const r = el.getBoundingClientRect();
  drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x0: e.clientX, y0: e.clientY };
  moved = false;
  btn.setPointerCapture(e.pointerId);
});
btn.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return; // a small wobble is still a tap
  if (!moved) { moved = true; el.classList.add('dragging'); el.classList.remove('open'); }
  place(e.clientX - drag.dx, e.clientY - drag.dy);
});
const endDrag = () => { if (!drag) return; drag = null; if (moved) { el.classList.remove('dragging'); snap(); } };
btn.addEventListener('pointerup', endDrag);
btn.addEventListener('pointercancel', endDrag);
function restore() {
  let pos = null;
  try { pos = JSON.parse(localStorage.getItem('wxPos')); } catch {}
  if (pos) place(pos.left ? EDGE : innerWidth, pos.y * innerHeight);
}
addEventListener('resize', () => { if (el.style.top) { const r = el.getBoundingClientRect(); place(el.classList.contains('left') ? EDGE : innerWidth, r.top); } });

btn.addEventListener('click', () => {
  if (moved) { moved = false; return; } // the drag just ended: don't open the card
  const open = !el.classList.contains('open');
  el.classList.toggle('open', open);
  btn.setAttribute('aria-expanded', String(open));
});
document.addEventListener('click', e => { if (!el.contains(e.target)) { el.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });

let usingGps = false;
function render(sum, where) {
  if (!sum) return;
  const { svg, label } = look(sum.code, sum.isDay);
  const temp = sum.temp != null ? `${Math.round(sum.temp)}°` : '';
  el.querySelector('svg').innerHTML = svg;
  el.querySelector('.wx-temp').textContent = temp;
  el.classList.toggle('warn', shouldWarn(sum));
  btn.setAttribute('aria-label', `${label} ${temp ? temp + 'C' : ''} ${where}. Show details`);
  el.querySelector('.wx-card').innerHTML = `
    <b>${label}${temp ? ` · ${temp}C` : ''}</b><small>${where}</small>
    <dl><div><dt>Rain now</dt><dd>${sum.now}%</dd></div><div><dt>Next 3 hours</dt><dd>${sum.next3Max}%</dd></div><div><dt>Rest of today</dt><dd>${sum.todayMax}%</dd></div></dl>
    ${shouldWarn(sum) ? '<p>Rain is likely soon. Bring an umbrella.</p>' : ''}`;
  if (el.hidden) { el.hidden = false; restore(); }
}

loadRain({ lat: 9.6496, lon: 123.8535 }).then(sum => { if (!usingGps) render(sum, 'Tagbilaran City'); });

// Called by the page with each GPS fix; re-checks at most every 10 minutes.
let last = 0;
export function weatherAt(p) {
  if (Date.now() - last < 10 * 60 * 1000) return;
  last = Date.now();
  loadRain(p).then(sum => {
    if (!sum) { last = 0; return; } // failed: keep the Tagbilaran weather and try again with the next fix
    usingGps = true;
    render(sum, 'Near you');
  });
}
