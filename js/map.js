// Map page: full interactive map with search, filters, distances, rain, location and 360° walk-throughs.
import { spots } from './spots.js';
import { tours } from './tours.js';
import { views } from './views.js';
import { history as spotHistory } from './history.js';
import { haversineKm, roadKm, formatDuration, navLink, embedUrl } from './lib.js';
import { loadRain } from './rain.js';
import { weatherAt } from './weather.js';
import { createBoholMap, islandBounds, spotIcon, meIcon, watchLocation, ICONS } from './basemap.js';

const L = window.L;
const $ = id => document.getElementById(id);
const TAGBILARAN = { lat: 9.6539, lon: 123.866, name: 'Tagbilaran City' };

let me = null;              // {lat, lon} from GPS
let selected = null;        // spot
const markers = new Map();  // id -> marker

// ---------- map ----------
const map = createBoholMap('map');
map.createPane('route').style.zIndex = 420; // route line above street tiles
// fit the whole island, leaving room for the floating list panel on wide screens
const showIsland = (animate = true) => map.fitBounds(islandBounds, {
  paddingTopLeft: [20, 80], // room for the floating header
  paddingBottomRight: [20, 20],
  animate,
});
showIsland(false);
// can't zoom out further than the whole island
const capZoomOut = () => map.setMinZoom(map.getBoundsZoom(islandBounds) - 0.25);
capZoomOut();
addEventListener('resize', capZoomOut);

for (const s of spots) {
  const m = L.marker([s.lat, s.lon], { icon: spotIcon(s, { has360: !!(tours[s.id] || views[s.id]) }), title: s.name, riseOnHover: true }).addTo(map);
  m.on('click', () => select(s));
  markers.set(s.id, m);
}

// ---------- search + list ----------
$('search').addEventListener('input', renderList);

// distances start from the visitor's location when we have it, otherwise Tagbilaran
const fromPoint = () => me ? { ...me, name: 'you' } : TAGBILARAN;

function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const from = fromPoint();
  const shown = spots.filter(s =>
    (!q || (s.name + ' ' + s.type + ' ' + s.desc).toLowerCase().includes(q)));
  for (const s of spots) {
    const el = markers.get(s.id).getElement();
    el.style.display = shown.includes(s) ? '' : 'none';
    el.firstChild.classList.toggle('on', s === selected);
    markers.get(s.id).setZIndexOffset(s === selected ? 1000 : 0);
  }
  $('count').textContent = `(${shown.length})`;
  $('list').innerHTML = shown.map(s => {
    const km = from && from.id !== s.id ? `${roadKm(haversineKm(from, s))} km` : '';
    return `<li><button type="button" data-id="${s.id}" class="${s === selected ? 'on' : ''}"><span>${s.name}${tours[s.id] || views[s.id] ? '<span class="badge360">360°</span>' : ''}</span><small>${km}</small></button></li>`;
  }).join('') || '<li class="meta">No spots match.</li>';
}
$('list').addEventListener('click', e => {
  const b = e.target.closest('button[data-id]');
  if (!b) return;
  closeSearch(); // the panel is only for searching
  select(spots.find(s => s.id === b.dataset.id), true);
});

// ---------- header: slides away while the map is being moved, back on demand ----------
let headerTimer;
const showHeader = () => { clearTimeout(headerTimer); document.body.classList.remove('nav-hidden'); };
// hide while the visitor moves the map; come back 1.2 s after they stop (each new move restarts the wait)
const hideHeader = () => {
  document.body.classList.add('nav-hidden');
  clearTimeout(headerTimer); headerTimer = setTimeout(showHeader, 1200);
};
map.on('dragstart drag', hideHeader);
// a zoom or swipe can keep gliding after the finger lifts: restart the wait when it settles
map.on('moveend', () => { if (document.body.classList.contains('nav-hidden')) hideHeader(); });
map.getContainer().addEventListener('wheel', hideHeader, { passive: true });
map.getContainer().addEventListener('touchmove', hideHeader, { passive: true });
addEventListener('mousemove', e => { if (e.clientY < 70) showHeader(); });
document.querySelector('.top').addEventListener('focusin', showHeader);

