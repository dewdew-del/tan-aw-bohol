// Map page: full interactive map with search, filters, distances, rain, location and 360° walk-throughs.
import { spots } from './spots.js';
import { tours } from './tours.js';
import { views } from './views.js';
import { history as spotHistory } from './history.js';
import { visit, CHECKED } from './visit.js';
import { haversineKm, roadKm, navLink } from './lib.js';
import { $, toast, esc } from './ui.js';
import { createRoutes } from './route.js';
import { openTour, closeTour } from './tour.js';
import { dragToClose } from './sheet.js';
import { showSocial } from './social.js';
import { loadRain } from './rain.js';
import { weatherAt } from './weather.js';
import { createBoholMap, islandBounds, spotIcon, meIcon, ICONS } from './basemap.js';
import { watchLocation } from './location.js';

const L = window.L;
const TAGBILARAN = { lat: 9.6539, lon: 123.866, name: 'Tagbilaran City' };

let me = null;              // {lat, lon} from GPS
let selected = null;        // spot
const markers = new Map();  // id -> marker

// ---------- map ----------
const map = createBoholMap('map');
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

const inBohol = p => !!p && islandBounds.pad(0.05).contains([p.lat, p.lon]);
const fromPoint = () => inBohol(me) ? me : TAGBILARAN; // where Route starts
const fromYou = s => me ? `${Math.round(roadKm(haversineKm(me, s)))} km from you` : ''; // no location, no distance

function renderList() {
  const q = $('search').value.trim().toLowerCase();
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
    const km = me ? `${roadKm(haversineKm(me, s))} km` : ''; // no location, no distance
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
  const now = map.getZoom();
  const z = fly ? 11.5 : Math.max(now, Math.min(now + 1.5, 13)); // zoom in a little on the pin, never out
  map.flyTo(pinView(s, z), z, { duration: fly ? 0.8 : 0.6 });
  renderList();
}

// phones: the card is a bottom sheet, so put the pin in the strip of map above it instead of the middle
const sheet = matchMedia('(max-width: 640px)');
function pinView(s, z) {
  if (!sheet.matches) return [s.lat, s.lon];
  return map.unproject(map.project([s.lat, s.lon], z).add([0, map.getSize().y * 0.365]), z);
}

dragToClose($('detail'), () => sheet.matches, () => closeDetail());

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

// fees, hours and tips, folded away under "Before you go"
function visitHtml(s) {
  const v = visit[s.id];
  if (!v) return '';
  const rows = [['Fee', v.fee], ['Hours', v.hours], ['Time needed', v.stay], ['Tip', v.tip]].filter(r => r[1]);
  return `<details class="acc" id="visit"><summary>Before you go <span class="acc-side">Fees and hours</span></summary><div>
    <dl class="visit">${rows.map(([k, t]) => `<dt>${k}</dt><dd>${t}</dd>`).join('')}</dl>
    <p class="note">Fees and hours can change, so ask before you go. Checked ${CHECKED}. <a href="${v.src}" target="_blank" rel="noopener">Source</a></p></div></details>`;
}

// phones open their share menu; other browsers copy the link
async function share(s) {
  const url = `${location.origin}/map.html#${s.id}`;
  try {
    if (navigator.share) await navigator.share({ title: `${s.name} · Tan-aw Bohol`, url });
    else { await navigator.clipboard.writeText(url); toast('Link copied.'); }
  } catch (e) { if (e.name !== 'AbortError') toast('The link could not be shared. Copy it from the address bar.'); } // AbortError: closed the menu
}

