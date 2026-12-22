// Home page: top places, a still preview of the map, and the rain-near-you warning.
import { spots, TOP } from './spots.js';
import { tours } from './tours.js';
import { views } from './views.js';
import { weatherAt } from './weather.js';
import { $, toast } from './ui.js';
import './account.js';
import { watchLocation } from './location.js';

// hero video: show the still poster instead for people who turned off motion or save mobile data
const video = $('hero-video');
if (matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData) {
  video.removeAttribute('autoplay'); video.preload = 'none'; video.pause();
} else {
  // hold the first frame until the intro screen fades out, and rest while scrolled off the screen
  let ready = !$('intro'), inView = true;
  const update = () => { if (ready && inView) video.play().catch(() => {}); else video.pause(); };
  if (!ready) { video.currentTime = 0; addEventListener('intro-done', () => { ready = true; update(); }, { once: true }); }
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { inView = es.at(-1).isIntersecting; update(); }).observe(video);
  update();
}

// ---------- top places (each opens that spot on the map page) ----------
// the rest (spots with a photo) stay hidden until "Show all places"
const rest = spots.filter(s => s.img && !TOP.includes(s.id));
$('panels').innerHTML = [...TOP.map(id => spots.find(s => s.id === id)), ...rest].map((s, i) =>
  `<a class="ph" ${i >= TOP.length ? 'hidden ' : ''}href="map.html#${s.id}"><img src="${s.img}" alt="${s.name}" ${i < TOP.length ? 'fetchpriority="high"' : 'loading="lazy"'}><span class="cap"><span class="kicker">${s.type}${tours[s.id] || views[s.id]?.walk ? ' · 360° walk' : views[s.id] ? ' · 360° view' : ''}</span><b>${s.name}</b><span>${s.desc.split('. ')[0].replace(/\.$/, '')}.</span></span></a>`).join('');

// ---------- map preview (not draggable; the whole card links to the map page) ----------
// built only when the visitor scrolls near it, so the top place photos get the connection first
let base = null, map = null, me = null;
const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min';
// first in <head>, so css/style.css still wins over Leaflet's own styles
const load = (tag, props) => new Promise((onload, onerror) => document.head.prepend(Object.assign(document.createElement(tag), { ...props, onload, onerror })));
async function buildMap() {
  await Promise.all([load('link', { rel: 'stylesheet', href: LEAFLET + '.css' }), load('script', { src: LEAFLET + '.js' })]);
  base = await import('./basemap.js'); // needs Leaflet to be there
  const { createBoholMap, islandBounds, spotIcon } = base, L = window.L;
  map = createBoholMap('preview-map', { interactive: false });
  const fit = () => map.fitBounds(islandBounds, { padding: [16, 16], animate: false });
  fit();
  addEventListener('resize', fit);
  for (const s of spots) L.marker([s.lat, s.lon], { icon: spotIcon(s, { has360: !!(tours[s.id] || views[s.id]) }), interactive: false, keyboard: false }).addTo(map);
  if (me) showMe(me);
}
if ('IntersectionObserver' in window) {
  const mio = new IntersectionObserver(es => { if (es[0].isIntersecting) { mio.disconnect(); buildMap().catch(() => {}); } }, { rootMargin: '600px 0px' });
  mio.observe($('preview-map'));
} else buildMap().catch(() => {}); // offline: the card still links to the map page

// ---------- location: blue dot on the preview + weather badge ----------
let meMarker = null;
function showMe(p) {
  if (!meMarker) meMarker = window.L.marker([p.lat, p.lon], { icon: base.meIcon(), interactive: false, zIndexOffset: 2000 }).addTo(map);
  else meMarker.setLatLng([p.lat, p.lon]);
}
watchLocation(p => {
  me = p;
  if (map) showMe(p);
  weatherAt(p);
}, toast);

// loading shimmer on each card until its photo arrives, then the photo fades in
for (const img of $('panels').querySelectorAll('img')) {
  if (img.complete && img.naturalWidth) continue;
  img.parentNode.classList.add('loading');
  const done = () => img.parentNode.classList.replace('loading', 'fade-in');
  img.addEventListener('load', done, { once: true });
  img.addEventListener('error', done, { once: true });
}

const allBtn = $('all-places');
allBtn.textContent = `Show all (${TOP.length + rest.length})`;
allBtn.addEventListener('click', () => {
  const open = allBtn.getAttribute('aria-expanded') !== 'true';
  [...$('panels').children].slice(TOP.length).forEach(a => { a.hidden = !open; });
  allBtn.setAttribute('aria-expanded', String(open));
  allBtn.textContent = open ? 'Show fewer' : `Show all (${TOP.length + rest.length})`;
  if (!open) $('places').scrollIntoView({ behavior: 'smooth' });
});

// ---------- scroll reveal (same feel as the original site) ----------
(function reveal() {
  const els = [...document.querySelectorAll('.sec, .ph, .preview, .foot')];
  els.forEach(e => {
    e.classList.add('rv');
    if (e.classList.contains('ph')) e.style.setProperty('--d', ([...e.parentNode.children].indexOf(e) % 3) * 0.12 + 's');
    if (e.hidden || e.getBoundingClientRect().top > innerHeight) e.classList.add('pre');
  });
  if (!('IntersectionObserver' in window)) return els.forEach(e => e.classList.remove('pre'));
  // reveal once and stop watching: toggling both ways made a card at the screen edge flicker,
  // since sliding it down 32px pushed it back out of view
  const io = new IntersectionObserver(es => es.forEach(x => {
    if (x.isIntersecting) { x.target.classList.remove('pre'); io.unobserve(x.target); }
  }), { threshold: 0.2 });
  els.forEach(e => io.observe(e));
})();

// ---------- header: hide when scrolling down, show again when scrolling up (like tourism.gov.ph) ----------
let lastY = scrollY, ticking = false;
addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const y = scrollY;
    if (Math.abs(y - lastY) > 6) document.body.classList.toggle('nav-hidden', y > lastY && y > 80);
    lastY = y; ticking = false;
  });
}, { passive: true });
// keyboard users tabbing into the header should always see it
document.querySelector('.top').addEventListener('focusin', () => document.body.classList.remove('nav-hidden'));
