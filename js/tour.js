// 360° viewer for the map page: Google Maps Street View / visitor photos (views.js) or our own walk-throughs (tours.js).
import { tours } from './tours.js';
import { views } from './views.js';
import { embedUrl } from './lib.js';
import { $, toast } from './ui.js';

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
export async function openTour(s) {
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
// returns false when no viewer was open, so Escape can close the place card instead
export function closeTour() {
  if ($('pano').hidden) return false;
  clearInterval(readoutTimer);
  viewer?.destroy(); viewer = null;
  $('pano-view').innerHTML = '';
  $('pano').hidden = true;
  lastFocus?.focus();
  return true;
}
$('pano-close').addEventListener('click', closeTour);