// icons of the button row on the place card
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ACT = {
  nav: svg('<path d="M21 3 3 10.5l7.5 3L13.5 21z"/>'),
  route: svg('<circle cx="6" cy="18.5" r="2.5"/><circle cx="18" cy="5.5" r="2.5"/><path d="M8.5 18.5H15a3.25 3.25 0 0 0 0-6.5H9a3.25 3.25 0 0 1 0-6.5h6.5"/>'),
  look: svg('<ellipse cx="12" cy="12" rx="9.5" ry="4"/><path d="M12 2.5c2.3 2.6 3.5 5.8 3.5 9.5s-1.2 6.9-3.5 9.5c-2.3-2.6-3.5-5.8-3.5-9.5s1.2-6.9 3.5-9.5z"/>'),
  share: svg('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5"/>'),
  heart: svg('<path d="M12 20.5C5.5 16 3 12.7 3 9.2A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 2.2c0 3.5-2.5 6.8-9 11.3z"/>'),
};
function renderDetail(s) {
  const bg = s.img ? `background-image:linear-gradient(180deg,rgba(10,30,34,0) 40%,rgba(10,30,34,.78)),url('${s.img}')` : '';
  $('detail').hidden = $('backdrop').hidden = false;
  $('detail').innerHTML = `
    <div class="grab" aria-hidden="true"></div>
    <button class="x" id="close-detail" type="button" aria-label="Close">&times;</button>
    <button class="x share" id="share" type="button" aria-label="Share this place">${ACT.share}</button>
    <header class="pop-head${s.img ? ' loading' : ' plain'}" id="pop-head">
      ${s.img ? '' : `<span class="pop-icon" aria-hidden="true">${ICONS[s.type] || '📍'}</span>`}
      <span class="kicker">${s.type}</span>
      <h3>${s.name}</h3>
      ${s.credit ? `<small class="pop-credit">${s.credit}</small>` : ''}
    </header>
    <div class="body">
      <p class="lede">${s.desc.split('. ')[0].replace(/\.$/, '')}.</p>
      <p class="meta"><span id="km">${fromYou(s)}</span><span id="rain-val" aria-live="polite">Checking rain…</span></p>
      <div class="acts">
        <a class="act main" target="_blank" rel="noopener" href="${navLink(null, s)}">${ACT.nav}Navigate</a>
        <button class="act" type="button" id="show-route">${ACT.route}<span>Route</span></button>
        ${tours[s.id] || views[s.id] ? `<button class="act" type="button" id="walk">${ACT.look}${tours[s.id] || views[s.id].walk ? '360° walk' : '360° view'}</button>` : ''}
        <button class="act heart" type="button" id="heart" aria-pressed="false">${ACT.heart}<span>Like</span></button>
      </div>
      <div class="accs">
        <button class="been" id="been" type="button" aria-pressed="false">Been here? <span class="acc-side"></span><i aria-hidden="true">✓</i></button>
        ${visitHtml(s)}
        <details class="acc" id="social" data-spot="${s.id}"><summary>Reviews <span class="acc-side"></span></summary><div class="social"></div></details>
        ${spotHistory[s.id] ? `<details class="acc hist" id="history"><summary>History and name</summary><p>${spotHistory[s.id]}</p></details>` : ''}
      </div>
    </div>`;
  showSocial($('social'), $('heart'), $('been'), s.id);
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
  $('history')?.addEventListener('toggle', async e => {
    const hist = e.currentTarget;
    if (!hist.open || hist.dataset.more) return;
    hist.dataset.more = '1';
    try {
      const { historyMore } = await import('./history-more.js');
      if (selected === s) hist.insertAdjacentHTML('beforeend', readMore(s, historyMore));
    } catch { delete hist.dataset.more; } // offline: try again next time it is opened
  });
  $('close-detail').onclick = closeDetail;
  $('share').onclick = () => share(s);
  $('show-route').addEventListener('click', () => routes.showRoute(fromPoint(), s));
  if (tours[s.id] || views[s.id]) $('walk').onclick = () => openTour(s);
  loadRain(s).then(sum => {
    if (selected !== s) return;
    $('rain-val').innerHTML = sum ? `${sum.todayMax}% chance of rain` : 'Rain forecast unavailable';
  });
}

const routes = createRoutes({ map, selected: () => selected, closeDetail });

// ---------- search panel (hidden until asked for) ----------
$('search-toggle').addEventListener('click', () => {
  renderList(); // fresh distances
  $('tools').hidden = false; $('search-toggle').hidden = true; $('search').focus();
});
function closeSearch() { $('tools').hidden = true; $('search-toggle').hidden = false; }
$('tools-close').addEventListener('click', closeSearch);

// ---------- location ----------
let meMarker = null;
let centred = false; // go to the visitor once, unless they already started using the map
for (const ev of ['pointerdown', 'wheel']) map.getContainer().addEventListener(ev, () => { centred = true; }, { once: true, passive: true });
const showKm = () => { if (selected) $('km').textContent = fromYou(selected); }; // only the number: redrawing the card made it flash
watchLocation(p => {
  const first = !me;
  me = p;
  if (!meMarker) meMarker = L.marker([me.lat, me.lon], { icon: meIcon(), zIndexOffset: 2000 }).addTo(map).bindTooltip('You are here');
  else meMarker.setLatLng([me.lat, me.lon]);
  if (first) {
    if (!selected && !centred && inBohol(me)) map.flyTo([me.lat, me.lon], 11);
    centred = true;
    renderList();
  }
  showKm();
  if (inBohol(me)) routes.follow(me);
  weatherAt(me);
}, msg => {
  toast(msg);
  if (!me) return;
  // location was turned off while the page was open: drop the dot and the distances
  me = null; meMarker.remove(); meMarker = null;
  renderList(); showKm();
});

document.addEventListener('keydown', e => { if (e.key !== 'Escape' || closeTour()) return; $('tools').hidden ? closeDetail() : closeSearch(); });

renderList();
// map.html#chocolate-hills opens that spot (used by the home page's photo panels)
// or the spot that was open before signing in (js/account.js)
const fromHash = spots.find(s => s.id === (location.hash.slice(1) || sessionStorage.getItem('returnSpot')));
if (fromHash) select(fromHash, true);
sessionStorage.removeItem('returnSpot');