// ---------- spot popup (centred over the map; click outside to close) ----------
let viewBefore = null;
function select(s, fly = false) {
  showHeader();
  selected = s;
  history.replaceState(null, '', '#' + s.id);
  renderDetail(s);
  // remember the view from before the first card opened, so closing can go back to it
  if (!viewBefore) viewBefore = { center: map.getCenter(), zoom: map.getZoom() };
  const z = fly ? 11.5 : Math.min(map.getZoom() + 1.5, 13); // zoom in a little on the pin
  map.flyTo(pinView(s, z), z, { duration: fly ? 0.8 : 0.6 });
  renderList();
}

// phones: the card is a bottom sheet, so put the pin in the strip of map above it instead of the middle
const sheet = matchMedia('(max-width: 640px)');
function pinView(s, z) {
  if (!sheet.matches) return [s.lat, s.lon];
  return map.unproject(map.project([s.lat, s.lon], z).add([0, map.getSize().y * 0.365]), z);
}

// phones: drag the card down by its handle to close it, like a bottom sheet
let sheetDrag = null;
$('detail').addEventListener('pointerdown', e => {
  const d = $('detail');
  if (!sheet.matches || !e.target.closest('.grab')) return;
  sheetDrag = { y0: e.clientY, dy: 0 };
  d.setPointerCapture(e.pointerId);
  d.style.transition = 'none';
});
$('detail').addEventListener('pointermove', e => {
  if (!sheetDrag) return;
  sheetDrag.dy = Math.max(0, e.clientY - sheetDrag.y0); // only downwards
  $('detail').style.transform = `translateY(${sheetDrag.dy}px)`;
});
const endSheetDrag = () => {
  if (!sheetDrag) return;
  const d = $('detail'), far = sheetDrag.dy > Math.min(140, d.offsetHeight * 0.25);
  sheetDrag = null;
  d.style.transition = 'transform .25s cubic-bezier(.22,.61,.36,1)';
  if (far) {
    d.style.transform = 'translateY(100%)';
    setTimeout(() => { closeDetail(); d.style.transform = d.style.transition = ''; }, 250);
  } else {
    d.style.transform = '';
    setTimeout(() => { d.style.transition = ''; }, 250);
  }
};
$('detail').addEventListener('pointerup', endSheetDrag);
$('detail').addEventListener('pointercancel', endSheetDrag);

function closeDetail(restore = true) {
  if ($('detail').hidden) return;
  $('detail').hidden = $('backdrop').hidden = true;
  selected = null;
  if (restore && viewBefore) map.flyTo(viewBefore.center, viewBefore.zoom, { duration: 0.6 });
  viewBefore = null;
  history.replaceState(null, '', location.pathname);
  renderList();
}
$('backdrop').addEventListener('click', closeDetail);

const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Longer text from Wikipedia behind a "Read more" button, headed by the article it comes from (sometimes the town, not the spot).
function readMore(s, historyMore) {
  const m = historyMore[s.id];
  if (!m) return '';
  return `<button class="more-btn" type="button" aria-expanded="false" onclick="this.setAttribute('aria-expanded', this.nextElementSibling.hidden); this.nextElementSibling.hidden = !this.nextElementSibling.hidden; this.textContent = this.nextElementSibling.hidden ? 'Read more' : 'Show less'">Read more</button>
    <div class="more" hidden>
      <h4>About ${esc(m.title)}</h4>
      ${m.text.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}
      <small>From Wikipedia: <a href="${m.url}" target="_blank" rel="noopener">${esc(m.title)}</a>, CC BY-SA 4.0.</small>
    </div>`;
}

