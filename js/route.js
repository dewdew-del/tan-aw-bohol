// Route preview on the map page: asks /api/route (GraphHopper, key kept on the server) and draws the road line.
// While a route is open it is redrawn as the visitor moves.
import { formatDuration, navLink, haversineKm } from './lib.js';
import { $, toast } from './ui.js';

const L = window.L;

// page: { map, selected(), closeDetail(restore) }
export function createRoutes(page) {
  const { map } = page;
  map.createPane('route').style.zIndex = 420; // route line above street tiles
  let routeLayer = null, routeTo = null, routeFrom = null, rerouting = false;
  function clearRoute() { routeLayer?.remove(); routeLayer = routeTo = null; $('route-bar').hidden = true; }

  // follow = redraw an open route from a new position (no detail card, no zoom change, errors stay quiet)
  async function showRoute(from, to, follow = false) {
    const label = document.querySelector('#show-route span');
    if (!follow) label.textContent = 'Finding…';
    try {
      // round to ~100 m so the same trip reuses Vercel's cached answer instead of spending GraphHopper quota
      const pt = p => `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
      const r = await fetch(`/api/route?from=${pt(from)}&to=${pt(to)}`, { signal: AbortSignal.timeout(20000) });
      const route = await r.json();
      if (!r.ok) throw new Error(route.error);
      if (follow ? routeTo !== to : page.selected() !== to) return; // user moved on
      if (!follow) page.closeDetail(false); // the route sets its own view
      clearRoute();
      routeTo = to; routeFrom = from;
      routeLayer = L.layerGroup([
        L.polyline(route.coords, { pane: 'route', color: '#fff', weight: 9, opacity: 0.9, interactive: false }),
        L.polyline(route.coords, { pane: 'route', color: '#0e7c86', weight: 5, interactive: false }),
      ]).addTo(map);
      if (!follow) map.fitBounds(L.latLngBounds(route.coords), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 120] });
      $('route-bar').hidden = false;
      $('route-bar').innerHTML = `
        <div><b>${route.km} km · ${formatDuration(route.min)}</b><small>${from.name ? `from ${from.name} ` : ''}to ${to.name} · estimate, no live traffic</small></div>
        <a class="btn-solid" target="_blank" rel="noopener" href="${navLink(null, to)}">Navigate</a>
        <button class="x-small" type="button" id="clear-route" aria-label="Clear route">&times;</button>`;
      $('clear-route').onclick = clearRoute;
    } catch {
      if (follow || page.selected() !== to) return;
      label.textContent = 'Route';
      toast('Route preview is not available right now. Navigate still works.');
    }
  }

  // called with each GPS fix
  // shortcut: re-asks the router every 150 m moved (fine for a few users); snap to the line locally if traffic grows
  function follow(me) {
    if (!routeTo || rerouting || haversineKm(me, routeFrom) <= 0.15) return;
    rerouting = true;
    routeFrom = me; // also when the request fails, so it isn't repeated on every GPS fix
    showRoute(me, routeTo, true).finally(() => { rerouting = false; });
  }

  return { showRoute, follow };
}