function renderDetail(s) {
  const from = fromPoint();
  const km = from && from.id !== s.id ? roadKm(haversineKm(from, s)) : null;
  const bg = s.img ? `background-image:linear-gradient(180deg,rgba(10,30,34,0) 40%,rgba(10,30,34,.78)),url('${s.img}')` : '';
  $('detail').hidden = $('backdrop').hidden = false;
  $('detail').innerHTML = `
    <div class="grab" aria-hidden="true"></div>
    <button class="x" id="close-detail" type="button" aria-label="Close">&times;</button>
    <header class="pop-head${s.img ? ' loading' : ' plain'}" id="pop-head">
      ${s.img ? '' : `<span class="pop-icon" aria-hidden="true">${ICONS[s.type] || '📍'}</span>`}
      <span class="kicker">${s.type}</span>
      <h3>${s.name}</h3>
      ${s.credit ? `<small class="pop-credit">${s.credit}</small>` : ''}
    </header>
    <div class="body">
      <p class="lede">${s.desc.split('. ')[0].replace(/\.$/, '')}.</p>
      <dl class="specs">
        ${km != null ? `<div><dt>Distance</dt><dd>${Math.round(km)} km <small>from ${from.name.replace(' City', '')}</small></dd></div>` : ''}
        <div><dt>Chance of rain today</dt><dd id="rain-val" aria-live="polite">…</dd></div>
      </dl>
      <div class="cta-row">
        ${km != null ? `<a class="btn-solid" target="_blank" rel="noopener" href="${navLink(me ? null : from, s)}">Navigate</a>
        <button class="btn-text" type="button" id="show-route">Preview route</button>` : ''}
        ${tours[s.id] || views[s.id] ? `<button class="btn-text" type="button" id="walk">${tours[s.id] || views[s.id].walk ? 'Walk around in 360°' : 'Look around in 360°'}</button>` : ''}
      </div>
      ${spotHistory[s.id] ? `<details class="hist"><summary>History and name</summary><p>${spotHistory[s.id]}</p></details>` : ''}
    </div>`;
  // loading shimmer on the header until the photo has downloaded, then show it
  $('detail').classList.remove('fade-in');
  $('detail').classList.toggle('loading', !!s.img); // reset if the last card was still loading
  if (s.img) {
    const img = new Image();
    const show = () => { if (selected !== s) return; const h = $('pop-head'); h.style.cssText = bg; h.classList.remove('loading'); const d = $('detail'); if (d.classList.contains('loading')) d.classList.add('fade-in'); d.classList.remove('loading'); };
    img.onload = img.onerror = show;
    img.src = s.img;
    if (img.complete) show();
  }
  // the longer Wikipedia text (66 KB) is only downloaded the first time someone opens a History section
  document.querySelector('#detail .hist')?.addEventListener('toggle', async e => {
    const hist = e.currentTarget;
    if (!hist.open || hist.dataset.more) return;
    hist.dataset.more = '1';
    try {
      const { historyMore } = await import('./history-more.js');
      if (selected === s) hist.insertAdjacentHTML('beforeend', readMore(s, historyMore));
    } catch { delete hist.dataset.more; } // offline: try again next time it is opened
  });
  $('close-detail').onclick = closeDetail;
  $('show-route')?.addEventListener('click', () => showRoute(from, s));
  if (tours[s.id] || views[s.id]) $('walk').onclick = () => openTour(s);
  loadRain(s).then(sum => {
    if (selected !== s) return;
    $('rain-val').innerHTML = sum ? `${sum.todayMax}%${sum.todayMax >= 50 ? ' <small>bring an umbrella</small>' : ''}` : '<small>unavailable</small>';
  });
}

// ---------- route preview (GraphHopper via /api/route) ----------
let routeLayer = null, routeTo = null, routeFrom = null, rerouting = false;
function clearRoute() { routeLayer?.remove(); routeLayer = routeTo = null; $('route-bar').hidden = true; }

// follow = redraw an open route from a new position (no detail card, no zoom change, errors stay quiet)
async function showRoute(from, to, follow = false) {
  if (!follow) $('show-route').textContent = 'Finding route…';
  try {
    // round to ~100 m so the same trip reuses Vercel's cached answer instead of spending GraphHopper quota
    const pt = p => `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
    const r = await fetch(`/api/route?from=${pt(from)}&to=${pt(to)}`, { signal: AbortSignal.timeout(20000) });
    const route = await r.json();
    if (!r.ok) throw new Error(route.error);
    if (follow ? routeTo !== to : selected !== to) return; // user moved on
    if (!follow) closeDetail(false); // the route sets its own view
    clearRoute();
    routeTo = to; routeFrom = from;
    routeLayer = L.layerGroup([
      L.polyline(route.coords, { pane: 'route', color: '#fff', weight: 9, opacity: 0.9, interactive: false }),
      L.polyline(route.coords, { pane: 'route', color: '#0e7c86', weight: 5, interactive: false }),
    ]).addTo(map);
    if (!follow) map.fitBounds(L.latLngBounds(route.coords), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 120] });
    $('route-bar').hidden = false;
    $('route-bar').innerHTML = `
      <div><b>${route.km} km · ${formatDuration(route.min)}</b><small>to ${to.name} · estimate, no live traffic</small></div>
      <a class="btn-solid" target="_blank" rel="noopener" href="${navLink(me ? null : from, to)}">Navigate</a>
      <button class="x-small" type="button" id="clear-route" aria-label="Clear route">&times;</button>`;
    $('clear-route').onclick = clearRoute;
  } catch {
    if (follow || selected !== to) return;
    $('show-route').textContent = 'Preview route';
    toast('Route preview is not available right now. Navigate still works.');
  }
}

// ---------- search panel (hidden until asked for) ----------
$('search-toggle').addEventListener('click', () => {
  $('tools').hidden = false; $('search-toggle').hidden = true; $('search').focus();
});
function closeSearch() { $('tools').hidden = true; $('search-toggle').hidden = false; }
$('tools-close').addEventListener('click', closeSearch);

// ---------- location ----------
let meMarker = null;
watchLocation(p => {
  const first = !me;
  me = p;
  if (!meMarker) meMarker = L.marker([me.lat, me.lon], { icon: meIcon(), zIndexOffset: 2000 }).addTo(map).bindTooltip('You are here');
  else meMarker.setLatLng([me.lat, me.lon]);
  if (first) {
    if (!selected) map.flyTo([me.lat, me.lon], 11);
    renderList(); if (selected) renderDetail(selected);
  }
  // shortcut: re-asks the router every 150 m moved (fine for a few users); snap to the line locally if traffic grows
  if (routeTo && !rerouting && haversineKm(me, routeFrom) > 0.15) {
    rerouting = true;
    showRoute(me, routeTo, true).finally(() => { rerouting = false; });
  }
  weatherAt(me);
}, toast);

// ---------- 360° walk-through ----------
let viewer = null, readoutTimer = null, lastFocus = null;
// Pannellum is only needed for your own walk-throughs (tours.js), so fetch it on first use instead of on every page load.
let pannellumLoad = null;
function loadPannellum() {
  if (window.pannellum) return Promise.resolve();
  return pannellumLoad ??= new Promise((ok, fail) => {
    const base = 'https://cdnjs.cloudflare.com/ajax/libs/pannellum/2.5.6/pannellum';
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: base + '.css' }));
    document.head.append(Object.assign(document.createElement('script'), { src: base + '.js', onload: ok,
      onerror: () => { pannellumLoad = null; fail(); } })); // allow a retry on the next click
  });
}
async function openTour(s) {
  const t = tours[s.id];
  lastFocus = document.activeElement;
  $('pano').hidden = false;
  $('pano-title').textContent = s.name;
  if (!t) { // Google Maps 360° view (Street View or a visitor's photo); the photographer is credited inside it
    const v = views[s.id];
    $('pano-title').textContent = `${s.name} · ${v.walk ? 'click the arrows to walk' : 'drag to look around'}`;
    $('pano-view').innerHTML = `<iframe src="${embedUrl(v)}" title="360° view of ${s.name}" allowfullscreen loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>`;
    $('pano-readout').hidden = true;
    return $('pano-close').focus();
  }
  $('pano-readout').hidden = false;
  await loadPannellum().catch(() => {});
  if ($('pano').hidden) return; // closed while the viewer was loading
  if (!window.pannellum) { closeTour(); return toast('The 360° viewer could not load. Check your internet and try again.'); }
  viewer = window.pannellum.viewer('pano-view', {
    default: { firstScene: t.firstScene, sceneFadeDuration: 600, autoLoad: true, compass: false },
    scenes: Object.fromEntries(Object.entries(t.scenes).map(([id, sc]) => [id, { ...sc, type: 'equirectangular' }])),
  });
  viewer.on('scenechange', id => { $('pano-title').textContent = t.scenes[id].title; });
  $('pano-title').textContent = t.scenes[t.firstScene].title;
  // yaw/pitch readout helps place arrows (see TOURS.md)
  readoutTimer = setInterval(() => {
    $('pano-readout').textContent = `yaw ${Math.round(viewer.getYaw())} · pitch ${Math.round(viewer.getPitch())}`;
  }, 200);
  $('pano-close').focus();
}
function closeTour() {
  if ($('pano').hidden) return;
  clearInterval(readoutTimer);
  viewer?.destroy(); viewer = null;
  $('pano-view').innerHTML = '';
  $('pano').hidden = true;
  lastFocus?.focus();
}
$('pano-close').addEventListener('click', closeTour);
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('pano').hidden) closeTour(); else closeDetail(); });

// ---------- misc ----------
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg; $('toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}

renderList();
// map.html#chocolate-hills opens that spot (used by the home page's photo panels)
const fromHash = spots.find(s => s.id === location.hash.slice(1));
if (fromHash) select(fromHash, true);
